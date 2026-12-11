import { FileText, PenLine } from "lucide-react";
import Link from "next/link";

import { SITES, STATUSES, type BlogSite, type BlogStatus, formatDay } from "@/lib/blog";
import { listForAdmin } from "@/lib/blog-server";

export const dynamic = "force-dynamic";

const STATUS_CLS: Record<BlogStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  review: "bg-amber-100 text-amber-900",
  scheduled: "bg-violet-100 text-violet-900",
  published: "bg-emerald-100 text-emerald-900",
};

/**
 * Blog (Ben, 11/12/2026): both blogs on one screen, the articles to reread
 * first. Read in ten seconds: what waits for me, what goes out when.
 */
export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<{ blog?: string }> }) {
  const { blog } = await searchParams;
  const site = blog === "cissp" || blog === "ia" ? (blog as BlogSite) : undefined;
  const posts = await listForAdmin(site).catch(() => []);
  const order: BlogStatus[] = ["review", "draft", "scheduled", "published"];
  const sorted = [...posts].sort((a, b) => order.indexOf(a.status as BlogStatus) - order.indexOf(b.status as BlogStatus));
  const tab = (k: string | undefined, l: string) => (
    <Link key={l} href={k ? `/admin/blog?blog=${k}` : "/admin/blog"} className={`rounded-full border px-3 py-1 text-sm font-semibold ${site === k ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>{l}</Link>
  );
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><FileText className="size-6 text-accent" aria-hidden />Blog</h1>
        <Link href="/admin/blog/nouveau" className="flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-sm font-bold text-white"><PenLine className="size-4" aria-hidden />Nouvel article</Link>
      </div>
      <p className="mt-1 text-sm text-muted">Les articles à relire d’abord. Les articles programmés et publiés apparaissent aussi dans le calendrier de communication.</p>
      <nav className="mt-4 flex flex-wrap gap-2">{tab(undefined, "Les deux")}{tab("cissp", SITES.cissp)}{tab("ia", SITES.ia)}</nav>
      {sorted.length === 0 ? (
        <p className="mt-6 rounded-xl border border-line bg-white p-4 text-muted">Aucun article pour l’instant.</p>
      ) : (
        <ul className="mt-5 grid gap-2">
          {sorted.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/blog/${p.id}`} className="block rounded-xl border border-line bg-white p-3.5 hover:border-ink">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-bold">{p.title}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLS[p.status as BlogStatus] ?? STATUS_CLS.draft}`}>{STATUSES[p.status as BlogStatus] ?? p.status}</span>
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {SITES[p.site as BlogSite] ?? p.site}{p.publishAt ? ` · ${formatDay(p.publishAt)}` : ""}{p.keyword ? ` · « ${p.keyword} »` : ""}{p.origin === "agent" ? " · proposé par l’agent" : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
