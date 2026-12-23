import { createHash } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Outbound prospecting on a real MySQL database (CI, after the migrations,
 * INTEGRATION_DB=1). No network: the public page and the mail transport are
 * fakes. Synthetic organisations only (example.org domains).
 */
const enabled = process.env.INTEGRATION_DB === "1";

describe.skipIf(!enabled)("prospection B2B sur base réelle", async () => {
  const { prisma } = await import("@/lib/db");
  const s = await import("@/lib/prospects/server");
  const PDF = Buffer.from("%PDF-1.4 plaquette de test");
  const sent: Array<{ to: string; subject: string; text: string; headers?: Record<string, string>; attachments?: Array<{ filename: string; content: Buffer }>; idempotencyKey?: string; fromName?: string; html?: string }> = [];
  const fakeSend = (async (m: (typeof sent)[number]) => {
    sent.push(m);
    return { sent: true, id: `re_test_${sent.length}` };
  }) as never;
  const page = (html: string) => (async () => ({ ok: true, bytes: new TextEncoder().encode(html), type: "text/html", sha256: "0".repeat(64) })) as never;
  let docCissp = 0;
  let docIa = 0;
  const dossier = {
    brand: "cissp",
    organization: "Banque Exemple",
    domain: "banque.example.org",
    country: "FR",
    sector: "Banque",
    orgSourceUrl: "https://banque.example.org/actualites/recrutement-cyber",
    orgSourceDate: "2026-12-10",
    need: "Constitution d’une équipe sécurité : besoin de certifier ses responsables (annonce publique).",
    needStatus: "confirmed",
    contactName: "Alex Martin",
    contactRole: "RSSI",
    contactEmail: "rssi@banque.example.org",
    contactSourceUrl: "https://banque.example.org/equipe",
    decisionMaker: true,
    sectorMatch: true,
    offerCode: "cissp_team",
    emailSubject: "Certifier votre future équipe sécurité",
    emailBody: "Bonjour Alex, votre annonce de recrutement du 10 décembre montre une équipe sécurité en construction. Préparer vos futurs responsables au CISSP pendant leur prise de poste serait-il utile ? Nous formons des équipes en cohorte, en ligne. Si le sujet est d’actualité, répondez simplement à ce courriel. {{lien}}",
    recipientKind: "buyer",
    recipientInterest: "Une équipe sécurité opérationnelle et reconnue plus vite, sans recruter des profils déjà certifiés.",
    selfReview: "À sa place, je lirais : le message part de son annonce et pose une question simple, sans pression.",
  };

  beforeAll(async () => {
    await prisma.prospect.deleteMany({});
    await prisma.prospectSuppression.deleteMany({});
    const sha = createHash("sha256").update(PDF).digest("hex");
    docCissp = (await prisma.document.create({ data: { program: "cissp", name: "Plaquette CISSP entreprises", filename: "plaquette-cissp.pdf", mimeType: "application/pdf", size: PDF.length, content: PDF, audience: "commercial", approvedAt: new Date(), sha256: sha } })).id;
    docIa = (await prisma.document.create({ data: { program: "ia", name: "Plaquette IA", filename: "plaquette-ia.pdf", mimeType: "application/pdf", size: PDF.length, content: PDF, audience: "commercial", approvedAt: new Date(), sha256: sha } })).id;
  });
  afterAll(async () => {
    await prisma.prospect.deleteMany({});
    await prisma.prospectSuppression.deleteMany({});
    await prisma.document.deleteMany({ where: { id: { in: [docCissp, docIa] } } });
  });

  it("dossier CISSP complet : bloqué tant que l'adresse n'est pas vue, prêt ensuite, envoyé tel qu'approuvé, une seule fois", async () => {
    const saved = await s.saveDossier(dossier, "agent:strategist");
    expect(saved).toMatchObject({ ok: true, created: true });
    const id = (saved as { id: number }).id;
    expect((await s.saveDossier(dossier, "agent:strategist"))).toMatchObject({ ok: true, id, created: false });
    let p = await prisma.prospect.findUniqueOrThrow({ where: { id } });
    expect(p.status).toBe("blocked");
    expect(p.blockedReasons).toEqual([expect.stringMatching(/non vérifiée/), expect.stringMatching(/Base légale non notée/)]);

    expect(await s.verifyContact(id, new Date(), { fetch: page("<p>Contact : rssi&#64;banque.example.org</p>") })).toMatchObject({ ok: true, verified: true });
    expect(await s.attachDocuments(id, [docIa])).toMatchObject({ ok: false, error: expect.stringMatching(/autre marque/) });
    expect(await s.attachDocuments(id, [docCissp])).toMatchObject({ ok: true });
    p = (await s.check(id))!;
    expect(p.status).toBe("ready");
    expect(p.legalBasis).toBe("b2b_legitimate_interest");

    const hash = s.fingerprintOf(p);
    expect(await s.markPending(id, hash, 999_001)).toBe(true);
    // Changed after the approval: nothing goes.
    await prisma.prospect.update({ where: { id }, data: { emailSubject: "Autre objet" } });
    expect(await s.sendApproved({ prospectId: id, hash }, new Date(), { send: fakeSend })).toMatchObject({ ok: false, error: expect.stringMatching(/changé/) });
    await prisma.prospect.update({ where: { id }, data: { emailSubject: dossier.emailSubject } });

    const r = await s.sendApproved({ prospectId: id, hash }, new Date(), { send: fakeSend });
    expect(r).toMatchObject({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "rssi@banque.example.org", subject: dossier.emailSubject, idempotencyKey: `prospect-${id}-${hash.slice(0, 16)}` });
    expect(sent[0]!.text).toMatch(/\/entreprises\?utm_source=prospection&utm_medium=email&utm_campaign=b2b-cissp/);
    expect(sent[0]!.text).toMatch(/Bien cordialement,\nServices ExamBoot — CISSP Bootcamp\n/);
    expect(sent[0]!.text).toMatch(/ne plus recevoir de message de Services ExamBoot, ce lien suffit : .*\/desinscription\/prospect\?t=[a-f0-9]{48}$/);
    expect(sent[0]!.fromName).toBe("Services ExamBoot · CISSP Bootcamp");
    expect(sent[0]!.html).not.toMatch(/<table/);
    expect(sent[0]!.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(sent[0]!.attachments?.[0]?.filename).toBe("plaquette-cissp.pdf");
    expect(await s.sendApproved({ prospectId: id, hash }, new Date(), { send: fakeSend })).toMatchObject({ ok: true, message: expect.stringMatching(/Déjà envoyé/) });
    expect(sent).toHaveLength(1);

    // Bounce: the address goes to the opposition list.
    expect(await s.deliveryEvent({ providerId: "re_test_1", type: "email.bounced" })).toBe(true);
    expect(await prisma.prospectSuppression.count()).toBe(1);
  });

  it("IA : dossier distinct ; opposition, relation existante et désinscription", async () => {
    const ia = await s.saveDossier({ ...dossier, brand: "ia", offerCode: "diagnostic", contactEmail: "dg@pme.example.org", domain: "pme.example.org", contactSourceUrl: "https://pme.example.org/contact", organization: "PME Exemple" }, "agent:strategist");
    const id = (ia as { id: number }).id;
    await s.verifyContact(id, new Date(), { fetch: page("dg@pme.example.org") });
    expect((await s.check(id))!.status).toBe("ready");
    // The page does not show the address: never verified.
    const other = await s.saveDossier({ ...dossier, contactEmail: "devine@banque.example.org" }, "agent:strategist");
    expect(await s.verifyContact((other as { id: number }).id, new Date(), { fetch: page("rssi@banque.example.org") })).toMatchObject({ ok: true, verified: false });
    // Opposition before the send: nothing goes.
    const p = (await s.check(id))!;
    const hash = s.fingerprintOf(p);
    await s.markPending(id, hash, 999_002);
    await s.suppress("dg@pme.example.org", "ben");
    expect(await s.sendApproved({ prospectId: id, hash }, new Date(), { send: fakeSend })).toMatchObject({ ok: false, error: expect.stringMatching(/opposition/) });
    // One-click unsubscribe works on its token only.
    const token = (await prisma.prospect.findUniqueOrThrow({ where: { id: (other as { id: number }).id } })).unsubscribeToken;
    expect(await s.unsubscribeProspect("0".repeat(48))).toBe(false);
    expect(await s.unsubscribeProspect(token)).toBe(true);
    expect((await prisma.prospect.findUniqueOrThrow({ where: { unsubscribeToken: token } })).status).toBe("closed");
  });
});
