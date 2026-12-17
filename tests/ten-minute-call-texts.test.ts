import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ prisma: {} }));

import { INVITE_FALLBACK, followupStep } from "@/lib/action-queue";

/**
 * #199: the free call lasts 10 minutes and can be booked without the
 * analysis. The texts Ben sends follow (recette 16/12).
 */
describe("the follow-ups after the 10-minute call journey", () => {
  it("a lead who booked straight on /rdv, without analysis, gets the invitation, never a scanner follow-up with an empty result link", () => {
    expect(followupStep({ unpaid: false, status: "contacted", followupCount: 0, hasAnalysis: false })).toEqual({ key: "invite_to_book", stage: "Rendez-vous sans analyse, à reprendre", noAnalysis: true });
    expect(followupStep({ unpaid: false, status: "contacted", followupCount: 0, hasAnalysis: true }).key).toBe("followup_scanner_j2");
    expect(followupStep({ unpaid: false, status: "contacted", followupCount: 1, hasAnalysis: true }).key).toBe("followup_scanner_j7");
    expect(followupStep({ unpaid: false, status: "called", followupCount: 0, hasAnalysis: false }).key).toBe("followup_after_call_j3");
    expect(followupStep({ unpaid: true, status: "registered", followupCount: 0, hasAnalysis: false }).key).toBe("unpaid_reminder_j1");
  });

  it("speaks of 10 minutes everywhere a new database or a missing template takes its text", () => {
    expect(INVITE_FALLBACK).toContain("10 minutes");
    expect(INVITE_FALLBACK).not.toContain("{{lien_resultat}}");
    const seed = readFileSync("prisma/seed.ts", "utf8");
    expect(seed).not.toMatch(/15 minutes/);
    expect(readFileSync("skills/agents/dispatcher/SKILL.md", "utf8")).not.toMatch(/15 minutes/);
  });
});
