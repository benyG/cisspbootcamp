import { notFound } from "next/navigation";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { BlogEditor } from "@/components/blog/BlogEditor";
import { type BlogSite, blogPath, isOnline } from "@/lib/blog";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";

import { TEMPLATES } from "@/lib/marketing/templates";

import { MOTION_FORMATS } from "@/lib/marketing/motion/storyboard";

import { createShortAction, generateCoverAction, removeArticle } from "../actions";

export const dynamic = "force-dynamic";

/** One article to write, reread, program or publish (Ben, 11/12/2026). */
export default async function AdminArticlePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; blog?: string; image?: string; short?: string }> }) {
  const { id: raw } = await params;
  const { ok, blog, image, short } = await searchParams;
  const id = raw === "nouveau" ? undefined : Number(raw);
  if (id !== undefined && !Number.isInteger(id)) notFound();
  const post = id ? await prisma.blogPost.findUnique({ where: { id } }) : null;
  if (id && !post) notFound();

  const initial: Record<string, string> = post
    ? { site: post.site, title: post.title, slug: post.slug, description: post.description, question: post.question ?? "", keyword: post.keyword ?? "", body: post.body, imageUrl: post.imageUrl ?? "", imageAlt: post.imageAlt ?? "", status: post.status, publishDay: post.publishAt ? post.publishAt.toISOString().slice(0, 10) : "" }
    : { site: blog === "ia" ? "ia" : "cissp", status: "draft" };
  const online = post ? isOnline(post, new Date()) : false;
  const shorts = post ? await prisma.marketingAnimation.findMany({ where: { blogPostId: post.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, title: true, status: true } }) : [];
  const origin = post?.site === "ia" ? iaOrigin(env.NEXT_PUBLIC_APP_URL) : env.NEXT_PUBLIC_APP_URL;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin/blog" className="text-sm text-muted">← Blog</Link>
      <h1 className="mt-3 text-2xl font-bold">{post ? post.title : "Nouvel article"}</h1>
      {ok && <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Enregistré.</p>}
      {post && online && <p className="mt-2 text-sm"><a href={`${origin}${blogPath(post.site as BlogSite, post.slug)}`} target="_blank" rel="noopener" className="font-semibold text-accent underline">Voir l’article en ligne</a></p>}
      {post?.origin === "agent" && <p className="mt-2 text-sm text-muted">Proposé par l’agent : relisez avant de programmer.</p>}
      {post && (
        <section className="mt-5 rounded-xl border border-line bg-white p-4 text-sm">
          <h2 className="font-bold">Image d’accompagnement</h2>
          <p className="mt-1 text-muted">Obligatoire pour programmer ou publier. Générée aux couleurs de la marque, au format des cartes de partage (1200 × 630).</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- the cover is served by our own route, already at its final size */}
          {post.imageUrl && <img src={post.imageUrl} alt={post.imageAlt ?? ""} className="mt-3 w-full rounded-lg border border-line" />}
          {image && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-red-800">{image}</p>}
          <form action={generateCoverAction} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={post.id} />
            <label className="grid gap-1"><span className="font-semibold">Scène de la photo</span><textarea name="scene" rows={2} required minLength={15} maxLength={650} placeholder="Une responsable sécurité présente une carte des risques à son comité de direction." className="rounded-lg border border-line px-3 py-2 text-base" /></label>
            <label className="grid gap-1"><span className="font-semibold">Texte alternatif</span><input name="alt" required minLength={10} maxLength={200} defaultValue={post.imageAlt ?? ""} className="rounded-lg border border-line px-3 py-2 text-base" /></label>
            <label className="grid gap-1"><span className="font-semibold">Titre sur l’image (facultatif, 70 caractères)</span><input name="headline" maxLength={70} className="rounded-lg border border-line px-3 py-2 text-base" /></label>
            <label className="grid gap-1"><span className="font-semibold">Modèle</span>
              <select name="template" defaultValue="" className="rounded-lg border border-line px-3 py-2 text-base">
                <option value="">Au hasard</option>
                {Object.entries(TEMPLATES[post.site === "ia" ? "ia" : "cert"]).map(([key, t]) => <option key={key} value={key}>{t.label} : {t.hint}</option>)}
              </select>
            </label>
            <SubmitButton className="justify-self-start rounded-lg bg-ink px-4 py-2 font-semibold text-white">{post.imageUrl ? "Générer une nouvelle image" : "Générer l’image"}</SubmitButton>
            <p className="text-xs text-muted">Une à deux minutes. L’image remplace la précédente.</p>
          </form>
        </section>
      )}
      {post && (post.status === "published" || post.status === "scheduled") && (
        <section className="mt-5 rounded-xl border border-line bg-white p-4 text-sm">
          <h2 className="font-bold">Short vidéo</h2>
          <p className="mt-1 text-muted">Une courte vidéo qui raconte l’article comme une histoire et finit en invitant à le lire. Elle s’ouvre en brouillon dans le studio : rien n’est rendu ni publié ici.</p>
          {short && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-red-800">{short}</p>}
          {shorts.length > 0 && (
            <ul className="mt-3 grid gap-1">
              {shorts.map((s) => <li key={s.id}><Link href={`/admin/marketing/animations/${s.id}`} className="font-semibold text-accent underline">{s.title}</Link> <span className="text-muted">({s.status === "ready" ? "MP4 prêt" : s.status === "rendering" ? "rendu en cours" : "brouillon"})</span></li>)}
            </ul>
          )}
          <form action={createShortAction} className="mt-3 grid gap-2">
            <input type="hidden" name="id" value={post.id} />
            <label className="grid gap-1"><span className="font-semibold">Format</span>
              <select name="format" defaultValue="vertical" className="rounded-lg border border-line px-3 py-2 text-base">
                {Object.entries(MOTION_FORMATS).map(([key, f]) => <option key={key} value={key}>{f.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1"><span className="font-semibold">Consigne (facultative)</span><input name="brief" maxLength={1200} placeholder="L’angle, le public, le ton…" className="rounded-lg border border-line px-3 py-2 text-base" /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="footage" className="size-4" />Ajouter des plans filmés MiniMax (facturés par MiniMax)</label>
            <SubmitButton className="justify-self-start rounded-lg bg-ink px-4 py-2 font-semibold text-white">{shorts.length ? "Créer un autre short" : "Créer le short"}</SubmitButton>
            <p className="text-xs text-muted">Une à deux minutes pour l’écriture du scénario.</p>
          </form>
        </section>
      )}
      <BlogEditor id={post?.id} initial={initial} />
      {post && (
        <form action={removeArticle} className="mt-8 border-t border-line pt-4">
          <input type="hidden" name="id" value={post.id} />
          <input type="hidden" name="site" value={post.site} />
          <SubmitButton className="text-sm font-semibold text-red-700 underline">Supprimer cet article</SubmitButton>
        </form>
      )}
    </main>
  );
}
