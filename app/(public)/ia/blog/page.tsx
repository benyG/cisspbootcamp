import type { Metadata } from "next";

import { BlogIndex } from "@/components/blog/BlogViews";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { blogPath } from "@/lib/blog";
import { listOnline } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { iaOrigin, iaPath } from "@/lib/ia-domain";
import { IA_SITE, breadcrumbLd, iaMeta } from "@/lib/seo";

import "../landing.css";

const TITLE = "Blog IA en français : automatiser, construire, piloter · Bâtisseur IA";
const DESCRIPTION = "Automatiser une entreprise avec l’IA, construire des agents, garder la main et respecter les données : des guides pratiques, en français.";

export const metadata: Metadata = iaMeta({ title: TITLE, description: DESCRIPTION, path: blogPath("ia"), shareTitle: "Le blog du Bâtisseur IA" });

export const revalidate = 300;

export default async function IaBlogPage() {
  const posts = await listOnline("ia");
  const origin = iaOrigin(env.NEXT_PUBLIC_APP_URL);
  return (
    <div className="ial">
      <JsonLd data={breadcrumbLd([{ name: IA_SITE, url: `${origin}/` }, { name: "Blog", url: `${origin}${blogPath("ia")}` }])} />
      <TrackView name="blog_view" label="ia" />
      <IaTopbar />
      <BlogIndex
        title="Le blog du Bâtisseur IA"
        intro="Mettre l’IA au travail dans une entreprise, construire ses propres agents, garder la main sur ce qu’ils font : des guides pratiques, en français."
        posts={posts}
        hrefOf={(slug) => blogPath("ia", slug)}
        cta={{ text: "Où en est l’autonomie de votre entreprise ? Cinq questions, trois minutes.", label: "Faire le diagnostic gratuit", href: `${iaPath("/ia/diagnostic")}?utm_source=blog&utm_medium=organic` }}
      />
      <IaFooter />
    </div>
  );
}
