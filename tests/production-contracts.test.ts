import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { productionContracts } from "@/lib/production/contracts";

describe("published schemas of brand-kit.v1 and production-mission.v1", () => {
  it("are the ones the code checks against (pnpm production:contracts)", () => {
    for (const [name, schema] of Object.entries(productionContracts())) {
      const committed = JSON.parse(readFileSync(`docs/production/${name}.schema.json`, "utf8")) as unknown;
      expect(committed, name).toEqual(schema);
    }
  });

  it("are strict and carry no secret field", () => {
    const { "brand-kit.v1": kit, "production-mission.v1": mission } = productionContracts() as Record<string, { additionalProperties?: boolean; properties: Record<string, unknown> }>;
    expect(kit!.additionalProperties).toBe(false);
    expect(mission!.additionalProperties).toBe(false);
    for (const key of [...Object.keys(kit!.properties), ...Object.keys(mission!.properties)]) expect(key).not.toMatch(/token|secret|password|key$|email|phone/i);
  });
});
