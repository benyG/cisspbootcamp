import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  type MissionRow,
  type MissionStatus,
  blockedReasonOf,
  checkAction,
  deliverablesOf,
  holdsForbidden,
  isProductionEnv,
  missionsAccount,
  moveProblem,
  nextStatuses,
  outgoingProblem,
  queueReason,
  readPlanPart,
} from "@/lib/ebos/missions";

import { PLAN, planAction, planBody } from "./helpers/ebos-missions-db";
import { schemaProblems } from "./helpers/json-schema";

/**
 * EBOS's missions, the rules alone: what a plan may bring in, how a mission
 * moves, what EBOS reads back. Synthetic plan (EBOS's own fixture).
 */

const DIR = "contracts/ebos/strategy";
const schema = JSON.parse(readFileSync(`${DIR}/product-action-account.v1.schema.json`, "utf8")) as Record<string, unknown>;
const dev = { production: false };
const cissp = { planId: PLAN, brandId: "cissp" as const };
const ia = { planId: PLAN, brandId: "ia" as const };

describe("the pinned contract", () => {
  it("is byte for byte the copied file", () => {
    const pin = JSON.parse(readFileSync(`${DIR}/PIN.json`, "utf8")) as { files: string[]; sha256: Record<string, string> };
    expect(pin.files).toEqual(["product-action-account.v1.schema.json"]);
    for (const file of pin.files) expect(createHash("sha256").update(readFileSync(`${DIR}/${file}`)).digest("hex"), file).toBe(pin.sha256[file]);
  });
});

describe("what a plan may bring in", () => {
  it("takes the synthetic plan, approved, for each of the two brands", () => {
    for (const brand of ["cissp", "ia"]) {
      const read = readPlanPart(planBody(brand), dev);
      if (!read.ok) throw new Error(read.message);
      expect(read.part, brand).toMatchObject({ planId: PLAN, brandId: brand, approvedOn: "2026-12-17" });
      expect(checkAction(read.part.actions[0]!.raw, read.part)).toMatchObject({ ok: true, action: { action_id: `act-2026w52-${brand}-01` } });
    }
  });

  it("refuses a plan that is not approved, or approved by nobody", () => {
    const nobody = { approved_by: null, approved_on: null, decision_ref: null };
    for (const status of ["not_approved", "rejected"]) expect(readPlanPart(planBody("cissp", { approval: { status, ...nobody } }), dev)).toMatchObject({ ok: false, error: "plan_not_approved" });
    expect(readPlanPart(planBody("cissp", { approval: { status: "approved", ...nobody } }), dev)).toMatchObject({ ok: false, error: "invalid_approval" });
  });

  it("refuses another contract, another brand, two brands at once and an unknown field", () => {
    const two = [{ brand_id: "cissp", actions: [] }, { brand_id: "ia", actions: [] }];
    const bodies = [
      planBody("cissp", { contract: "weekly-plan.v2" }),
      planBody("cissp", { plan_id: "plan-52" }),
      planBody("examboot"),
      planBody("cissp", { brands: two }),
      planBody("cissp", { brands: [] }),
      planBody("cissp", { order: "publie" }),
      undefined,
      "x",
      [],
    ];
    for (const body of bodies) expect(readPlanPart(body, dev)).toMatchObject({ ok: false, error: "invalid_plan" });
  });

  it("refuses a synthetic plan in production only", () => {
    expect(readPlanPart(planBody("cissp"), { production: true })).toMatchObject({ ok: false, error: "fixture_in_production" });
    expect(readPlanPart(planBody("cissp", { plan_id: "plan-2026-w52-live" }), { production: true }).ok).toBe(true);
    expect(isProductionEnv({ VERCEL_ENV: "production" })).toBe(true);
    expect(isProductionEnv({ VERCEL_ENV: "preview", NODE_ENV: "production" })).toBe(false);
    expect(isProductionEnv({ NODE_ENV: "production" })).toBe(true);
  });

  it("refuses an action sent twice or without an id: each must be named once in the answer", () => {
    expect(readPlanPart(planBody("cissp", {}, [planAction("cissp"), planAction("cissp")]), dev)).toMatchObject({ ok: false, error: "duplicate_action" });
    expect(readPlanPart(planBody("cissp", {}, [{ title: "sans identifiant" }]), dev)).toMatchObject({ ok: false, error: "invalid_plan" });
  });

  it("judges each action on its own, with a code and never the text received", () => {
    const reason = (patch: Record<string, unknown>) => {
      const out = checkAction(planAction("cissp", patch), cissp);
      return out.ok ? "ok" : out.reason;
    };
    expect(reason({})).toBe("ok");
    expect(reason({ kind: "production_mission" })).toBe("invalid_action:kind");
    expect(reason({ brief: "x".repeat(501) })).toBe("invalid_action:brief");
    expect(reason({ due_on: "2026-13-45" })).toBe("invalid_action:due_on");
    expect(reason({ publish_now: true })).toBe("invalid_action:shape");
    expect(reason({ authorization: { business: "granted" } })).toMatch(/^invalid_action:authorization/);
    expect(reason({ action_id: "act-2026w51-cissp-01" })).toBe("other_week");
  });

  it("never takes an action of the other brand: its code, its objective or its owner", () => {
    const refused = { ok: false, reason: "other_brand" };
    expect(checkAction(planAction("ia"), cissp)).toEqual(refused);
    expect(checkAction(planAction("cissp"), ia)).toEqual(refused);
    expect(checkAction(planAction("cissp", { objective_id: "batisseur_formation.paid_seats_per_cohort" }), cissp)).toEqual(refused);
    expect(checkAction(planAction("cissp", { owner: { namespace: "batisseur_entreprises", role: "product_owner" } }), cissp)).toEqual(refused);
    // CC belongs to the CISSP brand, the two « Bâtisseur » namespaces to the other.
    expect(checkAction(planAction("cissp", { objective_id: "cc.paid_seats_per_cohort" }), cissp).ok).toBe(true);
    expect(checkAction(planAction("ia", { objective_id: "batisseur_entreprises.signed_deals" }), ia).ok).toBe(true);
  });

  it("refuses an address, an e-mail or a key in any text, and only those", () => {
    // Keys are put together here: no secret-looking value in the repository.
    const bad = ["Voir https://example.com/x", "voir www.example.com", "écrire à awa@example.com", `clé ${["sk", "live", "a1B2".repeat(5)].join("_")}`, `jeton ${["ebk", "A1b2".repeat(6)].join("_")}`, `Bearer ${"a1b2".repeat(6)}`];
    for (const brief of bad) expect(checkAction(planAction("cissp", { brief }), cissp), brief).toEqual({ ok: false, reason: "forbidden_content" });
    // EBOS's source references and metric names are neither.
    const good = ["run:run-20261217T060000Z-live-0a1b2c3d#cissp.cohort.paid_seats@cohort:41@starts_on:2027-02-02", "seo_keywords_in_top_n_measured", "re-inscription-automatique-des-prospects"];
    for (const text of good) expect(holdsForbidden({ deep: [text] }), text).toBe(false);
  });
});

describe("how a mission moves", () => {
  const move = (from: MissionStatus, to: MissionStatus, extra: Partial<Parameters<typeof moveProblem>[0]> = {}) => moveProblem({ from, to, verdict: "pending", note: null, ref: null, hasDeliverable: false, ...extra });

  it("goes received, started, delivered, closed; the end is the end", () => {
    expect(move("received", "started")).toBeNull();
    expect(move("started", "delivered", { note: "Séquence écrite" })).toBeNull();
    expect(move("delivered", "closed")).toBeNull();
    expect(nextStatuses("closed", "pending")).toEqual([]);
    expect(nextStatuses("cancelled", "pending")).toEqual([]);
    expect(move("received", "closed")).not.toBeNull();
    expect(move("started", "received")).not.toBeNull();
  });

  it("asks for a reason to block, and for a note, a reference or an attached deliverable to deliver", () => {
    expect(move("started", "blocked")).toContain("pourquoi");
    expect(move("started", "blocked", { note: "Budget à décider" })).toBeNull();
    expect(move("started", "delivered")).toContain("note");
    expect(move("started", "delivered", { ref: "marketing_post:12" })).toBeNull();
    expect(move("started", "delivered", { hasDeliverable: true })).toBeNull();
  });

  it("reopens a delivered mission unless EBOS validated it", () => {
    expect(nextStatuses("delivered", "rejected")).toEqual(["started", "closed"]);
    expect(nextStatuses("delivered", "pending")).toEqual(["started", "closed"]);
    expect(nextStatuses("delivered", "validated")).toEqual(["closed"]);
  });

  it("keeps personal data, keys and private links out of what EBOS reads", () => {
    const bad = ["demandé par awa@example.com", "appeler le +237 600 00 00 00", `clé ${["sk", "live", "a1B2".repeat(5)].join("_")}`, "https://example.com/doc?token=abc", "http://example.com/doc", "x".repeat(501)];
    for (const text of bad) expect(outgoingProblem(text), text).not.toBeNull();
    for (const text of ["Post n°12 programmé le 22/12", "https://www.example.com/blog/article", "marketing_post:12"]) expect(outgoingProblem(text), text).toBeNull();
    expect(move("started", "blocked", { note: "Attente de awa@example.com" })).toContain("e-mail");
  });
});

describe("Ben's day", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  const why = (status: string, dueOn: string, verdict = "pending") => queueReason({ status, dueOn, verdict }, now);

  it("shows what is new, due within three days, late, or refused by EBOS, and nothing else", () => {
    expect(why("received", "2026-12-31")).toBe("new");
    expect(why("started", "2026-12-31")).toBeNull();
    expect(why("started", "2026-12-26")).toBe("due");
    expect(why("blocked", "2026-12-23")).toBe("due");
    expect(why("started", "2026-12-22")).toBe("late");
    expect(why("received", "2026-12-22")).toBe("late");
    expect(why("delivered", "2026-12-01")).toBeNull();
    expect(why("delivered", "2026-12-01", "rejected")).toBe("rejected");
    for (const done of ["closed", "cancelled"]) expect(why(done, "2026-12-01", "rejected")).toBeNull();
  });
});

describe("what EBOS reads back", () => {
  const at = new Date("2026-12-22T08:30:00.123Z");
  const event = (id: number, name: string, extra: Partial<MissionRow["events"][number]> = {}) => ({ id, event: name, fromStatus: null, toStatus: null, kind: null, ref: null, note: null, at, ...extra });
  const mission: MissionRow = {
    actionId: "act-2026w52-cissp-01",
    objectiveId: "cissp.paid_seats_per_cohort",
    status: "blocked",
    dueOn: "2026-12-27",
    verdict: "rejected",
    verdictRef: "decision:1#refus",
    verdictAt: at,
    events: [
      event(1, "received", { toStatus: "received" }),
      event(2, "blocked", { fromStatus: "received", toStatus: "blocked", note: "Budget à décider" }),
      event(3, "deliverable", { fromStatus: "blocked", toStatus: "blocked", kind: "post", ref: "marketing_post:12", note: "Brouillon" }),
    ],
  };

  it("conforms to product-action-account.v1", () => {
    const account = missionsAccount({ brandId: "cissp", planId: PLAN, missions: [mission] }, at);
    expect(schemaProblems(schema, account)).toEqual([]);
    expect(account.generated_at).toBe("2026-12-22T08:30:00Z");
    expect(schemaProblems(schema, missionsAccount({ brandId: "ia", planId: PLAN, missions: [] }, at))).toEqual([]);
    // The checker itself sees a wrong document.
    expect(schemaProblems(schema, { ...account, actor: "ben" })).toEqual(["$.actor: additional"]);
    expect(schemaProblems(schema, { ...account, generated_at: at.toISOString() })).toEqual(["$.generated_at: pattern"]);
  });

  it("gives the blocking reason Ben wrote, not an agent's later note, and nothing once it moves on", () => {
    expect(blockedReasonOf(mission)).toBe("Budget à décider");
    expect(blockedReasonOf({ ...mission, status: "started" })).toBeNull();
    expect(deliverablesOf(mission.events)).toEqual([{ kind: "post", ref: "marketing_post:12", note: "Brouillon", at: "2026-12-22T08:30:00Z" }]);
  });
});
