"use client";

import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Every block of every admin page folds (Ben, 11/12/2026: « la navigation
 * est difficile, la page s'allonge »). A block is a <section> whose title is
 * an <h2>; clicking the title folds or unfolds it, and the choice is
 * remembered per page in this browser. On a long page, « Sur cette page »
 * lists the blocks: a tap opens one and goes there; « Tout replier » folds
 * them all. One mechanism in the admin shell, so every page, present and
 * future, gets it without being rewritten.
 */

const STORE = "admin-folded-v1";
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role='button']:not([data-fold-title])";

type Block = { id: string; key: string; title: string; folded: boolean };

function readStore(): Record<string, true> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, true>;
  } catch {
    return {};
  }
}

function writeStore(value: Record<string, true>) {
  try {
    localStorage.setItem(STORE, JSON.stringify(value));
  } catch {
    // Private window or storage blocked: folding still works for this visit.
  }
}

/** The block's title element: an <h2> that is the section's child, or inside its first child (a header row). */
function titleOf(section: HTMLElement): { head: HTMLElement; h2: HTMLElement } | null {
  for (const child of Array.from(section.children) as HTMLElement[]) {
    if (child.tagName === "H2") return { head: child, h2: child };
    const inner = child.querySelector(":scope > h2, :scope > div > h2");
    if (inner) return { head: child, h2: inner as HTMLElement };
    // Only the first non-empty child can be the header.
    if (child.textContent?.trim()) return null;
  }
  return null;
}

/** The title as read (« Relances à faire 12 »), words kept apart even across tags. */
function label(h2: HTMLElement): string {
  const parts: string[] = [];
  const walker = document.createTreeWalker(h2, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? "");
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 60);
}
/** What identifies the block across visits: the title without a trailing count, which changes every day. */
const stable = (title: string) => title.replace(/\s*\d+$/, "");

export function PageTools({ root }: { root: React.RefObject<HTMLDivElement | null> }) {
  const pathname = usePathname() ?? "";
  const [blocks, setBlocks] = useState<Block[]>([]);
  const folded = useRef<Record<string, true>>({});

  const apply = useCallback((section: HTMLElement, isFolded: boolean) => {
    section.dataset.folded = isFolded ? "true" : "false";
    section.querySelector("[data-fold-title]")?.setAttribute("aria-expanded", String(!isFolded));
  }, []);

  const scan = useCallback(() => {
    const host = root.current;
    if (!host) return;
    const found: Block[] = [];
    const seen = new Map<string, number>();
    host.querySelectorAll<HTMLElement>("section").forEach((section) => {
      if (section.closest("[data-no-fold]")) return;
      const t = titleOf(section);
      if (!t) return;
      const title = label(t.h2);
      if (!title) return;
      // Two blocks with the same title on a page: number them.
      const id = stable(title);
      const n = (seen.get(id) ?? 0) + 1;
      seen.set(id, n);
      const key = `${pathname}::${id}${n > 1 ? `#${n}` : ""}`;
      if (section.dataset.foldKey !== key) {
        section.dataset.foldKey = key;
        section.dataset.foldable = "true";
        if (!section.id) section.id = `bloc-${found.length + 1}`;
        t.head.dataset.foldHead = "true";
        t.h2.dataset.foldTitle = "true";
        t.h2.setAttribute("role", "button");
        t.h2.tabIndex = 0;
        apply(section, Boolean(folded.current[key]));
      }
      found.push({ id: section.id, key, title, folded: section.dataset.folded === "true" });
    });
    setBlocks((prev) => (prev.length === found.length && prev.every((b, i) => b.key === found[i].key && b.folded === found[i].folded) ? prev : found));
  }, [pathname, root, apply]);

  const toggle = useCallback((section: HTMLElement, force?: boolean) => {
    const key = section.dataset.foldKey;
    if (!key) return;
    const next = force ?? section.dataset.folded !== "true";
    apply(section, next);
    if (next) folded.current[key] = true;
    else delete folded.current[key];
    writeStore(folded.current);
    scan();
  }, [apply, scan]);

  // Read the remembered choices, scan now and whenever the page streams in more content.
  useEffect(() => {
    folded.current = readStore();
    const host = root.current;
    if (!host) return;
    scan();
    let pending = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(scan);
    });
    observer.observe(host, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(pending);
    };
  }, [pathname, root, scan]);

  // One listener for every title: a click (or Enter / Space) on it folds the block.
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const hit = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || el.closest(INTERACTIVE)) return null;
      const title = el.closest<HTMLElement>("[data-fold-title]");
      return title?.closest<HTMLElement>("section[data-foldable]") ?? null;
    };
    const onClick = (e: MouseEvent) => {
      const section = hit(e.target);
      if (section) toggle(section);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const section = (e.target as HTMLElement).matches?.("[data-fold-title]") ? hit(e.target) : null;
      if (!section) return;
      e.preventDefault();
      toggle(section);
    };
    host.addEventListener("click", onClick);
    host.addEventListener("keydown", onKey);
    return () => {
      host.removeEventListener("click", onClick);
      host.removeEventListener("keydown", onKey);
    };
  }, [root, toggle]);

  const sections = () => Array.from(root.current?.querySelectorAll<HTMLElement>("section[data-foldable]") ?? []);
  const go = (b: Block) => {
    const section = document.getElementById(b.id);
    if (!section) return;
    toggle(section, false);
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (blocks.length < 3) return null;
  const allFolded = blocks.every((b) => b.folded);
  return (
    <nav aria-label="Sur cette page" className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2">
        <span className="hidden shrink-0 text-[11px] font-extrabold tracking-[.05em] text-muted uppercase sm:block">Sur cette page</span>
        <ul className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {blocks.map((b) => (
            <li key={b.key} className="shrink-0">
              <button type="button" onClick={() => go(b)} className={`max-w-[14rem] truncate rounded-full border px-2.5 py-1 text-xs font-semibold ${b.folded ? "border-line bg-white text-muted" : "border-accent/30 bg-accent-soft text-accent-ink"}`}>{b.title}</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => sections().forEach((s) => toggle(s, !allFolded))} className="flex shrink-0 items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-xs font-semibold" aria-label={allFolded ? "Tout déplier" : "Tout replier"}>
          {allFolded ? <ChevronsUpDown className="size-3.5" aria-hidden /> : <ChevronsDownUp className="size-3.5" aria-hidden />}
          <span className="hidden sm:inline">{allFolded ? "Tout déplier" : "Tout replier"}</span>
        </button>
      </div>
    </nav>
  );
}
