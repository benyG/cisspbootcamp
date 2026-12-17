import { createHash } from "node:crypto";

import { canonicalJson } from "@/lib/brand-kit/canonical";
import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { charterFile } from "@/lib/brands/charter";

/**
 * What Admin › Marques hands out (EBOS mission, 17/12): the brand kit in
 * service, as its canonical JSON (brand-kit.v1, the bytes EBOS and
 * CTFFactory fingerprint: sha256 of the file = brand_kit_sha256), and the
 * full studio charter (studio-charter.v1: brand kit and studio profile).
 * The file is never altered on the way out: if the bytes about to be served
 * do not give the fingerprint on record, nothing is served. Pure; tested.
 */

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

export type KitDownload = { body: string; sha256: string; filename: string };

/** The canonical brand kit of a version, checked against the fingerprint on record. */
export function brandKitDownload(input: { brandId: string; version: string; rawKit: unknown; sha256: string }): KitDownload {
  const body = canonicalJson(input.rawKit);
  const served = sha256(body);
  if (served !== input.sha256 || brandKitSha256(input.rawKit) !== input.sha256) throw new Error(`Empreinte du brand kit ${input.brandId} ${input.version} différente de celle enregistrée : rien n'est servi.`);
  return { body, sha256: served, filename: `${input.brandId}.brand-kit.${input.version}.json` };
}

/** The full studio charter (Ben edits it and imports it again), with the kit's fingerprint alongside. */
export function charterDownload(input: { brandId: string; version: string; rawKit: unknown; profile: unknown; sha256: string }): KitDownload {
  if (brandKitSha256(input.rawKit) !== input.sha256) throw new Error(`Empreinte du brand kit ${input.brandId} ${input.version} différente de celle enregistrée : rien n'est servi.`);
  const body = JSON.stringify(charterFile(input.rawKit, input.profile), null, 2);
  return { body, sha256: input.sha256, filename: `charte-${input.brandId}-${input.version}.json` };
}

/** The headers of a download: no cache, the kit's fingerprint stated. */
export function downloadHeaders(d: KitDownload): Record<string, string> {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="${d.filename}"`,
    "Cache-Control": "no-store",
    "X-Brand-Kit-Sha256": d.sha256,
  };
}
