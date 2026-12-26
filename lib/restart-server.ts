import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { reminderDue } from "@/lib/evaluations";
import { dueResultReminders } from "@/lib/followups-auto";
import { dueIaReminders } from "@/lib/ia-plan-server";
import { balanceReminderDue } from "@/lib/installments";
import { SCHEDULABLE_CHANNELS } from "@/lib/marketing/schedule";
import { loadModes, planAll } from "@/lib/playbooks/server";
import { PLAYBOOK_IDS } from "@/lib/playbooks/rules";
import { RESCHEDULE_PREFIX } from "@/lib/publishing/spg-post-state";
import { type HeldItem, RESTART_KEY, type RestartReview, fellDuringStop, heldType, readRestart } from "@/lib/restart";

/**
 * What would leave at the first pass after the general stop, found with the
 * senders' own rules, and set aside before the stop is lifted. Only what
 * writes to someone or publishes: the e-mails for Ben, the reminder one hour
 * before a call or a session, and everything still to come go out normally.
 */

const DAY_MS = 86_400_000;
const day = (d: Date) => d.toISOString().slice(0, 10);

export async function setAsideOverdue(stoppedAt: Date | null, now: Date): Promise<HeldItem[]> {
  const items: HeldItem[] = [];

  // Posts whose day passed: they keep their text and wait for a new day.
  const posts = await prisma.marketingPost.findMany({
    where: { channel: { in: [...SCHEDULABLE_CHANNELS] }, scheduledFor: { lte: now }, publishedAt: null, linkedinUrn: null, publishError: null, spgMissionId: null },
    select: { id: true, text: true, scheduledFor: true },
  });
  for (const p of posts) {
    const r = await prisma.marketingPost.updateMany({
      where: { id: p.id, publishedAt: null, publishError: null, spgMissionId: null },
      data: { publishError: `${RESCHEDULE_PREFIX} : prévu le ${day(p.scheduledFor!)}, pendant l’arrêt général. Donnez-lui un nouveau jour.` },
    });
    if (r.count) items.push({ kind: "posts", label: `${day(p.scheduledFor!)} : ${p.text.split("\n")[0]!.slice(0, 80)}`, href: "/admin/marketing?onglet=publications" });
  }

  // The eve's reminder of a call: due 24 hours before.
  const calls = await prisma.booking.findMany({ where: { status: "scheduled", remindedAt24h: null, startsAt: { gte: now, lte: new Date(now.getTime() + DAY_MS) } }, select: { id: true, startsAt: true, leadId: true, lead: { select: { firstName: true } } } });
  for (const b of calls) {
    if (!fellDuringStop(new Date(b.startsAt.getTime() - DAY_MS), stoppedAt, now)) continue;
    await prisma.booking.update({ where: { id: b.id }, data: { remindedAt24h: now } });
    items.push({ kind: "bookings", label: `${b.lead.firstName}, appel du ${day(b.startsAt)}`, href: `/admin/leads/${b.leadId}` });
  }

  const hold = async (type: string, leadId: number, payload: Prisma.InputJsonObject = {}) => {
    await prisma.actionLog.create({ data: { type: heldType(type), leadId, payload } });
  };
  // All of them, not only the first page a pass would send.
  for (const { lead } of await dueResultReminders(now, 500)) {
    if (items.some((i) => i.kind === "results" && i.href === `/admin/leads/${lead.id}`)) continue;
    await hold("result_reminder", lead.id);
    items.push({ kind: "results", label: lead.firstName, href: `/admin/leads/${lead.id}` });
  }

  const [modes, plan] = await Promise.all([loadModes(), planAll(now)]);
  for (const id of PLAYBOOK_IDS) {
    if (modes[id] !== "on") continue;
    for (const step of plan[id]) {
      if (step.log.leadId === null) continue;
      await hold(step.log.type, step.log.leadId, (step.log.payload ?? {}) as Prisma.InputJsonObject);
      items.push({ kind: "playbooks", label: step.summary, href: `/admin/leads/${step.log.leadId}` });
    }
  }

  const balances = await prisma.registration.findMany({
    where: { status: "paid", balanceUsd: { gt: 0 }, balancePaidAt: null, lead: { unsubscribedAt: null }, cohort: { startsAt: { gt: now } } },
    include: { lead: { select: { firstName: true } }, cohort: { select: { name: true, startsAt: true } } },
  });
  for (const r of balances) {
    let count = r.balanceReminders;
    // The week's reminder and the last one may both have fallen due.
    for (let next = balanceReminderDue({ ...r, startsAt: r.cohort.startsAt }, now); next !== null; next = balanceReminderDue({ ...r, balanceReminders: count, startsAt: r.cohort.startsAt }, now)) count = next + 1;
    if (count === r.balanceReminders) continue;
    await prisma.registration.updateMany({ where: { id: r.id, balanceReminders: r.balanceReminders }, data: { balanceReminders: count } });
    items.push({ kind: "balances", label: `${r.lead.firstName}, ${r.cohort.name} (début le ${day(r.cohort.startsAt)})`, href: `/admin/leads/${r.leadId}` });
  }

  for (const e of await prisma.evaluation.findMany({ where: { dueAt: { gt: now }, remindedAt: null, recipients: { some: { status: { not: "completed" } } } } })) {
    if (!reminderDue(e, now)) continue;
    await prisma.evaluation.update({ where: { id: e.id }, data: { remindedAt: now } });
    items.push({ kind: "evaluations", label: `${e.title} (à rendre le ${day(e.dueAt)})`, href: "/admin/evaluations" });
  }

  for (const { seat, startsAt } of await dueIaReminders(now)) {
    // Its reminder opens 36 hours before: due since then.
    if (!fellDuringStop(new Date(startsAt.getTime() - 36 * 3_600_000), stoppedAt, now)) continue;
    await prisma.iaSeat.update({ where: { id: seat.id }, data: { remindedAt: now } });
    items.push({ kind: "iaDays", label: `${seat.lead.firstName}, J${seat.journee} du ${seat.day.date}`, href: `/admin/leads/${seat.leadId}` });
  }
  return items;
}

/** The list Ben still has to look at: what a previous restart left is kept in front. */
export async function saveRestart(next: RestartReview): Promise<void> {
  const before = await loadRestart();
  const value = { ...next, items: [...(before?.items ?? []), ...next.items].slice(-300) };
  await prisma.siteSetting.upsert({ where: { key: RESTART_KEY }, create: { key: RESTART_KEY, value }, update: { value } });
}

export async function loadRestart(): Promise<RestartReview | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: RESTART_KEY } }).catch(() => null);
  return readRestart(row?.value);
}

/** Ben looked at the list. */
export async function clearRestart(): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: RESTART_KEY } });
}
