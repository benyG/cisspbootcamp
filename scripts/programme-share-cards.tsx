/**
 * The pictures shown when a page of the CISSP programme is shared.
 *
 *   pnpm tsx scripts/programme-share-cards.tsx                          what is new or has changed
 *   pnpm tsx scripts/programme-share-cards.tsx operations               a whole department again
 *   pnpm tsx scripts/programme-share-cards.tsx operations/siem,soar     a few pages again
 *
 * Writes public/partage/programme/ and lib/atlas/share/cards.json. Uses the Edge of the machine.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { chromium } from "@playwright/test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// tsx compiles the components with the classic runtime.
(globalThis as { React?: unknown }).React = React;

const LIST = "lib/atlas/share/cards.json";
const file = (key: string) => `public/partage/programme/${key}.png`;
const font = (name: string, path: string) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(path).toString("base64")});font-weight:100 900}`;

/** Read by the browser as it is: tsx would add its own helpers to a function. */
const TIGHT = `(() => {
  const box = (q) => document.querySelector(q).getBoundingClientRect();
  const text = (q) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(q)); return r; };
  return [
    text(".card h1").getBoundingClientRect().right > 540 && "l'accroche touche l'image",
    box(".card h1").top < box(".card-kicker").bottom + 14 && "l'accroche est trop haute",
    box(".card-ask").bottom > box(".card-site").top - 14 && "la question est trop basse",
    box(".card-cta").left < box(".card-site").left + 340 && "le bouton touche l'adresse",
    text(".card-kicker").getClientRects().length > 1 && "le titre passe à la ligne",
  ].filter(Boolean);
})()`;

async function main() {
  const { SHARES } = await import("../lib/atlas/share");
  const { kicker, print } = await import("../lib/atlas/share/cards");
  const { CARD_CSS, ShareCard } = await import("../components/atlas/share-card");
  const known = JSON.parse(readFileSync(LIST, "utf8")) as Record<string, string>;
  const [dept, ids] = (process.argv[2] ?? "").split("/"), only = ids?.split(",");
  const all = Object.keys(SHARES);
  const todo = all.filter((k) => { const [d, n] = k.split("/"); return dept ? d === dept && (!only || only.includes(n)) : known[k] !== print(k) || !existsSync(file(k)); });

  const css = `:root{--color-ink:#071a33}*{box-sizing:border-box;margin:0;padding:0;animation:none!important;transition:none!important}${font("IT", "public/fonts/inter-tight-latin.woff2")}${font("In", "public/fonts/inter-latin.woff2")}${readFileSync("app/(public)/programme-cissp/atlas.css", "utf8")}${CARD_CSS}`;
  const browser = await chromium.launch({ channel: "msedge" });
  let wrong = 0;
  const waiting = [...todo];
  // Three pages at once: enough to go fast, not enough to slow the machine down.
  await Promise.all([1, 2, 3].map(async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.setContent(`<meta charset="utf-8"><style>${css}</style><main></main>`);
    for (let key = waiting.shift(); key; key = waiting.shift()) {
      await page.evaluate((html) => { document.querySelector("main")!.innerHTML = html; }, renderToStaticMarkup(<ShareCard kicker={kicker(key)} share={SHARES[key]} />));
      await page.evaluate(() => document.fonts.ready);
      // A long text would run under the picture or into the line above.
      const tight = (await page.evaluate(TIGHT)) as string[];
      if (tight.length) { wrong++; console.error(`${key} : ${tight.join(", ")}`); }
      mkdirSync(dirname(resolve(file(key))), { recursive: true });
      await page.screenshot({ path: file(key) });
      known[key] = print(key);
    }
  }));
  writeFileSync(LIST, `${JSON.stringify(Object.fromEntries(all.filter((k) => known[k]).sort().map((k) => [k, known[k]])), null, 1)}\n`);
  console.log(`${todo.length} image(s) dessinée(s), ${all.length} page(s) au total.`);
  // Edge may take a minute to close: everything is written, we do not wait for it.
  await Promise.race([browser.close(), new Promise((done) => setTimeout(done, 3000))]);
  process.exit(wrong ? 1 : 0);
}

void main();
