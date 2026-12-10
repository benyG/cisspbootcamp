import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());
const db = vi.hoisted(() => ({
  siteSetting: {
    findUnique: vi.fn(async ({ where }: { where: { key: string } }) => (store.has(where.key) ? { key: where.key, value: store.get(where.key) } : null)),
    upsert: vi.fn(async ({ where, create }: { where: { key: string }; create: { value: unknown } }) => { store.set(where.key, create.value); return {}; }),
  },
  actionLog: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

import { setDomainLevel } from "@/lib/control-server";
import { loadGuardrails } from "@/lib/guardrails-server";

describe("one autonomy setting per domain (audit, 10/12)", () => {
  beforeEach(() => { store.clear(); vi.clearAllMocks(); });

  it("sets the mode and the guardrail switch together", async () => {
    expect(await setDomainLevel("pilot", "off")).toBe(true);
    expect((await loadGuardrails()).off).toEqual(["pilot"]);
    expect(store.get("pilot")).toMatchObject({ mode: "off" });
    expect(await setDomainLevel("pilot", "trial")).toBe(true);
    expect((await loadGuardrails()).off).toEqual([]);
    expect(store.get("pilot")).toMatchObject({ mode: "trial" });
  });

  it("the content rhythm is the « content » playbook mode and its switch", async () => {
    await setDomainLevel("rhythm", "on");
    expect(store.get("playbooks")).toMatchObject({ content: "on" });
    await setDomainLevel("rhythm", "off");
    expect((await loadGuardrails()).off).toEqual(["content"]);
  });

  it("turning the adjustments on turns the cycle's switch back on; turning them off leaves the cycle running", async () => {
    await setDomainLevel("content", "off");
    expect((await loadGuardrails()).off).toEqual(["cycle"]);
    await setDomainLevel("adjust", "propose");
    expect((await loadGuardrails()).off).toEqual([]);
    await setDomainLevel("adjust", "off");
    expect((await loadGuardrails()).off).toEqual([]);
  });

  it("refuses a level the domain does not have", async () => {
    expect(await setDomainLevel("publish", "auto")).toBe(false);
    expect(db.siteSetting.upsert).not.toHaveBeenCalled();
  });
});
