import { createHash } from "node:crypto";

import { type BrandKit, canonicalJson } from "./schema";

/** The kit's fingerprint (brand-kit.v1): sha256, hex, of its canonical JSON (sorted keys, no spaces, UTF-8). */
export function brandKitSha256(kit: BrandKit): string {
  return createHash("sha256").update(canonicalJson(kit), "utf8").digest("hex");
}
