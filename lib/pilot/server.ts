import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { automationRuns } from "@/lib/guardrails";
import { loadGuardrails } from "@/lib/guardrails-server";

import { type PilotAction, runPilotAgent } from "./agent";
import { PILOT_KEY, PILOT_MODE_LABEL, PILOT_STALE_MINUTES, type PilotSettings, pilotDue, resolvePilot } from "./rules";

/** Ben's pilot settings; « Arrêté » when nothing is stored or the database is unreachable. */
export async function loadPilot(): Promise<PilotSettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: PILOT_KEY } });
    return resolvePilot(row?.value);
  } catch {
    return resolvePilot(null);
  }
}

export async function savePilot(next: PilotSettings): Promise<PilotSettings> {
  const value = resolvePilot(next);
  await prisma.siteSetting.upsert({ where: { key: PILOT_KEY }, create: { key: PILOT_KEY, value }, update: { value } });
  return value;
}

export type RunOutcome = "off" | "stopped" | "not_due" | "running" | "done" | "failed";

/**
 * One run of the pilot: the cron calls it every tick and it runs once a
 * day (`force` for Ben's « Lancer maintenant »). Skipped when the pilot is
 * off, its automation is switched off, or the general stop is on. The
 * report goes to Ben by e-mail and stays on the Pilote page.
 */
export async function runPilot(opts: { now?: Date; trigger?: "cron" | "admin"; force?: boolean } = {}): Promise<{ outcome: RunOutcome; runId?: number }> {
  const now = opts.now ?? new Date();
  const [settings, guardrails] = await Promise.all([loadPilot(), loadGuardrails()]);
  if (settings.mode === "off") return { outcome: "off" };
  if (!automationRuns(guardrails, "pilot")) return { outcome: "stopped" };

  // A run that died with its function stops blocking the next one.
  await prisma.pilotRun.updateMany({ where: { status: "running", startedAt: { lt: new Date(now.getTime() - PILOT_STALE_MINUTES * 60_000) } }, data: { status: "failed", error: "Interrompu (délai dépassé).", finishedAt: now } });
  if (await prisma.pilotRun.count({ where: { status: "running" } })) return { outcome: "running" };
  if (!opts.force) {
    const last = await prisma.pilotRun.findFirst({ orderBy: { startedAt: "desc" }, select: { startedAt: true } });
    if (!pilotDue(now, last?.startedAt ?? null)) return { outcome: "not_due" };
  }

  const run = await prisma.pilotRun.create({ data: { mode: settings.mode, trigger: opts.trigger ?? "cron", startedAt: now } });
  const actions: PilotAction[] = [];
  const result = await runPilotAgent({
    mode: settings.mode,
    brief: settings.brief,
    now,
    onAction: async (a) => {
      actions.push(a);
      await prisma.pilotRun.update({ where: { id: run.id }, data: { actions: actions as unknown as Prisma.InputJsonValue } }).catch(() => undefined);
    },
  }).catch((error: unknown) => {
    console.error("[pilot] run", error);
    return { status: "failed" as const, report: "", actions, error: "Le passage a échoué côté serveur." };
  });

  await prisma.pilotRun.update({
    where: { id: run.id },
    data: { status: result.status, report: result.report || null, actions: result.actions as unknown as Prisma.InputJsonValue, error: result.error?.slice(0, 500) ?? null, finishedAt: new Date() },
  });
  await prisma.actionLog.create({ data: { type: "pilot_run", payload: { runId: run.id, mode: settings.mode, status: result.status, actions: result.actions.length } } }).catch(() => undefined);

  const link = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/pilote`;
  const { sendEmail } = await import("@/lib/messaging/email");
  await sendEmail({
    to: env.ADMIN_EMAIL,
    subject: `Pilote automatique (${PILOT_MODE_LABEL[settings.mode].toLowerCase()}) · ${result.status === "done" ? "rapport du jour" : "passage incomplet"}`,
    text: [
      "Bonjour Ben,",
      "",
      result.report || `Le passage n'a pas pu se terminer : ${result.error ?? "raison inconnue"}.`,
      "",
      `${result.actions.length} action(s) d'outil. Le détail et les réglages : ${link}`,
      "Les demandes en attente : " + `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/mcp/demandes`,
    ].join("\n"),
  }).catch(() => undefined);

  return { outcome: result.status === "failed" ? "failed" : "done", runId: run.id };
}
