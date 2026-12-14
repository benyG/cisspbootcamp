import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  mcpRequest: { count: vi.fn(async () => 0), update: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const decide = vi.hoisted(() => ({ decideRequest: vi.fn(async () => ({ ok: true, message: "Fait." })) }));
vi.mock("@/lib/mcp/requests", async (orig) => ({ ...(await orig<typeof import("@/lib/mcp/requests")>()), decideRequest: decide.decideRequest }));
const validator = vi.hoisted(() => ({ reviewRequest: vi.fn(async () => ({ decision: "approve", reason: "Cohérent." })) }));
vi.mock("@/lib/mcp/validator", () => validator);
const guard = vi.hoisted(() => ({ stopped: false }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: guard.stopped, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 })) }));

import { DEFAULT_DAILY_CAP, KIND_POLICY, allowedLevels, chosenLevel, decider, resolveDelegation } from "@/lib/mcp/delegation";
import { applyDelegation } from "@/lib/mcp/delegation-server";
import { REQUEST_REGISTRY } from "@/lib/mcp/requests";

const now = new Date("2026-11-28T10:00:00Z");
const settings = (levels: Record<string, string>, dailyCap = DEFAULT_DAILY_CAP) => db.siteSetting.findUnique.mockResolvedValue({ key: "mcp-delegation", value: { levels, dailyCap } });
const req = (kind: string) => ({ id: 7, kind, summary: "Résumé", payload: { a: 1 }, clientName: "Claude", revisions: 0 });

describe("delegation rules", () => {
  it("every request kind has a ceiling, and money and guardrails stay with Ben", () => {
    for (const kind of Object.keys(REQUEST_REGISTRY)) expect(KIND_POLICY[kind], kind).toBeDefined();
    for (const kind of ["payment", "registration", "offers_deposit_confirm", "ops_guardrails", "ops_retention_purge"]) expect(allowedLevels(kind)).toEqual(["ben"]);
    expect(allowedLevels("deletion")).toEqual(["ben", "checked"]);
    expect(allowedLevels("email")).toEqual(["ben", "checked", "agent"]);
  });

  it("caps a stored level at the kind's ceiling; Ben by default and for unknown kinds", () => {
    const d = resolveDelegation({ levels: { payment: "agent", deletion: "agent", email: "agent" } });
    expect(chosenLevel("payment", d)).toBe("ben");
    expect(chosenLevel("deletion", d)).toBe("checked");
    expect(chosenLevel("email", d)).toBe("agent");
    expect(chosenLevel("diagnosis", d)).toBe("ben");
    expect(chosenLevel("mystery", resolveDelegation({ levels: { mystery: "agent" } }))).toBe("ben");
    expect(resolveDelegation("garbage")).toEqual({ levels: {}, dailyCap: DEFAULT_DAILY_CAP });
  });

  it("goes back to Ben when everything is stopped or today's quota is used", () => {
    const d = resolveDelegation({ levels: { email: "agent" }, dailyCap: 3 });
    expect(decider("email", d, { stopped: false, autoToday: 2 }).level).toBe("agent");
    expect(decider("email", d, { stopped: true, autoToday: 0 })).toMatchObject({ level: "ben", reason: expect.stringContaining("Arrêt général") });
    expect(decider("email", d, { stopped: false, autoToday: 3 })).toMatchObject({ level: "ben", reason: expect.stringContaining("Plafond") });
  });
});

describe("applyDelegation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    guard.stopped = false;
    db.mcpRequest.count.mockResolvedValue(0);
  });

  it("leaves the request for Ben by default", async () => {
    db.siteSetting.findUnique.mockResolvedValue(null);
    expect(await applyDelegation(req("email"), now)).toEqual({ by: "ben", note: null });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("« Agent seul » runs it at once through Ben's path, marked agent", async () => {
    settings({ email: "agent" });
    expect(await applyDelegation(req("email"), now)).toMatchObject({ by: "agent", ok: true });
    // Only the version just written runs (EBOS recette).
    expect(decide.decideRequest).toHaveBeenCalledWith(7, true, now, "agent", 0);
    expect(validator.reviewRequest).not.toHaveBeenCalled();
  });

  it("« Avec contrôle » runs what the validator approves, and leaves the rest for Ben with its note", async () => {
    settings({ deletion: "checked" });
    expect(await applyDelegation(req("deletion"), now)).toMatchObject({ by: "validator", ok: true, note: "Cohérent." });
    expect(decide.decideRequest).toHaveBeenCalledWith(7, true, now, "validator", 0);
    validator.reviewRequest.mockResolvedValueOnce({ decision: "escalate", reason: "Le montant ne correspond pas." });
    decide.decideRequest.mockClear();
    expect(await applyDelegation(req("deletion"), now)).toEqual({ by: "ben", note: "Le montant ne correspond pas." });
    expect(decide.decideRequest).not.toHaveBeenCalled();
    expect(db.mcpRequest.update).toHaveBeenLastCalledWith({ where: { id: 7 }, data: { reviewNote: "Validateur : Le montant ne correspond pas." } });
  });

  it("never runs money on its own, whatever is stored", async () => {
    settings({ payment: "agent" });
    expect(await applyDelegation(req("payment"), now)).toEqual({ by: "ben", note: null });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("is suspended by the general stop, and by the daily quota", async () => {
    settings({ email: "agent" }, 5);
    guard.stopped = true;
    expect((await applyDelegation(req("email"), now)).by).toBe("ben");
    guard.stopped = false;
    db.mcpRequest.count.mockResolvedValue(5);
    expect((await applyDelegation(req("email"), now)).by).toBe("ben");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });
});
