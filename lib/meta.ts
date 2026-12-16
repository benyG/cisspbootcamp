import { put } from "@vercel/blob";

import { decrypt, encrypt, loadKey } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { toJpeg } from "@/lib/jpeg";
import { mediaUrl } from "@/lib/media-link";

/**
 * Publishing on Ben's Facebook Page and its Instagram professional account
 * (lot 8), over the Graph API with plain fetch. Ben connects once with
 * Facebook Login: the long-lived user token gives a Page token that does
 * not expire on its own, sealed with the same AES key as Google's and
 * LinkedIn's. Facebook and Instagram fetch the image or video from a
 * signed, short-lived public link (lib/media-link.ts).
 */

const graph = (path: string) => `https://graph.facebook.com/${env.META_GRAPH_VERSION}${path}`;
export const META_SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "business_management", "instagram_basic", "instagram_content_publish"];
export const META_REDIRECT_PATH = "/api/meta/callback";
export const META_STATE_COOKIE = "meta_oauth_state";

export function metaConfigured(): boolean {
  return Boolean(env.META_APP_ID && env.META_APP_SECRET);
}

export const metaRedirectUri = () => `${env.NEXT_PUBLIC_APP_URL}${META_REDIRECT_PATH}`;

export function metaConsentUrl(state: string): string {
  const params = new URLSearchParams({ client_id: env.META_APP_ID, redirect_uri: metaRedirectUri(), state, scope: META_SCOPES.join(","), response_type: "code" });
  return `https://www.facebook.com/${env.META_GRAPH_VERSION}/dialog/oauth?${params}`;
}

type GraphError = { error?: { message?: string; code?: number; error_subcode?: number } };
export type MetaPage = { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } };

/** The Page to publish on: the one Ben named (META_PAGE_ID), else the first. Pure. */
export function pickPage(pages: readonly MetaPage[], wanted: string): MetaPage | null {
  return (wanted ? pages.find((p) => p.id === wanted) : pages[0]) ?? null;
}

/** A Graph API error, in Ben's words, reported to the integration alerts. */
async function failure(what: string, response: Response): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as GraphError;
  const code = body.error?.code;
  await reportIntegrationError("meta", { status: code === 190 ? 401 : code === 4 || code === 17 || code === 32 ? 429 : response.status, message: `${what} : ${body.error?.message ?? response.status}` });
  if (code === 190) return new Error("Meta a refusé le jeton : reconnectez Facebook dans Paramètres › Facebook et Instagram.");
  if (code === 10 || code === 200) return new Error(`${what} : permission manquante (${body.error?.message ?? code}). Reconnectez Facebook en acceptant toutes les autorisations.`);
  return new Error(`${what} : Meta a répondu ${response.status} ${body.error?.message ?? ""}`.trim());
}

async function get<T>(path: string, params: Record<string, string>, what: string): Promise<T> {
  const response = await fetch(`${graph(path)}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw await failure(what, response);
  return (await response.json()) as T;
}

async function post<T>(path: string, params: Record<string, string>, what: string): Promise<T> {
  const response = await fetch(graph(path), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params), signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw await failure(what, response);
  return (await response.json()) as T;
}

/**
 * The Pages (and their Instagram accounts) a Facebook consent gives, with a
 * long-lived Page token, for another redirect address (a brand's own
 * Instagram connection, piste 14). Nothing is stored here.
 */
export async function metaPagesFromCode(code: string, redirectUri: string): Promise<MetaPage[]> {
  const short = await get<{ access_token: string }>("/oauth/access_token", { client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, redirect_uri: redirectUri, code }, "Échange du code Facebook");
  const long = await get<{ access_token: string }>("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, fb_exchange_token: short.access_token }, "Jeton longue durée");
  const pages = await get<{ data: MetaPage[] }>("/me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}", access_token: long.access_token }, "Liste des Pages");
  return pages.data ?? [];
}

/** Code → user token → long-lived user token → the Page (and its Instagram), stored sealed. */
export async function connectMeta(code: string): Promise<{ page: string; instagram: string | null }> {
  const short = await get<{ access_token: string }>("/oauth/access_token", { client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, redirect_uri: metaRedirectUri(), code }, "Échange du code Facebook");
  const long = await get<{ access_token: string }>("/oauth/access_token", { grant_type: "fb_exchange_token", client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, fb_exchange_token: short.access_token }, "Jeton longue durée");
  const pages = await get<{ data: MetaPage[] }>("/me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}", access_token: long.access_token }, "Liste des Pages");
  const page = pickPage(pages.data ?? [], env.META_PAGE_ID);
  if (!page) throw new Error("Aucune Page Facebook trouvée : à la connexion, cochez la Page de CISSP Bootcamp.");
  const data = {
    pageId: page.id,
    pageName: page.name.slice(0, 180),
    pageTokenSealed: encrypt(page.access_token, loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY)),
    igUserId: page.instagram_business_account?.id ?? null,
    igUsername: page.instagram_business_account?.username?.slice(0, 80) ?? null,
    connectedAt: new Date(),
  };
  await prisma.metaCredential.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  return { page: data.pageName, instagram: data.igUsername };
}

export type MetaStatus = { state: "not_configured" } | { state: "disconnected" } | { state: "connected"; page: string; instagram: string | null };

export async function metaStatus(): Promise<MetaStatus> {
  if (!metaConfigured()) return { state: "not_configured" };
  const row = await prisma.metaCredential.findUnique({ where: { id: 1 }, select: { pageName: true, igUsername: true, igUserId: true } }).catch(() => null);
  return row ? { state: "connected", page: row.pageName, instagram: row.igUserId ? (row.igUsername ?? "compte lié") : null } : { state: "disconnected" };
}

export async function disconnectMeta(): Promise<void> {
  await prisma.metaCredential.deleteMany({ where: { id: 1 } });
}

async function credential() {
  const row = await prisma.metaCredential.findUnique({ where: { id: 1 } });
  if (!row) throw new Error("Facebook n'est pas connecté : Paramètres › Facebook et Instagram.");
  return { ...row, token: decrypt(row.pageTokenSealed, loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY)) };
}

export type MetaMedia = { kind: "image"; bytes: Uint8Array } | { kind: "video"; pathname: string } | null;

/** A public, short-lived link to the media: images are re-stored as JPEG (Instagram reads JPEG only). */
async function publicLink(media: Exclude<MetaMedia, null>, now: Date): Promise<string> {
  if (media.kind === "video") return mediaUrl(env.NEXT_PUBLIC_APP_URL, media.pathname, env.AUTH_SECRET, now);
  const file = await put("marketing/meta/visuel.jpg", Buffer.from(toJpeg(media.bytes)), { access: "private", contentType: "image/jpeg", addRandomSuffix: true });
  return mediaUrl(env.NEXT_PUBLIC_APP_URL, file.pathname, env.AUTH_SECRET, now);
}

/** Publishes on the Facebook Page: a photo, a video or text. Returns the post id. */
export async function publishOnFacebook(input: { text: string; media: MetaMedia }, now = new Date()): Promise<{ id: string }> {
  const c = await credential();
  if (input.media?.kind === "video") {
    const r = await post<{ id: string }>(`/${c.pageId}/videos`, { file_url: await publicLink(input.media, now), description: input.text, access_token: c.token }, "Vidéo Facebook");
    return { id: r.id };
  }
  if (input.media?.kind === "image") {
    const r = await post<{ id: string; post_id?: string }>(`/${c.pageId}/photos`, { url: await publicLink(input.media, now), caption: input.text, published: "true", access_token: c.token }, "Photo Facebook");
    return { id: r.post_id ?? r.id };
  }
  const r = await post<{ id: string }>(`/${c.pageId}/feed`, { message: input.text, access_token: c.token }, "Post Facebook");
  return { id: r.id };
}

/** Instagram's caption limit. */
export const INSTAGRAM_MAX_CAPTION = 2200;

/**
 * Publishes on Instagram: a container (image, or a Reel for a video), its
 * processing awaited (a few minutes at most for a video), then published.
 * Instagram needs a visual: no media, no post.
 */
export async function publishOnInstagram(input: { text: string; media: MetaMedia; account?: { token: string; igUserId: string | null } }, now = new Date(), wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<{ id: string }> {
  // A brand's own Instagram account (piste 14), else the platform's Page.
  const c = input.account ?? (await credential());
  if (!c.igUserId) throw new Error("Aucun compte Instagram professionnel n'est lié à la Page : liez-le dans les paramètres de la Page, puis reconnectez.");
  if (!input.media) throw new Error("Instagram publie toujours avec un visuel.");
  const caption = input.text.slice(0, INSTAGRAM_MAX_CAPTION);
  const url = await publicLink(input.media, now);
  const container = await post<{ id: string }>(`/${c.igUserId}/media`, input.media.kind === "video" ? { media_type: "REELS", video_url: url, caption, share_to_feed: "true", access_token: c.token } : { image_url: url, caption, access_token: c.token }, "Préparation Instagram");
  // An image is usually ready at once; a Reel takes a few minutes (checked every 20 s, four minutes at most, within the cron's five).
  for (let i = 0; i < 13; i++) {
    const s = await get<{ status_code?: string }>(`/${container.id}`, { fields: "status_code", access_token: c.token }, "État Instagram");
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram n'a pas pu traiter le média (${s.status_code}).`);
    if (i === 12) throw new Error("Instagram traite encore le média : réessayez plus tard.");
    await wait(input.media.kind === "video" ? 20_000 : 5_000);
  }
  const published = await post<{ id: string }>(`/${c.igUserId}/media_publish`, { creation_id: container.id, access_token: c.token }, "Publication Instagram");
  return { id: published.id };
}
