import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/auth";
import { NETWORKS, type Network } from "@/lib/brands/charter";
import { NETWORK_LABEL, SOCIAL_STATE_COOKIE, brandOfState } from "@/lib/social/networks";
import { connect } from "@/lib/social/server";
import { safeEquals } from "@/lib/tokens";

/** Return leg of a network's consent for a brand (piste 14): the signed-in admin only, state checked against the cookie. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ network: string }> }) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.redirect(new URL("/admin/connexion", request.nextUrl.origin));
  const back = (query: string) => NextResponse.redirect(new URL(`/admin/marques?${query}`, request.nextUrl.origin));
  const { network: raw } = await params;
  if (!(NETWORKS as readonly string[]).includes(raw)) return back("erreur=R%C3%A9seau%20inconnu");
  const network = raw as Network;
  const q = request.nextUrl.searchParams;
  const jar = await cookies();
  const expected = jar.get(SOCIAL_STATE_COOKIE)?.value ?? "";
  jar.delete(SOCIAL_STATE_COOKIE);
  const state = q.get("state") ?? "";
  if (!expected || !safeEquals(expected, `${network}:${state}`)) return back("erreur=" + encodeURIComponent("Connexion expirée ou falsifiée : recommencez."));
  if (q.get("error")) return back("erreur=" + encodeURIComponent(q.get("error_description") ?? q.get("error") ?? ""));
  const brand = brandOfState(state);
  const code = q.get("code");
  if (!brand || !code) return back("erreur=" + encodeURIComponent("Réponse incomplète du réseau."));
  try {
    const r = await connect(network, brand, code);
    return back("ok=" + encodeURIComponent(`${NETWORK_LABEL[network]} connecté pour ${brand} : ${r.account}.`));
  } catch (error) {
    return back("erreur=" + encodeURIComponent(error instanceof Error ? error.message : "inconnue"));
  }
}
