/** The search itself, apart from the content: the browser only downloads this and the index. */
export type SearchEntry = { label: string; hint: string; href: string; words: string };

export const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ");

/** Every typed word must be found; names that start with the query come first. */
export function search(entries: SearchEntry[], query: string): SearchEntry[] {
  const q = plain(query).trim();
  if (!q) return [];
  const parts = q.split(/\s+/);
  return entries
    .filter((e) => parts.every((p) => e.words.includes(p)))
    .sort((a, b) => Number(plain(b.label).startsWith(q)) - Number(plain(a.label).startsWith(q)))
    .slice(0, 8);
}
