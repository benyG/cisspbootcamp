import { notFound } from "next/navigation";
import Link from "next/link";

import { BlogEditor } from "@/components/blog/BlogEditor";
import { type BlogSite, blogPath, isOnline } from "@/lib/blog";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";

import { removeArticle } from "../actions";

export const dynamic = "force-dynamic";

/** One article to write, reread, program or publish (Ben, 11/12/2026). */
export default async function AdminArticlePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; blog?: string }> }) {
  const { id: raw } = await params;
  const { ok, blog } = await searchParams;
  const id = raw === "nouveau" ? undefined : Number(raw);
  if (id !== undefined && !Number.isInteger(id)) notFound();
  const post = id ? await prisma.blogPost.findUnique({ where: { id } }) : null;
  if (id && !post) notFound();

  const initial: Record<string, string> = post
    ? { site: post.site, title: post.title, slug: post.slug, description: post.description, question: post.question ?? "", keyword: post.keyword ?? "", body: post.body, imageUrl: post.imageUrl ?? "", imageAlt: post.imageAlt ?? "", status: post.status, publishDay: post.publishAt ? post.publishAt.toISOString().slice(0, 10) : "" }
    : { site: blog === "ia" ? "ia" : "cissp", status: "draft" };
  const online = post ? isOnline(post, new Date()) : false;
  const origin = post?.site === "ia" ? iaOrigin(env.NEXT_PUBLIC_APP_URL) : env.NEXT_PUBLIC_APP_URL;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin/blog" className="text-sm text-muted">← Blog</Link>
      <h1 className="mt-3 text-2xl font-bold">{post ? post.title : "Nouvel article"}</h1>
      {ok && <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Enregistré.</p>}
      {post && online && <p className="mt-2 text-sm"><a href={`${origin}${blogPath(post.site as BlogSite, post.slug)}`} target="_blank" rel="noopener" className="font-semibold text-accent underline">Voir l’article en ligne</a></p>}
      {post?.origin === "agent" && <p className="mt-2 text-sm text-muted">Proposé par l’agent : relisez avant de programmer.</p>}
      <BlogEditor id={post?.id} initial={initial} />
      {post && (
        <form action={removeArticle} className="mt-8 border-t border-line pt-4">
          <input type="hidden" name="id" value={post.id} />
          <input type="hidden" name="site" value={post.site} />
          <button className="text-sm font-semibold text-red-700 underline">Supprimer cet article</button>
        </form>
      )}
    </main>
  );
}
