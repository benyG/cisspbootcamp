import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where the headless render and the assembly of long videos run (Ben, 23/12):
 * a Vercel Sandbox, a temporary machine of the site's own Vercel account. The
 * app signs in with the deployment's own identity (OIDC): no token to create
 * or renew. One machine per job, thrown away when the job reports back, or at
 * its time limit. The GitHub workflows stay as a fallback (RENDER_RUNNER="github").
 */
export type RunnerJob = {
  kind: "animation" | "assembly";
  id: number;
  /** What the script reads: the signed page, or the assembly's address and token. */
  env: Record<string, string>;
  /** Told when the machine could not be prepared: the script reports its own failures. */
  report: { url: string; token: string };
};
export type RunnerResult = { ok: true } | { ok: false; busy: boolean; error: string };

const JOBS = {
  animation: { script: "render-animation.mjs", packages: "playwright-core@1.63.0", chrome: true, minutes: 15 },
  assembly: { script: "assemble-video.mjs", packages: "@vercel/blob@2.8.0", chrome: false, minutes: 30 },
} as const;

/** Whether jobs run in a Vercel Sandbox: on Vercel, unless Ben forces GitHub. */
export function sandboxRunnerEnabled(): boolean {
  return Boolean(process.env.VERCEL) && process.env.RENDER_RUNNER !== "github";
}

/** One name per job and environment: asking again replaces the machine still at work. Pure. */
export const machineName = (kind: RunnerJob["kind"], id: number) => `${process.env.VERCEL_ENV ?? "local"}-${kind}-${id}`;

/** What the machine runs: its tools (about 45 s; fonts-dejavu-core draws ✓, ◆ and ●, which the brands' faces lack), then the script. A failed preparation is reported to the app. Pure. */
export function machineScript(kind: RunnerJob["kind"]): string {
  const job = JOBS[kind];
  // Chained with &&: "set -e" is ignored inside a condition, a failed step would go unseen.
  const steps = [
    "sudo apt-get update -qq",
    ...(job.chrome ? ["curl -fsSL --retry 3 -o /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"] : []),
    `sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ${job.chrome ? "/tmp/chrome.deb fonts-dejavu-core " : ""}ffmpeg`,
    "npm init -y",
    `npm install --no-audit --no-fund ${job.packages}`,
  ];
  return [
    `if ! { ${steps.join(" && \\\n  ")}; } >/tmp/prepare.log 2>&1; then`,
    "  tail -n 20 /tmp/prepare.log",
    `  curl -fsS --retry 3 -X POST -H 'Content-Type: application/json' -d "{\\"error\\":\\"La machine de rendu n'a pas pu se préparer : relancez.\\",\\"t\\":\\"$REPORT_TOKEN\\"}" "$REPORT_URL"`,
    "  exit 1",
    "fi",
    `node ${job.script}`,
    "",
  ].join("\n");
}

/** Why Vercel refused a machine, in words Ben can act on. Pure. */
export function refusal(status: number | null, detail: string): { busy: boolean; error: string } {
  if (status === 429) return { busy: true, error: "Trop de rendus en même temps sur Vercel : réessayez dans quelques minutes." };
  if (status === 402) return { busy: false, error: "Quota Vercel Sandbox du mois atteint : attendez le mois prochain ou passez le compte Vercel en Pro (Vercel › Usage)." };
  if (status === 401 || status === 403) return { busy: false, error: `Vercel refuse de lancer la machine de rendu (HTTP ${status}) : Vercel › projet cisspbootcamp › Settings › Security, vérifiez que l'accès OIDC est activé.` };
  return { busy: false, error: `La machine de rendu n'a pas démarré (${status ? `HTTP ${status}` : detail.slice(0, 120)}). Réessayez dans un instant.` };
}

const statusOf = (e: unknown): number | null => (e as { response?: { status?: number } } | null)?.response?.status ?? null;

/** Launches a job on its own machine and returns at once: the job reports to the app. */
export async function startOnSandbox(job: RunnerJob): Promise<RunnerResult> {
  const { script, minutes } = JOBS[job.kind];
  const name = machineName(job.kind, job.id);
  try {
    const { Sandbox } = await import("@vercel/sandbox");
    const code = await readFile(path.join(process.cwd(), "scripts", script));
    await releaseMachine(job.kind, job.id);
    const machine = await Sandbox.create({ name, persistent: false, timeout: minutes * 60_000, resources: { vcpus: 4 }, tags: { use: "render" }, signal: AbortSignal.timeout(45_000) });
    try {
      await machine.writeFiles([{ path: script, content: code }, { path: "run.sh", content: Buffer.from(machineScript(job.kind)) }]);
      await machine.runCommand({ cmd: "bash", args: ["run.sh"], detached: true, env: { ...job.env, REPORT_URL: job.report.url, REPORT_TOKEN: job.report.token } });
    } catch (e) {
      await machine.delete().catch(() => undefined);
      throw e;
    }
    return { ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error(`[motion] sandbox ${name}: ${statusOf(e) ?? ""} ${detail.slice(0, 200)}`);
    return { ok: false, ...refusal(statusOf(e), detail) };
  }
}

/** Throws the job's machine away: it has reported, or is being replaced. Never fails (its time limit stops it anyway). */
export async function releaseMachine(kind: RunnerJob["kind"], id: number): Promise<void> {
  if (!sandboxRunnerEnabled()) return;
  try {
    const { Sandbox } = await import("@vercel/sandbox");
    await (await Sandbox.get({ name: machineName(kind, id), signal: AbortSignal.timeout(10_000) })).delete({ signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    if (statusOf(e) !== 404) console.warn(`[motion] sandbox ${machineName(kind, id)} non supprimée : ${e instanceof Error ? e.message.slice(0, 160) : ""}`);
  }
}

/** Reads the account's machines, to know that Vercel accepts the app. The HTTP status, or null when all is well. */
export async function probeSandbox(): Promise<{ ok: true } | { ok: false; status: number | null; detail: string }> {
  try {
    const { Sandbox } = await import("@vercel/sandbox");
    await Sandbox.list({ limit: 1, signal: AbortSignal.timeout(8_000) });
    return { ok: true };
  } catch (e) {
    return { ok: false, status: statusOf(e), detail: e instanceof Error ? e.message : String(e) };
  }
}
