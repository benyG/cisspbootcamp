import { describe, expect, it } from "vitest";
import { followupNextStep, followupTextProblems } from "@/lib/marketing/followup-policy";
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
