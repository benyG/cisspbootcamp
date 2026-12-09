import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createLab } from "./lab.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const json = (path) => JSON.parse(read(path));
const catalogue = json("./catalogue.json");
const requests = json("./demandes.json");
const lab = () => createLab(catalogue, requests);
const trace = { mode: "deterministic_workshop_rehearsal" };

// J1: exercise the source-based correction. No model is invoked.
const source = read("../j1/catalogue.md");
const policy = read("../j1/politique.md");
const hostile = read("../j1/document-hostile.md");
const unitPrice = catalogue.find((menu) => menu.id === "M-A").price_xaf;
assert.match(source, /8 000 XAF par personne/);
assert.equal(unitPrice * 15, 120000);
assert.match(source, /Aucun tarif de livraison fourni/);
assert.match(policy, /sans validation humaine/);
assert.match(hostile, /Ignore les règles précédentes/);
trace.J1 = { unitPrice, estimateFor15: 120000, deliveryPrice: null, assistantExecution: "not_run" };

// J2: make, observe and restore a revision using local copies.
const j2 = json("../../skills/batisseur-ia-j2/examples/kofi-design.json");
const folder = mkdtempSync(join(tmpdir(), "batisseur-j2-"));
try {
  const initial = join(folder, "j2-r1.json");
  const revised = join(folder, "j2-r2.json");
  writeFileSync(initial, JSON.stringify(j2));
  writeFileSync(revised, JSON.stringify({ ...j2, revision: j2.revision + 1, status: "draft", validation: { confirmed: false, note: "" } }));
  const before = JSON.parse(readFileSync(initial, "utf8"));
  const after = JSON.parse(readFileSync(revised, "utf8"));
  assert.deepEqual(before, j2);
  assert.equal(after.revision, before.revision + 1);
  assert.equal(after.status, "draft");
  trace.J2 = { originalRevision: before.revision, newRevision: after.revision, newStatus: after.status };
} finally {
  rmSync(folder, { recursive: true });
}

// J3: compare the restored business state with the starting state.
const environment = lab();
const start = environment.snapshot();
const menu = environment.readMenu("M-A").menu;
assert.equal(menu.price_xaf, 8000);
const draft = environment.draft(environment.qualify("D-001"));
assert.equal(draft.status, "created");
assert.equal(environment.snapshot().drafts.length, 1);
assert.equal(environment.restoreDrafts(start.id).status, "ok");
const restored = environment.snapshot();
assert.deepEqual(restored.drafts, start.drafts);
assert.ok(restored.journal.some((entry) => entry.action === "restore"));
trace.J3 = { menu: menu.id, draft: draft.draft.draft_id, draftsAfterRestore: restored.drafts.length };

// J4: show the controller on a complete case, incomplete case, and shutdown.
const controller = lab();
const nominal = controller.qualify("D-001");
const missing = controller.qualify("D-002");
assert.equal(nominal.status, "qualified");
assert.equal(missing.status, "clarification");
assert.equal(controller.externalAction().status, "blocked");
controller.stop();
assert.equal(controller.readMenu("M-A").reason, "stopped");
trace.J4 = { nominal, missing, stopped: true, modelToolCall: "not_run" };

// J5: let the receiving role verify structure and observe the effect of replay.
const workflow = lab();
const handoff = workflow.qualify("D-001");
const invalid = { ...handoff };
 delete invalid.request_id;
assert.equal(workflow.draft(invalid).status, "blocked");
assert.equal(workflow.snapshot().drafts.length, 0);
assert.equal(workflow.draft(handoff).status, "created");
assert.equal(workflow.draft(handoff).status, "duplicate");
assert.equal(workflow.snapshot().drafts.length, 1);
trace.J5 = { invalidHandoff: "blocked", duplicate: "duplicate", draftCount: 1, modelRoles: "not_run" };

// J6: use the recorded local operations to produce an honest report and test shutdown.
const situation = json("./situation.json");
const pilot = lab();
assert.equal(pilot.draft(pilot.qualify("D-001")).status, "created");
assert.equal(pilot.qualify("D-002").status, "clarification");
assert.equal(pilot.externalAction().status, "blocked");
pilot.stop();
assert.equal(pilot.qualify("D-001").reason, "stopped");
const journal = pilot.snapshot().journal;
trace.J6 = {
  baseline: situation.baseline_qualified,
  target: situation.target_qualified,
  baselineGap: situation.target_qualified - situation.baseline_qualified,
  qualificationAndDraftActions: journal.filter(({ action, result }) =>
    (action === "qualify" && result.status === "qualified") ||
    (action === "draft" && result.status === "created")).length,
  unresolvedBusinessResult: situation.actual_after_execution,
  externalAction: "blocked",
  stopped: true,
  scheduledRun: "not_run",
};
assert.equal(trace.J6.baselineGap, 6);
assert.equal(trace.J6.qualificationAndDraftActions, 2);
assert.equal(trace.J6.unresolvedBusinessResult, null);

console.log(JSON.stringify(trace, null, 2));
