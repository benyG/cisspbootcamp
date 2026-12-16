import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const db = {
    cohort: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})), create: vi.fn(async () => ({ id: 40 })), findMany: vi.fn(async () => [] as unknown[]) },
    registration: { findMany: vi.fn(async () => [] as unknown[]), findFirst: vi.fn(async () => null as unknown) },
    personalSchedule: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown) },
    iaDay: { findMany: vi.fn(async () => [] as unknown[]), findUnique: vi.fn(async () => null as unknown), createMany: vi.fn(async () => ({ count: 1 })), update: vi.fn(async () => ({})) },
    replayItem: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({ id: 3 })), update: vi.fn(async () => ({})) },
    replayAccess: { findUnique: vi.fn(async () => null as unknown), update: vi.fn(async () => ({})) },
    evaluationRecipient: { findUnique: vi.fn(async () => null as unknown) },
    siteSetting: { findUnique: vi.fn(async () => null as unknown), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), upsert: vi.fn(async () => ({})) },
    mcpRequest: {
      create: vi.fn(async () => ({ id: 21, expiresAt: new Date("2026-12-05T10:00:00Z") })),
      updateMany: vi.fn(async () => ({ count: 1 })),
      findUnique: vi.fn(async () => null as unknown),
      update: vi.fn(async () => ({})),
    },
    actionLog: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (fn: unknown): Promise<unknown> => (typeof fn === "function" ? fn(db) : fn)),
  };
  return db;
});
vi.mock("@/lib/db", () => ({ prisma: db }));
// Delegation is tested in tests/mcp-delegation.test.ts: here every request waits for Ben.
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn(async () => ({ sent: true, id: "m1" })) }));
vi.mock("@/lib/messaging/email", () => mail);
const google = vi.hoisted(() => ({ createSessionEvent: vi.fn(), setEventAttendees: vi.fn(), moveCallEvent: vi.fn(), cancelCallEvent: vi.fn(), fetchBusy: vi.fn(async () => []), accessToken: vi.fn() }));
vi.mock("@/lib/calendar/google", () => google);
// The domain kinds are merged into lib/mcp/request-kinds/index.ts at integration.
vi.mock("@/lib/mcp/request-kinds", async () => ({ DOMAIN_KINDS: (await import("@/lib/mcp/request-kinds/cohorts")).COHORTS_KINDS }));

import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { COHORTS_KINDS } from "@/lib/mcp/request-kinds/cohorts";
import { decideRequest } from "@/lib/mcp/requests";
import { COHORTS_TOOLS } from "@/lib/mcp/tools-cohorts";
import { buildSessions } from "@/lib/reading-plan/data";

const now = new Date("2026-11-28T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (name: string, args: object) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx, COHORTS_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const saved = () => (db.mcpRequest.create.mock.calls.at(-1) as unknown as [{ data: { kind: string; summary: string; payload: Record<string, unknown> } }])[0].data;

const startsAt = new Date("2027-01-04T00:00:00Z"); // a Monday
const days = buildSessions("2027-01-04");
const teaching = days.find((d) => !d.rest)!;
const rest = days.find((d) => d.rest)!;
const cissp = { id: 9, name: "Janvier 2027", program: "cissp", startsAt, endsAt: new Date("2027-02-28T00:00:00Z"), campaign: null, sessions: [] as unknown[] };
const paid = (id: number, firstName: string) => ({ lead: { id, firstName, lastName: "K.", email: `${firstName.toLowerCase()}@x.test`, country: "SN", unsubscribedAt: null } });

describe("MCP cohorts and training delivery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.cohort.findUnique.mockResolvedValue(null);
    db.iaDay.findUnique.mockResolvedValue(null);
    db.replayItem.findUnique.mockResolvedValue(null);
    db.registration.findMany.mockResolvedValue([]);
    db.personalSchedule.findMany.mockResolvedValue([]);
  });

  it("lists object schemas, one level per tool, request tools named request_*", () => {
    expect(COHORTS_TOOLS.map((t) => [t.name, t.level])).toEqual([
      ["training_delivery", "read"],
      ["ia_dates", "write"],
      ["replay_library", "write"],
      ["personal_calendar_limits", "write"],
      ["cohort_campaign", "write"],
      ["request_session_invitation", "request"],
      ["request_personal_calendar", "request"],
      ["request_evaluation", "request"],
      ["request_ia_day", "request"],
      ["request_replay", "request"],
      ["request_cohort_launch_price", "request"],
    ]);
    for (const t of toolListing(COHORTS_TOOLS)) {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema).not.toHaveProperty("oneOf");
      expect(t.inputSchema).not.toHaveProperty("anyOf");
    }
    for (const t of COHORTS_TOOLS) expect(t.name.startsWith("request_")).toBe(t.level === "request");
    expect(Object.keys(COHORTS_KINDS).every((k) => k.startsWith("cohorts_"))).toBe(true);
  });

  it("training_delivery reads IA dates and refuses a cohort view without cohort", async () => {
    db.iaDay.findMany.mockResolvedValueOnce([
      { id: 1, date: "2026-11-21", journee: 1, capacity: 12, closed: false, start: "10:00", meetUrl: null, cohortId: 4, cohort: { name: "Entrée", _count: { registrations: 1 } }, seats: [] },
      { id: 2, date: "2026-12-05", journee: 2, capacity: 12, closed: false, start: "10:00", meetUrl: null, cohortId: null, cohort: null, seats: [{ lead: { id: 3, firstName: "Awa", lastName: "K.", iaPlans: [{ cohortId: 4, token: "secret-token", briefAt: null }] }, cohortId: 4, invitedAt: null }] },
    ]);
    const r = await call("training_delivery", { view: "ia_days" });
    expect(r.error).toBe(false);
    const rows = JSON.parse(r.text);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ dayId: 2, journee: 2, personnes: [{ leadId: 3, nom: "Awa K.", invitee: false }] });
    expect(r.text).not.toContain("secret-token");
    expect((await call("training_delivery", { view: "personal_calendars" })).text).toBe("cohortId requis pour cette vue.");
  });

  it("ia_dates only tightens; opening or moving a date is a request Ben validates", async () => {
    db.iaDay.findUnique.mockResolvedValue({ id: 5, date: "2026-12-05", journee: 1, cohortId: 40, start: "10:00", capacity: 12, closed: false, _count: { seats: 3 } });
    expect((await call("ia_dates", { action: "update", dayId: 5, capacity: 20 })).text).toContain("request_ia_day");
    expect((await call("ia_dates", { action: "update", dayId: 5, capacity: 2 })).text).toContain("déjà prise");
    const closed = await call("ia_dates", { action: "update", dayId: 5, closed: true });
    expect(closed.error).toBe(false);
    expect(db.iaDay.update).toHaveBeenCalled();
    const open = await call("request_ia_day", { action: "open", from: "2026-12-01", to: "2026-12-07", which: "saturday", start: "10:00", capacity: 12 });
    expect(open.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_ia_dates_open", payload: { from: "2026-12-01", which: "saturday", capacity: 12 } });
    expect(db.iaDay.createMany).not.toHaveBeenCalled();
  });

  it("a validated IA date change is refused when the date changed meanwhile", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "cohorts_ia_day_update", payload: { id: 5, journee: 1, start: "11:00", capacity: 12, closed: false, before: { journee: 1, start: "10:00", capacity: 12, closed: false } } });
    db.iaDay.findUnique.mockResolvedValueOnce({ journee: 1, start: "10:00", capacity: 8, closed: false });
    const r = await decideRequest(22, true, now);
    expect(r.ok).toBe(false);
    expect(db.iaDay.update).not.toHaveBeenCalled();
  });

  it("replay_library creates an item and never replaces a video by itself", async () => {
    expect((await call("replay_library", { action: "create", program: "cissp", title: "Domaine 1" })).text).toContain("Cochez au moins un module");
    const ok = await call("replay_library", { action: "create", program: "cissp", title: "Domaine 1", modules: [2, 1] });
    expect(ok.error).toBe(false);
    expect(db.replayItem.create).toHaveBeenCalledWith({ data: { program: "cissp", title: "Domaine 1", modules: [1, 2] } });
    db.replayItem.findUnique.mockResolvedValue({ id: 3, title: "Domaine 1", streamUid: "abc", videoStatus: "ready", source: "upload", modules: [1] });
    expect((await call("replay_library", { action: "drive_import", itemId: 3, fileId: "1AbCdEfGhIjKlMn" })).text).toContain("remove_video");
  });

  it("personal_calendar_limits saves through the shared code and refuses a too early end", async () => {
    const r = await call("personal_calendar_limits", { latestEndWeekday: "21:30" });
    expect(r.error).toBe(false);
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: { value: { latestEndWeekday: 1290, latestEndWeekend: 1140 } } }));
    expect((await call("personal_calendar_limits", { latestEndWeekday: "17:00" })).text).toBe("Heures de fin invalides.");
  });

  it("cohort_campaign saves channels but never touches the launch price", async () => {
    const early = { percent: 20, until: "2026-12-15" };
    db.cohort.findUnique.mockResolvedValue({ ...cissp, campaign: { channels: { email: true, linkedin: true, facebook: false, whatsapp: true, ads: false }, adsBudgetUsd: null, promo: { early, partners: false, referral: false } } });
    const r = await call("cohort_campaign", { action: "save", cohortId: 9, channels: { ads: true }, adsBudgetUsd: 300, referral: true });
    expect(r.error).toBe(false);
    expect(db.cohort.update).toHaveBeenCalledWith({ where: { id: 9 }, data: { campaign: expect.objectContaining({ adsBudgetUsd: 300, channels: expect.objectContaining({ ads: true, email: true }), promo: { early, partners: false, referral: true } }) } });
    db.cohort.findUnique.mockResolvedValue(null);
    expect((await call("cohort_campaign", { action: "get", cohortId: 8 })).text).toBe("Aucune cohorte n°8.");
  });

  it("request_session_invitation prepares a send with who gets what, and refuses a rest day", async () => {
    db.cohort.findUnique.mockResolvedValue(cissp);
    db.registration.findMany.mockResolvedValue([paid(3, "Awa"), paid(4, "Ibou")]);
    expect((await call("request_session_invitation", { action: "send", cohortId: 9, day: rest.n })).text).toContain("n'a pas de séance");
    const r = await call("request_session_invitation", { action: "send", cohortId: 9, day: teaching.n, excludeLeadIds: [4] });
    expect(r.error).toBe(false);
    const req = saved();
    expect(req.kind).toBe("cohorts_session_send");
    expect(req.payload).toEqual({ cohortId: 9, day: teaching.n, start: "19:00", pause: 0, timezone: "Africa/Dakar", guestEmail: null, reminder: true, excludeLeadIds: [4] });
    expect(req.summary).toContain("1 participant : Awa K.");
    expect(google.createSessionEvent).not.toHaveBeenCalled();
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect((await call("request_session_invitation", { action: "move", cohortId: 9, day: teaching.n, start: "18:00" })).text).toContain("pas encore partie");
  });

  it("request_personal_calendar refuses what is not pending and prepares an invitation", async () => {
    db.personalSchedule.findUnique.mockResolvedValueOnce({ id: 2, status: "confirmed", days: null, lead: { firstName: "Awa", lastName: "K.", email: "a@x.test" }, cohort: cissp });
    expect((await call("request_personal_calendar", { action: "confirm", scheduleId: 2 })).text).toContain("pas en attente");
    db.registration.findFirst.mockResolvedValueOnce({ lead: { firstName: "Awa", lastName: "K.", email: "a@x.test" }, cohort: cissp });
    const r = await call("request_personal_calendar", { action: "invite", cohortId: 9, leadId: 3 });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_personal_invite", payload: { cohortId: 9, leadId: 3 } });
  });

  it("request_evaluation prepares a test for every paid participant and refuses a finished one", async () => {
    db.cohort.findUnique.mockResolvedValue(cissp);
    db.registration.findMany.mockResolvedValue([paid(3, "Awa")]);
    const r = await call("request_evaluation", { action: "create", cohortId: 9, title: "Domaine 1", kind: "test", domainIds: [11], total: 20, dueDay: "2026-12-10" });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_evaluation_create", payload: { cohortId: 9, leadIds: [3], split: "weight", remind: true } });
    db.evaluationRecipient.findUnique.mockResolvedValueOnce({ id: 5, status: "completed", lead: { firstName: "Awa", lastName: "K.", email: "a@x.test", unsubscribedAt: null }, evaluation: { title: "T", dueAt: now } });
    expect((await call("request_evaluation", { action: "resend", recipientId: 5 })).text).toBe("Cette personne a déjà terminé.");
  });

  it("request_ia_day refuses to delete a date with seats and prepares an invitation", async () => {
    const dayRow = { id: 6, date: "2026-12-05", journee: 2, start: "10:00", capacity: 12, closed: false, cohortId: null, cohort: null, seats: [{ invitedAt: null, lead: { firstName: "Awa", lastName: "K." } }] };
    db.iaDay.findUnique.mockResolvedValue(dayRow);
    expect((await call("request_ia_day", { action: "delete", dayId: 6 })).text).toContain("fermez-la plutôt");
    const r = await call("request_ia_day", { action: "invite", dayId: 6 });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_ia_day_invite", payload: { dayId: 6 } });
    expect(saved().summary).toContain("Awa K.");
  });

  it("request_replay refuses to publish an unready video and prepares a lab removal", async () => {
    db.replayItem.findUnique.mockResolvedValue({ id: 3, program: "cissp", title: "Domaine 1", videoStatus: "processing", streamUid: "u", labPathname: "replays/labs/item-3/lab.zip", labName: "lab.zip", grants: [] });
    db.cohort.findUnique.mockResolvedValue(cissp);
    expect((await call("request_replay", { action: "publish", itemId: 3, cohortId: 9 })).text).toContain("pas encore prête");
    const r = await call("request_replay", { action: "remove_lab", itemId: 3 });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_replay_remove_lab", payload: { itemId: 3 } });
  });

  it("a validated refusal of a replay reopening runs the admin's code", async () => {
    db.mcpRequest.findUnique.mockResolvedValueOnce({ kind: "cohorts_replay_refuse_reopen", payload: { accessId: 8 } });
    db.replayAccess.findUnique.mockResolvedValueOnce({ id: 8, lead: { firstName: "Awa", email: "a@x.test" } });
    const r = await decideRequest(21, true, now);
    expect(r).toEqual({ ok: true, message: "Demande refusée : Awa a reçu un e-mail." });
    expect(db.replayAccess.update).toHaveBeenCalledWith({ where: { id: 8 }, data: { requestedAt: null, requestNote: null } });
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("request_cohort_launch_price prepares a price change, and the validation keeps the rest of the campaign", async () => {
    db.cohort.findUnique.mockResolvedValue(cissp);
    expect((await call("request_cohort_launch_price", { cohortId: 9, remove: true })).text).toContain("pas de tarif de lancement");
    const r = await call("request_cohort_launch_price", { cohortId: 9, percent: 15, until: "2026-12-20" });
    expect(r.error).toBe(false);
    expect(saved()).toMatchObject({ kind: "cohorts_campaign_launch_price", payload: { cohortId: 9, early: { percent: 15, until: "2026-12-20" } } });
    expect(db.cohort.update).not.toHaveBeenCalled();

    const channels = { email: false, linkedin: true, facebook: true, whatsapp: false, ads: false };
    db.cohort.findUnique.mockResolvedValue({ ...cissp, campaign: { channels, adsBudgetUsd: null, promo: { early: null, partners: true, referral: false } } });
    const done = await COHORTS_KINDS.cohorts_campaign_launch_price!.execute({ cohortId: 9, early: { percent: 15, until: "2026-12-20" } } as never, now);
    expect(done.ok).toBe(true);
    expect(db.cohort.update).toHaveBeenCalledWith({ where: { id: 9 }, data: { campaign: { channels, adsBudgetUsd: null, promo: { early: { percent: 15, until: "2026-12-20" }, partners: true, referral: false } } } });
  });
});
