import {
  Bot,
  Building2,
  Clapperboard,
  FileText,
  Gauge,
  GraduationCap,
  Megaphone,
  Newspaper,
  Settings2,
  Tag,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type AdminTab = {
  href: string;
  label: string;
  /** Pages under this tab with an address of their own (the tab stays lit there). */
  also?: string[];
};

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The pages this entry gathers, shown as tabs at the top of each of them. The first is the entry's own page. */
  tabs?: AdminTab[];
  /** Other pages reached from this entry without a tab of their own: the entry stays lit there. */
  also?: string[];
};

export type AdminNavCategory = {
  title: string;
  /** One line: what Ben comes here to do. */
  hint: string;
  icon: LucideIcon;
  items: AdminNavItem[];
};

/**
 * The admin menu by work path (Ben, 23/12: « trop de menus qui embrouillent »):
 * five paths, eleven entries, and the pages that go together as tabs of one
 * entry. Every page keeps its address, so links in e-mails, agents and
 * bookmarks still work. The single source of truth: a new admin page is
 * added here, as a tab or under `also`, and nowhere else.
 */
export const ADMIN_NAV: AdminNavCategory[] = [
  {
    title: "Piloter",
    hint: "Savoir où on en est et quoi faire en priorité.",
    icon: Gauge,
    items: [
      {
        href: "/admin/controle",
        label: "Pilotage",
        icon: Gauge,
        tabs: [
          { href: "/admin/controle", label: "Aujourd’hui" },
          { href: "/admin/pilotage", label: "Cohortes" },
          { href: "/admin/tunnel", label: "Tunnel" },
          { href: "/admin/cycle", label: "Semaine" },
          { href: "/admin/missions", label: "Missions EBOS" },
        ],
      },
      {
        href: "/admin/equipe",
        label: "Équipe IA",
        icon: Bot,
        tabs: [
          { href: "/admin/equipe", label: "Agents" },
          { href: "/admin/garde-fous", label: "Règles" },
          { href: "/admin/mcp", label: "Claude (MCP)" },
          { href: "/admin/journal", label: "Journal" },
        ],
        also: ["/admin/analyste"],
      },
    ],
  },
  {
    title: "Vendre",
    hint: "Suivre les prospects, les entreprises et les prix.",
    icon: Wallet,
    items: [
      {
        href: "/admin/leads",
        label: "Prospects",
        icon: Users,
        tabs: [
          { href: "/admin/leads", label: "Leads" },
          { href: "/admin/diagnostics", label: "Relances à valider" },
          { href: "/admin/conseil", label: "Conseil carrière" },
        ],
      },
      {
        href: "/admin/demandes",
        label: "Entreprises",
        icon: Building2,
        tabs: [
          { href: "/admin/demandes", label: "Demandes" },
          { href: "/admin/devis", label: "Devis" },
          { href: "/admin/entreprises", label: "Bâtisseur IA entreprises" },
          { href: "/admin/prospection", label: "Prospection B2B" },
        ],
      },
      {
        href: "/admin/parametres/prix",
        label: "Prix et promos",
        icon: Tag,
        tabs: [
          { href: "/admin/parametres/prix", label: "Tarifs" },
          { href: "/admin/promos", label: "Codes promo" },
        ],
      },
    ],
  },
  {
    title: "Former",
    hint: "Préparer et animer les cohortes.",
    icon: GraduationCap,
    items: [
      {
        href: "/admin/cohortes",
        label: "Cohortes",
        icon: GraduationCap,
        tabs: [
          { href: "/admin/cohortes", label: "Cohortes" },
          { href: "/admin/ia", label: "Journées Bâtisseur IA" },
          { href: "/admin/evaluations", label: "Évaluations" },
        ],
      },
      {
        href: "/admin/replays",
        label: "Contenus de formation",
        icon: FileText,
        tabs: [
          { href: "/admin/replays", label: "Vidéothèque" },
          { href: "/admin/documents", label: "Documents participants" },
          { href: "/admin/bibliotheque", label: "Bibliothèque interne" },
        ],
      },
    ],
  },
  {
    title: "Communiquer",
    hint: "Produire et diffuser : posts, vidéos, blog, site.",
    icon: Megaphone,
    items: [
      {
        href: "/admin/marketing",
        label: "Marketing",
        icon: Megaphone,
        tabs: [
          // The other Marketing pages sit under /admin/marketing/…: their own tabs win (longest match).
          { href: "/admin/marketing", label: "Publications" },
          { href: "/admin/marketing/calendrier", label: "Calendrier" },
          { href: "/admin/marketing/ligne-editoriale", label: "Ligne éditoriale" },
          { href: "/admin/sujets", label: "Banque de sujets" },
          { href: "/admin/publicite", label: "Pub payante" },
        ],
      },
      {
        href: "/admin/marketing/animations",
        label: "Studio vidéo",
        icon: Clapperboard,
        tabs: [
          { href: "/admin/marketing/animations", label: "Studio vidéo", also: ["/admin/marketing/longues", "/admin/marketing/videos"] },
          { href: "/admin/marques", label: "Marques et chartes" },
        ],
      },
      {
        href: "/admin/blog",
        label: "Site et blog",
        icon: Newspaper,
        tabs: [
          { href: "/admin/blog", label: "Blog" },
          { href: "/admin/parametres/site", label: "Page d’accueil" },
          { href: "/admin/temoignages", label: "Témoignages" },
        ],
      },
    ],
  },
  {
    title: "Réglages",
    hint: "Connexions, santé, gabarits et administratif.",
    icon: Settings2,
    items: [
      {
        href: "/admin/connexions",
        label: "Réglages",
        icon: Settings2,
        tabs: [
          { href: "/admin/connexions", label: "Connexions", also: ["/admin/parametres/google", "/admin/parametres/linkedin", "/admin/parametres/meta"] },
          { href: "/admin/sante", label: "Santé" },
          { href: "/admin/parametres/gabarits", label: "Gabarits" },
          { href: "/admin/administratif", label: "Administratif" },
        ],
      },
    ],
  },
];

/** Pages without the menu: only the sign-in itself. `/admin/connexions` (the accounts) is an ordinary page. */
export function isBareAdminPage(pathname: string): boolean {
  return pathname === "/admin/connexion" || pathname.startsWith("/admin/connexion/");
}

export type AdminSection = { category: AdminNavCategory; item: AdminNavItem; tab: AdminTab | null };

/** Every address the menu knows, each with the entry and the tab it lights. */
export function adminNavPaths(): { path: string; section: AdminSection }[] {
  return ADMIN_NAV.flatMap((category) =>
    category.items.flatMap((item) => [
      { path: item.href, section: { category, item, tab: item.tabs?.find((t) => t.href === item.href) ?? null } },
      ...(item.tabs ?? []).flatMap((tab) => [tab.href, ...(tab.also ?? [])].map((path) => ({ path, section: { category, item, tab } }))),
      ...(item.also ?? []).map((path) => ({ path, section: { category, item, tab: null } })),
    ]),
  );
}

/** The entry (and tab) a page belongs to: the longest menu address it starts with. */
export function adminSection(pathname: string): AdminSection | null {
  let best: { path: string; section: AdminSection } | null = null;
  for (const p of adminNavPaths()) {
    if ((pathname === p.path || pathname.startsWith(`${p.path}/`)) && (!best || p.path.length > best.path.length)) best = p;
  }
  return best?.section ?? null;
}
