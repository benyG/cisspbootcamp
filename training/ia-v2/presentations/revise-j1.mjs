import { readFileSync, writeFileSync } from "node:fs";
import { pack, unpackStored } from "./render.mjs";

const [source, output] = process.argv.slice(2);
if (!source || !output) {
  throw new Error("Usage: node revise-j1.mjs source.pptx destination.pptx");
}

const members = unpackStored(readFileSync(source));
const updates = {
  "ppt/slides/slide14.xml": [
    ["Trois façons de déclencher le travail", "Du déclencheur à l’appel d’outil"],
    ["Une nouvelle demande arrive.", "Une nouvelle demande lance le traitement."],
    ["Lire le catalogue à la demande.", "Pendant le traitement, lire le catalogue."],
    ["Lancer une routine à une échéance.", "À l’heure prévue, lancer la routine configurée."],
  ],
  "ppt/notesSlides/notesSlide14.xml": [
    [
      "Expliquer que la planification est une capacité de l’environnement, pas une propriété automatique d’une skill.",
      "Faire classer trois cartes : ticket reçu et horaire sont deux déclencheurs ; lire le catalogue est une action pendant le traitement. Tracer déclencheur → action → contrôle. Vérifier que l’environnement planifie effectivement la routine avant d’attribuer ce comportement à l’installation.",
    ],
  ],
};

for (const [name, replacements] of Object.entries(updates)) {
  let xml = Buffer.from(members.get(name)).toString("utf8");
  for (const [before, after] of replacements) {
    if (xml.split(before).length !== 2) throw new Error(`Expected one occurrence of ${before} in ${name}`);
    xml = xml.replace(before, after);
  }
  members.set(name, Buffer.from(xml));
}
writeFileSync(output, pack(members));
