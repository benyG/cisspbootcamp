import { type NextRequest, NextResponse } from "next/server";

import { unsubscribeProspect } from "@/lib/prospects/server";

export const dynamic = "force-dynamic";

const page = (title: string, body: string) =>
  new NextResponse(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{font-family:system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem;line-height:1.5;color:#1b1f1d}button{font:inherit;padding:.7rem 1rem;border-radius:.6rem;border:1px solid #1b1f1d;background:#fff;font-weight:600}</style></head><body>${body}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );

const tokenOf = (request: NextRequest) => {
  const t = request.nextUrl.searchParams.get("t") ?? "";
  return /^[a-f0-9]{48}$/.test(t) ? t : null;
};

/**
 * Opt-out of B2B prospecting (19/12/2026). GET shows a button (a link
 * preview never unsubscribes by itself); POST (the button, or the mail
 * client's one-click List-Unsubscribe-Post) records it for good.
 */
export async function GET(request: NextRequest) {
  const t = tokenOf(request);
  if (!t) return page("Lien invalide", "<h1>Lien invalide</h1><p>Ce lien de désinscription n’est pas reconnu.</p>");
  return page(
    "Ne plus être contacté",
    `<h1>Ne plus être contacté</h1><p>Votre adresse ne recevra plus aucun message de prospection de CISSP Bootcamp ni de Bâtisseur IA.</p><form method="post" action="?t=${t}"><button type="submit">Confirmer</button></form>`,
  );
}

export async function POST(request: NextRequest) {
  const t = tokenOf(request);
  if (!t || !(await unsubscribeProspect(t))) return page("Lien invalide", "<h1>Lien invalide</h1><p>Ce lien de désinscription n’est pas reconnu.</p>");
  return page("C’est fait", "<h1>C’est fait</h1><p>Votre adresse ne sera plus jamais contactée. Toutes nos excuses pour le dérangement.</p>");
}
