import { ATLAS_PATH } from "@/lib/atlas";
import { SHARES, messages } from "@/lib/atlas/share";

import { ShareBar } from "./share-bar";

const site = process.env.NEXT_PUBLIC_APP_URL || "https://www.cisspbootcamp.online";

/** The share buttons of a page of the programme ("domain" or "domain/notion"). Nothing when its messages are not written. */
export function SharePage({ page }: { page: string }) {
  const s = SHARES[page];
  if (!s) return null;
  const address = new URL(`${ATLAS_PATH}/${page}`, site).href;
  return <ShareBar address={address} texts={messages(s, address)} label={page.split("/").pop()!} />;
}
