import type { LeadStatus, Prisma } from "@prisma/client";
import { Users } from "lucide-react";
import Link from "next/link";

import { prisma } from "@/lib/db";
import { HOT_LEAD_THRESHOLD, heatColor } from "@/lib/scoring";

export const dynamic = "force-dynamic";

const STATUS: Record<LeadStatus, string> = { new: "Nouveau", contacted: "Contacté", booked: "RDV pris", called: "Appelé", registered: "Inscrit", nurture: "À recontacter", lost: "Perdu" };
const STATUS_KEYS = Object.keys(STATUS) as LeadStatus[];
const PAGE_SIZE = 25;

type Search = { q?: string; supprime?: string; statut?: string; chauds?: string; page?: string };

/**
 * All the leads (Ben, 11/12/2026: « imagine 400 prospects »): a search, one
 * filter per status with its count, the hot ones, and pages of 25, hottest
 * first. The filters stay in the address, so a filtered list can be
 * bookmarked or shared.
 */
export default async function LeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q, supprime, statut, chauds, page: rawPage } = await searchParams;
  const status = STATUS_KEYS.includes(statut as LeadStatus) ? (statut as LeadStatus) : undefined;
  const hot = chauds === "1";
  const search: Prisma.LeadWhereInput | undefined = q ? { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { email: { contains: q } }] } : undefined;
  const where: Prisma.LeadWhereInput = { ...search, ...(status ? { status } : {}), ...(hot ? { heatScore: { gte: HOT_LEAD_THRESHOLD } } : {}) };

  const [total, byStatus, hotCount] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.groupBy({ by: ["status"], where: search, _count: { _all: true } }),
    prisma.lead.count({ where: { ...search, heatScore: { gte: HOT_LEAD_THRESHOLD } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(rawPage) || 1));
  const leads = await prisma.lead.findMany({ where, orderBy: [{ heatScore: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const countOf = (s: LeadStatus) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  const all = byStatus.reduce((sum, b) => sum + b._count._all, 0);

  const href = (o: Partial<Record<"statut" | "chauds" | "page", string | undefined>>) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    const next = { statut: status, chauds: hot ? "1" : undefined, ...o };
    if (next.statut) p.set("statut", next.statut);
    if (next.chauds) p.set("chauds", next.chauds);
    if (next.page && next.page !== "1") p.set("page", next.page);
    const s = p.toString();
    return `/admin/leads${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) => `shrink-0 rounded-full border px-3 py-1 text-sm font-semibold ${active ? "border-ink bg-ink text-white" : "border-line bg-white"}`;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Aujourd&apos;hui</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Users className="size-6 shrink-0 text-accent" aria-hidden />Leads <span className="text-base font-semibold text-muted">{all}</span></h1>
      {supprime && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Lead supprimé, avec tout son historique.</p>}
      <form className="mt-4">
        {status && <input type="hidden" name="statut" value={status} />}
        {hot && <input type="hidden" name="chauds" value="1" />}
        <input name="q" defaultValue={q} placeholder="Chercher un nom ou un e-mail" className="w-full rounded-lg border border-line px-3 py-2.5" />
      </form>
      <nav aria-label="Filtrer" className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        <Link href={href({ statut: undefined, chauds: undefined, page: undefined })} className={chip(!status && !hot)}>Tous {all}</Link>
        <Link href={href({ chauds: hot ? undefined : "1", page: undefined })} className={chip(hot)}>Chauds {hotCount}</Link>
        {STATUS_KEYS.filter((s) => countOf(s) > 0 || s === status).map((s) => (
          <Link key={s} href={href({ statut: status === s ? undefined : s, page: undefined })} className={chip(status === s)}>{STATUS[s]} {countOf(s)}</Link>
        ))}
      </nav>
      <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-line bg-white">
        {leads.map((l) => (
          <li key={l.id}>
            <Link href={`/admin/leads/${l.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0"><span className="block truncate font-semibold">{l.firstName} {l.lastName}</span><span className="text-sm text-muted">{l.country} · {STATUS[l.status]}{l.unsubscribedAt ? " · désinscrit" : ""}</span></span>
              <span className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-black text-white" style={{ background: heatColor(l.heatScore) }}>{l.heatScore}</span>
            </Link>
          </li>
        ))}
        {leads.length === 0 && <li className="px-4 py-3 text-sm text-muted">Aucun lead.</li>}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
          {page > 1 ? <Link href={href({ page: String(page - 1) })} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold">← Précédents</Link> : <span />}
          <span className="text-muted">Page {page} sur {pages} · {total} lead{total > 1 ? "s" : ""}</span>
          {page < pages ? <Link href={href({ page: String(page + 1) })} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold">Suivants →</Link> : <span />}
        </nav>
      )}
    </main>
  );
}
