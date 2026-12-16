"use client";

import Link from "next/link";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState, useTransition } from "react";

import type { BookResult } from "@/lib/booking";
import { formatSlotTime, groupSlotsByDay } from "@/lib/calendar/slots";
import { ALL_QUESTIONS, COUNTRIES } from "@/lib/scanner/questions";

type Props = {
  /** ISO strings — Dates do not survive the server/client boundary intact. */
  slots: string[];
  coachTimeZone: string;
  /** Called with the chosen slot; the caller binds it to the right action. */
  onBook: (input: { start: string; timezone: string; contact?: Contact }) => Promise<BookResult>;
  /** Ask for name/e-mail/consent first (direct-link access). */
  askContact?: boolean;
  submitLabel?: string;
  /** Shown when no slot is free; defaults to the 14-day discovery wording. */
  emptyMessage?: string;
  /** Where to go once booked ({token} is replaced by the booking's link); defaults to the CISSP confirmation page. */
  doneHref?: string;
  /** The consent sentence of the contact form (Bâtisseur IA has its own); defaults to the CISSP one. */
  consentLabel?: ReactNode;
  /** An optional free question under the slots (Bâtisseur IA call). */
  askNote?: string;
  /** The free CISSP call booked without the analysis: country and two questions (Ben, 16/12/2026). */
  askIntake?: boolean;
};

export type Contact = { firstName: string; lastName: string; email: string; consent: boolean; note?: string; country?: string; experience?: string; examGoal?: string };

/** The two questions of the free call, worded as in the questionnaire. */
const INTAKE_QUESTIONS = (["experience", "examGoal"] as const).map((id) => {
  const question = ALL_QUESTIONS.find((q) => q.id === id);
  return { id, label: question?.label ?? id, options: question && "options" in question ? question.options : [] };
});

/**
 * Slots in the prospect's own timezone, detected in the browser and shown
 * explicitly (SPECS A3). Chosen slot is re-validated server-side on submit.
 */
export function SlotPicker({ slots, coachTimeZone, onBook, askContact, submitLabel, emptyMessage, doneHref, consentLabel, askNote, askIntake }: Props) {
  const router = useRouter();
  const [timezone, setTimezone] = useState(coachTimeZone);
  const [chosen, setChosen] = useState<string | null>(null);
  const [contact, setContact] = useState<Contact>({ firstName: "", lastName: "", email: "", consent: false });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // On a 360 px screen the form sits under two weeks of slots: bring it into view once a slot is chosen.
  const formRef = useRef<HTMLDivElement>(null);
  const hasForm = Boolean(askContact || askNote);
  useEffect(() => {
    if (chosen && hasForm) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [chosen, hasForm]);

  useEffect(() => {
    try {
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || coachTimeZone);
    } catch {
      /* keep the coach's zone */
    }
  }, [coachTimeZone]);

  const days = useMemo(
    () => groupSlotsByDay(slots.map((iso) => new Date(iso)), timezone),
    [slots, timezone],
  );

  const submit = () => {
    if (!chosen) return;
    setError(null);
    startTransition(async () => {
      const result = await onBook({ start: chosen, timezone, contact: askContact || askNote ? contact : undefined });
      if (result.ok) router.push(doneHref ? doneHref.replace("{token}", result.rescheduleToken) : `/rdv/confirme?t=${result.rescheduleToken}`);
      else setError(result.error);
    });
  };

  if (slots.length === 0) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        {emptyMessage ?? "Aucun créneau libre dans les 14 prochains jours. Réessayez dans quelques jours, ou écrivez directement à Ben."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-[var(--color-muted)]">
        Heures affichées dans votre fuseau : <strong>{timezone}</strong>
      </p>

      <div className="flex flex-col gap-5">
        {days.map((day) => (
          <section key={day.day}>
            <h2 className="mb-2 font-semibold capitalize">{day.day}</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {day.slots.map((slot) => {
                const iso = slot.toISOString();
                const selected = chosen === iso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setChosen(iso)}
                    aria-pressed={selected}
                    className={[
                      "rounded-lg border px-2 py-2.5 text-sm font-medium",
                      selected
                        ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white"
                        : "border-slate-300 bg-white hover:border-[var(--color-accent)]",
                    ].join(" ")}
                  >
                    {formatSlotTime(slot, timezone)}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div ref={formRef} className="scroll-mt-4" />
      {askContact && chosen && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Prénom" autoComplete="given-name" value={contact.firstName} onChange={(e) => setContact({ ...contact, firstName: e.target.value })} className={input} />
            <input placeholder="Nom" autoComplete="family-name" value={contact.lastName} onChange={(e) => setContact({ ...contact, lastName: e.target.value })} className={input} />
          </div>
          <input type="email" placeholder="E-mail" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className={input} />
          {askIntake && (
            <>
              <select aria-label="Pays de résidence" autoComplete="country" value={contact.country ?? ""} onChange={(e) => setContact({ ...contact, country: e.target.value })} className={input}>
                <option value="">Votre pays…</option>
                {COUNTRIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              {INTAKE_QUESTIONS.map((q) => (
                <fieldset key={q.id} className="flex flex-col gap-2">
                  <legend className="mb-1.5 text-sm font-semibold">{q.label}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((option) => {
                      const selected = contact[q.id] === option.value;
                      return (
                        <button key={option.value} type="button" aria-pressed={selected} onClick={() => setContact({ ...contact, [q.id]: option.value })} className={"rounded-full border px-3 py-2 text-sm font-semibold " + (selected ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white" : "border-slate-300 bg-white")}>
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </>
          )}
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={contact.consent} onChange={(e) => setContact({ ...contact, consent: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]" />
            <span>
              {consentLabel ?? (
                <>
                  J&apos;accepte que Ben utilise ces informations pour organiser cet appel et me recontacter au sujet du bootcamp.{" "}
                  <Link href="/confidentialite" className="underline" target="_blank">Politique de confidentialité</Link>
                </>
              )}
            </span>
          </label>
        </div>
      )}

      {askNote && chosen && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{askNote}</span>
          <textarea rows={3} maxLength={500} value={contact.note ?? ""} onChange={(e) => setContact({ ...contact, note: e.target.value })} className={input} />
        </label>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}

      <button
        type="button"
        disabled={!chosen || pending}
        onClick={submit}
        className="rounded-lg bg-[var(--color-accent)] px-5 py-4 text-lg font-semibold text-white disabled:opacity-50"
      >
        {pending ? "Réservation…" : submitLabel ?? "Confirmer ce créneau"}
      </button>
    </div>
  );
}

const input = "w-full rounded-lg border border-slate-300 px-3 py-3 text-base";
