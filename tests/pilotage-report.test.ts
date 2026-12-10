import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  cohort: { findMany: vi.fn() },
  marketingPost: { findMany: vi.fn(async () => [] as unknown[]) },
  lead: { findMany: vi.fn(async () => [] as unknown[]) },
  weeklyCycle: { findUnique: vi.fn(async () => ({ id: 1 }) as unknown), findMany: vi.fn(async () => [] as unknown[]) },
  siteSetting: { findUnique: vi.fn(), upsert: vi.fn(async () => ({})) },
  $queryRaw: vi.fn(async () => [] as unknown[]),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: vi.fn(async () => ({ stopped: false, stoppedAt: null, off: [], aiBudgetUsd: 30, pressurePerWeek: 2 })) }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn<(input: { to: string; subject: string; text: string }) => Promise<{ sent: boolean; id: null; reason?: string }>>(async () => ({ sent: true, id: null })) }));
vi.mock("@/lib/messaging/email", () => mail);
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test", ADMIN_EMAIL: "ben@x.test" } }));

import { pilot } from "@/lib/pilotage";
import { mondayReport, reportWeekKey } from "@/lib/pilotage-report";
import { loadPilotCohorts, sendMondayReport, sourceLabel } from "@/lib/pilotage-server";

const DAY = 86_400_000;
const monday = new Date("2026-11-09T05:30:00Z");
const start = new Date("2026-12-14T00:00:00Z");
const at = (j: number) => new Date(start.getTime() + j * DAY + 12 * 3_600_000);

describe("Monday report text", () => {
  it("says where each cohort stands, last week's funnel and the best posts, without clock times", () => {
    const late = pilot({ program: "cissp", startsAt: start, goal: 10, paidAt: [at(-50), at(-45)] }, monday);
    const later = pilot({ program: "ia", startsAt: new Date("2027-01-23T00:00:00Z"), goal: 12, paidAt: [] }, monday);
    const { subject, text: raw } = mondayReport({
      now: monday,
      cohorts: [
        { title: "CISSP Bootcamp — Cohorte de décembre", startsAt: start, pilot: late, pendingRecent: 1, held: 1 },
        { title: "Bâtisseur IA — Entrée du 23 janvier", startsAt: new Date("2027-01-23T00:00:00Z"), pilot: later, pendingRecent: 0, held: 0 },
      ],
      week: [{ program: "CISSP Bootcamp", steps: [{ unit: "visites", count: 1240 }, { unit: "analyses de profil", count: 21 }] }, { program: "Bâtisseur IA", steps: [{ unit: "visites", count: 0 }] }],
      posts: [{ channel: "linkedin", topic: "Mini-cas : le budget sécurité", visitors: 31 }],
      ads: [{ name: "Relance décembre", verdict: "Rentable", text: "Rentable : une place coûte 150 USD de pub, 13 % du prix payé." }],
      appUrl: "https://x.test/",
    });
    // French number formatting uses a narrow no-break space (1 240).
    const text = raw.replace(/\u202f/g, " ");
    expect(subject).toBe("Pilotage du lundi 9 novembre : 1 cohorte en campagne, 1 en retard");
    expect(text).toContain("• CISSP Bootcamp — Cohorte de décembre (J-35) : 2 places payées sur 10, 3 attendues à ce jour. En retard de 1 place.");
    expect(text).toContain("En cours : 1 inscription commencée non payée, 1 place tenue.");
    expect(text).toContain("• Bâtisseur IA — Entrée du 23 janvier : campagne ouverte à partir du 24 novembre.");
    expect(text).toContain("- CISSP Bootcamp : 1 240 visites, 21 analyses de profil");
    expect(text).not.toContain("- Bâtisseur IA :");
    expect(text).toContain("- « Mini-cas : le budget sécurité » (LinkedIn) : 31 visites");
    expect(text).toContain("- Relance décembre (Rentable) : Rentable : une place coûte 150 USD");
    expect(text).toContain("Saisir la dépense : https://x.test/admin/publicite");
    expect(text).toContain("Le pilotage : https://x.test/admin/pilotage");
    expect(text).not.toMatch(/\d{1,2} ?h ?\d{0,2}\b|\d{1,2}:\d{2}/);
  });

  it("keys the week on its Monday", () => {
    expect(reportWeekKey(monday)).toBe("2026-11-09");
    expect(reportWeekKey(new Date("2026-11-15T22:00:00Z"))).toBe("2026-11-09");
  });
});

describe("loading the cohorts", () => {
  it("uses the goal or the capacity, counts paid seats, recent unpaid starts and sources", async () => {
    db.cohort.findMany.mockResolvedValue([
      {
        id: 3, program: "cissp", name: "Cohorte de décembre", startsAt: start, capacity: 12, targetSeats: 10,
        registrations: [
          { status: "paid", paidAt: at(-50), createdAt: at(-50), lead: { utmSource: "linkedin", source: null } },
          { status: "paid", paidAt: at(-45), createdAt: at(-46), lead: { utmSource: null, source: null } },
          { status: "pending", paidAt: null, createdAt: new Date(monday.getTime() - 2 * DAY), lead: { utmSource: null, source: null } },
          { status: "pending", paidAt: null, createdAt: new Date(monday.getTime() - 30 * DAY), lead: { utmSource: null, source: null } },
        ],
        seatHolds: [{ id: 1 }],
      },
    ]);
    const [c] = await loadPilotCohorts(monday);
    expect(c!.pilot.goal).toBe(10);
    expect(c!.pilot.paid).toBe(2);
    expect(c!.pendingRecent).toBe(1);
    expect(c!.held).toBe(1);
    expect(c!.sources).toEqual([{ source: "LinkedIn", count: 1 }, { source: "Direct", count: 1 }]);
  });

  it("names sources plainly", () => {
    expect(sourceLabel("LinkedIn_post")).toBe("LinkedIn");
    expect(sourceLabel(null)).toBe("Direct");
    expect(sourceLabel("partenaire-abidjan")).toBe("partenaire-abidjan");
  });
});

describe("sending the Monday report", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.cohort.findMany.mockResolvedValue([]);
    db.siteSetting.findUnique.mockResolvedValue(null);
    db.weeklyCycle.findUnique.mockResolvedValue({ id: 1 });
    db.weeklyCycle.findMany.mockResolvedValue([]);
  });

  it("waits for the week's cycle until midday, then leaves without it (audit, 10/12)", async () => {
    db.weeklyCycle.findUnique.mockResolvedValue(null);
    expect(await sendMondayReport(monday)).toBe("waiting");
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(await sendMondayReport(new Date("2026-11-09T12:05:00Z"))).toBe("sent");
  });

  it("carries last week's report and this week's cycle: one e-mail a week", async () => {
    const report = { verdict: "Semaine moyenne.", objectives: [], worked: ["Les carrousels"], didNot: [], next: [], forBen: ["Valider le prix de février"], results: [{ key: "curve9", title: "Courbe : 2 places payées pour Janvier", metric: "cohort_paid", target: 2, actual: 1, reached: false }], plan: { counts: { done: 3 }, total: 4, doneShare: 0.75 }, adjustments: { applied: 0, proposed: 0, refused: 0, reverted: 0 }, memoryChanges: { added: 0, updated: 0, dropped: 0 }, writtenAt: "" };
    const output = { summary: "Janvier d'abord.", objectives: [{ key: "curve9", title: "Courbe : 1 place payée pour Janvier", metric: "cohort_paid", cohortId: 9, target: 1, why: "" }], strategy: { diagnosis: "Les appels convertissent.", priorities: [], channels: [], contentMix: "", budget: "0", risks: [] }, communication: { keyMessage: "Décider en manager", themes: [] }, plan: [] };
    db.weeklyCycle.findMany.mockResolvedValue([
      { weekKey: "2026-11-09", status: "active", output, plan: [{ id: "p2", day: 1, title: "Appeler les 3 leads chauds", status: "waiting_ben" }], report: null },
      { weekKey: "2026-11-02", status: "closed", output, plan: [], report },
    ]);
    expect(await sendMondayReport(monday)).toBe("sent");
    const text = mail.sendEmail.mock.calls[0]![0].text;
    expect(text).toContain("Bilan de la semaine dernière (cycle du 2026-11-02) :");
    expect(text).toContain("- ✗ Courbe : 2 places payées pour Janvier : 1 / 2 (Places payées pour la cohorte)");
    expect(text).toContain("- Valider le prix de février");
    expect(text).toContain("Diagnostic : Les appels convertissent.");
    expect(text).toContain("- mardi : Appeler les 3 leads chauds");
    expect(text).not.toContain("analyste");
  });

  it("sends on Mondays only, once per week, to the admin", async () => {
    expect(await sendMondayReport(new Date("2026-11-10T05:30:00Z"))).toBe("not_monday");
    expect(mail.sendEmail).not.toHaveBeenCalled();

    expect(await sendMondayReport(monday)).toBe("sent");
    expect(mail.sendEmail.mock.calls[0]![0].to).toBe("ben@x.test");
    expect(db.siteSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { key: "pilotage_report", value: { week: "2026-11-09" } } }));

    db.siteSetting.findUnique.mockResolvedValue({ key: "pilotage_report", value: { week: "2026-11-09" } });
    expect(await sendMondayReport(new Date("2026-11-09T18:00:00Z"))).toBe("already");
    expect(mail.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("tries again next run when the e-mail fails", async () => {
    mail.sendEmail.mockResolvedValueOnce({ sent: false, id: null, reason: "Resend down" });
    expect(await sendMondayReport(monday)).toBe("failed");
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
  });
});

describe("ranking the posts of the week", () => {
  it("puts paid seats and calls before visitors, as Marketing does", async () => {
    const { topPosts } = await import("@/lib/pilotage-server");
    db.$queryRaw.mockResolvedValueOnce([{ code: "busy", visitors: 120 }, { code: "sold", visitors: 9 }]);
    db.lead.findMany.mockResolvedValueOnce([
      { utmContent: "sold", bookings: [{ id: 1 }], registrations: [{ id: 1 }] },
      { utmContent: "busy", bookings: [], registrations: [] },
    ]);
    db.marketingPost.findMany.mockResolvedValueOnce([
      { code: "busy", channel: "linkedin", topic: "Beaucoup de vues", angle: "a" },
      { code: "sold", channel: "facebook", topic: null, angle: "Une place vendue" },
    ]);
    const top = await topPosts(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-08T00:00:00Z"));
    expect(top.map((p) => p.code)).toEqual(["sold", "busy"]);
    expect(top[0]).toMatchObject({ topic: "Une place vendue", visitors: 9, leads: 1, calls: 1, paid: 1 });
  });
});
