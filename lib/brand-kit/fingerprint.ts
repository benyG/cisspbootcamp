import { canonicalSha256 } from "./canonical";

/**
 * A kit's fingerprint (brand_kit_sha256, EBOS ebos.production.canonical_sha256):
 * sha256, hex, of the canonical JSON of the kit as received. Computed on the
 * raw document, never on a parsed copy, so it is the bytes the brand signed.
 */
export function brandKitSha256(kit: unknown): string {
  return canonicalSha256(kit);
}
