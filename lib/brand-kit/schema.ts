import { z } from "zod/v4";

import { canonicalJson } from "./canonical";
import { ENGINE_FONT_FILES } from "./engine-fonts";

/**
 * brand-kit.v1, the canonical EBOS contract (services_examboot-ops
 * contracts/production/brand-kit.v1.schema.json, commit 2fe5d3cb, copied in
 * contracts/ebos/): a brand's charter as data, so the production engine of
 * one platform can produce for another brand without carrying its charter
 * in its code. This mirrors the JSON Schema field for field (no field more,
 * none less: additionalProperties false), and transforms nothing: the
 * fingerprint is computed on the document as received. Pure, tested against
 * the EBOS fixtures.
 */
export const BRAND_KIT_CONTRACT = "brand-kit.v1";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "couleur hexadécimale #RRGGBB attendue");
/** HTTPS only, no query string nor fragment (no token in a URL). */
export const httpsUrl = z.string().max(500).regex(/^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s?#]*)?$/, "URL https sans paramètre ni fragment attendue");
const text = z.string().min(1).max(1000);
const ruleList = z.array(z.string().min(1).max(300)).max(50);
const semver = z.string().regex(/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$/, "version SemVer attendue (1.0.0)");
const date = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "date AAAA-MM-JJ attendue").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "date invalide");
export const brandIdSchema = z.string().regex(/^[a-z][a-z0-9_]{1,31}$/, "identifiant de marque attendu (a-z, 0-9, _)");

const paletteVariant = z
  .object({ background: hex, surface: hex, text: hex, muted: hex, accent: hex, accent_alt: hex })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length >= 1, "une variante de palette a au moins une couleur");

export const fontSchema = z
  .object({
    family: z.string().min(1).max(100),
    /** The face's file; null for a system face. */
    url: httpsUrl.nullable(),
    license: z.string().min(1).max(100).optional(),
  })
  .strict();

export const brandKitSchema = z
  .object({
    contract: z.literal(BRAND_KIT_CONTRACT),
    brand_id: brandIdSchema,
    version: semver,
    updated_on: date,
    palette: z
      .object({
        background: hex,
        surface: hex,
        text: hex,
        muted: hex,
        accent: hex,
        accent_alt: hex,
        default_mode: z.enum(["dark", "light"]).optional(),
        variants: z
          .object({ dark: paletteVariant.optional(), light: paletteVariant.optional() })
          .strict()
          .refine((v) => Object.keys(v).length >= 1, "variants a au moins une variante")
          .optional(),
      })
      .strict(),
    typography: z.object({ display: fontSchema, body: fontSchema, mono: fontSchema }).strict(),
    logos: z
      .array(
        z
          .object({
            usage: z.enum(["primary", "mono", "small", "icon", "wordmark"]),
            format: z.enum(["svg", "png", "webp"]),
            url: httpsUrl,
            /** The ground the logo is made for: its light lettering on a dark ground, or the reverse; any for both. */
            background: z.enum(["dark", "light", "any"]).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(20),
    photo_style: text,
    video_style: text,
    voice: z
      .object({
        tone: text,
        register: z.string().min(1).max(300),
        languages: z.array(z.string().regex(/^[a-z]{2}$/)).min(1).refine((l) => new Set(l).size === l.length, "langues en double"),
      })
      .strict(),
    forbidden: z.object({ claims: ruleList, expressions: ruleList, representations: ruleList }).strict(),
    signature: z.string().min(1).max(200),
    cta_url: httpsUrl,
  })
  .strict();

export type BrandKit = z.infer<typeof brandKitSchema>;
export type BrandPalette = Pick<BrandKit["palette"], "background" | "surface" | "text" | "muted" | "accent" | "accent_alt">;

/** No secret nor real e-mail address in a production document (the EBOS rules, ebos.registry). */
const SECRET_PATTERNS = [
  /\bebk_[A-Za-z0-9]{16,}/,
  /\bctf[pf]_[A-Za-z0-9]{16,}/,
  /\bwhsec_[A-Za-z0-9]{16,}/,
  /\bsk_(live|test)_[A-Za-z0-9]{10,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
const EXAMPLE_DOMAINS = ["example.com", "example.test", "example.org", "example.net"];

/** What a production document must not carry: a secret, or an e-mail address outside the example domains. Pure. */
export function sensitiveProblems(document: unknown, label: string): string[] {
  const text = JSON.stringify(document);
  const out: string[] = [];
  if (SECRET_PATTERNS.some((p) => p.test(text))) out.push(`${label} : motif de secret détecté.`);
  for (const m of text.matchAll(EMAIL)) {
    const domain = m[0].split("@")[1]!.toLowerCase();
    if (!EXAMPLE_DOMAINS.some((d) => domain.endsWith(d))) {
      out.push(`${label} : adresse e-mail hors domaine d'exemple.`);
      break;
    }
  }
  return out;
}

/** The checks of ebos.production.check_brand_kit beyond the schema: no secret, no real address, not dated in the future. Pure. */
export function brandKitProblems(kit: BrandKit, now: Date): string[] {
  const problems = sensitiveProblems(kit, "brand_kit");
  if (kit.updated_on > now.toISOString().slice(0, 10)) problems.push("brand_kit : updated_on dans le futur.");
  return problems;
}

/** Faces the engine already ships: the site's two (loaded by loadMotionFonts) and ENGINE_FONT_FILES. */
export const BUNDLED_FONTS = ["Inter", "Inter Tight", ...Object.keys(ENGINE_FONT_FILES)] as const;

/**
 * What the motion engine needs beyond the contract, for a brand it does not
 * ship: a file for every face it draws with and does not have, so a
 * missing font is an explicit refusal, never a silent system face.
 */
export function engineReadiness(kit: BrandKit): string[] {
  const problems: string[] = [];
  for (const [role, font] of [["display", kit.typography.display], ["body", kit.typography.body]] as const) {
    if (!font.url && !(BUNDLED_FONTS as readonly string[]).includes(font.family)) problems.push(`Police ${role} « ${font.family} » sans fichier (typography.${role}.url).`);
  }
  return problems;
}

export { canonicalJson };
