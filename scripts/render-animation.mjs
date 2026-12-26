// Headless render of one animation (Ben, 28/11), run on a Vercel Sandbox (lib/marketing/motion/runner.ts)
// or by .github/workflows/render-animation.yml:
// opens the signed render page in Chrome, which encodes the MP4 and uploads it itself,
// then waits for the page to say it is done or failed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";

const url = process.env.RENDER_URL;
if (!url) {
  console.error("RENDER_URL manquant.");
  process.exit(2);
}

const browser = await chromium.launch({ channel: process.env.RENDER_CHANNEL || "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage();
  page.on("console", (m) => console.log(`[page] ${m.text()}`));
  // Chrome on Linux encodes the music in Opus only: ffmpeg turns it into AAC, which every phone plays.
  await page.exposeFunction("transcodeAudio", async (b64) => {
    const dir = mkdtempSync(join(tmpdir(), "anim-"));
    writeFileSync(join(dir, "in.mp4"), Buffer.from(b64, "base64"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(dir, "in.mp4"), "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", join(dir, "out.mp4")]);
    return readFileSync(join(dir, "out.mp4")).toString("base64");
  });
  const response = await page.goto(url, { waitUntil: "load", timeout: 60_000 });
  if (!response || !response.ok()) throw new Error(`Page de rendu : HTTP ${response?.status() ?? "?"}`);
  await page.waitForSelector('main[data-state="done"], main[data-state="failed"]', { timeout: 22 * 60_000 });
  const state = await page.getAttribute("main[data-state]", "data-state");
  const detail = await page.textContent("#render-state");
  console.log(detail);
  if (state !== "done") process.exitCode = 1;
} catch (error) {
  // The page never said how it ended: the app is told, rather than waiting for its own time limit.
  console.error(error);
  process.exitCode = 1;
  // The browser also closes when the app throws this machine away, its MP4 recorded: these seconds are then never over.
  await new Promise((resolve) => setTimeout(resolve, 5_000));
  const page = new URL(url);
  const id = page.pathname.split("/").pop();
  const detail = (error instanceof Error ? error.message : String(error)).split("\n")[0];
  await fetch(`${page.origin}/api/marketing/animations/${id}/rendu`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: `Rendu automatique : ${detail}`.slice(0, 300), t: page.searchParams.get("t") }) }).catch(() => undefined);
} finally {
  await browser.close();
}
