"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * Choosing a cohort (Ben, 11/12/2026: « imagine 60 cohortes »): a few
 * cohorts stay one tap away as chips; beyond that, one list grouped by
 * programme, in date order, that opens the chosen cohort at once.
 */

export type PickerCohort = { id: number; name: string; group: string };

const CHIPS_MAX = 4;

export function CohortPicker({ cohorts, selected, href }: { cohorts: PickerCohort[]; selected: number; href: string }) {
  const router = useRouter();
  const to = (id: number) => href.replace("__ID__", String(id));
  if (cohorts.length <= 1) return null;
  if (cohorts.length <= CHIPS_MAX) {
    return (
      <nav className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Cohorte">
        {cohorts.map((c) => (
          <Link key={c.id} href={to(c.id)} className={"rounded-full border px-3 py-1 font-semibold " + (c.id === selected ? "border-ink bg-ink text-white" : "border-line bg-white")}>
            {c.name} · {c.group}
          </Link>
        ))}
      </nav>
    );
  }
  const groups = [...new Set(cohorts.map((c) => c.group))];
  return (
    <label className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
      Cohorte
      <select value={selected} onChange={(e) => router.push(to(Number(e.target.value)))} className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 font-semibold sm:max-w-md">
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {cohorts.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
      <span className="text-xs font-normal text-muted">{cohorts.length} cohortes à venir</span>
    </label>
  );
}
