import { jsonLdScript } from "@/lib/seo";

/** Structured data for search engines; renders nothing visible. */
export function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown> | null> | null }) {
  const items = (Array.isArray(data) ? data : [data]).filter((d): d is Record<string, unknown> => d !== null);
  if (items.length === 0) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(items.length === 1 ? items[0] : items) }} />;
}
