import { type Scene, type Storyboard, sceneSchema, storyboardSchema } from "./storyboard";

/**
 * « Audit et correction » (Ben, 11/12): ChatGPT reads the words of an
 * animation against the criteria the brand set for its communications
 * (lib/marketing/instructions.ts, the storyboard and staging rules) and
 * rewrites what would not hold the viewer's interest. Only the words
 * change: the plans, their order, durations, clips and staging stay as
 * Ben mounted them. Pure; the call itself is in ai.ts.
 */

export const AUDIT_CRITERIA = [
  { key: "autonome", label: "Compris sans le post", rule: "Quelqu'un qui découvre la vidéo en passant, sans avoir lu le post ni connaître la marque, comprend de quoi il s'agit. Pas de sigle isolé ni de terme interne sans situation." },
  { key: "accroche", label: "Accroche concrète", rule: "La première scène donne un repère concret (un métier, une scène, une décision ou une conséquence) lisible en une seconde, et fait sentir pourquoi ça concerne ce public. Pas d'« Et si… ? » vague ni d'abstraction." },
  { key: "valeur", label: "Donner avant de demander", rule: "La vidéo apporte une idée utile avant l'appel à l'action : une explication, un exemple de travail, un avant/après ou un critère de décision." },
  { key: "montrer", label: "Montrer plutôt que dire", rule: "L'idée se voit (objet concret, état, choix, transformation) au lieu d'être affirmée ; les textes décrivent ce qu'on voit, pas des qualificatifs." },
  { key: "progression", label: "Chaque plan apporte du neuf", rule: "Une information n'apparaît qu'une fois : aucun texte, titre ou réplique ne revient d'un plan à l'autre, chaque plan fait découvrir quelque chose. La voix ne relit pas le texte à l'écran." },
  { key: "sans_son", label: "Lisible sans le son", rule: "Le texte à l'écran se suffit à lui-même, même sans son ni fond vidéo ; il est très court et se lit en une seconde." },
  { key: "offre", label: "L'offre nommée et reliée", rule: "La formation ou le service est nommé avant ou dans la scène finale, et relié à la situation montrée : ce que le spectateur pourra apprendre, construire ou faire." },
  { key: "cta", label: "Un seul appel à l'action", rule: "La dernière scène est une question au spectateur, avec ses mots à lui, qui relie l'histoire à sa situation ; elle ne décrit jamais la page ni le formulaire (pas de durée, pas de nombre de questions, pas de « découvrez »). Bouton : un verbe d'action court." },
  { key: "honnetete", label: "Honnêteté", rule: "Uniquement les faits fournis : aucun chiffre inventé (réussite, salaires, nombre d'élèves), aucun témoignage, aucune promesse de résultat ; les cas montrés sont fictifs et génériques." },
  { key: "ton", label: "Ton de la marque", rule: "Français naturel, vouvoiement, pas d'emoji, ni peur ni moquerie (on rit d'une situation, jamais d'une personne) ; la ligne éditoriale est respectée (convictions, à éviter)." },
] as const;

export type AuditKey = (typeof AUDIT_CRITERIA)[number]["key"];

/** The fields whose words the audit may rewrite (the url and the figures' structure stay). */
const WORD_FIELDS = ["text", "keyword", "value", "label", "title", "items", "caption", "heading", "rows", "button"] as const;
type WordField = (typeof WORD_FIELDS)[number];

export type CorrectedScene = { [K in WordField]: K extends "items" | "rows" ? string[] : string } & { index: number; voice: string; why?: string };

/** The ten criteria in four groups, each scored before and after the correction (Ben, 11/12). */
export const AUDIT_GROUPS = [
  { key: "clarte", label: "Accroche et clarté", criteria: ["autonome", "accroche", "sans_son"] },
  { key: "valeur", label: "Valeur et démonstration", criteria: ["valeur", "montrer", "progression"] },
  { key: "action", label: "Offre et appel à l'action", criteria: ["offre", "cta"] },
  { key: "confiance", label: "Confiance et ton", criteria: ["honnetete", "ton"] },
] as const satisfies ReadonlyArray<{ key: string; label: string; criteria: readonly AuditKey[] }>;

export type AuditResult = {
  before: number;
  after: number;
  verdict: string;
  groups: Array<{ key: string; label: string; before: number; after: number; note: string }>;
  /** Each corrected plan and why, in one line. */
  plans: Array<{ index: number; why: string }>;
  storyboard: Storyboard;
  changed: number;
};

const score = (what: string) => ({ type: "integer", description: `Note de 0 à 10 ${what}.` });

export const AUDIT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["before", "after", "verdict", "groups", "scenes"],
  properties: {
    before: score("de la version d'origine : sa capacité à susciter un fort intérêt et à faire agir"),
    after: score("de la version corrigée (égale à before si rien n'est corrigé)"),
    verdict: { type: "string", description: "Une phrase pour Ben : ce qui freinait, ce que la correction change." },
    groups: {
      type: "array",
      description: "Les quatre groupes de critères, une fois chacun.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "before", "after", "note"],
        properties: { key: { type: "string", enum: AUDIT_GROUPS.map((g) => g.key) }, before: score("avant"), after: score("après"), note: { type: "string", description: "Quelques mots : le constat principal." } },
      },
    },
    scenes: {
      type: "array",
      description: "Seulement les plans corrigés (index = numéro du plan), avec tous leurs mots dans leur nouvelle version ; [] si rien n'est à corriger.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["index", "why", ...WORD_FIELDS, "voice"],
        properties: {
          index: { type: "integer" },
          why: { type: "string", description: "Pourquoi ce plan est réécrit, en quelques mots." },
          ...Object.fromEntries(WORD_FIELDS.map((f) => [f, f === "items" || f === "rows" ? { type: "array", items: { type: "string" } } : { type: "string" }])),
          voice: { type: "string", description: "La phrase de la voix off sur ce plan ; \"\" s'il n'y en a pas." },
        },
      },
    },
  },
} as const;

/** The storyboard as the model reads it: one block per plan, its type and its words. */
export function auditBrief(storyboard: Storyboard): string {
  return storyboard.scenes.map((scene, i) => {
    const s = scene as Record<string, unknown>;
    const words = WORD_FIELDS.filter((f) => f in s && (Array.isArray(s[f]) ? (s[f] as unknown[]).length : String(s[f] ?? "").trim()))
      .map((f) => `  ${f} : ${Array.isArray(s[f]) ? (s[f] as string[]).join(" | ") : String(s[f])}`);
    const extra = [scene.beat?.see && `  ce qu'on doit voir : ${scene.beat.see}`, scene.beat?.action && `  à l'image : ${scene.beat.action}`, scene.audio?.line && `  voix : ${scene.audio.line}`, scene.audio?.silence && "  (temps sans voix)"].filter(Boolean);
    return [`Plan ${i} — ${scene.type}, ${scene.seconds} s`, ...words, ...extra].join("\n");
  }).join("\n");
}

/**
 * Puts the corrected words on the plans, field by field. A plan whose new
 * words break its limits keeps its old ones; the whole storyboard must stay
 * valid, otherwise nothing changes.
 */
export function applyCorrections(storyboard: Storyboard, corrected: ReadonlyArray<Partial<CorrectedScene>>): { storyboard: Storyboard; changed: number; applied: number[] } {
  const applied: number[] = [];
  const scenes = storyboard.scenes.map((scene, i): Scene => {
    const fix = corrected.find((c) => c.index === i);
    if (!fix) return scene;
    const next: Record<string, unknown> = { ...scene };
    for (const f of WORD_FIELDS) {
      if (!(f in scene)) continue;
      const v = fix[f];
      if (Array.isArray(v) ? v.length : typeof v === "string" && v.trim()) next[f] = Array.isArray(v) ? v.map((x) => x.trim()) : (v as string).trim();
    }
    const voice = fix.voice?.trim();
    if (voice && !scene.audio?.silence) next.audio = { line: voice, silence: false };
    const parsed = sceneSchema.safeParse(next);
    if (!parsed.success) return scene;
    if (JSON.stringify(parsed.data) !== JSON.stringify(sceneSchema.parse(scene))) applied.push(i);
    return parsed.data;
  });
  const whole = storyboardSchema.safeParse({ ...storyboard, scenes });
  return whole.success ? { storyboard: whole.data, changed: applied.length, applied } : { storyboard, changed: 0, applied: [] };
}
