import { execFileSync } from "node:child_process";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

/** The render on a Vercel Sandbox (23/12), GitHub only as a fallback. */
const machine = vi.hoisted(() => ({ writeFiles: vi.fn(async () => undefined), runCommand: vi.fn(async () => ({})), delete: vi.fn(async () => undefined) }));
const Sandbox = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn(), list: vi.fn() }));
vi.mock("@vercel/sandbox", () => ({ Sandbox }));
const db = vi.hoisted(() => ({ marketingAnimation: { findUnique: vi.fn(), update: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({ count: 1 })) }, marketingVideo: { findMany: vi.fn(async () => []) } }));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { machineName, machineScript, refusal, releaseMachine, sandboxRunnerEnabled, startOnSandbox } from "@/lib/marketing/motion/runner";
import { headlessRenderEnabled, requestRender, verifyRenderToken } from "@/lib/marketing/motion/server";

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
    expect(Sandbox.create).toHaveBeenCalledWith(expect.objectContaining({ name: "production-animation-10", persistent: false, timeout: 15 * 60_000 }));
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
  });

  it("reports a failed preparation as the JSON the app expects", () => {
    // Every tool is a stub; apt-get fails, and curl prints what it was asked to send.
    const stubs = "sudo() { return 1; }; curl() { while [ $# -gt 0 ]; do [ \"$1\" = -d ] && echo \"BODY:$2\"; shift; done; };\n";
    let out = "";
    try { execFileSync("bash", [], { input: stubs + machineScript("assembly"), env: { ...process.env, REPORT_URL: "https://x.test", REPORT_TOKEN: "1.ab-_" } }); } catch (e) { out = String((e as { stdout: Buffer }).stdout); }
    expect(JSON.parse(out.split("BODY:")[1]!)).toEqual({ error: expect.stringContaining("n'a pas pu se préparer"), t: "1.ab-_" });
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
