import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogArticleView } from "@/components/blog/BlogViews";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { blogPath } from "@/lib/blog";
import { getOnline } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { IA_COMPANY, IA_TEAM } from "@/lib/ia-brand";
import { iaOrigin, iaPath } from "@/lib/ia-domain";
import { IA_SITE, articleLd, breadcrumbLd, iaMeta } from "@/lib/seo";

import "../../landing.css";

type Params = { params: Promise<{ slug: string }> };

export const revalidate = 300;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await getOnline("ia", slug);
  if (!post) return { title: "Article introuvable · Bâtisseur IA" };
  return iaMeta({ title: `${post.title} · Bâtisseur IA`, description: post.description, path: blogPath("ia", post.slug), shareTitle: post.title, image: post.imageUrl ?? undefined });
}

/** One Bâtisseur IA article: signed by the team, never by a person (lib/ia-brand.ts). */
export default async function IaArticlePage({ params }: Params) {
  const { slug } = await params;
  const post = await getOnline("ia", slug);
  if (!post || !post.publishAt) notFound();
  const origin = iaOrigin(env.NEXT_PUBLIC_APP_URL);
  const url = `${origin}${blogPath("ia", post.slug)}`;
  return (
    <div className="ial">
      <JsonLd
        data={[
          articleLd({ title: post.title, description: post.description, url, image: post.imageUrl, publishedAt: post.publishAt, updatedAt: post.updatedAt, author: { type: "Organization", name: IA_TEAM }, publisher: { name: `${IA_SITE} · ${IA_COMPANY}`, url: origin, logo: `${origin}/ia/apple-icon.png` } }),
          breadcrumbLd([{ name: IA_SITE, url: `${origin}/` }, { name: "Blog", url: `${origin}${blogPath("ia")}` }, { name: post.title, url }]),
        ]}
      />
      <TrackView name="blog_article_view" label={post.slug} />
      <IaTopbar />
      <BlogArticleView
        site="ia"
        post={{ ...post, publishAt: post.publishAt }}
        author={IA_TEAM}
        backHref={blogPath("ia")}
        cta={{ text: "Quelles tâches de votre entreprise l’IA peut-elle prendre en charge ? Le diagnostic vous le dit en trois minutes.", label: "Faire le diagnostic gratuit", href: `${iaPath("/ia/diagnostic")}?utm_source=blog&utm_medium=organic&utm_content=${post.slug}` }}
      />
      <IaFooter />
    </div>
  );
}
