import type { Metadata } from "next";

import { BlogIndex } from "@/components/blog/BlogViews";
import { Footer, Topbar } from "@/components/landing/sections";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { blogPath } from "@/lib/blog";
import { listOnline } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { CISSP_SITE, breadcrumbLd, cisspMeta } from "@/lib/seo";
import { SITE_DEFAULTS, loadSiteSettings } from "@/lib/site-settings";

const TITLE = "Blog CISSP en français : préparation, examen, carrière — CISSP Bootcamp";
const DESCRIPTION = "Préparer le CISSP ou le CC d’ISC² en français : conseils de coach, coût de l’examen, expérience requise, domaines du CBK et carrière en cybersécurité.";

export const metadata: Metadata = cisspMeta({ title: TITLE, description: DESCRIPTION, path: blogPath("cissp"), shareTitle: "Le blog CISSP en français" });

/** A scheduled article appears within five minutes of its time; saving in the admin refreshes at once. */
export const revalidate = 300;

export default async function CisspBlogPage() {
  const [posts, settings] = await Promise.all([listOnline("cissp"), loadSiteSettings().catch(() => SITE_DEFAULTS)]);
  const origin = env.NEXT_PUBLIC_APP_URL;
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: CISSP_SITE, url: `${origin}/` }, { name: "Blog", url: `${origin}${blogPath("cissp")}` }])} />
      <TrackView name="blog_view" label="cissp" />
      <Topbar />
      <BlogIndex
        title="Le blog CISSP en français"
        intro="Préparer le CISSP ou le CC d’ISC², comprendre l’examen et faire avancer sa carrière en cybersécurité : des réponses claires, écrites et relues par un coach CISSP certifié."
        posts={posts}
        hrefOf={(slug) => blogPath("cissp", slug)}
        cta={{ text: "Où en êtes-vous pour le CISSP ? 11 questions, 3 minutes, un avis honnête.", label: "Analyser mon profil gratuitement", href: "/scanner?utm_source=blog&utm_medium=organic" }}
      />
      <Footer settings={settings} />
    </>
  );
}
