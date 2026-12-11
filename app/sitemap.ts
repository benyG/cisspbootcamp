import type { MetadataRoute } from "next";

import { blogPath } from "@/lib/blog";
import { sitemapEntries } from "@/lib/blog-server";
import { env } from "@/lib/env";
import { examBootEnabled } from "@/lib/examboot/client";
import { SERVICE_CODES } from "@/lib/services";

/** Every indexable public page, no redirects, no noindex (tests/seo.test.ts). */
/** Rebuilt every hour: a newly published article joins it without a deploy. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.NEXT_PUBLIC_APP_URL;
  const articles = await sitemapEntries("cissp");
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/scanner`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/demarrer`, changeFrequency: "weekly", priority: 0.9 },
    // /test sends to /scanner while ExamBoot is off: listed only when it is a page of its own.
    ...(examBootEnabled() ? [{ url: `${base}/test`, changeFrequency: "monthly" as const, priority: 0.7 }] : []),
    { url: `${base}/conseil`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/entreprises`, changeFrequency: "monthly", priority: 0.7 },
    ...SERVICE_CODES.map((code) => ({ url: `${base}/conseil/${code}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${base}/rdv`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}${blogPath("cissp")}`, changeFrequency: "weekly", priority: 0.7 },
    ...articles.map((a) => ({ url: `${base}${blogPath("cissp", a.slug)}`, lastModified: a.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${base}/confidentialite`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
