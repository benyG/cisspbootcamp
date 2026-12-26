import { FolderOpen } from "lucide-react";

import type { Details } from "@/lib/atlas/types";

/** The technical level of a notion, folded until asked for: how it works, a real artefact read line by line, where to read further. */
export function DetailsView({ points, specimen, further }: Details) {
  return (
    <details className="at-block at-deep">
      <summary>
        <span className="at-deep-tab">Pour aller plus loin</span>
        <FolderOpen size={30} aria-hidden />
        <div><h2>Allons dans les détails</h2><p>Comprenez les mécanismes. Puis lisez un exemple technique ligne par ligne.</p></div>
        <span className="at-deep-open" aria-hidden />
      </summary>
      <ol className="at-points">{points.map((p) => <li key={p.title}><h3>{p.title}</h3><p>{p.text}</p></li>)}</ol>
      <figure className="at-specimen">
        <figcaption>{specimen.title}</figcaption>
        <dl>{specimen.lines.map((l) => <div key={l.code}><dt><code>{l.code}</code></dt><dd>{l.note}</dd></div>)}</dl>
      </figure>
      <div className="at-further">
        <h3>Lectures pour approfondir</h3>
        <ul>{further.map((f) => <li key={f.url}><a href={f.url} rel="noopener" target="_blank">{f.name}<span className="sr-only"> (nouvel onglet)</span></a><p>{f.why}</p></li>)}</ul>
      </div>
    </details>
  );
}
