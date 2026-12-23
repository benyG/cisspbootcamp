import { z } from "zod";

/**
 * Which generator draws the photographs of the visuals (Ben, 19/12/2026):
 * MiniMax stays available and stays the default; OpenAI can be chosen in
 * Admin › Marketing › Studio, with the model name Ben types himself (only
 * he knows which models his OpenAI key may use). An empty model with OpenAI
 * means gpt-image-2.5-flare. Pure: how a stored value and the environment
 * resolve into what a call uses. Tested.
 */

export const IMAGE_PROVIDERS = ["minimax", "openai"] as const;
export type ImageProvider = (typeof IMAGE_PROVIDERS)[number];

export const IMAGE_PROVIDER_LABEL: Record<ImageProvider, string> = { minimax: "MiniMax", openai: "OpenAI (ChatGPT)" };

/** The OpenAI image model used when Ben leaves the field empty. */
export const DEFAULT_OPENAI_IMAGE_MODEL = "gpt-image-2.5-flare";

/** A model name as the providers write it: letters, digits and . _ : - only. */
export const IMAGE_MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,63}$/;

export const imageGeneratorSchema = z.object({
  provider: z.enum(IMAGE_PROVIDERS).default("minimax"),
  /** OpenAI only; empty: DEFAULT_OPENAI_IMAGE_MODEL. */
  openaiModel: z.string().trim().max(64).refine((v) => v === "" || IMAGE_MODEL_PATTERN.test(v), "Nom de modèle invalide").default(""),
});
export type ImageGeneratorSettings = z.infer<typeof imageGeneratorSchema>;

export const IMAGE_GENERATOR_KEY = "image-generator";

/** A stored value (or nothing, or something unreadable) → settings; nothing stored: MiniMax. */
export function resolveImageGenerator(raw: unknown): ImageGeneratorSettings {
  const parsed = imageGeneratorSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : imageGeneratorSchema.parse({});
}

export type ImageGeneratorChoice =
  | { ok: true; provider: "minimax" }
  | { ok: true; provider: "openai"; model: string }
  | { ok: false; provider: "openai"; error: string };

/** What a call uses, or why it cannot run. `env` is process.env. */
export function chooseImageGenerator(settings: ImageGeneratorSettings, env: Record<string, string | undefined>): ImageGeneratorChoice {
  if (settings.provider === "openai") {
    if (!env.OPENAI_API_KEY?.trim()) return { ok: false, provider: "openai", error: "La clé OPENAI_API_KEY n'est pas configurée sur Vercel : OpenAI ne peut pas générer l'image." };
    const model = settings.openaiModel.trim() || DEFAULT_OPENAI_IMAGE_MODEL;
    if (!IMAGE_MODEL_PATTERN.test(model)) return { ok: false, provider: "openai", error: "Le nom du modèle d'images OpenAI n'est pas valide." };
    return { ok: true, provider: "openai", model };
  }
  // MiniMax checks its own key (lib/minimax.ts) and says when it is missing.
  return { ok: true, provider: "minimax" };
}
