import { CheckCircle2, Wrench } from "lucide-react";

import { AUTONOMY, type IaDiagnosis } from "@/lib/ia-diagnostic";

/**
 * The body of a diagnostic result: autonomy level, hours, priorities, tools,
 * readiness. Shared by the questionnaire (shown at once, before any contact
 * detail is asked) and the result page reached by its token.
 */
export function DiagnosisCard({ d }: { d: IaDiagnosis }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1 rounded-[18px] border border-line bg-white p-4">
        <span className="text-[.8rem] font-extrabold tracking-[.08em] text-muted uppercase">Aujourd’hui</span>
        <b className="display text-[1.6rem] leading-none font-black">{AUTONOMY[d.autonomy].label}</b>
        <p className="text-ink-2">{AUTONOMY[d.autonomy].text}</p>
      </div>
      <p className="text-ink-2">{d.project ? "Vous estimez" : "Vous déclarez"} <b>{d.hoursPhrase} par semaine</b> sur ces tâches. Voici les pistes à examiner en priorité :</p>
      <ol className="grid gap-2.5">
        {d.priorities.map((p, i) => (
          <li key={p.code} className="flex gap-3 rounded-[18px] border border-line bg-white p-4">
            <span className="display grid size-9 shrink-0 place-items-center rounded-full bg-ink font-black text-white">{i + 1}</span>
            <span><b className="block text-[1.05rem]">{p.title}</b><span className="text-[.92rem] text-muted">{p.how}</span></span>
          </li>
        ))}
      </ol>
      <p className="rounded-[18px] border border-line bg-white p-4 text-ink-2">{d.toolsNote}</p>
      <div className={`flex gap-3 rounded-[18px] p-4 ${d.ready ? "bg-accent-soft text-accent-ink" : "border border-amber-300 bg-amber-50 text-amber-950"}`}>
        {d.ready ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden /> : <Wrench className="mt-0.5 size-5 shrink-0" aria-hidden />}
        <p>{d.ready ? "Votre aisance avec l’ordinateur suffit : vous démarrez directement à la J1." : "Une séance d’accueil d’une heure vous aide à prendre en main les outils avant la J1."}</p>
      </div>
    </div>
  );
}
