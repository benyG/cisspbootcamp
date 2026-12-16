import { z } from "zod/v4";

/**
 * The research behind a video made from a simple request (mission 2,
 * piste 9): sourced notes (facts, dates, figures, quotes), each with the
 * address it comes from, kept with the video and editable before the render.
 * The script may only state what the notes (and the offer's facts) say.
 * Pure: the notes' shape, the check against what was actually read, the
 * text the writer reads and the lines the admin edits. Tested.
 */
export const NOTE_KINDS = ["fact", "date", "figure", "quote"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export const NOTE_KIND_LABEL: Record<NoteKind, string> = { fact: "Fait", date: "Date", figure: "Chiffre", quote: "Citation" };

export type ResearchNote = { kind: NoteKind; text: string; source: { title: string; url: string } };
export type Research = { request: string; link: string | null; notes: ResearchNote[]; at: string };

/** Notes a video keeps at most: enough for a long video's chapters, few enough to be read. */
export const NOTES_MAX = 40;

const noteSchema = z.object({ kind: z.enum(NOTE_KINDS), text: z.string().trim().min(8).max(400), url: z.string().trim().max(500), title: z.string().trim().max(200) });

export const NOTES_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["notes"],
  properties: {
    notes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "text", "url", "title"],
        properties: {
          kind: { type: "string", enum: [...NOTE_KINDS] },
          text: { type: "string" },
          url: { type: "string" },
          title: { type: "string" },
        },
      },
    },
  },
} as const;

const norm = (u: string) => u.trim().replace(/#.*$/, "").replace(/\/$/, "");

/**
 * The model's notes, kept only on an address it actually read (searched or
 * fetched), never an invented one; duplicates dropped; at most NOTES_MAX. Pure.
 */
export function checkNotes(raw: unknown, readUrls: ReadonlySet<string>): ResearchNote[] {
  const list = (raw as { notes?: unknown[] } | null)?.notes;
  if (!Array.isArray(list)) return [];
  const read = new Set([...readUrls].map(norm));
  const seen = new Set<string>();
  const out: ResearchNote[] = [];
  for (const item of list) {
    const n = noteSchema.safeParse(item);
    if (!n.success || !/^https:\/\//.test(n.data.url) || !read.has(norm(n.data.url))) continue;
    const key = n.data.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: n.data.kind, text: n.data.text, source: { title: n.data.title || new URL(n.data.url).hostname, url: n.data.url } });
    if (out.length >= NOTES_MAX) break;
  }
  return out;
}

/** The notes as the writer reads them, numbered, each with its source. Pure. */
export function notesForWriter(notes: ResearchNote[]): string {
  return notes.map((n, i) => `${i + 1}. [${NOTE_KIND_LABEL[n.kind]}] ${n.text} (source : ${n.source.title}, ${n.source.url})`).join("\n");
}

/** The notes as lines Ben edits: « Chiffre | texte | adresse | titre ». Pure. */
export function noteLines(notes: ResearchNote[]): string {
  return notes.map((n) => [NOTE_KIND_LABEL[n.kind], n.text, n.source.url, n.source.title].join(" | ")).join("\n");
}

const KIND_OF_LABEL = Object.fromEntries(Object.entries(NOTE_KIND_LABEL).map(([k, v]) => [v.toLowerCase(), k as NoteKind]));

/** Ben's edited lines back into notes; a line without an https address is refused (every note keeps its source). Pure. */
export function parseNoteLines(text: string): { ok: true; notes: ResearchNote[] } | { ok: false; problems: string[] } {
  const notes: ResearchNote[] = [];
  const problems: string[] = [];
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const [label, body, url, title] = line.split("|").map((p) => p.trim());
    const kind = KIND_OF_LABEL[(label ?? "").toLowerCase()];
    if (!kind || !body || body.length < 8 || !url || !/^https:\/\/\S+$/.test(url)) {
      problems.push(`Ligne ${i + 1} : « Fait|Date|Chiffre|Citation | texte | https://… | titre » attendu.`);
      continue;
    }
    notes.push({ kind, text: body.slice(0, 400), source: { url: url.slice(0, 500), title: (title || new URL(url).hostname).slice(0, 200) } });
  }
  if (notes.length > NOTES_MAX) problems.push(`${NOTES_MAX} notes au plus.`);
  return problems.length ? { ok: false, problems } : { ok: true, notes };
}

/**
 * The numbers of a text, one by one (« En 2025, 72 % » gives 2025 and 72,
 * never 202572), thousands kept together (« 1 200 »). Pure.
 */
export function numberTokens(text: string): string[] {
  return text.match(/\d+(?:[ \u00a0\u202f.]\d{3})*(?:,\d+)?/g) ?? [];
}

/** The figures a script may show from the notes: each number of each note. Pure. */
export function notesAsFacts(notes: ResearchNote[]): Array<{ value: string }> {
  return notes.flatMap((n) => numberTokens(n.text).map((value) => ({ value })));
}

/** Readable text of a fetched page, for the research: no script, no style, no markup, cut. Pure. */
export function pageText(html: string, max = 12_000): string {
  return html
    .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export const RESEARCH_SYSTEM = [
  "Tu es documentaliste pour une vidéo de réseaux sociaux. À partir de la demande (et de la page jointe s'il y en a une), tu cherches sur le web des sources fiables et récentes, puis tu rends des notes : des faits, des dates, des chiffres et des citations exactes, chacun avec l'adresse précise de la source où il se lit.",
  "Seulement ce que les sources disent, mot pour mot pour une citation (avec son auteur dans le texte). Préfère les sources primaires (institutions, études, médias reconnus). Pas d'opinion présentée comme un fait, pas de chiffre arrondi ou extrapolé, pas d'adresse inventée : chaque adresse est une page que tu as réellement lue.",
  `Au plus ${NOTES_MAX} notes, les plus utiles à raconter le sujet d'abord. Écris les notes dans la langue de la demande.`,
].join("\n");

/** What the writer is told about the product according to the chosen orientation (Ben, 16/12). Pure. */
export function orientationRule(orientation: "none" | "light" | "strong"): string {
  if (orientation === "none") return "Orientation produit : aucune. Le sujet seul ; ne parle ni de l'offre ni du produit. La scène cta invite simplement à suivre la marque ou à en savoir plus, sans vendre.";
  if (orientation === "strong") return "Orientation produit : appuyée. Le sujet sert la démonstration de ce que la marque apporte ; l'offre est au centre, dans ses seuls faits.";
  return "Orientation produit : légère. Le sujet d'abord, traité pour lui-même ; une seule phrase-pont vers ce que la marque apporte, juste avant l'appel à l'action.";
}
