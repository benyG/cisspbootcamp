import { z } from "zod/v4";

import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { type BrandKit, engineReadiness } from "@/lib/brand-kit/schema";

/**
 * production-mission.v1 (EBOS, services_examboot-ops,
 * docs/missions/PROMPTS-PRODUCTION-INTER-MARQUES.md): a production asked of
 * this platform for another brand. The mission names its brand, the version
 * and fingerprint of that brand's kit, a brief and the publishable facts the
 * brand itself supplied. Nothing in it is a secret or a person: requested_by
 * is a role. Pure, tested.
 */
export const PRODUCTION_MISSION_CONTRACT = "production-mission.v1";

export const MISSION_STATUSES = ["draft", "requested", "awaiting_validation", "delivered", "rejected", "expired"] as const;
export type MissionStatus = (typeof MISSION_STATUSES)[number];
export const MISSION_STATUS_LABEL: Record<MissionStatus | "failed", string> = {
  draft: "Brouillon",
  requested: "Demandée (production en cours)",
  awaiting_validation: "Livrable à valider",
  delivered: "Livrée",
  rejected: "Refusée",
  expired: "Expirée",
  failed: "Échec de production",
};

/** What this platform provides (EBOS capability catalogue): the motion video, through the animations tool. */
export const PROVIDER = { product: "formations", tool: "animations" } as const;
export const SUPPORTED_CAPABILITIES = ["video_motion"] as const;

const slug = (max: number) => z.string().regex(new RegExp(`^[a-z0-9][a-z0-9_:-]{0,${max - 1}}$`), "identifiant en minuscules attendu");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date AAAA-MM-JJ attendue");
const text = (max: number) => z.string().trim().min(1).max(max);

export const missionFactSchema = z
  .object({
    label: text(80),
    value: z.number().finite(),
    unit: z.string().trim().max(24),
    as_of: day,
    source_product: slug(40),
    source_tool: slug(60),
  })
  .strict();
export type MissionFact = z.infer<typeof missionFactSchema>;

export const productionMissionSchema = z
  .object({
    mission_id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{5,79}$/, "mission_id de 6 à 80 caractères (lettres, chiffres, . _ : -)"),
    created_on: z.union([day, z.string().datetime({ offset: true })]),
    /** A role (« ebos:mission-agent »), never a person's name. */
    requested_by: slug(60),
    capability: z.enum(["video_motion", "visual", "carousel"]),
    target_brand: z.string().regex(/^[a-z0-9][a-z0-9_-]{1,39}$/),
    brand_kit_version: z.string().regex(/^\d+\.\d+\.\d+$/),
    brand_kit_sha256: z.string().regex(/^[a-f0-9]{64}$/, "sha256 hexadécimal en minuscules attendu"),
    brief: z
      .object({
        objective: text(400),
        audience: text(200),
        channel: slug(30),
        max_duration_s: z.number().int().min(6).max(60),
      })
      .strict(),
    facts: z.array(missionFactSchema).max(20),
    provider: z.object({ product: slug(40), tool: slug(60) }).strict(),
    status: z.enum(MISSION_STATUSES),
    asset_ref: z.string().max(255).nullable().optional(),
    cost: z.object({ amount: z.number().min(0).nullable(), currency: z.string().regex(/^[A-Z]{3}$/), unknown: z.boolean() }).strict().optional(),
  })
  .strict();
export type ProductionMission = z.infer<typeof productionMissionSchema>;

/**
 * Everything that must hold before a single paid call: the mission is for
 * this provider and capability, for the brand of the kit received, at the
 * kit's version and fingerprint; the facts come from that brand and are not
 * dated in the future; the kit gives the engine every file it needs.
 * Returns the problems, empty when the mission can be produced.
 */
export function missionProblems(mission: ProductionMission, kit: BrandKit, kitSha256: string, now: Date, maxSeconds: number): string[] {
  const problems: string[] = [];
  if (!(SUPPORTED_CAPABILITIES as readonly string[]).includes(mission.capability)) problems.push(`Capacité « ${mission.capability} » non fournie ici : video_motion seulement.`);
  if (mission.provider.product !== PROVIDER.product || mission.provider.tool !== PROVIDER.tool) problems.push(`Fournisseur attendu : ${PROVIDER.product} / ${PROVIDER.tool}.`);
  if (mission.status !== "requested") problems.push(`Une mission arrive au statut « requested » (reçu : « ${mission.status} »).`);
  if (mission.target_brand !== kit.brand_id) problems.push(`La mission vise « ${mission.target_brand} » mais la charte reçue est celle de « ${kit.brand_id} ».`);
  if (mission.brand_kit_version !== kit.version) problems.push(`Version de charte annoncée ${mission.brand_kit_version}, reçue ${kit.version}.`);
  if (mission.brand_kit_sha256 !== kitSha256) problems.push("L'empreinte sha256 de la charte reçue ne correspond pas à celle de la mission.");
  if (isBuiltinBrand(mission.target_brand)) problems.push(`« ${mission.target_brand} » est une marque de cette plateforme : utilisez create (cohorte, post) et non une mission.`);
  if (mission.brief.max_duration_s > maxSeconds) problems.push(`Durée demandée ${mission.brief.max_duration_s} s : ${maxSeconds} s au plus.`);
  const today = now.toISOString().slice(0, 10);
  mission.facts.forEach((f, i) => {
    if (f.source_product !== mission.target_brand) problems.push(`Fait ${i + 1} (« ${f.label} ») fourni par « ${f.source_product} » : seuls les faits de « ${mission.target_brand} » sont acceptés.`);
    if (f.as_of > today) problems.push(`Fait ${i + 1} (« ${f.label} ») daté dans le futur (${f.as_of}).`);
  });
  problems.push(...engineReadiness(kit));
  return problems;
}

/** The digits of a number as written on screen: « 1 200+ », « 1,200 », « 1.200 » → « 1200 ». */
const digitsOf = (s: string) => s.replace(/[\s  .,']/g, "");

/** Every number the facts allow on screen, in its plain digits (510 → « 510 »; 4.5 → « 45 »). */
export function allowedNumbers(facts: MissionFact[]): Set<string> {
  return new Set(facts.map((f) => digitsOf(String(f.value))));
}

/**
 * The numbers shown on screen that no fact supplies (the brand's own
 * figures only): each run of digits in the scenes' words, the address
 * excepted. Empty when every figure is a fact.
 */
export function numbersOutsideFacts(texts: string[], facts: MissionFact[]): string[] {
  const allowed = allowedNumbers(facts);
  const found = new Set<string>();
  for (const t of texts) {
    for (const m of t.matchAll(/\d[\d\s  .,']*\d|\d/g)) {
      const d = digitsOf(m[0]);
      if (!allowed.has(d)) found.add(m[0].trim());
    }
  }
  return [...found];
}

/** A cost is known only when every part of it is: an unknown part makes the whole unknown, never 0. */
export type CostPart = { what: string; usd: number | null };
export function missionCost(parts: CostPart[]): { amount: number | null; currency: "USD"; unknown: boolean; parts: CostPart[] } {
  const unknown = parts.some((p) => p.usd === null);
  const amount = unknown ? null : Math.round(parts.reduce((s, p) => s + (p.usd ?? 0), 0) * 10_000) / 10_000;
  return { amount, currency: "USD", unknown, parts };
}
