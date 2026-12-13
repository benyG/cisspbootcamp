import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// EBOS (Ben, 13/12): a Vercel preview build never migrates nor seeds the production base.
// Only the variables given: none of this process's own (NODE_ENV, VERCEL…) leaks into the script.
const envOf = (env: Record<string, string>) => ({ PATH: process.env.PATH ?? "", ...env }) as unknown as NodeJS.ProcessEnv;
const guard = (env: Record<string, string>) => {
  const r = spawnSync("sh", ["scripts/db-guard.sh"], { env: envOf(env), encoding: "utf8" });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
// db-deploy.sh and db-seed.sh stop before Prisma when the guard says no.
const run = (script: string, env: Record<string, string>) => spawnSync("sh", [script], { env: envOf(env), encoding: "utf8" });

describe("scripts/db-guard.sh", () => {
  it("lets production, CI and local runs write to their base", () => {
    expect(guard({ VERCEL: "1", VERCEL_ENV: "production" }).code).toBe(0);
    expect(guard({}).code).toBe(0);
    expect(guard({ CI: "true" }).code).toBe(0);
  });

  it("skips a preview build unless a separate preview base is declared", () => {
    const skipped = guard({ VERCEL: "1", VERCEL_ENV: "preview" });
    expect(skipped.code).toBe(1);
    expect(skipped.out).toContain("migrations et seed ignorés");
    expect(guard({ VERCEL: "1", VERCEL_ENV: "development" }).code).toBe(1);
    expect(guard({ VERCEL: "1", VERCEL_ENV: "preview", PREVIEW_DATABASE_ISOLATED: "true" }).code).toBe(1);
    expect(guard({ VERCEL: "1", VERCEL_ENV: "preview", PREVIEW_DATABASE_ISOLATED: "1" }).code).toBe(0);
  });

  it("refuses an unknown Vercel environment instead of guessing", () => {
    expect(guard({ VERCEL: "1" }).code).toBe(2);
    expect(guard({ VERCEL: "1", VERCEL_ENV: "staging" }).code).toBe(2);
  });

  it("db:deploy and db:seed end cleanly on a preview build without reaching Prisma", () => {
    for (const script of ["scripts/db-deploy.sh", "scripts/db-seed.sh"]) {
      const r = run(script, { VERCEL: "1", VERCEL_ENV: "preview" });
      expect(r.status).toBe(0);
      expect(`${r.stdout}${r.stderr}`).toContain("migrations et seed ignorés");
      // Unknown environment: the build fails rather than migrate.
      expect(run(script, { VERCEL: "1" }).status).toBe(1);
    }
  });
});
