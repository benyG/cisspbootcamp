import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EBOS recette (#186): amendments that race each other, Ben or the clock.
 * site_settings and mcp_requests are held in memory with the same
 * compare-and-set semantics as MySQL's conditional UPDATE, and every write
 * yields first, so two calls started together both read before either writes.
 */
type Row = { id: number; kind: string; payload: unknown; summary: string; status: string; expiresAt: Date; clientName: string; tool: string | null; reviewNote: string | null; revisions: number; humanReviewRequired: boolean; decidedBy?: string };
const store = vi.hoisted(() => ({ marks: new Map<string, { key: string; value: unknown; updatedAt: Date }>(), rows: new Map<number, Record<string, unknown>>(), nextId: 12, tick: 0 }));
const db = vi.hoisted(() => {
  const at = () => new Date(Date.UTC(2026, 0, 1) + ++store.tick);
  const matches = (row: Record<string, unknown>, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => (v && typeof v === "object" && "gt" in (v as object) ? (row[k] as Date) > (v as { gt: Date }).gt : row[k] === v));
  const db = {
    siteSetting: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => store.marks.get(where.key) ?? null),
      findMany: vi.fn(async ({ where }: { where: { key: { in: string[] } } }) => where.key.in.flatMap((k) => store.marks.get(k) ?? [])),
      create: vi.fn(async ({ data }: { data: { key: string; value: unknown } }) => {
        if (store.marks.has(data.key)) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
        store.marks.set(data.key, { ...data, updatedAt: at() });
        return {};
      }),
      update: vi.fn(async ({ where, data }: { where: { key: string }; data: { value: unknown } }) => {
        const row = store.marks.get(where.key);
        if (!row) throw Object.assign(new Error("Record not found"), { code: "P2025" });
        store.marks.set(where.key, { ...row, value: data.value, updatedAt: at() });
        return {};
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { key: string; updatedAt: Date }; data: { value: unknown } }) => {
        const row = store.marks.get(where.key);
        if (!row || row.updatedAt !== where.updatedAt) return { count: 0 };
        store.marks.set(where.key, { ...row, value: data.value, updatedAt: at() });
        return { count: 1 };
      }),
      upsert: vi.fn(async ({ where, create, update }: { where: { key: string }; create: { key: string; value: unknown }; update: { value: unknown } }) => {
        const row = store.marks.get(where.key);
        store.marks.set(where.key, row ? { ...row, value: update.value, updatedAt: at() } : { ...create, updatedAt: at() });
        return {};
      }),
      deleteMany: vi.fn(async ({ where }: { where: { key: string; updatedAt?: Date } }) => {
        const row = store.marks.get(where.key);
        if (!row || (where.updatedAt && row.updatedAt !== where.updatedAt)) return { count: 0 };
        store.marks.delete(where.key);
        return { count: 1 };
      }),
    },
    mcpRequest: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = store.nextId++;
        store.rows.set(id, { id, status: "pending", revisions: 0, humanReviewRequired: false, reviewNote: null, ...data });
        return { id, expiresAt: data.expiresAt };
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: number } }) => {
        const row = store.rows.get(where.id);
        return row ? { ...row } : null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        await new Promise((r) => setTimeout(r, 1));
        const row = store.rows.get(where.id as number);
        if (!row || !matches(row, where)) return { count: 0 };
        const { revisions, ...rest } = data;
        store.rows.set(row.id as number, { ...row, ...rest, revisions: revisions && typeof revisions === "object" ? (row.revisions as number) + 1 : (revisions ?? row.revisions) });
        return { count: 1 };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => {
        const row = store.rows.get(where.id)!;
        store.rows.set(where.id, { ...row, ...data });
        return {};
      }),
    },
    lead: { findUnique: vi.fn(async () => ({ id: 3, firstName: "Awa", lastName: "K.", email: "awa@x.test", consentAt: new Date(), unsubscribedAt: null })) },
    registration: { findUnique: vi.fn(async () => null) },
    cohort: { findUnique: vi.fn(async () => null) },
    actionLog: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
  };
  return db;
});
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/mcp/delegation-server", () => ({ applyDelegation: vi.fn(async () => ({ by: "ben", note: null })) }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
const send = vi.hoisted(() => vi.fn(async () => ({ ok: true, message: "envoyé" })));
vi.mock("@/lib/admin-ops/sensitive", async (original) => ({ ...(await original<object>()), sendLeadEmail: send }));

import { REQUEST_TOOLS } from "@/lib/mcp/catalog";
import { handleMessage } from "@/lib/mcp/protocol";
import { requestMarkName, decideRequest } from "@/lib/mcp/requests";
import { editRequest } from "@/lib/mcp/request-edit";

const now = new Date("2026-11-09T10:00:00Z");
const ctx = { clientId: "mcp_x", clientName: "Claude", now };
const call = async (args: object, c: typeof ctx = ctx) => {
  const res = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "request_email", arguments: args } }, c, REQUEST_TOOLS);
  const r = res?.result as { content: Array<{ text: string }>; isError?: boolean };
  return { error: !!r.isError, text: r.content[0]!.text };
};
const email = (subject: string) => ({ type: "followup", leadId: 3, subject, text: "Bonjour Awa, voici la suite de notre échange sur votre préparation." });
const row = (id: number) => store.rows.get(id) as unknown as Row;
const markOf = (subject: string) => store.marks.get(`lease:${requestMarkName("email", "mcp_x", email(subject))}`)?.value as { requestId: number | null } | undefined;

describe("concurrent amendments of an MCP request (EBOS recette #186)", () => {
  beforeEach(() => {
    store.marks.clear();
    store.rows.clear();
    store.nextId = 12;
    vi.clearAllMocks();
  });

  it("two amendments at once: one wins, the other is told, the keys follow the winner", async () => {
    expect(JSON.parse((await call(email("Objet A"))).text)).toMatchObject({ demande: 12 });
    const [b, c] = await Promise.all([call({ ...email("Objet B"), replaces: 12 }), call({ ...email("Objet C"), replaces: 12 })]);
    const results = [b, c];
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.find((r) => r.error)!.text).toContain("vient d'être modifiée par un autre appel");
    expect(row(12).revisions).toBe(1);
    const won = (row(12).payload as { subject: string }).subject;
    const lost = won === "Objet B" ? "Objet C" : "Objet B";
    // The winner's words point to n°12; the loser's key is released, the old words are free.
    expect(markOf(won)).toMatchObject({ requestId: 12 });
    expect(markOf(lost)).toBeUndefined();
    expect(markOf("Objet A")).toBeUndefined();
    // The loser, retried on the version it now reads, goes through.
    expect(JSON.parse((await call({ ...email(lost), replaces: 12 })).text)).toMatchObject({ demande: 12, modifiee: true });
    expect(row(12).revisions).toBe(2);
  });

  it("two requests amended at once into the same words: one only", async () => {
    await call(email("Objet A"));
    await call(email("Objet B"));
    const [a, b] = await Promise.all([call({ ...email("Objet Z"), replaces: 12 }), call({ ...email("Objet Z"), replaces: 13 })]);
    expect([a, b].filter((r) => !r.error)).toHaveLength(1);
    const winner = a.error ? 13 : 12;
    expect(markOf("Objet Z")).toMatchObject({ requestId: winner });
    expect([...store.rows.values()].filter((r) => (r.payload as { subject: string }).subject === "Objet Z")).toHaveLength(1);
  });

  it("an amendment never resurrects a request that lapsed while it was written", async () => {
    await call(email("Objet A"));
    // The row read is still valid, but it lapses before the write lands.
    const readable = { ...row(12) };
    store.rows.set(12, { ...readable, expiresAt: new Date(now.getTime() - 1) });
    db.mcpRequest.findUnique.mockResolvedValueOnce(readable as never);
    const out = await call({ ...email("Objet B"), replaces: 12 });
    expect(out.error).toBe(true);
    expect(out.text).toContain("a expiré");
    expect(row(12).expiresAt.getTime()).toBe(now.getTime() - 1);
    expect(markOf("Objet B")).toBeUndefined();
  });

  it("Ben's click runs only the version he read; a refusal needs no version", async () => {
    await call(email("Objet A"));
    await call({ ...email("Objet B"), replaces: 12 });
    // Ben's page showed version 0; the agent amended it since.
    const stale = await decideRequest(12, true, now, "ben", 0);
    expect(stale).toEqual({ ok: false, error: expect.stringContaining("modifiée depuis que vous l'avez lue") });
    expect(row(12).status).toBe("pending");
    expect(send).not.toHaveBeenCalled();
    // The validator's review is a version too.
    expect((await decideRequest(12, true, now, "validator", 0)).ok).toBe(false);
    expect(row(12).status).toBe("pending");
    // Refusing never runs anything: allowed on any version.
    expect(await decideRequest(12, false, now, "ben", 0)).toEqual({ ok: true, message: "Demande refusée : rien n’a été fait." });
    expect(row(12).status).toBe("rejected");
  });

  it("Ben's edit and the agent's amendment do not overwrite each other", async () => {
    await call(email("Objet A"));
    // Ben opened version 0; the agent amends; Ben saves: refused, nothing written.
    await call({ ...email("Objet B"), replaces: 12 });
    const edit = await editRequest(12, { subject: "Objet de Ben", text: "Bonjour Awa, voici ce que je vous propose, relu par moi." }, now, 0);
    expect(edit).toEqual({ ok: false, error: expect.stringContaining("relisez-la") });
    expect((row(12).payload as { subject: string }).subject).toBe("Objet B");
    // On the version he now reads: saved, locked for him, a new version.
    const ok = await editRequest(12, { subject: "Objet de Ben", text: "Bonjour Awa, voici ce que je vous propose, relu par moi." }, now, 1);
    expect(ok).toMatchObject({ ok: true, revisions: 2 });
    expect(row(12)).toMatchObject({ humanReviewRequired: true, revisions: 2 });
    // The agent's next amendment is refused: the request is Ben's now.
    expect((await call({ ...email("Objet C"), replaces: 12 })).text).toContain("verrouillée pour Ben");
  });
});
