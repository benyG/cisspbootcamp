import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Public, short-lived links to a stored file (lot 8): Facebook and
 * Instagram fetch the image or the video by URL when a post is published,
 * while the files stay private in Blob storage. A link names one file and
 * an expiry, signed with the app's secret; nothing else can be read.
 * Pure (the secret is passed in). Tested.
 */

export const MEDIA_LINK_PATH = "/api/media";
/** Long enough for Meta to fetch and process a video, short enough to be useless later. */
export const MEDIA_LINK_TTL_SECONDS = 6 * 3600;

const TYPES = { jpg: "image/jpeg", png: "image/png", mp4: "video/mp4", pdf: "application/pdf" } as const;
export type MediaType = (typeof TYPES)[keyof typeof TYPES];

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`media:${payload}`).digest("base64url");

/** The signed token for one stored file, valid until `now + ttl`. */
export function mediaToken(pathname: string, secret: string, now = new Date(), ttl = MEDIA_LINK_TTL_SECONDS): string {
  const payload = b64(JSON.stringify({ p: pathname, e: Math.floor(now.getTime() / 1000) + ttl }));
  return `${payload}.${sign(payload, secret)}`;
}

/** The file a token names, or null when it is forged, malformed or expired. */
export function readMediaToken(token: string, secret: string, now = new Date()): { pathname: string; type: MediaType } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { p, e } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { p?: unknown; e?: unknown };
    if (typeof p !== "string" || typeof e !== "number" || e < now.getTime() / 1000) return null;
    const ext = p.split(".").pop()?.toLowerCase() as keyof typeof TYPES | undefined;
    if (!ext || !(ext in TYPES)) return null;
    return { pathname: p, type: TYPES[ext] };
  } catch {
    return null;
  }
}

/** The public URL Meta fetches. The file name at the end helps Meta guess the type. */
export function mediaUrl(appUrl: string, pathname: string, secret: string, now = new Date()): string {
  const name = pathname.split("/").pop() ?? "media";
  return `${appUrl.replace(/\/$/, "")}${MEDIA_LINK_PATH}/${mediaToken(pathname, secret, now)}/${encodeURIComponent(name)}`;
}
