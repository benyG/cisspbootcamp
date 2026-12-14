import { z } from "zod/v4";

import { aiSpendThisMonth } from "@/lib/ai-usage-server";
import { admissionClosesAt } from "@/lib/cohorts";
import { listCohortsWithGauge } from "@/lib/cohorts-admin";
import { cycleWeekKey } from "@/lib/cycle/rules";
import { cycleWriteLease, getCycle, loadCycleSettings } from "@/lib/cycle/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { readLease } from "@/lib/leases";
import { wakeVerdict } from "@/lib/loop-health";
import { loadWake } from "@/lib/loop-health-server";
import { loadPilotCohorts } from "@/lib/pilotage-server";
import { HOT_LEAD_THRESHOLD, WARM_LEAD_THRESHOLD } from "@/lib/scoring";

import { CohortsSchema, CostsSchema, LeadsSchema, OperationsSchema, RevenueSchema, projectCohorts, projectCosts, projectLeads, projectOperations, projectRevenue } from "./aggregate";
import { type ToolDef, defineTool } from "./protocol";

/**
 * The ebos_* tools (EBOS 2D, #188): what an identity authorized « Agrégats
 * seulement » may read, and nothing else (app/api/mcp/route.ts). Each one
 * selects only the columns its projection needs (no name, e-mail, phone or
 * free text is ever selected, except a JSON whose length alone is counted)
 * and returns the strict object of lib/mcp/aggregate.ts. No external call,
 * no write besides the plug's usual call journal.
 */

const DAY_MS = 86_400_000;
const days = (def: number) => z.object({ days: z.number().int().min(1).max(365).default(def).describe("Fenêtre en jours, jusqu'à maintenant") });

/** The administrator's own address and test domains are not counted (EBOS audit: metrics excluded no one). */
const realLead = () => ({ NOT: [{ email: env.ADMIN_EMAIL }, { email: { endsWith: "@example.com" } }, { email: { endsWith: "@example.test" } }] });

export const ebosRevenue = defineTool({
  name: "ebos_revenue",
  title: "EBOS : revenus agrégés",
  description: "Encaissements agrégés sur days jours (centimes USD) : places payées (premier versement, soldes réglés, remises) par programme et par moyen de paiement, paiements manuels à confirmer, soldes dus, conseil, acomptes Entreprises. Aucune donnée individuelle.",
  level: "read",
  output: RevenueSchema,
  input: days(30),
  run: async ({ days }, { now }) => {
    const since = new Date(now.getTime() - days * DAY_MS);
    const lead = { is: realLead() };
    const [paid, balancesPaid, pendingManual, balancesDue, consultingPaid, depositsPaid] = await Promise.all([
      prisma.registration.findMany({ where: { status: "paid", paidAt: { gte: since, lte: now }, lead }, select: { amountUsd: true, balanceUsd: true, discountUsd: true, method: true, cohort: { select: { program: true } } } }),
      prisma.registration.findMany({ where: { status: "paid", balancePaidAt: { gte: since, lte: now }, lead }, select: { balanceUsd: true } }),
      prisma.registration.findMany({ where: { status: "pending_manual", lead }, select: { amountUsd: true } }),
      prisma.registration.findMany({ where: { status: "paid", balanceUsd: { gt: 0 }, balancePaidAt: null, lead }, select: { balanceUsd: true } }),
      prisma.serviceOrder.findMany({ where: { status: "paid", paidAt: { gte: since, lte: now }, lead }, select: { amountUsd: true } }),
      prisma.enterpriseRequest.findMany({ where: { depositPaidAt: { gte: since, lte: now } }, select: { depositUsd: true } }),
    ]);
    return projectRevenue({ paid: paid.map((r) => ({ amountUsd: r.amountUsd, balanceUsd: r.balanceUsd, discountUsd: r.discountUsd, method: r.method, program: r.cohort.program })), balancesPaid, pendingManual, balancesDue, consultingPaid, depositsPaid }, days, now);
  },
});

export const ebosLeads = defineTool({
  name: "ebos_leads",
  title: "EBOS : prospects agrégés",
  description: "Prospects créés sur days jours, en nombres : consentements, désinscriptions, par statut, chaleur (chaud, tiède, froid), source, pays et palier (groupes de moins de 3 fondus dans « other »), plus l'état de toute la base. Comptes de test et de l'administrateur exclus. Aucune donnée individuelle.",
  level: "read",
  output: LeadsSchema,
  input: days(30),
  run: async ({ days }, { now }) => {
    const since = new Date(now.getTime() - days * DAY_MS);
    const [created, stock] = await Promise.all([
      prisma.lead.findMany({ where: { createdAt: { gte: since, lte: now }, ...realLead() }, select: { status: true, heatScore: true, source: true, country: true, tier: true, consentAt: true, unsubscribedAt: true } }),
      prisma.lead.findMany({ where: realLead(), select: { status: true, consentAt: true, unsubscribedAt: true } }),
    ]);
    return projectLeads(created, stock.map((l) => ({ status: l.status, contactable: !!l.consentAt && !l.unsubscribedAt })), { hot: HOT_LEAD_THRESHOLD, warm: WARM_LEAD_THRESHOLD }, days, now);
  },
});

export const ebosCohorts = defineTool({
  name: "ebos_cohorts",
  title: "EBOS : cohortes agrégées",
  description: "Les cohortes pas encore terminées : programme, statut, dates, capacité, places payées, gardées, pré-engagées, restantes, et pour celles en campagne l'objectif, l'attendu du jour sur la courbe, l'état (code), le rythme hebdomadaire et les inscriptions commencées. Sans nom de cohorte ni origine individuelle.",
  level: "read",
  output: CohortsSchema,
  input: z.object({}),
  run: async (_args, { now }) => {
    const [all, pilots] = await Promise.all([listCohortsWithGauge(), loadPilotCohorts(now)]);
    const byId = new Map(pilots.map((p) => [p.id, p]));
    const rows = all
      .filter((c) => c.endsAt >= now)
      .map((c) => {
        const p = byId.get(c.id);
        return {
          id: c.id, program: c.program, status: c.status, startsAt: c.startsAt, endsAt: c.endsAt, admissionClosesAt: admissionClosesAt(c.startsAt),
          capacity: c.capacity, paid: c.gauge.confirmed, held: c.gauge.held, preEngaged: c.gauge.preEngaged, remaining: c.gauge.remaining,
          pilot: p ? { goal: p.pilot.goal, expected: p.pilot.state === "not_open" ? null : p.pilot.expected, state: p.pilot.state, weeklyPace: p.pilot.weeklyPace, pendingRecent: p.pendingRecent } : null,
        };
      });
    return projectCohorts(rows, 0, now);
  },
});

export const ebosOperations = defineTool({
  name: "ebos_operations",
  title: "EBOS : états opérationnels",
  description: "Les états, sans texte : arrêt général et automatisations coupées, derniers réveils de l'ordonnanceur (GitHub, Vercel, autre) et verdict, cycle de la semaine (mode, automatisation, présent ou non, nombre d'objectifs et d'actions par état, bail d'écriture et délai après échec, échecs récents), passages du pilote sur days jours par statut et déclenchement, demandes en attente par type et décidées par issue. Ne déclenche rien.",
  level: "read",
  output: OperationsSchema,
  input: days(7),
  run: async ({ days }, { now }) => {
    const since = new Date(now.getTime() - days * DAY_MS);
    const weekKey = cycleWeekKey(now);
    const [g, wake, settings, cycle, lease, failures, pilotRuns, pending, decided] = await Promise.all([
      loadGuardrails(),
      loadWake(),
      loadCycleSettings(),
      getCycle(weekKey),
      readLease(cycleWriteLease(weekKey), now),
      prisma.actionLog.findMany({ where: { type: "cycle_failed", createdAt: { gte: since, lte: now } }, select: { createdAt: true } }),
      prisma.pilotRun.findMany({ where: { startedAt: { gte: since, lte: now } }, orderBy: { startedAt: "desc" }, select: { startedAt: true, finishedAt: true, status: true, mode: true, trigger: true, actions: true } }),
      prisma.mcpRequest.findMany({ where: { status: "pending", expiresAt: { gt: now } }, select: { kind: true } }),
      prisma.mcpRequest.findMany({ where: { decidedAt: { gte: since, lte: now } }, select: { status: true } }),
    ]);
    return projectOperations({
      guardrails: { stopped: g.stopped, off: g.off },
      wake: { ...wake, verdict: wakeVerdict(wake, now).verdict },
      cycle: {
        weekKey, mode: settings.mode, automation: automationState(g, "cycle"),
        current: cycle ? { objectives: cycle.output.objectives.length, plan: cycle.plan.map((p) => ({ status: p.status })) } : null,
        lease: lease ? { state: lease.state, expiresAt: lease.expiresAt } : null,
        failures: failures.map((f) => f.createdAt),
      },
      pilotRuns, pending, decided,
    }, days, now);
  },
});

export const ebosCosts = defineTool({
  name: "ebos_costs",
  title: "EBOS : coûts agrégés",
  description: "Coûts : dépense IA du mois et budget (USD décimal), dépense IA sur days jours par fonctionnalité, campagnes payantes actives et dépense enregistrée (centimes USD).",
  level: "read",
  output: CostsSchema,
  input: days(30),
  run: async ({ days }, { now }) => {
    const since = new Date(now.getTime() - days * DAY_MS);
    const [month, usage, ads] = await Promise.all([
      aiSpendThisMonth(now),
      prisma.actionLog.findMany({ where: { type: "ai_usage", createdAt: { gte: since, lte: now } }, select: { payload: true } }),
      prisma.adCampaign.findMany({ select: { active: true, spentCents: true } }),
    ]);
    const windowUsage = usage.map((u) => {
      const p = (u.payload ?? {}) as { feature?: unknown; usd?: unknown };
      return { feature: typeof p.feature === "string" ? p.feature : null, usd: typeof p.usd === "number" && p.usd > 0 ? p.usd : 0 };
    });
    return projectCosts({ month: { month: month.month, spentUsd: month.spentUsd, budgetUsd: month.budgetUsd, calls: month.calls }, windowUsage, ads }, days, now);
  },
});

/** Everything an aggregate identity sees. Read only, no external probe, no individual record. */
export const AGGREGATE_TOOLS: readonly ToolDef[] = [ebosRevenue, ebosLeads, ebosCohorts, ebosOperations, ebosCosts];
