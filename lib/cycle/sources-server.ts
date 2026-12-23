import { listMissions } from "@/lib/ebos/missions-server";
import { ebosSeo } from "@/lib/seo-ebos-server";
import { veilleTopics } from "@/lib/veille/server";

/**
 * The independent sources the weekly cycle reads besides the app's own
 * figures (direction, 19/12/2026, MKT-R01): EBOS's approved missions, the
 * topics Ben keeps in EBOS's Veille, and EBOS's shared SEO, for each brand.
 * Each says whether it holds data; one that cannot be read says why and is
 * never cited. Nothing here costs money: EBOS reads are free MCP calls.
 */

export type CycleSource = { name: string; label: string; available: boolean; data?: unknown; reason?: string };
export type CycleSources = { list: CycleSource[]; missions: { cert: string[]; ia: string[] } };

const brands = [
  { audience: "cert" as const, site: "cissp" as const },
  { audience: "ia" as const, site: "ia" as const },
];

const short = (v: unknown, max = 1500) => {
  const s = JSON.stringify(v);
  return s.length > max ? `${s.slice(0, max)}…` : s;
};

export async function cycleSources(): Promise<CycleSources> {
  const missions = { cert: [] as string[], ia: [] as string[] };
  const list: CycleSource[] = [];
  for (const b of brands) {
    const open = await listMissions(b.site, { openOnly: true, take: 10 }).catch(() => null);
    if (open) missions[b.audience] = open.map((m) => m.actionId);
    list.push(
      open
        ? { name: `missions_${b.site}`, label: `Missions EBOS ouvertes (${b.site})`, available: open.length > 0, data: open.map((m) => ({ id: m.actionId, titre: m.title, echeance: m.dueOn, statut: m.status })), reason: open.length ? undefined : "aucune mission ouverte" }
        : { name: `missions_${b.site}`, label: `Missions EBOS ouvertes (${b.site})`, available: false, reason: "lecture impossible" },
    );
    const veille = await veilleTopics(b.site, { limit: 10 }).catch(() => null);
    list.push(
      veille?.ok
        ? { name: `veille_${b.site}`, label: `Veille EBOS (${b.site})`, available: veille.topics.length > 0, data: { etat: veille.state, sujets: veille.topics.map((t) => ({ topicId: t.topicId, titre: t.title, formats: t.formats })) }, reason: veille.topics.length ? undefined : veille.message }
        : { name: `veille_${b.site}`, label: `Veille EBOS (${b.site})`, available: false, reason: veille ? veille.message : "lecture impossible" },
    );
    const seo = await ebosSeo(b.site).catch(() => null);
    const seoState = (seo as { state?: string } | null)?.state;
    list.push(
      seo && seoState === "ready"
        ? { name: `seo_${b.site}`, label: `SEO mutualisé EBOS (${b.site})`, available: true, data: short(seo) }
        : { name: `seo_${b.site}`, label: `SEO mutualisé EBOS (${b.site})`, available: false, reason: seoState ?? "lecture impossible" },
    );
  }
  return { list, missions };
}

/** The sources block of the prompt: what may be cited, and what is missing and why. */
export function sourcesForPrompt(s: CycleSources): string {
  const usable = s.list.filter((x) => x.available);
  const missing = s.list.filter((x) => !x.available);
  return [
    `SOURCES INDÉPENDANTES (citer dans « sources » par leur nom ; les autres noms citables : photo_semaine, resultats_posts_90j, cycle_precedent, cadre_ben) (JSON) :\n${JSON.stringify(usable.map((x) => ({ nom: x.name, source: x.label, donnees: x.data })), null, 1)}`,
    missing.length ? `SOURCES SANS DONNÉES (ne pas les citer) : ${missing.map((x) => `${x.name} (${x.reason ?? "vide"})`).join(" ; ")}` : "",
  ].join("\n");
}

export const BASE_SOURCES = ["photo_semaine", "resultats_posts_90j", "cycle_precedent", "cadre_ben"] as const;
