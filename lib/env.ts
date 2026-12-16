import { z } from "zod";

/**
 * Environment contract. Fails fast at boot rather than at the first query,
 * so a missing secret never surfaces as a mystery 500 in production.
 *
 * Only the variables needed by shipped features are required; the rest are
 * added as their step lands (see CLAUDE.md, ordre de développement).
 */
const schema = z.object({
  DATABASE_URL: z.string().url(),
  ADMIN_EMAIL: z.string().email(),
  AUTH_SECRET: z.string().min(1),
  AUTH_GOOGLE_ID: z.string().default(""),
  AUTH_GOOGLE_SECRET: z.string().default(""),
  /** TikTok Content Posting API (mission 2, piste 14): the app's client key and secret. */
  TIKTOK_CLIENT_KEY: z.string().default(""),
  TIKTOK_CLIENT_SECRET: z.string().default(""),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  /** 32 bytes, base64. Required once Google Calendar is connected. */
  GOOGLE_TOKEN_ENCRYPTION_KEY: z.string().default(""),
  CRON_SECRET: z.string().default(""),
  /**
   * SHA-256 (hex) of the token held by the external scheduler (Cloudflare Worker, scheduler/).
   * Only the hash lives here: the token itself is stored on the scheduler side and can be revoked alone.
   */
  CRON_EXTERNAL_SHA256: z.string().regex(/^[a-f0-9]{64}$/).or(z.literal("")).default(""),
  /** LinkedIn app (developer.linkedin.com), "Share on LinkedIn" product. */
  LINKEDIN_CLIENT_ID: z.string().default(""),
  LINKEDIN_CLIENT_SECRET: z.string().default(""),
  /** Posts API version, YYYYMM; LinkedIn retires versions after about a year. */
  LINKEDIN_API_VERSION: z.string().default("202608"),
  // Facebook Page and Instagram (lot 8): a Meta app, Facebook Login; the Page token is sealed in the database.
  META_APP_ID: z.string().default(""),
  META_APP_SECRET: z.string().default(""),
  META_GRAPH_VERSION: z.string().default("v26.0"),
  /** When Ben manages several Pages: the one to publish on (its id). Empty = the first one. */
  META_PAGE_ID: z.string().default(""),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Variables d'environnement invalides ou manquantes :\n${details}\n` +
        "Voir .env.example.",
    );
  }
  return parsed.data;
}

export const env = load();
