import { env } from "@/lib/env";
import { type GaSite, measurementIds } from "@/lib/ga4/shared";
import { iaDomain } from "@/lib/ia-domain";

/** What the public pages give the browser, or null while no property is set. */
export function gaSite(): GaSite | null {
  const ids = measurementIds();
  return ids.cissp || ids.ia ? { ids, appUrl: env.NEXT_PUBLIC_APP_URL, iaDomain: iaDomain() } : null;
}
