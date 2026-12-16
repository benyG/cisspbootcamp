import { z } from "zod/v4";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { type BrandKit, BRAND_KIT_CONTRACT, brandIdSchema, brandKitProblems, brandKitSchema, engineReadiness, sensitiveProblems } from "@/lib/brand-kit/schema";
import { type MotionProfile, motionProfileSchema } from "@/lib/production/motion-profile";

/**
 * A brand's charter as the studio stores it (mission 2, piste 0): its
 * canonical brand-kit.v1, untouched (its fingerprint is the brand's), and
 * beside it the studio profile, this engine's own settings for the brand.
 * One file holds both, so a charter is downloaded, edited and imported as
 * one document. Pure, tested.
 */
export const CHARTER_CONTRACT = "studio-charter.v1";

/** The networks a brand's videos may go to. */
export const NETWORKS = ["youtube", "tiktok", "instagram"] as const;
export type Network = (typeof NETWORKS)[number];

/** What the studio may spend for a brand without asking Ben (Ben, 16/12): per short video, per long video, per month. */
export const DEFAULT_BUDGET = { short_usd: 2, long_usd: 5, month_usd: 25 } as const;
export type Budget = { short_usd: number; long_usd: number; month_usd: number };

const usd = z.number().min(0).max(500);
const line = (max: number) => z.string().trim().min(1).max(max);

/**
 * The studio profile: the motion profile (product colours, mascot, product
 * scenes, grounds) and the studio's settings, outside the EBOS contract.
 * Every field is optional: without it, the charter alone, then the code.
 */
export const studioProfileSchema = z
  .object({
    ...motionProfileSchema.shape,
    /** Directions for the generated pictures, in English (what image models follow best); beside the kit's photo_style and video_style. */
    image: z
      .object({
        /** Who appears, when people appear. */
        people: line(400).optional(),
        /** Places, light, lens, mood. */
        look: line(600).optional(),
        /** What never appears, beyond the kit's forbidden representations. */
        avoid: line(600).optional(),
      })
      .strict()
      .optional(),
    /** The brand's voice-over (MiniMax): its voice id and speed. */
    voice: z
      .object({
        voice_id: z.string().regex(/^[A-Za-z0-9_-]{2,80}$/, "identifiant de voix MiniMax attendu").optional(),
        speed: z.number().min(0.5).max(2).optional(),
      })
      .strict()
      .optional(),
    /** What the studio spends without asking. */
    budget: z.object({ short_usd: usd, long_usd: usd, month_usd: usd }).partial().strict().optional(),
    /** Where its videos may be published. */
    networks: z.array(z.enum(NETWORKS)).max(NETWORKS.length).optional(),
    /** What its weekly topic collection looks for: its themes (news searches) and the countries of its audience (Google Trends). */
    topics: z
      .object({
        keywords: z.array(line(80)).max(12).optional(),
        geos: z.array(z.string().regex(/^[A-Z]{2}$/, "code pays ISO à deux lettres")).max(6).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type StudioProfile = z.infer<typeof studioProfileSchema>;

/** The file a charter is downloaded and imported as. */
export const charterFileSchema = z
  .object({
    contract: z.literal(CHARTER_CONTRACT),
    brand_kit: z.record(z.string(), z.unknown()),
    studio_profile: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();

export type ParsedCharter = {
  /** The kit exactly as received: its fingerprint is computed on it. */
  rawKit: Record<string, unknown>;
  kit: BrandKit;
  profile: StudioProfile | null;
  sha256: string;
  /** What the engine will lack (a font without its file…): the charter is kept, the warning shown. */
  warnings: string[];
};

const issues = (label: string, error: { issues: Array<{ path: PropertyKey[]; message: string }> }) => error.issues.slice(0, 8).map((i) => `${label}.${i.path.map(String).join(".")} : ${i.message}`);

/**
 * Reads a charter: the studio file (studio-charter.v1), or a bare
 * brand-kit.v1 (a brand's own publication). Refused with its reasons when
 * the kit or the profile does not hold, carries a secret or a real address,
 * is dated in the future, or when the profile is another brand's.
 */
export function parseCharter(raw: unknown, now = new Date()): { ok: true; charter: ParsedCharter } | { ok: false; problems: string[] } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, problems: ["Fichier illisible : un objet JSON est attendu."] };
  const contract = (raw as { contract?: unknown }).contract;
  let rawKit: Record<string, unknown>;
  let rawProfile: unknown = null;
  if (contract === CHARTER_CONTRACT) {
    const file = charterFileSchema.safeParse(raw);
    if (!file.success) return { ok: false, problems: issues("charte", file.error) };
    rawKit = file.data.brand_kit;
    rawProfile = file.data.studio_profile ?? null;
  } else if (contract === BRAND_KIT_CONTRACT) {
    rawKit = raw as Record<string, unknown>;
  } else {
    return { ok: false, problems: [`Contrat inconnu : ${CHARTER_CONTRACT} ou ${BRAND_KIT_CONTRACT} attendu.`] };
  }
  const kit = brandKitSchema.safeParse(rawKit);
  if (!kit.success) return { ok: false, problems: issues("brand_kit", kit.error) };
  const profile = rawProfile === null ? null : studioProfileSchema.safeParse(rawProfile);
  if (profile && !profile.success) return { ok: false, problems: issues("studio_profile", profile.error) };
  const problems = [...brandKitProblems(kit.data, now), ...(profile ? sensitiveProblems(profile.data, "studio_profile") : [])];
  if (profile && profile.data.brand_id !== kit.data.brand_id) problems.push(`Le profil studio est celui de « ${profile.data.brand_id} », la charte celle de « ${kit.data.brand_id} ».`);
  if (problems.length) return { ok: false, problems };
  return { ok: true, charter: { rawKit, kit: kit.data, profile: profile?.data ?? null, sha256: brandKitSha256(rawKit), warnings: engineReadiness(kit.data) } };
}

/** The file a charter is downloaded as: the kit as stored, and its profile. Pure. */
export function charterFile(rawKit: unknown, profile: unknown): { contract: typeof CHARTER_CONTRACT; brand_kit: unknown; studio_profile: unknown } {
  return { contract: CHARTER_CONTRACT, brand_kit: rawKit, studio_profile: profile ?? null };
}

/** The motion profile inside a studio profile (what the renderer reads). Pure. */
export function motionProfileOf(profile: StudioProfile | null | undefined): MotionProfile | null {
  if (!profile) return null;
  const keys = Object.keys(motionProfileSchema.shape) as Array<keyof MotionProfile>;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (profile[k] !== undefined) out[k] = profile[k];
  const parsed = motionProfileSchema.safeParse(out);
  return parsed.success ? parsed.data : null;
}

/** What the studio may spend for the brand without asking: its profile's figures, else Ben's defaults. Pure. */
export function budgetOf(profile: StudioProfile | null | undefined): Budget {
  return { ...DEFAULT_BUDGET, ...(profile?.budget ?? {}) };
}

/** The networks the brand's videos may go to: its profile's, else all three. Pure. */
export function networksOf(profile: StudioProfile | null | undefined): Network[] {
  return profile?.networks?.length ? [...profile.networks] : [...NETWORKS];
}

/**
 * A publishable fact of the brand for a production outside a mission: the
 * same shape the writer reads from a mission (label, value, unit, as_of),
 * without its EBOS source fields.
 */
export const brandFactSchema = z
  .object({
    label: line(200),
    value: z.union([z.number(), line(200)]),
    unit: line(40).nullable(),
    as_of: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "date AAAA-MM-JJ attendue"),
  })
  .strict();
export type BrandFact = z.infer<typeof brandFactSchema>;
export const brandFactsSchema = z.array(brandFactSchema).max(40);

/**
 * Facts written one per line, « Libellé | valeur | unité | AAAA-MM-JJ »
 * (unit may be empty), as the admin form gives them. Pure.
 */
export function parseFactLines(text: string): { ok: true; facts: BrandFact[] } | { ok: false; problems: string[] } {
  const facts: BrandFact[] = [];
  const problems: string[] = [];
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const l = raw.trim();
    if (!l) continue;
    const [label, value, unit, asOf] = l.split("|").map((p) => p.trim());
    const n = value !== undefined && /^-?\d+([.,]\d+)?$/.test(value) ? Number(value.replace(",", ".")) : value;
    const fact = brandFactSchema.safeParse({ label, value: n, unit: unit ? unit : null, as_of: asOf });
    if (fact.success) facts.push(fact.data);
    else problems.push(`Ligne ${i + 1} : « Libellé | valeur | unité | AAAA-MM-JJ » attendu.`);
  }
  if (facts.length > 40) problems.push("40 faits au plus.");
  return problems.length ? { ok: false, problems } : { ok: true, facts };
}

/** The facts back as lines, for the form. Pure. */
export function factLines(facts: BrandFact[]): string {
  return facts.map((f) => [f.label, String(f.value), f.unit ?? "", f.as_of].join(" | ")).join("\n");
}

export { brandIdSchema };
