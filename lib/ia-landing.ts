/**
 * Copy of the Bâtisseur IA landing page (Ben, 05/11, from the validated
 * prototype): what a participant writes and learns each journée, the day's
 * timetable, what our own site runs alone as proof (Ben, 08/11: the
 * autonomous business), the questions people ask. Facts only.
 */

/** Per journée, beside JOURNEES (lib/ia-days.ts): a tab label and what the participant knows afterwards. */
export const DAY_DEMO: ReadonlyArray<{ short: string; skills: readonly string[]; outcome: string; text: string }> = [
  { short: "Comprendre l’IA", text: "Comprenez les modèles, le contexte, le RAG, les skills, les agents et les connecteurs. Appliquez ces composantes à votre projet sur des documents autorisés ou fictifs.", skills: ["Organiser vos ressources", "Vérifier une réponse et sa source", "Créer une méthode réutilisable"], outcome: "Un assistant documentaire, une première skill et une preuve de test." },
  { short: "Concevoir le processus", text: "Choisissez un processus prioritaire, fixez une cible mesurable et dessinez le fonctionnement actuel puis le fonctionnement souhaité.", skills: ["Cartographier vos processus métiers", "Choisir entre humain, code, assistance IA et agent", "Valider les décisions et les limites"], outcome: "Un dossier de conception réutilisable en J3." },
  { short: "Structurer vos ressources", text: "Organisez les données, les connaissances et les outils utiles. Vérifiez les permissions, l’interface et le retour arrière avec des données de test.", skills: ["Identifier les sources de référence", "Définir les droits et les sorties des outils", "Tester et restaurer"], outcome: "Un catalogue de ressources, des accès définis et une intégration éprouvée en bac à sable." },
  { short: "Construire un agent", text: "Construisez un agent pour une mission précise, comme qualifier une demande ou retrouver une procédure. Testez les réponses, les actions permises et les refus.", skills: ["Cadrer la mission et les outils", "Observer un appel d’outil", "Tester les erreurs et l’arrêt"], outcome: "Un agent en bac à sable, son contrat et ses cas de test." },
  { short: "Coordonner les agents", text: "Reliez deux rôles spécialisés avec des échanges vérifiables. Apprenez à diagnostiquer un échec et à rejouer une étape sans double effet.", skills: ["Définir les responsabilités", "Contrôler le transfert", "Diagnostiquer et reprendre"], outcome: "Un transfert testé entre deux rôles et une preuve de reprise." },
  { short: "Piloter votre système", text: "Transformez un objectif en plan d’action et de communication. Coordonnez les actions autorisées, mesurez les écarts et proposez des ajustements.", skills: ["Comparer des stratégies", "Configurer une routine supervisée", "Produire un rapport et vérifier l’arrêt"], outcome: "Un cycle opérationnel de test, ses preuves et une feuille de route pour les 30 jours de suivi." },
];

/** Two fictitious projects illustrate the same workflow in different settings. */
export const EXAMPLES = {
  kofi: {
    tab: "Kofi · traiteur",
    note: "Kofi Traiteur est un exemple fictif.",
    prompts: [
      "Vérifie le prix dans le catalogue. Cite la source et signale ce qui manque.",
      "Décris le traitement des demandes et propose un indicateur de délai.",
      "Repère les champs nécessaires et teste la lecture du catalogue.",
      "Pour chaque demande, vérifie les informations et prépare un brouillon sans l’envoyer.",
      "Transmets les données vérifiées. Si le dossier existe déjà, reprends-le sans doublon.",
      "Compare les délais de test à la cible. Explique l’écart et propose un ajustement.",
    ],
    steps: [
      ["J1 · Sources", "Prix repéré dans le catalogue", "Source citée"],
      ["J2 · Processus", "Qualifier et traiter les demandes", "Délai à mesurer"],
      ["J3 · Données et accès", "Catalogue consultable", "Lecture seule"],
      ["J4 · Agent", "Brouillon de devis prêt", "À valider"],
      ["J5 · Coordination", "Demande répétée reconnue", "Brouillon repris"],
      ["J6 · Pilotage", "Délai comparé à la cible", "Ajustement proposé"],
    ],
  },
  support: {
    tab: "Service support · interne",
    note: "Le service support est un exemple fictif.",
    prompts: [
      "Retrouve la procédure applicable et indique ce que la documentation ne couvre pas.",
      "Cartographie le tri des tickets et propose une mesure du délai de première réponse.",
      "Sur des tickets fictifs, définis les droits de lecture et vérifie la source de la procédure.",
      "Classe cette demande, prépare une réponse sourcée et escalade si la procédure manque.",
      "Prépare la reprise d’un ticket interrompu et vérifie qu’il n’est pas traité deux fois.",
      "Compare le délai à la cible de la semaine et propose une amélioration à faire valider.",
    ],
    steps: [
      ["J1 · Sources", "Procédure de réinitialisation", "Source citée"],
      ["J2 · Processus", "Trier et traiter un ticket", "Délai à mesurer"],
      ["J3 · Données et accès", "Base documentaire accessible", "Lecture seule"],
      ["J4 · Agent", "Réponse à un ticket fictif", "À relire"],
      ["J5 · Coordination", "Ticket interrompu repris", "Sans doublon"],
      ["J6 · Pilotage", "Délai comparé à la cible", "Ajustement proposé"],
    ],
  },
} as const;
export type ExampleKey = keyof typeof EXAMPLES;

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
  { q: "Je n’ai pas encore d’entreprise.", a: "Venez avec une idée, une activité, votre travail, un projet associatif ou personnel. Vous pouvez commencer avec des documents et données de test." },
  { q: "Je ne sais pas coder.", a: "C’est prévu. Vous décrivez le besoin en français et vérifiez le résultat. Vous pouvez commencer avec un processus simple et des données de test. Une séance d’accueil d’une heure installe tout avec vous avant la J1 si besoin." },
  { q: "Construisez-vous le système pour moi ?", a: "Non : vous construisez votre projet avec l’accompagnement de l’équipe. L’objectif est de savoir le tester, le corriger et le faire évoluer. La maturité finale dépend du périmètre choisi." },
  { q: "J’utilise déjà ChatGPT ou Claude. Est-ce utile ?", a: "Oui si vous souhaitez aller au-delà des échanges ponctuels : concevoir des agents, connecter des outils, structurer des données et automatiser des processus." },
  { q: "Mon projet sera-t-il entièrement terminé en six journées ?", a: "Le parcours vise une réalisation démontrable et des compétences réutilisables. Le périmètre, la complexité et votre progression déterminent ce qui sera prêt ; les 30 jours de suivi servent à poursuivre la feuille de route." },
  { q: "Quels frais faut-il prévoir en plus ?", a: "Les abonnements et services tiers nécessaires à votre projet sont distincts du prix de formation. Les estimations figurent dans le détail tarifaire, et dépendent de vos usages." },
  { q: "Je ne suis pas libre tous les week-ends.", a: "Vous entrez par une J1, puis vous choisissez vos J2 à J6 parmi les samedis et dimanches suivants." },
];
