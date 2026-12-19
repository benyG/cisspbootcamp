import { z } from "zod/v4";

import { GA4_VIEWS, ga4Report } from "@/lib/analytics/ga4-data";

import { type ToolDef, defineTool } from "./protocol";

/**
 * GA4 aggregated reports (direction, 19/12/2026), for the agents' strategy,
 * sales and marketing analyses and campaign adjustments. Read only, never a
 * visitor: totals by source, campaign (UTM), landing page, event or day.
 */
export const ga4ReportTool = defineTool({
  name: "ga4_report",
  title: "Google Analytics 4 (agrégats)",
  description:
    "Mesure d’audience GA4 d’une marque (site cissp ou ia), en agrégats seulement : view sources (source et support), campaigns (campagnes UTM, revenus des achats), landing_pages (pages d’entrée), events (événements : generate_lead, book_appointment, purchase, cta_click…), days (jour par jour). days : 1 à 90 (28 par défaut), jours complets. Mesure limitée aux visiteurs qui ont accepté les cookies : à lire en tendance. Les prospects et ventes réels restent ceux de funnel_report. Si la propriété ou l’accès manque, l’outil le dit : n’inventez aucun chiffre.",
  level: "read",
  input: z.object({
    site: z.enum(["cissp", "ia"]),
    view: z.enum(GA4_VIEWS).default("sources"),
    days: z.number().int().min(1).max(90).default(28),
    rows: z.number().int().min(1).max(100).default(25),
  }),
  run: async ({ site, view, days, rows }) => ga4Report(site, { view, days, rows }),
});

export const ANALYTICS_TOOLS: readonly ToolDef[] = [ga4ReportTool];
