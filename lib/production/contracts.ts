import { z } from "zod/v4";

import { BRAND_KIT_CONTRACT, brandKitSchema } from "@/lib/brand-kit/schema";

import { PRODUCTION_MISSION_CONTRACT, productionMissionSchema } from "./mission";

/**
 * The JSON Schemas this platform validates brand kits and missions against
 * (docs/production/*.schema.json), generated from the zod schemas so the
 * published files and the checks never drift (tests/production-contracts.test.ts).
 */
export function productionContracts(): Record<string, Record<string, unknown>> {
  const schema = (name: string, s: z.ZodTypeAny, title: string) => ({
    $id: `https://www.cisspbootcamp.online/contracts/${name}.schema.json`,
    title,
    "x-contract": name,
    "x-consumer": "formations (cisspbootcamp), moteur motion",
    "x-reference": "services_examboot-ops docs/missions/PROMPTS-PRODUCTION-INTER-MARQUES.md",
    ...(z.toJSONSchema(s, { io: "input" }) as Record<string, unknown>),
  });
  return {
    [BRAND_KIT_CONTRACT]: schema(BRAND_KIT_CONTRACT, brandKitSchema, "Charte de marque"),
    [PRODUCTION_MISSION_CONTRACT]: schema(PRODUCTION_MISSION_CONTRACT, productionMissionSchema, "Mission de production"),
  };
}
