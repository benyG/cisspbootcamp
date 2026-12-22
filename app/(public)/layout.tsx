import type { ReactNode } from "react";

import { GoogleAnalytics } from "@/components/tracking/GoogleAnalytics";
import { gaSite } from "@/lib/ga4/site";

/**
 * The public pages, and the only place Google Analytics can come from
 * (docs/GOOGLE-ANALYTICS.md): the admin and the render pages are outside.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  const site = gaSite();
  return (
    <>
      {children}
      {site && <GoogleAnalytics site={site} />}
    </>
  );
}
