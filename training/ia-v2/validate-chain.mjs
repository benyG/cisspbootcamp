import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const days = [2, 3, 4, 5, 6];
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

export function validateChain(chain) {
  if (chain.length !== days.length) throw new Error("J2 à J6 sont requis");

  const known = new Set();
  const revisions = new Map();
  for (const [index, day] of days.entries()) {
    const dossier = chain[index];
    if (dossier.day !== day || dossier.schema_version !== "1.0" ||
        dossier.project_id !== chain[0].project_id || !Number.isInteger(dossier.revision) ||
        dossier.revision < 1 || dossier.status !== "validated" ||
        !dossier.validation.confirmed || !dossier.validation.note.trim() ||
        !dossier.decisions.some((decision) => decision.status === "approved") ||
        dossier.decisions.some((decision) => decision.status === "proposed")) {
      throw new Error(`J${day} : conception incomplète ou non validée`);
    }

    const upstreamDays = new Set(dossier.upstream.map((entry) => entry.day));
    if (dossier.upstream.length !== revisions.size || upstreamDays.size !== revisions.size ||
        dossier.upstream.some((entry) => revisions.get(entry.day) !== entry.revision)) {
      throw new Error(`J${day} : révisions amont absentes ou obsolètes`);
    }

    const sections = Object.values(dossier.payload);
    if (sections.some((section) => !Array.isArray(section) || section.length === 0)) {
      throw new Error(`J${day} : rubrique métier vide`);
    }
    const items = sections.flat();
    for (const item of items) {
      if (known.has(item.id)) throw new Error(`J${day} : identifiant dupliqué ${item.id}`);
      known.add(item.id);
    }
    for (const item of items) {
      for (const reference of item.references) {
        if (!known.has(reference)) throw new Error(`J${day} : référence introuvable ${reference}`);
      }
    }
    for (const evidence of dossier.evidence) {
      if (evidence.status !== "not_run" && (!evidence.observation.trim() || !evidence.reference.trim())) {
        throw new Error(`J${day} : preuve sans observation ou référence`);
      }
    }
    revisions.set(day, dossier.revision);
  }
  return true;
}

function checkExamples() {
  const readExamples = (name) => days.map((day) => readJson(
    join(import.meta.dirname, "skills", `batisseur-ia-j${day}`, "examples", `${name}-design.json`),
  ));
  const kofi = readExamples("kofi");
  const cases = [
    ["révision J2 obsolète", (chain) => chain[0].revision++],
    ["référence inconnue", (chain) => chain[1].payload.resources[0].references.push("P-999")],
    ["dossier non validé", (chain) => { chain[0].status = "draft"; }],
    ["identifiant dupliqué", (chain) => { chain[1].payload.resources[0].id = "P-001"; }],
    ["preuve sans observation", (chain) => { chain[2].evidence[0].status = "passed"; }],
    ["projet différent", (chain) => { chain[3].project_id = "other"; }],
    ["jour amont manquant", (chain) => chain[4].upstream.pop()],
    ["J6 absent", (chain) => chain.pop()],
  ];
  assert.equal(validateChain(kofi), true);
  console.log("OK chaîne Kofi");
  for (const [name, modify] of cases) {
    const chain = structuredClone(kofi);
    modify(chain);
    assert.throws(() => validateChain(chain), name);
    console.log("OK", name);
  }
  assert.equal(validateChain(readExamples("support")), true);
  console.log("OK chaîne support interne");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const exportDir = process.argv[2];
  if (exportDir) {
    const chain = days.map((day) => readJson(join(exportDir, `j${day}.json`)));
    validateChain(chain);
    console.log("OK chaîne des dossiers J2 à J6");
  } else {
    checkExamples();
  }
}
