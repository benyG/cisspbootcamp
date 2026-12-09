import { after } from "next/server";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  ALERT_SERVICES,
  type AlertCause,
  type AlertService,
  alertDecision,
  alertEmail,
  causeFromCheck,
  checkResolves,
  classifyIntegrationError,
  recoveryEmail,
  sanitizeDetail,
} from "@/lib/integration-alerts";
import { sendEmail } from "@/lib/messaging/email";

/**
 * Integration error alerts, server side (Ben, 08/12). One entry point for
 * the code that calls an outside service: reportIntegrationError(service,
 * error) in its catch, reportIntegrationSuccess(service) when a call works.
 * The hourly runIntegrationMonitor() runs the Santé checks from the cron.
 * Nothing here ever throws to the caller, and no key or token is stored or
 * e-mailed (sanitizeDetail).
 */

/** Preview deployments use test keys: their errors are not production problems. */
const active = () => process.env.VERCEL_ENV !== "preview";
const base = () => env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
const isService = (s: string): s is AlertService => (ALERT_SERVICES as readonly string[]).includes(s);

/** Runs after the response when inside a request (the visitor does not wait), else now. */
async function defer(task: () => Promise<void>): Promise<void> {
  try {
    after(task);
  } catch {
    await task();
  }
}

/** Services with an open incident, cached 60 s so a successful call costs no query. */
let openCache: { at: number; services: Set<string> } | null = null;
async function openServices(): Promise<Set<string>> {
  if (openCache && Date.now() - openCache.at < 60_000) return openCache.services;
  const rows = await prisma.integrationIncident.findMany({ where: { resolvedAt: null }, select: { service: true } });
  openCache = { at: Date.now(), services: new Set(rows.map((r) => r.service)) };
  return openCache.services;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/**
 * A call to an outside service failed. Classifies the error; when it is the
 * integration's fault (key, credit, connection, provider), records it and
 * e-mails Ben under the anti-spam rules. Never throws.
 */
export async function reportIntegrationError(service: AlertService, error: unknown, now = new Date()): Promise<void> {
  if (!active()) return;
  try {
    const cause = classifyIntegrationError(service, error);
    if (!cause) return;
    const id = await recordIncident({ service, cause, source: "call", detail: sanitizeDetail(errorText(error)), fix: null }, now);
    await defer(async () => { await notify(id, now).catch((e: unknown) => console.error("[integration-alerts] notify", e instanceof Error ? e.message : e)); });
  } catch (failure) {
    console.error("[integration-alerts] report", failure instanceof Error ? failure.message : failure);
  }
}

/** A call to this service worked: closes its open incidents (all causes, or the ones given). Never throws. */
export async function reportIntegrationSuccess(service: AlertService, causes?: AlertCause[], now = new Date()): Promise<void> {
  if (!active()) return;
  try {
    if (!(await openServices()).has(service)) return;
    await resolveIncidents({ service, causes, manual: false }, now);
  } catch (failure) {
    console.error("[integration-alerts] success", failure instanceof Error ? failure.message : failure);
  }
}

/** One open row per service and cause: a new error only bumps its counters. Returns the row id. */
export async function recordIncident(input: { service: AlertService; cause: AlertCause; source: "call" | "check"; detail: string | null; fix: string[] | null }, now: Date): Promise<number> {
  const openKey = `${input.service}:${input.cause}`;
  const row = await prisma.integrationIncident.upsert({
    where: { openKey },
    create: { openKey, service: input.service, cause: input.cause, source: input.source, firstSeenAt: now, lastSeenAt: now, detail: input.detail, ...(input.fix ? { fix: input.fix } : {}) },
    update: { lastSeenAt: now, occurrences: { increment: 1 }, ...(input.detail ? { detail: input.detail } : {}), ...(input.fix ? { fix: input.fix } : {}) },
    select: { id: true },
  });
  openCache?.services.add(input.service);
  return row.id;
}

/** The incidents whose alert could not leave, to tell in the next e-mail that does. */
async function missedIncidents(exceptId: number) {
  const rows = await prisma.integrationIncident.findMany({ where: { missedEmail: true, id: { not: exceptId } }, orderBy: { firstSeenAt: "asc" }, take: 10 });
  return { ids: rows.map((r) => r.id), list: await Promise.all(rows.map(async (r) => ({ name: (await describe(r.service)).name, cause: r.cause as AlertCause, firstSeenAt: r.firstSeenAt, resolvedAt: r.resolvedAt }))) };
}

/** Name, role and admin page of a service, from the Santé checks (loaded lazily: they import many clients). */
async function describe(service: string): Promise<{ name: string; role: string; href?: string }> {
  const { CHECKS } = await import("@/lib/health/checks");
  const check = CHECKS.find((c) => c.id === service);
  return check ? { name: check.name, role: check.role, href: check.href } : { name: service, role: "—" };
}

/** Sends the alert or the reminder this incident is due, if any. Resend down: journal and banner only. */
export async function notify(id: number, now = new Date()): Promise<"sent" | "missed" | "skipped"> {
  const incident = await prisma.integrationIncident.findUnique({ where: { id } });
  if (!incident || incident.resolvedAt || !isService(incident.service)) return "skipped";
  const service = incident.service;
  const cause = incident.cause as AlertCause;
  const kind = alertDecision({ service, cause, firstSeenAt: incident.firstSeenAt, lastSeenAt: incident.lastSeenAt, occurrences: incident.occurrences, lastEmailAt: incident.lastEmailAt, emailCount: incident.emailCount }, now);
  if (!kind) return "skipped";
  // Claims the e-mail: two errors at the same instant send one alert, not two.
  const claimed = await prisma.integrationIncident.updateMany({ where: { id, emailCount: incident.emailCount, lastEmailAt: incident.lastEmailAt }, data: { emailCount: { increment: 1 }, lastEmailAt: now } });
  if (!claimed.count) return "skipped";

  const info = await describe(service);
  let fix = Array.isArray(incident.fix) ? (incident.fix as string[]) : null;
  if (!fix && kind === "first") {
    // The Santé check's own steps, when it sees the problem too (read-only, a few seconds).
    const { CHECKS, runCheck } = await import("@/lib/health/checks");
    const check = CHECKS.find((c) => c.id === service);
    const result = check ? await runCheck(check).catch(() => null) : null;
    if ((result?.status === "fail" || result?.alert) && result.fix?.length) {
      fix = result.fix;
      await prisma.integrationIncident.update({ where: { id }, data: { fix } });
    }
  }

  // Resend itself is down: the e-mail would not leave. Logged, shown at the top of the admin, told later.
  if (service === "email") {
    await prisma.integrationIncident.update({ where: { id }, data: { missedEmail: true } });
    await journal("integration_alert", { service, cause, kind, emailed: false });
    return "missed";
  }

  const missed = await missedIncidents(id);
  const mail = alertEmail({ kind, service, name: info.name, role: info.role, cause, firstSeenAt: incident.firstSeenAt, occurrences: incident.occurrences, detail: incident.detail, fix, checkHref: info.href, missed: missed.list }, base(), now);
  const result = await sendEmail({ to: env.ADMIN_EMAIL, subject: mail.subject, text: mail.text, report: false });
  if (result.sent) {
    if (missed.ids.length) await prisma.integrationIncident.updateMany({ where: { id: { in: missed.ids } }, data: { missedEmail: false } });
  } else {
    await prisma.integrationIncident.update({ where: { id }, data: { missedEmail: true } });
    const resendCause = classifyIntegrationError("email", result.reason);
    if (resendCause && result.reason !== "RESEND_API_KEY manquante") await recordIncident({ service: "email", cause: resendCause, source: "call", detail: sanitizeDetail(result.reason), fix: null }, now);
  }
  await journal("integration_alert", { service, cause, kind, emailed: result.sent });
  return result.sent ? "sent" : "missed";
}

/** Closes open incidents of a service (or one by id) and sends « rétabli » for those Ben was told about. */
export async function resolveIncidents(where: { service?: AlertService; id?: number; causes?: AlertCause[]; manual: boolean }, now = new Date()): Promise<number> {
  const open = await prisma.integrationIncident.findMany({
    where: { resolvedAt: null, ...(where.id ? { id: where.id } : {}), ...(where.service ? { service: where.service } : {}), ...(where.causes ? { cause: { in: where.causes } } : {}) },
  });
  let closed = 0;
  for (const incident of open) {
    const done = await prisma.integrationIncident.updateMany({ where: { id: incident.id, resolvedAt: null }, data: { openKey: null, resolvedAt: now, resolvedBy: where.manual ? "manual" : "auto" } });
    if (!done.count) continue;
    closed += 1;
    // Never told (a passing blip): nothing to say. Resend recovered: its own missed alert is told now.
    if (incident.emailCount === 0) continue;
    const info = await describe(incident.service);
    const missed = await missedIncidents(incident.id);
    const mail = recoveryEmail({ name: info.name, cause: incident.cause as AlertCause, firstSeenAt: incident.firstSeenAt, resolvedAt: now, manual: where.manual, missed: missed.list }, base());
    const result = await sendEmail({ to: env.ADMIN_EMAIL, subject: mail.subject, text: mail.text, report: false });
    if (result.sent) await prisma.integrationIncident.updateMany({ where: { id: { in: [...missed.ids, incident.id] } }, data: { missedEmail: false } });
    await journal("integration_recovered", { service: incident.service, cause: incident.cause, manual: where.manual, emailed: result.sent });
  }
  openCache = null;
  return closed;
}

/**
 * The hourly watch (cron): runs the Santé checks, records every failure,
 * closes what is green again, and sends the reminders that are due.
 */
export async function runIntegrationMonitor(now = new Date()): Promise<{ failing: string[]; alerts: number; resolved: number }> {
  if (!active()) return { failing: [], alerts: 0, resolved: 0 };
  const { CHECKS, runCheck } = await import("@/lib/health/checks");
  const results = await Promise.all(CHECKS.filter((c) => isService(c.id)).map(runCheck));
  const failing: string[] = [];
  let resolved = 0;
  for (const r of results) {
    if (!isService(r.id)) continue;
    // A warning raises an alert only when its check asks for it (LinkedIn about to expire, the loop on its daily pass only).
    if (r.status === "fail" || (r.status === "warn" && r.alert)) {
      failing.push(r.id);
      await recordIncident({ service: r.id, cause: r.cause ?? causeFromCheck(r), source: "check", detail: sanitizeDetail(r.detail), fix: r.fix?.length ? r.fix : null }, now);
    } else {
      const open = await prisma.integrationIncident.findMany({ where: { service: r.id, resolvedAt: null }, select: { cause: true } });
      const causes = open.map((o) => o.cause as AlertCause).filter(checkResolves);
      if (causes.length) resolved += await resolveIncidents({ service: r.id, causes, manual: false }, now);
    }
  }
  let alerts = 0;
  const open = await prisma.integrationIncident.findMany({ where: { resolvedAt: null }, select: { id: true } });
  for (const { id } of open) if ((await notify(id, now)) !== "skipped") alerts += 1;
  return { failing, alerts, resolved };
}

export type OpenIncident = { id: number; service: string; name: string; cause: AlertCause; firstSeenAt: Date; occurrences: number; emailed: boolean; missedEmail: boolean };

/** For the admin banners (Aujourd'hui, Santé): what is broken right now. Never throws. */
export async function loadOpenIncidents(): Promise<OpenIncident[]> {
  try {
    const rows = await prisma.integrationIncident.findMany({ where: { resolvedAt: null }, orderBy: [{ service: "asc" }, { firstSeenAt: "asc" }] });
    return Promise.all(
      rows.map(async (r) => ({ id: r.id, service: r.service, name: (await describe(r.service)).name, cause: r.cause as AlertCause, firstSeenAt: r.firstSeenAt, occurrences: r.occurrences, emailed: r.lastEmailAt !== null && !r.missedEmail, missedEmail: r.missedEmail })),
    );
  } catch {
    return [];
  }
}

async function journal(type: "integration_alert" | "integration_recovered", payload: Record<string, string | boolean | number>): Promise<void> {
  await prisma.actionLog.create({ data: { type, leadId: null, payload } }).catch(() => undefined);
}
