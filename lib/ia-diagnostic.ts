/**
 * Bâtisseur IA autonomy diagnostic (Ben, 03/11/2026; reframed 08/11 on the
 * autonomous business: where the business stands, and the first tasks to examine, for an existing activity or a project). Pure and rule-based,
 * like the CISSP scanner: no AI, no promised gain. Ben tunes the constants
 * below. No zod here: the questionnaire imports these labels in the browser
 * (validation lives in lib/ia-diagnostic-schema.ts).
 */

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

export type IaDiagnosis = {
  autonomy: AutonomyLevel;
  project: boolean;
  ready: boolean;
  hoursPhrase: string;
  priorities: Array<{ code: TaskCode; title: string; how: string }>;
  toolsNote: string;
};

/** The result: the autonomy level, ready or to prepare, the first tasks to examine, where to start from. */
export function diagnose(answers: IaAnswers): IaDiagnosis {
  const order = Object.keys(TASKS) as TaskCode[];
  const picked = order.filter((code) => answers.tasks.includes(code)).slice(0, PRIORITY_COUNT);
  return {
    autonomy: autonomyLevel(answers),
    project: answers.activity === "produit",
    ready: Number(answers.ease) >= READY_EASE,
    hoursPhrase: HOURS_PHRASE[answers.hours],
    priorities: picked.map((code) => ({ code, title: TASKS[code].title, how: TASKS[code].how })),
    toolsNote: TOOLS_NOTE[answers.tools],
  };
}

/** One line for Ben: "TPE · 5 à 10 h par semaine · … · aisance 2/4 (séance d’accueil)". */
export function diagnosisSummary(answers: IaAnswers): string {
  const d = diagnose(answers);
  return [ACTIVITIES[answers.activity].split(" :")[0], `${d.hoursPhrase} par semaine`, answers.tasks.map((t) => TASKS[t].label.toLowerCase()).join(", "), `outils : ${TOOLS[answers.tools]}`, `aisance ${answers.ease}/4 (${d.ready ? "démarrage direct" : "séance d’accueil"})`, `autonomie : ${AUTONOMY[d.autonomy].label}`].join(" · ");
}
