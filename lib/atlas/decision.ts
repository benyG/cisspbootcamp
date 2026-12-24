import type { DecisionModel } from "./types";
import { fr } from "./typography";

/**
 * One request, judged by six access models. Pure, tested
 * (tests/atlas.test.ts): the page replays the same request under
 * each model so the difference is seen, not only read.
 */
export type Level = 0 | 1 | 2;
export const LEVELS = ["Public", "Interne", "Confidentiel"] as const;

export type Person = { id: string; name: string; role: string; service: string; clearance: Level; knows: string[] };
export type Resource = { id: string; name: string; service: string; label: Level; owner: string; category: string };
export type Request = { person: string; resource: string; shared: boolean; night: boolean; managed: boolean };
export type Verdict = { outcome: "ouvert" | "preuve" | "ferme"; why: string };

export const PEOPLE: Person[] = [
  { id: "awa", name: "Awa", role: "Médecin-conseil", service: "Médical", clearance: 2, knows: ["sante"] },
  { id: "idriss", name: "Idriss", role: "Comptable", service: "Finances", clearance: 2, knows: ["comptes"] },
  { id: "sena", name: "Sena", role: "Stagiaire", service: "Médical", clearance: 1, knows: [] },
];

export const RESOURCES: Resource[] = [
  { id: "dossier", name: "Un dossier médical", service: "Médical", label: 2, owner: "awa", category: "sante" },
  { id: "comptes", name: "Les comptes du mois", service: "Finances", label: 2, owner: "idriss", category: "comptes" },
  { id: "planning", name: "Le planning du service", service: "Médical", label: 1, owner: "awa", category: "" },
];

/** What each role may read. */
const ROLES: Record<string, string[]> = { "Médecin-conseil": ["dossier", "planning"], Comptable: ["comptes"], Stagiaire: ["planning"] };

export const MODEL_NAMES: Record<DecisionModel, string> = { dac: "DAC", mac: "MAC", rbac: "RBAC", rubac: "RuBAC", abac: "ABAC", radac: "RAdAC" };
export const MODEL_ORDER: DecisionModel[] = ["dac", "mac", "rbac", "rubac", "abac", "radac"];

/** The settings each model looks at; the page dims the others. */
export const MODEL_READS: Record<DecisionModel, (keyof Request)[]> = {
  dac: ["person", "resource", "shared"],
  mac: ["person", "resource"],
  rbac: ["person", "resource"],
  rubac: ["night"],
  abac: ["person", "resource", "night", "managed"],
  radac: ["person", "resource", "night", "managed"],
};

const open = (why: string): Verdict => ({ outcome: "ouvert", why });
const closed = (why: string): Verdict => ({ outcome: "ferme", why });

function judge(model: DecisionModel, request: Request): Verdict {
  const p = PEOPLE.find((x) => x.id === request.person)!;
  const r = RESOURCES.find((x) => x.id === request.resource)!;
  const owner = PEOPLE.find((x) => x.id === r.owner)!;
  switch (model) {
    case "dac":
      if (r.owner === p.id) return open(`${p.name} est propriétaire.`);
      return request.shared ? open(`${owner.name}, propriétaire, a ajouté ${p.name} à la liste.`) : closed(`${owner.name}, propriétaire, n’a pas ajouté ${p.name} à la liste.`);
    case "mac":
      if (p.clearance < r.label) return closed(`Habilitation « ${LEVELS[p.clearance]} », document « ${LEVELS[r.label]} ».`);
      if (r.category && !p.knows.includes(r.category)) return closed("L’habilitation suffit, mais il manque le besoin d’en connaître.");
      return open(r.category ? "L’habilitation et le besoin d’en connaître correspondent." : "L’habilitation suffit : ce document n’a pas de catégorie particulière.");
    case "rbac":
      return ROLES[p.role].includes(r.id) ? open(`Le rôle « ${p.role} » contient ce droit.`) : closed(`Le rôle « ${p.role} » ne contient pas ce droit.`);
    case "rubac":
      return request.night ? closed("Règle pour tous : fermé la nuit.") : open("Règle pour tous : ouvert le jour. L’identité n’est pas regardée.");
    case "abac": {
      const missing = [
        p.service !== r.service && "le service ne correspond pas",
        p.clearance < r.label && "le niveau est trop bas",
        !request.managed && "l’appareil n’est pas géré",
        request.night && "l’heure est hors plage",
      ].filter(Boolean);
      return missing.length ? closed(`Condition non remplie : ${missing.join(", ")}.`) : open("Service, niveau, appareil et heure : tout correspond.");
    }
    case "radac": {
      // The right must exist first; the risk then says how much proof is needed.
      if (!ROLES[p.role].includes(r.id)) return closed("Aucun droit de départ : le risque n’a pas à être calculé.");
      const risk = r.label + (request.night ? 2 : 0) + (request.managed ? 0 : 2);
      if (risk >= 5) return closed(`Risque ${risk} sur 6 : trop élevé, l’accès est coupé et signalé.`);
      if (risk >= 3) return { outcome: "preuve", why: `Risque ${risk} sur 6 : une preuve de plus est demandée.` };
      return open(`Risque ${risk} sur 6 : accès direct.`);
    }
  }
}

export const decide = (model: DecisionModel, request: Request): Verdict => fr(judge(model, request));
