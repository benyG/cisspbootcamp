import {
  BadgeDollarSign,
  Bot,
  Building2,
  CalendarDays,
  Clapperboard,
  ClipboardCheck,
  Compass,
  FileText,
  Filter,
  Gauge,
  GraduationCap,
  Landmark,
  Lightbulb,
  Link2,
  Mail,
  Megaphone,
  MessageSquareQuote,
  Newspaper,
  Palette,
  Plug,
  ScanSearch,
  Send,
  ScrollText,
  Settings2,
  Stethoscope,
  Tag,
  Target,
  TicketPercent,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Other pages reached from this entry (tabs, settings it gathers): the entry stays lit there. */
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
 * The admin menu, grouped by first intention (Ben, 28/11): "I want to do X,
 * I know which category it is in, and there I find the page". The single
 * source of truth: a new admin page is added here, in its category, and
 * nowhere else.
 */
/**
 * Pilotage (Ben, 16/12): the automation loop and its results in one place,
 * as tabs. Aujourd'hui (the loop and its autonomy), Cohortes (the score),
 * Semaine (the weekly plan), Équipe IA (the agents, the automatic pilot
 * among them), Règles (guardrails and playbooks).
 */
export const PILOTAGE_TABS = [
  { key: "today", href: "/admin/controle", label: "Aujourd’hui" },
  { key: "cohorts", href: "/admin/pilotage", label: "Cohortes" },
  { key: "week", href: "/admin/cycle", label: "Semaine" },
  { key: "team", href: "/admin/equipe", label: "Équipe IA" },
  { key: "rules", href: "/admin/garde-fous", label: "Règles" },
] as const;
export type PilotageTab = (typeof PILOTAGE_TABS)[number]["key"];
export const PILOTAGE_HOME = "/admin/controle";

export const ADMIN_NAV: AdminNavCategory[] = [
  {
    title: "Piloter la journée",
    hint: "Savoir où on en est et quoi faire en priorité.",
    icon: Gauge,
    items: [
      // One entry for the whole automation loop and its results (Ben, 16/12: « trop de menus »).
      { href: PILOTAGE_HOME, label: "Pilotage", icon: Gauge, also: PILOTAGE_TABS.map((t) => t.href).filter((h) => h !== PILOTAGE_HOME) },
      { href: "/admin/missions", label: "Missions EBOS", icon: Target },
      { href: "/admin/tunnel", label: "Tunnel", icon: Filter },
      { href: "/admin/journal", label: "Journal", icon: ScrollText },
    ],
  },
  {
    title: "Prospects et ventes",
    hint: "Suivre les prospects, les demandes et les ventes.",
    icon: Wallet,
    items: [
      { href: "/admin/leads", label: "Tous les leads", icon: Users },
      { href: "/admin/diagnostics", label: "Diagnostics IA", icon: ScanSearch },
      { href: "/admin/conseil", label: "Conseil", icon: Compass },
      { href: "/admin/demandes", label: "Demandes entreprises", icon: Building2, also: ["/admin/devis", "/admin/entreprises"] },
      { href: "/admin/prospection", label: "Prospection B2B", icon: Send },
      { href: "/admin/promos", label: "Codes promo", icon: TicketPercent },
    ],
  },
  {
    title: "Formations",
    hint: "Préparer et animer les cohortes et leurs contenus.",
    icon: GraduationCap,
    items: [
      { href: "/admin/cohortes", label: "Cohortes", icon: GraduationCap },
      { href: "/admin/evaluations", label: "Évaluations", icon: ClipboardCheck },
      { href: "/admin/replays", label: "Vidéothèque", icon: Clapperboard },
      { href: "/admin/ia", label: "Bâtisseur IA", icon: Bot },
      { href: "/admin/documents", label: "Documents et bibliothèque", icon: FileText, also: ["/admin/bibliotheque"] },
    ],
  },
  {
    title: "Marketing",
    hint: "Faire venir des prospects : posts, blog, pub, page d'accueil.",
    icon: Megaphone,
    items: [
      { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
      { href: "/admin/marketing/calendrier", label: "Calendrier de communication", icon: CalendarDays },
      { href: "/admin/marketing/animations", label: "Studio vidéo", icon: Clapperboard },
      { href: "/admin/blog", label: "Blog", icon: Newspaper },
      { href: "/admin/publicite", label: "Pub payante", icon: BadgeDollarSign },
      { href: "/admin/temoignages", label: "Témoignages", icon: MessageSquareQuote },
      { href: "/admin/marques", label: "Marques et chartes", icon: Palette },
      { href: "/admin/sujets", label: "Banque de sujets", icon: Lightbulb },
      { href: "/admin/parametres/site", label: "Page d'accueil", icon: Settings2 },
    ],
  },
  {
    title: "Réglages et automatisation",
    hint: "Automatismes, connexions, prix, gabarits et administratif.",
    icon: Settings2,
    items: [
      { href: "/admin/mcp", label: "Prise MCP (Claude)", icon: Plug },
      { href: "/admin/sante", label: "Santé des intégrations", icon: Stethoscope },
      { href: "/admin/connexions", label: "Connexions (Google, LinkedIn, Meta)", icon: Link2, also: ["/admin/parametres/google", "/admin/parametres/linkedin", "/admin/parametres/meta"] },
      { href: "/admin/parametres/prix", label: "Tarifs", icon: Tag },
      { href: "/admin/parametres/gabarits", label: "Gabarits", icon: Mail },
      { href: "/admin/administratif", label: "Administratif", icon: Landmark },
    ],
  },
];
