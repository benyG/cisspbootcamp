import type { Metadata } from "next";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { UploadForm } from "@/app/admin/documents/UploadForm";
import { prisma } from "@/lib/db";
import { PROGRAMS } from "@/lib/programs";
import { CISSP_OFFERS, MAX_SENDS_PER_DAY, PROSPECT_BRANDS, type ProspectBrand } from "@/lib/prospects/rules";
import { composeEmail, listProspects } from "@/lib/prospects/server";

import { approveDocumentAction, markRepliedAction, recheckAction, suppressAction, withdrawDocumentAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Prospection B2B", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { research: "en recherche", blocked: "bloqué", ready: "prêt", pending: "attend votre accord", sent: "envoyé", replied: "a répondu", declined: "a décliné", closed: "clos" };
const BRAND: Record<ProspectBrand, string> = { cissp: "CISSP Bootcamp", ia: "Bâtisseur IA" };

/**
 * Outbound B2B prospecting (19/12/2026): the files the agents build, one
 * organisation at a time, with what blocks them; the e-mail exactly as it
 * would go; the commercial library Ben approves; the opposition list.
 * Sending is only ever Ben's approval of a request (Admin › Prise MCP › Demandes).
 */
export default async function ProspectionPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; marque?: string }> }) {
  const { ok, erreur, marque } = await searchParams;
  const brand = (PROSPECT_BRANDS as readonly string[]).includes(marque ?? "") ? (marque as ProspectBrand) : undefined;
  const [files, docs, oppositions] = await Promise.all([
    listProspects(brand),
    prisma.document.findMany({ where: { audience: "commercial" }, orderBy: [{ program: "asc" }, { createdAt: "desc" }] }),
    prisma.prospectSuppression.count(),
  ]);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 text-sm">
      <h1 className="text-2xl font-bold">Prospection B2B</h1>
      <p className="mt-1 text-muted">
        Une organisation à la fois, un contact professionnel vu sur une page publique, jamais deviné. Chaque courriel attend votre accord dans « Demandes » ; au plus {MAX_SENDS_PER_DAY} par 24 h ; désinscription en un clic. Les réponses arrivent dans votre boîte : notez-les ici.
      </p>
      {ok && <p className="mt-3 rounded-lg bg-green-50 p-2 text-green-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 p-2 text-red-800">{erreur}</p>}
      <nav className="mt-4 flex gap-3">
        <a href="/admin/prospection" className={!brand ? "font-bold underline" : "underline"}>Toutes</a>
        {PROSPECT_BRANDS.map((b) => <a key={b} href={`/admin/prospection?marque=${b}`} className={brand === b ? "font-bold underline" : "underline"}>{BRAND[b]}</a>)}
      </nav>

      <section className="mt-4 grid gap-3">
        {files.length === 0 && <p className="text-muted">Aucun dossier. Les agents en créent avec l’outil « prospects ».</p>}
        {files.map((p) => {
          const mail = p.contactEmail && p.emailSubject ? composeEmail(p) : null;
          const blocked = (p.blockedReasons as string[] | null) ?? [];
          return (
            <article key={p.id} className="rounded-xl border border-line bg-white p-3">
              <p className="font-semibold">n°{p.id} · {p.organization} ({p.country}) · {BRAND[p.brandId as ProspectBrand]} · {STATUS[p.status] ?? p.status} · score {p.score}</p>
              <p className="text-xs text-muted">Source : <a className="underline" href={p.orgSourceUrl} rel="noreferrer noopener" target="_blank">{p.orgSourceUrl}</a> ({p.orgSourceDate}) · offre {p.offerCode ? (CISSP_OFFERS[p.offerCode as keyof typeof CISSP_OFFERS] ?? p.offerCode) : "—"}</p>
              <p className="mt-1">Besoin ({p.needStatus === "confirmed" ? "confirmé" : "hypothèse"}) : {p.need}</p>
              <p className="mt-1">Contact : {p.contactName ?? "—"}, {p.contactRole ?? "—"} · {p.contactEmail ?? "aucune adresse"} {p.contactVerifiedAt ? `· vérifiée le ${p.contactVerifiedAt.toISOString().slice(0, 10)}` : "· non vérifiée"}{p.legalBasis ? " · intérêt légitime B2B" : ""}</p>
              {blocked.length > 0 && <ul className="mt-2 list-disc pl-5 text-red-800">{blocked.map((b) => <li key={b}>{b}</li>)}</ul>}
              {mail && (
                <details className="mt-2">
                  <summary className="cursor-pointer font-semibold">Courriel tel qu’il partirait</summary>
                  <p className="mt-1 text-xs">À : {mail.to} · Objet : {mail.subject}</p>
                  <pre className="mt-1 whitespace-pre-wrap rounded bg-gray-50 p-2 text-xs">{mail.body}</pre>
                  <p className="text-xs">Pièces : {mail.attachments.map((a) => `${a.name} v${a.version} (${a.sha256.slice(0, 12)})`).join(", ") || "aucune"}</p>
                </details>
              )}
              {p.sentAt && <p className="mt-1 text-xs">Envoyé le {p.sentAt.toISOString().slice(0, 16).replace("T", " ")} UTC{p.delivery ? ` · ${p.delivery}` : ""}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {["research", "blocked", "ready", "pending"].includes(p.status) && <form action={recheckAction}><input type="hidden" name="prospect" value={p.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">Revoir</SubmitButton></form>}
                {p.status === "pending" && <a className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white" href="/admin/mcp/demandes">Lire la demande</a>}
                {p.status === "sent" && (
                  <>
                    <form action={markRepliedAction}><input type="hidden" name="prospect" value={p.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">A répondu</SubmitButton></form>
                    <form action={markRepliedAction}><input type="hidden" name="prospect" value={p.id} /><input type="hidden" name="status" value="declined" /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">A décliné</SubmitButton></form>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <section className="mt-8 rounded-xl border border-line bg-white p-4">
        <h2 className="font-bold">Bibliothèque commerciale</h2>
        <p className="mt-1 text-muted">Plaquettes, programmes et références que vous approuvez. Seuls les documents approuvés de la même marque peuvent être joints ; leur empreinte est figée avec chaque courriel. Jamais un document de participant.</p>
        <ul className="mt-3 grid gap-2">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2">
              <span className="flex-1">{d.name} · {PROGRAMS[d.program as keyof typeof PROGRAMS]?.name ?? d.program} · {d.language} · v{d.version} · {Math.round(d.size / 1024)} Ko · {d.approvedAt ? `approuvé (${d.sha256?.slice(0, 12)})` : "à approuver"}</span>
              <form action={d.approvedAt ? withdrawDocumentAction : approveDocumentAction}><input type="hidden" name="document" value={d.id} /><SubmitButton className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">{d.approvedAt ? "Retirer" : "Approuver"}</SubmitButton></form>
            </li>
          ))}
        </ul>
        <div className="mt-3"><UploadForm programs={Object.values(PROGRAMS).map((p) => ({ code: p.code, name: p.name }))} audience="commercial" /></div>
      </section>

      <section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className="font-bold">Liste d’opposition ({oppositions})</h2>
        <p className="mt-1 text-muted">Ces adresses ne sont plus jamais contactées (désinscription, rebond, plainte, ou votre choix). Elles sont gardées sous forme d’empreinte seulement.</p>
        <form action={suppressAction} className="mt-2 flex gap-2">
          <input name="email" type="email" required placeholder="adresse@organisation.com" className="flex-1 rounded-lg border border-line px-2 py-1.5" />
          <SubmitButton className="rounded-lg border border-line px-3 py-1.5 font-semibold">Ajouter</SubmitButton>
        </form>
      </section>
    </main>
  );
}
