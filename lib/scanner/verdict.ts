import type { Readiness } from "@/lib/scoring";

/**
 * How a verdict is named to the prospect, the same in the questionnaire (the
 * verdict shown before the contact details) and on the result page.
 */
export const VERDICT_BADGES: Record<Readiness, { badge: string; tone: string }> = {
  ready: { badge: "Éligible au titre CISSP", tone: "bg-accent-soft text-accent-ink" },
  conditional: { badge: "Éligible via Associate of ISC²", tone: "bg-amber-100 text-amber-900" },
  not_yet: { badge: "Le CISSP en Associate of ISC²", tone: "bg-slate-100 text-ink-2" },
};

/**
 * The verdict's headline, read before any contact detail is asked. Every
 * profile has a way to the CISSP (Ben, 16/12/2026): under five years, the
 * exam makes you an Associate of ISC² until the experience is there.
 */
export const VERDICT_HEADLINES: Record<Readiness, string> = {
  ready: "Votre profil est compatible avec le bootcamp CISSP.",
  conditional: "Vous pouvez passer le CISSP maintenant, et devenir Associate of ISC² en attendant le titre.",
  not_yet: "Vous pouvez viser le CISSP dès maintenant, par le chemin Associate of ISC².",
};

/**
 * ISC²'s experience rule, stated once, the same wherever the Associate path
 * is offered.
 */
export const ASSOCIATE_RULE =
  "La règle d’ISC² : le titre CISSP demande 5 ans d’expérience professionnelle dans au moins 2 des 8 domaines " +
  "(4 ans avec un diplôme de 4 ans ou une certification reconnue). Sans ces années, l’examen réussi fait de vous " +
  "un Associate of ISC², et vous avez ensuite 6 ans pour réunir l’expérience et recevoir le titre.";
