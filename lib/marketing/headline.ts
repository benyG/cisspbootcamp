/**
 * The headline printed on a visual, freed of the colour instruction (Ben,
 * 19/12/2026). A brief or an agent sometimes writes the green word inside
 * the headline itself (« Du risque technique à l'arbitrage cyber —
 * « arbitrage » en vert. »), and that instruction was printed on the image.
 * The instruction is never part of the headline: it is taken out, and the
 * word it names becomes the keyword. Pure, tested.
 */

const QUOTE_OPEN = `«"“'‘`;
const QUOTE_CLOSE = `»"”'’`;
const GREEN = String.raw`(?:en\s+vert|in\s+green|en\s+couleur|colou?r(?:ed)?\s+green)`;
const SEP = String.raw`[\s—–\-:;,.(\[]`;

/** « … » en vert / "X" in green, from a separator to the end. */
// A quote opens after a space or a separator only, and closes before one: an apostrophe (« l'arbitrage ») is no quote.
const QUOTED_GREEN = new RegExp(String.raw`${SEP}*(?:avec\s+|et\s+|le\s+mot\s+|mot\s+)?(?<![\p{L}\p{N}])[${QUOTE_OPEN}]\s*([^${QUOTE_CLOSE}\n]{1,60}?)\s*[${QUOTE_CLOSE}](?![\p{L}\p{N}])\s*(?:est\s+|sera\s+|à\s+mettre\s+|mis\s+|mise\s+)?${GREEN}[^\n]*$`, "iu");
/** mot en vert : X / en vert : X / green: X, from a separator (or the start) to the end. */
const LABELLED_GREEN = new RegExp(String.raw`(?:^|${SEP}+)(?:(?:le\s+)?mot(?:-clé|\s+clé)?\s+(?:en\s+)?vert|(?:le\s+)?mot\s+${GREEN}|${GREEN}|keyword|mot-clé)\s*:\s*[${QUOTE_OPEN}]?\s*([^${QUOTE_CLOSE}\n)\]]{1,60}?)\s*[${QUOTE_CLOSE}]?\s*[)\].]*\s*$`, "iu");
/** (15 en vert) / — arbitrage en vert, after a separator, at the end. */
const BARE_GREEN = new RegExp(String.raw`${SEP}+(?:le\s+mot\s+|mot\s+)?([\p{L}\p{N}'’%-]+(?:\s[\p{L}\p{N}'’%-]+){0,2})\s+${GREEN}\s*[)\].!]*\s*$`, "iu");

const trimEnd = (s: string) => s.replace(/[\s—–\-:;,(\[]+$/u, "").replace(/\.+$/u, "").trim();
/** A text wrapped in a pair of quotes, without them; any other text as it is. */
const unquote = (s: string) => {
  const t = s.trim();
  const m = t.match(new RegExp(`^[${QUOTE_OPEN}]\\s*([\\s\\S]*?)\\s*[${QUOTE_CLOSE}]$`, "u"));
  return (m ? m[1]! : t).trim();
};

/** Whether a text still carries a colour instruction. */
export const hasColourInstruction = (text: string): boolean => new RegExp(GREEN, "iu").test(text);

function strip(raw: string): { text: string; word: string } {
  const text = raw.trim();
  for (const pattern of [QUOTED_GREEN, LABELLED_GREEN, BARE_GREEN]) {
    const m = text.match(pattern);
    if (m && m.index !== undefined) return { text: trimEnd(text.slice(0, m.index)), word: unquote(m[1] ?? "") };
  }
  return { text, word: "" };
}

const norm = (s: string) => s.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{M}/gu, "");

/**
 * The headline to print and its green word. `keyword` is the one given
 * apart (it wins when the headline holds it), itself cleaned of any colour
 * instruction or quotes. A keyword that is not in the headline is dropped,
 * so the layout picks its own.
 */
export function splitHeadline(raw: string, keyword = ""): { headline: string; keyword: string } {
  const first = strip(raw);
  let headline = unquote(first.text);
  // A headline wrapped in quotes, or a lone « word » inside it marking the green word.
  let marked = "";
  const inline = [...headline.matchAll(/«\s*([^»]{1,40}?)\s*»/gu)];
  if (inline.length === 1) {
    marked = inline[0]![1]!;
    headline = headline.replace(inline[0]![0], marked);
  }
  headline = headline.replace(/\s{2,}/g, " ").trim();
  const given = unquote(strip(keyword).word || strip(keyword).text);
  const candidates = [given, first.word, marked].filter(Boolean);
  const found = candidates.find((k) => norm(headline).includes(norm(k)));
  return { headline, keyword: found ?? "" };
}
