import { describe, expect, it } from "vitest";

import type { PlanAction } from "@/lib/campaign";
import { addDays, addMonths, groupByDay, gridWeeks, parseDay, parseView, periodTitle, planEvents, postEvents, rangeOf, step, weekStart, within } from "@/lib/marketing/calendar";

const NOW = new Date("2026-11-30T09:00:00Z"); // a Monday

describe("calendrier : dates", () => {
  it("la semaine commence le lundi, et un jour invalide revient à aujourd'hui", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // a Sunday
    expect(weekStart("2026-12-02")).toBe("2026-11-30");
    expect(parseDay("2026-02-31", NOW)).toBe("2026-11-30");
    expect(parseDay("n'importe quoi", NOW)).toBe("2026-11-30");
    expect(parseDay("2027-01-15", NOW)).toBe("2027-01-15");
    expect(parseView("mois")).toBe("mois");
    expect(parseView("année")).toBe("semaine");
  });

  it("avance et recule d'un jour, de sept jours, d'un mois (y compris autour d'une fin d'année)", () => {
    expect(step("jour", "2026-12-31", 1)).toBe("2027-01-01");
    expect(step("semaine", "2026-12-28", 1)).toBe("2027-01-04");
    expect(step("semaine", "2026-01-03", -1)).toBe("2025-12-27");
    expect(step("mois", "2026-12-15", 1)).toBe("2027-01-01");
    expect(step("mois", "2027-01-31", -1)).toBe("2026-12-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("la grille d'un mois : des semaines pleines, lundi d'abord, qui couvrent tout le mois", () => {
    const weeks = gridWeeks("mois", "2026-11-12");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]![0]).toBe("2026-10-26"); // 1 nov. 2026 is a Sunday
    expect(weeks.at(-1)!.at(-1)).toBe("2026-12-06");
    expect(weeks).toHaveLength(6);
    expect(rangeOf("semaine", "2026-12-02")).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(rangeOf("jour", "2026-12-02")).toEqual({ from: "2026-12-02", to: "2026-12-02" });
    expect(gridWeeks("mois", "2027-02-10")).toHaveLength(4); // 1–28 Feb. 2027, Monday to Sunday
  });

  it("le titre de la période", () => {
    expect(periodTitle("mois", "2026-11-12")).toBe("novembre 2026");
    expect(periodTitle("jour", "2026-11-30")).toBe("lundi 30 novembre 2026");
    expect(periodTitle("semaine", "2026-12-02")).toMatch(/30 nov\.? – 6 déc\.? 2026/);
  });
});

describe("calendrier : événements", () => {
  const post = { id: 1, channel: "linkedin", topic: "Le réflexe du manager", text: "Une alerte à 2 h.\nLa suite", scheduledFor: null as Date | null, publishedAt: null as Date | null, publishError: null as string | null, linkedinUrn: null as string | null };

  it("un post programmé, publié, refusé ; un brouillon n'a pas de jour", () => {
    const { events, undated } = postEvents([
      { ...post, id: 1, scheduledFor: new Date("2026-12-02T00:00:00Z") },
      { ...post, id: 2, scheduledFor: new Date("2026-12-01T00:00:00Z"), publishedAt: new Date("2026-12-01T08:00:00Z"), linkedinUrn: "urn:li:share:1" },
      { ...post, id: 3, scheduledFor: new Date("2026-12-03T00:00:00Z"), publishError: "Jeton expiré" },
      { ...post, id: 4 },
    ]);
    expect(undated).toBe(1);
    expect(events.map((e) => [e.key, e.day, e.kind])).toEqual([
      ["post-1", "2026-12-02", "post_planned"],
      ["post-2", "2026-12-01", "post_published"],
      ["post-3", "2026-12-03", "post_failed"],
    ]);
    expect(events[0]).toMatchObject({ title: "Le réflexe du manager", by: "LinkedIn" });
    expect(events[2]!.detail).toBe("Jeton expiré");
  });

  it("les actions du plan de campagne gardent leur nature, et les « à valider » cochées sont faites", () => {
    const plan: PlanAction[] = [
      { key: "opening", day: -60, date: new Date("2026-12-01T00:00:00Z"), text: "Ouverture", kind: "auto", by: "Playbook Ouverture" },
      { key: "posts-56", day: -56, date: new Date("2026-12-05T00:00:00Z"), text: "Valider les publications", kind: "validate", by: "Studio marketing", href: "/admin/marketing" },
      { key: "close", day: -1, date: new Date("2026-12-05T00:00:00Z"), text: "Fermeture", kind: "milestone", by: "—" },
    ];
    const events = planEvents(plan, new Set(["posts-56"]));
    expect(events.map((e) => e.kind)).toEqual(["plan_auto", "plan_validate", "milestone"]);
    expect(events[1]).toMatchObject({ done: true, href: "/admin/marketing" });
    expect(events[0]!.done).toBeUndefined();
  });

  it("regroupe par jour, le plus important d'abord, et ne garde que la période demandée", () => {
    const events = [
      ...planEvents([{ key: "a", day: 0, date: new Date("2026-12-02T00:00:00Z"), text: "Jalon", kind: "milestone", by: "—" }], new Set()),
      ...postEvents([{ id: 1, channel: "linkedin", topic: "Un sujet", text: "x", scheduledFor: new Date("2026-12-02T00:00:00Z"), publishedAt: null, publishError: null, linkedinUrn: null }]).events,
      ...postEvents([{ id: 2, channel: "linkedin", topic: "Hors période", text: "y", scheduledFor: new Date("2027-03-02T00:00:00Z"), publishedAt: null, publishError: null, linkedinUrn: null }]).events,
    ];
    const week = within(events, rangeOf("semaine", "2026-12-02"));
    expect(week).toHaveLength(2);
    expect(groupByDay(week).get("2026-12-02")!.map((e) => e.kind)).toEqual(["post_planned", "milestone"]);
  });
});
