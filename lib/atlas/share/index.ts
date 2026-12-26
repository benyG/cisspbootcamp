import { fr } from "../typography";
import CARDS from "./cards.json";
import { SHARES as OPERATIONS_A } from "./operations-a";
import { SHARES as OPERATIONS_B } from "./operations-b";
import { FLOOR_SHARE as OPERATIONS_FLOOR, SHARES as OPERATIONS_C } from "./operations-c";
import { NETWORKS, type Share, type ShareTexts } from "./types";

/** What each page shows when it is shared: "domain" for a floor, "domain/notion" for a notion. A page without an entry keeps the site's card. */
const keyed = (dept: string, floor: Share, ...parts: Record<string, Share>[]) => ({ [dept]: floor, ...Object.fromEntries(parts.flatMap((p) => Object.entries(p)).map(([id, s]) => [`${dept}/${id}`, s])) });

export const SHARES: Record<string, Share> = fr({
  ...keyed("operations", OPERATIONS_FLOOR, OPERATIONS_A, OPERATIONS_B, OPERATIONS_C),
});

export const share = (key: string): Share | undefined => SHARES[key];

/** The picture of a page. Drawn by scripts/programme-share-cards.tsx; its print is in the address, so that the networks fetch a changed picture again. */
export function shareImage(key: string) {
  const print = (CARDS as Record<string, string>)[key], s = SHARES[key];
  return print && s ? { url: `/partage/programme/${key}.png?v=${print}`, width: 1200, height: 630, alt: `${s.hook.join(" ")} ${s.ask}` } : undefined;
}

/** The four messages of a page, its address in place. */
export const messages = (s: Share, address: string): ShareTexts => Object.fromEntries(NETWORKS.map((n) => [n, s[n].replace("{lien}", address)])) as ShareTexts;
