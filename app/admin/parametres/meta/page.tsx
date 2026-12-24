import { Share2 } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { META_SCOPES, metaRedirectUri, metaStatus } from "@/lib/meta";

import { disconnectMetaAction, startMetaConnect } from "./actions";

export const dynamic = "force-dynamic";

/** Connect the Facebook Page and its Instagram account the posts are published on (lot 8). */
export default async function MetaSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const status = await metaStatus();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Administration</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Share2 className="size-6 text-accent" aria-hidden />Facebook et Instagram</h1>
      <p className="mt-1 text-sm text-muted">Pour publier les posts du plan sur votre Page Facebook et sur le compte Instagram professionnel qui lui est lié.</p>

      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Facebook connecté.</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Connexion échouée : {erreur === "configuration" ? "META_APP_ID et META_APP_SECRET ne sont pas encore sur Vercel." : erreur}</p>}

      <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        {status.state === "not_configured" && (
          <>
            <p className="font-semibold">Application Meta à créer (une fois, 30 minutes)</p>
            <p className="mt-1">Le pas-à-pas complet est dans le guide <code>docs/SETUP-META.md</code>. En résumé :</p>
            <ol className="mt-2 grid list-decimal gap-1 pl-5">
              <li>Instagram en compte professionnel, lié à votre Page Facebook.</li>
              <li>Sur developers.facebook.com, créez une application, avec les cas d’usage de gestion de Page et de publication Instagram.</li>
              <li>Connexion Facebook › Paramètres, « URI de redirection OAuth valides » : <code className="rounded bg-slate-100 px-1">{metaRedirectUri()}</code></li>
              <li>Sur Vercel, ajoutez <code>META_APP_ID</code> et <code>META_APP_SECRET</code>, puis redéployez.</li>
            </ol>
          </>
        )}
        {status.state === "disconnected" && (
          <>
            <p>Aucune Page connectée.</p>
            <form action={startMetaConnect} className="mt-3"><SubmitButton className={primary}>Connecter Facebook et Instagram</SubmitButton></form>
            <p className="mt-2 text-xs text-muted">À la connexion, cochez la Page et le compte Instagram de CISSP Bootcamp et acceptez toutes les autorisations ({META_SCOPES.join(", ")}).</p>
          </>
        )}
        {status.state === "connected" && (
          <>
            <p>Page connectée : <strong>{status.page}</strong>.</p>
            <p className="mt-1">{status.instagram ? <>Instagram : <strong>@{status.instagram}</strong>.</> : <span className="text-amber-900">Aucun compte Instagram professionnel lié à cette Page : liez-le dans les paramètres de la Page, puis reconnectez.</span>}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <form action={startMetaConnect}><SubmitButton className={ghost}>Reconnecter</SubmitButton></form>
              <form action={disconnectMetaAction}><SubmitButton className="text-sm text-red-700 underline">Déconnecter</SubmitButton></form>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

const primary = "inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-white";
const ghost = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 font-semibold";
