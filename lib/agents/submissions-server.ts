import { createHash } from "node:crypto";

import type { AgentTask, Prisma } from "@prisma/client";

import { publishAsAgent } from "@/lib/blog-agent-server";
import { prisma } from "@/lib/db";
import { type MissionBrand, type MissionStatus, missionBrief } from "@/lib/ebos/missions";
import { attachDeliverable, moveMission } from "@/lib/ebos/missions-server";
import { env } from "@/lib/env";

import { AGENTS, type AgentId } from "./registry";
import { type Piece, type ReviewKind, type ReviewResult, ensureReview, loadPiece, saveReview } from "./review-server";
import {
  BRAND_LABEL,
  type BoardSettings,
  DATA_RULE,
  type Deliverable,
  KIND_LABEL,
  type MissionRow,
  OPEN_SUBS,
  type PointAnswer,
  REVIEW_POINTS,
  SUB_STATUS_LABEL,
  SUB_STEP,
  type SubBrand,
  type SubRow,
  type SubStatus,
  TEAM_BOARD_KEY,
  TEAM_FEATURES,
  type Worker,
  addHistory,
  afterReview,
  boardSettingsSchema,
  canMove,
  deliverableHref,
  deliverablesOfRow,
  fence,
  isEscalated,
  overruleProblem,
  resolveBoardSettings,
} from "./submissions";

/**
 * The sub-missions, stored in agent_tasks (step « mission »): give one, hand
 * it in, review it, decide, and hand the whole mission back to EBOS. Every
 * change of status dates `statusAt`, which is what wakes the agent that must
 * act next (wake-server.ts). Rules in submissions.ts.
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
export type Review = { verdict: "pending" | "approved" | "returned" | "escalated"; by: string; reason: string; points: PointAnswer[]; at: string };

const no = (error: string) => ({ ok: false as const, error });
const journal = (type: string, payload: Prisma.InputJsonObject) => prisma.actionLog.create({ data: { type, payload } }).then(() => undefined, () => undefined);
const nameOf = (id: string) => (id in AGENTS ? AGENTS[id as AgentId].system : id === "ben" ? "Ben" : id);

// ── Settings ─────────────────────────────────────────────────────────────

export async function loadBoardSettings(): Promise<BoardSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: TEAM_BOARD_KEY } }).catch(() => null);
  return resolveBoardSettings(row?.value);
}

export async function saveBoardSettings(raw: unknown): Promise<BoardSettings> {
  const value = boardSettingsSchema.parse(raw);
  await prisma.siteSetting.upsert({ where: { key: TEAM_BOARD_KEY }, create: { key: TEAM_BOARD_KEY, value }, update: { value } });
  await journal("agent_team_settings_saved", { ...value, by: "ben" });
  return value;
}

/** What the chain spent on AI today (UTC). */
export async function teamSpentToday(now = new Date()): Promise<number> {
  const rows = await prisma.actionLog.findMany({ where: { type: "ai_usage", createdAt: { gte: new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`) } }, select: { payload: true } });
  return rows.reduce((sum, r) => {
    const p = r.payload as { feature?: string; usd?: number } | null;
    return (TEAM_FEATURES as readonly string[]).includes(p?.feature ?? "") && typeof p?.usd === "number" ? sum + p.usd : sum;
  }, 0);
}

// ── Reading ──────────────────────────────────────────────────────────────

const ROW = { id: true, parentId: true, brandId: true, ebosActionId: true, assignee: true, status: true, statusAt: true, createdAt: true, returns: true, title: true, review: true } as const;

/** The parts that may wake someone: the open ones, and all those of a mission still open. */
export async function chainState(): Promise<{ missions: MissionRow[]; subs: SubRow[] }> {
  const missions = await prisma.ebosAction.findMany({ where: { status: { in: ["received", "started"] } }, orderBy: [{ dueOn: "asc" }, { id: "asc" }], take: 60, select: { id: true, actionId: true, status: true, updatedAt: true, title: true } });
  const subs = await prisma.agentTask.findMany({ where: { step: SUB_STEP, OR: [{ status: { in: [...OPEN_SUBS] } }, { ebosActionId: { in: missions.map((m) => m.id) } }] }, orderBy: { id: "asc" }, take: 400, select: ROW });
  return { missions, subs };
}

export const getPart = (id: number) => prisma.agentTask.findFirst({ where: { id, step: SUB_STEP } });

const pieceOf = (part: Pick<AgentTask, "deliverables">): (Deliverable & { kind: ReviewKind }) | null => {
  const d = deliverablesOfRow(part.deliverables).at(-1);
  return d && (d.kind === "post" || d.kind === "article" || d.kind === "video") ? (d as Deliverable & { kind: ReviewKind }) : null;
};

/** The deliverable itself, as it reads now: the text, where it stands and its link. */
export async function readDeliverable(part: Pick<AgentTask, "deliverables" | "report" | "link">): Promise<{ text: string; state: string; link: string | null } | null> {
  const ref = pieceOf(part);
  if (!ref) return part.report ? { text: part.report, state: "texte remis", link: part.link } : null;
  const piece = await loadPiece(ref.kind, ref.id);
  if (!piece) return { text: "", state: `${KIND_LABEL[ref.kind]} n°${ref.id} introuvable`, link: null };
  return { text: piece.text, state: `${piece.label} : ${await whereItStands(ref, piece)}`, link: piece.link ?? part.link };
}

async function whereItStands(ref: { kind: ReviewKind; id: number }, piece: Piece): Promise<string> {
  if (ref.kind === "post") {
    const p = await prisma.marketingPost.findUnique({ where: { id: ref.id }, select: { publishedAt: true, linkedinUrn: true, scheduledFor: true, publishError: true } });
    if (p?.publishedAt || p?.linkedinUrn) return "publié";
    if (p?.publishError) return `publication en échec (${p.publishError})`;
    return p?.scheduledFor ? `programmé le ${p.scheduledFor.toISOString().slice(0, 10)}` : "pas encore programmé";
  }
  if (ref.kind === "article") {
    const a = await prisma.blogPost.findUnique({ where: { id: ref.id }, select: { status: true, publishAt: true } });
    return a?.status === "published" ? "en ligne" : a?.status === "scheduled" ? `programmé le ${a.publishAt?.toISOString().slice(0, 10)}` : "brouillon";
  }
  return piece.state === "ready" ? "prête, à valider par Ben avant publication" : piece.state === "failed" ? "rendu en échec" : "en production";
}

// ── Giving ───────────────────────────────────────────────────────────────

export type NewPart = { brand: SubBrand; mission?: string | null; parentId?: number | null; assignee: Worker; title: string; brief: string; expected: string; day?: string | null; channel?: string | null };

/** At most this many parts per mission, and this many open per brand: a split is a handful of pieces, never a flood. */
export const MAX_PARTS_PER_MISSION = 8;
export const MAX_OPEN_PER_BRAND = 24;

/** Gives a part of a mission (or a piece of the daily service) to an agent. The same assignment twice makes one part. */
export async function assignPart(input: NewPart, by: string, now = new Date()): Promise<Result<{ id: number; already: boolean }>> {
  const today = now.toISOString().slice(0, 10);
  const day = input.day ?? today;
  if (day < today) return no("Ce jour est passé : donnez aujourd’hui ou un jour à venir.");
  const parent = input.parentId ? await getPart(input.parentId) : null;
  if (input.parentId && (!parent || parent.brandId !== input.brand)) return no(`Partie n°${input.parentId} inconnue pour cette marque.`);
  // One level only: a video is ordered from a text; nothing is ordered from a video.
  if (parent?.parentId) return no("Une commande ne se découpe pas : elle est déjà une partie d’une autre.");
  const mission = input.mission ? await prisma.ebosAction.findUnique({ where: { actionId: input.mission } }) : parent?.ebosActionId ? await prisma.ebosAction.findUnique({ where: { id: parent.ebosActionId } }) : null;
  if (input.mission && (!mission || mission.brandId !== input.brand)) return no(`Aucune mission ${input.mission} pour cette marque.`);
  if (mission && mission.status !== "received" && mission.status !== "started" && mission.status !== "blocked") return no("Cette mission n’est plus ouverte.");
  const key = `sub:${mission?.id ?? "service"}:${createHash("sha256").update(JSON.stringify([input.brand, parent?.id ?? null, input.assignee, input.title.trim().toLowerCase(), mission ? null : today])).digest("hex").slice(0, 40)}`;
  const known = await prisma.agentTask.findUnique({ where: { idempotencyKey: key }, select: { id: true, status: true } });
  if (known && known.status !== "cancelled") return { ok: true, id: known.id, already: true };
  const [ofMission, ofBrand] = await Promise.all([
    mission ? prisma.agentTask.count({ where: { step: SUB_STEP, ebosActionId: mission.id, status: { not: "cancelled" } } }) : 0,
    prisma.agentTask.count({ where: { step: SUB_STEP, brandId: input.brand, status: { in: [...OPEN_SUBS] } } }),
  ]);
  if (ofMission >= MAX_PARTS_PER_MISSION) return no(`Déjà ${MAX_PARTS_PER_MISSION} parties pour cette mission : finissez-les d’abord.`);
  if (ofBrand >= MAX_OPEN_PER_BRAND) return no(`Déjà ${MAX_OPEN_PER_BRAND} parties ouvertes pour cette marque : finissez-les d’abord.`);
  const row = await prisma.agentTask.create({
    data: {
      step: SUB_STEP, mode: "execute", brandId: input.brand, parentId: parent?.id ?? null, ebosActionId: mission?.id ?? null, assignee: input.assignee, assignedBy: by.slice(0, 20),
      title: input.title.slice(0, 160), brief: input.brief.slice(0, 6000), expected: input.expected.slice(0, 500), day, channel: input.channel?.slice(0, 20) ?? null,
      status: "assigned", statusAt: now, history: addHistory([], { at: now.toISOString(), by, event: `Confiée à ${nameOf(input.assignee)}` }), idempotencyKey: known ? `${key}:${now.getTime()}`.slice(0, 80) : key,
    },
    select: { id: true },
  });
  if (mission?.status === "received") await moveMission({ id: mission.id, to: "started", actor: nameOf(by) }, now);
  await journal("agent_task_assigned", { task: row.id, brand: input.brand, mission: mission?.actionId ?? null, from: by, to: input.assignee, title: input.title.slice(0, 160) });
  return { ok: true, id: row.id, already: false };
}

type Change = { status?: SubStatus; event: string; note?: string; data?: Prisma.AgentTaskUpdateManyMutationInput };

/** One change of a part, recorded; it only applies when the part has not moved in between. */
async function change(part: AgentTask, by: string, c: Change, now: Date): Promise<boolean> {
  if (c.status && !canMove(part.status, c.status)) return false;
  const { count } = await prisma.agentTask.updateMany({
    where: { id: part.id, status: part.status },
    data: { ...c.data, ...(c.status ? { status: c.status, statusAt: now, ...(["done", "cancelled"].includes(c.status) ? { finishedAt: now } : { finishedAt: null }) } : {}), history: addHistory(part.history, { at: now.toISOString(), by, event: c.event, note: c.note }) as unknown as Prisma.InputJsonValue },
  });
  if (count) await journal("agent_task_moved", { task: part.id, brand: part.brandId, from: part.status, to: c.status ?? part.status, by, note: c.note?.slice(0, 200) ?? null });
  return count === 1;
}

/** The parts an agent holds pass to « En cours » as its run starts. */
export async function startParts(agent: Worker, now: Date): Promise<number> {
  const parts = await prisma.agentTask.findMany({ where: { step: SUB_STEP, assignee: agent, status: { in: ["assigned", "returned"] } }, orderBy: { id: "asc" }, take: 40 });
  for (const p of parts) await change(p, agent, { status: "running", event: "Prise en charge", data: { startedAt: p.startedAt ?? now, receivedAt: p.receivedAt ?? now, attempts: { increment: 1 } } }, now);
  return parts.length;
}

// ── Handing in ───────────────────────────────────────────────────────────

export type Delivery = { kind: Deliverable["kind"]; id?: number | null; note?: string | null; text?: string | null };

/**
 * The author hands its part in: the piece must exist and be of the brand. It
 * is then read by the reviewer at the next pass. A request (relance, demande)
 * is already decided by Ben's delegation: nothing more to review.
 */
export async function deliverPart(agent: string, id: number, d: Delivery, now = new Date()): Promise<Result<{ status: SubStatus; message: string }>> {
  const part = await getPart(id);
  if (!part || part.assignee !== agent) return no(`La partie n°${id} n’est pas à vous.`);
  if (!canMove(part.status, "submitted")) return no(`Cette partie est « ${SUB_STATUS_LABEL[part.status as SubStatus] ?? part.status} » : rien à rendre.`);
  let link: string | null = null;
  if (d.kind === "text") {
    if (!d.text?.trim()) return no("Donnez le texte rendu (text).");
  } else {
    if (!d.id) return no("Donnez le numéro du livrable (id).");
    if (d.kind === "request") {
      const known = await prisma.mcpRequest.findUnique({ where: { id: d.id }, select: { id: true } }).catch(() => null);
      if (!known) return no(`Aucune demande n°${d.id}.`);
    } else {
      const piece = await loadPiece(d.kind, d.id);
      if (!piece) return no(`${KIND_LABEL[d.kind]} n°${d.id} introuvable.`);
      if (piece.brand !== part.brandId) return no(`Ce livrable est pour ${BRAND_LABEL[piece.brand]}, la partie pour ${BRAND_LABEL[part.brandId as SubBrand]}.`);
      link = piece.link;
    }
  }
  const deliverables = d.id ? [...deliverablesOfRow(part.deliverables).filter((x) => x.kind !== d.kind || x.id !== d.id), { kind: d.kind, id: d.id }].slice(-10) : deliverablesOfRow(part.deliverables);
  const moved = await change(part, agent, { status: "submitted", event: "Rendue", note: d.note ?? undefined, data: { deliverables: deliverables as unknown as Prisma.InputJsonValue, report: (d.text ?? d.note)?.slice(0, 12_000) ?? null, link, review: { verdict: "pending" } } }, now);
  if (!moved) return no("Cette partie vient de changer : relisez votre tableau.");
  const after = (await getPart(id))!;
  if (d.kind === "request") {
    await settle(after, { verdict: "approved", by: "delegation", reason: "La demande suit la délégation réglée par Ben : elle part, ou elle attend son accord.", points: [], at: now.toISOString() }, now);
    return { ok: true, status: "done", message: "Partie rendue. La demande suit la délégation." };
  }
  if (d.kind === "text") {
    await settle(after, { verdict: "escalated", by: "circuit", reason: "Texte de travail : le Dispatcher le lit et décide.", points: [], at: now.toISOString() }, now);
    return { ok: true, status: "submitted", message: "Partie rendue : le Dispatcher la lit." };
  }
  return { ok: true, status: "submitted", message: "Partie rendue. Elle est relue par un autre agent ; si quelque chose manque, elle vous revient avec la raison." };
}

/** The author cannot do its part, and says why: the coordinator is woken. */
export async function blockPart(by: string, id: number, reason: string, now = new Date()): Promise<Result> {
  const part = await getPart(id);
  if (!part || part.assignee !== by) return no(`La partie n°${id} n’est pas à vous.`);
  return (await change(part, by, { status: "blocked", event: "Bloquée", note: reason, data: { error: reason.slice(0, 500) } }, now)) ? { ok: true } : no("Cette partie ne peut pas être bloquée dans son état actuel.");
}

// ── Reviewing ────────────────────────────────────────────────────────────

/** Applies a review to a submitted part, and tells EBOS of the piece once it is approved. */
async function settle(part: AgentTask, review: Review, now: Date): Promise<void> {
  const status: SubStatus | undefined = review.verdict === "approved" ? "done" : review.verdict === "returned" ? "returned" : undefined;
  const event = review.verdict === "approved" ? `Validée (${nameOf(review.by)})` : review.verdict === "returned" ? `À reprendre (${nameOf(review.by)})` : "Laissée au Dispatcher";
  const moved = await change(part, review.by, { status, event, note: review.reason, data: { review: review as unknown as Prisma.InputJsonValue, ...(status === "returned" ? { returns: { increment: 1 } } : {}), ...(status ? {} : { statusAt: now }) } }, now);
  if (moved && status === "done") {
    await publishArticle(part, now);
    await tellEbos(part, now);
  }
}

/**
 * An approved article goes online on its day, within what Ben granted the
 * blogger on that blog (Prise MCP › Blog et SEO), the publication pace and
 * the guardrails. Otherwise it stays ready, and the part says why.
 */
async function publishArticle(part: AgentTask, now: Date): Promise<void> {
  const ref = pieceOf(part);
  if (ref?.kind !== "article") return;
  const day = part.day && part.day > now.toISOString().slice(0, 10) ? new Date(`${part.day}T07:00:00Z`) : undefined;
  const event = await publishAsAgent({ id: `agent:${part.assignee}`, name: nameOf(part.assignee) }, ref.id, { at: day, now }).then(
    () => ({ event: day ? `Article programmé pour le ${part.day}` : "Article mis en ligne", note: undefined }),
    (e: unknown) => ({ event: "Article prêt, à publier par Ben", note: e instanceof Error ? e.message : "Publication impossible." }),
  );
  const row = await getPart(part.id);
  if (row) await change(row, "circuit", event, now);
}

/** The approved piece, joined to its EBOS mission: a reference, never its text. */
async function tellEbos(part: AgentTask, now: Date): Promise<void> {
  if (!part.ebosActionId) return;
  const mission = await prisma.ebosAction.findUnique({ where: { id: part.ebosActionId }, select: { actionId: true, brandId: true } });
  const d = deliverablesOfRow(part.deliverables).at(-1);
  if (!mission) return;
  const KIND = { post: "post", article: "article", video: "video", request: "request", text: "report" } as const;
  const REF = { post: "marketing_post", article: "blog_post", video: "marketing_animation", request: "mcp_request", text: "" } as const;
  const base = { actionId: mission.actionId, brandId: mission.brandId as MissionBrand, kind: d ? KIND[d.kind] : ("report" as const), ref: d ? `${REF[d.kind]}:${d.id}` : `agent_task:${part.id}`, actor: nameOf(part.assignee) };
  const told = await attachDeliverable({ ...base, note: `Partie validée : ${part.title ?? ""}`.slice(0, 200) }, now).catch(() => no(""));
  // A title that names an address or a person is not sent: the reference alone is.
  if (!told.ok) await attachDeliverable(base, now).catch(() => undefined);
}

/** A video still rendering after this long is sent back: something went wrong. */
const RENDER_MAX_MS = 48 * 3_600_000;

/**
 * Reads what was handed in and not reviewed yet, oldest first. Approved, the
 * part is done; otherwise it goes back to its author with the points to
 * redo, twice at most, then to the coordinator. When the reviewer cannot
 * answer (budget, outage), nothing moves and it is read at the next pass.
 */
export async function reviewSubmitted(now = new Date(), max = 4, deps: { review?: typeof ensureReview } = {}): Promise<{ reviewed: number; waiting: number; error?: string }> {
  const parts = (await prisma.agentTask.findMany({ where: { step: SUB_STEP, status: "submitted" }, orderBy: { statusAt: "asc" }, take: 40 })).filter((p) => (p.review as { verdict?: string } | null)?.verdict === "pending");
  const { maxReturns } = await loadBoardSettings();
  let reviewed = 0;
  let waiting = 0;
  for (const part of parts) {
    if (reviewed >= max) break;
    const ref = pieceOf(part);
    const piece = ref ? await loadPiece(ref.kind, ref.id) : null;
    const back = (reason: string, points: PointAnswer[] = []): Promise<void> => {
      const next = afterReview(false, part.returns, maxReturns);
      return settle(part, { verdict: next === "returned" ? "returned" : "escalated", by: "reviewer", reason: next === "returned" ? reason : `Déjà ${part.returns} reprise(s). ${reason}`, points, at: now.toISOString() }, now);
    };
    if (!ref || !piece) { await back("Le livrable n’existe plus : refaites-le et rendez-le de nouveau."); reviewed++; continue; }
    if (piece.state === "failed") { await back("Le rendu de la vidéo a échoué : relancez-le, puis rendez-la de nouveau."); reviewed++; continue; }
    if (piece.state === "rendering") {
      if (now.getTime() - (part.statusAt ?? part.createdAt).getTime() > RENDER_MAX_MS) { await back("La vidéo n’est pas prête deux jours après sa remise : vérifiez son rendu."); reviewed++; } else waiting++;
      continue;
    }
    const mission = part.ebosActionId ? await prisma.ebosAction.findUnique({ where: { id: part.ebosActionId }, select: { title: true, content: true } }) : null;
    const r: ReviewResult = await (deps.review ?? ensureReview)(ref.kind, ref.id, { now, mission });
    if (!r.ok) return { reviewed, waiting: parts.length - reviewed, error: r.error };
    reviewed++;
    if (r.approved) await settle(part, { verdict: "approved", by: r.by, reason: r.reason, points: r.points, at: now.toISOString() }, now);
    else await back(r.reason, r.points);
  }
  return { reviewed, waiting };
}

// ── Deciding ─────────────────────────────────────────────────────────────

export type Decision = { action: "accept" | "return" | "cancel" | "move"; reason?: string | null; day?: string | null };

/**
 * The coordinator (or Ben) decides on a part: accept it, send it back with
 * what is missing, cancel it, or move its day. A false fact or a dead link
 * cannot be accepted; an acceptance is written down as the review of that
 * exact text, so it can then be scheduled.
 */
export async function decidePart(by: "dispatcher" | "ben", id: number, d: Decision, now = new Date()): Promise<Result<{ status: string }>> {
  const part = await getPart(id);
  if (!part) return no(`Partie n°${id} inconnue.`);
  const reason = d.reason?.trim() ?? "";
  if (d.action === "move") {
    if (!d.day || d.day < now.toISOString().slice(0, 10)) return no("Donnez un jour à venir (AAAA-MM-JJ).");
    return (await change(part, by, { event: `Déplacée au ${d.day}`, note: reason || undefined, data: { day: d.day } }, now)) ? { ok: true, status: part.status } : no("Cette partie vient de changer.");
  }
  if (d.action === "accept") {
    if (part.status !== "submitted") return no("Seule une partie rendue s’accepte.");
    const review = part.review as Review | null;
    if (review?.verdict !== "escalated") return no("Cette partie est en relecture : attendez son verdict.");
    if (by === "dispatcher") {
      const problem = overruleProblem(review);
      if (problem) return no(problem);
      if (reason.length < 10) return no("Dites pourquoi vous l’acceptez malgré la relecture (reason).");
    }
    const ref = pieceOf(part);
    const piece = ref ? await loadPiece(ref.kind, ref.id) : null;
    if (piece) await saveReview(piece, { approved: true, reason: `Acceptée par ${nameOf(by)} : ${reason || "sans remarque"}`, points: review?.points ?? [] }, by);
    await settle(part, { verdict: "approved", by, reason: reason || "Acceptée.", points: review?.points ?? [], at: now.toISOString() }, now);
    return { ok: true, status: "done" };
  }
  if (d.action === "return") {
    if (reason.length < 10) return no("Dites ce qui manque (reason) : l’auteur ne voit que cela.");
    const review = part.review as Review | null;
    if (part.status === "submitted" && review?.verdict === "pending") return no("Cette partie est en relecture : attendez son verdict.");
    // The circuit's returns are counted; past them, one more try is the coordinator's own decision, and the last.
    const { maxReturns } = await loadBoardSettings();
    if (by === "dispatcher" && part.returns > maxReturns) return no("Cette partie est déjà revenue trop de fois : acceptez-la, annulez-la, ou dites la mission bloquée avec sa raison.");
    const moved = await change(part, by, { status: "returned", event: `À reprendre (${nameOf(by)})`, note: reason, data: { returns: { increment: 1 }, error: null, review: { verdict: "returned", by, reason, points: review?.points ?? [], at: now.toISOString() } as unknown as Prisma.InputJsonValue } }, now);
    return moved ? { ok: true, status: "returned" } : no(`Une partie « ${SUB_STATUS_LABEL[part.status as SubStatus]} » ne se renvoie pas.`);
  }
  const moved = await change(part, by, { status: "cancelled", event: `Annulée (${nameOf(by)})`, note: reason || undefined }, now);
  if (moved) {
    const children = await prisma.agentTask.findMany({ where: { parentId: part.id, step: SUB_STEP, status: { in: [...OPEN_SUBS] } } });
    for (const c of children) await change(c, by, { status: "cancelled", event: "Annulée avec sa partie d’origine" }, now);
  }
  return moved ? { ok: true, status: "cancelled" } : no(`Une partie « ${SUB_STATUS_LABEL[part.status as SubStatus]} » ne s’annule pas.`);
}

/** The Dispatcher hands a mission back to EBOS: delivered (no open part, at least one done), or blocked with the reason. */
export async function finishMission(input: { brand: SubBrand; mission: string; to: "delivered" | "blocked"; note: string }, now = new Date()): Promise<Result> {
  const row = await prisma.ebosAction.findUnique({ where: { actionId: input.mission }, select: { id: true, brandId: true, status: true } });
  if (!row || row.brandId !== input.brand) return no(`Aucune mission ${input.mission} pour cette marque.`);
  if (input.to === "delivered" && !(await prisma.agentTask.count({ where: { step: SUB_STEP, ebosActionId: row.id, status: "done" } }))) return no("Aucune partie validée : une mission ne se livre pas sans livrable.");
  const moved = await moveMission({ id: row.id, to: input.to as MissionStatus, note: input.note, actor: AGENTS.dispatcher.system }, now);
  return moved.ok ? { ok: true } : moved;
}

// ── What an agent is shown ───────────────────────────────────────────────

const pointsText = (points: readonly PointAnswer[]) => points.filter((p) => !p.ok).map((p) => `  - ${REVIEW_POINTS[p.key]} : ${p.why}`).join("\n");
type Mission = { id: number; actionId: string; title: string; content: unknown; status: string; dueOn: string; brandId: string };

/** The parts a worker holds, with everything EBOS sent for their mission: the first message of its run. */
export async function workerBrief(agent: Worker): Promise<string> {
  const parts = await prisma.agentTask.findMany({ where: { step: SUB_STEP, assignee: agent, status: { in: ["assigned", "running", "returned"] } }, orderBy: [{ day: "asc" }, { id: "asc" }], take: 8 });
  if (!parts.length) return "";
  const missions = new Map((await prisma.ebosAction.findMany({ where: { id: { in: parts.flatMap((p) => (p.ebosActionId ? [p.ebosActionId] : [])) } } })).map((m) => [m.id, m as Mission]));
  const blocks: string[] = [];
  for (const p of parts) {
    const m = p.ebosActionId ? missions.get(p.ebosActionId) : undefined;
    const review = p.review as Review | null;
    const parent = p.parentId ? await getPart(p.parentId) : null;
    const source = parent ? await readDeliverable(parent) : null;
    const mine = p.returns ? deliverablesOfRow(p.deliverables).at(-1) : undefined;
    blocks.push([
      `## Partie n°${p.id} — ${BRAND_LABEL[p.brandId as SubBrand]} — pour le ${p.day}${p.channel ? ` — ${p.channel}` : ""}`,
      fence("consigne du coordinateur", `${p.title ?? ""}\n${p.brief}\nLivrable attendu : ${p.expected ?? ""}`),
      m ? fence(`mission EBOS ${m.actionId}`, `${m.title}\n${missionBrief(m.content)}`, 5000) : "Sans mission EBOS : service du jour.",
      p.returns && review ? `À REPRENDRE (${p.returns} fois déjà). Votre livrable : ${mine ? `${KIND_LABEL[mine.kind]} n°${mine.id}` : "voir ci-dessus"}. Corrigez seulement ce qui manque.\n${fence("ce qui manque", `${review.reason}\n${pointsText(review.points ?? [])}`)}` : "",
      parent && source ? `Commandée depuis la partie n°${parent.id} (${source.state}).\n${fence("texte d’origine", source.text, 6000)}` : "",
    ].filter(Boolean).join("\n"));
  }
  return [`TON TABLEAU : ${parts.length} partie(s) à faire, la plus proche d'abord. ${DATA_RULE}`, ...blocks].join("\n\n");
}

/** What the coordinator has in hand: the missions, their parts, what waits for its decision. */
export async function coordinatorBrief(now = new Date()): Promise<string> {
  const missions = (await prisma.ebosAction.findMany({ where: { status: { in: ["received", "started", "blocked"] } }, orderBy: [{ dueOn: "asc" }, { id: "asc" }], take: 20, include: { events: { orderBy: { id: "desc" }, take: 6 } } }));
  const parts = await prisma.agentTask.findMany({ where: { step: SUB_STEP, OR: [{ status: { in: [...OPEN_SUBS] } }, { ebosActionId: { in: missions.map((m) => m.id) } }] }, orderBy: { id: "asc" }, take: 200 });
  const line = (p: AgentTask) => {
    const review = p.review as Review | null;
    const waits = isEscalated(p) ? " — À TRANCHER (accept, return ou cancel)" : p.status === "blocked" ? " — BLOQUÉE, à décider" : "";
    return `- partie n°${p.id} [${SUB_STATUS_LABEL[p.status as SubStatus]}]${p.parentId ? ` (commandée depuis n°${p.parentId})` : ""} ${nameOf(p.assignee)}, ${p.day}${p.channel ? `, ${p.channel}` : ""} : ${p.title}${p.returns ? ` (${p.returns} reprise(s))` : ""}${waits}${review?.reason || p.error ? `\n  ${fence("verdict", p.status === "blocked" ? (p.error ?? "") : (review?.reason ?? ""), 500)}` : ""}`;
  };
  const service = parts.filter((p) => !p.ebosActionId);
  const blocks = missions.map((m) => {
    const own = parts.filter((p) => p.ebosActionId === m.id && p.status !== "cancelled");
    const rejected = m.events.find((e) => e.event === "rejected");
    const todo = m.status === "blocked" ? "BLOQUÉE" : !own.length ? "À RÉPARTIR" : own.every((p) => p.status === "done") ? (rejected && (own.every((p) => (p.statusAt ?? p.createdAt) <= rejected.at)) ? "RENVOYÉE PAR EBOS, à reprendre" : "TOUTES LES PARTIES SONT VALIDÉES : lisez-les (team_board, part) puis weekly_mission_finish") : "EN COURS";
    return [`## Mission ${m.actionId} — ${BRAND_LABEL[m.brandId as SubBrand] ?? m.brandId} — échéance ${m.dueOn} — ${todo}`, fence("mission EBOS", `${m.title}\n${missionBrief(m.content)}`, 5000), rejected ? fence("verdict d’EBOS", `Renvoyée le ${rejected.at.toISOString().slice(0, 10)} : ${rejected.note ?? "sans raison donnée"}`, 700) : "", own.length ? own.map(line).join("\n") : ""].filter(Boolean).join("\n");
  });
  return [
    missions.length ? `TON TABLEAU (${now.toISOString().slice(0, 16).replace("T", " ")} UTC) : ${missions.length} mission(s) d'EBOS. ${DATA_RULE}` : `TON TABLEAU : aucune mission d'EBOS en cours. Ne fais que le service du jour (prospects chauds, inscriptions en attente) et dis dans ton rapport que tu n'as pas de mission. ${DATA_RULE}`,
    ...blocks,
    service.length ? `## Service du jour (sans mission)\n${service.map(line).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

// ── The board (Admin › Équipe) ───────────────────────────────────────────

export type BoardPart = { id: number; parentId: number | null; brand: SubBrand; mission: { id: number; actionId: string; title: string } | null; assignee: string; title: string; status: SubStatus; day: string | null; channel: string | null; since: Date; returns: number; escalated: boolean; review: Review | null; reason: string | null; deliverable: { label: string; href: string | null; link: string | null } | null; history: Array<{ at: string; by: string; event: string; note?: string }> };

/** Who works on what: the open parts, then those finished in the last two weeks. */
export async function teamBoard(now = new Date()): Promise<BoardPart[]> {
  const rows = await prisma.agentTask.findMany({ where: { step: SUB_STEP, OR: [{ status: { in: [...OPEN_SUBS] } }, { statusAt: { gte: new Date(now.getTime() - 14 * 86_400_000) } }] }, orderBy: { id: "desc" }, take: 120 });
  const ids = [...new Set(rows.flatMap((r) => (r.ebosActionId ? [r.ebosActionId] : [])))];
  const missions = new Map((ids.length ? await prisma.ebosAction.findMany({ where: { id: { in: ids } }, select: { id: true, actionId: true, title: true } }) : []).map((m) => [m.id, m]));
  return rows.map((r) => {
    const d = deliverablesOfRow(r.deliverables).at(-1);
    const review = r.review as Review | null;
    return {
      id: r.id, parentId: r.parentId, brand: r.brandId as SubBrand, mission: r.ebosActionId ? (missions.get(r.ebosActionId) ?? null) : null, assignee: r.assignee, title: r.title ?? "", status: r.status as SubStatus, day: r.day, channel: r.channel,
      since: r.statusAt ?? r.createdAt, returns: r.returns, escalated: isEscalated(r), review: review?.reason ? review : null, reason: r.status === "blocked" ? r.error : null,
      deliverable: d ? { label: `${KIND_LABEL[d.kind]} n°${d.id}`, href: deliverableHref(d), link: r.link } : r.report ? { label: "Texte", href: null, link: r.link } : null,
      history: Array.isArray(r.history) ? (r.history as BoardPart["history"]) : [],
    };
  });
}

export const boardUrl = () => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/equipe`;
