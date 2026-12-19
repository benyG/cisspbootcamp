import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { contactProblem, ctaUrl, dedupeKey, emailFingerprint, offerAllowed, readiness, scoreOf, suppressionHashes, withOptOut } from "@/lib/prospects/rules";
import { verifySvix } from "@/lib/prospects/webhook";

const NOW = new Date("2026-12-19T12:00:00Z");
const ready = {
  brand: "cissp" as const,
  country: "FR",
  domain: "exemple-banque.fr",
  contactEmail: "rssi@exemple-banque.fr",
  contactSourceUrl: "https://www.exemple-banque.fr/equipe",
  contactVerifiedAt: NOW,
  legalBasis: "b2b_legitimate_interest",
  offerCode: "cissp_team",
  emailSubject: "Formation CISSP pour votre équipe",
  emailBody: "x".repeat(100),
  score: 70,
  suppressed: false,
  existingLead: false,
  attachmentsOk: true,
};

describe("prospection B2B : règles", () => {
  it("jamais d'adresse devinée, personnelle ou hors du domaine", () => {
    expect(contactProblem(null, "exemple.fr")).toMatch(/jamais deviner/);
    expect(contactProblem("jean.dupont@gmail.com", "exemple.fr")).toMatch(/personnelle/);
    expect(contactProblem("contact@autre.fr", "exemple.fr")).toMatch(/domaine/);
    expect(contactProblem("dsi@paris.exemple.fr", "https://www.exemple.fr/")).toBeNull();
  });

  it("un dossier prêt n'a aucun blocage ; chaque manque bloque avec son motif", () => {
    expect(readiness(ready)).toEqual([]);
    expect(readiness({ ...ready, contactVerifiedAt: null })).toEqual([expect.stringMatching(/non vérifiée/)]);
    expect(readiness({ ...ready, country: "SN" })).toEqual([expect.stringMatching(/Base légale non établie pour SN/)]);
    expect(readiness({ ...ready, suppressed: true })).toEqual([expect.stringMatching(/opposition/)]);
    expect(readiness({ ...ready, existingLead: true })).toEqual([expect.stringMatching(/Déjà en relation/)]);
    expect(readiness({ ...ready, offerCode: "pilot" })).toEqual([expect.stringMatching(/catalogue/)]);
    expect(readiness({ ...ready, brand: "ia", offerCode: "pilot" })).toEqual([]);
    expect(readiness({ ...ready, attachmentsOk: false })).toEqual([expect.stringMatching(/approuvé/)]);
    expect(readiness({ ...ready, score: 40 })).toEqual([expect.stringMatching(/Score 40/)]);
  });

  it("le score dit ses raisons ; une hypothèse ne vaut pas un besoin confirmé", () => {
    const h = scoreOf({ needStatus: "hypothesis", decisionMaker: true, contactVerified: true, sectorMatch: false, orgSourceDate: "2026-12-01" }, NOW);
    const c = scoreOf({ needStatus: "confirmed", decisionMaker: true, contactVerified: true, sectorMatch: true, orgSourceDate: "2025-01-01" }, NOW);
    expect(h.score).toBe(65);
    expect(c.score).toBe(90);
    expect(h.reasons[0]).toMatch(/hypothèse/);
  });

  it("offres du catalogue seulement, par marque ; lien de rendez-vous de la marque", () => {
    expect(offerAllowed("cissp", "cc_team")).toBe(true);
    expect(offerAllowed("cissp", "deploy")).toBe(false);
    expect(offerAllowed("ia", "deploy")).toBe(true);
    expect(offerAllowed("ia", "cissp_team")).toBe(false);
    expect(ctaUrl("ia", "https://www.cisspbootcamp.online", "https://batisseur-ia.com")).toBe("https://batisseur-ia.com/ia/entreprises?utm_source=prospection&utm_medium=email&utm_campaign=b2b-ia");
  });

  it("dédoublonnage par marque, domaine et contact ; opposition par adresse et domaine", () => {
    expect(dedupeKey("cissp", "https://www.Exemple.fr/", "RSSI@exemple.fr", null)).toBe("cissp:exemple.fr:rssi@exemple.fr");
    expect(dedupeKey("ia", "exemple.fr", "rssi@exemple.fr", null)).not.toBe(dedupeKey("cissp", "exemple.fr", "rssi@exemple.fr", null));
    expect(suppressionHashes("A@Exemple.fr", "www.exemple.fr")).toHaveLength(2);
  });

  it("l'empreinte change dès que l'objet, le texte, le destinataire ou une pièce change", () => {
    const base = { to: "a@x.fr", subject: "S", body: "B", attachments: [{ documentId: 1, name: "P", filename: "p.pdf", sha256: "a".repeat(64), size: 1, mimeType: "application/pdf", version: 1 }] };
    const h = emailFingerprint(base);
    expect(emailFingerprint({ ...base, to: "A@X.FR" })).toBe(h);
    for (const changed of [{ ...base, subject: "S2" }, { ...base, body: "B2" }, { ...base, to: "b@x.fr" }, { ...base, attachments: [{ ...base.attachments[0]!, version: 2 }] }]) expect(emailFingerprint(changed)).not.toBe(h);
  });

  it("chaque courriel finit par la désinscription", () => {
    expect(withOptOut("Bonjour", "https://x/desinscription/prospect?t=abc", "CISSP Bootcamp")).toMatch(/Pour ne plus jamais être contacté : https:\/\/x\/desinscription\/prospect\?t=abc$/);
  });
});

describe("webhook Resend (Svix)", () => {
  const secret = `whsec_${Buffer.from("secret-de-test").toString("base64")}`;
  const sign = (id: string, ts: string, body: string) => `v1,${createHmac("sha256", Buffer.from("secret-de-test")).update(`${id}.${ts}.${body}`).digest("base64")}`;
  const ts = String(Math.floor(NOW.getTime() / 1000));
  it("accepte une signature valide, refuse le reste", () => {
    const body = '{"type":"email.bounced"}';
    expect(verifySvix({ secret, id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body), body, now: NOW })).toBe(true);
    expect(verifySvix({ secret, id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body), body: `${body} `, now: NOW })).toBe(false);
    expect(verifySvix({ secret, id: "msg_1", timestamp: String(Number(ts) - 600), signature: sign("msg_1", String(Number(ts) - 600), body), body, now: NOW })).toBe(false);
    expect(verifySvix({ secret: "", id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body), body, now: NOW })).toBe(false);
  });
});
