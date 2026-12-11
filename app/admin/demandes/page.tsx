import { Building2, FileText, Settings2 } from "lucide-react";
import Link from "next/link";

import { COMPANY_PROGRAMS, type CompanyProgram, companyRequests, filterCompanyRequests } from "@/lib/company-requests";
import { prisma } from "@/lib/db";
import { FUNCTIONS, type FunctionKey, SIZES, type SizeKey } from "@/lib/enterprise";
import { countryLabel, quoteSummary } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const pill = (r: { toHandle: boolean; closed: boolean; status: string }) => (r.toHandle ? "bg-amber-50 text-amber-900" : r.status === "won" ? "bg-accent-soft text-accent-ink" : r.status === "lost" ? "bg-red-50 text-red-800" : "bg-paper text-muted");

/**
 * Demandes entreprises (audit, 10/12): the CISSP / CC team quotes and the
 * Bâtisseur IA requests in one inbox, by programme. Each opens its own
 * sheet, where the offer is prepared as before.
 */
export default async function CompanyRequestsPage({ searchParams }: { searchParams: Promise<{ programme?: string; tout?: string }> }) {
  const sp = await searchParams;
  const program = sp.programme && sp.programme in COMPANY_PROGRAMS ? (sp.programme as CompanyProgram) : null;
  const open = sp.tout !== "1";
  const [quotes, enterprises] = await Promise.all([
    prisma.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.enterpriseRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  const all = companyRequests(
    quotes.map((q) => ({ id: q.id, organization: q.organization, contactName: q.contactName, country: q.country, status: q.status, createdAt: q.createdAt, summary: quoteSummary(q as Parameters<typeof quoteSummary>[0]) })),
    enterprises.map((e) => ({ id: e.id, organization: e.organization, contactName: e.contactName, country: e.country, status: e.status, createdAt: e.createdAt, summary: [SIZES[e.size as SizeKey] ?? e.size, ...(Array.isArray(e.functions) ? (e.functions as string[]) : []).map((f) => FUNCTIONS[f as FunctionKey] ?? f)].join(" · ") })),
  );
  const rows = filterCompanyRequests(all, { program, open });
  const toHandle = (p: CompanyProgram | null) => all.filter((r) => r.toHandle && (!p || r.program === p)).length;
  const href = (p: CompanyProgram | null, tout = !open) => `/admin/demandes?${new URLSearchParams({ ...(p ? { programme: p } : {}), ...(tout ? { tout: "1" } : {}) })}`;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Building2 className="size-6 shrink-0 text-accent" aria-hidden />Demandes entreprises</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/admin/devis/offre" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 font-semibold"><FileText className="size-4 text-accent" aria-hidden />Offre CISSP / CC libre</Link>
          <Link href="/admin/entreprises/offre" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 font-semibold"><Settings2 className="size-4 text-accent" aria-hidden />Catalogue Bâtisseur IA</Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted">Les demandes de formation d’équipe CISSP / CC (page /entreprises) et du Bâtisseur IA (page /ia/entreprises), au même endroit. {toHandle(null) ? <b className="text-ink">{toHandle(null)} à traiter.</b> : "Rien à traiter."}</p>

      <nav className="mt-4 flex flex-wrap items-center gap-1.5 text-sm" aria-label="Filtrer">
        {([null, "cert", "ia"] as const).map((p) => (
          <Link key={p ?? "all"} href={href(p)} aria-current={program === p ? "page" : undefined} className={`rounded-full border px-3 py-1 ${program === p ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>{p ? COMPANY_PROGRAMS[p] : "Tout"}{toHandle(p) ? ` · ${toHandle(p)} à traiter` : ""}</Link>
        ))}
        <Link href={href(program, open)} className="ml-auto text-xs text-muted underline">{open ? "Afficher aussi les demandes closes" : "Masquer les demandes closes"}</Link>
      </nav>

      {rows.length ? (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="text-xs tracking-[.06em] text-muted uppercase"><tr><th className="px-3 py-2">Reçue</th><th className="px-3 py-2">Organisation</th><th className="px-3 py-2">Programme</th><th className="px-3 py-2">Besoin</th><th className="px-3 py-2">État</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.program}${r.id}`} className="border-t border-line">
                  <td className="px-3 py-2 whitespace-nowrap">{day(r.createdAt)}</td>
                  <td className="px-3 py-2"><Link href={r.href} className="font-bold hover:underline">{r.organization}</Link><span className="block text-xs text-muted">{r.contact} · {countryLabel(r.country)}</span></td>
                  <td className="px-3 py-2 whitespace-nowrap">{COMPANY_PROGRAMS[r.program]}</td>
                  <td className="px-3 py-2 text-xs">{r.summary || "—"}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap ${pill(r)}`}>{r.statusLabel}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-4 rounded-xl border border-line bg-white p-4 text-sm text-muted">{all.length ? "Aucune demande sous ce filtre." : "Aucune demande pour l’instant."}</p>}
    </main>
  );
}
