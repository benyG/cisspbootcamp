import { CalendarCheck, Plug, Share2 } from "lucide-react";
import Link from "next/link";

import { SeeAlso } from "@/components/admin/SeeAlso";
import { CHECKS, type CheckResult, runCheck } from "@/lib/health/checks";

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
      <SeeAlso links={[{ href: "/admin/sante", label: "Santé de toutes les intégrations" }, { href: "/admin/marketing", label: "Marketing" }]} className="mt-6" />
    </main>
  );
}
