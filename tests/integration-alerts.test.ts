import { describe, expect, it } from "vitest";

import {
  type IncidentState,
  REMINDER_HOURS,
  TRANSIENT_CONFIRM_MINUTES,
  actionLink,
  alertDecision,
  alertEmail,
  causeFromCheck,
  checkResolves,
  classifyIntegrationError,
  recoveryEmail,
  sanitizeDetail,
} from "@/lib/integration-alerts";

const HOUR = 3_600_000;
const t0 = new Date("2026-12-08T10:00:00Z");
const at = (ms: number) => new Date(t0.getTime() + ms);

describe("classification des erreurs d'intégration", () => {
  it("reconnaît une clé refusée, chez chaque fournisseur", () => {
    expect(classifyIntegrationError("anthropic", { status: 401, error: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } })).toBe("invalid_key");
    expect(classifyIntegrationError("openai", { status: 401, code: "invalid_api_key" })).toBe("invalid_key");
    expect(classifyIntegrationError("email", { name: "invalid_api_key", message: "API key is invalid", statusCode: 400 })).toBe("invalid_key");
    expect(classifyIntegrationError("email", { name: "validation_error", message: "API key is invalid", statusCode: 400 })).toBe("invalid_key");
    expect(classifyIntegrationError("stripe", { type: "StripeAuthenticationError", statusCode: 401, message: "Invalid API Key provided: sk_live_****" })).toBe("invalid_key");
    expect(classifyIntegrationError("minimax", { status: 401, message: "invalid api key" })).toBe("invalid_key");
  });

  it("reconnaît un crédit épuisé (402, insufficient_quota, credit balance)", () => {
    expect(classifyIntegrationError("openai", { status: 429, code: "insufficient_quota" })).toBe("no_credit");
    expect(classifyIntegrationError("anthropic", { status: 400, error: { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } } })).toBe("no_credit");
    expect(classifyIntegrationError("minimax", { status: 402, message: "insufficient balance" })).toBe("no_credit");
    expect(classifyIntegrationError("email", { name: "daily_quota_exceeded", statusCode: 429, message: "You have reached your daily email sending quota." })).toBe("no_credit");
  });

  it("reconnaît une connexion OAuth expirée : reconnecter, pas changer de clé", () => {
    expect(classifyIntegrationError("calendar", Object.assign(new Error("Rafraîchissement du token Google refusé (400) — reconnecter l'agenda depuis l'admin."), { name: "CalendarAuthError", status: 400 }))).toBe("reconnect");
    expect(classifyIntegrationError("calendar", { message: "invalid_grant" })).toBe("reconnect");
    expect(classifyIntegrationError("linkedin", { status: 401, message: "Publication" })).toBe("reconnect");
    expect(classifyIntegrationError("linkedin", { status: 403, message: "Publication" })).toBe("reconnect");
  });

  it("sépare la limite de débit (429 simple) de la panne du fournisseur (5xx, surcharge)", () => {
    expect(classifyIntegrationError("openai", { status: 429, code: "rate_limit_exceeded" })).toBe("rate_limit");
    expect(classifyIntegrationError("anthropic", { status: 529, error: { type: "error", error: { type: "overloaded_error" } } })).toBe("provider_down");
    expect(classifyIntegrationError("calendar", { status: 503 })).toBe("provider_down");
    expect(classifyIntegrationError("stripe", new TypeError("fetch failed"))).toBe("provider_down");
  });

  it("reconnaît une signature de webhook refusée", () => {
    expect(classifyIntegrationError("stripe", { name: "StripeSignatureVerificationError", message: "webhook signature: No signatures found matching the expected signature" })).toBe("webhook_signature");
  });

  it("ignore ce qui n'est pas la faute de l'intégration (adresse d'un visiteur, bug, JSON)", () => {
    expect(classifyIntegrationError("email", { name: "validation_error", statusCode: 422, message: "Invalid `to` field." })).toBeNull();
    expect(classifyIntegrationError("anthropic", new SyntaxError("Unexpected token < in JSON"))).toBeNull();
    expect(classifyIntegrationError("openai", { status: 400, message: "bad request" })).toBeNull();
    expect(classifyIntegrationError("stripe", null)).toBeNull();
  });

  it("lit la cause d'un contrôle Santé en échec dans ses propres mots", () => {
    expect(causeFromCheck({ detail: "Anthropic refuse la clé." })).toBe("invalid_key");
    expect(causeFromCheck({ detail: "La connexion a expiré : les publications programmées échouent.", fix: ["Admin › Paramètres › LinkedIn › Reconnecter"] })).toBe("reconnect");
    expect(causeFromCheck({ detail: "Aucun agenda connecté : la prise de rendez-vous est fermée." })).toBe("reconnect");
    expect(causeFromCheck({ detail: "Pas de réponse en 8 s." })).toBe("provider_down");
    expect(causeFromCheck({ detail: "RESEND_API_KEY manquante : aucun e-mail ne part." })).toBe("config");
  });
});

describe("aucun secret dans un e-mail ou le journal", () => {
  it("masque clés, jetons et adresses", () => {
    // Fake keys built at run time: a literal key-shaped string would trip secret scanning.
    const fake = (...parts: string[]) => parts.join("_");
    const out = sanitizeDetail(`Invalid API Key provided: ${fake("sk", "live", "FAKE1FAKE1FAKE1")} for ben@example.com, Bearer FAKE2.FAKE2FAKE2 and ${fake("whsec", "FAKE3FAKE3")} and ${fake("re", "FAKE4FAKE4FAKE4")}`);
    expect(out).not.toMatch(/FAKE1|ben@example\.com|FAKE2|FAKE3|FAKE4/);
    expect(out).toContain("[masqué]");
    expect(out).toContain("[adresse]");
    expect(sanitizeDetail("x".repeat(500)).length).toBeLessThanOrEqual(200);
  });
});

describe("anti-spam : une alerte, puis un rappel toutes les 24 h", () => {
  const incident = (over: Partial<IncidentState> = {}): IncidentState => ({ service: "stripe", cause: "invalid_key", firstSeenAt: t0, lastSeenAt: t0, occurrences: 1, lastEmailAt: null, emailCount: 0, ...over });

  it("alerte tout de suite pour une clé refusée ou un crédit épuisé", () => {
    expect(alertDecision(incident(), t0)).toBe("first");
    expect(alertDecision(incident({ cause: "no_credit" }), t0)).toBe("first");
  });

  it("ne renvoie rien avant 24 h, puis un rappel", () => {
    const sent = incident({ lastEmailAt: t0, emailCount: 1, occurrences: 40 });
    expect(alertDecision(sent, at(HOUR))).toBeNull();
    expect(alertDecision(sent, at(REMINDER_HOURS * HOUR - 1))).toBeNull();
    expect(alertDecision(sent, at(REMINDER_HOURS * HOUR))).toBe("reminder");
  });

  it("attend qu'une panne passagère dure avant d'alerter", () => {
    const blip = incident({ cause: "provider_down" });
    expect(alertDecision(blip, at(60_000))).toBeNull();
    expect(alertDecision(blip, at(TRANSIENT_CONFIRM_MINUTES * 60_000))).toBe("first");
    expect(alertDecision(incident({ cause: "rate_limit" }), at(5 * 60_000))).toBeNull();
  });

  it("le contrôle Santé ne referme pas ce qu'il ne voit pas (crédit, secret du webhook)", () => {
    expect(checkResolves("invalid_key")).toBe(true);
    expect(checkResolves("reconnect")).toBe(true);
    expect(checkResolves("no_credit")).toBe(false);
    expect(checkResolves("webhook_signature")).toBe(false);
  });
});

describe("e-mails d'alerte et de rétablissement", () => {
  const base = "https://cisspbootcamp.online";
  const input = { kind: "first" as const, service: "openai" as const, name: "IA de rédaction ChatGPT (OpenAI)", role: "Rédaction du Studio", cause: "no_credit" as const, firstSeenAt: t0, occurrences: 3, detail: `429 insufficient_quota ${["sk", "proj", "FAKE5FAKE5FAKE5FAKE5FAKE5FAKE5FAKE5"].join("-")}`, fix: null, missed: [] };

  it("dit le service, depuis quand, la cause et le lien exact pour créditer", () => {
    const mail = alertEmail(input, base, t0);
    expect(mail.subject).toBe("Alerte · IA de rédaction ChatGPT (OpenAI) : crédit épuisé");
    expect(mail.text).toContain("Cause probable : crédit épuisé");
    expect(mail.text).toContain("Depuis : ");
    expect(mail.text).toContain("Créditer le compte");
    expect(mail.text).toContain("platform.openai.com/settings/organization/billing");
    expect(mail.text).not.toContain("FAKE5");
  });

  it("reprend les étapes du contrôle Santé quand elles existent, et renvoie vers la page de reconnexion", () => {
    const mail = alertEmail({ ...input, service: "calendar", name: "Agenda Google", cause: "reconnect", fix: ["Admin › Paramètres › Google › Déconnecter, puis Connecter."], checkHref: "/admin/parametres/google" }, base, t0);
    expect(mail.text).toContain(`${base}/admin/parametres/google`);
    expect(mail.text).toContain("1. Admin › Paramètres › Google › Déconnecter, puis Connecter.");
  });

  it("le rappel dit depuis combien de temps, et signale les alertes qui n'ont pas pu partir", () => {
    const mail = alertEmail({ ...input, kind: "reminder", missed: [{ name: "E-mails (Resend)", cause: "invalid_key", firstSeenAt: t0, resolvedAt: null }] }, base, at(26 * HOUR));
    expect(mail.subject).toMatch(/^Rappel : toujours en panne/);
    expect(mail.text).toContain("depuis 26 h");
    expect(mail.text).toContain("Alertes qui n’ont pas pu partir");
    expect(mail.text).toContain("E-mails (Resend)");
  });

  it("annonce le rétablissement avec la durée", () => {
    const mail = recoveryEmail({ name: "Paiement par carte (Stripe)", cause: "invalid_key", firstSeenAt: t0, resolvedAt: at(3 * HOUR), manual: false, missed: [] }, base);
    expect(mail.subject).toBe("Rétabli · Paiement par carte (Stripe) fonctionne de nouveau");
    expect(mail.text).toContain("Durée : 3 h");
  });

  it("choisit le bon lien d'action par cause", () => {
    expect(actionLink("anthropic", "no_credit", base).url).toContain("console.anthropic.com/settings/billing");
    expect(actionLink("anthropic", "invalid_key", base).url).toContain("console.anthropic.com/settings/keys");
    expect(actionLink("linkedin", "reconnect", base).url).toBe(`${base}/admin/parametres/linkedin`);
    expect(actionLink("stripe", "webhook_signature", base).url).toBe("https://dashboard.stripe.com/webhooks");
    expect(actionLink("blob", "provider_down", base).url).toBe(`${base}/admin/sante`);
  });
});
