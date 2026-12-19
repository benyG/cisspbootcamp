import { z } from "zod/v4";

import catalogData from "@/contracts/ebos/capability-catalog.v1.json";
import { type BrandKit, brandIdSchema, engineReadiness, sensitiveProblems } from "@/lib/brand-kit/schema";

/**
 * production-mission.v1, the canonical EBOS contract (services_examboot-ops
 * contracts/production/production-mission.v1.schema.json, commit 2fe5d3cb,
 * copied in contracts/ebos/): a production asked of this platform for
 * another brand, and its follow-up. The schema mirrors the JSON Schema field
 * for field; the checks beyond it are those of ebos.production.check_mission
 * (catalogue, facts of the brand's own product, kit version and
 * fingerprint, currency), plus what this engine needs. Pure, tested against
 * the EBOS fixtures.
 */
export const PRODUCTION_MISSION_CONTRACT = "production-mission.v1";

/** EBOS lifecycle (ebos.production.TRANSITIONS): delivered, rejected and expired are terminal. */
export const TRANSITIONS = {
  draft: ["requested", "expired"],
  requested: ["awaiting_validation", "rejected", "expired"],
  awaiting_validation: ["delivered", "rejected", "expired"],
  delivered: [],
  rejected: [],
  expired: [],
} as const satisfies Record<string, readonly string[]>;
export type MissionStatus = keyof typeof TRANSITIONS;
export const MISSION_STATUSES = Object.keys(TRANSITIONS) as [MissionStatus, ...MissionStatus[]];

/** Whether a mission may go from one state to another (ebos.production.transition_errors). Pure. */
export function canTransition(from: MissionStatus, to: MissionStatus): boolean {
  return (TRANSITIONS[from] as readonly string[]).includes(to);
}

export const MISSION_STATUS_LABEL: Record<MissionStatus, string> = {
  draft: "Brouillon",
  requested: "Demandée (production en cours)",
  awaiting_validation: "Livrable à valider",
  delivered: "Livrée",
  rejected: "Refusée",
  expired: "Expirée",
};

/** The EBOS capability catalogue (contracts/ebos/capability-catalog.v1.json): brands, their owner product, the providers. */
export type Catalog = {
  brands: Array<{ brand_id: string; owner_product: string; label: string }>;
  capabilities: Array<{ capability: string; provider: { product: string; tool: string }; serves: string[]; state: string }>;
};
export const CATALOG = catalogData as Catalog;
export const ownerProduct = (brandId: string) => CATALOG.brands.find((b) => b.brand_id === brandId)?.owner_product ?? null;

/** What this platform provides: the motion video, through the animations tool. */
export const PROVIDER = { product: "formations", tool: "animations" } as const;
export const SUPPORTED_CAPABILITIES = ["video_motion"] as const;

/** Whether a brand is Formations' own. Any other publishes through EBOS only: the studio never posts for it (direction 19/12). Pure. */
export const isOwnBrand = (brandId: string) => ownerProduct(brandId) === PROVIDER.product;

/** The deliverable's opaque reference here (asset_ref): never a URL, a storage path nor a token. */
export const assetRefFor = (animationId: number) => `formations:animation/${animationId}`;

/** Currencies EBOS has reviewed (ebos.model.ISO_4217), the ones a cost may be in. */
const ISO_4217 = new Set(["USD", "EUR", "GBP", "CAD", "CHF", "XAF", "XOF", "MAD", "TND", "DZD", "NGN", "GHS", "KES", "ZAR", "AUD", "NZD", "JPY", "CNY", "INR", "BRL"]);

const id = (max: number) => z.string().regex(new RegExp(`^[a-z][a-z0-9_]{1,${max - 1}}$`));
const day = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "date AAAA-MM-JJ attendue").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "date invalide");

export const missionFactSchema = z
  .object({
    label: z.string().min(1).max(200),
    value: z.union([z.number(), z.string().min(1).max(200)]),
    unit: z.string().min(1).max(40).nullable(),
    as_of: day,
    source_product: id(32),
    source_tool: id(64),
  })
  .strict();
export type MissionFact = z.infer<typeof missionFactSchema>;

/** An opaque reference to the deliverable here, never a signed URL nor a token. */
export const assetRefSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,199}$/);

export const productionMissionSchema = z
  .object({
    contract: z.literal(PRODUCTION_MISSION_CONTRACT),
    mission_id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/, "mission_id : minuscules, chiffres et tirets, 3 à 64 caractères"),
    created_on: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/, "date-heure UTC suffixée Z attendue").refine((d) => !Number.isNaN(Date.parse(d)), "date-heure invalide"),
    /** A role, never a person's name. */
    requested_by: z.object({ role: id(32) }).strict(),
    capability: z.enum(["video_motion", "visual", "carousel"]),
    target_brand: brandIdSchema,
    brand_kit_version: z.string().regex(/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$/),
    brand_kit_sha256: z.string().regex(/^[0-9a-f]{64}$/, "sha256 hexadécimal en minuscules attendu"),
    brief: z
      .object({
        objective: z.string().min(1).max(500),
        audience: z.string().min(1).max(300),
        channel: id(32),
        /** null for a deliverable without length (visual, carousel). */
        max_duration_s: z.number().int().min(1).max(600).nullable(),
        language: z.string().regex(/^[a-z]{2}$/).optional(),
      })
      .strict(),
    facts: z.array(missionFactSchema).max(30),
    provider: z.object({ product: id(32), tool: id(64) }).strict(),
    status: z.enum(MISSION_STATUSES),
    asset_ref: assetRefSchema.nullable(),
    cost: z
      .object({ amount: z.number().min(0).nullable(), currency: z.string().regex(/^[A-Z]{3}$/).nullable(), unknown: z.boolean() })
      .strict()
      .refine((c) => (c.unknown ? c.amount === null : c.amount !== null && c.currency !== null), "coût : unknown ⇒ amount null ; sinon montant et devise"),
  })
  .strict()
  .refine((m) => (m.status === "draft" || m.status === "requested" ? m.asset_ref === null : true), { message: "asset_ref est null en draft et requested", path: ["asset_ref"] })
  .refine((m) => (m.status === "awaiting_validation" || m.status === "delivered" ? typeof m.asset_ref === "string" : true), { message: "asset_ref obligatoire en awaiting_validation et delivered", path: ["asset_ref"] });
export type ProductionMission = z.infer<typeof productionMissionSchema>;

/**
 * Everything that must hold before a single paid call (ebos.production.check_mission,
 * then this engine's needs): the mission is the catalogue's, for this
 * provider and this capability, for a brand it serves, at the received kit's
 * version and fingerprint; the facts come from the brand's own product and
 * are not dated after the mission; a new mission arrives as draft or
 * requested, without deliverable. Empty when it can be produced.
 */
export function missionProblems(mission: ProductionMission, kit: BrandKit, kitSha256: string, now: Date, catalog: Catalog = CATALOG): string[] {
  const problems = sensitiveProblems(mission, "mission");
  const brand = mission.target_brand;
  const owner = catalog.brands.find((b) => b.brand_id === brand)?.owner_product ?? null;
  if (!owner) problems.push(`Marque cible « ${brand} » absente du catalogue EBOS.`);
  const entries = catalog.capabilities.filter((e) => e.provider.product === mission.provider.product && e.provider.tool === mission.provider.tool && e.capability === mission.capability);
  if (!entries.length) problems.push(`${mission.provider.product}/${mission.provider.tool} n'est pas déclaré pour ${mission.capability} dans le catalogue EBOS.`);
  else if (!entries.some((e) => e.serves.includes(brand))) problems.push(`${mission.provider.product}/${mission.provider.tool} ne sert pas la marque ${brand} (catalogue EBOS).`);
  else if (!entries.some((e) => e.state === "pilot" || e.state === "available")) problems.push(`${mission.provider.product}/${mission.provider.tool} est suspendu ou retiré (catalogue EBOS).`);
  if (mission.provider.product !== PROVIDER.product || mission.provider.tool !== PROVIDER.tool) problems.push(`Fournisseur attendu : ${PROVIDER.product} / ${PROVIDER.tool}.`);
  if (!(SUPPORTED_CAPABILITIES as readonly string[]).includes(mission.capability)) problems.push(`Capacité « ${mission.capability} » non fournie ici : video_motion seulement.`);
  if (mission.status !== "draft" && mission.status !== "requested") problems.push(`Une mission arrive en draft ou requested (reçu : « ${mission.status} »).`);
  if (mission.cost.currency !== null && !ISO_4217.has(mission.cost.currency)) problems.push(`Devise ${mission.cost.currency} non ISO 4217 ou non revue.`);
  if (brand !== kit.brand_id) problems.push(`La mission vise « ${brand} » mais la charte reçue est celle de « ${kit.brand_id} ».`);
  if (mission.brand_kit_version !== kit.version) problems.push(`Version de charte annoncée ${mission.brand_kit_version}, reçue ${kit.version}.`);
  if (mission.brand_kit_sha256 !== kitSha256) problems.push("L'empreinte sha256 de la charte reçue ne correspond pas à celle de la mission.");
  // CISSP Bootcamp and Bâtisseur IA (owned by formations) take EBOS missions like any brand, once the catalogue
  // says this provider serves them (direction 18/12: each brand keeps its own missions and results in EBOS).
  if (mission.brief.max_duration_s === null) problems.push("Une vidéo a une durée maximale (brief.max_duration_s).");
  const created = mission.created_on.slice(0, 10);
  if (Date.parse(mission.created_on) > now.getTime() + 5 * 60_000) problems.push("created_on est dans le futur.");
  mission.facts.forEach((f, i) => {
    if (owner && f.source_product !== owner) problems.push(`facts/${i} vient de « ${f.source_product} » : seul « ${owner} » fournit les faits de « ${brand} ».`);
    if (f.as_of > created) problems.push(`facts/${i} (« ${f.label} ») daté après la création de la mission.`);
  });
  problems.push(...engineReadiness(kit));
  return problems;
}

/** The digits of a value: « 1 200+ », « 1,200 », « 10+ » → « 1200 », « 1200 », « 10 ». */
const digitsOf = (s: string) => s.replace(/[^\d]/g, "");

/** Every number the facts allow on screen, in its plain digits (510 → « 510 »; 4.5 → « 45 »; « 10+ » → « 10 »). */
export function allowedNumbers(facts: MissionFact[]): Set<string> {
  return new Set(facts.flatMap((f) => [...String(f.value).matchAll(/\d[\d\s  .,']*\d|\d/g)].map((m) => digitsOf(m[0]))));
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
    for (const m of t.matchAll(/\d[\d\s  .,']*\d|\d/g)) {
      if (!allowed.has(digitsOf(m[0]))) found.add(m[0].trim());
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
