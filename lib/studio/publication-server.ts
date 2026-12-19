import type { Prisma } from "@prisma/client";

import { writeText } from "@/lib/ai/writer";
import { networksOf } from "@/lib/brands/charter";
import { activeCharter } from "@/lib/brands/server";
import { prisma } from "@/lib/db";
import { isOwnBrand } from "@/lib/production/mission";
import { createRequest } from "@/lib/mcp/requests";
import { storyboardSchema } from "@/lib/marketing/motion/storyboard";

import { PUBLICATION_JSON_SCHEMA, PUBLICATION_SYSTEM, type Publication, checkTexts, finalTexts } from "./publication";

/**
 * Prepares the publication of a finished video (mission 2, piste 13): the
 * texts of each network (ChatGPT), the credits of its pictures, the YouTube
 * chapters of a long video; then asks Ben's validation in the request
 * circuit (Admin › Prise MCP › Demandes). His validation publishes (piste 14).
 */
type Target = { animationId: number } | { longVideoId: number };
type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

export async function brandIdOf(target: Target): Promise<string> {
  if ("longVideoId" in target) return (await prisma.longVideo.findUnique({ where: { id: target.longVideoId }, select: { brandId: true } }))?.brandId ?? "cissp";
  const { brandOfAnimation } = await import("./budget-server");
  const row = await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { id: true, kind: true, brandVersionId: true } });
  return row ? brandOfAnimation(row) : "cissp";
}

/** What the texts are written from: the title, the words on screen and said, plan by plan. */
async function matter(target: Target): Promise<{ title: string; script: string; chapters: string | null; credits: string[]; publication: Publication | null } | null> {
  const ids = "longVideoId" in target ? (await prisma.marketingAnimation.findMany({ where: { longVideoId: target.longVideoId }, orderBy: { chapterIndex: "asc" }, select: { id: true } })).map((r) => r.id) : [target.animationId];
  const rows = await prisma.marketingAnimation.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, storyboard: true } });
  if (!rows.length) return null;
  const lines: string[] = [];
  for (const r of rows) {
    const sb = storyboardSchema.safeParse(JSON.parse(r.storyboard));
    if (!sb.success) continue;
    for (const sc of sb.data.scenes) {
      const said = sc.audio?.line;
      const shown = "text" in sc ? sc.text : "title" in sc ? sc.title : "";
      lines.push([shown, said].filter(Boolean).join(" — "));
    }
  }
  const images = await prisma.studioImage.findMany({ where: { animationId: { in: ids }, origin: { not: "minimax" } }, select: { title: true, author: true, licence: true, origin: true, sourceUrl: true } });
  const { creditLine } = await import("@/lib/media/free-images");
  if ("longVideoId" in target) {
    const long = await prisma.longVideo.findUnique({ where: { id: target.longVideoId }, select: { title: true, youtubeChapters: true, publication: true } });
    return { title: long?.title ?? rows[0]!.title, script: lines.join("\n"), chapters: long?.youtubeChapters ?? null, credits: images.map(creditLine), publication: (long?.publication as Publication | null) ?? null };
  }
  const own = await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { publication: true } });
  return { title: rows[0]!.title, script: lines.join("\n"), chapters: null, credits: images.map(creditLine), publication: (own?.publication as Publication | null) ?? null };
}

async function save(target: Target, publication: Publication): Promise<void> {
  const data = { publication: publication as unknown as Prisma.InputJsonValue };
  if ("longVideoId" in target) await prisma.longVideo.update({ where: { id: target.longVideoId }, data });
  else await prisma.marketingAnimation.update({ where: { id: target.animationId }, data });
}

/**
 * A video made for an EBOS mission: Ben's validation delivers it to the
 * client, it is never published on our networks (recette 16/12).
 */
export async function missionBound(target: Target): Promise<boolean> {
  if ("longVideoId" in target) return false;
  const row = await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { kind: true, brandVersionId: true } });
  if (row?.kind === "ext" && !row.brandVersionId) return true;
  return Boolean(await prisma.productionMission.findFirst({ where: { animationId: target.animationId }, select: { id: true } }));
}

/** Why a long video of another product's brand has no way out yet. */
export const LONG_VIDEO_ELSEWHERE = "Vidéo longue d'une autre marque : le studio ne publie plus à sa place, et EBOS ne sait pas encore lire une vidéo longue ici. Rien n'a été envoyé ; téléchargez le MP4 depuis sa page.";

export async function publicationOf(target: Target): Promise<Publication | null> {
  if ("longVideoId" in target) return ((await prisma.longVideo.findUnique({ where: { id: target.longVideoId }, select: { publication: true } }))?.publication as Publication | null) ?? null;
  return ((await prisma.marketingAnimation.findUnique({ where: { id: target.animationId }, select: { publication: true } }))?.publication as Publication | null) ?? null;
}

/**
 * The texts, the credits, then the validation request. A video already
 * awaiting or published is left as it is.
 */
export async function preparePublication(target: Target, opts: { by?: string } = {}, now = new Date()): Promise<Result<{ publication: Publication }>> {
  if (await missionBound(target)) return { ok: false, error: "Vidéo d'une mission EBOS : elle est livrée au client, jamais publiée sur nos réseaux." };
  const brandId = await brandIdOf(target);
  const ours = isOwnBrand(brandId);
  if (!ours && "longVideoId" in target) return { ok: false, error: LONG_VIDEO_ELSEWHERE };
  const m = await matter(target);
  if (!m) return { ok: false, error: "Vidéo introuvable." };
  if (m.publication && ["awaiting", "validated", "published", "handed"].includes(m.publication.state)) return { ok: true, publication: m.publication };
  const charter = await activeCharter(brandId);
  const by = opts.by ?? m.publication?.by ?? "admin";
  const networks = m.publication?.networks?.length ? m.publication.networks : networksOf(charter?.profile);
  const out = await writeText({
    feature: "motion",
    system: PUBLICATION_SYSTEM,
    prompt: [`Marque : ${charter?.kit.signature ?? brandId} (${charter?.kit.cta_url ?? ""}). Ton : ${charter?.kit.voice.tone ?? ""}`, `Titre de la vidéo : ${m.title}`, m.chapters ? `Chapitres :\n${m.chapters}` : "", `CE QUE LA VIDÉO MONTRE ET DIT, plan par plan :\n${m.script}`].filter(Boolean).join("\n\n"),
    maxTokens: 2500,
    effort: "low",
    json: { name: "publication", schema: PUBLICATION_JSON_SCHEMA as unknown as Record<string, unknown> },
    failure: "Les textes de publication n'ont pas pu être écrits.",
    ...(brandId !== "cissp" && brandId !== "ia" ? { attribution: { brand: brandId, mission: `brand-${brandId}` } } : {}),
  });
  if (!out.ok) return { ok: false, error: out.error };
  let texts = null;
  try {
    texts = checkTexts(JSON.parse(out.text));
  } catch {
    texts = null;
  }
  if (!texts) return { ok: false, error: "Textes de publication inexploitables." };
  const final = finalTexts(texts, { credits: m.credits, chapters: m.chapters });
  const label = "longVideoId" in target ? `vidéo longue n°${target.longVideoId}` : `vidéo n°${target.animationId}`;
  const summary = ours ? `Publier la ${label} « ${m.title} » sur ${networks.join(", ")} (textes et crédits prêts).` : `Valider la ${label} « ${m.title} » pour ${brandId} : elle est déclarée à EBOS, où le produit peut la publier. Le studio ne publie rien.`;
  const request = await createRequest("content_video_publish", target, summary, { clientId: "studio", clientName: by.replace(/^mcp:/, "") || "studio" }, now, "studio_produce");
  const publication: Publication = { ...(m.publication ?? {}), state: "awaiting", by, networks, texts, final, credits: m.credits, requestId: request.id, at: now.toISOString() };
  await save(target, publication);
  return { ok: true, publication };
}

/** Ben's corrected texts before he validates (titles, captions). */
export async function editPublication(target: Target, patch: Partial<Record<"youtubeTitle" | "youtube" | "instagram" | "tiktok", string>>): Promise<Result<{ publication: Publication }>> {
  const p = await publicationOf(target);
  if (!p?.final || p.state !== "awaiting") return { ok: false, error: "Rien à corriger : la publication n'attend pas de validation." };
  const final = { ...p.final, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => [k, v!.trim()])) } as Publication["final"];
  const next = { ...p, final };
  await save(target, next);
  return { ok: true, publication: next };
}

export { save as savePublication };

/**
 * Takes a publication run for itself (recette 16/12): the change is written
 * only if the publication is still the one read (same state, same time), so
 * two runs at once (the validation and the cron) cannot both send.
 */
export async function claimPublication(target: Target, seen: Publication, next: Publication): Promise<boolean> {
  const where = { AND: [{ publication: { path: "$.state", equals: seen.state } }, { publication: { path: "$.at", equals: seen.at ?? "" } }] };
  const data = { publication: next as unknown as Prisma.InputJsonValue };
  const r = "longVideoId" in target ? await prisma.longVideo.updateMany({ where: { id: target.longVideoId, ...where }, data }) : await prisma.marketingAnimation.updateMany({ where: { id: target.animationId, ...where }, data });
  return r.count === 1;
}
