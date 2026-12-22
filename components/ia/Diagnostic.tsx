"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { submitIaDiagnosticAction } from "@/app/(public)/ia/diagnostic/actions";
import { iaPath } from "@/lib/ia-domain";
import { rememberUtm } from "@/lib/tracking/client";
import { DiagnosisCard } from "@/components/ia/DiagnosisCard";
import { ACTIVITIES, EASE, HOURS, type IaAnswers, TASKS, TOOLS, diagnose } from "@/lib/ia-diagnostic";
import { track } from "@/lib/tracking/client";
import { IA_COMPANY } from "@/lib/ia-brand";

type Option = { value: string; label: string };
type Step = { id: keyof IaAnswers; q: string; hint?: string; multi?: boolean; options: Record<string, string> | Record<string, { label: string }> };

const STEPS: Step[] = [
  { id: "activity", q: "Où en êtes-vous ?", hint: "Une activité qui existe, ou un projet", options: ACTIVITIES },
  { id: "tasks", q: "Qu’est-ce qui vous prend le plus de temps ?", hint: "Pour un projet : ce qui vous en prendra. Jusqu’à trois réponses.", multi: true, options: TASKS },
  { id: "hours", q: "Combien d’heures par semaine y passez-vous ?", hint: "Pour un projet : une estimation suffit.", options: HOURS },
  { id: "tools", q: "Avec quoi travaillez-vous aujourd’hui ?", options: TOOLS },
  { id: "ease", q: "Installer un logiciel, créer un compte, retrouver un fichier : votre aisance ?", options: EASE },
];

const labelOf = (v: string | { label: string }) => (typeof v === "string" ? v : v.label);
const field = "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base";
const label = "grid gap-1.5 text-[.9rem] font-bold";
/** Question 2 keeps the three tasks the result ranks (PRIORITY_COUNT). */
const MAX_TASKS = 3;

/**
 * The Bâtisseur IA autonomy diagnostic (Ben, 03/11; 08/11): five questions,
 * then the result on screen at once, and an optional contact step to receive
 * it by e-mail (Ben, 16/12: 2 271 visitors, 1 lead while the result waited
 * behind the form). Each answered question is measured (ia_diagnostic_step);
 * the first one also counts as the start, recorded by /api/track with the
 * same visitor id. The two buttons that sell sit right under the result,
 * before the optional form (Ben, 16/12), and the result itself is measured
 * (ia_diagnostic_result_view).
 *
 * Ben, 22/12: 1 216 visitors in a week, 9 answered question 1 and none
 * question 2. Question 2 was the only one where a tap did not move on: its
 * greyed "Continuer" sat two screens below on a phone. It now takes up to
 * three answers and its button stays in view at the bottom of the screen;
 * each new question scrolls into view; the page view is measured
 * (ia_diagnostic_view) so the report shows visitors before question 1.
 */
export function Diagnostic({ countries }: { countries: Option[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<IaAnswers>>({ tasks: [] });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const total = STEPS.length;
  const resultSeen = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    track("ia_diagnostic_view");
  }, []);

  useEffect(() => {
    // Each new question starts at its title, not where the last tap left the screen.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) card.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  useEffect(() => {
    if (step >= total && !resultSeen.current) {
      resultSeen.current = true;
      track("ia_diagnostic_result_view");
    }
  }, [step, total]);

  function choose(id: keyof IaAnswers, value: string) {
    // The first answer also records ia_diagnostic_start (server side, same visitor).
    track("ia_diagnostic_step", { step: step + 1, label: id });
    setAnswers((a) => ({ ...a, [id]: value }));
    setStep((s) => s + 1);
  }

  function toggle(value: string) {
    setAnswers((a) => {
      const tasks = (a.tasks ?? []) as string[];
      if (!tasks.includes(value) && tasks.length >= MAX_TASKS) return a;
      return { ...a, tasks: (tasks.includes(value) ? tasks.filter((t) => t !== value) : [...tasks, value]) as IaAnswers["tasks"] };
    });
  }

  function submit(form: HTMLFormElement) {
    const d = new FormData(form);
    const get = (k: string) => String(d.get(k) ?? "");
    setError(null);
    start(async () => {
      try {
        const result = await submitIaDiagnosticAction({
          answers,
          contact: { firstName: get("firstName"), email: get("email"), country: get("country"), whatsapp: get("whatsapp"), consent: d.get("consent") === "on", website: get("website") },
          utm: rememberUtm(),
        });
        if (result.ok) router.push(iaPath(`/ia/diagnostic/resultat/${result.token}`));
        else setError(result.error);
      } catch {
        setError("La connexion a échoué. Vérifiez votre réseau et réessayez.");
      }
    });
  }

  const back = step > 0 && (
    <button type="button" onClick={() => setStep((s) => s - 1)} className="text-[.92rem] font-bold text-muted underline underline-offset-4">Retour</button>
  );

  if (step < total) {
    const s = STEPS[step];
    const tasks = (answers.tasks ?? []) as string[];
    return (
      <div ref={card} className="grid scroll-mt-3 gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Question {step + 1} sur {total}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-accent transition-all" style={{ width: `${(step / total) * 100}%` }} /></div>
        <h2 className="display text-[1.35rem] leading-tight font-black">{s.q}</h2>
        {s.hint && <p className="-mt-2 text-[.9rem] text-muted">{s.hint}</p>}
        <div className="grid gap-2">
          {Object.entries(s.options).map(([value, text]) =>
            s.multi ? (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-3 font-bold has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-ink has-[:disabled]:opacity-50">
                <input type="checkbox" checked={tasks.includes(value)} disabled={!tasks.includes(value) && tasks.length >= MAX_TASKS} onChange={() => toggle(value)} className="size-4 shrink-0" />{labelOf(text)}
              </label>
            ) : (
              <button key={value} type="button" onClick={() => choose(s.id, value)} aria-pressed={answers[s.id] === value} className={`rounded-xl border px-3.5 py-3 text-left font-bold ${answers[s.id] === value ? "border-accent bg-accent-soft text-accent-ink" : "border-line bg-white"}`}>{labelOf(text)}</button>
            ),
          )}
        </div>
        <div className={`flex items-center justify-between gap-3 ${s.multi ? "sticky bottom-0 -mx-5 -mb-5 rounded-b-[22px] border-t border-line bg-white px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6" : ""}`}>
          {back || <span />}
          {s.multi && (
            <button type="button" disabled={tasks.length === 0} onClick={() => { track("ia_diagnostic_step", { step: step + 1, label: s.id }); setStep((x) => x + 1); }} className="rounded-[14px] bg-ink px-5 py-3 font-extrabold text-white disabled:opacity-50">
              {tasks.length === 0 ? "Cochez une réponse" : `Continuer (${tasks.length}/${MAX_TASKS})`}
            </button>
          )}
        </div>
      </div>
    );
  }

  const result = diagnose(answers as IaAnswers);

  return (
    <div className="grid gap-5">
    <div className="grid gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Votre résultat</p>
      <h2 className="display text-[1.35rem] leading-tight font-black">Voici où en est l’autonomie de votre {result.project ? "projet" : "entreprise"}.</h2>
      <DiagnosisCard d={result} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={iaPath("/ia/inscription")} className="inline-flex items-center justify-center rounded-[14px] bg-ink px-5 py-3.5 text-center font-extrabold text-white">Réserver ma place</Link>
        <Link href={iaPath("/ia/rdv?motif=formation")} className="inline-flex items-center justify-center rounded-[14px] border border-line bg-white px-5 py-3.5 text-center font-extrabold">Échanger 10 minutes</Link>
      </div>
    </div>
    <form onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} className="grid gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6" noValidate>
      <h2 className="display text-[1.35rem] leading-tight font-black">Recevoir ce résultat par e-mail ?</h2>
      <p className="-mt-2 text-[.92rem] text-muted">Facultatif. Vous le gardez, avec un lien pour réserver 10 minutes d’échange gratuit.</p>
      <label className={label}>Prénom<input name="firstName" required maxLength={80} autoComplete="given-name" className={field} /></label>
      <label className={label}>E-mail<input name="email" type="email" required maxLength={180} autoComplete="email" className={field} /></label>
      <label className={label}>Pays
        <select name="country" required defaultValue="" className={field}>
          <option value="" disabled>Choisir</option>
          {countries.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label className={label}>WhatsApp <span className="font-normal text-muted">(facultatif, format international)</span><input name="whatsapp" type="tel" maxLength={32} autoComplete="tel" placeholder="+225…" className={field} /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
      <label className="flex items-start gap-2.5 text-[.88rem] text-ink-2">
        <input type="checkbox" name="consent" className="mt-1 size-4 shrink-0" />
        J&apos;accepte qu&apos;{IA_COMPANY} m&apos;envoie ce résultat et me recontacte au sujet du Bâtisseur IA. Désinscription en un clic dans chaque e-mail.
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[.92rem] text-red-800">{error}</p>}
      <button disabled={pending} className="inline-flex items-center justify-center rounded-[14px] bg-ink px-5.5 py-4 font-extrabold text-white disabled:opacity-60">{pending ? "Envoi…" : "Recevoir mon résultat"}</button>
      {back}
    </form>
    <Link href={iaPath("/ia#programme")} className="text-center text-[.92rem] font-bold text-muted underline underline-offset-4">Voir le programme et le prix sans laisser mes coordonnées</Link>
    </div>
  );
}
