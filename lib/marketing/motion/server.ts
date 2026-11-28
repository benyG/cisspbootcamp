import { createHmac } from "node:crypto";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { IA_JOURNEES } from "@/lib/ia-days";
import { iaDomain, iaUrl } from "@/lib/ia-domain";
import { cohortFacts, factsForModel } from "@/lib/marketing/data";
import { editorialForModel, loadEditorial } from "@/lib/marketing/editorial";
import { ALL_DESTINATIONS, type Destination, type MarketingKind, destinationsFor, marketingKind } from "@/lib/marketing/plan";
import { safeEquals } from "@/lib/tokens";

import { PROGRESS_DOTS, SIGNATURE } from "../brand";
import { writeStoryboard } from "./ai";
import type { MotionKit } from "./draw";
import { MOTION_FORMATS, type MotionFormat, type Storyboard, displayUrl, formatForChannel, storyboardSchema } from "./storyboard";

/**
 * The motion engine's server side (Ben, 28/11), shared by the admin and the
 * MCP plug so an agent can do everything Ben can: write a storyboard from a
 * post or a brief, edit it, have it rendered, read the result. Rendering
 * happens in a browser (lib/marketing/motion/export.ts): Ben's, or the
 * headless Chrome of the GitHub workflow render-animation.yml.
 */

/** The brand kit of a video: signature, address, one dot per day of the programme. */
export function motionKit(kind: MarketingKind): MotionKit {
  if (kind === "ia") return { signature: "Bâtisseur IA", domain: iaDomain() ?? displayUrl(env.NEXT_PUBLIC_APP_URL), dots: IA_JOURNEES };
  return { signature: SIGNATURE, domain: displayUrl(env.NEXT_PUBLIC_APP_URL), dots: PROGRESS_DOTS };
}

/** The full address a destination leads to (the IA pages live on their own domain once set). */
export function destinationUrl(destination: Destination): string {
  const path = ALL_DESTINATIONS[destination].path;
  return path.startsWith("/ia") ? iaUrl(path, env.NEXT_PUBLIC_APP_URL) : `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}${path}`;
}

export type AnimationView = {
  id: number;
  postId: number | null;
  kind: MarketingKind;
  format: MotionFormat;
  title: string;
  storyboard: Storyboard;
  status: string;
  error: string | null;
  ready: boolean;
  createdBy: string;
  createdAt: string;
  renderedAt: string | null;
};

type Row = Awaited<ReturnType<typeof prisma.marketingAnimation.findFirstOrThrow>>;

export function toView(row: Row): AnimationView {
  return {
    id: row.id,
    postId: row.postId,
    kind: row.kind === "ia" ? "ia" : "cert",
    format: (row.format in MOTION_FORMATS ? row.format : "vertical") as MotionFormat,
    title: row.title,
    storyboard: storyboardSchema.parse(JSON.parse(row.storyboard)),
    status: row.status,
    error: row.error,
    ready: Boolean(row.blobPathname) && row.status === "ready",
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    renderedAt: row.renderedAt?.toISOString() ?? null,
  };
}

export async function getAnimation(id: number): Promise<AnimationView | null> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  return row ? toView(row) : null;
}

export async function listAnimations(filter: { postId?: number; take?: number } = {}): Promise<AnimationView[]> {
  const rows = await prisma.marketingAnimation.findMany({ where: filter.postId ? { postId: filter.postId } : {}, orderBy: { createdAt: "desc" }, take: filter.take ?? 20 });
  return rows.map(toView);
}

export type CreateInput = {
  /** From a post (its text, subject, destination and cohort)… */
  postId?: number;
  /** …or from a brief, for a cohort. */
  cohortId?: number;
  brief?: string;
  destination?: Destination;
  format?: MotionFormat;
  createdBy: string;
};

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Writes the storyboard with Claude and keeps it as a draft. Nothing is published. */
export async function createAnimation(input: CreateInput): Promise<Result<{ animation: AnimationView }>> {
  let cohortId = input.cohortId ?? null;
  let post: { id: number; text: string; topic: string | null; destination: string; channel: string } | null = null;
  if (input.postId) {
    const row = await prisma.marketingPost.findUnique({ where: { id: input.postId }, select: { id: true, text: true, topic: true, destination: true, channel: true, cohortId: true } });
    if (!row) return { ok: false, error: `Aucun post n°${input.postId}.` };
    post = row;
    cohortId = row.cohortId ?? cohortId;
  } else if (!input.brief?.trim()) {
    return { ok: false, error: "Donnez un post (postId) ou une consigne (brief) avec une cohorte." };
  }
  if (!cohortId) return { ok: false, error: "Une cohorte est nécessaire pour les faits (dates, prix) : donnez cohortId." };
  const facts = await cohortFacts(cohortId);
  if (!facts) return { ok: false, error: `Aucune cohorte n°${cohortId}.` };
  const kind = marketingKind(facts.program);
  const destination = (input.destination ?? post?.destination ?? (kind === "ia" ? "ia_page" : "cohorte")) as Destination;
  if (!(destination in destinationsFor(kind))) return { ok: false, error: "Cette destination ne correspond pas à ce programme." };
  const line = await loadEditorial(kind);
  const written = await writeStoryboard({
    kind,
    facts: factsForModel(facts),
    editorial: editorialForModel(line),
    post: post?.text,
    topic: post?.topic ?? undefined,
    brief: input.brief?.trim() || undefined,
    destination: { forModel: ALL_DESTINATIONS[destination].forModel, url: displayUrl(destinationUrl(destination)) },
  });
  if (!written.ok) return written;
  const row = await prisma.marketingAnimation.create({
    data: {
      postId: post?.id ?? null,
      kind,
      format: input.format ?? formatForChannel(post?.channel ?? "tiktok"),
      title: written.title,
      storyboard: JSON.stringify(written.storyboard),
      createdBy: input.createdBy.slice(0, 80),
    },
  });
  return { ok: true, animation: toView(row) };
}

/** Replaces the storyboard (and optionally the title or format). A rendered MP4 goes stale: back to draft. */
export async function updateAnimation(id: number, patch: { storyboard?: unknown; title?: string; format?: MotionFormat }): Promise<Result<{ animation: AnimationView }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  let storyboard: string | undefined;
  if (patch.storyboard !== undefined) {
    const parsed = storyboardSchema.safeParse(patch.storyboard);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { ok: false, error: `Scénario refusé : ${issue?.path.length ? `${issue.path.join(".")} : ` : ""}${issue?.message ?? "invalide"}` };
    }
    storyboard = JSON.stringify(parsed.data);
  }
  const updated = await prisma.marketingAnimation.update({
    where: { id },
    data: {
      ...(storyboard ? { storyboard } : {}),
      ...(patch.title?.trim() ? { title: patch.title.trim().slice(0, 120) } : {}),
      ...(patch.format ? { format: patch.format } : {}),
      status: "draft",
      error: null,
      blobPathname: null,
      renderedAt: null,
    },
  });
  return { ok: true, animation: toView(updated) };
}

export async function deleteAnimation(id: number): Promise<void> {
  await prisma.marketingAnimation.deleteMany({ where: { id } });
}

/* ---------- Rendering ---------- */

/** A render link lasts this long: enough for the workflow to start and encode. */
export const RENDER_TOKEN_MINUTES = 45;

const sign = (id: number, exp: number) => createHmac("sha256", env.AUTH_SECRET).update(`motion-render:${id}:${exp}`).digest("base64url");

/** A short-lived token that lets a headless browser render one animation and upload its MP4. */
export function renderToken(id: number, now = new Date()): string {
  const exp = Math.floor(now.getTime() / 1000) + RENDER_TOKEN_MINUTES * 60;
  return `${exp}.${sign(id, exp)}`;
}

export function verifyRenderToken(id: number, token: string | null | undefined, now = new Date()): boolean {
  const [expText, sig] = (token ?? "").split(".");
  const exp = Number(expText);
  if (!Number.isInteger(exp) || !sig || exp < now.getTime() / 1000) return false;
  return safeEquals(sig, sign(id, exp));
}

export const renderPageUrl = (id: number, token: string) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/rendu/animation/${id}?t=${encodeURIComponent(token)}`;

/** Blob pathnames of an animation's MP4s: the upload route only accepts these. */
export const blobPrefix = (id: number) => `marketing/animations/${id}-`;

function renderConfig() {
  const token = process.env.GITHUB_RENDER_TOKEN ?? "";
  const repo = process.env.GITHUB_RENDER_REPO || (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : "");
  return { token, repo, ref: process.env.GITHUB_RENDER_REF || "main" };
}

/** Whether a render can run without a person (the GitHub workflow is configured). */
export function headlessRenderEnabled(): boolean {
  const c = renderConfig();
  return Boolean(c.token && c.repo);
}

/** A render left "rendering" longer than this is marked failed, so it can be asked again. */
export const RENDER_GIVE_UP_MINUTES = 30;

/**
 * Asks the GitHub workflow to render the MP4 in a headless Chrome. Without
 * the workflow configured, says so: Ben (or a browser agent) opens the
 * export page in the admin instead.
 */
export async function requestRender(id: number, now = new Date()): Promise<Result<{ message: string }>> {
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true, status: true, renderRequestedAt: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  if (row.status === "rendering" && row.renderRequestedAt && now.getTime() - row.renderRequestedAt.getTime() < RENDER_GIVE_UP_MINUTES * 60_000) {
    return { ok: true, message: "Rendu déjà en cours : la vidéo sera prête dans quelques minutes." };
  }
  const c = renderConfig();
  if (!c.token || !c.repo) {
    return { ok: false, error: `Rendu automatique non configuré (GITHUB_RENDER_TOKEN manquant sur Vercel). En attendant, ouvrez ${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing/animations/${id} et cliquez « Exporter en MP4 ».` };
  }
  const response = await fetch(`https://api.github.com/repos/${c.repo}/actions/workflows/render-animation.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: c.ref, inputs: { animation_id: String(id), render_url: renderPageUrl(id, renderToken(id, now)) } }),
    signal: AbortSignal.timeout(15_000),
  }).catch((e: unknown) => ({ ok: false, status: 0, text: async () => String(e) }) as const);
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 160);
    console.error(`[motion] GitHub dispatch ${response.status}: ${detail}`);
    return { ok: false, error: response.status === 401 || response.status === 403 || response.status === 404 ? `GitHub a refusé le lancement du rendu (${response.status}) : vérifiez GITHUB_RENDER_TOKEN (droit Actions en écriture sur ${c.repo}).` : `GitHub a répondu ${response.status}. Réessayez dans un instant.` };
  }
  await prisma.marketingAnimation.update({ where: { id }, data: { status: "rendering", error: null, renderRequestedAt: now } });
  return { ok: true, message: "Rendu lancé : la vidéo MP4 sera prête dans 2 à 5 minutes (get_animation pour suivre)." };
}

/** Records the uploaded MP4 (from the admin export or the headless render). */
export async function attachRender(id: number, pathname: string, now = new Date()): Promise<Result<object>> {
  if (!pathname.startsWith(blobPrefix(id)) || !pathname.endsWith(".mp4")) return { ok: false, error: "Fichier inattendu." };
  const row = await prisma.marketingAnimation.findUnique({ where: { id }, select: { id: true } });
  if (!row) return { ok: false, error: `Aucune animation n°${id}.` };
  await prisma.marketingAnimation.update({ where: { id }, data: { status: "ready", error: null, blobPathname: pathname, renderedAt: now } });
  return { ok: true };
}

export async function failRender(id: number, error: string): Promise<void> {
  await prisma.marketingAnimation.updateMany({ where: { id }, data: { status: "failed", error: error.slice(0, 300) } });
}

/** Renders asked long ago and never delivered are marked failed (called on reads). */
export async function expireStaleRenders(now = new Date()): Promise<void> {
  await prisma.marketingAnimation.updateMany({
    where: { status: "rendering", renderRequestedAt: { lt: new Date(now.getTime() - RENDER_GIVE_UP_MINUTES * 60_000) } },
    data: { status: "failed", error: "Le rendu n'a pas abouti : relancez-le." },
  });
}
