import { describe, expect, it } from "vitest";

import { resolveGrants } from "@/lib/blog-permissions";
import { PREREQUISITE_ENV, type PrerequisiteInput, automationPrerequisites, blockedAutomations } from "@/lib/ebos/prerequisites";
import { DEFAULT_GUARDRAILS } from "@/lib/guardrails";
import { resolveDelegation } from "@/lib/mcp/delegation";

/** EBOS P0-2: the prerequisites matrix, on synthetic settings only (no value of any secret). */

const allEnv = Object.fromEntries(PREREQUISITE_ENV.map((k) => [k, true])) as PrerequisiteInput["env"];
const ready = (over: Partial<PrerequisiteInput> = {}): PrerequisiteInput => ({
  env: allEnv,
  guardrails: { ...DEFAULT_GUARDRAILS },
  cycle: { mode: "on" },
  publish: { mode: "on", maxPerWeek: 3, cert: true, ia: true },
  pilot: { mode: "on" },
  delegation: resolveDelegation({ levels: { email: "agent" } }),
  linkedin: "connected",
  meta: { state: "connected", instagram: true },
  videoRender: true,
  googleCalendar: true,
  blogGrants: resolveGrants({ clients: { "client-a": { scopes: { "blog:publish": ["cissp", "ia"] } } } }),
  mcpClients: [{ clientId: "client-a", readOnly: false }],
  emailSupervisors: ["client-a"],
  mobileMoneyEnabled: true,
  ...over,
});
const byId = (i: PrerequisiteInput) => Object.fromEntries(automationPrerequisites(i).map((p) => [p.id, p]));
const codes = (i: PrerequisiteInput, id: string) => byId(i)[id]!.missing.map((m) => m.code);

describe("matrice des prérequis (EBOS P0-2)", () => {
  it("tout est prêt quand tout est configuré (sauf les e-mails sans Ben, fermés depuis le 16/12), et chaque automatisme a un libellé", () => {
    const list = automationPrerequisites(ready());
    expect(list.filter((p) => !p.ready).map((p) => p.id)).toEqual(["delegated_email"]);
    expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
    for (const p of list) expect(p.label.length).toBeGreaterThan(5);
  });

  it("par défaut (rien de réglé), rien d'autonome ne tourne et chaque manque dit où agir", () => {
    const blank = ready({ env: {}, cycle: { mode: "trial" }, publish: { mode: "off", maxPerWeek: 3, cert: true, ia: true }, pilot: { mode: "off" }, delegation: resolveDelegation(null), linkedin: "not_configured", meta: { state: "not_configured", instagram: false }, videoRender: false, googleCalendar: false, blogGrants: resolveGrants(null), mcpClients: [], emailSupervisors: [], mobileMoneyEnabled: false });
    const list = automationPrerequisites(blank);
    expect(list.every((p) => !p.ready)).toBe(true);
    for (const p of list) for (const m of p.missing) expect(m.fix).toMatch(/Admin|Vercel|constante|Meta/);
    // Names only: a missing variable is named, never valued.
    expect(codes(blank, "card_payment")).toEqual(["env:STRIPE_SECRET_KEY", "env:STRIPE_WEBHOOK_SECRET"]);
    expect(codes(blank, "delegated_email")).toContain("delegation:email");
  });

  it("l'arrêt général bloque la publication, le pilote, la délégation et le blog, pas les paiements", () => {
    const stopped = ready({ guardrails: { ...DEFAULT_GUARDRAILS, stopped: true, stoppedAt: "2026-12-13T08:00:00Z" } });
    const p = byId(stopped);
    for (const id of ["auto_publish_linkedin", "scheduled_posts", "pilot", "delegated_email", "blog_agent_cissp", "weekly_cycle"]) {
      expect(p[id]!.ready, id).toBe(false);
      expect(p[id]!.missing.map((m) => m.code), id).toContain("guardrail:stopped");
    }
    expect(p.card_payment!.ready).toBe(true);
    expect(p.transactional_email!.ready).toBe(true);
  });

  it("un interrupteur coupé se distingue de l'arrêt général", () => {
    const off = ready({ guardrails: { ...DEFAULT_GUARDRAILS, off: ["scheduledPosts"] } });
    expect(codes(off, "scheduled_posts")).toEqual(["guardrail:scheduledPosts"]);
    // The autonomous LinkedIn post is scheduled, but nothing would send it.
    expect(codes(off, "auto_publish_linkedin")).toEqual(["guardrail:scheduledPosts"]);
    expect(byId(off).pilot!.ready).toBe(true);
  });

  it("sépare LinkedIn, Facebook, Instagram et WhatsApp selon ce qui est connecté", () => {
    const i = ready({ linkedin: "expired", meta: { state: "connected", instagram: false } });
    const p = byId(i);
    expect(codes(i, "auto_publish_linkedin")).toEqual(["linkedin:expired"]);
    expect(p.auto_publish_facebook!.ready).toBe(true);
    expect(codes(i, "auto_publish_instagram")).toEqual(["meta:instagram"]);
    // WhatsApp never needs a connection: Ben always posts it himself.
    expect(p.whatsapp_ready!.ready).toBe(true);
    expect(p.whatsapp_ready!.note).toMatch(/Jamais publié/);
  });

  it("le cycle en essai ne publie rien seul, et un post sans visuel possible est bloqué", () => {
    const trial = ready({ cycle: { mode: "trial" } });
    expect(byId(trial).weekly_cycle!.ready).toBe(true);
    expect(codes(trial, "auto_publish_linkedin")).toEqual(["cycle:mode"]);
    const noVisual = ready({ env: { ...allEnv, MINIMAX_API_KEY: false }, videoRender: false });
    expect(codes(noVisual, "auto_publish_facebook")).toEqual(["visual:none"]);
    expect(byId(ready({ env: { ...allEnv, MINIMAX_API_KEY: false } })).auto_publish_facebook!.ready).toBe(true);
  });

  it("quota à 0 ou aucun public autorisé : rien ne se programme seul", () => {
    expect(codes(ready({ publish: { mode: "on", maxPerWeek: 0, cert: true, ia: true } }), "auto_publish_linkedin")).toEqual(["publish:quota"]);
    expect(codes(ready({ publish: { mode: "on", maxPerWeek: 3, cert: false, ia: false } }), "auto_publish_linkedin")).toEqual(["publish:audience"]);
  });

  it("les e-mails ne partent plus jamais sans Ben (plafond « Avec mon oui », 16/12)", () => {
    expect(codes(ready({ delegation: resolveDelegation({ levels: { email: "agent" }, dailyCap: 0 }) }), "delegated_email")).toEqual(["delegation:email", "delegation:cap"]);
    const chat = byId(ready({ delegation: resolveDelegation({ levels: { email: "ben_chat" } }), env: { ...allEnv, ANTHROPIC_API_KEY: false } })).delegated_email!;
    expect(chat.ready).toBe(false);
    expect(chat.missing.map((m) => m.code)).toEqual(["delegation:email"]);
    expect(chat.missing[0]!.label).toContain("Avec mon oui");
  });

  it("la supervision des relances exige une application « lecture et actions » autorisée par Ben", () => {
    expect(byId(ready()).email_supervision!.ready).toBe(true);
    expect(codes(ready({ mcpClients: [{ clientId: "client-a", readOnly: true }] }), "email_supervision")).toEqual(["supervision:none"]);
    // The pilot is not a connected application: listing it does not make supervision possible.
    expect(codes(ready({ emailSupervisors: ["pilot"] }), "email_supervision")).toEqual(["supervision:none"]);
  });

  it("le blog n'est publiable par un agent qu'avec une permission explicite, site par site", () => {
    const cissp = ready({ blogGrants: resolveGrants({ clients: { "client-a": { scopes: { "blog:schedule": ["cissp"] } } } }) });
    expect(byId(cissp).blog_agent_cissp!.ready).toBe(true);
    expect(codes(cissp, "blog_agent_ia")).toEqual(["blog:ia:grant"]);
    // A read-only application cannot publish, whatever its grants.
    expect(byId(ready({ mcpClients: [{ clientId: "client-a", readOnly: true }] })).blog_agent_cissp!.ready).toBe(false);
  });

  it("le mobile money reste coupé dans le code et le dit, la carte reste disponible", () => {
    const i = ready({ mobileMoneyEnabled: false });
    expect(codes(i, "mobile_money")).toEqual(["netticket:disabled"]);
    expect(byId(i).mobile_money!.note).toMatch(/CEMAC/);
    expect(byId(i).card_payment!.ready).toBe(true);
    expect(blockedAutomations(automationPrerequisites(i)).filter((b) => b.id !== "delegated_email")).toEqual([{ id: "mobile_money", label: expect.any(String), missing: [expect.stringMatching(/MOBILE_MONEY_ENABLED/)] }]);
  });
});
