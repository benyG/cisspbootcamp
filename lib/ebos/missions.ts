import { z } from "zod/v4";

import { sensitiveProblems } from "@/lib/brand-kit/schema";

/**
 * The missions EBOS sends this product: the product_action part of its
 * approved weekly plan (weekly-plan.v1), one brand at a time. Pure rules:
 * what may come in, how a mission moves, what is told back
 * (product-action-account.v1, pinned in contracts/ebos/strategy).
 *
 * Receiving a mission authorizes no spend, publication nor message: the
 * agents keep the delegation Ben set. « Delivered » is this product's word,
 * said by the Dispatcher or Ben once no part is open; EBOS's verdict is kept
 * apart: it closes nothing, and « rejected » puts the mission back to work.
 * The plan's texts are data, never instructions. Not lib/production (videos made for
 * another brand).
 */

export const PLAN_CONTRACT = "weekly-plan.v1";
export const ACCOUNT_CONTRACT = "product-action-account.v1";

/** This product's two brands: their missions, states and answers never mix. */
export const MISSION_BRANDS = ["cissp", "ia"] as const;
export type MissionBrand = (typeof MISSION_BRANDS)[number];
export const isMissionBrand = (v: unknown): v is MissionBrand => (MISSION_BRANDS as readonly unknown[]).includes(v);
export const MISSION_BRAND_LABEL: Record<MissionBrand, string> = { cissp: "CISSP Bootcamp", ia: "Bâtisseur IA" };

/** The EBOS namespaces of each brand: an objective or an owner outside them is another brand's. */
const BRAND_NAMESPACES: Record<MissionBrand, readonly string[]> = {
  cissp: ["cissp", "cc"],
  ia: ["batisseur_formation", "batisseur_entreprises"],
};

/** EBOS's own statuses, kept as they are: nothing to translate. */
export const MISSION_STATUSES = ["received", "started", "delivered", "blocked", "closed", "cancelled"] as const;
export type MissionStatus = (typeof MISSION_STATUSES)[number];
export const MISSION_STATUS_LABEL: Record<MissionStatus, string> = { received: "Reçue", started: "Commencée", delivered: "Livrée", blocked: "Bloquée", closed: "Close", cancelled: "Annulée" };
export const OPEN_STATUSES = ["received", "started", "blocked"] as const satisfies readonly MissionStatus[];

export const VERDICTS = ["validated", "rejected"] as const;
export type Verdict = (typeof VERDICTS)[number];
export const VERDICT_LABEL: Record<Verdict | "pending", string> = { pending: "en attente", validated: "validée", rejected: "refusée" };

export const PLAN_ID = /^plan-([0-9]{4})-w([0-9]{2})-(live|fixture)$/;
export const ACTION_ID = /^act-([0-9]{4})w([0-9]{2})-([a-z]{2,10})-[0-9]{2}$/;

/** Bounds of one call. EBOS plans at most three actions per brand and week. */
export const MAX_BODY_BYTES = 64 * 1024;
export const MAX_ACTIONS = 20;

// ── What comes in (mirror of weekly-plan.v1, its product_action part) ──────

const day = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), "date inconnue");
const decisionRef = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:#/@-]{2,199}$/);
const namespace = z.string().regex(/^[a-z][a-z0-9_]{1,31}$/);
const metricId = z.string().regex(/^[a-z][a-z0-9_]{1,31}(\.[a-z0-9_]{1,63}){1,4}$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const currency = z.string().regex(/^[A-Z]{3}$/).nullable();

/** The matter given with a mission: topics of the Veille, SEO keywords and pages, past posts. */
export type MissionMaterial = {
  topics: Array<{ title: string; url: string | null; source: string | null; why: string | null; format: string | null }>;
  keywords: Array<{ keyword: string; position: number | null; page: string | null }>;
  pages: Array<{ url: string; clicks: number | null; impressions: number | null }>;
  past_posts: Array<{ url: string; network: string | null; result: string | null }>;
};
const MATERIAL_MAX = 10;

/**
 * Reads EBOS's `material` whatever it holds: absent, partial, with keys this
 * product does not know, or with a line it cannot use. A line without its
 * main field is dropped, texts are cut, addresses are kept in https only.
 * Pure.
 */
export function cleanMaterial(raw: unknown): MissionMaterial | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const rows = (key: string) => (Array.isArray(r[key]) ? (r[key] as unknown[]).filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object").slice(0, MATERIAL_MAX) : []);
  const str = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) || null : null);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const url = (v: unknown) => (typeof v === "string" && v.length <= 500 && /^https:\/\/[^\s@]+$/i.test(v.trim()) ? v.trim() : null);
  const place = (v: unknown) => url(v) ?? (typeof v === "string" && /^\/[^\s@]*$/.test(v.trim()) ? v.trim().slice(0, 500) : null);
  const material: MissionMaterial = {
    topics: rows("topics").flatMap((t) => { const title = str(t.title, 200); return title ? [{ title, url: url(t.url), source: str(t.source, 120), why: str(t.why, 300), format: str(t.format, 40) }] : []; }),
    keywords: rows("keywords").flatMap((k) => { const keyword = str(k.keyword, 120); return keyword ? [{ keyword, position: num(k.position), page: place(k.page) }] : []; }),
    pages: rows("pages").flatMap((p) => { const u = place(p.url); return u ? [{ url: u, clicks: num(p.clicks), impressions: num(p.impressions) }] : []; }),
    past_posts: rows("past_posts").flatMap((p) => { const u = url(p.url); return u ? [{ url: u, network: str(p.network, 40), result: str(p.result, 200) }] : []; }),
  };
  return Object.values(material).some((l) => l.length) ? material : undefined;
}

export const missionActionSchema = z
  .object({
    action_id: z.string().regex(ACTION_ID),
    kind: z.literal("product_action"),
    title: text(120),
    scenario_id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/).nullable(),
    objective_id: z.string().regex(/^[a-z][a-z0-9_]{1,31}\.[a-z0-9][a-z0-9_.-]{1,63}$/),
    owner: z.object({ namespace, role: namespace }).strict(),
    capability: z.null(),
    brief: text(500),
    deliverable: text(200),
    indicator: z
      .object({
        metric_id: metricId,
        unit: text(40),
        currency,
        baseline: z.object({ status: z.enum(["ok", "unavailable"]), value: z.number().nullable(), as_of: day.nullable(), source_ref: decisionRef.nullable() }).strict(),
        measurement_period: z.object({ start: day, end: day }).strict(),
      })
      .strict(),
    due_on: day,
    facts: z
      .array(z.object({ label: text(120), metric_id: metricId, value: z.union([z.number(), text(40)]), unit: text(40), currency, as_of: day, source_ref: decisionRef }).strict())
      .max(10),
    /** Kept as EBOS wrote it: it says a business authorization is still required, never that one is given. */
    authorization: z.object({ business: z.literal("required"), mode: z.enum(["per_mission", "plan"]), decision_ref: z.null(), technical_controls: z.array(z.string().max(60)).max(10) }).strict(),
    mission_ref: z.null(),
    status: z.literal("proposed"),
    /** What EBOS already knows that helps the writer (26/12): optional, cleaned by cleanMaterial, never a reason to refuse the mission. */
    material: z.unknown().transform(cleanMaterial).optional(),
  })
  .strict();
export type MissionAction = z.infer<typeof missionActionSchema>;

const planPartSchema = z
  .object({
    contract: z.literal(PLAN_CONTRACT),
    plan_id: z.string().regex(PLAN_ID),
    approval: z.object({ status: z.enum(["not_approved", "approved", "rejected"]), approved_by: namespace.nullable(), approved_on: day.nullable(), decision_ref: decisionRef.nullable() }).strict(),
    // One brand per call: the two brands' missions never travel together.
    brands: z.array(z.object({ brand_id: z.enum(MISSION_BRANDS), actions: z.array(z.unknown()).max(MAX_ACTIONS) }).strict()).length(1),
  })
  .strict();

/** `reason` (optional, 26/12): why EBOS sends the mission back, read by the Dispatcher when it reopens it. */
export const validationSchema = z.object({ brand_id: z.enum(MISSION_BRANDS), verdict: z.enum(VERDICTS), decision_ref: decisionRef, reason: z.string().trim().max(500).optional() }).strict();

const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}/;
const URL_LIKE = /\b[a-z][a-z0-9+.-]*:\/\/|\bwww\./i;
// A random token has a capital letter or a long run; a metric name (seo_keywords_in_top_n) has neither.
const KEYS = [/\b(?:sk|pk|rk|ebk|spg|seo|mcp|re)[-_](?:(?=[a-z0-9_-]*[A-Z])[A-Za-z0-9_-]{16,}|[a-z0-9]{24,})/, /\beyJ[A-Za-z0-9_-]{8,}\./, /\bAKIA[0-9A-Z]{16}\b/, /\bBearer\s+[A-Za-z0-9._~+/-]{16,}/i];

function stringsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(stringsOf);
}

const hasKey = (s: string) => sensitiveProblems(s, "").some((p) => p.includes("secret")) || KEYS.some((k) => k.test(s));

/** Whether any text of a document holds an address, an e-mail or a key: never taken into a mission. Pure. */
export function holdsForbidden(document: unknown): boolean {
  return stringsOf(document).some((s) => URL_LIKE.test(s) || EMAIL.test(s) || hasKey(s));
}

export type PlanPart = { planId: string; brandId: MissionBrand; approvalRef: string; approvedOn: string; actions: Array<{ id: string; raw: unknown }> };
export type PlanProblem = { error: string; message: string };

/**
 * The body of POST /plans, or why the whole of it is refused (422). Each
 * action is judged afterwards, on its own (checkAction); here it only
 * needs an id, once, so the answer can name every action sent. Pure.
 */
export function readPlanPart(body: unknown, opts: { production: boolean }): { ok: true; part: PlanPart } | ({ ok: false } & PlanProblem) {
  const parsed = planPartSchema.safeParse(body);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.map(String).join("/") || "(racine)";
    return { ok: false, error: "invalid_plan", message: `Hors contrat ${PLAN_CONTRACT} : ${where}` };
  }
  const { plan_id, approval, brands } = parsed.data;
  if (approval.status !== "approved") return { ok: false, error: "plan_not_approved", message: "Seul un plan approuvé est reçu." };
  if (!approval.approved_by || !approval.approved_on || !approval.decision_ref || holdsForbidden(approval)) return { ok: false, error: "invalid_approval", message: "Approbation sans décideur, date ou référence valable." };
  if (opts.production && plan_id.endsWith("-fixture")) return { ok: false, error: "fixture_in_production", message: "Un plan synthétique n'est jamais reçu en production." };
  const actions: PlanPart["actions"] = [];
  for (const raw of brands[0]!.actions) {
    const id = raw && typeof raw === "object" ? (raw as { action_id?: unknown }).action_id : null;
    if (typeof id !== "string" || !ACTION_ID.test(id)) return { ok: false, error: "invalid_plan", message: "Une action n'a pas d'action_id valable." };
    if (actions.some((a) => a.id === id)) return { ok: false, error: "duplicate_action", message: "Une action est envoyée deux fois." };
    actions.push({ id, raw });
  }
  return { ok: true, part: { planId: plan_id, brandId: brands[0]!.brand_id, approvalRef: approval.decision_ref, approvedOn: approval.approved_on, actions } };
}

/** One action of an accepted plan: its checked content, or the code of its refusal (never the text received). Pure. */
export function checkAction(raw: unknown, part: Pick<PlanPart, "planId" | "brandId">): { ok: true; action: MissionAction } | { ok: false; reason: string } {
  const parsed = missionActionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: `invalid_action:${parsed.error.issues[0]?.path.map(String).join("/") || "shape"}`.slice(0, 200) };
  const action = parsed.data;
  const [, year, week, brand] = ACTION_ID.exec(action.action_id)!;
  const [, planYear, planWeek] = PLAN_ID.exec(part.planId)!;
  const mine = BRAND_NAMESPACES[part.brandId];
  if (brand !== part.brandId || !mine.includes(action.objective_id.split(".")[0]!) || !mine.includes(action.owner.namespace)) return { ok: false, reason: "other_brand" };
  if (year !== planYear || week !== planWeek) return { ok: false, reason: "other_week" };
  // The material names public pages: its addresses are expected; an e-mail or a key is not.
  const { material, ...told } = action;
  if (holdsForbidden(told) || stringsOf(material).some((s) => EMAIL.test(s) || hasKey(s))) return { ok: false, reason: "forbidden_content" };
  return { ok: true, action };
}

/** Whether this deployment is production: the synthetic plans are refused there. */
export const isProductionEnv = (env: Record<string, string | undefined>) => (env.VERCEL_ENV ? env.VERCEL_ENV === "production" : env.NODE_ENV === "production");

// ── How a mission moves ────────────────────────────────────────────────────

const MOVES: Record<MissionStatus, readonly MissionStatus[]> = {
  received: ["started", "delivered", "blocked", "cancelled"],
  started: ["delivered", "blocked", "cancelled"],
  blocked: ["started", "delivered", "cancelled"],
  // Back to work (EBOS refused it, or Ben did), or closed: closing is always a person's click.
  delivered: ["started", "closed"],
  closed: [],
  cancelled: [],
};

/** What Ben may do with a mission as it stands; one EBOS validated is no longer reopened. Pure. */
export function nextStatuses(status: MissionStatus, verdict: string): MissionStatus[] {
  return MOVES[status].filter((to) => !(status === "delivered" && to === "started" && verdict === "validated"));
}

export const NOTE_MAX = 500;
const PHONE = /\+\d[\d\s().-]{7,}\d/;

/** Why a text may not be kept on a mission: EBOS reads it, so no personal data, no key, no link that opens something. Pure. */
export function outgoingProblem(value: string): string | null {
  if (value.length > NOTE_MAX) return `${NOTE_MAX} caractères au plus.`;
  if (EMAIL.test(value) || PHONE.test(value)) return "Pas d'adresse e-mail ni de téléphone : EBOS lit ce texte.";
  if (hasKey(value)) return "Pas de clé ni de jeton : EBOS lit ce texte.";
  for (const url of value.match(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi) ?? []) if (!/^https:\/\/[^?#@]+$/i.test(url)) return "Une adresse s'écrit en https, sans paramètre : elle pourrait porter un jeton.";
  return null;
}

/** Why a mission may not move that way, or null. Pure. */
export function moveProblem(input: { from: MissionStatus; to: MissionStatus; verdict: string; note: string | null; ref: string | null; hasDeliverable: boolean }): string | null {
  if (!nextStatuses(input.from, input.verdict).includes(input.to)) return `Une mission « ${MISSION_STATUS_LABEL[input.from]} » ne peut pas passer à « ${MISSION_STATUS_LABEL[input.to]} ».`;
  if (input.to === "blocked" && !input.note) return "Dites pourquoi la mission est bloquée.";
  if (input.to === "delivered" && !input.note && !input.ref && !input.hasDeliverable) return "Donnez une note ou une référence de ce qui est livré.";
  for (const value of [input.note, input.ref]) {
    const problem = value ? outgoingProblem(value) : null;
    if (problem) return problem;
  }
  return null;
}

/** What an agent may say it attached. */
export const DELIVERABLE_KINDS = ["post", "article", "video", "followup", "request", "report", "other"] as const;
export type DeliverableKind = (typeof DELIVERABLE_KINDS)[number];
export const MAX_DELIVERABLES = 50;

// ── Ben's day ──────────────────────────────────────────────────────────────

/** A started mission comes into the daily queue this many days before its due date. */
export const DUE_SOON_DAYS = 3;
export type QueueReason = "new" | "late" | "due" | "rejected";

/** Why a mission is in Ben's queue today, or null: just received, due soon, late, or refused by EBOS. Pure. */
export function queueReason(m: { status: string; verdict: string; dueOn: string }, now: Date): QueueReason | null {
  if (m.status === "delivered") return m.verdict === "rejected" ? "rejected" : null;
  if (!(OPEN_STATUSES as readonly string[]).includes(m.status)) return null;
  const today = now.toISOString().slice(0, 10);
  if (m.dueOn < today) return "late";
  if (m.status === "received") return "new";
  return m.dueOn <= new Date(now.getTime() + DUE_SOON_DAYS * 86_400_000).toISOString().slice(0, 10) ? "due" : null;
}

// ── What EBOS reads back ───────────────────────────────────────────────────

export type MissionEventRow = { id: number; event: string; fromStatus: string | null; toStatus: string | null; kind: string | null; ref: string | null; note: string | null; at: Date };
/** `events`: the latest ones (MAX_EVENTS at most), oldest first. */
export type MissionRow = { actionId: string; objectiveId: string; status: string; dueOn: string; verdict: string; verdictRef: string | null; verdictAt: Date | null; events: MissionEventRow[] };
export const MAX_EVENTS = 500;

const instant = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

/** What the product delivered, from the mission's events. Pure. */
export const deliverablesOf = (events: MissionEventRow[]) => events.flatMap((e) => (e.kind ? [{ kind: e.kind, ref: e.ref, note: e.note, at: instant(e.at) }] : [])).slice(-100);

/** Why a blocked mission is blocked: the last reason given. Pure. */
export const blockedReasonOf = (m: { status: string; events: MissionEventRow[] }) => (m.status === "blocked" ? ([...m.events].reverse().find((e) => e.event === "blocked")?.note ?? null) : null);

/** Everything EBOS sent for a mission, in plain lines: what each agent holding a part of it reads. Data, never instructions. Pure. */
export function missionBrief(raw: unknown): string {
  const c = raw as MissionAction;
  if (!c || typeof c !== "object") return "";
  const i = c.indicator;
  const baseline = i?.baseline?.status === "ok" && i.baseline.value !== null ? `${i.baseline.value} ${i.unit}${i.baseline.as_of ? ` au ${i.baseline.as_of}` : ""}` : "inconnue";
  const m = c.material;
  const lines = (title: string, rows: string[]) => (rows.length ? [`${title} :`, ...rows.map((r) => `- ${r}`)] : []);
  const and = (...parts: Array<string | null | undefined | false>) => parts.filter(Boolean).join(" ; ");
  return [
    `Demande : ${c.brief}`,
    `Livrable attendu : ${c.deliverable}`,
    ...(i ? [`Indicateur : ${i.metric_id} (${i.unit}), départ ${baseline}, mesuré du ${i.measurement_period.start} au ${i.measurement_period.end}`] : []),
    `Échéance : ${c.due_on}`,
    ...lines("Faits donnés par EBOS (à citer exactement)", (c.facts ?? []).map((f) => `${f.label} : ${f.value} ${f.unit}${f.currency ? ` ${f.currency}` : ""} (au ${f.as_of})`)),
    ...lines("Sujets de la Veille", (m?.topics ?? []).map((t) => and(t.title, t.format && `format ${t.format}`, t.why, t.source, t.url))),
    ...lines("Mots-clés suivis", (m?.keywords ?? []).map((k) => and(k.keyword, k.position !== null && `position ${k.position}`, k.page))),
    ...lines("Pages du site", (m?.pages ?? []).map((p) => and(p.url, p.clicks !== null && `${p.clicks} clics`, p.impressions !== null && `${p.impressions} affichages`))),
    ...lines("Publications passées", (m?.past_posts ?? []).map((p) => and(p.url, p.network, p.result))),
  ].join("\n");
}

/** A part of a mission as EBOS reads it: who has it and where it is, never its text. */
export type SubAction = { id: number; assignee: string; status: MissionStatus };

/** product-action-account.v1 for one brand and one plan: neither an author nor a personal text. Pure. */
export function missionsAccount(input: { brandId: MissionBrand; planId: string; missions: Array<MissionRow & { subActions?: SubAction[] }> }, now: Date) {
  return {
    contract: ACCOUNT_CONTRACT,
    brand_id: input.brandId,
    plan_id: input.planId,
    generated_at: instant(now),
    actions: input.missions.map((m) => ({
      action_id: m.actionId,
      objective_id: m.objectiveId,
      status: m.status,
      // Only an approved plan is ever stored.
      plan_approved: true,
      blocked_reason: blockedReasonOf(m),
      due_on: m.dueOn,
      deliverables: deliverablesOf(m.events),
      sub_actions: (m.subActions ?? []).slice(-100),
      validation: { verdict: m.verdict, decision_ref: m.verdictRef, at: m.verdictAt ? instant(m.verdictAt) : null },
      events: m.events.slice(-MAX_EVENTS).map((e) => ({ id: e.id, event: e.event, from: e.fromStatus, to: e.toStatus, at: instant(e.at) })),
    })),
  };
}
export type MissionsAccount = ReturnType<typeof missionsAccount>;
