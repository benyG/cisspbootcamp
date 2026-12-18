import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { brandKitSha256 } from "@/lib/brand-kit/fingerprint";
import { brandKitSchema } from "@/lib/brand-kit/schema";
import { EXTERNAL_SCENE_TYPES, externalRules, factsForBrand } from "@/lib/marketing/motion/ai";
import type { Storyboard } from "@/lib/marketing/motion/storyboard";
import { CATALOG, type Catalog, type ProductionMission, missionCost, missionProblems, numbersOutsideFacts, productionMissionSchema } from "@/lib/production/mission";
import { fitDuration, formatForMissionChannel, sceneTexts } from "@/lib/production/server";

import { syntheticMission } from "./helpers/production-fixtures";

const kit = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")));
const sha = brandKitSha256(kit);
const now = new Date("2026-12-15T10:00:00Z");
const mission = (over: Partial<ProductionMission> = {}) => productionMissionSchema.parse({ ...syntheticMission(sha), ...over });

describe("production-mission.v1", () => {
  it("accepts a coherent mission", () => {
    expect(missionProblems(mission(), kit, sha, now)).toEqual([]);
  });

  it("accepts an ExamBoot mission since catalogue 1.1.0 (EBOS #48)", () => {
    const examboot = { ...kit, brand_id: "examboot" };
    const exSha = brandKitSha256(examboot);
    const m = mission({ target_brand: "examboot", brand_kit_sha256: exSha, facts: mission().facts.map((f) => ({ ...f, source_product: "examboot" })) });
    expect(missionProblems(m, examboot, exSha, now)).toEqual([]);
  });

  it("refuses a mission whose brand, kit version or fingerprint do not match the kit received", () => {
    expect(missionProblems(mission({ target_brand: "examboot" }), kit, sha, now).join(" ")).toContain("la charte reçue est celle de « ctffactory »");
    expect(missionProblems(mission({ brand_kit_version: "0.2.0" }), kit, sha, now).join(" ")).toContain("Version de charte");
    expect(missionProblems(mission({ brand_kit_sha256: "0".repeat(64) }), kit, sha, now).join(" ")).toContain("empreinte sha256");
  });

  it("refuses facts from another product or dated after the mission, another capability or provider, and this platform's brands", () => {
    const m = mission({ facts: [{ label: "Learners", value: 1200, unit: null, as_of: "2026-12-01", source_product: "formations", source_tool: "ebos_leads" }, { label: "Accounts", value: 250, unit: null, as_of: "2027-01-01", source_product: "ctffactory", source_tool: "publishable_figures" }] });
    const p = missionProblems(m, kit, sha, now).join(" ");
    expect(p).toContain("seul « ctffactory » fournit");
    expect(p).toContain("daté après la création");
    expect(missionProblems(mission({ capability: "visual" }), kit, sha, now).join(" ")).toContain("video_motion seulement");
    expect(missionProblems(mission({ provider: { product: "examboot", tool: "animations" } }), kit, sha, now).join(" ")).toContain("Fournisseur attendu");
    expect(missionProblems(mission({ status: "delivered", asset_ref: "formations:animation/1" }), kit, sha, now).join(" ")).toContain("requested");
    expect(missionProblems(mission({ brief: { ...mission().brief, max_duration_s: null } }), kit, sha, now).join(" ")).toContain("durée maximale");
    const cissp = { ...kit, brand_id: "cissp" };
    // CISSP Bootcamp and Bâtisseur IA take missions only once EBOS's catalogue says the provider serves them (18/12).
    expect(missionProblems(mission({ target_brand: "cissp" }), cissp, brandKitSha256(cissp), now).join(" ")).toContain("ne sert pas la marque cissp");
  });

  it("receives a mission for each of this platform's brands once the catalogue serves it, attributed to that brand only", () => {
    const served: Catalog = { ...CATALOG, capabilities: CATALOG.capabilities.map((c) => (c.capability === "video_motion" ? { ...c, serves: [...c.serves, "cissp", "ia"] } : c)) };
    for (const brand of ["cissp", "ia"]) {
      const own = { ...kit, brand_id: brand };
      const ownSha = brandKitSha256(own);
      const m = mission({ target_brand: brand, brand_kit_sha256: ownSha, facts: [] });
      expect(missionProblems(m, own, ownSha, now, served), brand).toEqual([]);
      // Another brand's charter is refused: a mission is attributed to one brand, with that brand's charter.
      const other = { ...kit, brand_id: brand === "cissp" ? "ia" : "cissp" };
      expect(missionProblems(m, other, brandKitSha256(other), now, served).join(" ")).toContain(`la charte reçue est celle de « ${other.brand_id} »`);
    }
    // Facts of the other brand's product are refused for these brands too (formations owns both).
    const own = { ...kit, brand_id: "ia" };
    const withFacts = mission({ target_brand: "ia", brand_kit_sha256: brandKitSha256(own), facts: [{ ...mission().facts[0]!, source_product: "examboot" }] });
    expect(missionProblems(withFacts, own, brandKitSha256(own), now, served).join(" ")).toContain("seul « formations » fournit");
  });

  it("refuses a person's name as requester and unknown fields", () => {
    expect(productionMissionSchema.safeParse({ ...syntheticMission(sha), requested_by: "Jean Dupont" }).success).toBe(false);
    expect(productionMissionSchema.safeParse({ ...syntheticMission(sha), requested_by: { role: "Jean Dupont" } }).success).toBe(false);
    expect(productionMissionSchema.safeParse({ ...syntheticMission(sha), contact: "x" }).success).toBe(false);
  });

  it("lets on screen only the numbers the brand's facts supply", () => {
    const facts = mission().facts;
    expect(numbersOutsideFacts(["250+ teams train with us", "More than 1 200 challenges", "9 categories"], facts)).toEqual([]);
    expect(numbersOutsideFacts(["98 % pass rate", "In 3 weeks"], facts)).toEqual(["98", "3"]);
    expect(numbersOutsideFacts(["No figures here"], [])).toEqual([]);
  });

  it("never states an unknown cost as 0", () => {
    expect(missionCost([{ what: "ai", usd: 0.0123 }, { what: "render", usd: null }])).toMatchObject({ amount: null, unknown: true });
    expect(missionCost([{ what: "ai", usd: 0.01234567 }])).toMatchObject({ amount: 0.0123, unknown: false });
  });
});

describe("writing for another brand", () => {
  const rules = externalRules(kit);

  it("speaks the brand's language and register and keeps none of this platform's programmes", () => {
    expect(rules).toContain("Textes à l'écran en anglais, registre : we, never I");
    expect(rules).not.toContain("vouvoiement");
    expect(externalRules(kit, null, "fr")).toContain("Textes à l'écran en français");
    expect(rules).toContain("CTFFactory — Services Examboot");
    expect(rules).toContain("Affirmations interdites par la marque : Unproven time savings");
    expect(rules).toContain("Représentations interdites par la marque : real people without consent");
    expect(rules).not.toMatch(/- (product|domains|riskmatrix|dashboard|inbox|draft) :/);
    expect(rules).not.toContain("Une scène product");
    expect(rules).toContain("Ne nomme jamais CISSP Bootcamp");
    expect(EXTERNAL_SCENE_TYPES).not.toContain("domains");
  });

  it("gives the facts as data lines", () => {
    expect(factsForBrand(mission().facts)).toContain("- Customer accounts (at least) : 250 (au 2026-12-14)");
    expect(factsForBrand([])).toContain("aucun chiffre");
  });

  it("picks the format of the channel and fits the brief's length", () => {
    expect(formatForMissionChannel("linkedin")).toBe("portrait");
    expect(formatForMissionChannel("tiktok")).toBe("vertical");
    const sb = { scenes: [{ type: "hook", seconds: 10, text: "a", keyword: "" }, { type: "cta", seconds: 10, text: "b", button: "c", url: "d" }] } as unknown as Storyboard;
    expect(fitDuration(sb, 10).scenes.map((s) => s.seconds)).toEqual([5, 5]);
    expect(sceneTexts(sb)).toEqual(["a", "b", "c"]);
  });
});
