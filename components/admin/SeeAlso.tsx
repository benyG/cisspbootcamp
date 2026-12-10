import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export type SeeAlsoLink = { href: string; label: string; icon?: LucideIcon };

/**
 * A row of links to the pages that work with this one (audit, 10/12): the
 * admin pages read the same data, so Ben goes from one to the next without
 * passing by the menu.
 */
export function SeeAlso({ title = "Voir aussi", links, className = "mt-4" }: { title?: string; links: SeeAlsoLink[]; className?: string }) {
  if (!links.length) return null;
  return (
    <nav aria-label={title} className={`flex flex-wrap items-center gap-2 text-sm ${className}`}>
      <span className="text-muted">{title} :</span>
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 font-medium text-ink hover:border-accent hover:text-accent-ink">
          {Icon && <Icon className="size-3.5 shrink-0 text-accent" aria-hidden />}
          {label}
        </Link>
      ))}
    </nav>
  );
}
