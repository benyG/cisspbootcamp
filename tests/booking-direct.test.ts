import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The free call booked from /rdv without the profile analysis (Ben,
 * 16/12/2026): bookDirect creates a minimal lead and books a 10-minute call,
 * and Ben gets the two answers. Database, Google and e-mail are mocked.
 */

const LEAD = { id: 7, firstName: "Awa", lastName: "Diop", email: "awa@example.test", country: "SN", jobTitle: null, goals: null, unsubscribedAt: null, unsubscribeToken: "unsub-token-1234", source: "rdv" };

const db = vi.hoisted(() => {
  const db = {
    availabilityRule: { findMany: vi.fn() },
    booking: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    lead: { upsert: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    actionLog: { create: vi.fn() },
    pricingTier: { findMany: vi.fn() },
    scannerResponse: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) => fn(db));
  return db;
});
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://www.cisspbootcamp.online", ADMIN_EMAIL: "coach@example.test" } }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/messaging/email", () => mail);
vi.mock("@/lib/tracking/server", () => ({ recordServerEvent: vi.fn() }));
vi.mock("@/lib/pending-slot", () => ({ readPendingSlot: vi.fn(), setPendingSlot: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const google = vi.hoisted(() => ({ getCredential: vi.fn(), fetchBusy: vi.fn(), createCallEvent: vi.fn(), cancelCallEvent: vi.fn(), moveCallEvent: vi.fn(), CalendarNotConnectedError: class extends Error {} }));
vi.mock("@/lib/calendar/google", () => google);

import { bookDirect } from "@/app/(public)/rdv/actions";
import { DISCOVERY_CALL_MINUTES, confirmationText, describeBooking, describeIntake } from "@/lib/booking";

/** Monday 2026-10-05, 08:00 in Douala; the Tuesday 18:00 slot is bookable. */
const NOW = new Date("2026-10-05T07:00:00.000Z");
const SLOT = "2026-10-06T17:00:00.000Z";

const valid = {
  firstName: "Awa",
  lastName: "Diop",
  email: "Awa@Example.test",
  country: "SN",
  experience: "three_four" as const,
  examGoal: "three_to_six" as const,
  consent: true as const,
  start: SLOT,
  timezone: "Africa/Dakar",
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.clearAllMocks();
  google.getCredential.mockResolvedValue({ timeZone: "Africa/Douala", calendarId: "primary" });
  google.fetchBusy.mockResolvedValue([]);
  google.createCallEvent.mockResolvedValue({ eventId: "evt-1", meetUrl: "https://meet.google.com/abc" });
  db.availabilityRule.findMany.mockResolvedValue([{ kind: "discovery", weekday: 2, start: "18:00", end: "19:00" }]);
  db.booking.findMany.mockResolvedValue([]);
  db.booking.findFirst.mockResolvedValue(null);
  db.booking.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => ({ id: 42, ...data }));
  db.pricingTier.findMany.mockResolvedValue([{ code: "africa", countries: ["SN"] }, { code: "international", countries: [] }]);
  db.lead.upsert.mockResolvedValue(LEAD);
  db.lead.findUnique.mockImplementation(({ include }: { include?: unknown }) => (include ? { ...LEAD, scannerResponses: [] } : LEAD));
  mail.sendEmail.mockResolvedValue({ sent: true });
});

describe("bookDirect — rendez-vous gratuit sans analyse (Ben, 16/12/2026)", () => {
  it("réserve un appel de 10 minutes avec le créneau, l'identité, le pays et deux réponses", async () => {
    const result = await bookDirect(valid);

    expect(result).toMatchObject({ ok: true, bookingId: 42 });
    expect(db.lead.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { email: "awa@example.test" },
      create: expect.objectContaining({ country: "SN", tier: "africa", source: "rdv", consentAt: expect.any(Date) }),
    }));
    const created = db.booking.create.mock.calls[0][0].data as { startsAt: Date; endsAt: Date; kind: string };
    expect(created.kind).toBe("discovery");
    expect((created.endsAt.getTime() - created.startsAt.getTime()) / 60_000).toBe(DISCOVERY_CALL_MINUTES);
    expect(DISCOVERY_CALL_MINUTES).toBe(10);

    const event = google.createCallEvent.mock.calls[0][0] as { start: Date; end: Date; description: string };
    expect((event.end.getTime() - event.start.getTime()) / 60_000).toBe(10);
    expect(event.description).toContain("Appel de 10 min");
    expect(event.description).toContain("3 à 4 ans");
  });

  it("Ben reçoit le lead avec ses deux réponses", async () => {
    await bookDirect(valid);

    const log = db.actionLog.create.mock.calls[0][0].data as { type: string; payload: { intake: unknown } };
    expect(log.type).toBe("call_booked");
    expect(log.payload.intake).toEqual({ experience: "three_four", examGoal: "three_to_six" });

    const coach = mail.sendEmail.mock.calls.map((c) => c[0]).find((m: { to: string }) => m.to === "coach@example.test");
    expect(coach.subject).toContain("Premier contact (10 min, gratuit)");
    expect(coach.text).toContain("Ses réponses : Expérience en sécurité : 3 à 4 ans · Examen visé : dans 3 à 6 mois");
    expect(coach.text).toContain("Pas encore d'analyse de profil.");

    const prospect = mail.sendEmail.mock.calls.map((c) => c[0]).find((m: { to: string }) => m.to === LEAD.email);
    expect(prospect.text).toContain("Notre appel de 10 minutes est fixé");
  });

  it("refuse sans accord, sans pays ou sans les deux réponses, sans rien écrire", async () => {
    const cases: Array<[Record<string, unknown>, RegExp]> = [
      [{ consent: false }, /accord/],
      [{ country: "" }, /pays/],
      [{ experience: undefined }, /expérience/],
      [{ examGoal: undefined }, /examen/],
    ];
    for (const [override, message] of cases) {
      const result = await bookDirect({ ...valid, ...override } as never);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(message);
    }
    expect(db.lead.upsert).not.toHaveBeenCalled();
    expect(db.booking.create).not.toHaveBeenCalled();
  });

  it("n'enregistre aucun lead pour un créneau qui n'est plus libre", async () => {
    const result = await bookDirect({ ...valid, start: "2026-10-06T16:30:00.000Z" });
    expect(result).toMatchObject({ ok: false });
    expect(db.lead.upsert).not.toHaveBeenCalled();
  });
});

describe("durée de l'appel gratuit dans les textes", () => {
  it("décrit l'appel par sa vraie durée", () => {
    const start = new Date(SLOT);
    expect(describeBooking({ kind: "discovery", startsAt: start, endsAt: new Date(start.getTime() + 10 * 60_000) })).toBe("notre appel de 10 minutes");
    // A call booked before the change keeps its own length.
    expect(describeBooking({ kind: "discovery", startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000) })).toBe("notre appel de 15 minutes");
  });

  it("la confirmation par défaut annonce 10 minutes", () => {
    const text = confirmationText({ firstName: "Awa", start: new Date(SLOT), timezone: "Africa/Dakar", meetUrl: null, rescheduleToken: "resched-token-1", unsubscribeToken: "unsub-token-1" });
    expect(text).toContain("Notre appel de 10 minutes");
    expect(text).not.toContain("15 minutes");
  });

  it("nomme les deux réponses dans les mots du questionnaire", () => {
    expect(describeIntake({ experience: "five_plus", examGoal: "undefined" })).toBe("Expérience en sécurité : 5 ans ou plus · Examen visé : je n'ai pas encore de date");
  });
});
