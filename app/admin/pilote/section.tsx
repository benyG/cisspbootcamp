import { Bot } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { prisma } from "@/lib/db";
import { automationState } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";
import { AGENT_CAP_MAX, AGENT_CAP_MIN, PILOT_HOUR_UTC, PILOT_MAX_TOOL_CALLS, PILOT_MODE_HINT, PILOT_MODE_LABEL } from "@/lib/pilot/rules";
import { loadPilot } from "@/lib/pilot/server";

import { runPilotNowAction, savePilotAction } from "./actions";


const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const STATUS: Record<string, string> = { running: "En cours", done: "Terminé", incomplete: "Suite au prochain passage (plafond atteint)", stopped: "Arrêté (budget ou arrêt général)", failed: "Interrompu" };

/**
 * The automatic pilot (Ben, 28/11), shown in Pilotage › Équipe IA since 16/12: once a day, an AI agent moves the
 * campaigns forward with the same tools as Ben's own agent, within the
 * delegation, and reports. Mode, standing instructions, runs and reports.
 */
export async function PilotSection() {
  const [settings, guardrails, runs] = await Promise.all([
    loadPilot(),
    loadGuardrails(),
    prisma.pilotRun.findMany({ orderBy: { startedAt: "desc" }, take: 10 }),
  ]);
  const state = automationState(guardrails, "pilot");

  return (
    <section id="pilote" className="mt-8 scroll-mt-6 rounded-2xl border border-line bg-slate-50 p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Bot className="size-5 shrink-0 text-accent" aria-hidden />Dispatcher (pilote automatique)</h2>
      <p className="mt-1 text-sm text-muted">Réveillé tout seul par une mission d’EBOS ou un travail rendu, il découpe, confie, tranche et rend la mission. Une fois par jour, après {PILOT_HOUR_UTC} h (UTC), il fait aussi le service du jour (prospects chauds, inscriptions en attente) et vous envoie son rapport. Ce qui écrit à quelqu’un, encaisse, publie ou supprime passe par une demande, que votre <Link href="/admin/mcp/delegation" className="underline">Délégation</Link> décide. Au plus {settings.maxToolCalls} actions par passage (réglable ci-dessous) ; budget IA et garde-fous s’appliquent.</p>
      {state !== "on" && settings.mode !== "off" && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{state === "stopped" ? "Arrêt général en place" : "Le pilote est éteint"} : il ne tourne pas. <Link href="/admin/controle" className="underline">Onglet Aujourd’hui</Link></p>}

      <form action={savePilotAction} className="mt-5 grid gap-4 rounded-xl border border-line bg-white p-4">
        {/* The mode is set in the control tower only (audit, 10/12). */}
        <input type="hidden" name="mode" value={settings.mode} />
        <p className="text-sm"><b>Mode : {PILOT_MODE_LABEL[settings.mode]}</b> ({PILOT_MODE_HINT[settings.mode]}). Il se règle dans l’onglet <Link href="/admin/controle" className="font-semibold underline">Aujourd’hui</Link>.</p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-bold">Vos consignes</span>
          <span className="text-muted">Ce qui compte ce mois-ci, ce qu’il doit éviter. Exemple : « Priorité à la cohorte CISSP de janvier. Pas de publicité payante. Une animation par semaine au plus. »</span>
          <textarea name="brief" rows={5} maxLength={2000} defaultValue={settings.brief} className="mt-1 rounded-lg border border-line px-3 py-2 text-base" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-bold">Plafond d’actions par passage</span>
          <span className="text-muted">Appels d’outils au plus, échecs et refus compris ({AGENT_CAP_MIN} à {AGENT_CAP_MAX}, {PILOT_MAX_TOOL_CALLS} par défaut). Une reprise n’a que le reste du jour.</span>
          <input type="number" name="maxToolCalls" min={AGENT_CAP_MIN} max={AGENT_CAP_MAX} defaultValue={settings.maxToolCalls} className="mt-1 w-24 rounded-lg border border-line px-3 py-2 text-base" />
        </label>
        <SubmitButton className="justify-self-start rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white">Enregistrer</SubmitButton>
      </form>

      <form action={runPilotNowAction} className="mt-3">
        <SubmitButton disabled={settings.mode === "off"} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50">Lancer un passage maintenant</SubmitButton>
        <span className="ml-2 text-xs text-muted">Quelques minutes ; la page attend la fin.</span>
      </form>

      <section className="mt-6 grid gap-3">
        <h2 className="font-bold">Derniers passages</h2>
        {runs.length === 0 && <p className="text-sm text-muted">Aucun passage pour l’instant.</p>}
        {runs.map((r) => {
          const actions = (Array.isArray(r.actions) ? r.actions : []) as Array<{ tool: string; ok: boolean; args: string; error?: string }>;
          return (
            <article key={r.id} className="rounded-xl border border-line bg-white p-4 text-sm">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">N°{r.id} · {when.format(r.startedAt)} · {PILOT_MODE_LABEL[r.mode as keyof typeof PILOT_MODE_LABEL] ?? r.mode} · {r.trigger === "admin" ? "lancé par vous" : r.trigger === "resume" ? "reprise automatique" : r.trigger === "wake" ? "réveillé par son travail" : "automatique"} · {STATUS[r.status] ?? r.status}</p>
              {r.error && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-red-800">{r.error}</p>}
              {r.report && <div className="mt-2 whitespace-pre-line break-words">{r.report}</div>}
              {actions.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-semibold">{actions.length} action(s) d’outil</summary>
                  <ol className="mt-1 grid list-decimal gap-0.5 pl-5 text-xs text-muted">
                    {actions.map((a, i) => <li key={i} className="break-all"><span className={a.ok ? "text-ink-2" : "text-red-700"}>{a.tool}</span> {a.args}{!a.ok && <span className="block text-red-700">Échec : {a.error ?? "raison non enregistrée"}</span>}</li>)}
                  </ol>
                </details>
              )}
            </article>
          );
        })}
      </section>
    </section>
  );
}
