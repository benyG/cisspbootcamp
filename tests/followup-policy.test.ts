import { describe, expect, it } from "vitest";
import { bookingLinkProblems, followupNextStep, followupTextProblems } from "@/lib/marketing/followup-policy";
const now = new Date("2026-12-13T08:00:00Z");
const base = { program: "ia", cohortId: 8, open: true, status: "new", bookings: [], registrations: [], now };
describe("progression commerciale des relances", () => {
  it("invite un prospect non engagé à un échange même quand la cohorte est ouverte", () => {
    expect(followupNextStep(base)).toBe("meeting");
    expect(followupNextStep({ ...base, program: "cc", open: false })).toBe("meeting");
  });
  it("ne présume pas le résultat d'un rendez-vous passé", () => {
    expect(followupNextStep({ ...base, program: "cc", bookings: [{ kind: "discovery", startsAt: new Date("2026-12-01"), status: "scheduled", outcome: null }] })).toBe("reply");
  });
  it("évite une deuxième invitation si un rendez-vous est prévu", () => {
    expect(followupNextStep({ ...base, bookings: [{ kind: "ia_call", startsAt: new Date("2026-12-15"), status: "scheduled", outcome: null }] })).toBe("skip");
  });
  it("ne propose l'inscription directe que si elle est commencée et ouverte", () => {
    const registrations = [{ cohortId: 8, status: "pending" }];
    expect(followupNextStep({ ...base, registrations })).toBe("registration");
    expect(followupNextStep({ ...base, registrations, open: false })).toBe("meeting");
    expect(followupNextStep({ ...base, registrations: [{ cohortId: 8, status: "paid" }] })).toBe("skip");
  });
  it("refuse les formulations administratives et les liens incohérents", () => {
    expect(followupTextProblems("Bonjour Esther,\nJe suis Ben, coach CISSP certifié. Vous avez accepté d'être recontactée.", "reply")).toHaveLength(2);
    expect(followupTextProblems("Bonjour, parlons dix minutes de votre projet. [LIEN]", "placeholder")).toEqual([]);
    expect(followupTextProblems("Bonjour, parlons dix minutes de votre projet. [LIEN] [LIEN]", "placeholder")).not.toEqual([]);
    expect(followupTextProblems("Bonjour, voulez-vous en parler ? https://example.com", "reply")).not.toEqual([]);
  });
});

describe("lien de réservation obligatoire pour une rencontre", () => {
  const calendars = ["https://www.cisspbootcamp.online/rdv", "https://batisseur-ia.com/rdv"];
  const invitation = "Bonjour, je vous propose un échange de 10 minutes pour parler de votre projet.";
  it("refuse une invitation sans lien ou avec une page de paiement", () => {
    expect(bookingLinkProblems(invitation, calendars)).not.toEqual([]);
    expect(bookingLinkProblems(invitation + " https://batisseur-ia.com/inscription", calendars)).not.toEqual([]);
    expect(bookingLinkProblems(invitation + " https://example.com/rdv", calendars)).not.toEqual([]);
  });
  it("accepte un lien direct personnalisé sur les créneaux réels", () => {
    expect(bookingLinkProblems(invitation + " https://batisseur-ia.com/rdv?motif=formation&d=token", calendars)).toEqual([]);
    expect(bookingLinkProblems("Choisissez votre créneau : https://www.cisspbootcamp.online/rdv?type=gratuit&t=token", calendars)).toEqual([]);
    expect(bookingLinkProblems("Choisissez votre créneau : https://www.cisspbootcamp.online/rdv?type=approfondie", calendars)).not.toEqual([]);
  });
  it("distingue une question par réponse d’une invitation", () => {
    expect(bookingLinkProblems("Bonjour, votre projet est-il toujours d’actualité ?", calendars)).toEqual([]);
    expect(followupTextProblems(invitation, "reply")).not.toEqual([]);
    expect(bookingLinkProblems("Bonjour, reprenons nos échanges.", calendars)).not.toEqual([]);
    expect(bookingLinkProblems("Bonjour, voici les informations.", calendars, true)).not.toEqual([]);
  });
});
