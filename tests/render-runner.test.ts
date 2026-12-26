import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

/** The render on a Vercel Sandbox (23/12), GitHub only as a fallback. */
const machine = vi.hoisted(() => ({ writeFiles: vi.fn(async () => undefined), runCommand: vi.fn(async () => ({})), delete: vi.fn(async () => undefined) }));
const Sandbox = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn(), list: vi.fn() }));
vi.mock("@vercel/sandbox", () => ({ Sandbox }));
const db = vi.hoisted(() => ({ marketingAnimation: { findUnique: vi.fn(), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })) }, marketingVideo: { findMany: vi.fn(async () => []) } }));
vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/production/server", () => ({ onMissionRenderFailed: vi.fn(async () => undefined) }));

import { machineName, machineScript, refusal, releaseMachine, sandboxRunnerEnabled, startOnSandbox } from "@/lib/marketing/motion/runner";
import { headlessRenderEnabled, renderToken, reportRenderFailure, requestRender, verifyRenderToken } from "@/lib/marketing/motion/server";

const http = (status: number) => Object.assign(new Error(`Status code ${status}`), { response: { status } });
const job = { kind: "animation" as const, id: 10, env: { RENDER_URL: "https://x.test/rendu/animation/10?t=a" }, report: { url: "https://x.test/api", token: "a" } };
const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("GITHUB_RENDER_TOKEN", "");
  vi.stubGlobal("fetch", fetchMock);
  Sandbox.create.mockResolvedValue(machine);
  Sandbox.get.mockRejectedValue(http(404));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("the machine of a job", () => {
  it("runs on Vercel, unless GitHub is forced", () => {
    expect(sandboxRunnerEnabled()).toBe(true);
    expect(headlessRenderEnabled()).toBe(true);
    vi.stubEnv("RENDER_RUNNER", "github");
    expect(sandboxRunnerEnabled()).toBe(false);
    expect(headlessRenderEnabled()).toBe(false);
  });

  it("gets its script and starts it without waiting, with a time limit and nothing kept", async () => {
    expect(await startOnSandbox(job)).toEqual({ ok: true });
    expect(Sandbox.create).toHaveBeenCalledWith(expect.objectContaining({ name: "production-animation-10", persistent: false, timeout: 25 * 60_000 }));
    const files = (machine.writeFiles.mock.calls[0] as unknown as [Array<{ path: string; content: Buffer }>])[0];
    expect(files.map((f) => f.path)).toEqual(["render-animation.mjs", "run.sh"]);
    expect(files[0]!.content.toString()).toContain("RENDER_URL");
    expect(machine.runCommand).toHaveBeenCalledWith(expect.objectContaining({ detached: true, env: expect.objectContaining({ RENDER_URL: job.env.RENDER_URL, REPORT_TOKEN: "a" }) }));
  });

  it("replaces the machine still at work on the same video", async () => {
    Sandbox.get.mockResolvedValue(machine);
    await startOnSandbox(job);
    expect(Sandbox.get).toHaveBeenCalledWith(expect.objectContaining({ name: machineName("animation", 10) }));
    expect(machine.delete).toHaveBeenCalledTimes(1);
  });

  it("is thrown away when the job cannot start on it", async () => {
    machine.runCommand.mockRejectedValueOnce(http(500));
    expect(await startOnSandbox(job)).toMatchObject({ ok: false, busy: false });
    expect(machine.delete).toHaveBeenCalledTimes(1);
  });

  it("says busy only when every machine is taken, and never fails a release", async () => {
    expect(refusal(429, "")).toMatchObject({ busy: true });
    expect(refusal(402, "")).toMatchObject({ busy: false, error: expect.stringContaining("Quota") });
    Sandbox.get.mockRejectedValue(http(500));
    await expect(releaseMachine("animation", 10)).resolves.toBeUndefined();
  });

  it("has a valid shell script; Chrome only for a render", () => {
    for (const kind of ["animation", "assembly"] as const) execFileSync("bash", ["-n"], { input: machineScript(kind) });
    expect(machineScript("animation")).toContain("google-chrome");
    expect(machineScript("assembly")).not.toContain("google-chrome");
    // Without it the machine draws ✓ and ◆ as empty boxes (24/12).
    expect(machineScript("animation")).toContain("fonts-dejavu-core");
  });

  it("stops at the first tool that fails and reports it as the JSON the app expects", () => {
    // Every tool is a stub, in an empty folder: only the named step fails; curl prints what it was asked to send.
    const run = (failing: string) => {
      const cwd = mkdtempSync(join(tmpdir(), "runner-"));
      const stub = (name: string) => `${name}() { [ "${failing}" = ${name} ] && return 1; return 0; }\n`;
      const curl = 'curl() { while [ $# -gt 0 ]; do [ "$1" = -d ] && echo "BODY:$2"; shift; done; return 0; }\n';
      const r = spawnSync("bash", [], { cwd, input: stub("sudo") + stub("npm") + 'node() { echo "RAN:$1"; }\n' + curl + machineScript("animation"), env: { ...process.env, REPORT_URL: "https://x.test", REPORT_TOKEN: "1.ab-_" }, encoding: "utf8" });
      return { code: r.status, out: r.stdout };
    };
    for (const failing of ["sudo", "npm"]) {
      const r = run(failing);
      expect(r.code).toBe(1);
      expect(r.out).not.toContain("RAN:");
      expect(JSON.parse(r.out.split("BODY:")[1]!)).toEqual({ error: expect.stringContaining("n'a pas pu se préparer"), t: "1.ab-_" });
    }
    expect(run("none")).toEqual({ code: 0, out: "RAN:render-animation.mjs\n" });
  });
});

describe("a failure told by a machine", () => {
  const asked = new Date("2026-12-23T13:31:00.400Z");
  const heard = async (row: object, token: string) => {
    db.marketingAnimation.findUnique.mockResolvedValue(row);
    await reportRenderFailure(2, "Target page has been closed", token);
    return db.marketingAnimation.updateMany.mock.calls.length > 0;
  };

  it("is heard for the render under way", async () => {
    expect(await heard({ status: "rendering", renderRequestedAt: asked }, renderToken(2, asked))).toBe(true);
  });

  it("is not heard once the MP4 is recorded: the video stays ready", async () => {
    expect(await heard({ status: "ready", renderRequestedAt: asked }, renderToken(2, asked))).toBe(false);
  });

  it("is not heard from a machine replaced by a newer render", async () => {
    expect(await heard({ status: "rendering", renderRequestedAt: asked }, renderToken(2, new Date(asked.getTime() - 60_000)))).toBe(false);
  });
});

describe("requestRender on Vercel", () => {
  const board = JSON.stringify({ seed: 5, noVoice: true, scenes: [{ type: "hook", seconds: 3, text: "a", keyword: "" }, { type: "statement", seconds: 4, text: "b", keyword: "" }, { type: "cta", seconds: 4, text: "c", button: "d", url: "x.test" }] });
  beforeEach(() => {
    db.marketingAnimation.findUnique.mockResolvedValue({ id: 10, kind: "cert", format: "vertical", title: "T", storyboard: board, status: "draft", renderRequestedAt: null, createdAt: new Date(), updatedAt: new Date() });
  });

  it("sends the signed page of this video to a machine; GitHub is not called", async () => {
    expect(await requestRender(10)).toMatchObject({ ok: true });
    const { env } = (machine.runCommand.mock.calls[0] as unknown as [{ env: Record<string, string> }])[0];
    expect(verifyRenderToken(10, new URL(env.RENDER_URL!).searchParams.get("t"))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.marketingAnimation.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "rendering" }) }));
  });

  it("stays a draft and says busy when no machine is free", async () => {
    Sandbox.create.mockRejectedValue(http(429));
    expect(await requestRender(10)).toMatchObject({ ok: false, busy: true });
    expect(db.marketingAnimation.update).not.toHaveBeenCalled();
  });

  it("falls back to GitHub when Vercel refuses and a token is set", async () => {
    vi.stubEnv("GITHUB_RENDER_TOKEN", "t");
    vi.stubEnv("GITHUB_RENDER_REPO", "o/r");
    Sandbox.create.mockRejectedValue(http(403));
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await requestRender(10)).toMatchObject({ ok: true });
    expect(String(fetchMock.mock.calls[0]![0])).toContain("render-animation.yml/dispatches");
  });
});
