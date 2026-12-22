"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { submitIaDiagnosticAction } from "@/app/(public)/ia/diagnostic/actions";
import { iaPath } from "@/lib/ia-domain";
import { rememberUtm } from "@/lib/tracking/client";
import { DiagnosisCard } from "@/components/ia/DiagnosisCard";
import { PathOffer } from "@/components/ia/PathOffer";
import {
  ACTIVITIES,
  AI_USE,
  CONTEXTS,
  EASE,
  HOURS,
  type IaAnswers,
  type IaPath,
  type IaPersonalAnswers,
  PATHS,
  TASKS,
  TOOLS,
  WISHES,
  diagnose,
  diagnosePersonal,
} from "@/lib/ia-diagnostic";
import { track } from "@/lib/tracking/client";
import { IA_COMPANY } from "@/lib/ia-brand";

type Option = { value: string; label: string };
type Choices = Record<string, string | { label: string; hint?: string }>;
type Step = { id: string; q: string; hint?: string; multi?: boolean; options: Choices };

/** Every answer of every way, kept in one place while the person goes back and forth. */
type Draft = { path?: IaPath; activity?: string; tasks: string[]; context?: string; wishes: string[]; hours?: string; tools?: string; aiUse?: string; ease?: string };

const pick = (o: Choices, keys: string[]): Choices => Object.fromEntries(keys.map((k) => [k, o[k]]));

const FIRST: Step = { id: "path", q: "Que voulez-vous bâtir avec l’IA ?", hint: "Choisissez ce qui vous ressemble le plus.", options: PATHS };

/** The five questions after the first, by way (Ben, 22/12). */
const WAYS: Record<IaPath, Step[]> = {
  entreprise: [
    { id: "activity", q: "Où en êtes-vous ?", hint: "Une activité qui existe, ou un projet", options: pick(ACTIVITIES, ["solo", "tpe", "pme", "produit"]) },
    { id: "tasks", q: "Qu’est-ce qui vous prend le plus de temps ?", hint: "Pour un projet : ce qui vous en prendra. Jusqu’à trois réponses.", multi: true, options: TASKS },
    { id: "hours", q: "Combien d’heures par semaine y passez-vous ?", hint: "Pour un projet : une estimation suffit.", options: HOURS },
    { id: "tools", q: "Avec quoi travaillez-vous aujourd’hui ?", options: TOOLS },
    { id: "ease", q: "Installer un logiciel, créer un compte, retrouver un fichier : votre aisance ?", options: EASE },
  ],
  perso: [
    { id: "context", q: "Dans quel cadre ?", options: CONTEXTS },
    { id: "wishes", q: "Qu’aimeriez-vous que l’IA fasse pour vous ?", hint: "Jusqu’à trois réponses.", multi: true, options: WISHES },
    { id: "hours", q: "Combien d’heures par semaine y consacrez-vous ?", hint: "Une estimation suffit.", options: HOURS },
    { id: "aiUse", q: "Utilisez-vous déjà l’IA ?", options: AI_USE },
    { id: "ease", q: "Installer un logiciel, créer un compte, retrouver un fichier : votre aisance ?", options: EASE },
  ],
  processus: [
    { id: "activity", q: "Quelle est la taille de votre entreprise ?", options: pick(ACTIVITIES, ["tpe", "pme"]) },
    { id: "tasks", q: "Quels processus voulez-vous transformer ?", hint: "Jusqu’à trois réponses.", multi: true, options: TASKS },
    { id: "hours", q: "Combien d’heures par semaine votre équipe y passe-t-elle ?", hint: "Une estimation suffit.", options: HOURS },
    { id: "tools", q: "Sur quoi reposent ces processus aujourd’hui ?", options: TOOLS },
    { id: "ease", q: "Installer un logiciel, créer un compte, retrouver un fichier : votre aisance ?", options: EASE },
  ],
};

const labelOf = (v: string | { label: string }) => (typeof v === "string" ? v : v.label);
const hintOf = (v: string | { label: string; hint?: string }) => (typeof v === "string" ? undefined : v.hint);
const field = "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base";
const label = "grid gap-1.5 text-[.9rem] font-bold";
/** The multiple-choice questions keep the three answers the result ranks (PRIORITY_COUNT). */
const MAX_PICKS = 3;

function finished(draft: Draft): IaAnswers | IaPersonalAnswers | null {
  if (draft.path === "perso") {
    if (!draft.context || !draft.wishes.length || !draft.hours || !draft.aiUse || !draft.ease) return null;
    return { path: "perso", context: draft.context, wishes: draft.wishes, hours: draft.hours, aiUse: draft.aiUse, ease: draft.ease } as IaPersonalAnswers;
  }
  if (!draft.path || !draft.activity || !draft.tasks.length || !draft.hours || !draft.tools || !draft.ease) return null;
  return { path: draft.path, activity: draft.activity, tasks: draft.tasks, hours: draft.hours, tools: draft.tools, ease: draft.ease } as IaAnswers;
}

/**
 * The Bâtisseur IA diagnostic (Ben, 03/11; 08/11; 22/12). Six questions: the
 * first picks one of the three profiles of the formation (an entrepreneur
 * bringing AI into a business, a person who wants to perform better at
 * work, a company transforming its processes), the five others follow it.
 * Then, in this order (Ben, 22/12): what the person gains, how the formation
 * answers it, the course that fits; the price only after, on the
 * formation's page (« n'effrayons pas les gens avec le prix »). Last, an
 * optional contact step to receive the result by e-mail.
 *
 * Measured: the page view (ia_diagnostic_view), each answer
 * (ia_diagnostic_step, the first also counting as the start), the result
 * seen (ia_diagnostic_result_view). Multiple-choice questions keep their
 * button in view at the bottom of the screen (Ben, 22/12: on a phone it sat
 * two screens below, and nobody went past that question).
 */
export function Diagnostic({ countries, nextDay }: { countries: Option[]; nextDay?: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({ tasks: [], wishes: [] });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const steps = [FIRST, ...WAYS[draft.path ?? "entreprise"]];
  const total = steps.length;
  const resultSeen = useRef(false);
  const card = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const answers = finished(draft);
  const done = step >= total && answers !== null;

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
    if (done && !resultSeen.current) {
      resultSeen.current = true;
      track("ia_diagnostic_result_view");
    }
  }, [done]);

  function choose(id: string, value: string) {
    // The first answer also records ia_diagnostic_start (server side, same visitor).
    track("ia_diagnostic_step", { step: step + 1, label: id === "path" ? `path:${value}` : id });
    setDraft((d) => (id === "path" && d.path !== value ? { tasks: [], wishes: [], path: value as IaPath } : { ...d, [id]: value }));
    setStep((s) => s + 1);
  }

  function toggle(id: "tasks" | "wishes", value: string) {
    setDraft((d) => {
      const list = d[id];
      if (!list.includes(value) && list.length >= MAX_PICKS) return d;
      return { ...d, [id]: list.includes(value) ? list.filter((t) => t !== value) : [...list, value] };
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
    <button type="button" onClick={() => setStep((s) => Math.min(s, total) - 1)} className="text-[.92rem] font-bold text-muted underline underline-offset-4">Retour</button>
  );

  if (!done || !answers) {
    const at = Math.min(step, total - 1);
    const s = steps[at];
    const multiId = s.id === "wishes" ? "wishes" : "tasks";
    const picked = s.multi ? draft[multiId] : [];
    const current = (draft as Record<string, unknown>)[s.id];
    return (
      <div ref={card} className="grid scroll-mt-3 gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Question {at + 1} sur {total}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-accent transition-all" style={{ width: `${(at / total) * 100}%` }} /></div>
        <h2 className="display text-[1.35rem] leading-tight font-black">{s.q}</h2>
        {s.hint && <p className="-mt-2 text-[.9rem] text-muted">{s.hint}</p>}
        <div className="grid gap-2">
          {Object.entries(s.options).map(([value, text]) =>
            s.multi ? (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-3 font-bold has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-ink has-[:disabled]:opacity-50">
                <input type="checkbox" checked={picked.includes(value)} disabled={!picked.includes(value) && picked.length >= MAX_PICKS} onChange={() => toggle(multiId, value)} className="size-4 shrink-0" />{labelOf(text)}
              </label>
            ) : (
              <button key={value} type="button" onClick={() => choose(s.id, value)} aria-pressed={current === value} className={`rounded-xl border px-3.5 py-3 text-left font-bold ${current === value ? "border-accent bg-accent-soft text-accent-ink" : "border-line bg-white"}`}>
                {labelOf(text)}
                {hintOf(text) && <span className="mt-0.5 block text-[.88rem] font-normal text-muted">{hintOf(text)}</span>}
              </button>
            ),
          )}
        </div>
        <div className={`flex items-center justify-between gap-3 ${s.multi ? "sticky bottom-0 -mx-5 -mb-5 rounded-b-[22px] border-t border-line bg-white px-5 py-3 sm:-mx-6 sm:-mb-6 sm:px-6" : ""}`}>
          {back || <span />}
          {s.multi && (
            <button type="button" disabled={picked.length === 0} onClick={() => { track("ia_diagnostic_step", { step: at + 1, label: s.id }); setStep(at + 1); }} className="rounded-[14px] bg-ink px-5 py-3 font-extrabold text-white disabled:opacity-50">
              {picked.length === 0 ? "Cochez une réponse" : `Continuer (${picked.length}/${MAX_PICKS})`}
            </button>
          )}
        </div>
      </div>
    );
  }

  const result = answers.path === "perso" ? diagnosePersonal(answers) : diagnose(answers);
  const heading = result.kind === "perso" ? "Voici ce que l’IA peut changer dans votre travail." : `Voici où en est l’autonomie de votre ${result.kind !== "processus" && result.project ? "projet" : "entreprise"}.`;

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Votre résultat</p>
        <h2 className="display text-[1.35rem] leading-tight font-black">{heading}</h2>
        <DiagnosisCard d={result} />
      </div>
      <PathOffer d={result} nextDay={nextDay} />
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
      <Link href={iaPath("/ia#programme")} className="text-center text-[.92rem] font-bold text-muted underline underline-offset-4">Voir le programme sans laisser mes coordonnées</Link>
    </div>
  );
}
