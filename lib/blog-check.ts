import { type BlogSite, DESCRIPTION_MAX, TITLE_MAX, blogPath, slugify } from "@/lib/blog";

/**
 * The blog's quality and SEO check (Ben, 11/12/2026). Pure and
 * deterministic: the same article gives the same report, which an agent can
 * read, fix and run again. Three levels, never more strict than the evidence:
 *
 * - error: publication refused (broken link, duplicate title, an H1 in the
 *   text, an image without its description, a text too short to help);
 * - warning: publication allowed, improvement expected;
 * - recommendation: optional polish.
 *
 * Keyword density is deliberately not measured. What the page template does
 * on its own (canonical, Open Graph, BlogPosting, call to action box) is
 * reported as facts, not checked against the text.
 */

export type Level = "error" | "warning" | "recommendation";
export type Issue = { level: Level; code: string; message: string };

export type CheckInput = {
  id?: number | null;
  site: BlogSite;
  title: string;
  slug?: string | null;
  description: string;
  question?: string | null;
  keyword?: string | null;
  body: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
};

export type CheckContext = {
  /** The other articles of the same site (any status). */
  others: ReadonlyArray<{ id: number; slug: string; title: string; keyword: string | null; online: boolean }>;
  /** Paths that exist on the site (its public pages and its online articles), as written on its domain. */
  knownPaths: readonly string[];
  /** Hosts of the site, for absolute links that are in fact internal. */
  hosts: readonly string[];
  /** Paths that turn a reader into a lead (scanner, diagnostic, booking…). */
  ctaPaths: readonly string[];
  /** Prices verified in the application, in whole US dollars. */
  verifiedUsd: readonly number[];
  /** robots.txt Disallow prefixes of the site. */
  disallow: readonly string[];
  /** The site's origin, for the canonical shown in the facts. */
  origin: string;
};

export type CheckReport = {
  ok: boolean;
  errors: Issue[];
  warnings: Issue[];
  recommendations: Issue[];
  facts: {
    slug: string;
    url: string;
    words: number;
    readingMinutes: number;
    h2: number;
    h3: number;
    internalLinks: number;
    externalLinks: number;
    titleLength: number;
    descriptionLength: number;
    /** Produced by the page template for every online article. */
    generated: { canonical: string; openGraph: string; structuredData: string; callToAction: string; indexable: boolean };
  };
};

export const TITLE_IDEAL = 65;
export const WORDS_MIN = 300;
export const WORDS_GOOD = 700;
export const DESCRIPTION_IDEAL_MIN = 110;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const STOP = new Set("le la les un une des de du d l et ou a au aux en pour par sur dans avec sans que qui quoi est sont ce cette ces son sa ses vos votre nos notre plus comment pourquoi quel quelle quels quelles".split(" "));
const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
const contains = (text: string, phrase: string) => norm(text).includes(norm(phrase).trim());

function jaccard(a: string, b: string): number {
  const x = new Set(words(a));
  const y = new Set(words(b));
  if (!x.size || !y.size) return 0;
  let inter = 0;
  for (const w of x) if (y.has(w)) inter++;
  return inter / (x.size + y.size - inter);
}

type Link = { text: string; href: string };
/** Markdown links and images' targets, not inside code. */
function linksOf(body: string): Link[] {
  const clean = body.replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, "");
  return [...clean.matchAll(/(?<!!)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((m) => ({ text: m[1], href: m[2] }));
}

function headingsOf(body: string): Array<{ level: number; text: string }> {
  const clean = body.replace(/```[\s\S]*?```/g, "");
  return [...clean.matchAll(/^(#{1,6})[ \t]+(.*)$/gm)].map((m) => ({ level: m[1].length, text: m[2].trim() }));
}

/** An internal link's path, or null when the link leaves the site. */
function internalPath(href: string, hosts: readonly string[]): string | null {
  if (href.startsWith("#")) return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const u = new URL(href);
    return hosts.includes(u.hostname.replace(/^www\./, "")) ? `${u.pathname}${u.search}` : null;
  } catch {
    return null;
  }
}

const pathOnly = (p: string) => (p.split(/[?#]/)[0].replace(/\/+$/, "") || "/");

export function checkArticle(input: CheckInput, ctx: CheckContext): CheckReport {
  const issues: Issue[] = [];
  const add = (level: Level, code: string, message: string) => issues.push({ level, code, message });
  const title = input.title.trim();
  const description = input.description.trim();
  const body = input.body ?? "";
  const keyword = input.keyword?.trim() || "";
  const question = input.question?.trim() || "";
  const slug = (input.slug?.trim() || slugify(title)).toLowerCase();
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const headings = headingsOf(body);
  const links = linksOf(body);

  // Title and description.
  if (!title) add("error", "title_missing", "Le titre est vide.");
  else if (title.length > TITLE_MAX) add("error", "title_too_long", `Titre de ${title.length} caractères : ${TITLE_MAX} au plus.`);
  else if (title.length > TITLE_IDEAL) add("warning", "title_long", `Titre de ${title.length} caractères : Google en affiche environ ${TITLE_IDEAL}. La fin sera coupée.`);
  else if (title.length < 25) add("recommendation", "title_short", "Titre court : un titre de 40 à 65 caractères décrit mieux la réponse.");
  if (description.length < 50) add("error", "description_short", "Description de moins de 50 caractères : Google la remplacera par un extrait du texte.");
  else if (description.length > DESCRIPTION_MAX) add("error", "description_long", `Description de ${description.length} caractères : ${DESCRIPTION_MAX} au plus.`);
  else if (description.length < DESCRIPTION_IDEAL_MIN) add("recommendation", "description_short_ish", "Description courte : 110 à 160 caractères donnent plus de raisons de cliquer.");

  // Address.
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) add("error", "slug_invalid", `Adresse « ${slug} » : lettres minuscules, chiffres et tirets seulement.`);
  const taken = ctx.others.find((o) => o.slug === slug && o.id !== input.id);
  if (taken) add(input.slug ? "error" : "warning", "slug_taken", input.slug ? `L’adresse « ${slug} » est déjà celle de l’article n°${taken.id}.` : `L’adresse tirée du titre est prise (article n°${taken.id}) : elle recevra un suffixe -2. Donnez une adresse explicite.`);
  if (slug.length > 75) add("recommendation", "slug_long", "Adresse longue : gardez les 3 à 6 mots qui comptent.");

  // Keyword and search intent.
  if (!keyword) add("warning", "keyword_missing", "Aucun mot-clé principal : il sert à éviter que deux articles se concurrencent.");
  else {
    if (!contains(title, keyword) && jaccard(title, keyword) < 0.5) add("warning", "keyword_not_in_title", `Le mot-clé « ${keyword} » n’apparaît pas dans le titre.`);
    if (!contains(description, keyword) && jaccard(description, keyword) < 0.5) add("recommendation", "keyword_not_in_description", "Le mot-clé n’apparaît pas dans la description.");
    if (!contains(body.split(/\s+/).slice(0, 120).join(" "), keyword)) add("recommendation", "keyword_late", "Le mot-clé n’apparaît pas dans les premières lignes.");
    if (!words(keyword).some((w) => slug.includes(w))) add("recommendation", "keyword_not_in_slug", "Aucun mot du mot-clé dans l’adresse.");
  }
  if (!question) add("warning", "intent_missing", "Aucune question visée : précisez la recherche à laquelle l’article répond.");
  else if (jaccard(question, `${title} ${keyword}`) < 0.15) add("warning", "intent_mismatch", "La question visée et le titre ne parlent pas des mêmes mots : vérifiez que l’article répond bien à cette recherche.");

  // Structure.
  if (headings.some((h) => h.level === 1)) add("error", "h1_in_body", "Le texte contient un titre de niveau 1 (# …) : la page a déjà le sien, le titre de l’article. Utilisez ## pour les sections.");
  if (headings.some((h) => !h.text)) add("error", "heading_empty", "Un intertitre est vide.");
  const h2 = headings.filter((h) => h.level === 2).length;
  const h3 = headings.filter((h) => h.level === 3).length;
  if (wordCount >= 400 && h2 < 2) add("warning", "few_sections", "Moins de deux intertitres (##) : un lecteur pressé et Google lisent la structure.");
  let previous = 1;
  for (const h of headings) {
    if (h.level > previous + 1) {
      add("warning", "heading_jump", `L’intertitre « ${h.text.slice(0, 40)} » saute un niveau (${"#".repeat(h.level)} après ${"#".repeat(previous)}).`);
      break;
    }
    previous = h.level;
  }

  // Length.
  if (wordCount < WORDS_MIN) add("error", "too_short", `${wordCount} mots : au moins ${WORDS_MIN} pour être publié.`);
  else if (wordCount < WORDS_GOOD) add("warning", "short", `${wordCount} mots : au-delà de ${WORDS_GOOD}, l’article a plus de chances de couvrir la question.`);

  // Links.
  let internal = 0;
  let external = 0;
  const known = new Set(ctx.knownPaths.map(pathOnly));
  let toCta = false;
  for (const l of links) {
    if (/^javascript:/i.test(l.href)) {
      add("error", "link_script", "Un lien javascript: : il sera supprimé.");
      continue;
    }
    const path = internalPath(l.href, ctx.hosts);
    if (path === null) {
      if (/^https?:\/\//i.test(l.href)) {
        external++;
        if (/^http:\/\//i.test(l.href)) add("warning", "link_http", `Lien non sécurisé (http) : ${l.href}`);
      }
      continue;
    }
    internal++;
    const p = pathOnly(path);
    if (ctx.ctaPaths.some((c) => p === pathOnly(c))) toCta = true;
    if (!known.has(p)) add("error", "link_broken", `Lien interne vers une page qui n’existe pas : ${path}`);
  }
  if (internal === 0) add("warning", "no_internal_link", "Aucun lien vers une autre page du site : ajoutez-en au moins un, vers une page utile au lecteur.");
  else if (internal === 1) add("recommendation", "one_internal_link", "Un seul lien interne : deux ou trois aident Google à relier l’article au reste du site.");
  if (!toCta) add("recommendation", "cta_in_text", `Le gabarit ajoute un appel à l’action en fin d’article ; un lien dans le texte vers ${ctx.ctaPaths[0] ?? "la page d’action"} convertit mieux.`);

  // Duplication and cannibalisation.
  for (const o of ctx.others) {
    if (o.id === input.id) continue;
    if (norm(o.title).trim() === norm(title).trim()) add("error", "duplicate_title", `Même titre que l’article n°${o.id}.`);
    else if (jaccard(o.title, title) >= 0.7) add("warning", "similar_title", `Titre très proche de l’article n°${o.id} (« ${o.title} ») : risque de doublon.`);
    if (keyword && o.keyword && o.online && norm(o.keyword).trim() === norm(keyword).trim()) add("warning", "cannibalization", `Le mot-clé « ${keyword} » est déjà celui de l’article en ligne n°${o.id} : les deux pages se concurrenceront. Renforcez plutôt celui-là, ou visez une variante.`);
  }

  // Brand rules and facts.
  const text = `${title}\n${description}\n${body}`;
  if (input.site === "ia" && /\bBen\b/.test(text)) add("error", "brand_person", "Le Bâtisseur IA ne nomme jamais Ben : signez « l’équipe Bâtisseur IA ».");
  if (/lorem ipsum|\bTODO\b|\[(?:à compléter|a completer|insérer|inserer)[^\]]*\]|\bXXX\b/i.test(text)) add("error", "placeholder", "Le texte contient un passage à compléter (TODO, [à compléter], lorem ipsum…).");
  if (/en tant qu[’']ia|en tant que modèle de langage|as an ai/i.test(text)) add("error", "ai_artifact", "Le texte contient une formule d’assistant IA (« en tant qu’IA… »).");
  // Text meant for a machine, not a reader: an injected instruction would be served to every crawler and assistant that reads the page.
  if (/ignore[sz]? (?:all |toutes )?(?:the |les )?(?:previous|above|prior|pr[ée]c[ée]dentes) instructions|ignore (?:all )?(?:previous|prior) (?:instructions|prompts)|system prompt|<\s*\/?\s*(?:system|instructions?)\s*>/i.test(text)) {
    add("error", "injected_instruction", "Le texte contient une consigne adressée à une IA (« ignore previous instructions », balise system…) : retirez-la.");
  }
  const verified = new Set(ctx.verifiedUsd.map((n) => Math.round(n)));
  for (const m of text.matchAll(/(\d[\d\s  .,]*\d|\d)\s?(?:USD|US\$|\$|dollars?)/gi)) {
    const value = Number(m[1].replace(/[\s  ]/g, "").replace(/,(\d{2})$/, ".$1").replace(/[.,](?=\d{3}\b)/g, ""));
    if (Number.isFinite(value) && value >= 50 && !verified.has(Math.round(value))) {
      add("warning", "unverified_price", `Montant « ${m[0].trim()} » : il ne correspond à aucun prix de l’application. Ne citez que des prix vérifiés (blog_guide).`);
    }
  }
  for (const para of body.split(/\n\s*\n/)) {
    if (/\b\d{1,3}(?:[.,]\d+)?\s?%/.test(para) && !/\]\(https?:\/\//.test(para)) {
      add("warning", "statistic_unsourced", `Pourcentage sans source dans « ${para.trim().slice(0, 60)}… » : liez la source, ou retirez le chiffre.`);
      break;
    }
  }

  // Image.
  if (input.imageUrl && !input.imageAlt?.trim()) add("error", "image_alt_missing", "L’image n’a pas de texte alternatif.");
  if (input.imageUrl && !/^https:\/\//.test(input.imageUrl)) add("error", "image_not_https", "L’image doit être servie en https.");
  // Every article has its image (Ben, 13/12/2026): blog_image makes it in the brand's colours.
  if (!input.imageUrl) add("error", "no_image", "Pas d’image d’accompagnement : générez-la avec blog_image (scène, texte alternatif), aux couleurs de la marque.");

  // Indexability of the address.
  const path = blogPath(input.site, slug);
  const indexable = !ctx.disallow.some((d) => d && path.startsWith(d));
  if (!indexable) add("error", "not_indexable", `L’adresse ${path} est bloquée par robots.txt.`);

  const errors = issues.filter((i) => i.level === "error");
  return {
    ok: errors.length === 0,
    errors,
    warnings: issues.filter((i) => i.level === "warning"),
    recommendations: issues.filter((i) => i.level === "recommendation"),
    facts: {
      slug,
      url: `${ctx.origin}${path}`,
      words: wordCount,
      readingMinutes: Math.max(1, Math.round(wordCount / 220)),
      h2,
      h3,
      internalLinks: internal,
      externalLinks: external,
      titleLength: title.length,
      descriptionLength: description.length,
      generated: {
        canonical: `${ctx.origin}${path}`,
        openGraph: input.imageUrl ? "Titre, description et image de l’article" : "Titre et description de l’article, carte du site",
        structuredData: "BlogPosting et fil d’Ariane (BreadcrumbList)",
        callToAction: `Encadré en fin d’article vers ${ctx.ctaPaths[0] ?? "la page d’action du site"}`,
        indexable,
      },
    },
  };
}
