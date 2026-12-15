import { z } from "zod/v4";

import { GROUNDS, PRODUCT_SCENE_TYPES } from "@/lib/marketing/motion/product-scenes";

/**
 * brand-kit.v1 (EBOS, services_examboot-ops, docs/missions/PROMPTS-PRODUCTION-INTER-MARQUES.md):
 * a brand's charter as data, so the production engines of one platform can
 * produce for another brand without carrying its charter in their code.
 * No secret and no personal data in a charter: URLs are public, https and
 * without query strings (no signed or tokenised link). Pure, tested.
 */
export const BRAND_KIT_CONTRACT = "brand-kit.v1";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "couleur hexadécimale #RRGGBB attendue");
const publicUrl = z
  .string()
  .url()
  .max(400)
  .refine((u) => u.startsWith("https://"), "URL https attendue")
  .refine((u) => !u.includes("?") && !u.includes("#") && !/@/.test(new URL(u).username + new URL(u).password), "URL publique sans paramètre ni identifiant attendue");
const shortText = (max: number) => z.string().trim().min(1).max(max);
/** No e-mail address or phone number in a charter. */
const noPersonalData = (s: string) => !/[\w.+-]+@[\w-]+\.[\w.-]+/.test(s) && !/\+?\d[\d .-]{8,}\d/.test(s);

export const paletteSchema = z
  .object({ background: hex, surface: hex, text: hex, muted: hex, accent: hex, accent_alt: hex })
  .strict();

export const fontSchema = z.object({ family: shortText(60), url: publicUrl.optional() }).strict();

export const brandKitSchema = z
  .object({
    brand_id: z.string().regex(/^[a-z0-9][a-z0-9_-]{1,39}$/, "identifiant de marque en minuscules (a-z, 0-9, - ou _)"),
    version: z.string().regex(/^\d+\.\d+\.\d+$/, "version semver attendue (1.0.0)"),
    updated_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date AAAA-MM-JJ attendue"),
    /** The dark (main) palette; `light` when the brand has a light variant. */
    palette: paletteSchema
      .extend({
        light: paletteSchema.optional(),
        /**
         * Extension (proposed brand-kit.v1.1): the product's own colours, for its
         * product stage and its functional roles (AI, service, artifact, danger…).
         */
        functional: z
          .object({ stage: hex, stage_deep: hex, neon: hex, ai: hex, service: hex, artifact: hex, danger: hex, info: hex, badge: hex, story: hex })
          .partial()
          .strict()
          .optional(),
      })
      .strict(),
    typography: z.object({ display: fontSchema, body: fontSchema, mono: fontSchema.optional() }).strict(),
    /** `on` (extension): the ground the logo is made for — its light text on a dark ground, or the reverse. */
    logos: z.array(z.object({ usage: z.enum(["primary", "mono", "small"]), format: z.enum(["svg", "png"]), url: publicUrl, on: z.enum(["dark", "light"]).optional() }).strict()).max(12),
    /** Extension: the brand's mascot, a transparent PNG drawn as it is (never redrawn, never flipped), and where it may appear. */
    mascot: z.object({ url: publicUrl, format: z.literal("png"), usage: shortText(300) }).strict().optional(),
    /** Extension: false = the footer carries the logo and the site only, without the signature text. */
    footer: z.object({ signature: z.boolean() }).strict().optional(),
    /** Extension: the scenes the brand allows beyond the common ones, and the grounds its videos alternate. */
    motion: z.object({ scenes: z.array(z.enum(PRODUCT_SCENE_TYPES)).max(PRODUCT_SCENE_TYPES.length).optional(), grounds: z.array(z.enum(GROUNDS)).min(1).max(GROUNDS.length).optional() }).strict().optional(),
    photo_style: shortText(600),
    video_style: shortText(600),
    voice: z
      .object({
        tone: shortText(400),
        /** tu (tutoiement), vous (vouvoiement), or none (a language without the distinction, e.g. English). */
        address: z.enum(["tu", "vous", "none"]),
        languages: z.array(z.enum(["fr", "en"])).min(1).max(2),
      })
      .strict(),
    forbidden: z.array(shortText(200)).max(40),
    signature: shortText(80),
    cta_url: publicUrl,
  })
  .strict()
  .superRefine((kit, ctx) => {
    const texts = [kit.photo_style, kit.video_style, kit.voice.tone, kit.signature, ...kit.forbidden];
    if (!texts.every(noPersonalData)) ctx.addIssue({ code: "custom", message: "Une charte ne contient ni adresse e-mail ni numéro de téléphone." });
  });

export type BrandKit = z.infer<typeof brandKitSchema>;
export type BrandPalette = z.infer<typeof paletteSchema>;

/** JSON with sorted keys and no spaces: the bytes the sha256 is computed on. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Faces the engine already ships (public/motion): a kit may name them without a URL. */
export const BUNDLED_FONTS = ["Inter", "Inter Tight"] as const;

/**
 * What the motion engine needs beyond the schema, for a brand it does not
 * ship: a file for every face it does not have, so a missing font is an
 * explicit refusal, never a silent system font.
 */
export function engineReadiness(kit: BrandKit): string[] {
  const problems: string[] = [];
  for (const [role, font] of [["display", kit.typography.display], ["body", kit.typography.body]] as const) {
    if (!font.url && !(BUNDLED_FONTS as readonly string[]).includes(font.family)) problems.push(`Police ${role} « ${font.family} » sans fichier (typography.${role}.url).`);
  }
  return problems;
}
