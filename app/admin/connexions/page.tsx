import { CalendarCheck, Plug, Share2 } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { SeeAlso } from "@/components/admin/SeeAlso";
import { CHECKS, type CheckResult, runCheck } from "@/lib/health/checks";
import { readDiagnostic } from "@/lib/publishing/spg-diagnostic";

import { spgDraftsAction, testSpgAction } from "./actions";

export const dynamic = "force-dynamic";

/** The accounts Ben connects with his own login, in one place (audit, 10/12). */
const ACCOUNTS = [
  { id: "calendar", label: "Agenda Google", use: "Créneaux d'appel, liens Meet, séances en ligne", href: "/admin/parametres/google", icon: CalendarCheck },
  { id: "linkedin", label: "LinkedIn", use: "Publication des posts programmés et autonomes", href: "/admin/parametres/linkedin", icon: Share2 },
  { id: "meta", label: "Facebook et Instagram", use: "Publication sur la Page et le compte Instagram", href: "/admin/parametres/meta", icon: Share2 },
] as const;

const BADGE: Record<CheckResult["status"], [string, string]> = {
  ok: ["Connecté", "bg-emerald-50 text-emerald-900"],
  warn: ["À surveiller", "bg-amber-50 text-amber-900"],
  fail: ["En panne", "bg-red-50 text-red-800"],
  off: ["Non branché", "bg-slate-100 text-slate-700"],
};

export default async function ConnectionsPage() {
  const spg = await readDiagnostic();
  const results = await Promise.all(ACCOUNTS.map((a) => {
    const check = CHECKS.find((c) => c.id === a.id);
    return check ? runCheck(check) : null;
  }));
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Plug className="size-6 shrink-0 text-accent" aria-hidden />Connexions</h1>
      <p className="mt-1 text-sm text-muted">Les comptes que vous reliez au site avec vos propres identifiants. État vérifié à l’ouverture de la page.</p>
      <ul className="mt-5 grid gap-3">
        {ACCOUNTS.map((a, i) => {
          const r = results[i];
          const [label, tone] = BADGE[r?.status ?? "off"];
          const Icon = a.icon;
          return (
            <li key={a.id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Icon className="size-5 shrink-0 text-accent" aria-hidden />
                <h2 className="font-bold">{a.label}</h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{a.use}</p>
              {r && <p className="mt-2 text-sm">{r.detail}</p>}
              {r?.fix?.length ? <ul className="mt-1 list-disc pl-5 text-sm text-muted">{r.fix.map((f) => <li key={f}>{f}</li>)}</ul> : null}
              <Link href={a.href} className="mt-3 inline-block rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white">{r?.status === "ok" ? "Gérer" : "Connecter ou reconnecter"}</Link>
            </li>
          );
        })}
      </ul>
      <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Share2 className="size-5 shrink-0 text-accent" aria-hidden />
          <h2 className="font-bold">Passerelle de publication (SPG d’EBOS)</h2>
          {spg && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${spg.state === "connected" ? "bg-emerald-50 text-emerald-900" : spg.state === "unreachable" ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700"}`}>{spg.state === "connected" ? "Raccordée" : spg.state === "unreachable" ? "Injoignable" : "Non configurée"}</span>}
        </div>
        <p className="mt-1 text-muted">Le test lit la SPG et ne publie rien. Le brouillon de test, un par marque, n’est jamais validé ici.</p>
        {spg ? (
          <>
            <p className="mt-2 text-xs text-muted">Dernier test : {spg.at.slice(0, 16).replace("T", " ")} UTC{spg.firstContactAt ? ` · premier contact réussi : ${spg.firstContactAt.slice(0, 10)}` : ""}</p>
            <ul className="mt-2 grid gap-1">{spg.steps.map((s) => <li key={s.name}><span className={s.ok ? "text-emerald-800" : "text-red-800"}>{s.ok ? "✓" : "✗"}</span> <b>{s.name}</b> : {s.detail}</li>)}</ul>
            {spg.drafts && <ul className="mt-2 grid gap-1">{spg.drafts.map((d) => <li key={d.brand}><span className={d.ok ? "text-emerald-800" : "text-red-800"}>{d.ok ? "✓" : "✗"}</span> <b>Brouillon {d.brand}</b> : {d.detail}</li>)}</ul>}
            <p className="mt-2 text-xs text-muted">{spg.note}</p>
          </>
        ) : <p className="mt-2">Jamais testée.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <form action={testSpgAction}><SubmitButton className="rounded-lg bg-ink px-3 py-1.5 font-semibold text-white">Tester le raccordement</SubmitButton></form>
          {spg?.state === "connected" && <form action={spgDraftsAction}><SubmitButton className="rounded-lg border border-line px-3 py-1.5 font-semibold">Déposer un brouillon de test par marque</SubmitButton></form>}
        </div>
      </section>
      <SeeAlso links={[{ href: "/admin/marketing", label: "Marketing" }]} className="mt-6" />
    </main>
  );
}
