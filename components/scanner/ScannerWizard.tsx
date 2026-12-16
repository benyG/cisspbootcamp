"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { submitScanner, type SubmissionInput } from "@/app/(public)/scanner/actions";
import { priceLabelFor, type ScannerContext } from "@/lib/scanner/context";
import { COUNTRIES, OPTIONAL_QUESTIONS, QUESTIONS, type Question } from "@/lib/scanner/questions";
import { VERDICT_BADGES, VERDICT_HEADLINES } from "@/lib/scanner/verdict";
import { type ScannerAnswers, assessReadiness, buildReasons } from "@/lib/scoring";
import { track } from "@/lib/tracking/client";

type Answers = Record<string, string | string[] | boolean | number>;

type Contact = { firstName: string; lastName: string; email: string; whatsapp: string; jobTitle: string; goals: string; consent: boolean };
const EMPTY_CONTACT: Contact = { firstName: "", lastName: "", email: "", whatsapp: "", jobTitle: "", goals: "", consent: false };

type Props = {
  context: Pick<ScannerContext, "tiers" | "availabilityLabel">;
  utm?: SubmissionInput["utm"];
  /** A country already chosen elsewhere on the page (price selector) pre-fills the last screen. */
  initialCountry?: string;
  /** Rendered in the card header. */
  title?: string;
};

/**
 * One question per screen (SPECS A2), five screens (Ben, 16/12/2026).
 * Experience opens, country closes. The verdict then shows at once, worked
 * out here in the browser with the pure rules of lib/scoring.ts; the contact
 * details come under it, as what sends the full analysis, books the call or
 * opens registration. The six optional questions sit in a block the prospect
 * can ignore. Nothing is written before the prospect has consented; on
 * success the browser goes on to the result page.
 */
export function ScannerWizard({ context, utm, initialCountry, title = "Analyse de votre profil" }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initialCountry ? { country: initialCountry } : {});
  const [step, setStep] = useState(0);
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const total = QUESTIONS.length + 1;
  const isCapture = step === QUESTIONS.length;
  const question = isCapture ? null : QUESTIONS[step];

  // The budget is optional and asked after the country: one price, the visitor's own.
  const priceLabel = useMemo(() => priceLabelFor(answers.country as string | undefined, context.tiers), [answers.country, context.tiers]);

  const label = (q: Question) => q.label.replace("{{price}}", priceLabel).replace("{{availability}}", context.availabilityLabel);

  // The verdict, from the same pure rules the server applies on submission.
  const verdict = useMemo(() => {
    if (!isCapture) return null;
    const submission = toSubmission(answers) as ScannerAnswers;
    const readiness = assessReadiness(submission);
    return { readiness, reason: buildReasons(submission, readiness)[0] ?? "" };
  }, [isCapture, answers]);

  const advance = () => setStep((s) => s + 1);
  const answerAndAdvance = (id: string, value: Answers[string]) => {
    // The first answer also counts as the start (recorded by /api/track, same visitor).
    track("scanner_step", { step: step + 1, label: id });
    setAnswers((current) => ({ ...current, [id]: value }));
    // A beat so the selected state is seen before the screen changes.
    window.setTimeout(advance, 160);
  };

  const submit = () => {
    setErrors({});
    startTransition(async () => {
      let result;
      try {
        result = await submitScanner({ answers: toSubmission(answers), contact: { ...contact, consent: contact.consent as true }, utm });
      } catch {
        // Network cut or server failure: say so rather than leaving the button silent.
        setErrors({ submit: "L'envoi a échoué. Vérifiez votre connexion et réessayez." });
        return;
      }
      if (result.ok) router.push(result.next ?? `/scanner/resultat/${result.resultToken}${result.booked ? `?rdv=${result.booked.rescheduleToken}` : ""}`);
      else {
        track("scanner_blocked", { label: Object.keys(result.errors)[0] ?? "inconnu" });
        setErrors(result.errors);
      }
    });
  };

  return (
    <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-[var(--shadow-panel)]">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <strong className="display text-base">{isCapture ? "Votre résultat" : title}</strong>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 sm:w-48" aria-label={`Étape ${step + 1} sur ${total}`}>
          <div className="h-full rounded-full bg-accent-bright transition-[width] duration-300" style={{ width: `${Math.round(((step + 1) / total) * 100)}%` }} />
        </div>
      </div>

      <div className="px-5 py-6 sm:px-6">
        {question && (
          <section key={question.id} className="flex flex-col gap-4">
            <p className="text-xs font-extrabold tracking-[.08em] text-accent uppercase">Question {step + 1} sur {QUESTIONS.length} <span className="font-semibold text-muted normal-case tracking-normal">· résultat immédiat</span></p>
            <h2 className="display text-[1.55rem] leading-[1.18] font-black">{label(question)}</h2>
            {question.hint && <p className="-mt-1 text-[.95rem] text-muted">{question.hint}</p>}

            {question.kind === "country" && (
              <select
                id="scanner-country"
                autoFocus
                value={(answers.country as string | undefined) ?? ""}
                onChange={(e) => e.target.value && answerAndAdvance("country", e.target.value)}
                className={input}
              >
                <option value="">Choisir un pays…</option>
                {COUNTRIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            )}

            {question.kind === "single" && (
              <ul className="grid gap-2.5">
                {question.options.map((option) => {
                  const selected = String(answers[question.id]) === option.value;
                  return (
                    <li key={option.value}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => answerAndAdvance(question.id, question.id === "hasFourYearDegree" ? option.value === "true" : option.value)}
                        className={choice(selected)}
                      >
                        <span className="font-bold">{option.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {question.kind === "scale" && (
              <div className="grid grid-cols-5 gap-2">
                {question.options.map((option) => {
                  const selected = answers[question.id] === Number(option.value);
                  return (
                    <button key={option.value} type="button" aria-pressed={selected} onClick={() => answerAndAdvance(question.id, Number(option.value))} className={choice(selected) + " justify-center py-3.5 text-lg font-extrabold"}>
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}

            {question.kind === "multi" && (
              <ul className="grid gap-2">
                {question.options.map((option) => {
                  const list = (answers[question.id] as string[] | undefined) ?? [];
                  const checked = list.includes(option.value);
                  return (
                    <li key={option.value}>
                      <label className={choice(checked) + " cursor-pointer"}>
                        <input
                          type="checkbox"
                          id={`${question.id}-${option.value}`}
                          checked={checked}
                          onChange={() => setAnswers((c) => ({ ...c, [question.id]: checked ? list.filter((v) => v !== option.value) : [...list, option.value] }))}
                          className="size-5 accent-accent"
                        />
                        <span>{option.label}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-2 flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(step - 1)} disabled={step === 0} className="px-1 py-2 font-bold text-muted disabled:invisible">← Retour</button>
              {question.kind === "multi" && (
                <button type="button" onClick={() => { track("scanner_step", { step: step + 1, label: question.id }); advance(); }} className={primary}>
                  {((answers[question.id] as string[] | undefined) ?? []).length === 0 ? "Aucune, continuer →" : "Continuer →"}
                </button>
              )}
            </div>
          </section>
        )}

        {isCapture && verdict && (
          <section className="flex flex-col gap-3">
            <span className={`w-fit rounded-full px-3 py-1.5 text-[.82rem] font-extrabold ${VERDICT_BADGES[verdict.readiness].tone}`}>{VERDICT_BADGES[verdict.readiness].badge}</span>
            <h2 className="display text-[1.55rem] leading-[1.18] font-black">{VERDICT_HEADLINES[verdict.readiness]}</h2>
            {verdict.reason && <p className="-mt-1 text-[.95rem] text-ink-2">{verdict.reason}</p>}

            <div className="mt-3 rounded-[18px] border border-line bg-[#fbfffd] p-4">
              <h3 className="display text-[1.2rem] leading-tight font-black">Recevez votre analyse complète</h3>
              <p className="mt-1 text-[.92rem] text-muted">Votre délai réaliste jusqu’à l’examen, votre prix et la suite : vos coordonnées servent à vous envoyer l’analyse, à réserver votre appel gratuit de 10 minutes avec Ben ou à vous inscrire.</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Prénom" id="fn" error={errors["contact.firstName"]}><input id="fn" autoComplete="given-name" value={contact.firstName} onChange={(e) => setContact({ ...contact, firstName: e.target.value })} className={input} /></Field>
              <Field label="Nom" id="ln" error={errors["contact.lastName"]}><input id="ln" autoComplete="family-name" value={contact.lastName} onChange={(e) => setContact({ ...contact, lastName: e.target.value })} className={input} /></Field>
            </div>
            <Field label="E-mail" id="em" error={errors["contact.email"]}><input id="em" type="email" inputMode="email" autoComplete="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className={input} /></Field>
            <Field label="WhatsApp (facultatif)" id="wa" hint="Format international, ex. +221 77 123 45 67" error={errors["contact.whatsapp"]}><input id="wa" type="tel" inputMode="tel" autoComplete="tel" value={contact.whatsapp} onChange={(e) => setContact({ ...contact, whatsapp: e.target.value.replace(/[\s.-]/g, "") })} className={input} /></Field>
            <Field label="Titre de votre poste actuel (facultatif)" id="jt"><input id="jt" autoComplete="organization-title" value={contact.jobTitle} onChange={(e) => setContact({ ...contact, jobTitle: e.target.value })} className={input} /></Field>
            <Field label="Vos objectifs et vos attentes (facultatif)" id="go" hint="Quelques lignes suffisent. Ben les lit avant de vous écrire."><textarea id="go" rows={3} value={contact.goals} onChange={(e) => setContact({ ...contact, goals: e.target.value })} className={input} /></Field>

            <details className="rounded-[14px] border border-line bg-white px-4 py-3">
              <summary className="cursor-pointer font-bold">Aidez Ben à préparer votre appel <span className="font-semibold text-muted">· facultatif</span></summary>
              <p className="mt-2 text-[.88rem] text-muted">Six questions de plus, à ignorer si vous êtes pressé. Elles affinent votre délai et Ben arrive à l’appel mieux préparé.</p>
              <div className="mt-3 grid gap-5">
                {OPTIONAL_QUESTIONS.map((q) => (
                  <OptionalQuestion key={q.id} question={q} label={label(q)} value={answers[q.id]} onChange={(value) => setAnswers((c) => { const next = { ...c }; if (value === undefined) delete next[q.id]; else next[q.id] = value; return next; })} />
                ))}
              </div>
            </details>

            <label className="flex items-start gap-3 text-sm text-ink-2">
              <input id="consent" type="checkbox" checked={contact.consent} onChange={(e) => setContact({ ...contact, consent: e.target.checked })} className="mt-1 size-5 shrink-0 accent-accent" />
              <span>
                J&apos;accepte que Ben utilise ces informations pour m&apos;envoyer mon analyse et me recontacter au sujet du bootcamp. Désinscription en un clic dans chaque message.{" "}
                <a href="/confidentialite" className="underline" target="_blank">Politique de confidentialité</a>
              </span>
            </label>
            {errors["contact.consent"] && <p className="text-sm text-red-700">{errors["contact.consent"]}</p>}
            {errors.submit && <p className="text-sm text-red-700">{errors.submit}</p>}
            {Object.keys(errors).some((k) => k.startsWith("answers")) && <p className="text-sm text-red-700">Une réponse manque ou est invalide. Revenez en arrière pour vérifier.</p>}

            <div className="mt-2 flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(step - 1)} className="px-1 py-2 font-bold text-muted">← Retour</button>
              <button type="button" onClick={submit} disabled={pending} className={primary + " disabled:opacity-60"}>{pending ? "Envoi en cours…" : "Recevoir mon analyse →"}</button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/** The five answers, plus each optional one only if it was given. */
function toSubmission(answers: Answers): SubmissionInput["answers"] {
  const optional = Object.fromEntries(
    OPTIONAL_QUESTIONS.map((q) => [q.id, answers[q.id]]).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0)),
  );
  return {
    country: String(answers.country ?? ""),
    professionalStatus: answers.professionalStatus as never,
    experience: answers.experience as never,
    hasFourYearDegree: Boolean(answers.hasFourYearDegree),
    certifications: (answers.certifications as never[]) ?? [],
    ...optional,
  };
}

/** One optional question, compact: tap to choose, tap again to clear. */
function OptionalQuestion({ question, label, value, onChange }: { question: Question; label: string; value: Answers[string] | undefined; onChange: (value: Answers[string] | undefined) => void }) {
  if (question.kind === "country") return null;
  const list = Array.isArray(value) ? (value as string[]) : [];
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-[.95rem] font-bold">{label}</legend>
      {question.kind === "multi" ? (
        <div className="grid gap-1.5">
          {question.options.map((option) => {
            const checked = list.includes(option.value);
            return (
              <label key={option.value} className="flex cursor-pointer items-start gap-2.5 text-[.92rem]">
                <input type="checkbox" checked={checked} onChange={() => onChange(checked ? list.filter((v) => v !== option.value) : [...list, option.value])} className="mt-0.5 size-4.5 shrink-0 accent-accent" />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      ) : (
        <div className={question.kind === "scale" ? "grid grid-cols-5 gap-1.5" : "flex flex-wrap gap-1.5"}>
          {question.options.map((option) => {
            const optionValue = question.kind === "scale" ? Number(option.value) : option.value;
            const selected = value === optionValue;
            return (
              <button key={option.value} type="button" aria-pressed={selected} onClick={() => onChange(selected ? undefined : optionValue)} className={"rounded-full border px-3 py-2 text-[.9rem] font-bold " + (selected ? "border-accent bg-accent-soft text-accent-ink" : "border-line bg-white")}>
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

const input = "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";
const primary = "ml-auto rounded-xl bg-ink px-4.5 py-3 font-extrabold text-white";
const choice = (on: boolean) =>
  [
    "flex w-full items-start gap-3 rounded-[14px] border px-4 py-3.5 text-left text-base transition-colors",
    on ? "border-accent bg-accent-soft" : "border-line bg-white hover:border-[#a8dccc] hover:bg-[#fbfffd]",
  ].join(" ");

function Field({ label, id, hint, error, children }: { label: string; id: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <span className="text-xs text-muted">{hint}</span>}
      {error && <span className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
