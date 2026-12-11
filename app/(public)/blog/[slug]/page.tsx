import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogArticleView } from "@/components/blog/BlogViews";
import { Footer, Topbar } from "@/components/landing/sections";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { blogPath } from "@/lib/blog";
import { getOnline } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { CISSP_SITE, articleLd, breadcrumbLd, cisspMeta } from "@/lib/seo";
import { SITE_DEFAULTS, loadSiteSettings } from "@/lib/site-settings";

type Params = { params: Promise<{ slug: string }> };

export const revalidate = 300;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await getOnline("cissp", slug);
  if (!post) return { title: "Article introuvable — CISSP Bootcamp" };
  return cisspMeta({ title: `${post.title} — CISSP Bootcamp`, description: post.description, path: blogPath("cissp", post.slug), shareTitle: post.title, image: post.imageUrl ?? undefined });
}

/** One CISSP article (Ben, 11/12/2026): written in the admin, online at its time. */
export default async function CisspArticlePage({ params }: Params) {
  const { slug } = await params;
  const [post, settings] = await Promise.all([getOnline("cissp", slug), loadSiteSettings().catch(() => SITE_DEFAULTS)]);
  if (!post || !post.publishAt) notFound();
  const origin = env.NEXT_PUBLIC_APP_URL;
  const url = `${origin}${blogPath("cissp", post.slug)}`;
  return (
    <>
      <JsonLd
        data={[
          articleLd({ title: post.title, description: post.description, url, image: post.imageUrl, publishedAt: post.publishAt, updatedAt: post.updatedAt, author: { type: "Person", name: "Ben", jobTitle: "Coach CISSP certifié" }, publisher: { name: CISSP_SITE, url: origin, logo: `${origin}/apple-icon.png` } }),
          breadcrumbLd([{ name: CISSP_SITE, url: `${origin}/` }, { name: "Blog", url: `${origin}${blogPath("cissp")}` }, { name: post.title, url }]),
        ]}
      />
      <TrackView name="blog_article_view" label={post.slug} />
      <Topbar />
      <BlogArticleView
        site="cissp"
        post={{ ...post, publishAt: post.publishAt }}
        author="Ben, coach CISSP certifié"
        backHref={blogPath("cissp")}
        cta={{ text: "Prêt pour le CISSP ? Faites l’analyse de profil : éligibilité, domaines à renforcer, délai réaliste.", label: "Analyser mon profil (3 min)", href: `/scanner?utm_source=blog&utm_medium=organic&utm_content=${post.slug}` }}
      />
      <Footer settings={settings} />
    </>
  );
}
