/**
 * The control tower (Ben, 08/12, lot 5c): one screen to see in ten seconds
 * where the autonomous loop stands, what it did on its own, what waits for
 * Ben, what it costs, what is broken, and how much autonomy each domain
 * has. Pure: how the journal reads as activity, and the autonomy ladder.
 * Tested.
 */

export type Activity = { written: number; parts: number; scheduled: number; ready: number; escalated: number; pilotRuns: number; reports: number };

/** What the system did on its own, from the journal rows of the period. */
export function activityOf(rows: ReadonlyArray<{ type: string; payload: unknown }>): Activity {
  const a: Activity = { written: 0, parts: 0, scheduled: 0, ready: 0, escalated: 0, pilotRuns: 0, reports: 0 };
  for (const { type, payload } of rows) {
    const p = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
    if (type === "cycle_written") a.written++;
    else if (type === "agent_task_moved") { if (p.to === "done") a.parts++; }
    else if (type === "cycle_autopublish") { if (p.decision === "scheduled") a.scheduled++; else if (p.decision === "ready") a.ready++; else a.escalated++; }
    else if (type === "pilot_run") a.pilotRuns++;
    else if (type === "cycle_closed") a.reports++;
  }
  return a;
}

/**
 * The domains whose autonomy Ben sets in one click, each from « off » to
 * « full ». The single place for it (audit, 10/12): a level is the domain's
 * mode and its guardrail switch together, so « off » here is off everywhere
 * and any other level switches the guardrail back on. The other pages show
 * the level and link here.
 */
export const DOMAINS = {
  content: { label: "Plan de la semaine", hint: "Les missions d’EBOS rangées par jour, avec les places à tenir par cohorte", guardrail: "cycle", levels: { off: "Arrêté", trial: "Essai (range et mesure, ne programme rien)", on: "Actif (les posts validés peuvent être programmés)" } },
  publish: { label: "Publication", hint: "Visuel produit ; LinkedIn, Facebook et Instagram programmés seuls, WhatsApp prêt à publier", guardrail: "autoPublish", levels: { off: "Arrêtée", on: "Active" } },
  pilot: { label: "Dispatcher", hint: "Répartit les missions d’EBOS, décide, rend compte ; chaque matin, le service du jour", guardrail: "pilot", levels: { off: "Arrêté", trial: "Essai (lecture seule)", on: "Actif" } },
  rhythm: { label: "Rythme de contenu (secours)", hint: "3 brouillons LinkedIn quand une cohorte publie peu ; se met en pause tant que le Copywriter est actif", guardrail: "content", levels: { off: "Arrêté", trial: "Essai (montre, n’écrit rien)", on: "Actif" } },
} as const;
export type Domain = keyof typeof DOMAINS;
export const DOMAIN_KEYS = Object.keys(DOMAINS) as Domain[];
export const isLevel = (domain: Domain, level: string): boolean => level in DOMAINS[domain].levels;

/**
 * What each domain really does: its mode, unless its guardrail switch is
 * off (then « off »).
 */
export function effectiveLevels(modes: Record<Domain, string>, off: readonly string[]): Record<Domain, string> {
  const out = { ...modes };
  for (const d of DOMAIN_KEYS) {
    const g = DOMAINS[d].guardrail;
    if (g && off.includes(g)) out[d] = "off";
  }
  return out;
}

/** How autonomous the loop is overall: the share of domains at their highest level (the fallback rhythm aside). */
export function autonomyScore(levels: Record<Domain, string>): number {
  const counted = DOMAIN_KEYS.filter((d) => d !== "rhythm");
  const top = counted.filter((d) => { const keys = Object.keys(DOMAINS[d].levels); return levels[d] === keys[keys.length - 1]; }).length;
  return Math.round((top / counted.length) * 100);
}
