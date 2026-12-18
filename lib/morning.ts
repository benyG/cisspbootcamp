/**
 * The morning e-mail (lot D): the day's to-do and yesterday in a few lines,
 * so Ben knows in ten seconds whether he needs to open the admin. Pure.
 * Since lot 7 it opens on the bulletin of the loop (lib/loop-health.ts).
 */

import type { QueueItem } from "./action-queue";
import { type BulletinLine, bulletinText, bulletinWorst } from "./loop-health";

/**
 * Queue kinds (lib/action-queue.ts) in Ben's words, singular / plural. Typed
 * on every kind (audit, 10/12): a new kind of the queue cannot be left out
 * of the morning e-mail without the build failing.
 */
export const TODO_LABELS: Record<QueueItem["kind"], [string, string]> = {
  mcp: ["demande de Claude à valider", "demandes de Claude à valider"],
  approval_locked: ["validation par code verrouillée après des codes faux", "validations par code verrouillées après des codes faux"],
  review: ["message de relance à valider", "messages de relance à valider"],
  call: ["appel aujourd’hui", "appels aujourd’hui"],
  payment: ["paiement à confirmer", "paiements à confirmer"],
  balance: ["solde à suivre", "soldes à suivre"],
  unfinished: ["inscription non finalisée", "inscriptions non finalisées"],
  followup: ["relance à faire", "relances à faire"],
  hot: ["nouveau lead chaud", "nouveaux leads chauds"],
  hold: ["place tenue", "places tenues"],
  campaign: ["étape de campagne", "étapes de campagne"],
  analyst: ["pari de l’analyste", "paris de l’analyste"],
  drafts: ["lot de brouillons", "lots de brouillons"],
  quote: ["demande de devis", "demandes de devis"],
  session: ["séance à suivre", "séances à suivre"],
  personal: ["plan de révision", "plans de révision"],
  replay: ["replay à publier", "replays à publier"],
  cycle: ["action du cycle de la semaine", "actions du cycle de la semaine"],
  ebos_mission: ["mission EBOS à suivre", "missions EBOS à suivre"],
  cycle_adjust: ["ajustement du cycle à décider", "ajustements du cycle à décider"],
  ready_post: ["publication prête à partir", "publications prêtes à partir"],
  enterprise: ["demande d’entreprise (IA)", "demandes d’entreprises (IA)"],
};

export type MorningInput = {
  now: Date;
  todo: Record<string, number>;
  yesterday: { leads: number; calls: number; payments: number; paidUsdCents: number };
  questions: number;
  deadlinesSoon: number;
  privacySoon: number;
  ai: { spentUsd: number; budgetUsd: number };
  stopped: boolean;
  appUrl: string;
  /** The loop, link by link (lot 7c). Optional: absent, the e-mail is as before. */
  bulletin?: BulletinLine[];
};

const usd = (cents: number) => `${(cents / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} USD`;
const n = (count: number, [one, many]: [string, string]) => `${count} ${count > 1 ? many : one}`;

/** Null on a quiet day: nothing to do, nothing happened. No e-mail then. */
export function morningDigest(i: MorningInput): { subject: string; text: string } | null {
  const todo = (Object.entries(TODO_LABELS) as Array<[string, [string, string]]>).filter(([k]) => (i.todo[k] ?? 0) > 0).map(([k, label]) => `• ${n(i.todo[k]!, label)}`);
  if (i.questions) todo.push(`• ${n(i.questions, ["question de visiteur", "questions de visiteurs"])}`);
  if (i.deadlinesSoon) todo.push(`• ${n(i.deadlinesSoon, ["échéance administrative dans 3 jours", "échéances administratives dans 3 jours"])}`);
  if (i.privacySoon) todo.push(`• ${n(i.privacySoon, ["demande sur les données à traiter", "demandes sur les données à traiter"])}`);
  const y = i.yesterday;
  const happened = y.leads + y.calls + y.payments > 0;
  const bulletin = i.bulletin ?? [];
  const worst = bulletinWorst(bulletin);
  // A loop that is broken is never a quiet day.
  if (!todo.length && !happened && !i.stopped && worst !== "fail" && worst !== "warn") return null;

  const base = i.appUrl.replace(/\/$/, "");
  const total = todo.length;
  const broken = bulletin.filter((l) => l.state === "fail").length;
  const subject = i.stopped
    ? "Ce matin : arrêt général en cours"
    : broken
      ? `Ce matin : boucle en panne (${broken} maillon${broken > 1 ? "s" : ""})${total ? `, ${total} point${total > 1 ? "s" : ""} à traiter` : ""}`
      : total ? `Ce matin : ${total} point${total > 1 ? "s" : ""} à traiter` : worst === "warn" ? "Ce matin : la boucle demande un coup d’œil" : "Ce matin : rien à traiter";
  const pct = i.ai.budgetUsd > 0 ? Math.round((i.ai.spentUsd / i.ai.budgetUsd) * 100) : 0;
  const text = [
    "Bonjour Ben,",
    "",
    ...(bulletin.length ? ["Santé de la boucle :", ...bulletinText(bulletin), ...(worst === "fail" || worst === "warn" ? [`Corriger : ${base}/admin/sante`] : []), ""] : []),
    ...(i.stopped ? ["L’arrêt général est en cours : aucun message automatique ne part.", ""] : []),
    ...(todo.length ? ["Aujourd’hui :", ...todo, ""] : ["Rien à traiter aujourd’hui.", ""]),
    `Hier : ${n(y.leads, ["nouveau lead", "nouveaux leads"])}, ${n(y.calls, ["appel réservé", "appels réservés"])}, ${n(y.payments, ["paiement", "paiements"])}${y.payments ? ` (${usd(y.paidUsdCents)})` : ""}.`,
    `Budget IA du mois : ${i.ai.spentUsd.toFixed(2)} USD sur ${i.ai.budgetUsd} USD (${pct} %).`,
    "",
    `Votre file d’actions : ${base}/admin`,
  ].join("\n");
  return { subject, text };
}

/** Sent once a day, from 6 a.m. UTC (6 h à Abidjan et Dakar, 7 h à Douala). */
export const MORNING_HOUR_UTC = 6;
export function morningDue(now: Date, lastDay: string | null): boolean {
  return now.getUTCHours() >= MORNING_HOUR_UTC && lastDay !== now.toISOString().slice(0, 10);
}
