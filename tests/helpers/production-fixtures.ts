/** A synthetic, canonical production-mission.v1 for the synthetic CTFFactory kit (tests/fixtures/brand-kits). No real figure. */
export function syntheticMission(kitSha256: string) {
  return {
    contract: "production-mission.v1",
    mission_id: "ebos-mission-test-0001",
    created_on: "2026-12-15T09:00:00Z",
    requested_by: { role: "direction_marketing" },
    capability: "video_motion",
    target_brand: "ctffactory",
    brand_kit_version: "0.1.0",
    brand_kit_sha256: kitSha256,
    brief: { objective: "Show how teams practise with generated challenges.", audience: "Security team leads", channel: "linkedin", max_duration_s: 30, language: "en" },
    facts: [
      { label: "Customer accounts (at least)", value: 250, unit: null, as_of: "2026-12-14", source_product: "ctffactory", source_tool: "publishable_figures" },
      { label: "Challenges generated (at least)", value: 1200, unit: null, as_of: "2026-12-14", source_product: "ctffactory", source_tool: "publishable_figures" },
      { label: "Categories in the catalogue", value: "9", unit: null, as_of: "2026-12-14", source_product: "ctffactory", source_tool: "publishable_figures" },
    ],
    provider: { product: "formations", tool: "animations" },
    status: "requested",
    asset_ref: null,
    cost: { amount: null, currency: null, unknown: true },
  };
}
