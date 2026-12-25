"use client";

import { ListChecks, Timer } from "lucide-react";
import { useEffect, useState } from "react";

import { EXAM_MINUTES, PROGRAMME_QUESTIONS, type ProgrammeKind } from "@/lib/examboot/programme-shared";

type Phase = { state: "idle" | "creating" | "error" | "busy" | "gaveup" } | { state: "waiting"; code: string } | { state: "done"; correct: number; questions: number };

const POLL_MS = 10_000;
const LABELS: Record<ProgrammeKind, string> = { test: "Démarrer un test", exam: "Simuler un examen" };
const ICONS = { test: ListChecks, exam: Timer };
const NAMES: Record<ProgrammeKind, string> = { test: "Votre test", exam: "Votre examen" };

/** One button: opens the questions in a new tab, then waits for the score. */
function useDomainTest(domain: number, kind: ProgrammeKind) {
  const [phase, setPhase] = useState<Phase>({ state: "idle" });
  const code = phase.state === "waiting" ? phase.code : null;

  useEffect(() => {
    if (!code) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      try {
        const res = await fetch(`/api/examboot/test/${encodeURIComponent(code)}`, { cache: "no-store" });
        const data = res.ok ? ((await res.json()) as { status: string; correct: number | null; questions: number; expired: boolean }) : null;
        if (stopped) return;
        if (data?.status === "completed") return setPhase({ state: "done", correct: data.correct ?? 0, questions: data.questions });
        if (data?.expired) return setPhase({ state: "gaveup" });
      } catch {
        /* the next try will do */
      }
      if (!stopped) timer = window.setTimeout(tick, POLL_MS);
    };
    timer = window.setTimeout(tick, POLL_MS);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [code]);

  const start = async () => {
    setPhase({ state: "creating" });
    // Opened on the click itself, otherwise phones block it.
    const tab = window.open("", "_blank");
    try {
      const res = await fetch("/api/examboot/domaine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ domain, kind }) });
      if (!res.ok) { tab?.close(); return setPhase({ state: res.status === 429 ? "busy" : "error" }); }
      const data = (await res.json()) as { code: string; url: string };
      if (tab) { tab.opener = null; tab.location.href = data.url; } else window.location.href = data.url;
      setPhase({ state: "waiting", code: data.code });
    } catch {
      tab?.close();
      setPhase({ state: "error" });
    }
  };
  return { phase, setPhase, start };
}

function told(kind: ProgrammeKind, phase: Phase): string | null {
  switch (phase.state) {
    case "creating": return "Nous préparons vos questions…";
    case "waiting": return `${NAMES[kind]} est ouvert dans un autre onglet. Le score s’affichera ici.`;
    case "done": return `${NAMES[kind]} : ${phase.correct} sur ${phase.questions}.${phase.correct < phase.questions ? " Revoyez les notions du domaine, puis recommencez : les questions changent." : " Sans faute."}`;
    case "gaveup": return `${NAMES[kind]} n’est pas terminé. Vous pouvez le reprendre.`;
    case "busy": return "Beaucoup de monde en ce moment. Réessayez dans une minute.";
    case "error": return "Les questions n’ont pas pu être préparées. Réessayez dans un instant.";
    default: return null;
  }
}

/** The two ways to be questioned on a domain, on ExamBoot, without an account. */
export function DomainTest({ domain }: { domain: number }) {
  const test = useDomainTest(domain, "test"), exam = useDomainTest(domain, "exam");
  const setters = { test: test.setPhase, exam: exam.setPhase };

  // Coming back to the page: the last score is shown again, an open test is waited for.
  useEffect(() => {
    let gone = false;
    fetch(`/api/examboot/domaine?d=${domain}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: { kind: ProgrammeKind; code: string; status: string; correct: number | null; questions: number }[]) => {
        if (gone) return;
        for (const r of rows) setters[r.kind](r.status === "completed" ? { state: "done", correct: r.correct ?? 0, questions: r.questions } : { state: "waiting", code: r.code });
      })
      .catch(() => { /* the buttons still work */ });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- state setters never change
  }, [domain]);

  return (
    <div className="at-ask">
      <div>
        {([["test", test], ["exam", exam]] as const).map(([kind, one]) => { const Icon = ICONS[kind]; return (
          <button key={kind} type="button" className="at-tool" data-kind={kind} onClick={one.start} disabled={one.phase.state === "creating"}><Icon size={19} aria-hidden />{LABELS[kind]}</button>
        ); })}
      </div>
      <p>{PROGRAMME_QUESTIONS} questions sur ExamBoot, sans compte. Le test montre les corrections. L’examen dure {EXAM_MINUTES} minutes, sans correction.</p>
      <div aria-live="polite">{([["test", test], ["exam", exam]] as const).map(([kind, one]) => { const text = told(kind, one.phase); return text && <p key={kind} data-state={one.phase.state}>{text}</p>; })}</div>
    </div>
  );
}
