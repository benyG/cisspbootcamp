import type { Metadata } from "next";

/**
 * Search and share metadata (SEO audit, Ben, 11/12/2026, docs/AUDIT-SEO.md).
 * Pure: every public page builds its title, description, canonical and share
 * card here, so a page shared on LinkedIn or WhatsApp shows itself, not the
 * home page. Paths are relative; metadataBase (the root and IA layouts) makes
 * them absolute on the right domain.
 */

export const CISSP_SITE = "CISSP Bootcamp";
export const IA_SITE = "Bâtisseur IA";

/** The CISSP home page, also the default for pages without their own. */
export const CISSP_HOME_TITLE = "Bootcamp CISSP en français | Préparation intensive CISSP";
export const CISSP_HOME_DESCRIPTION =
  "Préparez le CISSP en français : 40 h de live sur 15 jours, les 8 domaines, un coach jusqu’à l’examen. Analysez votre profil gratuitement.";
export const CISSP_SHARE_TITLE = "Bootcamp CISSP en français, avec un coach";

/** Google cuts titles near 60 characters and descriptions near 160. */
export const TITLE_MAX = 65;
export const DESCRIPTION_MAX = 160;

type PageMeta = {
  title: string;
  description: string;
  /** Canonical path on the page's own domain ("/conseil", "/diagnostic"). */
  path: string;
  /** The share card's title when it differs from the search title. */
  shareTitle?: string;
  /** Share image path; defaults to the site's card. */
  image?: ShareImage;
};

/** With its size, a network shows the picture from the very first share. */
export type ShareImage = string | { url: string; width: number; height: number; alt: string };

function build(site: string, page: PageMeta, image: ShareImage | undefined): Metadata {
  const shareTitle = page.shareTitle ?? page.title;
  const images = image ? { images: [image] } : {};
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { type: "website", locale: "fr_FR", siteName: site, title: shareTitle, description: page.description, url: page.path, ...images },
    twitter: { card: "summary_large_image", title: shareTitle, description: page.description, ...images },
  };
}

/** A public page of the CISSP site (its card is app/opengraph-image.tsx). */
export function cisspMeta(page: PageMeta): Metadata {
  return build(CISSP_SITE, page, page.image ?? "/opengraph-image");
}

/**
 * A public page of the Bâtisseur IA site. Its share card comes from the
 * opengraph-image file of its own segment, so none is forced here.
 */
export function iaMeta(page: PageMeta): Metadata {
  return build(IA_SITE, page, page.image);
}

/** A page that must not appear in search results (confirmations, thin steps). */
export const NOINDEX: Metadata["robots"] = { index: false, follow: true };

// ── Structured data (JSON-LD) ───────────────────────────────────────────────

type JsonLd = Record<string, unknown>;

export function organizationLd(input: { name: string; url: string; logo: string; description?: string }): JsonLd {
  return { "@context": "https://schema.org", "@type": "Organization", name: input.name, url: input.url, logo: input.logo, ...(input.description ? { description: input.description } : {}) };
}

/**
 * A course and, when known, its next session: start date, online, price
 * range in USD (cents in, units out).
 */
export function courseLd(input: {
  name: string;
  description: string;
  url: string;
  provider: { name: string; url: string };
  next?: { startsAt: Date; endsAt?: Date | null } | null;
  pricesUsdCents?: number[];
}): JsonLd {
  const prices = (input.pricesUsdCents ?? []).filter((p) => p > 0);
  const offers = prices.length
    ? { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: Math.min(...prices) / 100, highPrice: Math.max(...prices) / 100, offerCount: prices.length, url: input.url, category: "Paid" }
    : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: "fr",
    provider: { "@type": "Organization", name: input.provider.name, sameAs: input.provider.url },
    ...(offers ? { offers } : {}),
    ...(input.next
      ? {
          hasCourseInstance: {
            "@type": "CourseInstance",
            courseMode: "Online",
            inLanguage: "fr",
            startDate: input.next.startsAt.toISOString().slice(0, 10),
            ...(input.next.endsAt ? { endDate: input.next.endsAt.toISOString().slice(0, 10) } : {}),
            ...(offers ? { offers } : {}),
          },
        }
      : {}),
  };
}

export function serviceLd(input: { name: string; description: string; url: string; provider: { name: string; url: string }; areaServed?: string; priceUsdCents?: number }): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: input.name,
    description: input.description,
    url: input.url,
    provider: { "@type": "Organization", name: input.provider.name, sameAs: input.provider.url },
    ...(input.areaServed ? { areaServed: input.areaServed } : {}),
    ...(input.priceUsdCents ? { offers: { "@type": "Offer", priceCurrency: "USD", price: input.priceUsdCents / 100, url: input.url } } : {}),
  };
}

export function faqLd(items: ReadonlyArray<{ q: string; a: string }>): JsonLd | null {
  if (items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}

/** A blog article (lib/blog.ts): its author, its dates, its image. */
export function articleLd(input: {
  title: string;
  description: string;
  url: string;
  image?: string | null;
  publishedAt: Date;
  updatedAt: Date;
  author: { type: "Person" | "Organization"; name: string; jobTitle?: string };
  publisher: { name: string; url: string; logo: string };
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.title,
    description: input.description,
    url: input.url,
    mainEntityOfPage: input.url,
    inLanguage: "fr",
    datePublished: input.publishedAt.toISOString(),
    dateModified: (input.updatedAt > input.publishedAt ? input.updatedAt : input.publishedAt).toISOString(),
    ...(input.image ? { image: [input.image] } : {}),
    author: { "@type": input.author.type, name: input.author.name, ...(input.author.jobTitle ? { jobTitle: input.author.jobTitle } : {}) },
    publisher: { "@type": "Organization", name: input.publisher.name, url: input.publisher.url, logo: { "@type": "ImageObject", url: input.publisher.logo } },
  };
}

/** The trail Google shows above a result: Accueil › Blog › Article. */
export function breadcrumbLd(items: ReadonlyArray<{ name: string; url: string }>): JsonLd {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, name: i.name, item: i.url })) };
}

/**
 * The script body: JSON with "<" escaped so a value can never close the
 * script tag (FAQ answers are edited by Ben in the admin).
 */
export function jsonLdScript(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
