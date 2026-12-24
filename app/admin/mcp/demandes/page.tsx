import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { RequestVideo } from "@/components/admin/RequestVideo";
import { prisma } from "@/lib/db";
import { levelsInForce } from "@/lib/mcp/approve";
import { currentValues, editableFields } from "@/lib/mcp/request-edit";
import { KIND_LABEL, expireRequests } from "@/lib/mcp/requests";

import { decideMcpRequestAction, editMcpRequestAction } from "../actions";

export const dynamic = "force-dynamic";
// A validated request may publish on LinkedIn or send a batch of e-mails.
export const maxDuration = 300;

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const STATUS: Record<string, { label: string; style: string }> = {
  done: { label: "Fait", style: "bg-[var(--color-accent-soft)] text-[var(--color-accent-ink)]" },
  failed: { label: "Échec", style: "bg-red-50 text-red-800" },
  rejected: { label: "Refusée", style: "bg-slate-100 text-slate-700" },
  expired: { label: "Expirée", style: "bg-slate-100 text-slate-700" },
  running: { label: "En cours", style: "bg-sky-50 text-sky-800" },
};

/**
 * Lot 3 of the MCP plug (docs/MCP.md): what Claude prepared and waits for
 * Ben. Each request says in plain words what will happen; "Valider" runs it
 * through the same code as the admin's own button, once.
 */
export default async function McpRequestsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  await expireRequests();
  const [pending, recent, asked] = await Promise.all([
    prisma.mcpRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" } }),
    prisma.mcpRequest.findMany({ where: { status: { not: "pending" } }, orderBy: { createdAt: "desc" }, take: 15 }),
    // Validations an agent asked for, still open: one link each (Avec mon oui).
    prisma.mcpApprovalChallenge.findMany({ where: { status: "pending", expiresAt: { gt: new Date() } }, orderBy: { createdAt: "asc" }, select: { id: true, clientName: true, requests: true, expiresAt: true } }).catch(() => []),
  ]);
  // Which agent asked for Ben's code validation, by name (§3.4); the level in force for each waiting request.
  const relayIds = [...new Set(recent.flatMap((r) => (r.approvalClientId ? [r.approvalClientId] : [])))];
  const [relays, levels] = await Promise.all([
    relayIds.length ? prisma.mcpClient.findMany({ where: { clientId: { in: relayIds } }, select: { clientId: true, name: true } }).then((c) => new Map(c.map((x) => [x.clientId, x.name]))) : new Map<string, string>(),
    levelsInForce(pending, new Date()).catch(() => new Map<number, string>()),
  ]);
  const editing = new Map(await Promise.all(pending.filter((r) => editableFields(r.kind, r.payload).length).map(async (r) => [r.id, { fields: editableFields(r.kind, r.payload), values: await currentValues(r.kind, r.payload) }] as const)));

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin/mcp" className="text-sm text-muted">← Prise MCP</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="size-6 shrink-0 text-accent" aria-hidden />Demandes de Claude à valider</h1>
      <p className="mt-1 text-sm text-muted">Paiements, envois, publication immédiate, prix, suppressions : Claude les prépare, rien ne se fait sans votre clic, sauf ce que vous avez délégué (<Link href="/admin/mcp/delegation" className="underline">Délégation</Link>). Les courriels (prospection comprise), messages et posts se modifient ici avant de valider, ou par votre IA dans la conversation (outils get_request et edit_request) : vous validez ensuite. Une demande non traitée expire au bout de 7 jours.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erreur}</p>}

      {asked.length > 0 && (
        <section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <h2 className="font-bold">Validations demandées par vos agents</h2>
          <ul className="mt-2 grid gap-1.5">
            {asked.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{c.clientName} · {Array.isArray(c.requests) ? `${c.requests.length} demande${c.requests.length > 1 ? "s" : ""}` : ""} · jusqu’à {when.format(c.expiresAt)} UTC</span>
                <Link href={`/admin/mcp/valider/${c.id}`} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white">Ouvrir</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pending.length === 0 ? (
        <p className="mt-5 rounded-xl border border-line bg-white p-4 text-sm text-muted">Aucune demande en attente.</p>
      ) : (
        <ul className="mt-5 grid gap-3">
          {pending.map((r) => {
            const [title, ...lines] = r.summary.split("\n");
            return (
              <li key={r.id} className="rounded-xl border border-line border-l-4 border-l-amber-400 bg-white p-4">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">N°{r.id} · {title} · {r.clientName} · {when.format(r.createdAt)}{r.revisions ? ` · modifiée ${r.revisions} fois` : ""}</p>
                <p className="mt-2 text-sm whitespace-pre-line break-words">{lines.join("\n")}</p>
                <RequestVideo kind={r.kind} payload={r.payload} />
                {levels.get(r.id) === "ben_chat" && !r.humanReviewRequired && <p className="mt-2 text-xs font-semibold text-accent-ink">Avec mon oui : votre agent peut vous envoyer un lien pour la valider avec votre code. Vous pouvez aussi valider ici.</p>}
                {r.humanReviewRequired && <p className="mt-2 text-xs font-semibold text-amber-900">Validation humaine obligatoire (modifiée par vous ou supervisée).</p>}
                {r.reviewNote && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs whitespace-pre-line text-amber-900">{r.reviewNote}</p>}
                {editing.has(r.id) && (
                  <details className="mt-3 rounded-lg border border-line">
                    <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Modifier avant de valider</summary>
                    <form action={editMcpRequestAction} className="grid gap-2 border-t border-line p-3">
                      <input type="hidden" name="requestId" value={r.id} />
                      <input type="hidden" name="revisions" value={r.revisions} />
                      {editing.get(r.id)!.fields.map((f) => (
                        <label key={f.key} className="grid gap-1 text-sm">
                          <span className="font-semibold">{f.label}</span>
                          {f.rows > 1 ? (
                            <textarea name={`f:${f.key}`} rows={f.rows} maxLength={f.max} defaultValue={editing.get(r.id)!.values[f.key]} className="rounded-lg border border-line px-3 py-2 text-base" />
                          ) : (
                            <input name={`f:${f.key}`} maxLength={f.max} defaultValue={editing.get(r.id)!.values[f.key]} className="rounded-lg border border-line px-3 py-2 text-base" />
                          )}
                        </label>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        <SubmitButton name="then" value="approve" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Enregistrer et valider</SubmitButton>
                        <SubmitButton name="then" value="save" className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Enregistrer</SubmitButton>
                      </div>
                    </form>
                  </details>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={decideMcpRequestAction}><input type="hidden" name="requestId" value={r.id} /><input type="hidden" name="revisions" value={r.revisions} /><input type="hidden" name="decision" value="approve" /><SubmitButton className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Valider</SubmitButton></form>
                  <form action={decideMcpRequestAction}><input type="hidden" name="requestId" value={r.id} /><input type="hidden" name="decision" value="reject" /><SubmitButton className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Refuser</SubmitButton></form>
                  <span className="self-center text-xs text-muted">Expire le {when.format(r.expiresAt)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {recent.length > 0 && (
        <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
          <h2 className="font-bold">Dernières demandes traitées</h2>
          <ul className="mt-2 grid gap-2">
            {recent.map((r) => {
              const s = STATUS[r.status] ?? { label: r.status, style: "bg-slate-100" };
              return (
                <li key={r.id} className="flex items-start gap-2.5">
                  <span className={"mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase " + s.style}>{s.label}</span>
                  <span className="min-w-0">N°{r.id} · {KIND_LABEL[r.kind] ?? r.kind} · {r.summary.split("\n")[1] ?? ""}{r.decidedBy === "ben_chat" ? (
                    <span className="block text-xs font-semibold text-accent-ink">
                      Validée par Ben avec son code dans l’admin, à la demande de {relays.get(r.approvalClientId ?? "") ?? r.approvalClientId ?? "un agent"}, le {r.decidedAt ? when.format(r.decidedAt) : ""} UTC
                      <details className="font-normal text-ink-2"><summary className="cursor-pointer">Texte exact approuvé{r.approvalWords ? " et réponse citée" : ""}</summary><span className="block whitespace-pre-line">{r.summary}</span>{r.approvalWords && <span className="mt-1 block italic">« {r.approvalWords} » (cité par l’agent)</span>}</details>
                    </span>
                  ) : r.decidedBy && r.decidedBy !== "ben" && <span className="block text-xs font-semibold text-accent-ink">{r.decidedBy === "agent_refusal" ? "Refusée par un agent" : `Décidée par ${r.decidedBy === "agent" ? "l’agent (délégation)" : "l’agent validateur (délégation)"}`}</span>}{r.result && <span className="block text-xs text-muted">{r.result}</span>}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
