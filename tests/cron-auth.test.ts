import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { cronAuthorized } from "@/lib/cron-auth";

const token = "x".repeat(20) + "external-scheduler-token-synthetic";
const sha = createHash("sha256").update(token).digest("hex");
const secrets = { secret: "cron-secret-synthetic", externalSha256: sha };

describe("cronAuthorized", () => {
  it("accepts CRON_SECRET on every cron route", () => {
    expect(cronAuthorized("Bearer cron-secret-synthetic", {}, secrets)).toBe(true);
    expect(cronAuthorized("Bearer cron-secret-synthetic", { external: true }, secrets)).toBe(true);
  });

  it("accepts the external token only where the route opts in", () => {
    expect(cronAuthorized(`Bearer ${token}`, { external: true }, secrets)).toBe(true);
    expect(cronAuthorized(`Bearer ${token}`, {}, secrets)).toBe(false);
  });

  it("refuses the hash itself, a wrong token, a missing header or a short token", () => {
    expect(cronAuthorized(`Bearer ${sha}`, { external: true }, secrets)).toBe(false);
    expect(cronAuthorized(`Bearer ${token}x`, { external: true }, secrets)).toBe(false);
    expect(cronAuthorized(null, { external: true }, secrets)).toBe(false);
    expect(cronAuthorized(token, { external: true }, secrets)).toBe(false);
    const short = "short";
    expect(cronAuthorized(`Bearer ${short}`, { external: true }, { secret: "", externalSha256: createHash("sha256").update(short).digest("hex") })).toBe(false);
  });

  it("refuses everything when nothing is configured", () => {
    expect(cronAuthorized("Bearer ", { external: true }, { secret: "", externalSha256: "" })).toBe(false);
    expect(cronAuthorized(`Bearer ${token}`, { external: true }, { secret: "", externalSha256: "" })).toBe(false);
  });
});
