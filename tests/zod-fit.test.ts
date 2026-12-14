import { describe, expect, it } from "vitest";
import { z } from "zod";

import { fitToSchema, issuePaths } from "@/lib/zod-fit";
import { kickCron } from "@/lib/cron-kick";

const schema = z.object({
  title: z.string().max(10),
  tags: z.array(z.string().max(3)).max(2),
  day: z.number().int().min(0).max(6),
  kind: z.enum(["a", "b"]),
  note: z.string().max(5).optional(),
  media: z.enum(["none", "image"]).default("none"),
});

describe("fitToSchema", () => {
  it("cuts strings, arrays and numbers to the schema's limits", () => {
    const fitted = fitToSchema(schema, { title: "abcdefghijklmnop", tags: ["one", "four", "x"], day: 8.6, kind: "a", note: "123456" });
    expect(fitted).toEqual({ title: "abcdefghi…", tags: ["one", "fo…"], day: 6, kind: "a", note: "1234…" });
    expect(schema.safeParse(fitted).success).toBe(true);
    expect(fitToSchema(schema, { title: "ok", tags: [], day: -2, kind: "b" })).toEqual({ title: "ok", tags: [], day: 0, kind: "b" });
  });

  it("leaves what it cannot fix to zod: a wrong enum, a missing field, a wrong type", () => {
    const fitted = fitToSchema(schema, { title: 3, tags: "x", day: "2", kind: "c" });
    const r = schema.safeParse(fitted);
    expect(r.success).toBe(false);
    if (!r.success) expect(issuePaths(r.error)).toContain("kind: invalid_enum_value");
  });

  it("keeps extra keys for zod to strip, and an absent optional absent", () => {
    expect(fitToSchema(schema, { title: "t", tags: [], day: 1, kind: "a", extra: 1 })).toEqual({ title: "t", tags: [], day: 1, kind: "a", extra: 1 });
  });
});

describe("kickCron", () => {
  it("sends the secret and lets go after the wait, whatever happens", async () => {
    let seen: RequestInit | undefined;
    const slow = ((_url: string, init?: RequestInit) => { seen = init; return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))); }) as unknown as typeof fetch;
    const started = Date.now();
    await expect(kickCron("https://example.test/api/cron/cycle", "s3cret", slow, 50)).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(2000);
    expect((seen?.headers as Record<string, string>).authorization).toBe("Bearer s3cret");
    const failing = (() => Promise.reject(new Error("down"))) as unknown as typeof fetch;
    await expect(kickCron("https://example.test/x", "s", failing)).resolves.toBeUndefined();
  });
});
