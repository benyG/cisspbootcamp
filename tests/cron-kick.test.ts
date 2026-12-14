import { describe, expect, it } from "vitest";

import { acceptInBackground, kickCron } from "@/lib/cron-kick";

describe("kickCron", () => {
  it("sends the secret and lets go after the wait, whatever happens", async () => {
    let seen: RequestInit | undefined;
    const slow = ((_url: string, init?: RequestInit) => {
      seen = init;
      return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    }) as unknown as typeof fetch;
    const started = Date.now();
    await expect(kickCron("https://example.test/api/cron/cycle", "s3cret", slow, 50)).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(2000);
    expect((seen?.headers as Record<string, string>).authorization).toBe("Bearer s3cret");
    const failing = (() => Promise.reject(new Error("down"))) as unknown as typeof fetch;
    await expect(kickCron("https://example.test/x", "s", failing)).resolves.toBeUndefined();
  });
});

describe("acceptInBackground", () => {
  it("answers 202 before the job runs, then runs it once, after the response", async () => {
    const tasks: Array<() => Promise<void>> = [];
    let runs = 0;
    const res = acceptInBackground("cycle", async () => { runs++; return { cycle: "written" }; }, (t) => tasks.push(t));
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ accepted: "cycle" });
    expect(runs).toBe(0);
    expect(tasks).toHaveLength(1);
    await tasks[0]!();
    expect(runs).toBe(1);
  });

  it("never throws out of the background task", async () => {
    const tasks: Array<() => Promise<void>> = [];
    acceptInBackground("pilot", async () => { throw new Error("boom"); }, (t) => tasks.push(t));
    await expect(tasks[0]!()).resolves.toBeUndefined();
  });
});
