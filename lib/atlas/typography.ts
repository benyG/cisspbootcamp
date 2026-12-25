/** French typography: the spaces that must never end a line, set once for all the content. A `code` is a quotation: untouched. */
export function fr<T>(value: T): T {
  if (typeof value === "string") {
    if (/^https?:/.test(value)) return value;
    return value.replace(/ ([:;?!»%€]|\$(?![\w{(]))/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0").replace(/(\d) ([×÷]) (?=\d)/g, "$1\u00a0$2\u00a0") as T;
  }
  if (Array.isArray(value)) return value.map(fr) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "code" ? v : fr(v)])) as T;
  return value;
}
