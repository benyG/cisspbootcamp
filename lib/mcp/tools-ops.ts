import { z } from "zod/v4";

import { PRIVACY_KINDS, PRIVACY_LABEL, type PrivacyKind, RECURRENCES, RECURRENCE_LABEL, type Recurrence } from "@/lib/admin-records";
import { loadBusiness, retentionCandidates } from "@/lib/admin-records-server";
import type { OpResult } from "@/lib/admin-ops/leads";
import {
  BUSINESS_FIELDS,
  WEEKDAY_NAMES,
  addDeadlineCore,
  addPrivacyRequestCore,
  completeDeadlineCore,
  completePrivacyRequestCore,
  parseCountries,
  removeAvailabilityRuleCore,
  setAutomationOn,
  setGuardrailLimits,
  setGuardrailsStopped,
} from "@/lib/admin-ops/ops";
import { usdCents } from "@/lib/ads";
import { AI_FEATURES, type AiFeature } from "@/lib/ai-usage";
import { aiSpendThisMonth } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { AUTOMATION_KEYS, AUTOMATIONS, type AutomationKey, automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { JOURNAL_CATEGORIES, type JournalCategory, QUIET_TYPES, journalLabel, typesOf } from "@/lib/journal";
import { generateRhythmDrafts } from "@/lib/marketing/rhythm";
import { PRICED_PROGRAMS, PROGRAMS, type PricedProgram } from "@/lib/programs";
import { PUBLISHERS, PUBLISHER_LABEL, loadPublisher } from "@/lib/publishing/publisher";
import { MODE_LABEL, NETWORK_NAME, PUBLISHING_MODES } from "@/lib/publishing/registry";
import { publicationAccounts } from "@/lib/publishing/server";

import { fullName, prepare } from "./prepare";
import { businessSha, programPriceSha, tierSha } from "./request-kinds/ops";
import { type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * MCP parity, operations and settings (docs/MCP.md): garde-fous, agenda,
 * administratif, prix, journal. Each action calls the same code as the
 * admin button (lib/admin-ops/ops.ts). An agent may make things safer at
 * once; loosening, deleting and prices wait for Ben (request_*). Excluded
 * on purpose: Google and LinkedIn OAuth, approving MCP clients and deciding
 * MCP requests (an agent never manages its own access or validates itself).
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date au format AAAA-MM-JJ");
const atNine = (d: string) => new Date(`${d}T09:00:00Z`);
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const done = (r: OpResult) => {
  if (!r.ok) throw new ToolError(r.error);
  return r;
};
const automationKey = z.enum(AUTOMATION_KEYS as [AutomationKey, ...AutomationKey[]]);
const KIND_NAME: Record<string, string> = { discovery: "appel découverte", consulting: "séance de conseil" };
const usdOrNone = (cents: number | null | undefined) => (cents == null ? "aucun" : usdCents(cents));

// ── Read ───────────────────────────────────────────────────────────────────

const SECTIONS = ["garde_fous", "agenda", "prix", "administratif"] as const;

export const settingsOverview = defineTool({
  name: "settings_overview",
  title: "Réglages et garde-fous",
  description:
    "Lit l'état des réglages, sans rien changer. Sections : garde_fous (arrêt général, état de chaque automatisation, budget IA du mois et dépense par fonction, messages automatiques par personne et par semaine), agenda (agenda Google connecté, fuseau des plages, plages de disponibilité avec leur n°), prix (paliers de pays avec montant CISSP, pays, codes Netticket, paiement en deux fois ; prix CC et IA par palier), administratif (identité imprimée sur les reçus, échéances ouvertes, demandes sur les données ouvertes, prospects proposés à la purge de conservation). Sans section : tout.",
  level: "read",
  input: z.object({ section: z.enum(SECTIONS).optional() }),
  run: async ({ section }, { now }) => {
    const want = (s: (typeof SECTIONS)[number]) => !section || section === s;
    const out: Record<string, unknown> = {};
    if (want("garde_fous")) {
      const [g, spend] = await Promise.all([loadGuardrails(), aiSpendThisMonth(now)]);
      out.gardeFous = {
        arretGeneral: g.stopped,
        depuis: g.stoppedAt,
        budgetIA: { mois: spend.month, depenseUsd: Math.round(spend.spentUsd * 100) / 100, budgetUsd: spend.budgetUsd, appels: spend.calls, parFonction: Object.fromEntries(Object.entries(spend.byFeature).map(([f, v]) => [AI_FEATURES[f as AiFeature] ?? f, Math.round(v * 100) / 100])) },
        messagesAutoParPersonneEtParSemaine: g.pressurePerWeek,
        automatisations: AUTOMATION_KEYS.map((key) => ({ cle: key, nom: AUTOMATIONS[key].label, detail: AUTOMATIONS[key].detail, etat: { on: "allumée", off: "éteinte", stopped: "suspendue par l'arrêt général" }[automationState(g, key)], suspendueParArretGeneral: AUTOMATIONS[key].global })),
      };
    }
    if (want("agenda")) {
      const [credential, rules] = await Promise.all([
        prisma.googleCredential.findUnique({ where: { id: 1 }, select: { accountEmail: true, calendarId: true, timeZone: true, connectedAt: true } }),
        prisma.availabilityRule.findMany({ orderBy: [{ kind: "asc" }, { weekday: "asc" }, { start: "asc" }] }),
      ]);
      out.agenda = {
        connecte: !!credential,
        compte: credential?.accountEmail ?? null,
        agenda: credential?.calendarId ?? null,
        fuseauDesPlages: credential?.timeZone ?? null,
        plages: rules.map((r) => ({ id: r.id, type: KIND_NAME[r.kind] ?? r.kind, jour: WEEKDAY_NAMES[r.weekday], debut: r.start, fin: r.end })),
      };
    }
    if (want("prix")) {
      const [tiers, prices] = await Promise.all([prisma.pricingTier.findMany({ orderBy: { amountUsd: "desc" } }), prisma.programPrice.findMany({ orderBy: [{ program: "asc" }, { tier: "asc" }] })]);
      out.prix = {
        paliers: tiers.map((t) => ({ code: t.code, nom: t.label, cissp: usdCents(t.amountUsd), pays: t.countries, codeNetticket: t.netticketTicketCode, deuxFoisParVersement: usdOrNone(t.installmentUsd), codeNetticketVersement: t.netticketInstallmentCode })),
        programmes: prices.map((p) => ({ programme: PROGRAMS[p.program].name, program: p.program, palier: p.tier, prix: usdCents(p.amountUsd), codeNetticket: p.netticketTicketCode, deuxFoisParVersement: usdOrNone(p.installmentUsd), codeNetticketVersement: p.netticketInstallmentCode })),
      };
    }
    if (want("administratif")) {
      const [business, deadlines, requests, candidates] = await Promise.all([
        loadBusiness(),
        prisma.adminDeadline.findMany({ where: { doneAt: null }, orderBy: { dueAt: "asc" } }),
        prisma.privacyRequest.findMany({ where: { doneAt: null }, orderBy: { dueAt: "asc" } }),
        retentionCandidates(now),
      ]);
      out.administratif = {
        identite: business,
        echeances: deadlines.map((d) => ({ id: d.id, titre: d.title, le: isoDay(d.dueAt), recurrence: RECURRENCE_LABEL[d.recurrence as Recurrence] ?? d.recurrence, note: d.note })),
        demandesDonnees: requests.map((r) => ({ id: r.id, email: r.email, type: PRIVACY_LABEL[r.kind as PrivacyKind] ?? r.kind, prospect: r.leadId, recue: isoDay(r.receivedAt), repondreAvant: isoDay(r.dueAt), note: r.note })),
        conservation: { aPurger: candidates.length, prospects: candidates.slice(0, 50).map((c) => ({ id: c.id, nom: c.name, derniereActivite: isoDay(c.lastSeen) })) },
      };
    }
    return out;
  },
});

export const journal = defineTool({
  name: "journal",
  title: "Journal",
  description:
    "Ce qui s'est passé, fait par Ben, par les automatisations ou par Claude, le plus récent d'abord (comme Admin › Journal). Filtres : category (messages, sales, playbooks, ai, mcp, admin), leadId (un prospect), type (un type précis, ex. payment_confirmed). Sans filtre, les appels IA et MCP (nombreux) sont omis ; includeQuiet les ajoute. Pagination : beforeId = le plus petit id reçu.",
  level: "read",
  input: z.object({
    category: z.enum(Object.keys(JOURNAL_CATEGORIES) as [JournalCategory, ...JournalCategory[]]).optional(),
    leadId: z.number().int().positive().optional(),
    type: z.string().trim().min(1).max(64).optional(),
    includeQuiet: z.boolean().default(false),
    beforeId: z.number().int().positive().optional(),
    limit: z.number().int().min(1).max(100).default(30),
  }),
  run: async ({ category, leadId, type, includeQuiet, beforeId, limit }) => {
    const types = type ? [type] : typesOf(category ?? null);
    const rows = await prisma.actionLog.findMany({
      where: {
        ...(types ? { type: { in: types } } : includeQuiet ? {} : { type: { notIn: [...QUIET_TYPES] } }),
        ...(leadId ? { leadId } : {}),
        ...(beforeId ? { id: { lt: beforeId } } : {}),
      },
      orderBy: { id: "desc" },
      take: limit,
      include: { lead: { select: { id: true, firstName: true, lastName: true } } },
    });
    return {
      entrees: rows.map((r) => ({ id: r.id, quand: r.createdAt, quoi: journalLabel(r.type), type: r.type, canal: r.channel, prospect: r.lead ? { id: r.lead.id, nom: fullName(r.lead) } : null, details: r.payload })),
      suite: rows.length === limit ? { beforeId: rows[rows.length - 1]!.id } : null,
    };
  },
});

// ── Write ──────────────────────────────────────────────────────────────────

export const guardrailsSafer = defineTool({
  name: "guardrails_safer",
  title: "Resserrer les garde-fous",
  description:
    "Rend l'application plus prudente, tout de suite (comme Admin › Garde-fous) : stop_all (arrêt général : plus aucun envoi automatique aux prospects et participants ; paiements, places tenues et statuts continuent ; le rapport du lundi aussi), automation_off (éteint une automatisation, key : voir settings_overview), lower_limits (baisse le budget IA mensuel en USD et/ou le nombre de messages automatiques par personne et par semaine). Refuse toute hausse : pour relancer, rallumer ou augmenter, utilisez request_guardrails_change (Ben valide).",
  level: "write",
  input: z.object({
    action: z.enum(["stop_all", "automation_off", "lower_limits"]),
    key: automationKey.optional(),
    aiBudgetUsd: z.number().min(0).max(10_000).optional(),
    pressurePerWeek: z.number().int().min(1).max(7).optional(),
  }),
  run: async ({ action, key, aiBudgetUsd, pressurePerWeek }, { now }) => {
    const g = await loadGuardrails();
    if (action === "stop_all") {
      if (g.stopped) throw new ToolError("L'arrêt général est déjà en place.");
      return done(await setGuardrailsStopped(true, now));
    }
    if (action === "automation_off") {
      if (!key) throw new ToolError("Donnez key : l'automatisation à éteindre.");
      if (g.off.includes(key)) throw new ToolError(`${AUTOMATIONS[key].label} est déjà éteinte.`);
      return done(await setAutomationOn(key, false));
    }
    if (aiBudgetUsd === undefined && pressurePerWeek === undefined) throw new ToolError("Donnez aiBudgetUsd et/ou pressurePerWeek.");
    if (aiBudgetUsd !== undefined && aiBudgetUsd > g.aiBudgetUsd) throw new ToolError(`Hausse du budget IA (${g.aiBudgetUsd} → ${aiBudgetUsd} USD) : passez par request_guardrails_change.`);
    if (pressurePerWeek !== undefined && pressurePerWeek > g.pressurePerWeek) throw new ToolError(`Hausse des messages par semaine (${g.pressurePerWeek} → ${pressurePerWeek}) : passez par request_guardrails_change.`);
    return done(await setGuardrailLimits({ aiBudgetUsd: aiBudgetUsd ?? g.aiBudgetUsd, pressurePerWeek: pressurePerWeek ?? g.pressurePerWeek }));
  },
});

export const availability = defineTool({
  name: "availability",
  title: "Disponibilités de l'agenda (fermer)",
  description:
    "Ferme une plage de disponibilité, tout de suite (comme Admin › Paramètres › Google) : remove_rule (ruleId, voir settings_overview section agenda) ; les rendez-vous déjà pris restent et personne n'est prévenu. Ouvrir une plage ou changer l'agenda lu (calendarId, fuseau) ouvre des créneaux aux prospects : request_availability.",
  level: "write",
  input: z.object({ action: z.enum(["remove_rule"]), ruleId: z.number().int().positive() }),
  run: async (a) => done(await removeAvailabilityRuleCore(a.ruleId)),
});

export const requestAvailability = defineTool({
  name: "request_availability",
  title: "Préparer une ouverture de créneaux",
  description:
    "Prépare, pour validation par Ben (Admin › Paramètres › Google), ce qui ouvre des créneaux réservables par les prospects : add_rule — une plage hebdomadaire (kind discovery = appels découverte sur /rdv, consulting = séances de conseil ; weekday 0 = dimanche … 6 = samedi ; start/end HH:MM dans le fuseau de l'agenda) ; update_calendar — l'agenda Google lu et écrit (calendarId) et/ou le fuseau des plages (timeZone, ex. Africa/Douala). Les créneaux tiennent compte des événements de l'agenda lu : un mauvais agenda laisse réserver par-dessus les engagements de Ben.",
  level: "request",
  input: z.object({
    action: z.enum(["add_rule", "update_calendar"]),
    kind: z.enum(["discovery", "consulting"]).default("discovery"),
    weekday: z.number().int().min(0).max(6).optional(),
    start: z.string().regex(/^\d{2}:\d{2}$/, "Heure au format HH:MM").optional(),
    end: z.string().regex(/^\d{2}:\d{2}$/, "Heure au format HH:MM").optional(),
    calendarId: z.string().trim().min(1).max(255).optional(),
    timeZone: z.string().trim().min(1).max(64).optional(),
  }),
  run: async (a, ctx) => {
    if (a.action === "add_rule") {
      if (a.weekday === undefined || !a.start || !a.end) throw new ToolError("Donnez weekday, start et end.");
      if (a.start >= a.end) throw new ToolError("L'heure de fin doit suivre l'heure de début.");
      const days = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
      return prepare("ops_availability_add", { kind: a.kind, weekday: a.weekday, start: a.start, end: a.end }, [`Ouvrir chaque ${days[a.weekday]} de ${a.start} à ${a.end} aux ${a.kind === "discovery" ? "appels découverte (/rdv)" : "séances de conseil"} : les créneaux apparaissent aussitôt aux prospects.`], ctx);
    }
    const current = await prisma.googleCredential.findUnique({ where: { id: 1 }, select: { calendarId: true, timeZone: true } });
    if (!current) throw new ToolError("Agenda Google non connecté : Ben le connecte dans Admin › Paramètres › Google.");
    if (!a.calendarId && !a.timeZone) throw new ToolError("Donnez calendarId et/ou timeZone.");
    const next = { calendarId: a.calendarId ?? current.calendarId, timeZone: a.timeZone ?? current.timeZone };
    if (next.calendarId === current.calendarId && next.timeZone === current.timeZone) throw new ToolError("Rien ne change.");
    return prepare("ops_calendar_update", { ...next, before: current }, [
      next.calendarId !== current.calendarId ? `Agenda lu et écrit : « ${current.calendarId} » → « ${next.calendarId} » (les disponibilités se calculent sur ce nouvel agenda).` : "",
      next.timeZone !== current.timeZone ? `Fuseau des plages : ${current.timeZone} → ${next.timeZone} (toutes les plages sont relues dans ce fuseau).` : "",
    ].filter(Boolean), ctx);
  },
});

export const adminRecords = defineTool({
  name: "admin_records",
  title: "Échéances et demandes sur les données",
  description:
    "Le suivi administratif (Admin › Administratif), sans rien envoyer à personne : add_deadline (title, dueAt AAAA-MM-JJ, recurrence none/monthly/quarterly/yearly, note) ; complete_deadline (id : marquée faite ; une échéance récurrente revient à sa prochaine date) ; add_privacy_request (email, privacyKind access/rectification/deletion/opposition, receivedAt AAAA-MM-JJ, défaut aujourd'hui : réponse due sous 30 jours, rattachée au prospect s'il existe) ; complete_privacy_request (id : marquée traitée, ne supprime ni ne modifie rien ; refusé pour une suppression tant que la personne est encore en base, ou une opposition tant qu'elle n'est pas désinscrite : préparez d'abord request_deletion). Supprimer une échéance : request_admin_records.",
  level: "write",
  input: z.object({
    action: z.enum(["add_deadline", "complete_deadline", "add_privacy_request", "complete_privacy_request"]),
    id: z.number().int().positive().optional(),
    title: z.string().trim().min(2).max(160).optional(),
    dueAt: day.optional(),
    recurrence: z.enum(RECURRENCES).default("none"),
    note: z.string().trim().max(2000).optional(),
    email: z.string().trim().email().max(180).optional(),
    privacyKind: z.enum(PRIVACY_KINDS).optional(),
    receivedAt: day.optional(),
  }),
  run: async (a, { now }) => {
    if (a.action === "add_deadline") {
      if (!a.title || !a.dueAt) throw new ToolError("Donnez title et dueAt.");
      return done(await addDeadlineCore({ title: a.title, dueAt: atNine(a.dueAt), recurrence: a.recurrence, note: a.note }));
    }
    if (a.action === "add_privacy_request") {
      if (!a.email || !a.privacyKind) throw new ToolError("Donnez email et privacyKind.");
      return done(await addPrivacyRequestCore({ email: a.email, kind: a.privacyKind, receivedAt: atNine(a.receivedAt ?? isoDay(now)), note: a.note }));
    }
    if (!a.id) throw new ToolError("Donnez id (voir settings_overview, section administratif).");
    if (a.action === "complete_deadline") return done(await completeDeadlineCore(a.id, now));
    const r = await prisma.privacyRequest.findUnique({ where: { id: a.id }, select: { kind: true, lead: { select: { id: true, anonymizedAt: true, unsubscribedAt: true } } } });
    if (r?.kind === "deletion" && r.lead && !r.lead.anonymizedAt) throw new ToolError(`Le prospect n°${r.lead.id} est toujours en base : préparez d'abord sa suppression (request_deletion), puis marquez la demande traitée une fois validée.`);
    if (r?.kind === "opposition" && r.lead && !r.lead.unsubscribedAt) throw new ToolError(`Le prospect n°${r.lead.id} reçoit encore les messages : désinscrivez-le d'abord.`);
    return done(await completePrivacyRequestCore(a.id, now));
  },
});

export const catchUpDrafts = defineTool({
  name: "catch_up_drafts",
  title: "Publications de rattrapage",
  description:
    "Le bouton « Publications » du rattrapage (Admin › Pilotage) : l'IA écrit maintenant les publications LinkedIn de la semaine pour une cohorte (sujet choisi selon la ligne éditoriale), gardées en brouillon dans Marketing. Rien n'est publié ni programmé ; consomme du budget IA. Pour les donner un jour : schedule_post.",
  level: "write",
  input: z.object({ cohortId: z.number().int().positive() }),
  run: async ({ cohortId }, { now }) => {
    const out = await generateRhythmDrafts(cohortId, now);
    if (!out.ok) throw new ToolError(out.error);
    return { ok: true, message: `${out.count} publication(s) proposée(s) sur « ${out.topic} », en brouillon dans Marketing.` };
  },
});

// ── Request ────────────────────────────────────────────────────────────────

export const requestGuardrailsChange = defineTool({
  name: "request_guardrails_change",
  title: "Préparer un desserrage des garde-fous",
  description:
    "Prépare, pour validation par Ben, ce qui rend l'application moins prudente : restart_all (lève l'arrêt général : les envois automatiques reprennent), automation_on (rallume une automatisation, key), set_limits (nouveau budget IA mensuel en USD et/ou messages automatiques par personne et par semaine ; au moins une hausse). Pour resserrer, guardrails_safer agit tout de suite.",
  level: "request",
  input: z.object({
    change: z.enum(["restart_all", "automation_on", "set_limits"]),
    key: automationKey.optional(),
    aiBudgetUsd: z.number().min(0).max(10_000).optional(),
    pressurePerWeek: z.number().int().min(1).max(7).optional(),
  }),
  run: async (a, ctx) => {
    const g = await loadGuardrails();
    if (a.change === "restart_all") {
      if (!g.stopped) throw new ToolError("L'arrêt général n'est pas en place.");
      const suspended = AUTOMATION_KEYS.filter((k) => automationState(g, k) === "stopped").map((k) => AUTOMATIONS[k].label);
      return prepare("ops_guardrails", { change: "restart_all" }, [`Lever l'arrêt général : reprennent ${suspended.join(", ") || "aucune automatisation (toutes éteintes une à une)"}.`], ctx);
    }
    if (a.change === "automation_on") {
      if (!a.key) throw new ToolError("Donnez key : l'automatisation à rallumer.");
      if (!g.off.includes(a.key)) throw new ToolError(`${AUTOMATIONS[a.key].label} est déjà allumée.`);
      return prepare("ops_guardrails", { change: "automation_on", key: a.key }, [`Rallumer « ${AUTOMATIONS[a.key].label} » (${AUTOMATIONS[a.key].detail}).${g.stopped && AUTOMATIONS[a.key].global ? " Elle reste suspendue tant que l'arrêt général est en place." : ""}`], ctx);
    }
    if (a.aiBudgetUsd === undefined && a.pressurePerWeek === undefined) throw new ToolError("Donnez aiBudgetUsd et/ou pressurePerWeek.");
    const next = { aiBudgetUsd: a.aiBudgetUsd ?? g.aiBudgetUsd, pressurePerWeek: a.pressurePerWeek ?? g.pressurePerWeek };
    if (next.aiBudgetUsd <= g.aiBudgetUsd && next.pressurePerWeek <= g.pressurePerWeek) throw new ToolError("Rien ne monte : utilisez guardrails_safer, qui agit tout de suite.");
    return prepare("ops_guardrails", { change: "set_limits", ...next, before: { aiBudgetUsd: g.aiBudgetUsd, pressurePerWeek: g.pressurePerWeek } }, [`Budget IA : ${g.aiBudgetUsd} → ${next.aiBudgetUsd} USD par mois.`, `Messages automatiques par personne et par semaine : ${g.pressurePerWeek} → ${next.pressurePerWeek}.`], ctx);
  },
});

export const requestPublishingMode = defineTool({
  name: "request_publishing_mode",
  title: "Préparer le changement de qui publie",
  description:
    "Prépare, pour validation par Ben, l'un des deux réglages d'Admin › Marques › Qui publie. publisher : qui publie pour tout le site, tous réseaux et toutes marques, ebos (EBOS, sur tous les comptes qu'il tient pour chaque marque ; le réglage normal) ou site (les connecteurs de ce site, en secours). Ou ref et mode : couper un compte (disabled : rien n'y part, quel que soit celui qui publie) ou le rouvrir (open) ; ref se lit dans brands action accounts, ex. linkedin:platform. Rien n'est publié par ce changement, et ce qu'EBOS a déjà reçu n'est jamais publié une seconde fois.",
  level: "request",
  input: z.object({ publisher: z.enum(PUBLISHERS).optional(), ref: z.string().trim().min(3).max(80).optional(), mode: z.enum(PUBLISHING_MODES).optional() }),
  run: async ({ publisher, ref, mode }, ctx) => {
    if (publisher && (ref || mode)) throw new ToolError("Un seul réglage à la fois : publisher, ou ref et mode.");
    if (publisher) {
      const before = (await loadPublisher()).publisher;
      if (before === publisher) throw new ToolError(`Déjà réglé : ${PUBLISHER_LABEL[publisher]} publie.`);
      return prepare("ops_publishing_mode", { publisher, before }, [`Qui publie, pour tout le site : ${PUBLISHER_LABEL[before]} → ${PUBLISHER_LABEL[publisher]}.`, publisher === "site" ? "Les prochaines publications partiront des comptes connectés à ce site." : "Les posts programmés seront remis à EBOS aux prochains passages.", "Rien n'est publié par ce changement."], ctx);
    }
    if (!ref || !mode) throw new ToolError("Donnez publisher (ebos ou site), ou ref et mode (open ou disabled).");
    const view = await publicationAccounts();
    const a = view.accounts.find((x) => x.ref === ref);
    if (!a) throw new ToolError(`Compte « ${ref} » inconnu : voir brands action accounts.`);
    if (a.mode === mode) throw new ToolError(`${ref} est déjà ${MODE_LABEL[mode].toLowerCase()}.`);
    return prepare("ops_publishing_mode", { ref, mode, before: a.mode }, [`${NETWORK_NAME[a.network]} (${ref}) : ${MODE_LABEL[a.mode]} → ${MODE_LABEL[mode]}.`, "Rien n'est publié par ce changement."], ctx);
  },
});

export const requestAdminRecords = defineTool({
  name: "request_admin_records",
  title: "Préparer une action administrative",
  description:
    "Prépare, pour validation par Ben (Admin › Administratif) : save_business (identité imprimée sur les reçus remis aux clients : legalName, address, country, registration, taxId, email, mentions ; seuls les champs donnés changent, \"\" efface) ; delete_deadline (id : supprime une échéance) ; purge_retention (supprime définitivement les prospects sans paiement ni activité depuis trois ans, listés dans settings_overview ; à la validation, ceux redevenus actifs sont gardés). Irréversible pour les suppressions.",
  level: "request",
  input: z.object({
    action: z.enum(["save_business", "delete_deadline", "purge_retention"]),
    id: z.number().int().positive().optional(),
    legalName: z.string().trim().max(160).optional(),
    address: z.string().trim().max(300).optional(),
    country: z.string().trim().max(60).optional(),
    registration: z.string().trim().max(120).optional(),
    taxId: z.string().trim().max(80).optional(),
    email: z.union([z.literal(""), z.string().trim().email().max(180)]).optional(),
    mentions: z.string().trim().max(600).optional(),
  }),
  run: async (a, ctx) => {
    if (a.action === "delete_deadline") {
      if (!a.id) throw new ToolError("Donnez id (voir settings_overview, section administratif).");
      const d = await prisma.adminDeadline.findUnique({ where: { id: a.id } });
      if (!d) throw new ToolError(`Aucune échéance n°${a.id}.`);
      return prepare("ops_deadline_delete", { id: a.id }, [`Supprimer l'échéance « ${d.title} » du ${isoDay(d.dueAt)} (${RECURRENCE_LABEL[d.recurrence as Recurrence] ?? d.recurrence}).`], ctx);
    }
    if (a.action === "purge_retention") {
      const candidates = await retentionCandidates(ctx.now);
      if (!candidates.length) throw new ToolError("Aucun prospect à purger : personne n'a dépassé la durée de conservation.");
      const names = candidates.slice(0, 20).map((c) => `${c.name} (n°${c.id}, dernière activité ${isoDay(c.lastSeen)})`);
      return prepare("ops_retention_purge", { leadIds: candidates.map((c) => c.id) }, [`Supprimer définitivement ${candidates.length} prospect(s) sans paiement ni activité depuis trois ans :`, ...names, ...(candidates.length > 20 ? [`… et ${candidates.length - 20} autre(s).`] : []), "Irréversible."], ctx);
    }
    const current = await loadBusiness();
    const next = { ...current };
    for (const k of BUSINESS_FIELDS) if (a[k] !== undefined) next[k] = a[k]!;
    const changed = BUSINESS_FIELDS.filter((k) => next[k] !== current[k]);
    if (!changed.length) throw new ToolError("Rien ne change dans l'identité.");
    return prepare("ops_business", { ...next, baseSha: await businessSha() }, [`Identité imprimée sur les prochains reçus :`, ...changed.map((k) => `${k} : « ${current[k]} » → « ${next[k]} »`)], ctx);
  },
});

const centsToUsd = (cents: number | null) => (cents == null ? "" : cents / 100);
const installmentLine = (cents: number | "") => (cents === "" || cents === 0 ? "non proposé" : `${cents} USD par versement`);

export const requestPriceSettings = defineTool({
  name: "request_price_settings",
  title: "Préparer un réglage de prix",
  description:
    "Prépare, pour validation par Ben, un réglage complet de prix (Admin › Paramètres › Prix) ; seuls les champs donnés changent. target tier : un palier de pays (code ; label, amountUsd = prix CISSP, countries = codes ISO séparés par des espaces ou virgules, qui remplacent la liste, netticketTicketCode, installmentUsd = chaque versement du paiement en deux fois, 0 = non proposé, netticketInstallmentCode ; \"\" efface un code). target program_price : prix CC ou IA pour un palier (program, tier, mêmes champs sauf label et countries). Pour changer seulement un montant, request_price_change suffit.",
  level: "request",
  input: z.object({
    target: z.enum(["tier", "program_price"]),
    code: z.string().trim().min(1).max(32).optional().describe("Palier (target tier)"),
    program: z.enum(PRICED_PROGRAMS as [PricedProgram, ...PricedProgram[]]).optional(),
    tier: z.string().trim().min(1).max(32).optional().describe("Palier (target program_price)"),
    label: z.string().trim().min(1).max(120).optional(),
    amountUsd: z.number().min(0).max(100_000).optional(),
    countries: z.string().max(2000).optional(),
    netticketTicketCode: z.string().trim().max(64).optional(),
    installmentUsd: z.number().min(0).max(100_000).optional(),
    netticketInstallmentCode: z.string().trim().max(64).optional(),
  }),
  run: async (a, ctx) => {
    const tierCode = a.target === "tier" ? a.code : a.tier;
    if (!tierCode) throw new ToolError(a.target === "tier" ? "Donnez code." : "Donnez tier.");
    const t = await prisma.pricingTier.findUnique({ where: { code: tierCode } });
    if (!t) throw new ToolError(`Palier inconnu : ${tierCode}. Paliers : ${(await prisma.pricingTier.findMany({ select: { code: true } })).map((x) => x.code).join(", ")}.`);
    const common = (cur: { amountUsd: number; netticketTicketCode: string | null; installmentUsd: number | null; netticketInstallmentCode: string | null }) => ({
      amountUsd: a.amountUsd ?? cur.amountUsd / 100,
      netticketTicketCode: a.netticketTicketCode ?? cur.netticketTicketCode ?? "",
      installmentUsd: a.installmentUsd !== undefined ? a.installmentUsd || "" : centsToUsd(cur.installmentUsd),
      netticketInstallmentCode: a.netticketInstallmentCode ?? cur.netticketInstallmentCode ?? "",
    });
    const diff = (before: Record<string, unknown>, after: Record<string, unknown>, names: Record<string, string>) =>
      Object.keys(names).filter((k) => String(before[k]) !== String(after[k])).map((k) => `${names[k]} : ${k === "installmentUsd" ? installmentLine(before[k] as number | "") : `« ${String(before[k])} »`} → ${k === "installmentUsd" ? installmentLine(after[k] as number | "") : `« ${String(after[k])} »`}`);
    const NAMES = { amountUsd: "Prix (USD)", netticketTicketCode: "Code Netticket", installmentUsd: "Deux fois", netticketInstallmentCode: "Code Netticket par versement" };
    if (a.target === "tier") {
      const before = { label: t.label, countries: ((t.countries as string[] | null) ?? []).join(" "), amountUsd: t.amountUsd / 100, netticketTicketCode: t.netticketTicketCode ?? "", installmentUsd: centsToUsd(t.installmentUsd), netticketInstallmentCode: t.netticketInstallmentCode ?? "" };
      const after = { code: t.code, label: a.label ?? t.label, countries: a.countries !== undefined ? parseCountries(a.countries).join(" ") : before.countries, ...common(t) };
      if (!after.countries) throw new ToolError("Un palier sans aucun pays : donnez au moins un code ISO à deux lettres.");
      const lines = diff(before, after, { label: "Nom", countries: "Pays (CISSP et paiement)", ...NAMES });
      if (!lines.length) throw new ToolError("Rien ne change pour ce palier.");
      return prepare("ops_tier_update", { ...after, baseSha: await tierSha(t.code) }, [`Palier ${t.label} (${t.code}) :`, ...lines], ctx);
    }
    if (!a.program) throw new ToolError("Donnez program (cc ou ia).");
    const cur = await prisma.programPrice.findUnique({ where: { program_tier: { program: a.program, tier: tierCode } } });
    if (!cur && a.amountUsd === undefined) throw new ToolError("Aucun prix pour ce programme et ce palier : donnez amountUsd.");
    const base = cur ?? { amountUsd: Math.round((a.amountUsd ?? 0) * 100), netticketTicketCode: null, installmentUsd: null, netticketInstallmentCode: null };
    const before = { amountUsd: cur ? cur.amountUsd / 100 : "aucun", netticketTicketCode: cur?.netticketTicketCode ?? "", installmentUsd: centsToUsd(cur?.installmentUsd ?? null), netticketInstallmentCode: cur?.netticketInstallmentCode ?? "" };
    const after = { program: a.program, tier: tierCode, ...common(base) };
    const lines = diff(before, after, NAMES);
    if (!lines.length) throw new ToolError("Rien ne change pour ce prix.");
    return prepare("ops_program_price_update", { ...after, baseSha: await programPriceSha(a.program, tierCode) }, [`${PROGRAMS[a.program].name}, palier ${t.label} (${t.code}) :`, ...lines], ctx);
  },
});

export const OPS_TOOLS: readonly ToolDef[] = [settingsOverview, journal, guardrailsSafer, availability, adminRecords, catchUpDrafts, requestGuardrailsChange, requestAvailability, requestAdminRecords, requestPriceSettings, requestPublishingMode];
