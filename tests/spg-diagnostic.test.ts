import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ value: null as unknown, logs: [] as unknown[] }));
vi.mock("@/lib/db", () => ({
  prisma: {
    siteSetting: {
      findUnique: vi.fn(async () => (store.value ? { value: store.value } : null)),
      upsert: vi.fn(async ({ create }: { create: { value: unknown } }) => {
        store.value = create.value;
        return {};
      }),
    },
    actionLog: { create: vi.fn(async ({ data }: { data: unknown }) => store.logs.push(data)) },
  },
}));

import { simulatedSpg, type SpgAccount } from "@/lib/publishing/spg";
import { coverageOf, depositTestDrafts, diagnoseSpg } from "@/lib/publishing/spg-diagnostic";

const ACCOUNTS: SpgAccount[] = [
  { account_id: "acc-li-cissp", network: "linkedin", label: "LinkedIn CISSP", status: "active", mode: "delegated", brands: [{ brand_id: "cissp", formats: ["text", "image"] }] },
  { account_id: "acc-li-ia", network: "linkedin", label: "LinkedIn IA", status: "active", mode: "delegated", brands: [{ brand_id: "ia", formats: ["text"] }] },
];
const ENV = {
  SPG_URL: "https://spg-api.example.org",
  SPG_TOKEN: "test-token",
  SPG_POLICY_ID: "pol-formations-test",
  SPG_POLICY_VERSION: "1.0.0",
  SPG_CAMPAIGNS: JSON.stringify({ cissp: "cmp-cissp-test", ia: "cmp-ia-test" }),
  SPG_MEDIA_TOKEN_SHA256: "a".repeat(64),
  NEXT_PUBLIC_APP_URL: "https://app.example.org",
};
const NOW = new Date("2026-12-23T08:00:00Z");

describe("SPG : tester le raccordement", () => {
  beforeEach(() => {
    store.value = null;
    store.logs = [];
  });

  it("non configurée : le dit, n'appelle rien, ne montre jamais le jeton", async () => {
    const d = await diagnoseSpg({ now: NOW, env: {}, client: null, probeMedia: async () => 0 });
    expect(d.state).toBe("not_configured");
    expect(d.steps.find((s) => s.name.startsWith("Jeton"))?.ok).toBe(false);
    expect(JSON.stringify(d)).not.toContain("test-token");
  });

  it("raccordée : comptes par marque, isolation, route des médias fermée, date du premier contact", async () => {
    const d = await diagnoseSpg({ now: NOW, env: ENV, client: simulatedSpg(ACCOUNTS), probeMedia: async () => 401 });
    expect(d.state).toBe("connected");
    expect(d.steps.every((s) => s.ok)).toBe(true);
    expect(d.coverage.map((c) => [c.brand, c.accounts.map((a) => a.id)])).toEqual([["cissp", ["acc-li-cissp"]], ["ia", ["acc-li-ia"]]]);
    expect(d.firstContactAt).toBe(NOW.toISOString());
    expect(JSON.stringify(d)).not.toContain("test-token");
    const later = await diagnoseSpg({ now: new Date("2026-12-24T08:00:00Z"), env: ENV, client: simulatedSpg(ACCOUNTS), probeMedia: async () => 200 });
    expect(later.firstContactAt).toBe(NOW.toISOString());
    expect(later.steps.find((s) => s.name.startsWith("Route"))).toMatchObject({ ok: false });
  });

  it("lit la règle et la campagne de chaque marque dans EBOS, sans réglage dans Vercel", async () => {
    const context = { policy: { policy_id: "pol-ebos", version: "2.0.0" }, campaigns: [{ campaign_id: "cmp-cissp-ebos", issuing_brand: "cissp", label: "CISSP", starts_on: "2026-12-18", ends_on: null }] };
    const d = await diagnoseSpg({ now: NOW, env: { ...ENV, SPG_POLICY_ID: undefined, SPG_POLICY_VERSION: undefined, SPG_CAMPAIGNS: undefined }, client: simulatedSpg(ACCOUNTS, {}, { context }), probeMedia: async () => 401 });
    const step = (brand: string) => d.steps.find((s) => s.name.startsWith(`Règle et campagne de ${brand}`));
    expect(step("cissp")).toMatchObject({ ok: true, detail: expect.stringContaining("cmp-cissp-ebos") });
    expect(step("ia")).toMatchObject({ ok: false, detail: expect.stringContaining("Aucune campagne ia") });
  });

  it("signale une marque étrangère listée pour ce produit", () => {
    expect(coverageOf([...ACCOUNTS, { ...ACCOUNTS[0]!, account_id: "acc-x", brands: [{ brand_id: "examboot", formats: ["text"] }] }]).foreignBrands).toEqual(["examboot"]);
  });

  it("injoignable : la raison, sans le jeton", async () => {
    const client = { ...simulatedSpg(ACCOUNTS), accounts: async () => { throw new Error("SPG 401 (GET /v1/accounts) : unauthorized"); } };
    const d = await diagnoseSpg({ now: NOW, env: ENV, client, probeMedia: async () => 401 });
    expect(d.state).toBe("unreachable");
    expect(d.steps.find((s) => s.name.startsWith("Appel"))?.detail).toMatch(/401/);
  });

  it("un brouillon par marque, accepté une seule fois, et refusé sur le compte de l'autre marque", async () => {
    const spg = simulatedSpg(ACCOUNTS);
    await diagnoseSpg({ now: NOW, env: ENV, client: spg, probeMedia: async () => 401 });
    const drafts = await depositTestDrafts({ now: NOW, env: ENV, client: spg });
    expect(drafts).toEqual([
      expect.objectContaining({ brand: "cissp", ok: true, missionId: "pub-formations-raccordement-cissp-20261223", detail: expect.stringMatching(/idempotent.*isolation vérifiée/) }),
      expect.objectContaining({ brand: "ia", ok: true, missionId: "pub-formations-raccordement-ia-20261223" }),
    ]);
    expect([...spg.held.values()].every((m) => m.status === "draft" && m.validation.status === "pending")).toBe(true);
    expect([...spg.held.keys()]).toEqual(["pub-formations-raccordement-cissp-20261223", "pub-formations-raccordement-ia-20261223"]);
  });
});
