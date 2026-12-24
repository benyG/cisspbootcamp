import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { BRAND_LABEL, CHAIN_BRANDS, CHAIN_MODES, CHAIN_MODE_LABEL, type Deliverable, deliverableHref } from "@/lib/agents/delegation";
import { recentChains } from "@/lib/agents/delegation-server";
import { AGENTS, type AgentId } from "@/lib/agents/registry";
import { prisma } from "@/lib/db";

import { advanceChainAction, cancelChainAction, startChainAction } from "./actions";

const STATUS: Record<string, string> = { assigned: "confiée", running: "en cours", done: "faite", failed: "échec", blocked: "bloquée", cancelled: "annulée" };
const time = (d: Date | null) => (d ? d.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "—");

/**
 * Delegation chains (direction, 19/12/2026): Ben starts one for a brand and an
 * objective; each click runs one step under the agent's own identity.
 */
export async function ChainsSection() {
  const [chains, missions] = await Promise.all([
    recentChains(),
    prisma.ebosAction.findMany({ where: { status: { in: ["received", "started", "delivered", "blocked"] } }, orderBy: { dueOn: "asc" }, take: 20, select: { id: true, actionId: true, brandId: true, title: true } }),
  ]);
  return (
    <section id="chaines" className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
      <h2 className="font-bold">Chaînes de délégation</h2>
      <p className="mt-1 text-muted">Dispatcher confie l’analyse à Strategist, puis la communication à Copywriter, puis contrôle et rend compte. Une étape par clic ; chaque agent agit sous son identité. Rien n’est publié ni envoyé.</p>
      <form action={startChainAction} className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1">Marque
          <select name="brand" className="rounded-lg border border-line px-2 py-1.5">{CHAIN_BRANDS.map((b) => <option key={b} value={b}>{BRAND_LABEL[b]}</option>)}</select>
        </label>
        <label className="grid gap-1">Mode
          <select name="mode" defaultValue="read" className="rounded-lg border border-line px-2 py-1.5">{CHAIN_MODES.map((m) => <option key={m} value={m}>{CHAIN_MODE_LABEL[m]}</option>)}</select>
        </label>
        <label className="grid gap-1 sm:col-span-2">Objectif
          <textarea name="objective" required minLength={10} maxLength={600} rows={2} className="rounded-lg border border-line px-2 py-1.5" placeholder="Ex. : remplir la prochaine cohorte : trouver l’opportunité la plus utile cette semaine" />
        </label>
        <label className="grid gap-1 sm:col-span-2">Mission EBOS (facultatif)
          <select name="ebosActionId" className="rounded-lg border border-line px-2 py-1.5">
            <option value="0">Aucune</option>
            {missions.map((m) => <option key={m.id} value={m.id}>{m.brandId} · {m.actionId} · {m.title}</option>)}
          </select>
        </label>
        <SubmitButton className="justify-self-start rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">Lancer la chaîne</SubmitButton>
      </form>
      {chains.length > 0 && (
        <ul className="mt-4 grid gap-3">
          {chains.map((c) => {
            const open = c.status === "running";
            return (
              <li key={c.id} className="rounded-lg border border-line p-3">
                <p className="font-semibold">Chaîne n°{c.id} · {BRAND_LABEL[c.brandId as keyof typeof BRAND_LABEL] ?? c.brandId} · {STATUS[c.status] ?? c.status} · mode {c.mode}</p>
                <p className="text-xs text-muted">Lancée par {c.assignedBy} le {time(c.createdAt)}{c.ebosActionId ? ` · mission EBOS n°${c.ebosActionId}` : ""}</p>
                <p className="mt-1 text-xs">{c.brief}</p>
                <ol className="mt-2 grid gap-1 text-xs">
                  {c.children.map((t) => (
                    <li key={t.id}>
                      <span className="font-semibold">{t.step}</span> · Dispatcher → {AGENTS[t.assignee as AgentId]?.system ?? t.assignee} · {STATUS[t.status] ?? t.status} · reçue {time(t.receivedAt)} · finie {time(t.finishedAt)}{t.attempts > 1 ? ` · ${t.attempts} essais` : ""}
                      {t.runLogId ? <> · <Link className="underline" href="/admin/journal">journal n°{t.runLogId}</Link></> : null}
                      {(Array.isArray(t.deliverables) ? (t.deliverables as Deliverable[]) : []).map((d) => <span key={`${d.kind}${d.id}`}> · <Link className="underline" href={deliverableHref(d)}>{d.kind} n°{d.id}</Link></span>)}
                      {t.error && <span className="text-red-800"> · {t.error}</span>}
                      {t.report && <details><summary className="cursor-pointer">Rapport</summary><pre className="whitespace-pre-wrap">{t.report.slice(0, 3000)}</pre></details>}
                    </li>
                  ))}
                </ol>
                {c.report && <p className="mt-2 text-xs font-semibold">{c.report}</p>}
                {open && (
                  <div className="mt-2 flex gap-2">
                    <form action={advanceChainAction}><input type="hidden" name="chain" value={c.id} /><SubmitButton className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">Étape suivante</SubmitButton></form>
                    <form action={cancelChainAction}><input type="hidden" name="chain" value={c.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">Annuler</SubmitButton></form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
