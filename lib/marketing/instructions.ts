/**
 * The Studio's writing instructions and the subject sheet (Ben, 30/11): the
 * sheet replaces the old title / hook / why idea, and these rules replace the
 * earlier prompts' guidance on topics and post structure. Honesty, the tracked
 * link and the art direction stay in lib/marketing/ai.ts. Pure, tested.
 */

/** What a subject sheet holds, in the order the model writes it. */
export type TopicSheet = {
  /** Who it is for, and the situation in which they recognise themselves. */
  audience: string;
  /** The opening scene, and the question, difficulty or decision it brings out. */
  opening: string;
  /** The one idea the reader should keep. */
  mainIdea: string;
  /** The offer that fits the subject, and why this audience would care. */
  offer: string;
  /** The main commercial call to action: what the reader does or finds after the click. */
  cta: string;
};

export const SHEET_FIELDS = [
  { key: "audience", label: "Public visé et situation", hint: "Qui est concerné, et dans quelle situation il se reconnaît." },
  { key: "opening", label: "Scène d’ouverture", hint: "La scène du début, et la question, la difficulté ou la décision qu’elle fait apparaître." },
  { key: "mainIdea", label: "Idée à retenir", hint: "La seule idée que le lecteur doit garder." },
  { key: "offer", label: "Offre et pourquoi elle l’intéresse", hint: "L’offre qui correspond au sujet, et la raison pour laquelle ce public la voudrait." },
  { key: "cta", label: "Appel à l’action", hint: "Ce que le lecteur pourra faire ou trouver après avoir cliqué." },
] as const satisfies ReadonlyArray<{ key: keyof TopicSheet; label: string; hint: string }>;

export const EMPTY_SHEET: TopicSheet = { audience: "", opening: "", mainIdea: "", offer: "", cta: "" };

export const sheetIsEmpty = (s: Partial<TopicSheet> | null | undefined): boolean => !s || SHEET_FIELDS.every((f) => !s[f.key]?.trim());

/** The sheet as the writer reads it. Empty fields are left out; nothing at all gives null. */
export function sheetForModel(s: Partial<TopicSheet> | null | undefined): string | null {
  if (sheetIsEmpty(s)) return null;
  return ["FICHE DU SUJET (à suivre : c'est la matière du post) :", ...SHEET_FIELDS.filter((f) => s?.[f.key]?.trim()).map((f) => `- ${f.label} : ${s![f.key]!.trim()}`)].join("\n");
}

/** How a subject is proposed: a sheet with enough matter to write a concrete post. */
export const TOPIC_SHEET_RULES = `Chaque sujet est une fiche complète, qui donne assez de matière pour écrire un post concret :
- le public visé et la situation dans laquelle il peut se reconnaître ;
- la scène d'ouverture, et la question, la difficulté ou la décision qu'elle fait apparaître ;
- l'idée principale que le lecteur doit retenir ;
- l'offre qui correspond au sujet et la raison pour laquelle elle intéresserait ce public ;
- le canal, le format, l'appel à l'action commercial principal et la destination du lien.
Varie les secteurs, les situations et les formats d'un sujet à l'autre. Une scène précise vaut mieux qu'un thème vague.`;

/** How a post is written, for every programme. */
export const POST_WRITING_RULES = `Comment tu écris un post :
1. Accroche dès le départ : ouvre sur un détail concret, une conséquence inattendue ou une décision qui donne envie de lire la suite. Le lecteur doit reconnaître le sujet dès les premières lignes.
2. Pose brièvement le décor : qui est concerné, ce qui se passe, ce qui est en jeu.
3. Développe une idée utile : explique comment quelque chose fonctionne, montre un avant/après ou une façon de raisonner sur la situation.
4. Nomme l'offre dans le corps du post : dis à ce lecteur ce qu'il pourrait apprendre, construire ou améliorer grâce à la formation ou au service.
5. Termine par un appel à l'action commercial explicite et le lien de suivi : dis ce que le lecteur pourra faire ou trouver après avoir cliqué.
Une question précise peut ouvrir la discussion dans le corps du post ; l'appel commercial reste la dernière action. Évite les questions génériques, les quiz forcés et toute promesse de réponse dans une prochaine publication si elle n'est pas prévue.
Les trois variantes changent la façon de traiter le sujet (par exemple un récit court, une démonstration avant/après, une explication pratique) ; l'offre et la destination du lien restent les mêmes.
Adapte le traitement au canal : sur LinkedIn, développe le raisonnement ; sur WhatsApp, va vite à l'essentiel et facilite la lecture sur téléphone ; en vidéo courte, montre ou raconte la situation concrète dès l'ouverture.
Utilise les informations vérifiées de l'offre. Les cas fictifs se présentent comme des exemples.`;

/** Bâtisseur IA: who it speaks to and how. */
export const IA_WRITING_RULES = `Pour le Bâtisseur IA :
- Chaque post s'adresse à un public précis parmi les personnes qui préparent leur lancement, celles qui améliorent une activité existante et les décideurs en entreprise ; alterne entre ces publics et choisis des situations adaptées à la taille et au stade de l'activité.
- Écris pour des lecteurs qui peuvent n'avoir aucun bagage technique : explique ce qu'ils pourraient construire, en quoi cela faciliterait le travail et quelles décisions resteraient sous leur contrôle.
- Une seule offre par post. Formation individuelle : invite à découvrir la formation ou à s'inscrire. Formation d'équipe ou accompagnement d'un processus : invite à demander un devis, en précisant si l'entreprise achète une formation pour ses équipes ou une prestation de mise en œuvre.`;

/** CISSP Bootcamp: what the post must show. */
export const CISSP_WRITING_RULES = `Pour le CISSP Bootcamp :
- Rends la cybersécurité explicite dès l'accroche. Fais voir l'expertise par le raisonnement derrière une décision : qu'est-ce qu'il faut protéger ? qu'est-ce qui peut mal se passer ? qui décide ? quel compromis examiner ? Explique les termes techniques qui aident le lecteur à comprendre.
- Relie le sujet à une étape de carrière ou à une compétence précise travaillée au bootcamp.
- Si le lien mène à l'analyse de profil, présente-la comme le moyen d'évaluer sa situation ; s'il mène à la page de la cohorte, montre ce que le lecteur gagnerait à rejoindre le bootcamp.`;
