/**
 * What an audience measure may be told of an address (19/12/2026). Pure.
 *
 * A token in an address opens someone's page without a password
 * (lib/tokens.ts), so an address is a secret until proven otherwise: the
 * pages below are the only ones counted, and only the campaign parameters
 * stay in the query. A new page is not counted until it is added here;
 * tests/public-address.test.ts asks for it.
 */

/** Paths without the "/ia" prefix, which the IA domain does not show (lib/ia-domain.ts). */
const PUBLIC_PATHS: readonly RegExp[] = [
  /^\/$/,
  /^\/scanner(\/merci)?$/,
  /^\/diagnostic$/,
  /^\/test$/,
  /^\/demarrer(\/inscription)?$/,
  /^\/inscription(\/merci)?$/,
  /^\/conseil$/,
  /^\/conseil\/(?!rdv$)[a-z-]{1,32}$/,
  /^\/entreprises$/,
  /^\/rdv(\/conseil|\/confirme)?$/,
  /^\/blog(\/[a-z0-9-]{1,200})?$/,
  /^\/guide$/,
  /^\/fiches$/,
  /^\/confidentialite$/,
  // Known departments only: any other value could be a token.
  /^\/programme-cissp(\/(gouvernance|actifs|architecture|reseau|acces|evaluation|operations|logiciel|parcours)(\/[a-z-]{1,40})?)?$/,
];

const CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

export function isPublicPath(pathname: string): boolean {
  const path = pathname.replace(/^\/ia(?=\/|$)/, "").replace(/\/$/, "") || "/";
  return PUBLIC_PATHS.some((pattern) => pattern.test(path));
}

/** Origin, path and campaign of a public page; null for any other address. */
export function publicAddress(address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (!isPublicPath(url.pathname)) return null;
  const keep = new URLSearchParams();
  for (const key of CAMPAIGN) {
    const value = url.searchParams.get(key);
    // A campaign name never holds an e-mail address; a mistyped link might.
    if (value && !value.includes("@")) keep.set(key, value.slice(0, 100));
  }
  const query = keep.toString();
  return url.origin + url.pathname + (query ? `?${query}` : "");
}
