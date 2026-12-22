"use client";

import { useState } from "react";

import { RequestForm } from "@/components/ia/entreprises/RequestForm";
import { type FunctionKey, FUNCTIONS, SIZES, type SizeKey } from "@/lib/enterprise";
import {
  DATA_POLICY,
  type DataPolicy,
  type EnterpriseAnswers,
  SYSTEMS,
  type SystemKey,
  TEAM_HOURS,
  TIMING,
  type TeamHours,
  type Timing,
  diagnoseEnterprise,
  enterpriseSummary,
} from "@/lib/enterprise-diagnostic";

type Option = { value: string; label: string };
type Step = { id: keyof EnterpriseAnswers; q: string; hint?: string; multi?: boolean; options: Record<string, string> };

const STEPS: Step[] = [
  { id: "size", q: "Quelle est la taille de votre entreprise ?", options: SIZES },
  { id: "functions", q: "Où l’IA vous ferait-elle gagner le plus ?", hint: "Jusqu’à trois réponses.", multi: true, options: FUNCTIONS },
  { id: "hours", q: "Combien d’heures votre équipe y passe-t-elle chaque semaine, au total ?", hint: "Une estimation suffit.", options: TEAM_HOURS },
  { id: "systems", q: "Sur quoi reposent ces activités aujourd’hui ?", options: SYSTEMS },
  { id: "data", q: "Vos données peuvent-elles sortir de l’entreprise ?", options: DATA_POLICY },
  { id: "timing", q: "Quand aimeriez-vous démarrer ?", options: TIMING },
];
const MAX_PICKS = 3;
const card = "grid gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6";

type Draft = { size?: SizeKey; functions: FunctionKey[]; hours?: TeamHours; systems?: SystemKey; data?: DataPolicy; timing?: Timing };

/**
 * The diagnostic of the support service (Ben, 22/12), before the request:
 * six questions on the company's needs, then the gain at stake and what our
 * team would put in place, then the request, filled in with the answers,
 * that leads to the 30-minute scoping call and the quote. Anyone can still
 * go straight to the request.
 */
export function EnterpriseDiagnostic({ countries, defaultCountry }: { countries: Option[]; defaultCountry: string }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({ functions: [] });
  const [skipped, setSkipped] = useState(false);
  const total = STEPS.length;
  const answers: EnterpriseAnswers | null =
    draft.size && draft.hours && draft.systems && draft.data && draft.timing ? { size: draft.size, functions: draft.functions, hours: draft.hours, systems: draft.systems, data: draft.data, timing: draft.timing } : null;

  if (skipped) return <RequestForm countries={countries} defaultCountry={defaultCountry} />;

  if (step < total || !answers) {
    const at = Math.min(step, total - 1);
    const s = STEPS[at];
    const current = (draft as Record<string, unknown>)[s.id];
    return (
      <div className={card}>
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Diagnostic · question {at + 1} sur {total}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-accent transition-all" style={{ width: `${(at / total) * 100}%` }} /></div>
        <h3 className="display text-[1.25rem] leading-tight font-black">{s.q}</h3>
        {s.hint && <p className="-mt-2 text-[.9rem] text-muted">{s.hint}</p>}
        <div className="grid gap-2">
          {Object.entries(s.options).map(([value, text]) =>
            s.multi ? (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-3 font-bold has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:disabled]:opacity-50">
                <input
                  type="checkbox"
                  className="size-4 shrink-0"
                  checked={draft.functions.includes(value as FunctionKey)}
                  disabled={!draft.functions.includes(value as FunctionKey) && draft.functions.length >= MAX_PICKS}
                  onChange={() =>
                    setDraft((d) => ({ ...d, functions: d.functions.includes(value as FunctionKey) ? d.functions.filter((f) => f !== value) : [...d.functions, value as FunctionKey].slice(0, MAX_PICKS) }))
                  }
                />
                {text}
              </label>
            ) : (
              <button key={value} type="button" aria-pressed={current === value} onClick={() => { setDraft((d) => ({ ...d, [s.id]: value })); setStep(at + 1); }} className={`rounded-xl border px-3.5 py-3 text-left font-bold ${current === value ? "border-accent bg-accent-soft" : "border-line bg-white"}`}>
                {text}
              </button>
            ),
          )}
        </div>
        <div className={`flex items-center justify-between gap-3 ${s.multi ? "sticky bottom-0 -mx-5 -mb-5 rounded-b-[22px] border-t border-line bg-white px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6" : ""}`}>
          {at > 0 ? <button type="button" onClick={() => setStep(at - 1)} className="text-[.92rem] font-bold text-muted underline underline-offset-4">Retour</button> : <button type="button" onClick={() => setSkipped(true)} className="text-[.92rem] font-bold text-muted underline underline-offset-4">Passer au formulaire</button>}
          {s.multi && (
            <button type="button" disabled={draft.functions.length === 0} onClick={() => setStep(at + 1)} className="rounded-[14px] bg-ink px-5 py-3 font-extrabold text-white disabled:opacity-50">
              {draft.functions.length === 0 ? "Cochez une réponse" : `Continuer (${draft.functions.length}/${MAX_PICKS})`}
            </button>
          )}
        </div>
      </div>
    );
  }

  const d = diagnoseEnterprise(answers);
  return (
    <div className="grid gap-5">
      <div className={card}>
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Ce qui est en jeu</p>
        <p className="text-[1.05rem] font-bold">Votre équipe y consacre {d.hoursWeek} par semaine, soit {d.hoursYear} sur une année de travail.</p>
        <p className="text-ink-2">Multipliez ces heures par le coût horaire de votre équipe : c’est la valeur du temps que l’IA peut prendre en charge, et celle que vous pourrez comparer à notre devis.</p>
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Ce que nous mettrions en place</p>
        <ol className="grid gap-2.5">
          {d.builds.map((b, i) => (
            <li key={b.code} className="flex gap-3 rounded-[18px] border border-line bg-white p-4">
              <span className="display grid size-9 shrink-0 place-items-center rounded-full bg-ink font-black text-white">{i + 1}</span>
              <span><b className="block">{b.label}</b><span className="text-[.92rem] text-muted">{b.text}</span></span>
            </li>
          ))}
        </ol>
        <p className="rounded-[18px] border border-line bg-white p-4 text-ink-2">{d.systemsNote}</p>
        {d.dataOnSite && <p className="rounded-[18px] bg-accent-soft p-4 text-accent-ink">Vos données restent chez vous : nous étudions avec vous une IA privée, installée dans vos locaux.</p>}
        <p className="text-ink-2"><b>La suite :</b> un échange de 30 minutes, gratuit et sans engagement, pour vérifier ces pistes avec vous. Si un projet se dessine, vous recevez ensuite un devis adapté à vos processus.</p>
      </div>
      <RequestForm countries={countries} defaultCountry={defaultCountry} preset={{ size: answers.size, functions: answers.functions, need: enterpriseSummary(answers), dataOnSite: d.dataOnSite }} />
      <button type="button" onClick={() => setStep(total - 1)} className="text-center text-[.92rem] font-bold text-muted underline underline-offset-4">Modifier mes réponses</button>
    </div>
  );
}
