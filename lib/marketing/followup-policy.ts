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

/** Recognise an invitation to book, not a simple reference to an earlier call. */
export function invitesToMeeting(text: string): boolean {
  const normalized = text.normalize("NFC").toLowerCase();
  return /(?:propos\w*|invit\w*|planifi\w*|organis\w*|conven\w*|fix\w*|souhait\w*|disponible|partant\w*|intéress\w*)[^.!?\n]{0,85}(?:rendez[- ]vous|créneau|visio|appel|échange|(?:10|15|dix|quinze)\s+minutes)|(?:réserv\w*|chois\w*|pren\w*|prendre|cal\w*)[^.!?\n]{0,55}(?:rendez[- ]vous|créneau|appel|(?:10|15|dix|quinze)\s+minutes)|(?:échangeons|parlons|discutons|échanger|en parler|faire le point)[^.!?\n]{0,55}(?:10|15|dix|quinze)\s+minutes|(?:10|15|dix|quinze)\s+minutes[^.!?\n]{0,55}(?:échang\w*|parl\w*|discut\w*|visio|faire le point)|(?:reprendre|reprenons)\s+(?:nos|les|notre)\s+échanges|(?:un|une)\s+(?:court|courte|bref|brève)\s+(?:échange|appel|visio)/u.test(normalized);
}

/** Only the actual calendar pages count, not a homepage or a payment link. */
export function bookingLinkProblems(text: string, allowedPages: readonly string[], required = false): string[] {
  if (!required && !invitesToMeeting(text)) return [];
  const urls = text.match(/https?:\/\/[^\s<>()]+/gi) ?? [];
  const valid = urls.some(raw => {
    try {
      const link = new URL(raw.replace(/[.,;!?]+$/, ""));
      return allowedPages.some(page => {
        const target = new URL(page);
        return link.origin === target.origin && link.pathname.replace(/\/$/, "") === target.pathname.replace(/\/$/, "") && link.searchParams.get("type") !== "approfondie";
      });
    } catch { return false; }
  });
  return valid ? [] : ["Toute proposition d’échange doit contenir le lien direct vers le calendrier de réservation gratuit de la marque."];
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
  if (mode === "reply" && invitesToMeeting(text)) problems.push("Ne proposez pas de rendez-vous dans une relance par réponse sans lien ; posez seulement une question, ou choisissez l’étape rendez-vous.");
  if (mode === "submitted" && (placeholders || links > 1)) problems.push("Un seul appel à l’action et aucun marqueur non remplacé.");
  return problems;
}
