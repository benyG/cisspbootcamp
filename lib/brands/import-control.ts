import expectedData from "@/contracts/ebos/brand-kits.expected.json";
import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { parseCharter } from "@/lib/brands/charter";
import { CATALOG, ownerProduct } from "@/lib/production/mission";

/**
 * Controlled import of an external brand's charter (EBOS, 17/12): a brand
 * owned by another product (ExamBoot, CTFFactory) is imported only in a
 * version its owner published to the EBOS brand-kit registry, recopied in
 * contracts/ebos/brand-kits.expected.json, with the same canonical
 * fingerprint. Whoever imports it, Ben or an agent. This platform's own
 * brands (cissp, ia) are not concerned. Nothing is stored on a refusal.
 */

export type ExpectedKit = { brand_id: string; version: string; sha256: string; ebos_commit: string };
export type ExpectedRegistry = { kits: ExpectedKit[]; ebos_commit?: string };

export const EXPECTED_KITS = expectedData as ExpectedRegistry;

/** Pure: why this kit may not be imported, or an empty list. */
export function importControlProblems(kit: { brand_id: string; version: string }, sha256: string, registry: ExpectedRegistry = EXPECTED_KITS): string[] {
  const brand = kit.brand_id;
  if (isBuiltinBrand(brand)) return [];
  const owner = ownerProduct(brand);
  if (!owner) return [`Marque « ${brand} » absente du catalogue EBOS : aucune charte n'est importée pour une marque que le catalogue ne déclare pas.`];
  if (owner === "formations") return [];
  const published = registry.kits.filter((k) => k.brand_id === brand);
  const tail = `Empreinte calculée : ${sha256}.`;
  if (!published.length) return [`Aucune charte « ${brand} » publiée au registre EBOS (contracts/ebos/brand-kits.expected.json) : l'import attend que ${owner} la publie. ${tail}`];
  const same = published.find((k) => k.version === kit.version);
  if (!same) return [`La version ${kit.version} de « ${brand} » n'est pas publiée au registre EBOS (publiées : ${published.map((k) => k.version).join(", ")}). ${tail}`];
  if (same.sha256 !== sha256) return [`La charte « ${brand} » ${kit.version} reçue n'est pas celle publiée au registre EBOS (empreinte attendue ${same.sha256}). ${tail}`];
  return [];
}

/** Brands the catalogue declares, owned by another product: the ones under control. */
export const externalBrands = () => CATALOG.brands.filter((b) => b.owner_product !== "formations").map((b) => b.brand_id);

/**
 * The expected list, derived from the EBOS registry itself (17/12: coordinated
 * with the central registry, never copied by hand): every
 * production/brand-kits/<brand_id>.json of one EBOS commit, valid
 * brand-kit.v1, for a brand the catalogue gives to another product, with its
 * canonical fingerprint. This platform's own brands are left to Ben's flow.
 * Pure; scripts/ebos-brand-kits.ts reads the files.
 */
export function expectedFromRegistry(files: { name: string; raw: unknown }[], commit: string, now = new Date()): { registry: ExpectedRegistry & { contract: string; source: string; note: string }; problems: string[] } {
  const problems: string[] = [];
  const kits: ExpectedKit[] = [];
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const parsed = parseCharter(f.raw, now);
    if (!parsed.ok) {
      problems.push(`${f.name} : charte invalide (${parsed.problems.join(" ; ")}).`);
      continue;
    }
    const { kit, sha256 } = parsed.charter;
    if (f.name !== `${kit.brand_id}.json`) problems.push(`${f.name} : le fichier porte la charte de « ${kit.brand_id} » (attendu ${kit.brand_id}.json).`);
    else if (isBuiltinBrand(kit.brand_id) || ownerProduct(kit.brand_id) === "formations") continue;
    else if (!ownerProduct(kit.brand_id)) problems.push(`${f.name} : marque « ${kit.brand_id} » absente du catalogue EBOS.`);
    else kits.push({ brand_id: kit.brand_id, version: kit.version, sha256, ebos_commit: commit });
  }
  return {
    registry: {
      contract: "cisspbootcamp.expected-brand-kits.v1",
      source: "benyG/services_examboot-ops production/brand-kits/",
      ebos_commit: commit,
      note: "Dérivé du registre EBOS au commit ebos_commit par scripts/ebos-brand-kits.ts (ne pas modifier à la main) : chartes des marques externes que le studio accepte d'importer, avec leur empreinte canonique. Vide tant que le registre EBOS ne publie aucune charte externe.",
      kits,
    },
    problems,
  };
}
