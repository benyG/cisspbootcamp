import type { ImageLayout } from "./image-look";
import type { MarketingKind } from "./plan";

/**
 * The brand templates of the generated visuals (Ben, 13/12/2026, validated
 * on the proposal board): three per brand, never shared. An agent draws one
 * at random; Ben picks one in the Studio or the blog editor. Pure.
 */

export const TEMPLATES = {
  cert: {
    nuit: { label: "A · Panneau nuit", hint: "Photo d’un côté, panneau bleu nuit de l’autre, filet vert." },
    carte: { label: "B · Carte blanche", hint: "Photo pleine, carte blanche à liseré vert." },
    clair: { label: "C · Fond vert clair", hint: "Fond vert clair, photo encadrée." },
  },
  ia: {
    plan: { label: "A · Plan de nuit", hint: "Fond bleu nuit quadrillé, étiquette ruban, photo encadrée de bleu plan." },
    fiche: { label: "B · Fiche de plan", hint: "Fond papier quadrillé, étiquette bleu plan, ruban jaune." },
    photo: { label: "C · Photo et ruban", hint: "Photo pleine fondue dans le bleu nuit, étiquette ruban." },
  },
} as const;

export type CertTemplate = keyof (typeof TEMPLATES)["cert"];
export type IaTemplate = keyof (typeof TEMPLATES)["ia"];
export type Template = CertTemplate | IaTemplate;

export function templatesOf(kind: MarketingKind): Template[] {
  return Object.keys(TEMPLATES[kind]) as Template[];
}

/** A template of that brand, or null: one brand never borrows another's. */
export function templateOf(kind: MarketingKind, value: unknown): Template | null {
  return typeof value === "string" && value in TEMPLATES[kind] ? (value as Template) : null;
}

/** An agent's choice: one of the brand's templates, at random (seeded, so a run is reproducible). */
export function pickTemplate(kind: MarketingKind, seed: number): Template {
  const list = templatesOf(kind);
  return list[Math.abs(Math.floor(seed)) % list.length]!;
}

/** Where the photograph must stay quiet for the text, per template (image-look.ts). */
export function zoneOf(template: Template): ImageLayout {
  return template === "carte" ? "card" : template === "photo" ? "bottom" : "card";
}
