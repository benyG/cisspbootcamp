/**
 * Copy of the Bâtisseur IA landing page (Ben, 05/11, from the validated
 * prototype): what a participant writes and learns each journée, the day's
 * timetable, what our own site runs alone as proof (Ben, 08/11: the
 * autonomous business), the questions people ask. Facts only.
 */

/** Per journée, beside JOURNEES (lib/ia-days.ts): a tab label and what the participant knows afterwards. */
export const DAY_DEMO: ReadonlyArray<{ short: string; skills: readonly string[]; outcome: string; text: string }> = [
  { short: "Comprendre l’IA", text: "Comprenez les modèles, le contexte, le RAG, les skills, les agents et les connecteurs. Appliquez ces composantes à votre projet avec Claude Desktop.", skills: ["Comprendre les composantes d’une IA", "Organiser un projet et ses ressources", "Créer une méthode réutilisable"], outcome: "Un assistant connecté aux documents de votre projet et une première skill." },
  { short: "Poser les fondations", text: "Cartographiez vos processus, identifiez les opportunités d’automatisation et construisez vos premières fondations avec Claude Code, GitHub et Vercel.", skills: ["Cartographier vos processus métiers", "Cadrer Claude Code : mémoire, plan, secrets", "Publier une première page"], outcome: "La carte de vos processus, une première page en ligne et la mémoire de votre projet." },
  { short: "Structurer vos données", text: "Donnez une structure aux données utiles à votre projet, construisez des écrans et un tableau de bord, puis apprenez à tester et à revenir en arrière.", skills: ["Organiser les données de votre activité", "Construire une base, des écrans et des indicateurs", "Vérifier les changements et revenir en arrière"], outcome: "Un tableau de bord alimenté par vos données réelles ou de test, avec ses tests." },
  { short: "Construire vos agents", text: "Construisez un agent qui réalise une action clé de votre projet, par exemple un devis, une réservation ou une inscription. Si votre projet vend, étudiez également les paiements.", skills: ["Concevoir un agent qui agit", "Connecter des outils et, si pertinent, les paiements", "Définir ses règles, limites et cas de test"], outcome: "Un agent pour l’action clé de votre projet, avec ses règles et ses cas de test." },
  { short: "Spécialiser et intégrer", text: "Développez des agents spécialisés selon vos besoins et les interfaces pour travailler avec eux. Apprenez à lire les erreurs, analyser les journaux et tester les corrections.", skills: ["Spécialiser des agents selon votre activité", "Construire les interfaces utiles", "Diagnostiquer et réparer une erreur"], outcome: "Deux agents utiles à votre projet et un exercice de diagnostic et de réparation." },
  { short: "Piloter votre système", text: "Définissez des objectifs, des routines, des alertes et des rapports. Apprenez à superviser les agents, maîtriser leurs coûts et planifier les prochaines évolutions.", skills: ["Configurer des routines et indicateurs", "Encadrer les agents et leur budget", "Présenter votre projet et planifier la suite"], outcome: "La démonstration de votre projet, la carte de vos agents et une feuille de route pour les 30 jours de suivi." },
];

/**
 * The two example projects of the programme (Ben, 08/11: both audiences),
 * fictitious and said so: an existing workshop, a business that starts.
 * What each asks the AI, journée by journée (programme of 10/11).
 */
export type ExampleKey = "adjoa" | "kofi";
export const EXAMPLES: Record<ExampleKey, { tab: string; note: string; prompts: readonly string[] }> = {
  adjoa: {
    tab: "Adjoa · atelier existant",
    note: "Atelier Adjoa : activité existante, exemple fictif.",
    prompts: [
      "Lis mes tarifs et mes modèles, puis réponds aux questions de mes clientes comme je le ferais.",
      "Voici comment je reçois, mesure et livre une commande : dis-moi quoi automatiser d’abord, et mets mon atelier en ligne à mon nom de domaine.",
      "Ajoute mes clientes avec leurs mesures, l’état de chaque commande et le tableau de bord du mois.",
      "Quand une cliente demande un devis, prépare-le, encaisse l’acompte par Orange Money ou carte, et relance-la après trois jours sans réponse.",
      "Chaque semaine, propose-moi trois publications sur mes nouveaux modèles, avec leur image, et dis-moi ce que publient mes concurrentes.",
      "Chaque lundi, dis-moi si je suis en avance sur mes 20 commandes du mois et prépare les relances des clientes silencieuses.",
    ],
  },
  kofi: {
    tab: "Kofi · traiteur qui démarre",
    note: "Kofi Traiteur : entreprise qui démarre, exemple fictif.",
    prompts: [
      "À partir de mes menus et de mes prix, réponds aux demandes des entreprises comme je le ferais.",
      "Voici le circuit d’une commande, de la demande à la livraison : dis-moi quoi automatiser d’abord, et mets ma page en ligne.",
      "Ajoute mes clients, les commandes de la semaine, les quantités à acheter et le tableau de bord du mois.",
      "Prépare le devis en PDF, encaisse l’acompte par mobile money et relance l’entreprise qui n’a pas répondu.",
      "Chaque lundi, propose-moi le menu de la semaine en publication LinkedIn, avec sa photo, et dis-moi ce que proposent mes concurrents.",
      "Si je suis en retard sur mes 8 contrats du trimestre, propose-moi un plan de rattrapage et attends mon accord.",
    ],
  },
};

/**
 * A training day, in minutes from the start (10 h Montréal by default): 5 h
 * of teaching and 1 h of pause, as lib/ia-days.ts counts them. Validated by Ben (05/11).
 */
export const DAY_PLAN: ReadonlyArray<{ at: number; title: string; text: string; kind: "show" | "you" | "pause" | "review" }> = [
  { at: 0, title: "Démonstration", text: "L’étape du jour est construite en direct, sur un projet d’exemple.", kind: "show" },
  { at: 45, title: "Vous construisez", text: "Même étape, sur votre projet. On passe d’un écran à l’autre pour vous débloquer.", kind: "you" },
  { at: 150, title: "Pause", text: "1 heure.", kind: "pause" },
  { at: 210, title: "Vous construisez", text: "Vous terminez, vous testez, vous mettez en route.", kind: "you" },
  { at: 315, title: "Revue en groupe", text: "Chacun montre ce qui tourne. Ce qui bloque se règle ensemble.", kind: "review" },
];

/** What this site runs alone, and what it leaves to us (lots 2 to 8 of docs/PILOTAGE.md): facts only. */
export const SITE_RUNS: { alone: readonly string[]; ours: readonly string[] } = {
  alone: [
    "Suit chaque cohorte face à son objectif.",
    "Relance les paiements commencés.",
    "Prévient d’un retard, avec un plan de rattrapage.",
    "Écrit les publications et le rapport du lundi.",
  ],
  ours: ["Les prix et les dates.", "Chaque publication, relue.", "Les appels."],
};

/** The definition we quote (Ben, 08/11): Gartner's public article, paraphrased in French and linked. No forecast figure. */
export const GARTNER = {
  text: "Gartner la décrit comme une entreprise qui s’appuie sur une technologie capable d’apprendre pour décider, agir et créer de la valeur, en donnant plus d’autonomie aux machines et aux personnes.",
  source: "Gartner, « Autonomous Business Is Coming, Powered by AI »",
  url: "https://www.gartner.com/en/articles/what-is-autonomous-business",
} as const;

export const AUTONOMY_LEVELS: ReadonlyArray<{ name: string; text: string }> = [
  { name: "Manuel", text: "Vous réalisez les opérations vous-même." },
  { name: "Assisté", text: "L’IA prépare ou analyse ; vous validez." },
  { name: "Autonome", text: "Les systèmes exécutent des actions autorisées selon vos règles." },
];

export const IA_FAQ: ReadonlyArray<{ q: string; a: string }> = [
  { q: "Une entreprise sans humains ?", a: "Non. Vous définissez les objectifs, les permissions et les validations. Les processus adaptés peuvent gagner en autonomie, tandis que les décisions sensibles restent supervisées." },
  { q: "Je n’ai pas encore d’entreprise.", a: "Venez avec une idée, une activité, un projet associatif ou un besoin professionnel. Vous pouvez commencer avec des documents et données de test." },
  { q: "Je ne sais pas coder.", a: "C’est prévu. Vous décrivez en français, Claude Code écrit le code, vous vérifiez à l’écran. Une séance d’accueil d’une heure installe tout avec vous avant la J1 si besoin." },
  { q: "Construisez-vous le système pour moi ?", a: "Non : vous construisez votre projet avec l’accompagnement de l’équipe. L’objectif est de savoir le tester, le corriger et le faire évoluer. La maturité finale dépend du périmètre choisi." },
  { q: "J’utilise déjà ChatGPT ou Claude. Est-ce utile ?", a: "Oui si vous souhaitez aller au-delà des échanges ponctuels : concevoir des agents, connecter des outils, structurer des données et automatiser des processus." },
  { q: "Mon projet sera-t-il entièrement terminé en six journées ?", a: "Le parcours vise une réalisation démontrable et des compétences réutilisables. Le périmètre, la complexité et votre progression déterminent ce qui sera prêt ; les 30 jours de suivi servent à poursuivre la feuille de route." },
  { q: "Quels frais faut-il prévoir en plus ?", a: "Les abonnements et services tiers nécessaires à votre projet sont distincts du prix de formation. Les estimations figurent dans le détail tarifaire, et dépendent de vos usages." },
  { q: "Je ne suis pas libre tous les week-ends.", a: "Vous entrez par une J1, puis vous choisissez vos J2 à J6 parmi les samedis et dimanches suivants." },
];
