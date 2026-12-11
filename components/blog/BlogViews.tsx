import Link from "next/link";

import { type BlogSite, formatDay, readingMinutes, renderArticle } from "@/lib/blog";
import type { BlogCard } from "@/lib/blog-server";

/**
 * The blog's two views, shared by both sites (Ben, 11/12/2026): the list and
 * the article. Mobile first: one column, readable at 360 px, images lazy and
 * sized so the page does not jump. The call to action leads to each site's
 * free diagnostic, where the blog turns readers into leads.
 */

export type BlogCta = { href: string; label: string; text: string };

const wrap = "mx-auto w-[min(760px,calc(100%-32px))]";

export function BlogIndex({ title, intro, posts, hrefOf, cta }: { title: string; intro: string; posts: BlogCard[]; hrefOf: (slug: string) => string; cta: BlogCta }) {
  return (
    <main className={`${wrap} flex-1 py-10`}>
      <h1 className="display text-[clamp(2rem,6vw,3rem)] leading-tight font-black tracking-[-.03em]">{title}</h1>
      <p className="mt-3 text-[1.05rem] text-ink-2">{intro}</p>
      {posts.length === 0 ? (
        <p className="mt-10 rounded-xl border border-line bg-white p-5 text-muted">Les premiers articles arrivent bientôt.</p>
      ) : (
        <ul className="mt-8 grid gap-4">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={hrefOf(p.slug)} className="group grid gap-3 rounded-2xl border border-line bg-white p-4 hover:border-ink sm:grid-cols-[180px_1fr]">
                {p.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- images live on Vercel Blob; fixed ratio, lazy.
                  <img src={p.imageUrl} alt={p.imageAlt ?? ""} width={360} height={203} loading="lazy" decoding="async" className="aspect-video w-full rounded-xl object-cover" />
                )}
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-bold group-hover:underline">{p.title}</span>
                  <span className="mt-1 block text-sm text-ink-2">{p.description}</span>
                  {p.publishAt && <span className="mt-2 block text-xs text-muted">{formatDay(p.publishAt)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <CtaBox cta={cta} />
    </main>
  );
}

export function BlogArticleView({ site, post, author, backHref, cta }: {
  site: BlogSite;
  post: { title: string; description: string; body: string; imageUrl: string | null; imageAlt: string | null; publishAt: Date };
  author: string;
  backHref: string;
  cta: BlogCta;
}) {
  return (
    <main className={`${wrap} flex-1 py-8`}>
      <nav aria-label="Fil d’Ariane" className="text-sm text-muted"><Link href={backHref} className="hover:underline">← Blog {site === "ia" ? "Bâtisseur IA" : "CISSP Bootcamp"}</Link></nav>
      <article className="mt-4">
        <h1 className="display text-[clamp(1.9rem,6vw,2.8rem)] leading-tight font-black tracking-[-.03em]">{post.title}</h1>
        <p className="mt-3 text-[1.08rem] text-ink-2">{post.description}</p>
        <p className="mt-3 text-sm text-muted">{author} · {formatDay(post.publishAt)} · {readingMinutes(post.body)} min de lecture</p>
        {post.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- see BlogIndex.
          <img src={post.imageUrl} alt={post.imageAlt ?? ""} width={1200} height={675} decoding="async" fetchPriority="high" className="mt-6 aspect-video w-full rounded-2xl object-cover" />
        )}
        <div
          className="mt-6 text-[1.05rem] leading-relaxed text-ink [&_a]:font-semibold [&_a]:text-accent [&_a]:underline [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-accent/40 [&_blockquote]:pl-4 [&_blockquote]:text-ink-2 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_h2]:mt-9 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-bold [&_img]:my-5 [&_img]:rounded-xl [&_li]:mt-1.5 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-4 [&_table]:mt-4 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-line [&_td]:p-2 [&_th]:border [&_th]:border-line [&_th]:bg-slate-50 [&_th]:p-2 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6"
          dangerouslySetInnerHTML={{ __html: renderArticle(post.body) }}
        />
      </article>
      <CtaBox cta={cta} />
    </main>
  );
}

function CtaBox({ cta }: { cta: BlogCta }) {
  return (
    <aside className="mt-10 rounded-2xl border border-accent/25 bg-accent/5 p-5">
      <p className="font-bold">{cta.text}</p>
      <Link href={cta.href} className="mt-3 inline-flex rounded-xl bg-accent px-4 py-2.5 font-bold text-white hover:opacity-90">{cta.label}</Link>
    </aside>
  );
}
