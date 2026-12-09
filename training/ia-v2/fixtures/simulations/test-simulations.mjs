import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { validateChain } from "../../validate-chain.mjs";

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const profiles = ["a01", "c01", "e01", "i01", "s01"];

for (const profile of profiles) {
  test(`${profile} : cinq transmissions cohérentes, sans promesse d’exécution`, () => {
    const days = load(`./${profile}.json`);
    assert.equal(validateChain(days), true);
    for (const day of days) {
      assert.equal(day.project_id, `simulation-${profile}`);
      assert.equal(day.validation.note, "Confirmation dans le dialogue fictif uniquement.");
      assert.ok(day.evidence.length > 0);
      assert.ok(day.evidence.every((proof) =>
        proof.status === "not_run" && !proof.observation && !proof.reference));
    }
    const [design, environment, agent, workflow, report] = days.map((day) => day.payload);
    const interfaceChoice = design.architecture[0].details;
    assert.equal(interfaceChoice.requires_new_web_app, false);
    assert.equal(interfaceChoice.interface, environment.interfaces[0].description);
    assert.equal(environment.tools[0].details.access, "read_only");
    assert.equal(agent.agents[0].details.scope, "sandbox");
    assert.equal(agent.execution_plan[0].details.external_effects_authorized, false);
    assert.equal(workflow.handoffs[0].details.duplicate_effects, false);
    assert.equal(workflow.handoffs[0].details.external_send, false);
    assert.equal(workflow.recovery[0].details.uncertain_state, "escalate");
    assert.equal(report.analysis[0].details.production_observed, null);
    assert.equal(report.report[0].details.actual, null);
    assert.equal(report.execution_log[0].details.status, "not_run");
    assert.equal(report.communication_plan[0].details.send, false);
  });
}

test("C01 : un arbitrage absent empêche la transmission du brouillon contradictoire", () => {
  const days = load("./c01.json");
  const unresolved = load("./c01-draft-j2.json");
  assert.equal(unresolved.payload.objectives[0].details.target, 400);
  assert.equal(unresolved.validation.confirmed, false);
  assert.notEqual(unresolved.revision, days[0].revision);
  assert.throws(() => validateChain([unresolved, ...days.slice(1)]));
});

test("S01 : une source reconfirmée exige la révision J2 retenue par J3", () => {
  const days = load("./s01.json");
  assert.equal(days[2].payload.agents[0].details.workflow_rule, "Une formule calcule le total");
  days[1].upstream[0].revision = 1;
  assert.throws(() => validateChain(days));
});


test("J6 : distinguer un écart chiffré sur échantillon fictif et une mesure inconnue", () => {
  const known = load("./i01.json")[4].payload;
  assert.equal(known.objectives[0].details.baseline, 4);
  assert.equal(known.objectives[0].details.target, 10);
  assert.equal(known.analysis[0].details.sample_size, 10);
  assert.equal(known.analysis[0].details.gap, 6);
  assert.equal(known.report[0].details.actual, null);

  const unknown = load("./c01.json")[4].payload;
  assert.equal(unknown.objectives[0].details.baseline, null);
  assert.equal(unknown.analysis[0].details.gap, null);
  assert.equal(unknown.report[0].details.actual, null);
});
