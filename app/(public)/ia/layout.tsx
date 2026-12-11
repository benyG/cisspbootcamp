import type { Metadata } from "next";
import type { ReactNode } from "react";

import { env } from "@/lib/env";
import { iaOrigin } from "@/lib/ia-domain";

import { iaFontVariables } from "./fonts";

const TITLE = "Bâtisseur IA : construisez et pilotez un système IA";
const DESCRIPTION = "En 6 journées, choisissez un processus, testez des actions IA supervisées et mesurez les résultats. En direct, en français, sans prérequis en programmation.";

/**
 * Share cards and canonical links of the IA pages point to their own domain
 * once it is set (lib/ia-domain.ts). The default share text is the IA one:
 * a page without its own would otherwise inherit the CISSP card of the root
 * layout (Ben, 30/11: the IA image went out under the CISSP text).
 */
export const metadata: Metadata = {
  metadataBase: new URL(iaOrigin(env.NEXT_PUBLIC_APP_URL)),
  applicationName: "Bâtisseur IA",
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: "Bâtisseur IA", type: "website", locale: "fr_FR" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

/** The IA faces are available to every IA page; `contents` keeps the page layout as it was. */
export default function IaLayout({ children }: { children: ReactNode }) {
  return <div className={`${iaFontVariables} contents`}>{children}</div>;
}
