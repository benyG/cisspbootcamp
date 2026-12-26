/**
 * How a video opens (Ben, 26/12: « est-ce qu'on utilise une seule recette ? »).
 * One recipe, a familiar situation, opened every video. The writer now writes
 * several openings of the same story, each with another technique, among the
 * ones the brand's latest videos did not use; the fresh eye (film.ts), who
 * discovers the video, says which one makes him stay. All of it in the calls
 * already made for the story: no call is added. Pure. Tested in
 * tests/video-openings.test.ts.
 */
export const OPENINGS = {
  suspense: { label: "Suspense", how: "quelque chose va se jouer ou manque : on voit l'enjeu tout de suite, l'issue n'arrive que plus tard dans la vidéo." },
  surprise: { label: "Surprise", how: "un fait ou une image qui contredit ce que tout le monde croit, tiré des faits fournis ou du bon sens." },
  emotion: { label: "Émotion", how: "un instant humain fort, montré sur un visage ou un geste : soulagement, gêne, fierté, doute, colère." },
  dilemma: { label: "Dilemme", how: "deux choix qui coûtent chacun quelque chose, et il faut trancher maintenant." },
  mistake: { label: "Erreur", how: "une erreur courante, montrée au moment où quelqu'un la commet, sans dire encore pourquoi c'en est une." },
  result: { label: "Résultat d'abord", how: "la fin en premier : le résultat obtenu, puis la question de savoir comment on y est arrivé." },
  question: { label: "Question", how: "une question précise, posée à celui qui regarde, dont il croit connaître la réponse. Jamais « Saviez-vous que » ni « Et si »." },
  action: { label: "En pleine action", how: "on arrive au milieu d'un geste déjà commencé, sans présentation ni contexte." },
  figure: { label: "Chiffre", how: "un chiffre qui étonne, mot pour mot dans les faits fournis ; à écarter s'ils n'en contiennent aucun." },
  situation: { label: "Situation familière", how: "une scène du quotidien que tout le monde reconnaît, où un détail cloche dès la première seconde." },
} as const;
export type OpeningKey = keyof typeof OPENINGS;
export const OPENING_KEYS = Object.keys(OPENINGS) as [OpeningKey, ...OpeningKey[]];

export const isOpening = (v: unknown): v is OpeningKey => typeof v === "string" && v in OPENINGS;

/** Openings written for one story. */
export const OPENINGS_WRITTEN = 3;
/** The latest videos of a brand whose technique is not offered again. */
export const OPENINGS_REST = 3;

/** The techniques a new story may use: all but the ones of the brand's latest videos. `keep`: the one of the story being taken again. Pure. */
export function freshOpenings(recent: readonly OpeningKey[], keep?: OpeningKey): OpeningKey[] {
  const resting = new Set(recent.slice(0, OPENINGS_REST));
  return OPENING_KEYS.filter((k) => k === keep || !resting.has(k));
}

/** The techniques shared out between the proposals of a same subject, so that no two of them open alike. Pure. */
export function sharedOpenings(open: readonly OpeningKey[], proposals: number): OpeningKey[][] {
  return Array.from({ length: proposals }, (_, p) => open.filter((_, i) => i % proposals === p));
}

/** What the writer is told of the openings. Pure. */
export function openingRules(open: readonly OpeningKey[], silent: boolean): string {
  const count = Math.min(OPENINGS_WRITTEN, open.length);
  return [
    `L'ACCROCHE décide si l'on reste. Écris ${count} ouvertures différentes du même récit (openings), chacune avec une autre technique de cette liste, celles qui servent le mieux ce sujet, la plus forte en premier :`,
    ...open.map((k) => `- ${k} (${OPENINGS[k].label}) : ${OPENINGS[k].how}`),
    `Chaque ouverture est le premier plan de la vidéo, trois secondes environ. Dès ${silent ? "les premiers mots à l'écran" : "la première phrase, dix mots environ"}, une vraie tension : on veut savoir la suite. Pas de bonjour, pas de nom de marque, pas de titre qui annonce le sujet, pas de généralité. Quelque chose bouge ou change à l'image dès la première image. Ce que l'ouverture promet, la vidéo le donne.`,
    "plans commence au deuxième plan, et ce deuxième plan doit suivre naturellement chacune des ouvertures.",
    "La tension vient du sujet lui-même : aucun chiffre qui n'est pas fourni, aucune fausse alerte, aucune menace gonflée, aucun faux témoignage. Une ouverture que la marque s'interdit ne s'écrit pas.",
  ].join("\n");
}
