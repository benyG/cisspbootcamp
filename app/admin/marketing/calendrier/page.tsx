import { CalendarDays, ChevronLeft, ChevronRight, Info } from "lucide-react";
import Link from "next/link";

import { marketingCohorts } from "@/lib/marketing/data";
import {
  type CalendarEvent,
  type CalendarView,
  EVENT_KINDS,
  EVENT_LABEL,
  type EventKind,
  VIEWS,
  VIEW_LABEL,
  dayLong,
  dayMonth,
  dayName,
  gridWeeks,
  isoDay,
  parseDay,
  parseView,
  periodTitle,
  step,
} from "@/lib/marketing/calendar";
import { loadCohortCalendar } from "@/lib/marketing/calendar-server";
import { PROGRAMS } from "@/lib/programs";

export const dynamic = "force-dynamic";

const CHIP: Record<EventKind, string> = {
  post_published: "border-emerald-200 bg-emerald-50 text-emerald-900",
  post_failed: "border-red-200 bg-red-50 text-red-800",
  post_planned: "border-violet-200 bg-violet-50 text-violet-900",
  blog_published: "border-teal-300 bg-teal-50 text-teal-900",
  blog_planned: "border-dashed border-teal-300 bg-white text-teal-900",
  plan_validate: "border-amber-200 bg-amber-50 text-amber-900",
  plan_auto: "border-slate-200 bg-slate-100 text-slate-700",
  plan_measure: "border-sky-200 bg-sky-50 text-sky-900",
  milestone: "border-ink bg-ink text-white",
};
const DOT: Record<EventKind, string> = {
  post_published: "bg-emerald-500",
  post_failed: "bg-red-500",
  post_planned: "bg-violet-500",
  blog_published: "bg-teal-600",
  blog_planned: "bg-teal-300",
  plan_validate: "bg-amber-500",
  plan_auto: "bg-slate-400",
  plan_measure: "bg-sky-500",
  milestone: "bg-ink",
};

type Search = { cohorte?: string; vue?: string; date?: string };

/**
 * The communication calendar (Ben, 30/11): what the campaign plans, as in
 * Outlook, by day, week or month. Posts (programmed, published, refused) and
 * the dated steps of the campaign plan. Mobile first: the week is a list on a
 * phone, seven columns on a wide screen; the month shows dots on a phone.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const now = new Date();
  const today = isoDay(now);
  const view = parseView(sp.vue);
  const anchor = parseDay(sp.date, now);
  const cohorts = await marketingCohorts();
  const selected = cohorts.find((c) => String(c.id) === sp.cohorte) ?? cohorts.find((c) => c.status === "open") ?? cohorts[0];

  if (!selected) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
        <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><CalendarDays className="size-6 text-accent" aria-hidden />Calendrier de communication</h1>
        <p className="mt-3 text-muted">Aucune cohorte à venir. <Link href="/admin/cohortes" className="underline">Créez une cohorte</Link> pour préparer sa campagne.</p>
      </main>
    );
  }

  const cal = await loadCohortCalendar(selected.id, view, anchor);
  if (!cal) return null;
  const weeks = gridWeeks(view, anchor);
  const month = anchor.slice(0, 7);
  const href = (o: { vue?: CalendarView; date?: string }) => `/admin/marketing/calendrier?cohorte=${selected.id}&vue=${o.vue ?? view}&date=${o.date ?? anchor}`;
  const eventsOf = (day: string): CalendarEvent[] => cal.byDay.get(day) ?? [];
  const total = cal.events.length;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-5">
      <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><CalendarDays className="size-6 text-accent" aria-hidden />Calendrier de communication</h1>

      {cohorts.length > 1 && (
        <nav className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Cohorte">
          {cohorts.map((c) => (
            <Link key={c.id} href={`/admin/marketing/calendrier?cohorte=${c.id}&vue=${view}&date=${anchor}`} className={"rounded-full border px-3 py-1 font-semibold " + (c.id === selected.id ? "border-ink bg-ink text-white" : "border-line bg-white")}>
              {c.name} · {PROGRAMS[c.program].name.split(" ")[0]}
            </Link>
          ))}
        </nav>
      )}

      {/* Toolbar: previous, today, next, the period, and the view */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href({ date: step(view, anchor, -1) })} aria-label="Période précédente" className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-white"><ChevronLeft className="size-5" aria-hidden /></Link>
          <Link href={href({ date: today })} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold">Aujourd’hui</Link>
          <Link href={href({ date: step(view, anchor, 1) })} aria-label="Période suivante" className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-white"><ChevronRight className="size-5" aria-hidden /></Link>
          <h2 className="order-last basis-full text-lg font-bold sm:order-none sm:ml-1 sm:basis-auto">{ucfirst(periodTitle(view, anchor))}</h2>
        </div>
        <div role="tablist" aria-label="Affichage" className="flex overflow-hidden rounded-lg border border-line bg-white text-sm font-semibold">
          {VIEWS.map((v) => <Link key={v} role="tab" aria-selected={v === view} href={href({ vue: v })} className={"px-3.5 py-1.5 " + (v === view ? "bg-ink text-white" : "")}>{VIEW_LABEL[v]}</Link>)}
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Légende">
        {EVENT_KINDS.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${DOT[k]}`} aria-hidden />{EVENT_LABEL[k]}</li>)}
      </ul>

      {!cal.hasPlan && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"><Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden /><span>Cette cohorte n’a pas de plan de campagne : seuls ses posts apparaissent. <Link href={`/admin/cohortes/${selected.id}`} className="font-semibold underline">Lancer la campagne</Link></span></p>
      )}
      {cal.undated > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{cal.undated} brouillon{cal.undated > 1 ? "s" : ""} sans jour : <Link href="/admin/marketing" className="font-semibold underline">donnez-leur une date dans la bibliothèque</Link> pour qu’{cal.undated > 1 ? "ils apparaissent" : "il apparaisse"} ici.</span></p>
      )}

      {view === "mois" && (
        <section className="mt-4" aria-label="Mois">
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line text-center text-xs font-bold text-muted">
            {weeks[0]!.map((d) => <div key={d} className="bg-slate-50 py-1.5">{dayName(d, "short").replace(".", "")}</div>)}
          </div>
          <div className="mt-px grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {weeks.flat().map((d) => {
              const list = eventsOf(d);
              const inMonth = d.startsWith(month);
              return (
                <Link key={d} href={href({ vue: "jour", date: d })} aria-label={`${dayLong(d)} : ${list.length} élément${list.length > 1 ? "s" : ""}`} className={"flex min-h-[4.25rem] flex-col gap-1 p-1 sm:min-h-[7.5rem] sm:p-1.5 " + (inMonth ? "bg-white" : "bg-slate-50 text-muted")}>
                  <span className={"inline-flex size-6 items-center justify-center self-start rounded-full text-xs font-bold " + (d === today ? "bg-accent text-white" : "")}>{Number(d.slice(8))}</span>
                  <span className="flex flex-wrap gap-0.5 sm:hidden">{list.slice(0, 6).map((e) => <span key={e.key} className={`size-2 rounded-full ${DOT[e.kind]}`} aria-hidden />)}</span>
                  <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    {list.slice(0, 3).map((e) => <span key={e.key} className={`truncate rounded border px-1 py-0.5 text-[11px] leading-tight font-semibold ${CHIP[e.kind]}`}>{e.title}</span>)}
                    {list.length > 3 && <span className="px-1 text-[11px] font-semibold text-muted">+ {list.length - 3} autre{list.length - 3 > 1 ? "s" : ""}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {view === "semaine" && (
        <section className="mt-4 grid gap-3 md:grid-cols-7 md:gap-2" aria-label="Semaine">
          {weeks[0]!.map((d) => {
            const list = eventsOf(d);
            return (
              <div key={d} className={"rounded-xl border p-2.5 " + (d === today ? "border-accent bg-accent-soft/40" : "border-line bg-white")}>
                <Link href={href({ vue: "jour", date: d })} className="flex items-baseline justify-between gap-2 md:block">
                  <span className="text-sm font-bold">{ucfirst(dayName(d))}</span>
                  <span className="text-xs text-muted md:block">{dayMonth(d)}</span>
                </Link>
                <ul className="mt-2 grid gap-1.5">
                  {list.length === 0 && <li className="text-xs text-muted">Rien de prévu</li>}
                  {list.map((e) => <li key={e.key}><EventCard e={e} compact /></li>)}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      {view === "jour" && (
        <section className="mt-4 max-w-2xl" aria-label="Jour">
          <h3 className="text-sm font-bold text-muted">{ucfirst(dayLong(anchor))}{anchor === today ? " · aujourd’hui" : ""}</h3>
          <ul className="mt-2 grid gap-2">
            {eventsOf(anchor).length === 0 && <li className="rounded-xl border border-dashed border-line bg-white px-4 py-6 text-center text-sm text-muted">Rien de prévu ce jour-là.</li>}
            {eventsOf(anchor).map((e) => <li key={e.key}><EventCard e={e} /></li>)}
          </ul>
        </section>
      )}

      <p className="mt-4 text-xs text-muted">{total} élément{total > 1 ? "s" : ""} sur la période · {cal.cohort.name}. Les jours sont ceux du serveur (UTC) ; un post programmé part ce jour-là.</p>
    </main>
  );
}

const ucfirst = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

function EventCard({ e, compact = false }: { e: CalendarEvent; compact?: boolean }) {
  const body = (
    <>
      <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-bold tracking-[.03em] uppercase opacity-80">{EVENT_LABEL[e.kind]}{e.by ? ` · ${e.by}` : ""}{e.done === true ? " · fait ✓" : ""}</span>
      <span className={"mt-0.5 block font-semibold " + (compact ? "text-[13px] leading-snug" : "text-sm")}>{e.title}</span>
      {!compact && e.detail && <span className="mt-1 block text-sm opacity-90">{e.detail}</span>}
    </>
  );
  const cls = `block rounded-lg border px-2.5 py-1.5 ${CHIP[e.kind]}`;
  return e.href ? <Link href={e.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
