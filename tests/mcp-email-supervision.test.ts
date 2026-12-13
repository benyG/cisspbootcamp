import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://example.com" } }));
import { resolveEmailSupervisors, supervisionRefusal } from "@/lib/mcp/email-supervision";
const now = new Date("2026-12-13T08:00:00Z");
const row = { kind: "email", status: "pending", expiresAt: new Date("2026-12-20"), payload: { type: "followup", leadId: 1, subject: "Objet", text: "Bonjour, votre projet." } };
describe("supervision des relances", () => {
  it("ne donne aucune permission par défaut", () => {
    expect(resolveEmailSupervisors(null)).toEqual([]);
    expect(resolveEmailSupervisors({ client: true })).toEqual([]);
    expect(resolveEmailSupervisors(["client-a", "client-a"])).toEqual(["client-a"]);
  });
  it("accepte uniquement les relances commerciales en attente", () => {
    expect(supervisionRefusal(row, now)).toBeNull();
    expect(supervisionRefusal({ ...row, status: "done" }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, expiresAt: now }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, kind: "payment" }, now)).not.toBeNull();
    expect(supervisionRefusal({ ...row, payload: { type: "session_reminder" } }, now)).not.toBeNull();
  });
});
