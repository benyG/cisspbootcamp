// Headless render of one animation (Ben, 28/11), run by .github/workflows/render-animation.yml:
// opens the signed render page in Chrome, which encodes the MP4 and uploads it itself,
// then waits for the page to say it is done or failed.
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
  const response = await page.goto(url, { waitUntil: "load", timeout: 60_000 });
  if (!response || !response.ok()) throw new Error(`Page de rendu : HTTP ${response?.status() ?? "?"}`);
  await page.waitForSelector('main[data-state="done"], main[data-state="failed"]', { timeout: 8 * 60_000 });
  const state = await page.getAttribute("main[data-state]", "data-state");
  const detail = await page.textContent("#render-state");
  console.log(detail);
  if (state !== "done") process.exitCode = 1;
} finally {
  await browser.close();
}
