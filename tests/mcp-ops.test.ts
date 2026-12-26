import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), upsert: vi.fn(async () => ({})) },
  actionLog: { findMany: vi.fn(async () => [] as unknown[]), create: vi.fn(async () => ({})) },
  googleCredential: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  availabilityRule: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({ id: 8 })), delete: vi.fn(async () => ({})) },
  pricingTier: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
  programPrice: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  adminDeadline: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({ id: 4 })), delete: vi.fn(async () => ({})), update: vi.fn(async () => ({})) },
  privacyRequest: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({ id: 6 })), update: vi.fn(async () => ({})) },
  lead: { findUnique: vi.fn(async () => null as unknown), findMany: vi.fn(async () => [] as unknown[]), delete: vi.fn(async () => ({})) },
  registration: { count: vi.fn(async () => 0) },
  serviceOrder: { count: vi.fn(async () => 0) },
  receipt: { count: vi.fn(async () => 0) },
  enterpriseRequest: { deleteMany: vi.fn(async () => ({})) },
  mcpRequest: {
    create: vi.fn(async () => ({ id: 21, expiresAt: new Date("2026-11-16T10:00:00Z") })),
    updateMany: vi.fn(async () => ({ count: 1 })),
    findUnique: vi.fn(async () => null as unknown),
    update: vi.fn(async () => ({})),
  },
  $transaction: vi.fn(async (ops: unknown): Promise<unknown> => (typeof ops === "function" ? (ops as (tx: unknown) => unknown)(db) : ops)),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const rhythm = vi.hoisted(() => ({ generateRhythmDrafts: vi.fn(async () => ({ ok: true, count: 3, topic: "Les 8 domaines" }) as unknown) }));
vi.mock("@/lib/marketing/rhythm", () => rhythm);
// The domain kinds are merged into the registry later (lib/mcp/request-kinds/index.ts).
vi.mock("@/lib/mcp/request-kinds", async () => ({ DOMAIN_KINDS: (await import("@/lib/mcp/request-kinds/ops")).OPS_KINDS }));

import { OPS_TOOLS } from "@/lib/mcp/tools-ops";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { OPS_KINDS } from "@/lib/mcp/request-kinds/ops";
import { decideRequest } from "@/lib/mcp/requests";

const now = new Date("2026-11-09T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, OPS_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const guardrails = (value: object) => db.siteSetting.findUnique.mockResolvedValue({ key: "guardrails", value: { stopped: false, stoppedAt: null, off: [], aiBudgetUsd: 30, pressurePerWeek: 2, ...value } });
const saved = () => (db.siteSetting.upsert.mock.calls.at(-1) as unknown as [{ update: { value: Record<string, unknown> } }])[0].update.value;
const request = () => (db.mcpRequest.create.mock.calls.at(-1) as unknown as [{ data: { kind: string; summary: string; payload: Record<string, unknown> } }])[0].data;

describe("MCP ops tools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.siteSetting.findUnique.mockResolvedValue(null);
  });

  it("lists object schemas, unique names and the right levels", () => {
    const levels = Object.fromEntries(OPS_TOOLS.map((t) => [t.name, t.level]));
    expect(levels).toEqual({
      settings_overview: "read", journal: "read",
      guardrails_safer: "write", availability: "write", admin_records: "write", catch_up_drafts: "write",
      request_guardrails_change: "request", request_availability: "request", request_admin_records: "request", request_price_settings: "request", request_publishing_mode: "request",
    });
    for (const t of OPS_TOOLS) if (t.level === "request") expect(t.name.startsWith("request_")).toBe(true);
    for (const t of toolListing(OPS_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
    }
  });

  it("settings_overview reads guardrails and the month's AI spend", async () => {
    guardrails({ off: ["replays"] });
    db.actionLog.findMany.mockResolvedValueOnce([{ payload: { feature: "studio", usd: 1.5 } }, { payload: { feature: "studio", usd: 0.25 } }]);
    const r = await call("settings_overview", { section: "garde_fous" });
    expect(r.error).toBe(false);
    const out = JSON.parse(r.text) as { gardeFous: { budgetIA: { depenseUsd: number; budgetUsd: number; appels: number }; automatisations: Array<{ cle: string; etat: string }> } };
    expect(out.gardeFous.budgetIA).toMatchObject({ depenseUsd: 1.75, budgetUsd: 30, appels: 2 });
    expect(out.gardeFous.automatisations.find((a) => a.cle === "replays")?.etat).toBe("éteinte");
    expect((await call("settings_overview", { section: "nope" })).error).toBe(true);
  });

  it("journal hides the noisy types by default and filters by lead", async () => {
    db.actionLog.findMany.mockResolvedValueOnce([{ id: 50, type: "payment_confirmed", channel: null, payload: null, createdAt: now, lead: { id: 3, firstName: "Awa", lastName: "K." } }]);
    const r = await call("journal", { leadId: 3 });
    expect(r.error).toBe(false);
    expect(r.text).toContain("Paiement confirmé");
    expect(db.actionLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { type: { notIn: ["ai_usage", "mcp_call", "ebos_missions_call"] }, leadId: 3 } }));
    expect((await call("journal", { category: "everything" })).error).toBe(true);
  });

  it("guardrails_safer stops everything at once and refuses to loosen", async () => {
    expect((await call("guardrails_safer", { action: "stop_all" })).error).toBe(false);
    expect(saved()).toMatchObject({ stopped: true, stoppedAt: now.toISOString() });

    guardrails({});
    const raise = await call("guardrails_safer", { action: "lower_limits", aiBudgetUsd: 50 });
    expect(raise.error).toBe(true);
    expect(raise.text).toContain("request_guardrails_change");
    expect((await call("guardrails_safer", { action: "lower_limits", aiBudgetUsd: 10 })).error).toBe(false);
    expect(saved()).toMatchObject({ aiBudgetUsd: 10, pressurePerWeek: 2 });

    guardrails({ off: ["replays"] });
    expect((await call("guardrails_safer", { action: "automation_off", key: "replays" })).error).toBe(true);
  });

  it("availability only closes; opening slots or changing the calendar is a request", async () => {
    expect((await call("availability", { action: "add_rule", ruleId: 1 })).error).toBe(true);
    expect((await call("availability", { action: "remove_rule", ruleId: 99 })).text).toBe("Aucune plage n°99.");
    expect(db.availabilityRule.delete).not.toHaveBeenCalled();
    const r = await call("request_availability", { action: "add_rule", weekday: 2, start: "18:00", end: "20:00" });
    expect(r.error).toBe(false);
    expect(r.text).toContain("mardi");
    expect(db.availabilityRule.create).not.toHaveBeenCalled();
    expect((await call("request_availability", { action: "add_rule", weekday: 2, start: "20:00", end: "18:00" })).text).toContain("L'heure de fin doit suivre");
    expect((await call("request_availability", { action: "update_calendar", timeZone: "Africa/Douala" })).text).toContain("non connecté");
  });

  it("admin_records adds a deadline, and will not close a deletion request while the data is still there", async () => {
    expect((await call("admin_records", { action: "add_deadline", title: "Déclaration fiscale", dueAt: "2027-04-30", recurrence: "yearly" })).error).toBe(false);
    expect(db.adminDeadline.create).toHaveBeenCalledWith({ data: { title: "Déclaration fiscale", dueAt: new Date("2027-04-30T09:00:00Z"), recurrence: "yearly", note: null } });

    db.privacyRequest.findUnique.mockResolvedValueOnce({ kind: "deletion", lead: { id: 3, anonymizedAt: null, unsubscribedAt: null } });
    const r = await call("admin_records", { action: "complete_privacy_request", id: 6 });
    expect(r.error).toBe(true);
    expect(r.text).toContain("request_deletion");
    expect(db.privacyRequest.update).not.toHaveBeenCalled();
  });

  it("catch_up_drafts writes drafts only and reports the generator's refusal", async () => {
    const r = await call("catch_up_drafts", { cohortId: 5 });
    expect(r.error).toBe(false);
    expect(rhythm.generateRhythmDrafts).toHaveBeenCalledWith(5, now);
    rhythm.generateRhythmDrafts.mockResolvedValueOnce({ ok: false, error: "Cohorte introuvable." });
    expect((await call("catch_up_drafts", { cohortId: 9 })).text).toBe("Cohorte introuvable.");
  });

  it("request_publishing_mode prepares the one switch: who publishes for the whole site, applied by Ben's click only if nothing changed since", async () => {
    expect((await call("request_publishing_mode", { publisher: "ebos" })).text).toContain("Déjà réglé");
    expect((await call("request_publishing_mode", { publisher: "site", ref: "linkedin:platform", mode: "disabled" })).error).toBe(true);
    expect((await call("request_publishing_mode", {})).error).toBe(true);
    expect((await call("request_publishing_mode", { publisher: "site" })).error).toBe(false);
    expect(request()).toMatchObject({ kind: "ops_publishing_mode", payload: { publisher: "site", before: "ebos" } });
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
    const kind = OPS_KINDS.ops_publishing_mode!;
    const run = kind.execute as unknown as (p: unknown, now: Date) => Promise<{ ok: boolean }>;
    expect(await run({ publisher: "site", before: "site" }, now)).toMatchObject({ ok: false });
    expect(await run(kind.payload.parse(request().payload), now)).toMatchObject({ ok: true });
    expect(saved()).toEqual({ publisher: "site", hour: 12 });
    // A request prepared before the single switch no longer reads.
    expect(kind.payload.safeParse({ ref: "linkedin:platform", mode: "delegated", before: "local" }).success).toBe(false);
  });

  it("request_guardrails_change only prepares a raise, and Ben's click applies it", async () => {
    guardrails({});
    expect((await call("request_guardrails_change", { change: "set_limits", aiBudgetUsd: 20 })).text).toContain("guardrails_safer");
    expect(db.mcpRequest.create).not.toHaveBeenCalled();

    const r = await call("request_guardrails_change", { change: "set_limits", aiBudgetUsd: 60 });
    expect(r.error).toBe(false);
    expect(request()).toMatchObject({ kind: "ops_guardrails", payload: { change: "set_limits", aiBudgetUsd: 60, pressurePerWeek: 2 } });
    expect(request().summary).toContain("30 → 60 USD");
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();

    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "ops_guardrails", payload: request().payload });
    expect((await decideRequest(21, true, now)).ok).toBe(true);
    expect(saved()).toMatchObject({ aiBudgetUsd: 60 });
  });

  it("request_admin_records prepares the retention purge with the names Ben reads, and keeps anyone active again", async () => {
    expect((await call("request_admin_records", { action: "purge_retention" })).error).toBe(true);
    db.lead.findMany.mockResolvedValueOnce([{ id: 3, firstName: "Awa", lastName: "K.", updatedAt: new Date("2023-01-01") }, { id: 4, firstName: "Paul", lastName: "N.", updatedAt: new Date("2023-02-01") }]);
    const r = await call("request_admin_records", { action: "purge_retention" });
    expect(r.error).toBe(false);
    expect(request()).toMatchObject({ kind: "ops_retention_purge", payload: { leadIds: [3, 4] } });
    expect(request().summary).toContain("Awa K.");
    expect(db.lead.delete).not.toHaveBeenCalled();

    // At validation, Paul came back: only Awa is still a candidate.
    db.lead.findMany.mockResolvedValueOnce([{ id: 3, firstName: "Awa", lastName: "K.", updatedAt: new Date("2023-01-01") }]);
    db.lead.findUnique.mockResolvedValueOnce({ id: 3, anonymizedAt: null });
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "ops_retention_purge", payload: { leadIds: [3, 4] } });
    const done = await decideRequest(21, true, now);
    expect(done).toEqual({ ok: true, message: expect.stringContaining("1 prospect(s) supprimé(s)") });
    expect(db.lead.delete).toHaveBeenCalledTimes(1);
    expect(db.lead.delete).toHaveBeenCalledWith({ where: { id: 3 } });
  });

  it("request_price_settings prepares a full tier change and refuses an unknown tier", async () => {
    expect((await call("request_price_settings", { target: "tier", code: "zz" })).text).toContain("Palier inconnu");
    db.pricingTier.findUnique.mockResolvedValue({ code: "africa", label: "Afrique", amountUsd: 45_000, countries: ["CM", "CI"], netticketTicketCode: null, installmentUsd: null, netticketInstallmentCode: null });
    const r = await call("request_price_settings", { target: "tier", code: "africa", countries: "cm, ci, sn" });
    expect(r.error).toBe(false);
    expect(request()).toMatchObject({ kind: "ops_tier_update", payload: { code: "africa", label: "Afrique", amountUsd: 450, countries: "CM CI SN", netticketTicketCode: "", installmentUsd: "" } });
    expect(request().summary).toContain("« CM CI » → « CM CI SN »");
    expect(db.pricingTier.update).not.toHaveBeenCalled();

    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "ops_tier_update", payload: request().payload });
    expect((await decideRequest(21, true, now)).ok).toBe(true);
    expect(db.pricingTier.update).toHaveBeenCalledWith({ where: { code: "africa" }, data: { label: "Afrique", netticketTicketCode: null, installmentUsd: null, netticketInstallmentCode: null, amountUsd: 45_000, countries: ["CM", "CI", "SN"] } });
  });

  it("a validated limit raise is refused when the limits changed meanwhile", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "ops_guardrails", payload: { change: "set_limits", aiBudgetUsd: 60, pressurePerWeek: 2, before: { aiBudgetUsd: 30, pressurePerWeek: 2 } } });
    guardrails({ pressurePerWeek: 1 });
    const r = await decideRequest(31, true, now);
    expect(r.ok).toBe(false);
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
  });
});
