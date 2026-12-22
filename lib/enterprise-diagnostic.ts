import { FUNCTIONS, type FunctionKey, SIZES, type SizeKey } from "@/lib/enterprise";

/**
 * The diagnostic of the support service, Bâtisseur IA Entreprises (Ben,
 * 22/12): six questions that profile the company's needs, then the gain at
 * stake and what our team would put in place, then the request that leads
 * to the scoping call and the quote. Pure and rule-based: no AI, and no
 * promised saving; the hours are the company's own estimate.
 */

export const TEAM_HOURS = {
  "10": "Moins de 10 h",
  "30": "De 10 à 30 h",
  "80": "De 30 à 80 h",
  "81": "Plus de 80 h",
} as const;
export type TeamHours = keyof typeof TEAM_HOURS;
const TEAM_YEAR: Record<TeamHours, string> = { "10": "jusqu’à 480 h", "30": "480 à 1 440 h", "80": "1 440 à 3 840 h", "81": "plus de 3 840 h" };

export const SYSTEMS = {
  tableurs: "Des tableurs : Excel ou Google Sheets",
  messageries: "WhatsApp, e-mails et papier",
  logiciel: "Un logiciel de gestion, un ERP ou un CRM",
  plusieurs: "Plusieurs logiciels qui ne se parlent pas",
} as const;
export type SystemKey = keyof typeof SYSTEMS;

export const DATA_POLICY = {
  cloud: "Elles peuvent être traitées dans le cloud",
  etudier: "C’est à étudier avec nous",
  site: "Elles doivent rester chez nous",
} as const;
export type DataPolicy = keyof typeof DATA_POLICY;

export const TIMING = {
  vite: "Dans le mois",
  trimestre: "Dans les trois mois",
  info: "Je m’informe pour l’instant",
} as const;
export type Timing = keyof typeof TIMING;

/** What our team would put in place, per business function (lib/enterprise.ts FUNCTIONS). */
export const BUILDS: Record<FunctionKey, string> = {
  service: "Un agent qui répond aux demandes courantes à partir de vos documents, et passe la main à votre équipe quand il le faut.",
  ventes: "Les relances préparées chaque jour à partir de vos demandes en attente, que votre équipe valide avant envoi.",
  documents: "Les factures et documents préparés et classés, les exceptions signalées à la bonne personne.",
  paiements: "Les paiements rapprochés de vos factures, et les retards signalés avant qu’ils ne coûtent.",
  pilotage: "Un rapport chaque semaine qui sort vos chiffres utiles et explique les écarts.",
  inconnu: "Un cadrage de vos processus pour repérer où l’IA rapporte le plus chez vous, et par où commencer.",
};

export type EnterpriseAnswers = { size: SizeKey; functions: FunctionKey[]; hours: TeamHours; systems: SystemKey; data: DataPolicy; timing: Timing };

export type EnterpriseDiagnosis = {
  hoursWeek: string;
  hoursYear: string;
  builds: Array<{ code: FunctionKey; label: string; text: string }>;
  dataOnSite: boolean;
  systemsNote: string;
};

const SYSTEMS_NOTE: Record<SystemKey, string> = {
  tableurs: "Vos tableurs suffisent pour démarrer : nous partons d’une copie, puis nous décidons ensemble de ce qui doit être relié.",
  messageries: "Nous commençons par structurer les informations qui circulent aujourd’hui dans vos messageries, sans vous imposer de nouvel outil d’un coup.",
  logiciel: "Nous nous appuyons sur votre logiciel actuel, selon ce qu’il permet de lire et d’écrire, plutôt que de le remplacer.",
  plusieurs: "Relier vos logiciels entre eux fait souvent partie du gain : les ressaisies disparaissent.",
};

export function diagnoseEnterprise(a: EnterpriseAnswers): EnterpriseDiagnosis {
  const codes = (a.functions.length ? a.functions : ["inconnu"]) as FunctionKey[];
  return {
    hoursWeek: TEAM_HOURS[a.hours].toLowerCase(),
    hoursYear: TEAM_YEAR[a.hours],
    builds: codes.slice(0, 3).map((code) => ({ code, label: FUNCTIONS[code], text: BUILDS[code] })),
    dataOnSite: a.data === "site",
    systemsNote: SYSTEMS_NOTE[a.systems],
  };
}

/** The diagnostic in a few lines, put in the request's « enjeux » field so the person sees and can edit what we receive (600 characters at most). */
export function enterpriseSummary(a: EnterpriseAnswers): string {
  return [
    `Diagnostic : ${SIZES[a.size]}.`,
    `À améliorer : ${(a.functions.length ? a.functions : (["inconnu"] as FunctionKey[])).map((f) => FUNCTIONS[f]).join(", ")}.`,
    `Temps de l’équipe : ${TEAM_HOURS[a.hours].toLowerCase()} par semaine.`,
    `Outils : ${SYSTEMS[a.systems]}.`,
    `Données : ${DATA_POLICY[a.data]}.`,
    `Démarrage : ${TIMING[a.timing]}.`,
  ].join(" ").slice(0, 600);
}
