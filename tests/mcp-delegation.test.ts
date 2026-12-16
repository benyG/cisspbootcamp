import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  siteSetting: { findUnique: vi.fn(async () => null as unknown), upsert: vi.fn(async () => ({})) },
  mcpRequest: { count: vi.fn(async () => 0), update: vi.fn(async () => ({})) },
  iaDay: { findUnique: vi.fn(async () => null as unknown) },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
const decide = vi.hoisted(() => ({ decideRequest: vi.fn(async () => ({ ok: true, message: "Fait." })) }));
vi.mock("@/lib/mcp/requests", async (orig) => ({ ...(await orig<typeof import("@/lib/mcp/requests")>()), decideRequest: decide.decideRequest }));
const validator = vi.hoisted(() => ({ reviewRequest: vi.fn(async () => ({ decision: "approve", reason: "Cohérent." })) }));
vi.mock("@/lib/mcp/validator", () => validator);
const guard = vi.hoisted(() => ({ stopped: false }));
const approval = vi.hoisted(() => ({ state: "on" as "on" | "off" | "locked" }));
vi.mock("@/lib/mcp/approval", () => ({ approvalStatus: vi.fn(async () => ({ state: approval.state, enabledAt: null, lockedUntil: null, enrolling: false })) }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: guard.stopped, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 })) }));

import { DEFAULT_DAILY_CAP, KIND_POLICY, allowedLevels, chosenLevel, decider, resolveDelegation } from "@/lib/mcp/delegation";
import { RANK, LEVELS } from "@/lib/mcp/delegation";
import { applyDelegation, capDelegation, requestCeiling } from "@/lib/mcp/delegation-server";
import { REQUEST_REGISTRY } from "@/lib/mcp/requests";

const now = new Date("2026-11-28T10:00:00Z");
const settings = (levels: Record<string, string>, dailyCap = DEFAULT_DAILY_CAP) => db.siteSetting.findUnique.mockResolvedValue({ key: "mcp-delegation", value: { levels, dailyCap } });
const req = (kind: string) => ({ id: 7, kind, summary: "Résumé", payload: { a: 1 }, clientName: "Claude", revisions: 0 });

describe("delegation rules", () => {
  it("every request kind has a ceiling, and money and guardrails stay with Ben", () => {
    for (const kind of Object.keys(REQUEST_REGISTRY)) expect(KIND_POLICY[kind], kind).toBeDefined();
    for (const kind of ["payment", "registration", "offers_deposit_confirm", "ops_guardrails", "ops_retention_purge"]) expect(allowedLevels(kind)).toEqual(["ben"]);
    expect(allowedLevels("deletion")).toEqual(["ben", "ben_chat"]);
    expect(allowedLevels("email")).toEqual(["ben", "ben_chat"]);
    expect(allowedLevels("content_template_update")).toEqual(["ben", "ben_chat", "checked"]);
    expect(allowedLevels("ops_availability_add")).toEqual(["ben", "ben_chat", "checked", "agent"]);
  });

  it("orders the four levels from Ben to the agent alone", () => {
    expect(LEVELS).toEqual(["ben", "ben_chat", "checked", "agent"]);
    expect([RANK.ben, RANK.ben_chat, RANK.checked, RANK.agent]).toEqual([0, 1, 2, 3]);
  });

  it("applies Ben's answers of 16/12 (spec §5)", () => {
    const max = (k: string) => KIND_POLICY[k]!.max;
    for (const k of ["payment", "registration", "offers_deposit_confirm"]) expect(max(k), k).toBe("ben");
    for (const k of ["cohorts_session_resend", "cohorts_evaluation_resend", "linkedin", "deletion", "offers_promo_code", "ops_business", "email", "diagnosis", "price"]) expect(max(k), k).toBe("ben_chat");
    for (const k of ["content_site_section", "content_site_reset", "offers_catalog_update", "offers_testimonial_save", "content_template_update", "cohorts_ia_day_update", "cohorts_ia_day_delete"]) expect(max(k), k).toBe("checked");
  });

  it("reads a stored « Agent seul » on e-mails as « Avec mon oui »", () => {
    expect(chosenLevel("email", resolveDelegation({ levels: { email: "agent" } }))).toBe("ben_chat");
    expect(capDelegation(resolveDelegation({ levels: { email: "agent", deletion: "checked", ops_availability_add: "agent", payment: "agent" } }))).toEqual({
      capped: { levels: { email: "ben_chat", deletion: "ben_chat", ops_availability_add: "agent" }, dailyCap: DEFAULT_DAILY_CAP },
      lowered: ["email", "deletion"],
    });
  });

  it("caps a stored level at the kind's ceiling; Ben by default and for unknown kinds", () => {
    const d = resolveDelegation({ levels: { payment: "agent", deletion: "agent", email: "agent", content_site_section: "agent" } });
    expect(chosenLevel("payment", d)).toBe("ben");
    expect(chosenLevel("deletion", d)).toBe("ben_chat");
    expect(chosenLevel("content_site_section", d)).toBe("checked");
    expect(chosenLevel("diagnosis", d)).toBe("ben");
    expect(chosenLevel("mystery", resolveDelegation({ levels: { mystery: "agent" } }))).toBe("ben");
    expect(resolveDelegation("garbage")).toEqual({ levels: {}, dailyCap: DEFAULT_DAILY_CAP });
  });

  it("goes back to Ben when everything is stopped or today's quota is used", () => {
    const d = resolveDelegation({ levels: { ops_availability_add: "agent" }, dailyCap: 3 });
    const k = "ops_availability_add";
    expect(decider(k, d, { stopped: false, autoToday: 2 }).level).toBe("agent");
    expect(decider(k, d, { stopped: true, autoToday: 0 })).toMatchObject({ level: "ben", reason: expect.stringContaining("Arrêt général") });
    expect(decider(k, d, { stopped: false, autoToday: 3 })).toMatchObject({ level: "ben", reason: expect.stringContaining("Plafond") });
  });

  it("« Avec mon oui » ignores the daily quota, stops with the general stop, and needs the code validation on", () => {
    const d = resolveDelegation({ levels: { email: "ben_chat" }, dailyCap: 1 });
    expect(decider("email", d, { stopped: false, autoToday: 9, approval: "on" })).toEqual({ level: "ben_chat", reason: null });
    expect(decider("email", d, { stopped: true, autoToday: 0, approval: "on" })).toMatchObject({ level: "ben", reason: expect.stringContaining("Arrêt général") });
    expect(decider("email", d, { stopped: false, autoToday: 0, approval: "off" })).toMatchObject({ level: "ben", reason: expect.stringContaining("non activée") });
    expect(decider("email", d, { stopped: false, autoToday: 0 })).toMatchObject({ level: "ben" });
    expect(decider("email", d, { stopped: false, autoToday: 0, approval: "locked" })).toMatchObject({ level: "ben", reason: expect.stringContaining("verrouillée") });
  });

  it("a request's own ceiling lowers its kind's level, never raises it", () => {
    const d = resolveDelegation({ levels: { cohorts_ia_day_update: "checked", email: "ben" } });
    expect(decider("cohorts_ia_day_update", d, { stopped: false, autoToday: 0, approval: "on", ceiling: "ben_chat" }).level).toBe("ben_chat");
    expect(decider("email", d, { stopped: false, autoToday: 0, approval: "on", ceiling: "ben_chat" }).level).toBe("ben");
  });
});

describe("applyDelegation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    guard.stopped = false;
    db.mcpRequest.count.mockResolvedValue(0);
    db.iaDay.findUnique.mockResolvedValue(null);
    approval.state = "on";
  });

  it("leaves the request for Ben by default", async () => {
    db.siteSetting.findUnique.mockResolvedValue(null);
    expect(await applyDelegation(req("email"), now)).toEqual({ by: "ben", note: null });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("« Agent seul » runs it at once through Ben's path, marked agent", async () => {
    settings({ ops_availability_add: "agent" });
    expect(await applyDelegation(req("ops_availability_add"), now)).toMatchObject({ by: "agent", ok: true });
    // Only the version just written runs (EBOS recette).
    expect(decide.decideRequest).toHaveBeenCalledWith(7, true, now, "agent", 0);
    expect(validator.reviewRequest).not.toHaveBeenCalled();
  });

  it("« Avec contrôle » runs what the validator approves, and leaves the rest for Ben with its note", async () => {
    settings({ content_template_update: "checked" });
    expect(await applyDelegation(req("content_template_update"), now)).toMatchObject({ by: "validator", ok: true, note: "Cohérent." });
    expect(decide.decideRequest).toHaveBeenCalledWith(7, true, now, "validator", 0);
    validator.reviewRequest.mockResolvedValueOnce({ decision: "escalate", reason: "Le montant ne correspond pas." });
    decide.decideRequest.mockClear();
    expect(await applyDelegation(req("content_template_update"), now)).toEqual({ by: "ben", note: "Le montant ne correspond pas." });
    expect(decide.decideRequest).not.toHaveBeenCalled();
    expect(db.mcpRequest.update).toHaveBeenLastCalledWith({ where: { id: 7 }, data: { reviewNote: "Validateur : Le montant ne correspond pas." } });
  });

  it("never runs money on its own, whatever is stored", async () => {
    settings({ payment: "agent" });
    expect(await applyDelegation(req("payment"), now)).toEqual({ by: "ben", note: null });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("is suspended by the general stop, and by the daily quota", async () => {
    settings({ ops_availability_add: "agent" }, 5);
    guard.stopped = true;
    expect((await applyDelegation(req("ops_availability_add"), now)).by).toBe("ben");
    guard.stopped = false;
    db.mcpRequest.count.mockResolvedValue(5);
    expect((await applyDelegation(req("ops_availability_add"), now)).by).toBe("ben");
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("« Avec mon oui » leaves it pending for Ben's code, whatever today's quota; the general stop sends it to his click", async () => {
    settings({ email: "ben_chat" }, 1);
    db.mcpRequest.count.mockResolvedValue(9);
    expect(await applyDelegation(req("email"), now)).toEqual({ by: "ben_chat", note: null });
    guard.stopped = true;
    expect(await applyDelegation(req("email"), now)).toMatchObject({ by: "ben", note: expect.stringContaining("Arrêt général") });
    expect(decide.decideRequest).not.toHaveBeenCalled();
  });

  it("acts as « Moi seul » while the code validation is off, saying why", async () => {
    settings({ email: "ben_chat" });
    approval.state = "off";
    expect(await applyDelegation(req("email"), now)).toMatchObject({ by: "ben", note: expect.stringContaining("non activée") });
  });

  it("an IA date with people on it, moved or closed, needs at least Ben's yes", async () => {
    settings({ cohorts_ia_day_update: "checked" });
    const move = { id: 3, journee: 2, start: "14:00", capacity: 12, closed: false, before: { journee: 2, start: "10:00", capacity: 12, closed: false } };
    db.iaDay.findUnique.mockResolvedValue({ _count: { seats: 2 }, cohort: null });
    expect(await requestCeiling("cohorts_ia_day_update", move)).toBe("ben_chat");
    expect(await applyDelegation({ ...req("cohorts_ia_day_update"), payload: move }, now)).toEqual({ by: "ben_chat", note: null });
    expect(validator.reviewRequest).not.toHaveBeenCalled();
    // Nobody on it, or only the capacity changes: its kind's level.
    db.iaDay.findUnique.mockResolvedValue({ _count: { seats: 0 }, cohort: { _count: { registrations: 0, seatHolds: 0 } } });
    expect(await requestCeiling("cohorts_ia_day_update", move)).toBeUndefined();
    db.iaDay.findUnique.mockResolvedValue({ _count: { seats: 2 }, cohort: null });
    expect(await requestCeiling("cohorts_ia_day_update", { ...move, start: "10:00", capacity: 14 })).toBeUndefined();
    // Closing it, with a registration on its entry cohort.
    db.iaDay.findUnique.mockResolvedValue({ _count: { seats: 0 }, cohort: { _count: { registrations: 1, seatHolds: 0 } } });
    expect(await requestCeiling("cohorts_ia_day_update", { ...move, start: "10:00", closed: true })).toBe("ben_chat");
    // Unreadable: treated as taken.
    db.iaDay.findUnique.mockRejectedValue(new Error("down"));
    expect(await requestCeiling("cohorts_ia_day_update", move)).toBe("ben_chat");
  });
});
