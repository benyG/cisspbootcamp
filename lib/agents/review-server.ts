import { createHash } from "node:crypto";

import type { Prisma } from "@prisma/client";

import { type BlogSite, blogPath } from "@/lib/blog";
import { prisma } from "@/lib/db";
import { missionBrief } from "@/lib/ebos/missions";
import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";
import { cohortFacts, factsForModel } from "@/lib/marketing/data";
import { CHANNELS, type Channel } from "@/lib/marketing/plan";
import { reviewContent } from "@/lib/mcp/validator";

import { type PointAnswer, type ReviewVerdict, SUB_STEP, type SubBrand } from "./submissions";

/**
 * The review of one exact text, by an agent that did not write it
 * (26/12/2026). One place, `quality_reviews`: the team's circuit, the
 * scheduling of a post (schedule_post, produce_and_schedule, the plan's
 * autonomous publication) and an agent's article all read the same approval.
 * It holds for that text only (sha256): one letter changed, and it is read
 * again. Never paid twice for the same text.
 */

export type ReviewKind = "post" | "article" | "video";
export type ReviewResult = { ok: true; approved: boolean; reason: string; points: PointAnswer[]; by: string; fresh: boolean } | { ok: false; error: string };

export const textHash = (parts: ReadonlyArray<string | null | undefined>): string => createHash("sha256").update(JSON.stringify(parts.map((p) => p ?? ""))).digest("hex");

/** What is reviewed, read from the database now: never a copy handed over by the author. */
export type Piece = {
  kind: ReviewKind;
  id: number;
  brand: SubBrand;
  label: string;
  text: string;
  hash: string;
  cohortId: number | null;
  illustration: { ok: boolean; why: string };
  /** The addresses found in the text (posts, articles), or the one the video ends on. */
  urls: string[];
  /** ready: can be reviewed; rendering: made, not finished yet; gone: published or removed since. */
  state: "ready" | "rendering" | "failed";
  link: string | null;
};

const URLS = /https?:\/\/[^\s)\]>"'»]+/g;
const brandHosts = (): string[] => {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const hosts = [base, iaOrigin(base)].map((u) => new URL(u).hostname.replace(/^www\./, ""));
  return [...new Set(hosts)];
};
export const isBrandUrl = (url: string, hosts: readonly string[] = brandHosts()): boolean => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && hosts.includes(u.hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
};

/** The words a video shows and says, scene by scene. */
export function storyboardWords(raw: string): string {
  try {
    const scenes = (JSON.parse(raw) as { scenes?: Array<Record<string, unknown>> }).scenes ?? [];
    return scenes
      .map((s, i) => {
        const said = (s.audio as { line?: string } | undefined)?.line;
        const shown = ["title", "heading", "text", "caption", "label", "value", "button", "url"].map((k) => s[k]).filter((v): v is string => typeof v === "string" && v.trim() !== "");
        const lists = ["items", "rows"].flatMap((k) => (Array.isArray(s[k]) ? (s[k] as unknown[]).filter((v): v is string => typeof v === "string") : []));
        return `Plan ${i + 1} : ${[...shown, ...lists].join(" | ")}${said ? `\n  Voix : ${said}` : ""}`;
      })
      .join("\n");
  } catch {
    return "";
  }
}

export async function loadPiece(kind: ReviewKind, id: number): Promise<Piece | null> {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  if (kind === "post") {
    const p = await prisma.marketingPost.findUnique({ where: { id }, select: { id: true, text: true, channel: true, cohortId: true, visualBrief: true, linkedinUrn: true, cohort: { select: { program: true } }, images: { take: 1, select: { id: true } }, animations: { orderBy: { id: "desc" }, take: 1, select: { id: true, status: true } } } });
    if (!p) return null;
    const described = /"(imagePrompt|scene)"\s*:\s*"[^"]{15,}/.test(p.visualBrief);
    const illustration = p.animations.length ? { ok: p.animations[0]!.status !== "failed" || described, why: `vidéo n°${p.animations[0]!.id} (${p.animations[0]!.status})` } : p.images.length ? { ok: true, why: `photo n°${p.images[0]!.id}` } : described ? { ok: true, why: "visuel décrit ; il est produit avant toute programmation, jamais de post sans visuel" } : { ok: false, why: "ni image, ni vidéo, ni visuel décrit" };
    return { kind, id, brand: p.cohort?.program === "ia" ? "ia" : "cissp", label: `post ${CHANNELS[p.channel as Channel]?.label ?? p.channel} n°${p.id}`, text: p.text, hash: textHash([kind, p.channel, p.text, String(illustration.ok)]), cohortId: p.cohortId, illustration, urls: p.text.match(URLS) ?? [], state: "ready", link: p.linkedinUrn ? `https://www.linkedin.com/feed/update/${p.linkedinUrn}` : null };
  }
  if (kind === "article") {
    const a = await prisma.blogPost.findUnique({ where: { id }, select: { id: true, site: true, slug: true, title: true, description: true, body: true, imageUrl: true, imagePathname: true, status: true } });
    if (!a) return null;
    const site = a.site as BlogSite;
    const origin = site === "ia" ? iaOrigin(base) : base;
    const illustration = a.imageUrl || a.imagePathname ? { ok: true, why: "image de couverture" } : { ok: false, why: "l’article n’a pas d’image" };
    const relative = [...a.body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => `${origin}${m[1]}`);
    return { kind, id, brand: site, label: `article n°${a.id} du blog ${site}`, text: `# ${a.title}\n\n${a.description}\n\n${a.body}`, hash: textHash([kind, a.title, a.description, a.body, String(illustration.ok)]), cohortId: null, illustration, urls: [...relative, ...(a.body.match(URLS) ?? [])], state: "ready", link: a.status === "published" ? `${origin}${blogPath(site, a.slug)}` : null };
  }
  const v = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true, kind: true, title: true, format: true, storyboard: true, status: true, autoRender: true, post: { select: { cohortId: true } } } });
  if (!v) return null;
  const words = storyboardWords(v.storyboard);
  const shown = [...words.matchAll(/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(\/[^\s|]*)?/gi)].map((m) => `https://${m[0]}`);
  return { kind, id, brand: v.kind === "ia" ? "ia" : "cissp", label: `vidéo n°${v.id} (${v.format})`, text: `${v.title}\n${words}`, hash: textHash([kind, v.title, v.format, words]), cohortId: v.post?.cohortId ?? null, illustration: { ok: true, why: "c’est une vidéo" }, urls: shown, state: v.status === "ready" ? "ready" : v.status === "failed" ? "failed" : "rendering", link: null };
}

/** Whether the piece leads to a page of the brand that answers. Only our own sites are called. */
export async function checkLink(urls: readonly string[], fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; why: string }> {
  const ours = [...new Set(urls.filter((u) => isBrandUrl(u)))].slice(0, 3);
  if (!ours.length) return { ok: false, why: "aucun lien vers le site de la marque" };
  for (const url of ours) {
    const status = await fetchImpl(url, { signal: AbortSignal.timeout(8000), cache: "no-store" }).then((r) => r.status, () => 0);
    if (status === 0 || status >= 400) return { ok: false, why: `le lien ${url.split("?")[0]} ne répond pas (${status || "sans réponse"})` };
  }
  return { ok: true, why: "lien de la marque vérifié" };
}

/** What already went out or is planned, for « nothing published says the same ». */
async function alreadySaid(piece: Piece): Promise<string[]> {
  if (piece.kind === "article") {
    const rows = await prisma.blogPost.findMany({ where: { site: piece.brand, id: { not: piece.id }, status: { in: ["published", "scheduled", "review"] } }, orderBy: { id: "desc" }, take: 60, select: { title: true, description: true } });
    return rows.map((r) => `${r.title} — ${r.description}`);
  }
  const brand: Prisma.MarketingPostWhereInput = piece.brand === "ia" ? { cohort: { program: "ia" } } : { OR: [{ cohortId: null }, { cohort: { program: { in: ["cissp", "cc"] } } }] };
  const rows = await prisma.marketingPost.findMany({
    where: { AND: [brand, { OR: [{ publishedAt: { not: null } }, { linkedinUrn: { not: null } }, { scheduledFor: { not: null } }] }], ...(piece.kind === "post" ? { id: { not: piece.id } } : {}) },
    orderBy: { id: "desc" }, take: 30, select: { text: true, topic: true, channel: true },
  });
  const own = piece.kind === "video" ? piece.id : 0;
  const videos = piece.kind === "video" ? await prisma.marketingAnimation.findMany({ where: { kind: piece.brand === "ia" ? "ia" : "cert", id: { not: own }, status: "ready" }, orderBy: { id: "desc" }, take: 20, select: { title: true } }) : [];
  // The post a video tells is its source, not a repetition: videos are compared with videos.
  return piece.kind === "video" ? videos.map((v) => `Vidéo : ${v.title}`) : rows.map((r) => `${r.channel} : ${r.topic ? `${r.topic} — ` : ""}${r.text.replace(/\s+/g, " ").slice(0, 170)}`);
}

/** The facts a text may use: the offer's, computed by the application, and what the mission gives. */
async function sourcesOf(piece: Piece, mission: { content: unknown } | null, now: Date): Promise<string> {
  const cohortId = piece.cohortId ?? (await prisma.cohort.findFirst({ where: { program: piece.brand === "ia" ? "ia" : "cissp", startsAt: { gt: now } }, orderBy: { startsAt: "asc" }, select: { id: true } }))?.id;
  const facts = cohortId ? await cohortFacts(cohortId, now) : null;
  return [facts ? `NOTRE OFFRE (calculée par l'application) :\n${factsForModel(facts)}` : "NOTRE OFFRE : aucune cohorte ouverte, donc ni date ni prix ne peut être cité.", mission ? `MISSION :\n${missionBrief(mission.content)}` : ""].filter(Boolean).join("\n\n");
}

const latest = (piece: Pick<Piece, "kind" | "id" | "hash">) => prisma.qualityReview.findFirst({ where: { kind: piece.kind, refId: piece.id, textHash: piece.hash }, orderBy: { id: "desc" } });

export async function saveReview(piece: Pick<Piece, "kind" | "id" | "hash">, verdict: ReviewVerdict, by: string): Promise<void> {
  await prisma.qualityReview.create({ data: { kind: piece.kind, refId: piece.id, textHash: piece.hash, approved: verdict.approved, reason: verdict.reason.slice(0, 600), points: verdict.points as unknown as Prisma.InputJsonValue, by: by.slice(0, 20) } });
  await prisma.actionLog.create({ data: { type: "quality_review", payload: { kind: piece.kind, id: piece.id, approved: verdict.approved, reason: verdict.reason.slice(0, 300), by } } }).catch(() => undefined);
}

/**
 * The verdict on a piece as it reads now: the one already given for this
 * exact text, or a new review. `mission` gives the objective it must serve;
 * without it, the mission of the part that delivered it is looked up.
 */
export async function ensureReview(kind: ReviewKind, id: number, opts: { now?: Date; mission?: { title: string; content: unknown } | null; fetchImpl?: typeof fetch } = {}): Promise<ReviewResult> {
  const piece = await loadPiece(kind, id);
  if (!piece) return { ok: false, error: `Rien à relire : ${kind === "post" ? "aucun post" : kind === "article" ? "aucun article" : "aucune vidéo"} n°${id}.` };
  const known = await latest(piece);
  if (known) return { ok: true, approved: known.approved, reason: known.reason, points: (known.points as unknown as PointAnswer[]) ?? [], by: known.by, fresh: false };
  const mission = opts.mission !== undefined ? opts.mission : await missionOf(kind, id);
  const [link, published, sources] = await Promise.all([checkLink(piece.urls, opts.fetchImpl), alreadySaid(piece), sourcesOf(piece, mission, opts.now ?? new Date())]);
  const read = await reviewContent({ label: piece.label, text: piece.text, sources, mission: mission ? `${mission.title}\n${missionBrief(mission.content)}` : null, published, illustration: piece.illustration, link });
  if (!read.ok) return read;
  await saveReview(piece, read.verdict, "reviewer");
  return { ok: true, ...read.verdict, by: "reviewer", fresh: true };
}

/** The EBOS mission a piece was made for, through the part that delivered it. */
async function missionOf(kind: ReviewKind, id: number): Promise<{ title: string; content: unknown } | null> {
  const rows = await prisma.agentTask.findMany({ where: { step: SUB_STEP, ebosActionId: { not: null }, status: { not: "cancelled" } }, orderBy: { id: "desc" }, take: 60, select: { ebosActionId: true, deliverables: true } });
  const row = rows.find((r) => Array.isArray(r.deliverables) && (r.deliverables as Array<{ kind?: string; id?: number }>).some((d) => d.kind === kind && d.id === id));
  return row?.ebosActionId ? prisma.ebosAction.findUnique({ where: { id: row.ebosActionId }, select: { title: true, content: true } }) : null;
}
