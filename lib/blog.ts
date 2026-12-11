import { Marked } from "marked";
import { z } from "zod";

import { iaPath } from "@/lib/ia-domain";

/**
 * The blog (Ben, 11/12/2026, docs/AUDIT-SEO.md P3): one engine, two blogs,
 * on each site's own domain under /blog (not a subdomain: the articles build
 * the main domain's authority). Pure: statuses, addresses, validation, the
 * Markdown rendering. Articles are written by ChatGPT (lib/ai/writer.ts, step
 * 2) or by Ben; the agent may draft, only Ben publishes.
 */

export const SITES = { cissp: "CISSP Bootcamp", ia: "Bâtisseur IA" } as const;
export type BlogSite = keyof typeof SITES;
export const SITE_KEYS = Object.keys(SITES) as [BlogSite, ...BlogSite[]];

export const STATUSES = { draft: "Brouillon", review: "À relire", scheduled: "Programmé", published: "Publié" } as const;
export type BlogStatus = keyof typeof STATUSES;
export const STATUS_KEYS = Object.keys(STATUSES) as [BlogStatus, ...BlogStatus[]];

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 160;

/** "Combien coûte l'examen CISSP ?" → "combien-coute-l-examen-cissp". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Online: scheduled or published, and its moment has come. */
export function isOnline(post: { status: string; publishAt: Date | null }, now: Date): boolean {
  return (post.status === "scheduled" || post.status === "published") && post.publishAt !== null && post.publishAt.getTime() <= now.getTime();
}

/** The Prisma filter of the articles online at `now` on one site. */
export function onlineWhere(site: BlogSite, now: Date) {
  return { site, status: { in: ["scheduled", "published"] }, publishAt: { lte: now } };
}

/** Where an article lives, as written on its own domain. */
export function blogPath(site: BlogSite, slug?: string): string {
  const path = slug ? `/blog/${slug}` : "/blog";
  return site === "ia" ? iaPath(`/ia${path}`) : path;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What the admin form and the agent send (dates as « AAAA-MM-JJ », publication at 07:00 UTC). */
export const postSchema = z.object({
  site: z.enum(SITE_KEYS),
  title: z.string().trim().min(10, "Un titre d’au moins 10 caractères.").max(TITLE_MAX),
  slug: z.string().trim().toLowerCase().max(120).optional().transform((v) => v || undefined).refine((v) => v === undefined || SLUG.test(v), "Adresse : lettres minuscules, chiffres et tirets."),
  description: z.string().trim().min(50, "Une description d’au moins 50 caractères.").max(DESCRIPTION_MAX, `${DESCRIPTION_MAX} caractères au plus : Google coupe au-delà.`),
  question: z.string().trim().max(240).optional().transform((v) => v || null),
  keyword: z.string().trim().max(120).optional().transform((v) => v || null),
  body: z.string().trim().max(60_000).default(""),
  imageUrl: z.string().trim().max(500).optional().transform((v) => v || null).refine((v) => v === null || /^https:\/\//.test(v), "L’image doit être une adresse https."),
  imageAlt: z.string().trim().max(200).optional().transform((v) => v || null),
  status: z.enum(STATUS_KEYS),
  publishDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
});
export type PostInput = z.infer<typeof postSchema>;

/**
 * The publication moment to store: a programmed article needs its day; a
 * published one without a day goes online now; drafts keep their planned day
 * (shown in the calendar) without being online.
 */
export function publishMoment(input: Pick<PostInput, "status" | "publishDay">, now: Date): { publishAt: Date | null; error?: string } {
  const day = input.publishDay ? new Date(`${input.publishDay}T07:00:00Z`) : null;
  if (input.status === "scheduled" && !day) return { publishAt: null, error: "Choisissez le jour de publication." };
  if (input.status === "published") return { publishAt: day && day.getTime() < now.getTime() ? day : now };
  return { publishAt: day };
}

/** A publishable article has a body worth reading and its image text when it has an image. */
export function publishProblem(input: Pick<PostInput, "status" | "body" | "imageUrl" | "imageAlt">): string | null {
  if (input.status !== "scheduled" && input.status !== "published") return null;
  if (input.body.split(/\s+/).filter(Boolean).length < 300) return "Un article publié fait au moins 300 mots.";
  if (input.imageUrl && !input.imageAlt) return "Décrivez l’image (texte alternatif) : Google et les lecteurs d’écran la lisent.";
  return null;
}

export const readingMinutes = (body: string): number => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220));

export const formatDay = (d: Date): string => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// ── Markdown ────────────────────────────────────────────────────────────────

const escapeHtml = (value: string): string => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SAFE_LINK = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;

const marked = new Marked({ gfm: true, breaks: false });
marked.use({
  renderer: {
    // Written by an AI or pasted: raw HTML is shown as text, never run.
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (!SAFE_LINK.test(href)) return text;
      const external = /^https?:\/\//i.test(href);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<a href="${escapeHtml(href)}"${t}${external ? ' target="_blank" rel="noopener"' : ""}>${text}</a>`;
    },
    image({ href, title, text }) {
      if (!/^https:\/\//i.test(href)) return escapeHtml(text);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${t} loading="lazy" decoding="async">`;
    },
  },
});

/** An article's Markdown → safe HTML (no raw HTML, no script links, https images only). */
export function renderArticle(body: string): string {
  return marked.parse(body, { async: false }) as string;
}
