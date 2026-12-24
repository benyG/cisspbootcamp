import { Bot, Gauge } from "lucide-react";

export type PilotageTab = "today" | "cohorts" | "week" | "team" | "rules";

/**
 * The title of the Pilotage and Équipe IA pages. Their tabs are drawn by the
 * admin shell from lib/admin-nav.ts (Ben, 23/12), like every other entry's.
 */
export function PilotageHeader({ current }: { current: PilotageTab }) {
  const team = current === "team" || current === "rules";
  const Icon = team ? Bot : Gauge;
  return (
    <header>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Icon className="size-6 shrink-0 text-accent" aria-hidden />{team ? "Équipe IA" : "Pilotage"}</h1>
    </header>
  );
}
