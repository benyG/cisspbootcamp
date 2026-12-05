// Renders the Bâtisseur IA Entreprises service offer (Ben, 05/12) to a two-page A4 PDF:
//   node scripts/render-offre.mjs
// Source: docs/offre/offre-entreprises.html. Output: docs/offre/Batisseur-IA-Offre-Entreprises.pdf.
// Fails if a page overflows, so the PDF always stays on two pages.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "@playwright/test";

const dir = resolve(import.meta.dirname, "..", "docs", "offre");
const out = resolve(dir, "Batisseur-IA-Offre-Entreprises.pdf");

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(resolve(dir, "offre-entreprises.html")).href);
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll(".page")].flatMap((pg, i) => {
      const foot = pg.querySelector(".foot");
      return foot && foot.getBoundingClientRect().bottom > pg.getBoundingClientRect().bottom + 1 ? [i + 1] : [];
    }),
  );
  if (overflow.length) {
    console.error(`Le contenu déborde sur la page ${overflow.join(", ")} : raccourcissez le texte.`);
    process.exit(1);
  }
  await page.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true });
  console.log(`PDF écrit : ${out}`);
} finally {
  await browser.close();
}
