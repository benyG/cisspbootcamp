import { FileText, Library } from "lucide-react";
import Link from "next/link";

/**
 * Documents (for the participants) and Bibliothèque (for Ben and the
 * trainers) share one menu entry and switch by tab (audit, 10/12).
 */
export function DocumentTabs({ current }: { current: "documents" | "bibliotheque" }) {
  const tabs = [
    { key: "documents", href: "/admin/documents", label: "Pour les participants", icon: FileText },
    { key: "bibliotheque", href: "/admin/bibliotheque", label: "Bibliothèque interne", icon: Library },
  ] as const;
  return (
    <nav aria-label="Documents" className="mt-3 flex gap-1 border-b border-line text-sm">
      {tabs.map(({ key, href, label, icon: Icon }) => (
        <Link key={key} href={href} aria-current={key === current ? "page" : undefined} className={"-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-semibold " + (key === current ? "border-accent text-accent-ink" : "border-transparent text-muted hover:text-ink")}>
          <Icon className="size-4 shrink-0" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
