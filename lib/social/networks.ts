import type { Network } from "@/lib/brands/charter";

/**
 * Direct publication of the studio's videos (mission 2, piste 14): what
 * each network asks, as data. One account per brand and network, connected
 * once with the network's own consent (OAuth). Pure: consent addresses, the
 * metadata sent with a video, the privacy chosen. Tested.
 */
export const NETWORK_LABEL: Record<Network, string> = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram" };

export const YOUTUBE_SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"];
export const TIKTOK_SCOPES = ["user.info.basic", "video.publish"];
export const INSTAGRAM_SCOPES = ["pages_show_list", "pages_read_engagement", "business_management", "instagram_basic", "instagram_content_publish"];

/** The cookie that holds the consent state while Ben is on the network's page. */
export const SOCIAL_STATE_COOKIE = "social_oauth_state";

export const socialRedirectPath = (network: Network) => `/api/social/${network}/callback`;

/** The consent page of a network, for one brand (state carries the brand, signed in a cookie). Pure. */
export function consentUrl(network: Network, input: { appUrl: string; state: string; googleClientId: string; tiktokClientKey: string; metaAppId: string; metaVersion: string }): string {
  const redirect = `${input.appUrl.replace(/\/$/, "")}${socialRedirectPath(network)}`;
  if (network === "youtube") {
    const p = new URLSearchParams({ client_id: input.googleClientId, redirect_uri: redirect, response_type: "code", scope: YOUTUBE_SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state: input.state });
    return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  }
  if (network === "tiktok") {
    const p = new URLSearchParams({ client_key: input.tiktokClientKey, redirect_uri: redirect, response_type: "code", scope: TIKTOK_SCOPES.join(","), state: input.state });
    return `https://www.tiktok.com/v2/auth/authorize/?${p}`;
  }
  const p = new URLSearchParams({ client_id: input.metaAppId, redirect_uri: redirect, state: input.state, scope: INSTAGRAM_SCOPES.join(","), response_type: "code" });
  return `https://www.facebook.com/${input.metaVersion}/dialog/oauth?${p}`;
}

/** A state for the consent: the brand and a nonce. Pure. */
export function makeState(brandId: string, nonce: string): string {
  return `${brandId}.${nonce}`;
}
export function brandOfState(state: string): string | null {
  const m = /^([a-z][a-z0-9_]{1,31})\.[A-Za-z0-9_-]{16,}$/.exec(state);
  return m ? m[1]! : null;
}

/** YouTube's title (100 characters) and description (5000 bytes, no < or >). Pure. */
export function youtubeMetadata(input: { title: string; description: string; privacy: "public" | "unlisted" | "private"; tags?: string[]; madeForKids?: boolean }) {
  const clean = (s: string) => s.replace(/[<>]/g, "");
  let description = clean(input.description);
  while (new TextEncoder().encode(description).length > 5000) description = description.slice(0, -50);
  return {
    snippet: { title: clean(input.title).slice(0, 100), description, tags: (input.tags ?? []).slice(0, 15), categoryId: "27" },
    status: { privacyStatus: input.privacy, selfDeclaredMadeForKids: Boolean(input.madeForKids) },
  };
}

/** The most public privacy the TikTok account allows (an app not yet audited by TikTok only gets SELF_ONLY). Pure. */
export function tiktokPrivacy(options: readonly string[]): string {
  for (const wanted of ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"]) if (options.includes(wanted)) return wanted;
  return options[0] ?? "SELF_ONLY";
}

/** TikTok's Direct Post of a video it fetches from our signed link. Pure. */
export function tiktokPostBody(input: { caption: string; videoUrl: string; privacy: string }) {
  return {
    post_info: { title: input.caption.slice(0, 2200), privacy_level: input.privacy, disable_comment: false, disable_duet: false, disable_stitch: false },
    source_info: { source: "PULL_FROM_URL", video_url: input.videoUrl },
  };
}

/** Which networks a video goes to: those its publication names that the brand allows and has connected. Pure. */
export function targets(asked: readonly Network[], connected: readonly Network[]): { go: Network[]; missing: Network[] } {
  return { go: asked.filter((n) => connected.includes(n)), missing: asked.filter((n) => !connected.includes(n)) };
}
