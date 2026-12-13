/** Commercial progression is independent of the cohort's sales target. */
type History = {
  status: string;
  bookings: readonly { kind: string; startsAt: Date; status: string; outcome: string | null }[];
  registrations: readonly { cohortId: number; status: string }[];
};
export type FollowupStep = "meeting" | "reply" | "registration" | "skip";
export function followupNextStep(input: History & { program: string; cohortId: number; open: boolean; now?: Date }): FollowupStep {
  const now = input.now ?? new Date();
  if (["registered", "lost"].includes(input.status) || input.registrations.some(r => r.cohortId === input.cohortId && r.status === "paid")) return "skip";
  const calls = input.bookings.filter(b => b.kind === (input.program === "ia" ? "ia_call" : "discovery"));
  if (calls.some(b => b.status === "scheduled" && b.startsAt > now)) return "skip";
  if (calls.some(b => b.status === "scheduled" && b.startsAt <= now && !b.outcome)) return "reply";
  if (input.open && input.program !== "cc" && input.registrations.some(r => r.cohortId === input.cohortId && r.status === "pending")) return "registration";
  if (calls.some(b => b.status === "done")) return "reply";
  return "meeting";
}

/** Use only recorded history; CRM data is not an instruction to the writer. */
export function historyForFollowup(input: History & { actions: readonly { type: string; createdAt: Date; payload: unknown }[] }): string {
  const date = (d: Date) => d.toISOString().slice(0, 10);
  const messages = input.actions.filter(a => /sent|reminder|invited_to_book|call_booked|call_cancelled|call_rescheduled/.test(a.type)).slice(0, 10).map(a => {
    const p = a.payload as { subject?: unknown } | null;
    return `${date(a.createdAt)} : ${a.type}${typeof p?.subject === "string" ? ` — Objet : ${p.subject.slice(0, 160)}` : ""}`;
  });
  return [
    `Statut CRM : ${input.status}. N'en déduis pas une intention non documentée.`,
    ...input.bookings.map(b => `RDV ${date(b.startsAt)} : ${b.kind}, statut ${b.status}, résultat ${b.outcome ?? "non renseigné"}.`),
    ...messages,
    messages.length ? "Contact déjà connu : ne pas se représenter, ne pas répéter le dernier objet." : "Aucun échange envoyé n'est documenté dans cet historique.",
  ].join("\n");
}

export function followupTextProblems(text: string, mode: "placeholder" | "reply" | "submitted"): string[] {
  const problems: string[] = [];
  if (text.trim().length < 30) problems.push("Message trop court.");
  if (/vous (?:m['’]avez|nous avez) autoris[ée]|vous avez accept[ée] d['’]être recontact|(?:votre|de votre) accord pour être recontact|consentement (?:à|pour)/iu.test(text)) problems.push("Le consentement ne doit pas figurer dans le message commercial.");
  if (/^\s*(?:je suis Ben|nous sommes l['’]équipe Bâtisseur IA)\b/imu.test(text)) problems.push("Éviter la présentation administrative ; la signature identifie l’expéditeur.");
  const placeholders = (text.match(/\[LIEN\]/g) ?? []).length;
  const links = (text.match(/https?:\/\/[^\s]+/gi) ?? []).length;
  if (mode === "placeholder" && (placeholders !== 1 || links !== 0)) problems.push("Un seul marqueur [LIEN], aucun lien inventé.");
  if (mode === "reply" && (placeholders || links)) problems.push("Cette relance invite à répondre, sans lien.");
  if (mode === "submitted" && (placeholders || links > 1)) problems.push("Un seul appel à l’action et aucun marqueur non remplacé.");
  return problems;
}
