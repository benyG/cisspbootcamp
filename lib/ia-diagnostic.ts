/**
 * Bâtisseur IA autonomy diagnostic (Ben, 03/11/2026; reframed 08/11 on the
 * autonomous business: where the business stands, and the first tasks to examine, for an existing activity or a project). Pure and rule-based,
 * like the CISSP scanner: no AI, no promised gain. Ben tunes the constants
 * below. No zod here: the questionnaire imports these labels in the browser
 * (validation lives in lib/ia-diagnostic-schema.ts).
 */

/**
 * The three profiles of the formation (Ben, 22/12): the entrepreneur who
 * brings AI into a business, up to the autonomous business it started from;
 * the person who wants to perform better at work; the company that wants to
 * transform processes it already runs. The first question picks the way, the
 * next ones follow it. The support service (Bâtisseur IA Entreprises) is
 * another offer, with its own diagnostic and a quote. Never "votre vie".
 */
export const PATHS = {
  entreprise: { label: "Une entreprise plus autonome", hint: "Intégrer l’IA dans mon activité ou mon projet d’entreprise" },
  perso: { label: "Plus de performance dans mon travail", hint: "Mon métier, mes études, mes projets et activités personnels" },
  processus: { label: "De meilleurs processus dans mon entreprise", hint: "Transformer ce que mon équipe fait déjà" },
} as const;
export type IaPath = keyof typeof PATHS;

/** Computer ease (1 to 4) from which a person starts without the reinforced onboarding session. */
export const READY_EASE = 3;
/** How many automations the result puts forward. */
export const PRIORITY_COUNT = 3;

export const ACTIVITIES = {
  solo: "À votre compte : conseil, formation, coaching",
  tpe: "TPE : de 1 à 10 personnes",
  pme: "PME : plus de 10 personnes",
  produit: "Un projet d’entreprise, pas encore lancé",
} as const;

/**
 * The tasks that take time, in the order the result ranks them (most
 * effect on revenue first), with what the application does instead and the
 * journée where it is built.
 */
export const TASKS = {
  relance: { label: "Relancer les prospects", title: "Préparer les relances à vérifier", how: "Tester un brouillon à partir des demandes en attente avant tout envoi." },
  paiements: { label: "Suivre les paiements", title: "Repérer les paiements à vérifier", how: "Comparer un registre de test à une source de paiement autorisée." },
  devis: { label: "Faire les devis et les factures", title: "Préparer un devis vérifiable", how: "Vérifier la demande et la source des prix avant de proposer un brouillon." },
  rdv: { label: "Gérer les rendez-vous", title: "Préparer des créneaux à proposer", how: "Tester la recherche de créneaux sans enregistrer de rendez-vous réel." },
  chiffres: { label: "Préparer les chiffres du mois", title: "Produire un rapport à partir des chiffres utiles", how: "Choisir un indicateur, vérifier sa source et expliquer les écarts observés." },
  questions: { label: "Répondre aux mêmes questions", title: "Répondre aux questions à partir de vos documents", how: "Tester une réponse sourcée et signaler quand l’information manque." },
  seo: { label: "Être trouvé sur Google", title: "Prioriser les sujets de veille", how: "Comparer des observations sourcées puis proposer des actions à examiner." },
  reseaux: { label: "Publier sur les réseaux", title: "Préparer des publications à relire", how: "Proposer un contenu à partir de faits vérifiés et garder la décision de publier." },
  livraisons: { label: "Organiser production et livraisons", title: "Repérer les priorités de livraison", how: "Tester le suivi sur un planning fictif et remonter les contraintes non résolues." },
  administratif: { label: "Comptabilité et échéances", title: "Repérer les pièces et échéances à traiter", how: "Tester un classement à partir de pièces fictives et faire valider les exceptions." },
} as const;

export const HOURS = { "2": "Moins de 2 h", "5": "De 2 à 5 h", "10": "De 5 à 10 h", "11": "Plus de 10 h" } as const;
const HOURS_PHRASE: Record<keyof typeof HOURS, string> = { "2": "moins de 2 h", "5": "2 à 5 h", "10": "5 à 10 h", "11": "plus de 10 h" };

export const TOOLS = {
  excel: "Excel ou Google Sheets",
  whatsapp: "WhatsApp et un cahier",
  logiciel: "Un logiciel de gestion",
  rien: "Rien d’organisé",
} as const;
const TOOLS_NOTE: Record<keyof typeof TOOLS, string> = {
  excel: "Vous pouvez démarrer avec une copie fictive de votre tableau Excel ou Google Sheets et définir ce qu’il faudra vérifier avant tout transfert.",
  whatsapp: "Commencez par reconstituer quelques demandes fictives. Elles vous aideront à repérer les informations nécessaires sans partager de messages clients.",
  logiciel: "Repérez les données utiles et les droits disponibles dans votre logiciel. Une intégration réelle dépendra des possibilités et autorisations.",
  rien: "Créez un petit jeu de données fictives pour tester votre processus avant d’organiser les informations réelles.",
};

export const EASE = {
  "1": "J’ai besoin d’aide",
  "2": "Avec un tutoriel",
  "3": "Sans difficulté",
  "4": "Je dépanne les autres",
} as const;

export type IaAnswers = {
  /** Absent on answers saved before 22/12: the entrepreneur way. */
  path?: "entreprise" | "processus";
  activity: keyof typeof ACTIVITIES;
  tasks: Array<keyof typeof TASKS>;
  hours: keyof typeof HOURS;
  tools: keyof typeof TOOLS;
  ease: keyof typeof EASE;
};
export type TaskCode = keyof typeof TASKS;

/** Where the business stands today (Ben, 08/11): from the tools it runs on, or a project. */
export type AutonomyLevel = "project" | "manual" | "assisted";
export const AUTONOMY: Record<AutonomyLevel, { label: string; text: string }> = {
  project: { label: "Projet", text: "Choisissez un premier processus et testez-le sur des exemples avant de recevoir des demandes réelles." },
  manual: { label: "Manuel", text: "Repérez une tâche récurrente, puis choisissez les étapes que vous voulez assister et celles que vous voulez garder." },
  assisted: { label: "Assisté", text: "Appuyez-vous sur vos outils actuels pour définir ce qu’un système pourrait préparer ou vérifier selon vos règles." },
};

export function autonomyLevel(answers: Pick<IaAnswers, "activity" | "tools">): AutonomyLevel {
  if (answers.activity === "produit") return "project";
  return answers.tools === "logiciel" ? "assisted" : "manual";
}

/** The journée where the application of each task is built (lib/ia-landing.ts DAY_DEMO). */
const TASK_DAY: Record<TaskCode, number> = { relance: 4, paiements: 3, devis: 4, rdv: 4, chiffres: 6, questions: 1, seo: 6, reseaux: 6, livraisons: 5, administratif: 3 };

export type IaDiagnosis = {
  kind?: "entreprise" | "processus";
  autonomy: AutonomyLevel;
  project: boolean;
  ready: boolean;
  hoursPhrase: string;
  priorities: Array<{ code: TaskCode; title: string; how: string; day?: number }>;
  toolsNote: string;
};

/** The result: the autonomy level, ready or to prepare, the first tasks to examine, where to start from. */
export function diagnose(answers: IaAnswers): IaDiagnosis {
  const order = Object.keys(TASKS) as TaskCode[];
  const picked = order.filter((code) => answers.tasks.includes(code)).slice(0, PRIORITY_COUNT);
  return {
    kind: answers.path ?? "entreprise",
    autonomy: autonomyLevel(answers),
    project: answers.activity === "produit",
    ready: Number(answers.ease) >= READY_EASE,
    hoursPhrase: HOURS_PHRASE[answers.hours],
    priorities: picked.map((code) => ({ code, title: TASKS[code].title, how: TASKS[code].how, day: TASK_DAY[code] })),
    toolsNote: TOOLS_NOTE[answers.tools],
  };
}

/** One line for Ben: "TPE · 5 à 10 h par semaine · … · aisance 2/4 (séance d’accueil)". */
export function diagnosisSummary(answers: IaAnswers): string {
  const d = diagnose(answers);
  return [...(answers.path === "processus" ? ["Transformer ses processus"] : []), ACTIVITIES[answers.activity].split(" :")[0], `${d.hoursPhrase} par semaine`, answers.tasks.map((t) => TASKS[t].label.toLowerCase()).join(", "), `outils : ${TOOLS[answers.tools]}`, `aisance ${answers.ease}/4 (${d.ready ? "démarrage direct" : "séance d’accueil"})`, `autonomie : ${AUTONOMY[d.autonomy].label}`].join(" · ");
}

/* ---------- The second way: work and personal projects (Ben, 22/12) ---------- */

export const CONTEXTS = {
  travail: "Mon travail : salarié, fonctionnaire, enseignant…",
  independant: "Mon métier, à mon compte",
  etudes: "Mes études ou ma formation",
  projet: "Un projet personnel : association, création, écriture…",
} as const;

/** What the person would like the AI to do, most often asked first; each with what they build and the journée where. */
export const WISHES = {
  rediger: { label: "Rédiger plus vite : e-mails, rapports, comptes rendus", title: "Un assistant de rédaction à votre ton", how: "Il reprend vos modèles et vos consignes ; vous relisez avant d’envoyer.", day: 1 },
  documents: { label: "Retrouver une information dans mes documents", title: "Un assistant qui répond à partir de vos documents", how: "Chaque réponse cite sa source, et il dit quand l’information manque.", day: 1 },
  supports: { label: "Préparer des présentations et des supports", title: "Une méthode réutilisable pour vos supports", how: "Vous décrivez une fois la structure et le style ; l’IA prépare, vous ajustez.", day: 1 },
  apprendre: { label: "Apprendre ou réviser plus efficacement", title: "Un tuteur qui vous interroge sur vos cours", how: "Il pose des questions à partir de vos documents et explique vos erreurs.", day: 1 },
  chiffres: { label: "Analyser des chiffres ou des tableaux", title: "Un rapport qui se prépare à partir de vos données", how: "Vous choisissez l’indicateur ; l’IA vérifie la source et explique les écarts.", day: 6 },
  contenu: { label: "Créer du contenu : textes, vidéos, réseaux", title: "Un plan de publication et des brouillons à relire", how: "L’IA propose à partir de vos sujets ; vous gardez la décision de publier.", day: 6 },
  organiser: { label: "Organiser mes projets et mes échéances", title: "Un suivi qui prépare vos rappels et vos priorités", how: "Une routine supervisée vous résume ce qui avance et ce qui attend.", day: 6 },
  outil: { label: "Créer une petite application ou un site", title: "Une application simple, construite en décrivant ce que vous voulez", how: "Vous la décrivez en français, la testez et la faites évoluer.", day: 3 },
  repetitif: { label: "Confier une tâche répétitive", title: "Un agent qui prépare la tâche, vous validez", how: "Il agit selon vos règles, sur des exemples de test d’abord.", day: 4 },
} as const;
export type WishCode = keyof typeof WISHES;

export const AI_USE = {
  jamais: "Pas encore",
  parfois: "De temps en temps, ChatGPT ou autre",
  souvent: "Souvent, pour plusieurs tâches",
  automatise: "J’automatise déjà des choses",
} as const;

/** Where the person starts from, by their use of AI today: what the formation adds. */
export const START_POINT: Record<keyof typeof AI_USE, { label: string; text: string }> = {
  jamais: { label: "Premiers pas", text: "Vous partez de zéro, et c’est prévu : la J1 explique chaque notion sur un exemple concret." },
  parfois: { label: "Utilisateur", text: "Vous posez déjà des questions à l’IA. La formation vous apprend à lui confier un travail entier, avec vos documents et vos règles." },
  souvent: { label: "Utilisateur régulier", text: "Vous gagnez à passer des échanges ponctuels à des outils réutilisables, qui travaillent avec vos ressources." },
  automatise: { label: "Déjà bâtisseur", text: "Vous approfondissez : agents, connecteurs, tests et pilotage de ce que vous construisez." },
};

export type IaPersonalAnswers = {
  path: "perso";
  context: keyof typeof CONTEXTS;
  wishes: WishCode[];
  hours: keyof typeof HOURS;
  aiUse: keyof typeof AI_USE;
  ease: keyof typeof EASE;
};

export type IaPersonalDiagnosis = {
  kind: "perso";
  start: { label: string; text: string };
  ready: boolean;
  hoursPhrase: string;
  priorities: Array<{ code: WishCode; title: string; how: string; day: number }>;
};

export function diagnosePersonal(answers: IaPersonalAnswers): IaPersonalDiagnosis {
  const order = Object.keys(WISHES) as WishCode[];
  const picked = order.filter((code) => answers.wishes.includes(code)).slice(0, PRIORITY_COUNT);
  return {
    kind: "perso",
    start: START_POINT[answers.aiUse],
    ready: Number(answers.ease) >= READY_EASE,
    hoursPhrase: HOURS_PHRASE[answers.hours],
    priorities: picked.map((code) => ({ code, title: WISHES[code].title, how: WISHES[code].how, day: WISHES[code].day })),
  };
}

/** One line for Ben, like diagnosisSummary. */
export function personalSummary(answers: IaPersonalAnswers): string {
  const d = diagnosePersonal(answers);
  return [`Travail et projets personnels (${CONTEXTS[answers.context].split(" :")[0]})`, `${d.hoursPhrase} par semaine`, answers.wishes.map((w) => WISHES[w].label.split(" :")[0].toLowerCase()).join(", "), `IA aujourd’hui : ${AI_USE[answers.aiUse]}`, `aisance ${answers.ease}/4 (${d.ready ? "démarrage direct" : "séance d’accueil"})`].join(" · ");
}

/* ---------- What follows the result: the gain, then the course (Ben, 22/12) ---------- */

/** The course of the formation that fits each way (Ben, 22/12), with the gain it answers. Shared by the page and the e-mail. */
export const IA_COURSES = {
  entreprise: {
    gain: (first: string) => `Une activité qui ne repose plus entièrement sur vous. Vous voulez commencer par : ${first}. Le reste suit, selon vos règles.`,
    name: "Parcours entreprise autonome",
    text: "En six journées en direct, vous construisez ces outils sur votre propre activité, puis le système qui la fait gagner en autonomie, sous votre contrôle.",
  },
  perso: {
    gain: (first: string) => `Plus de résultats dans votre travail, avec moins de temps passé sur ce qui se répète. Vous voulez commencer par : ${first}.`,
    name: "Parcours performance professionnelle",
    text: "En six journées en direct, vous construisez ces outils sur vos propres documents et tâches, et vous apprenez à les faire évoluer seul.",
  },
  processus: {
    gain: (first: string) => `Des processus plus rapides et plus fiables, que votre équipe pilote. Vous voulez commencer par : ${first}.`,
    name: "Parcours transformation des processus",
    text: "En six journées en direct, vous, ou la personne qui porte le sujet dans votre équipe, transformez ces processus sur des cas de votre entreprise.",
  },
} as const;

/** Hours a week as declared → the same over a working year of 48 weeks: their own estimate, not a promised saving. */
const PER_YEAR: Record<string, string> = { "moins de 2 h": "jusqu’à 100 h", "2 à 5 h": "100 à 240 h", "5 à 10 h": "240 à 480 h", "plus de 10 h": "plus de 480 h" };

export const hoursPerYear = (hoursPhrase: string): string | undefined => PER_YEAR[hoursPhrase];

/** The first thing the person wants, as it reads inside a sentence. */
export const firstGoal = (d: { priorities: ReadonlyArray<{ title: string }> }): string => (d.priorities[0]?.title ?? "une première tâche").replace(/^./, (c) => c.toLowerCase());
