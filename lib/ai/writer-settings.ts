import { z } from "zod";

/**
 * Which model writes the posts, the subject ideas, the follow-ups and the
 * animations. ChatGPT always (Ben, 08/12: communications with ChatGPT,
 * strategy with Claude); Ben picks the OpenAI model. The provider and
 * Claude model fields stay readable for old stored values, and are ignored.
 * Pure: how a stored value and the environment resolve into what a call
 * uses. Tested.
 */

export const WRITER_PROVIDERS = ["claude", "openai"] as const;
export type WriterProvider = (typeof WRITER_PROVIDERS)[number];

export const WRITER_LABEL: Record<WriterProvider, string> = { claude: "Claude (Anthropic)", openai: "ChatGPT (OpenAI)" };

/** The Claude models offered; the first is the default. */
export const CLAUDE_WRITER_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-opus-5", "claude-haiku-5-5"] as const;
export const DEFAULT_CLAUDE_MODEL = CLAUDE_WRITER_MODELS[0];

/** A model name as OpenAI writes it (gpt-…, o…): letters, digits and . _ : - only. */
export const OPENAI_MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,63}$/;

export const writerSettingsSchema = z.object({
  provider: z.enum(WRITER_PROVIDERS).default("openai"),
  claudeModel: z.enum(CLAUDE_WRITER_MODELS).default(DEFAULT_CLAUDE_MODEL),
  /** Empty: the OPENAI_MODEL variable decides. */
  openaiModel: z.string().trim().max(64).refine((v) => v === "" || OPENAI_MODEL_PATTERN.test(v), "Nom de modèle invalide").default(""),
});
export type WriterSettings = z.infer<typeof writerSettingsSchema>;

export const WRITER_KEY = "ai-writer";

/** A stored value (or nothing, or something unreadable) → settings: ChatGPT, the model of OPENAI_MODEL. */
export function resolveWriterSettings(raw: unknown): WriterSettings {
  const parsed = writerSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : writerSettingsSchema.parse({});
}

export type WriterChoice =
  | { ok: true; provider: "openai"; model: string }
  | { ok: false; error: string };

/** What a call uses: the provider, its model, or why it cannot run. `env` is process.env. */
export function chooseWriter(settings: WriterSettings, env: Record<string, string | undefined>): WriterChoice {
  // Communications are always written with ChatGPT (Ben, 08/12); a stored « claude » from before is ignored.
  if (!env.OPENAI_API_KEY) return { ok: false, error: "La clé OPENAI_API_KEY n'est pas configurée sur Vercel : les communications s'écrivent toujours avec ChatGPT, ajoutez la clé." };
  const model = settings.openaiModel || (env.OPENAI_MODEL ?? "").trim();
  if (!model) return { ok: false, error: "Aucun modèle ChatGPT choisi : indiquez-le dans le Studio, ou ajoutez la variable OPENAI_MODEL sur Vercel." };
  if (!OPENAI_MODEL_PATTERN.test(model)) return { ok: false, error: "Le nom du modèle ChatGPT n'est pas valide." };
  return { ok: true, provider: "openai", model };
}
