import { type Dimension, type PostResult, counted, resultsBy, verdict } from "@/lib/marketing/attribution";

const DIMENSIONS: Array<{ key: Dimension; title: string }> = [
  { key: "media", title: "Par support" },
  { key: "format", title: "Par format" },
  { key: "channel", title: "Par canal" },
  { key: "pillar", title: "Par pilier" },
];

/**
 * « Ce qui ramène des prospects » (Ben, 07/12): the last 90 days of posts,
 * grouped, with what their tracked links brought. Real counts only; a group
 * with fewer than 3 posts is marked « à confirmer ».
 */
export function WhatWorks({ results, noun, labels }: { results: PostResult[]; noun: string; labels: Record<Dimension, (key: string) => string> }) {
  const out = results.filter(counted);
  const missing = out.filter((p) => !p.media).length;
  const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return (
    <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <p className="font-semibold">Ce qui ramène des prospects, 90 derniers jours</p>
      {out.length === 0 ? (
        <p className="mt-1 text-muted">Aucun post publié pour l’instant : marquez vos posts publiés et indiquez avec quoi (texte, photo, vidéo animée, carrousel), les résultats apparaîtront ici.</p>
      ) : (
        <>
          <p className="mt-1 text-muted">{out.length} post{out.length > 1 ? "s" : ""} publié{out.length > 1 ? "s" : ""} · {out.reduce((n, p) => n + p.leads, 0)} {noun} · {out.reduce((n, p) => n + p.calls, 0)} rendez-vous · {out.reduce((n, p) => n + p.paid, 0)} inscription{out.reduce((n, p) => n + p.paid, 0) > 1 ? "s" : ""}{missing ? ` · support non précisé pour ${missing} post${missing > 1 ? "s" : ""} (« Publié avec » ci-dessous)` : ""}</p>
          {DIMENSIONS.map((d, i) => {
            const say = verdict(out, d.key, labels[d.key], noun);
            return (
              <details key={d.key} open={i === 0} className="mt-2">
                <summary className="cursor-pointer font-semibold">{d.title}</summary>
                {say && <p className="mt-1 font-semibold text-accent-ink">{say}</p>}
                <ul className="mt-1 grid gap-1">
                  {resultsBy(out, d.key).map((r) => (
                    <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-md bg-white px-2.5 py-1.5">
                      <span className="font-semibold">{labels[d.key](r.key)}{!r.solid && <span className="text-xs font-normal text-muted">{" "}· à confirmer</span>}</span>
                      <span className="text-muted"><b className="text-ink">{fmt(r.perPost)}</b> {noun}/post · {r.posts} post{r.posts > 1 ? "s" : ""} · {r.visitors} visite{r.visitors > 1 ? "s" : ""} · {r.leads} {noun} · {r.calls} RDV · {r.paid} inscr.</span>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </>
      )}
    </div>
  );
}
