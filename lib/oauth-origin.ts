/**
 * The origin of the OAuth return addresses registered with Google and
 * LinkedIn (Ben, 11/12/2026): the address without www, as registered at the
 * start. The site lives on www and the bare domain redirects there keeping
 * path and query, so the provider sends the code back to the bare address
 * and the callback runs on www with its state cookie. Keeping it means no
 * console to change when the main domain moved to www (docs/AUDIT-SEO.md).
 */
export function oauthOrigin(appUrl: string): string {
  const url = new URL(appUrl);
  url.hostname = url.hostname.replace(/^www\./, "");
  return url.origin;
}
