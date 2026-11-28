import Anthropic from "@anthropic-ai/sdk";

import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import type { MarketingKind } from "@/lib/marketing/plan";

import { MAX_SCENES, MAX_TOTAL_SECONDS, MIN_SCENES, type RawScene, SCENE_MAX_SECONDS, SCENE_MIN_SECONDS, SCENE_TYPES, type Storyboard, normalizeStoryboard } from "./storyboard";

/**
 * The storyboard of a motion-design video, written by Claude (Ben, 28/11).
 * Claude writes the words of each scene and picks the scene types; the
 * look is the app's. Same honesty rules as the Studio: facts only.
 */

const RULES = [
  "Tu écris le scénario d'une courte vidéo animée (motion design) : des textes et des éléments du produit qui apparaissent en mouvement, aux couleurs de la marque. Pas de personnes, pas de voix off : tout passe par le texte à l'écran, lisible en une seconde.",
  `Entre ${MIN_SCENES} et ${MAX_SCENES} scènes, ${SCENE_MIN_SECONDS} à ${SCENE_MAX_SECONDS} secondes chacune, ${MAX_TOTAL_SECONDS} secondes au plus en tout (15 à 25 secondes, c'est l'idéal).`,
  "Types de scène disponibles :",
  ...Object.entries(SCENE_TYPES).map(([k, v]) => `- ${k} : ${v}`),
  "La première scène est une accroche (hook) qui arrête le défilement. La dernière est toujours l'appel à l'action (cta), et une seule fois : sa phrase dit ce que la personne trouvera, son bouton est un verbe d'action court, son adresse est celle donnée.",
  "Champs : remplis seulement ceux du type de la scène, laisse les autres vides (\"\" ou []). hook et statement : text et keyword (le mot ou chiffre à mettre en vert, tiré de text). figure : value (12 caractères au plus, ex. « 15 jours ») et label. list : title et items (2 à 4 points courts). product : title, caption, heading (le titre de l'écran), rows (2 à 4 lignes de l'écran) et button. cta : text, button et url.",
  "Textes très courts : accroche 70 caractères au plus, points de liste 42, lignes d'écran 34. Français, vouvoiement, pas d'emoji.",
  "Honnêteté : n'utilise que les faits fournis. Aucun chiffre inventé (taux de réussite, salaires, nombre d'élèves), aucun témoignage, aucune promesse de résultat. Un chiffre (figure) vient des faits ou du programme (durée, nombre de journées, de domaines, de questions du test).",
  "Une scène product montre une page réelle du site, décrite dans les faits ou la destination (l'analyse de profil, le test, le diagnostic, la page de la formation, le programme des journées) : ses lignes décrivent ce qu'on y trouve vraiment, sans chiffres de personne réelle.",
].join("\n");

const IA_RULES = "Bâtisseur IA : parle au nom de l'équipe et d'ExamBoot, ne nomme jamais Ben ni un formateur ; aucun gain chiffré promis ; jamais de partenariat avec Anthropic. Pas de robots ni de jargon.";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "scenes"],
  properties: {
    title: { type: "string", description: "Nom court de la vidéo, pour Ben (3 à 7 mots)." },
    scenes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "seconds", "text", "keyword", "value", "label", "title", "items", "caption", "heading", "rows", "button", "url"],
        properties: {
          type: { type: "string", enum: Object.keys(SCENE_TYPES) },
          seconds: { type: "number" },
          text: { type: "string" },
          keyword: { type: "string" },
          value: { type: "string" },
          label: { type: "string" },
          title: { type: "string" },
          items: { type: "array", items: { type: "string" } },
          caption: { type: "string" },
          heading: { type: "string" },
          rows: { type: "array", items: { type: "string" } },
          button: { type: "string" },
          url: { type: "string" },
        },
      },
    },
  },
} as const;

export type StoryboardInput = {
  kind: MarketingKind;
  facts: string;
  /** Ben's editorial line, as editorialForModel writes it. */
  editorial?: string;
  /** The post the video goes with, when there is one. */
  post?: string;
  topic?: string;
  brief?: string;
  /** Where the call to action leads: what the page offers, and its display address. */
  destination: { forModel: string; url: string };
};

export async function writeStoryboard(input: StoryboardInput): Promise<{ ok: true; title: string; storyboard: Storyboard } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: "La clé ANTHROPIC_API_KEY n'est pas configurée sur le serveur." };
  const prompt = [
    input.editorial ?? null,
    "FAITS SUR L'OFFRE (seule source pour dates, places, prix et chiffres) :",
    input.facts,
    "",
    input.post ? `LE POST QUE LA VIDÉO ACCOMPAGNE (reprends son idée et son accroche, en plus court) :\n${input.post}` : null,
    input.topic ? `Sujet : ${input.topic}` : null,
    input.brief ? `Consigne de Ben : ${input.brief}` : null,
    `L'appel à l'action mène à : ${input.destination.forModel}. Adresse à afficher dans la scène cta : ${input.destination.url}`,
    "",
    "Écris le scénario.",
  ].filter((l): l is string => l !== null).join("\n");

  try {
    const gate = await aiBudgetGate("motion");
    if (!gate.ok) return gate;
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: MARKETING_MODEL,
      max_tokens: 6000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: input.kind === "ia" ? `${RULES}\n${IA_RULES}` : RULES, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: prompt }],
    });
    await recordAiUsage("motion", response);
    if (response.stop_reason === "refusal") return { ok: false, error: "Le modèle a refusé cette demande. Reformulez la consigne." };
    if (response.stop_reason === "max_tokens") return { ok: false, error: "Réponse coupée. Réessayez." };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
    const parsed = JSON.parse(text) as { title: string; scenes: RawScene[] };
    const storyboard = normalizeStoryboard(parsed.scenes ?? [], input.destination.url);
    if (!storyboard) return { ok: false, error: "Scénario inexploitable. Réessayez." };
    return { ok: true, title: (parsed.title || "Animation").trim().slice(0, 120), storyboard };
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error(`[motion] Claude API ${error.status}: ${error.message}`);
      return { ok: false, error: `Le service d'IA a répondu ${error.status}. Réessayez dans un instant.` };
    }
    console.error("[motion]", error);
    return { ok: false, error: "L'écriture du scénario a échoué. Réessayez." };
  }
}
