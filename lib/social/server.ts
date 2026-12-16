import type { Prisma } from "@prisma/client";

import type { Network } from "@/lib/brands/charter";
import { decrypt, encrypt, loadKey } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { mediaUrl } from "@/lib/media-link";
import { metaConfigured, metaPagesFromCode, metaStatus, publishOnInstagram } from "@/lib/meta";
import { readBytes } from "@/lib/minimax";

import { NETWORK_LABEL, socialRedirectPath, tiktokPostBody, tiktokPrivacy, youtubeMetadata } from "./networks";

/**
 * Each brand's accounts on YouTube, TikTok and Instagram (mission 2, piste
 * 14): connected once by Ben, tokens sealed, refreshed when they expire;
 * and the publication of a finished video on each of them. The video goes
 * as it was validated; its link given to a network is signed and short-lived.
 */
/** definite: the network answered a refusal, or the send never started; otherwise the video may have gone out. */
export class SocialError extends Error {
  constructor(message: string, readonly definite: boolean) {
    super(message);
  }
}

const key = () => loadKey(env.GOOGLE_TOKEN_ENCRYPTION_KEY);
const redirect = (n: Network) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}${socialRedirectPath(n)}`;

export function networkConfigured(n: Network): boolean {
  if (n === "youtube") return Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET && env.GOOGLE_TOKEN_ENCRYPTION_KEY);
  if (n === "tiktok") return Boolean(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET && env.GOOGLE_TOKEN_ENCRYPTION_KEY);
  return metaConfigured() && Boolean(env.GOOGLE_TOKEN_ENCRYPTION_KEY);
}

export type ConnectionView = { network: Network; account: string; connectedAt: string; shared?: boolean };

/** A brand's connected accounts; CISSP Bootcamp also publishes on Instagram through the platform's Page when it has no account of its own. */
export async function brandConnections(brandId: string): Promise<ConnectionView[]> {
  const rows = await prisma.socialConnection.findMany({ where: { brandId }, select: { network: true, account: true, connectedAt: true } });
  const out: ConnectionView[] = rows.map((r) => ({ network: r.network as Network, account: r.account, connectedAt: r.connectedAt.toISOString() }));
  if (brandId === "cissp" && !out.some((c) => c.network === "instagram")) {
    const meta = await metaStatus().catch(() => null);
    if (meta?.state === "connected" && meta.instagram) out.push({ network: "instagram", account: `${meta.instagram} (Page de la plateforme)`, connectedAt: "", shared: true });
  }
  return out;
}

async function store(brandId: string, network: Network, data: { account: string; token: string; refresh?: string | null; expiresIn?: number | null; meta?: Record<string, unknown> }) {
  const row = { account: data.account.slice(0, 160), tokenSealed: encrypt(data.token, key()), refreshSealed: data.refresh ? encrypt(data.refresh, key()) : null, expiresAt: data.expiresIn ? new Date(Date.now() + data.expiresIn * 1000) : null, meta: (data.meta ?? {}) as Prisma.InputJsonValue, connectedAt: new Date() };
  await prisma.socialConnection.upsert({ where: { brandId_network: { brandId, network } }, create: { brandId, network, ...row }, update: row });
  await prisma.actionLog.create({ data: { type: "social_connected", payload: { brand: brandId, network, account: row.account } } }).catch(() => undefined);
}

export async function disconnect(brandId: string, network: Network): Promise<void> {
  await prisma.socialConnection.deleteMany({ where: { brandId, network } });
}

async function json<T>(response: Response, what: string, network: "youtube" | "tiktok" | "meta"): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: { code?: string } | string };
  const apiError = typeof body.error === "string" ? body.error.length > 0 : Boolean(body.error?.code && body.error.code !== "ok");
  if (!response.ok || apiError) {
    const message = `${what} : ${response.status} ${JSON.stringify(body.error ?? body).slice(0, 200)}`;
    await reportIntegrationError(network, { status: response.status, message }).catch(() => undefined);
    throw new SocialError(message, response.status >= 400 && response.status < 500);
  }
  return body;
}

/** The return leg of a network's consent: the code exchanged, the account read, the tokens sealed for the brand. */
export async function connect(network: Network, brandId: string, code: string): Promise<{ account: string }> {
  if (network === "youtube") {
    const t = await json<{ access_token: string; refresh_token?: string; expires_in?: number }>(await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.AUTH_GOOGLE_ID, client_secret: env.AUTH_GOOGLE_SECRET, redirect_uri: redirect("youtube"), grant_type: "authorization_code" }), signal: AbortSignal.timeout(15_000) }), "Jeton YouTube", "youtube");
    if (!t.refresh_token) throw new Error("Google n'a pas donné d'accès durable : reconnectez en acceptant l'accès hors ligne.");
    const me = await json<{ items?: Array<{ id: string; snippet?: { title?: string } }> }>(await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(15_000) }), "Chaîne YouTube", "youtube");
    const channel = me.items?.[0];
    if (!channel) throw new Error("Ce compte Google n'a pas de chaîne YouTube.");
    await store(brandId, "youtube", { account: channel.snippet?.title ?? channel.id, token: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in, meta: { channelId: channel.id } });
    return { account: channel.snippet?.title ?? channel.id };
  }
  if (network === "tiktok") {
    const t = await json<{ access_token: string; refresh_token: string; expires_in: number; open_id: string }>(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, code, grant_type: "authorization_code", redirect_uri: redirect("tiktok") }), signal: AbortSignal.timeout(15_000) }), "Jeton TikTok", "tiktok");
    const info = await json<{ data?: { user?: { display_name?: string } } }>(await fetch("https://open.tiktokapis.com/v2/user/info/?fields=display_name", { headers: { Authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(15_000) }), "Compte TikTok", "tiktok");
    const account = info.data?.user?.display_name ?? t.open_id;
    await store(brandId, "tiktok", { account, token: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in, meta: { openId: t.open_id } });
    return { account };
  }
  const pages = await metaPagesFromCode(code, redirect("instagram"));
  const page = pages.find((p) => p.instagram_business_account) ?? null;
  if (!page?.instagram_business_account) throw new Error("Aucun compte Instagram professionnel lié à une Page : liez-le dans les paramètres de la Page, puis reconnectez.");
  const account = page.instagram_business_account.username ?? page.name;
  await store(brandId, "instagram", { account, token: page.access_token, meta: { pageId: page.id, igUserId: page.instagram_business_account.id } });
  return { account };
}

/** A valid access token for a brand's account: refreshed when it expires (YouTube, TikTok). Nothing is sent yet: any failure is sure. */
async function accessToken(brandId: string, network: Network): Promise<{ token: string; meta: Record<string, string> }> {
  try {
    return await freshToken(brandId, network);
  } catch (e) {
    throw new SocialError(e instanceof Error ? e.message : "Accès au compte impossible.", true);
  }
}

async function freshToken(brandId: string, network: Network): Promise<{ token: string; meta: Record<string, string> }> {
  const row = await prisma.socialConnection.findUnique({ where: { brandId_network: { brandId, network } } });
  if (!row) throw new SocialError(`${NETWORK_LABEL[network]} n'est pas connecté pour cette marque (Admin › Marques).`, true);
  const meta = (row.meta ?? {}) as Record<string, string>;
  const fresh = !row.expiresAt || row.expiresAt.getTime() > Date.now() + 60_000;
  if (fresh) return { token: decrypt(row.tokenSealed, key()), meta };
  if (!row.refreshSealed) throw new SocialError(`${NETWORK_LABEL[network]} : l'accès a expiré, reconnectez le compte.`, true);
  const refresh = decrypt(row.refreshSealed, key());
  type Fresh = { access_token: string; refresh_token?: string; expires_in?: number };
  const t: Fresh =
    network === "youtube"
      ? await json<Fresh>(await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: env.AUTH_GOOGLE_ID, client_secret: env.AUTH_GOOGLE_SECRET, refresh_token: refresh, grant_type: "refresh_token" }), signal: AbortSignal.timeout(15_000) }), "Renouvellement YouTube", "youtube")
      : await json<Fresh>(await fetch("https://open.tiktokapis.com/v2/oauth/token/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, grant_type: "refresh_token", refresh_token: refresh }), signal: AbortSignal.timeout(15_000) }), "Renouvellement TikTok", "tiktok");
  await prisma.socialConnection.update({ where: { id: row.id }, data: { tokenSealed: encrypt(t.access_token, key()), ...(t.refresh_token ? { refreshSealed: encrypt(t.refresh_token, key()) } : {}), expiresAt: t.expires_in ? new Date(Date.now() + t.expires_in * 1000) : null } });
  return { token: t.access_token, meta };
}

/** YouTube: a resumable upload of the MP4 with its title and description. */
export async function publishOnYouTube(input: { brandId: string; pathname: string; title: string; description: string; tags: string[] }): Promise<{ id: string; url: string }> {
  const { token } = await accessToken(input.brandId, "youtube");
  const bytes = await readBytes(input.pathname);
  if (!bytes) throw new SocialError("MP4 introuvable.", true);
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(bytes.length) },
    body: JSON.stringify(youtubeMetadata({ title: input.title, description: input.description, privacy: "public", tags: input.tags })),
    signal: AbortSignal.timeout(30_000),
  });
  if (!init.ok) await json(init, "Envoi YouTube", "youtube");
  const location = init.headers.get("location");
  if (!location) throw new SocialError("YouTube n'a pas ouvert l'envoi.", true);
  const done = await json<{ id: string }>(await fetch(location, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(bytes.length) }, body: Buffer.from(bytes), signal: AbortSignal.timeout(240_000) }), "Envoi YouTube", "youtube");
  return { id: done.id, url: `https://youtu.be/${done.id}` };
}

/** TikTok: a Direct Post TikTok fetches from our signed link (its URL prefix verified in the TikTok app). */
export async function publishOnTikTok(input: { brandId: string; pathname: string; caption: string }, now = new Date()): Promise<{ id: string }> {
  const { token } = await accessToken(input.brandId, "tiktok");
  const creator = await json<{ data?: { privacy_level_options?: string[] } }>(await fetch("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" }, signal: AbortSignal.timeout(15_000) }), "Compte TikTok", "tiktok");
  const body = tiktokPostBody({ caption: input.caption, videoUrl: mediaUrl(env.NEXT_PUBLIC_APP_URL, input.pathname, env.AUTH_SECRET, now), privacy: tiktokPrivacy(creator.data?.privacy_level_options ?? []) });
  const r = await json<{ data?: { publish_id?: string } }>(await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) }), "Publication TikTok", "tiktok");
  if (!r.data?.publish_id) throw new Error("TikTok n'a pas accepté la vidéo.");
  return { id: r.data.publish_id };
}

/** Instagram: a Reel, from the brand's own account, else (CISSP Bootcamp) the platform's Page. */
export async function publishOnBrandInstagram(input: { brandId: string; pathname: string; caption: string }, now = new Date()): Promise<{ id: string }> {
  const own = await prisma.socialConnection.findUnique({ where: { brandId_network: { brandId: input.brandId, network: "instagram" } } });
  const account = own ? { token: decrypt(own.tokenSealed, key()), igUserId: ((own.meta ?? {}) as { igUserId?: string }).igUserId ?? null } : undefined;
  if (!account && input.brandId !== "cissp") throw new SocialError("Instagram n'est pas connecté pour cette marque (Admin › Marques).", true);
  return publishOnInstagram({ text: input.caption, media: { kind: "video", pathname: input.pathname }, ...(account ? { account } : {}) }, now);
}
