/**
 * The SEO audit of a site, pure part (Ben, 11/12/2026): what a crawler reads
 * on each page (title, description, canonical, robots, structured data,
 * links), then the findings across pages: broken internal links, orphan
 * articles, duplicate titles, pages in the sitemap that refuse indexing,
 * articles that compete for the same keyword, and the internal links worth
 * adding. The server part (lib/blog-seo-server.ts) fetches the pages.
 */

export type PageRead = {
  path: string;
  status: number | null;
  title: string | null;
  description: string | null;
  canonical: string | null;
  noindex: boolean;
  h1: number;
  structuredData: string[];
  ogImage: boolean;
  /** Internal links found in the page, as paths. */
  links: string[];
};

const attr = (tag: string, name: string): string | null => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? (m[2] ?? m[3] ?? "") : null;
};

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");

/** Pure: reads one page's HTML. `hosts` are the site's own hosts, so absolute links to it count as internal. */
export function readPage(path: string, status: number | null, html: string, hosts: readonly string[]): PageRead {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (key: string) => {
    const tag = metas.find((t) => (attr(t, "name") ?? attr(t, "property"))?.toLowerCase() === key);
    return tag ? decode(attr(tag, "content") ?? "") : null;
  };
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  const canonicalTag = linkTags.find((t) => attr(t, "rel")?.toLowerCase() === "canonical");
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const types = new Set<string>();
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    for (const t of m[1].matchAll(/"@type"\s*:\s*"([^"]+)"/g)) types.add(t[1]);
  }
  const links = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*"([^"]+)"/gi)) {
    const internal = internalPath(decode(m[1]), hosts);
    if (internal) links.add(internal);
  }
  return {
    path,
    status,
    title: title ? decode(title.trim()) : null,
    description: meta("description"),
    canonical: canonicalTag ? attr(canonicalTag, "href") : null,
    noindex: /noindex/i.test(meta("robots") ?? ""),
    h1: (html.match(/<h1\b/gi) ?? []).length,
    structuredData: [...types].sort(),
    ogImage: Boolean(meta("og:image")),
    links: [...links].sort(),
  };
}

/** Pure: the path of an internal link, without query or fragment; null for external links, mail, phone… */
export function internalPath(href: string, hosts: readonly string[]): string | null {
  if (/^(mailto|tel|javascript|data):/i.test(href) || href.startsWith("#")) return null;
  let url: URL;
  try {
    url = new URL(href, "https://internal.invalid");
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  if (url.hostname !== "internal.invalid" && !hosts.includes(host)) return null;
  const p = url.pathname.replace(/\/+$/, "") || "/";
  return p;
}

export type AuditArticle = { id: number; slug: string; path: string; title: string; keyword: string | null; online: boolean; body: string };
export type Finding = { level: "error" | "warning" | "recommendation"; code: string; path?: string; message: string };
export type Opportunity = { from: string; to: string; anchor: string; reason: string };

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);

/** Pure: the findings over the crawled pages and the articles of the site. */
export function auditFindings(input: { pages: readonly PageRead[]; sitemap: readonly string[]; articles: readonly AuditArticle[]; origin: string }): { findings: Finding[]; orphans: string[]; opportunities: Opportunity[] } {
  const findings: Finding[] = [];
  const known = new Set([...input.sitemap, ...input.pages.filter((p) => p.status !== null && p.status < 400).map((p) => p.path)]);
  const titles = new Map<string, string[]>();

  for (const p of input.pages) {
    if (p.status === null) {
      findings.push({ level: "warning", code: "unreachable", path: p.path, message: "Page injoignable pendant l’audit." });
      continue;
    }
    if (p.status >= 400) {
      findings.push({ level: "error", code: "status", path: p.path, message: `La page répond ${p.status} alors qu’elle est dans le sitemap.` });
      continue;
    }
    if (!p.title) findings.push({ level: "error", code: "title_missing", path: p.path, message: "Pas de balise title." });
    else titles.set(p.title, [...(titles.get(p.title) ?? []), p.path]);
    if (!p.description) findings.push({ level: "warning", code: "description_missing", path: p.path, message: "Pas de meta description." });
    if (!p.canonical) findings.push({ level: "warning", code: "canonical_missing", path: p.path, message: "Pas de lien canonique." });
    else if (new URL(p.canonical, input.origin).pathname.replace(/\/+$/, "") !== (p.path === "/" ? "" : p.path)) {
      findings.push({ level: "warning", code: "canonical_other", path: p.path, message: `Le canonique pointe vers ${p.canonical} : la page ne sera pas indexée pour elle-même.` });
    }
    if (p.noindex) findings.push({ level: "error", code: "noindex_in_sitemap", path: p.path, message: "Page dans le sitemap mais marquée noindex." });
    if (p.h1 !== 1) findings.push({ level: "warning", code: "h1_count", path: p.path, message: `${p.h1} titre(s) H1 (un seul attendu).` });
    for (const l of p.links) {
      if (!known.has(l) && !isTechnical(l)) findings.push({ level: "warning", code: "link_unknown", path: p.path, message: `Lien interne vers ${l}, absent du sitemap (page privée, redirection ou lien cassé).` });
    }
  }
  for (const [title, paths] of titles) if (paths.length > 1) findings.push({ level: "warning", code: "duplicate_title", message: `Titre « ${title} » partagé par ${paths.join(", ")}.` });

  const online = input.articles.filter((a) => a.online);
  // The blog list links every article: an article is orphan when nothing else does.
  const listPaths = new Set(online.map((a) => a.path.replace(/\/[^/]+$/, "") || "/"));
  const orphans = online
    .filter((a) => !input.pages.some((p) => p.path !== a.path && !listPaths.has(p.path) && p.links.includes(a.path)))
    .map((a) => a.path);
  for (const o of orphans) findings.push({ level: "recommendation", code: "orphan", path: o, message: "Seule la liste du blog mène à cet article : ajoutez des liens depuis des articles ou pages proches." });

  const byKeyword = new Map<string, AuditArticle[]>();
  for (const a of online) if (a.keyword) byKeyword.set(a.keyword.trim().toLowerCase(), [...(byKeyword.get(a.keyword.trim().toLowerCase()) ?? []), a]);
  for (const [k, list] of byKeyword) if (list.length > 1) findings.push({ level: "warning", code: "cannibalization", message: `Mot-clé « ${k} » visé par ${list.length} articles en ligne (${list.map((a) => a.path).join(", ")}) : ils se concurrencent.` });

  const opportunities: Opportunity[] = [];
  for (const target of online) {
    const key = words(target.keyword ?? target.title);
    if (key.length === 0) continue;
    for (const source of online) {
      if (source.id === target.id) continue;
      const page = input.pages.find((p) => p.path === source.path);
      if (page?.links.includes(target.path) || source.body.includes(target.path)) continue;
      const text = new Set(words(source.body));
      const shared = key.filter((w) => text.has(w));
      if (shared.length >= Math.min(2, key.length)) opportunities.push({ from: source.path, to: target.path, anchor: target.keyword ?? target.title, reason: `L’article parle de « ${shared.join(" ")} » sans renvoyer vers celui qui vise ce sujet.` });
    }
  }
  return { findings, orphans, opportunities: opportunities.slice(0, 30) };
}

const isTechnical = (p: string) => p.startsWith("/api/") || p.startsWith("/_next/") || p === "/admin" || p.startsWith("/admin/") || /\.(png|jpe?g|webp|svg|ico|pdf|xml|txt)$/i.test(p);
