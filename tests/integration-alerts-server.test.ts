import { beforeEach, describe, expect, it, vi } from "vitest";

/** A small in-memory integration_incidents table: enough for the anti-spam and recovery flows. */
type Row = Record<string, unknown> & { id: number };
const store = vi.hoisted(() => ({ rows: [] as Row[], next: 1, journal: [] as Array<{ type: string; payload: Record<string, unknown> }> }));

const matches = (row: Row, where: Record<string, unknown> = {}): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (v && typeof v === "object" && !(v instanceof Date)) {
      const op = v as { in?: unknown[]; not?: unknown };
      if (op.in) return op.in.includes(row[k]);
      if ("not" in op) return row[k] !== op.not;
    }
    if (v instanceof Date) return row[k] instanceof Date && (row[k] as Date).getTime() === v.getTime();
    return (row[k] ?? null) === v;
  });
const apply = (row: Row, data: Record<string, unknown>) => {
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && "increment" in (v as object)) row[k] = (row[k] as number) + (v as { increment: number }).increment;
    else row[k] = v;
  }
};

const db = vi.hoisted(() => ({
  integrationIncident: {
    upsert: vi.fn(async ({ where, create, update }: { where: { openKey: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
      const found = store.rows.find((r) => r.openKey === where.openKey);
      if (found) { apply(found, update); return found; }
      const row: Row = { id: store.next++, occurrences: 1, emailCount: 0, lastEmailAt: null, missedEmail: false, resolvedAt: null, resolvedBy: null, fix: null, detail: null, ...create };
      store.rows.push(row);
      return row;
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: number } }) => store.rows.find((r) => r.id === where.id) ?? null),
    findMany: vi.fn(async ({ where }: { where?: Record<string, unknown> } = {}) => store.rows.filter((r) => matches(r, where))),
    update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => { const r = store.rows.find((x) => x.id === where.id)!; apply(r, data); return r; }),
    updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => { const hit = store.rows.filter((r) => matches(r, where)); hit.forEach((r) => apply(r, data)); return { count: hit.length }; }),
  },
  actionLog: { create: vi.fn(async ({ data }: { data: { type: string; payload: Record<string, unknown> } }) => { store.journal.push(data); return data; }) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://x.test/", ADMIN_EMAIL: "ben@x.test" } }));
vi.mock("next/server", () => ({ after: () => { throw new Error("outside a request"); } }));
const mail = vi.hoisted(() => ({ sendEmail: vi.fn(async (input: { subject: string; text: string; report?: boolean }) => ({ sent: Boolean(input), id: null as string | null, reason: "" })) }));
vi.mock("@/lib/messaging/email", () => mail);
const checks = vi.hoisted(() => ({ results: {} as Record<string, { status: string; detail: string; fix?: string[]; alert?: boolean; cause?: string }> }));
vi.mock("@/lib/health/checks", () => {
  const CHECKS = [
    { id: "stripe", name: "Paiement par carte (Stripe)", role: "Inscriptions" },
    { id: "email", name: "E-mails (Resend)", role: "Tous les e-mails" },
    { id: "openai", name: "IA de rédaction ChatGPT (OpenAI)", role: "Rédaction" },
    { id: "calendar", name: "Agenda Google", role: "Rendez-vous", href: "/admin/parametres/google" },
    { id: "db", name: "Base", role: "Tout" },
    { id: "wake", name: "Réveil automatique", role: "La boucle" },
  ];
  return {
    CHECKS,
    runCheck: vi.fn(async (c: { id: string; name: string; role: string; href?: string }) => ({ ...c, ...(checks.results[c.id] ?? { status: "ok", detail: "ok" }) })),
  };
});

import { loadOpenIncidents, reportIntegrationError, reportIntegrationSuccess, resolveIncidents, runIntegrationMonitor } from "@/lib/integration-alerts-server";

const t0 = new Date("2026-12-08T10:00:00Z");
const later = (hours: number) => new Date(t0.getTime() + hours * 3_600_000);
const subjects = () => mail.sendEmail.mock.calls.map((c) => c[0].subject);

describe("alertes d'intégration (serveur)", () => {
  beforeEach(() => {
    store.rows = []; store.next = 1; store.journal = [];
    checks.results = {};
    mail.sendEmail.mockReset();
    mail.sendEmail.mockImplementation(async () => ({ sent: true, id: null, reason: "" }));
    delete process.env.VERCEL_ENV;
  });

  it("une alerte par service et cause, rappel au plus toutes les 24 h, puis « rétabli »", async () => {
    const quota = { status: 429, code: "insufficient_quota" };
    await reportIntegrationError("openai", quota, t0);
    await reportIntegrationError("openai", quota, later(1));
    await reportIntegrationError("openai", quota, later(23));
    expect(subjects()).toEqual(["Alerte · IA de rédaction ChatGPT (OpenAI) : crédit épuisé"]);
    expect(mail.sendEmail.mock.calls[0][0].report).toBe(false);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0].occurrences).toBe(3);

    await reportIntegrationError("openai", quota, later(25));
    expect(subjects()[1]).toMatch(/^Rappel : toujours en panne/);

    // Another cause of the same service is its own alert.
    await reportIntegrationError("openai", { status: 401, code: "invalid_api_key" }, later(25));
    expect(subjects()[2]).toBe("Alerte · IA de rédaction ChatGPT (OpenAI) : clé API refusée");

    await reportIntegrationSuccess("openai", undefined, later(26));
    expect(subjects().slice(3)).toEqual(["Rétabli · IA de rédaction ChatGPT (OpenAI) fonctionne de nouveau", "Rétabli · IA de rédaction ChatGPT (OpenAI) fonctionne de nouveau"]);
    expect(await loadOpenIncidents()).toEqual([]);
    expect(store.journal.map((j) => j.type)).toEqual(["integration_alert", "integration_alert", "integration_alert", "integration_recovered", "integration_recovered"]);
  });

  it("n'écrit jamais la clé dans l'e-mail ni dans le journal", async () => {
    // Built at run time: a literal key-shaped string would trip secret scanning.
    const fakeKey = ["sk", "live", "FAKE0FAKE0FAKE0FAKE0"].join("_");
    await reportIntegrationError("stripe", { type: "StripeAuthenticationError", statusCode: 401, message: `Invalid API Key provided: ${fakeKey}` }, t0);
    const sent = mail.sendEmail.mock.calls[0][0];
    expect(sent.text).not.toContain("FAKE0FAKE0");
    expect(JSON.stringify(store.rows)).not.toContain("FAKE0FAKE0");
    expect(JSON.stringify(store.journal)).not.toContain("FAKE0FAKE0");
  });

  it("ignore les erreurs qui ne viennent pas de l'intégration, et les déploiements de prévisualisation", async () => {
    await reportIntegrationError("email", { name: "validation_error", statusCode: 422, message: "Invalid `to` field." }, t0);
    process.env.VERCEL_ENV = "preview";
    await reportIntegrationError("stripe", { statusCode: 401 }, t0);
    expect(store.rows).toHaveLength(0);
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });

  it("une panne passagère qui cesse seule ne donne ni alerte ni « rétabli »", async () => {
    await reportIntegrationError("openai", { status: 503 }, t0);
    expect(mail.sendEmail).not.toHaveBeenCalled();
    await runIntegrationMonitor(later(1));
    expect(mail.sendEmail).not.toHaveBeenCalled();
    expect(store.rows[0].resolvedAt).toEqual(later(1));
  });

  it("Resend en panne : pas d'e-mail tenté, bandeau dans l'admin, signalé dans le prochain e-mail qui passe", async () => {
    await reportIntegrationError("email", { name: "invalid_api_key", statusCode: 403, message: "API key is invalid" }, t0);
    expect(mail.sendEmail).not.toHaveBeenCalled();
    const open = await loadOpenIncidents();
    expect(open).toMatchObject([{ service: "email", name: "E-mails (Resend)", cause: "invalid_key", missedEmail: true, emailed: false }]);
    expect(store.journal).toMatchObject([{ type: "integration_alert", payload: { service: "email", emailed: false } }]);

    // Resend works again: the « rétabli » e-mail tells what could not leave.
    await reportIntegrationSuccess("email", undefined, later(2));
    expect(subjects()).toEqual(["Rétabli · E-mails (Resend) fonctionne de nouveau"]);
    expect(store.rows[0].missedEmail).toBe(false);
  });

  it("une alerte qui n'a pas pu partir est signalée dans l'e-mail suivant", async () => {
    mail.sendEmail.mockImplementationOnce(async () => ({ sent: false, id: null, reason: "API key is invalid" }));
    await reportIntegrationError("stripe", { statusCode: 401 }, t0);
    expect(store.rows.find((r) => r.service === "stripe")?.missedEmail).toBe(true);
    // The Resend failure is recorded too, without trying to e-mail about it.
    expect(store.rows.find((r) => r.service === "email")).toMatchObject({ cause: "invalid_key" });

    await reportIntegrationError("openai", { status: 401 }, later(1));
    const next = mail.sendEmail.mock.calls[1][0];
    expect(next.text).toContain("Alertes qui n’ont pas pu partir");
    expect(next.text).toContain("Paiement par carte (Stripe)");
    expect(store.rows.find((r) => r.service === "stripe")?.missedEmail).toBe(false);
  });

  it("le contrôle horaire alerte sur un échec, puis annonce le retour au vert", async () => {
    checks.results.calendar = { status: "fail", detail: "Aucun agenda connecté : la prise de rendez-vous est fermée.", fix: ["Admin › Paramètres › Google › Connecter, avec le compte de votre agenda."] };
    const first = await runIntegrationMonitor(t0);
    expect(first).toMatchObject({ failing: ["calendar"], alerts: 1 });
    const alert = mail.sendEmail.mock.calls[0][0];
    expect(alert.subject).toBe("Alerte · Agenda Google : reconnexion requise");
    expect(alert.text).toContain("https://x.test/admin/parametres/google");
    expect(alert.text).toContain("1. Admin › Paramètres › Google › Connecter");

    expect(await runIntegrationMonitor(later(1))).toMatchObject({ alerts: 0 });
    checks.results.calendar = { status: "ok", detail: "ok" };
    expect(await runIntegrationMonitor(later(2))).toMatchObject({ failing: [], resolved: 1 });
    expect(subjects()).toEqual(["Alerte · Agenda Google : reconnexion requise", "Rétabli · Agenda Google fonctionne de nouveau"]);
  });

  it("un contrôle vert ne referme pas un crédit épuisé : seul un appel réussi ou Ben le fait", async () => {
    await reportIntegrationError("openai", { status: 429, code: "insufficient_quota" }, t0);
    await runIntegrationMonitor(later(1));
    expect(await loadOpenIncidents()).toHaveLength(1);
    const [incident] = await loadOpenIncidents();
    expect(await resolveIncidents({ id: incident.id, manual: true }, later(2))).toBe(1);
    expect(mail.sendEmail.mock.calls.at(-1)![0].text).toContain("marqué réglé depuis l’admin");
  });

  it("un avertissement qui le demande alerte (boucle sur le seul passage quotidien), un simple avertissement non", async () => {
    checks.results.stripe = { status: "warn", detail: "Clé de TEST : aucun vrai paiement n’est encaissé." };
    checks.results.wake = { status: "warn", alert: true, cause: "stalled", detail: "Seul le passage quotidien de Vercel arrive.", fix: ["github.com › dépôt cisspbootcamp › Settings › Secrets and variables › Actions : APP_URL et CRON_SECRET"] };
    expect(await runIntegrationMonitor(t0)).toMatchObject({ failing: ["wake"], alerts: 1 });
    const alert = mail.sendEmail.mock.calls[0][0];
    expect(alert.subject).toBe("Alerte · Réveil automatique : boucle à l’arrêt");
    expect(alert.text).toContain("Secrets and variables › Actions");
    // The GitHub tick is back: « rétabli ».
    checks.results.wake = { status: "ok", detail: "ok" };
    expect(await runIntegrationMonitor(later(1))).toMatchObject({ resolved: 1 });
    expect(subjects()).toEqual(["Alerte · Réveil automatique : boucle à l’arrêt", "Rétabli · Réveil automatique fonctionne de nouveau"]);
    delete checks.results.stripe;
  });
});
