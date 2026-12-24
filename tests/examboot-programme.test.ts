import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** "Démarrer un test" and "Simuler un examen" on the programme pages. */

const db = vi.hoisted(() => ({
  prisma: { practiceTest: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() }, actionLog: { create: vi.fn() } },
}));
vi.mock("@/lib/db", () => db);
const events = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tracking/server", () => ({ VISITOR_COOKIE: "vid", VISITOR_COOKIE_DAYS: 30, newVisitorId: () => "nouveau-visiteur", recordEvent: events }));

import { GET, POST } from "@/app/api/examboot/domaine/route";
import { forgetCatalogue } from "@/lib/examboot/programme";
import { adoptVisitorTests, latestTestFor, syncResult, testForVisitor } from "@/lib/examboot/service";

const NAMES = ["Asset Security", "Security and Risk Management", "Security Architecture and Engineering", "Communication and Network Security", "Identity and Access Management (IAM)", "Security Assessment and Testing", "Security Operations", "Software Development Security"];
const CATALOGUE = NAMES.map((name, i) => ({ id: 80 + i, name, questions: 500 }));
const LINK = "https://examboot.net/t/abc";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const table = db.prisma.practiceTest;

let calls: { url: string; body: Record<string, unknown> | null }[];
let recipients: unknown[];
beforeEach(() => {
  process.env.EXAMBOOT_API_KEY = "cle-secrete";
  vi.clearAllMocks();
  forgetCatalogue();
  calls = [];
  recipients = [];
  table.findFirst.mockResolvedValue(null);
  table.count.mockResolvedValue(0);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    calls.push({ url, body });
    if (url.endsWith("/domains")) return json({ data: CATALOGUE });
    if (init?.method === "POST") return json({ data: { code: "T_1", recipients: [{ id: 7, email: (body!.recipients as { email: string }[])[0].email, link: LINK }] } });
    return json({ data: { recipients } });
  }));
});
afterEach(() => { delete process.env.EXAMBOOT_API_KEY; vi.unstubAllGlobals(); });

const post = (body: unknown, cookie?: string) => POST(new NextRequest("http://localhost/api/examboot/domaine", { method: "POST", body: JSON.stringify(body), headers: cookie ? { cookie } : {} }));
const sent = () => calls.find((c) => c.body)?.body as Record<string, unknown>;

describe("création", () => {
  it.each([[1, 81], [2, 80], [3, 82], [4, 83], [5, 84], [6, 85], [7, 86], [8, 87]])("domaine %i : cinq questions de ce domaine", async (domain, id) => {
    expect((await post({ domain, kind: "test" })).status).toBe(200);
    expect(sent().domains).toEqual([{ id, questions: 5 }]);
  });
  it("un test est un test, sans chronomètre ; un examen est un examen, chronométré", async () => {
    await post({ domain: 5, kind: "test" });
    expect(sent()).toMatchObject({ type: "test", certification_id: 4, send_email: false });
    expect(sent()).not.toHaveProperty("timer");
    calls = [];
    await post({ domain: 5, kind: "exam" });
    expect(sent()).toMatchObject({ type: "exam", timer: 8 });
  });
  it("le visiteur reste anonyme et la clé ne sort pas", async () => {
    const response = await post({ domain: 5, kind: "test" });
    const [who] = sent().recipients as { email: string; name: string }[];
    expect(who.email).toMatch(/^visiteur-[0-9a-f]{18}@programme\.invalid$/);
    expect(who.name).toBe("Visiteur");
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ code: "T_1", url: LINK });
    expect(text).not.toContain("cle-secrete");
    expect(response.headers.get("set-cookie")).toContain("vid=nouveau-visiteur");
    expect(table.create.mock.calls[0][0].data).toMatchObject({ placement: "programme-5-test", visitorId: "nouveau-visiteur", questions: 5 });
  });
  it("un test du jour non terminé est rouvert", async () => {
    table.findFirst.mockResolvedValue({ code: "T_0", url: "https://examboot.net/t/ancien" });
    expect(await (await post({ domain: 5, kind: "exam" }, "vid=v1")).json()).toEqual({ code: "T_0", url: "https://examboot.net/t/ancien" });
    expect(table.findFirst.mock.calls[0][0].where).toMatchObject({ visitorId: "v1", placement: "programme-5-exam", status: "pending" });
    expect(calls).toEqual([]);
  });
  it("trop de créations dans la minute : on demande de patienter, sans appeler ExamBoot", async () => {
    table.count.mockResolvedValue(20);
    expect((await post({ domain: 5, kind: "test" })).status).toBe(429);
    expect(calls).toEqual([]);
  });
  it.each([[{ domain: 9, kind: "test" }], [{ domain: 5, kind: "shareable" }], [{}]])("demande incomplète ou inconnue : %j", async (body) => expect((await post(body)).status).toBe(400));
  it("sans clé, la route n'existe pas", async () => { delete process.env.EXAMBOOT_API_KEY; expect((await post({ domain: 5, kind: "test" })).status).toBe(404); });
});

describe("score", () => {
  const row = { id: 3, code: "T_1", placement: "programme-5-test", status: "pending", questions: 5, leadId: null, visitorId: "v1", createdAt: new Date(), nickname: null, percent: null, correct: null };
  it("se lit dans l'API v1 et s'enregistre", async () => {
    table.findUnique.mockResolvedValue(row);
    expect(await syncResult("T_1")).toMatchObject({ status: "pending" });
    recipients = [{ id: 7, email: "visiteur-1@programme.invalid", status: "completed", completed_at: "2026-12-23T10:00:00+00:00", result: { percent: 80, correct: 4, domains: [] } }];
    expect(await syncResult("T_1")).toMatchObject({ status: "completed", correct: 4, questions: 5 });
    expect(calls.every((c) => c.url.endsWith("/api/v1/tests/T_1"))).toBe(true);
    expect(events).toHaveBeenCalledWith(expect.objectContaining({ name: "examboot_done", label: "programme-5-test:80+" }));
  });
  it("revient à l'écran, un par bouton", async () => {
    table.findMany.mockResolvedValue([{ ...row, status: "completed", correct: 4 }, { ...row, code: "T_9", placement: "programme-5-exam" }, { ...row, code: "vieux" }]);
    const list = await (await GET(new NextRequest("http://localhost/api/examboot/domaine?d=5", { headers: { cookie: "vid=v1" } }))).json();
    expect(list.map((r: { kind: string; code: string; correct: number | null }) => [r.kind, r.code, r.correct])).toEqual([["test", "T_1", 4], ["exam", "T_9", null]]);
  });
  it("ne se mélange pas au test général du site", async () => {
    const apart = { placement: { startsWith: "programme-" } };
    table.updateMany.mockResolvedValue({ count: 0 });
    await latestTestFor({ leadId: null, visitorId: "v1" });
    await adoptVisitorTests("v1", 12);
    table.findFirst.mockResolvedValue({ status: "pending", code: "g", url: "u", id: 1 });
    await testForVisitor({ visitorId: "v1", placement: "faq" });
    for (const call of [...table.findFirst.mock.calls, ...table.updateMany.mock.calls]) expect(call[0].where.NOT).toEqual(apart);
  });
});
