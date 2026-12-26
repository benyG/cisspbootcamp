/**
 * Lifting the general stop (26/12/2026). Everything that fell due while the
 * platform was stopped would leave at the next pass, old reminders and old
 * posts together. Instead, it is set aside at the moment of lifting: marked
 * as handled, never sent, and listed for Ben in Garde-fous. Pure:
 * lib/restart-server.ts reads and marks.
 */
export const RESTART_KEY = "restart-review";

export const HELD_KINDS = {
  posts: { label: "Publications", what: "Leur jour est passé : donnez-leur un nouveau jour." },
  bookings: { label: "Rappels de la veille d’un appel", what: "Le rappel d’une heure avant partira normalement." },
  results: { label: "Relances après une analyse", what: "À écrire vous-même si le prospect vous intéresse." },
  playbooks: { label: "E-mails de playbooks", what: "Prospects à qui un playbook aurait écrit." },
  balances: { label: "Rappels de solde", what: "Second versement à rappeler vous-même." },
  evaluations: { label: "Relances d’évaluation", what: "Participants qui n’ont pas terminé leur test." },
  iaDays: { label: "Rappels des journées Bâtisseur IA", what: "Journée demain : prévenez les participants." },
} as const;
export type HeldKind = keyof typeof HELD_KINDS;

export type HeldItem = { kind: HeldKind; label: string; href: string };
export type RestartReview = { stoppedAt: string | null; liftedAt: string; items: HeldItem[] };

/** The journal's mark of a message that was due and never left; the senders read it as already handled. */
export const heldType = (type: string): string => `${type}_held`;
export const sentOrHeld = (type: string): { in: string[] } => ({ in: [type, heldType(type)] });

export function readRestart(raw: unknown): RestartReview | null {
  const r = raw as RestartReview | null;
  return r && typeof r === "object" && typeof r.liftedAt === "string" && Array.isArray(r.items) ? { ...r, items: r.items.filter((i) => i && i.kind in HELD_KINDS) } : null;
}

const HOUR_MS = 3_600_000;
/** Whether a moment fell while everything was stopped. An unknown start counts as « since always ». Pure. */
export function fellDuringStop(at: Date, stoppedAt: Date | null, now: Date): boolean {
  return at.getTime() <= now.getTime() && (!stoppedAt || at.getTime() >= stoppedAt.getTime() - HOUR_MS);
}
