import type { ReactNode } from "react";

import { Footer, Topbar } from "@/components/landing/sections";
import { TrackLink } from "@/components/tracking/TrackLink";
import { SITE_DEFAULTS, loadSiteSettings } from "@/lib/site-settings";

import "./atlas.css";

/** The CISSP programme drawn as an organisation (docs/PROGRAMME-CISSP.md). */
export default async function AtlasLayout({ children }: { children: ReactNode }) {
  const settings = await loadSiteSettings().catch(() => SITE_DEFAULTS);
  return (
    <>
      <Topbar />
      <main className="at-main">
        {children}
        <aside className="at-cta">
          <p><b>Vous préparez l’examen&nbsp;?</b> Cinq questions, une minute&nbsp;: votre éligibilité et un délai réaliste.</p>
          <TrackLink href="/scanner?utm_source=programme&utm_medium=organic" label="programme" className="at-cta-link">Analyser mon profil</TrackLink>
        </aside>
        <p className="at-legal">Page pédagogique indépendante, sans lien avec ISC2. CISSP est une marque d’ISC2, Inc. L’entreprise et les personnages sont inventés. Les questions sont originales : aucune ne vient de l’examen.</p>
      </main>
      <Footer settings={settings} />
    </>
  );
}
