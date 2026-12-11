import { Children, type ReactNode } from "react";

/**
 * A list that shows its first items and keeps the rest one tap away (Ben,
 * 11/12/2026: with 400 prospects a page must not become a wall). Server
 * component, no JavaScript: the rest sits in a <details>.
 */
export function ShortList({ children, limit = 5, className = "grid gap-2", more = "autres" }: { children: ReactNode; limit?: number; className?: string; more?: string }) {
  const items = Children.toArray(children);
  if (items.length <= limit) return <ul className={className}>{items}</ul>;
  return (
    <>
      <ul className={className}>{items.slice(0, limit)}</ul>
      <details className="group mt-2">
        <summary className="cursor-pointer list-none rounded-lg border border-dashed border-line bg-white px-3 py-2 text-center text-sm font-semibold text-accent-ink group-open:mb-2">
          <span className="group-open:hidden">Voir les {items.length - limit} {more}</span>
          <span className="hidden group-open:inline">Réduire</span>
        </summary>
        <ul className={className}>{items.slice(limit)}</ul>
      </details>
    </>
  );
}
