import type { Budget } from "@/lib/brands/charter";

/**
 * The studio's budget (mission 2, piste 13; Ben, 16/12): below a brand's
 * ceilings (2 $ a short video, 5 $ a long one, 25 $ a month by default,
 * set in its charter's profile), an agent spends without asking; above,
 * the call is refused and the agent says what it would cost. Ben's own
 * actions are his decision: recorded, never capped. Pure.
 */
export type SpendKind = "short" | "long";

/** Who acts: Ben in the admin, or an agent (MCP client, internal agent, the studio's own pipeline). */
export function isAgent(by: string): boolean {
  return /^(mcp:|team:|auto:|cron)/.test(by);
}

export function spendVerdict(input: { budget: Budget; kind: SpendKind; cost: number; videoSpent: number; monthSpent: number; by: string }): { ok: true } | { ok: false; reason: string } {
  if (!isAgent(input.by) || input.cost <= 0) return { ok: true };
  const perVideo = input.kind === "long" ? input.budget.long_usd : input.budget.short_usd;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  if (input.videoSpent + input.cost > perVideo) return { ok: false, reason: `Au-delà du budget par vidéo (${perVideo} $ ; déjà ${r2(input.videoSpent)} $, cette étape ${r2(input.cost)} $) : à faire valider par Ben.` };
  if (input.monthSpent + input.cost > input.budget.month_usd) return { ok: false, reason: `Au-delà du budget du mois (${input.budget.month_usd} $ ; déjà ${r2(input.monthSpent)} $, cette étape ${r2(input.cost)} $) : à faire valider par Ben.` };
  return { ok: true };
}

/** MiniMax's prices (pay as you go): a 6 s 768P plan, a picture, a million characters read. */
export const MEDIA_PRICES = { clip: 0.28, image: 0.0035, speechPerMillionChars: 100 } as const;

/** What reading a text aloud costs at MiniMax. Pure. */
export function speechCost(text: string): number {
  return Math.round((text.length / 1_000_000) * MEDIA_PRICES.speechPerMillionChars * 10_000) / 10_000;
}
