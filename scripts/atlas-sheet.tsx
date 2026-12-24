/**
 * Contact sheets of the CISSP programme: every scene of a department, frame by
 * frame, with its rooms and its widgets, as PNG files to look at before publishing.
 *
 *   pnpm tsx scripts/atlas-sheet.tsx reseau out          all of a department
 *   pnpm tsx scripts/atlas-sheet.tsx reseau/tls,dns out  a few notions
 *
 * Uses the Edge or Chrome of the machine (BROWSER_BIN to name another one).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// tsx compiles the components with the classic runtime.
(globalThis as { React?: unknown }).React = React;

const COLUMNS = 4, PER_SHEET = 7;
const browser = [process.env.BROWSER_BIN, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));

async function main() {
  const [what, out = "atlas-sheets"] = process.argv.slice(2);
  if (!what) throw new Error("Usage: atlas-sheet.tsx <department>[/<notion>,<notion>] [folder]");
  const { notions, rooms } = await import("../lib/atlas");
  const { beats, crowded } = await import("../lib/atlas/stage-check");
  const { StagePicture } = await import("../components/atlas/stage");
  const { RoomScene } = await import("../components/atlas/art");
  const [dept, only] = what.split("/");
  const wanted = only?.split(",");
  const list = notions(dept).filter((n) => !wanted || wanted.includes(n.id));

  const rows: string[] = [];
  const row = (title: string, pictures: string[], notes: string[] = []) => rows.push(`<section><h2>${title}</h2>${notes.map((n) => `<p>⚠ ${n}</p>`).join("")}<div>${pictures.join("")}</div></section>`);
  if (!wanted) for (let i = 0; i < rooms(dept).length; i += 3) row("Pièces", rooms(dept).slice(i, i + 3).map((r) => `<figure>${renderToStaticMarkup(<RoomScene id={r.id} />)}<figcaption>${r.name}</figcaption></figure>`));
  for (const n of list) {
    const scenes = [
      ...(n.illustration?.kind === "stage" ? n.illustration.cases.map((c) => ({ name: `${n.id} · ${c.name}`, items: c.items, frames: c.frames, titles: c.frames.map((f) => f.title) })) : []),
      ...(n.diagram.kind === "flow" && n.diagram.stage ? [{ name: `${n.id} · déroulement`, ...n.diagram.stage, titles: n.diagram.steps.map((s) => s.title) }] : []),
    ];
    for (const s of scenes) row(s.name, beats(s.frames).map(({ step }, i, flat) => `<figure>${renderToStaticMarkup(<StagePicture items={s.items} frames={flat} step={i} />)}<figcaption>${step + 1}. ${s.titles[step]}</figcaption></figure>`), crowded(s.items, s.frames));
    if (n.illustration?.kind === "widget") {
      const { default: Widgets } = await import(`../components/atlas/widgets/${n.illustration.floor}.tsx`);
      row(`${n.id} · à manipuler : ${n.illustration.title}`, [`<div class="wide at-main">${renderToStaticMarkup(<Widgets name={n.illustration.name} />)}</div>`]);
    }
  }

  const css = ["app/(public)/programme-cissp/atlas.css", ...["a", "b", "c"].map((h) => `components/atlas/widgets/${dept}-${h}.css`)].filter((p) => existsSync(p)).map((p) => readFileSync(p, "utf8")).join("\n");
  const head = `<meta charset="utf-8"><style>:root{--color-ink:#071a33;--color-ink-2:#33475e;--color-muted:#5d6f80;--color-line:#dbe3e8;--color-accent:#0f8e73;--color-accent-ink:#0d6d5b;--color-accent-soft:#dff7ee;--color-warning:#f6b73c}
*{box-sizing:border-box;margin:0;padding:0;animation:none!important;transition:none!important}button,input,select{font:inherit;background:none;border:0}ul,ol{list-style:none}${css}
body{font:14px/1.45 Inter,"Segoe UI",sans-serif;color:#071a33;background:#fff;width:1500px;padding:10px}section{margin-bottom:12px}section h2{font-size:15px}section>p{color:#a83f29}section>div{display:grid;grid-template-columns:repeat(${COLUMNS},1fr);gap:6px}section>.wide,.wide{grid-column:1/-1;width:1100px!important;margin:0!important}figure svg{width:100%;height:auto;display:block}figcaption{font-size:12px}</style>`;
  const folder = resolve(out), profile = mkdtempSync(join(tmpdir(), "atlas-"));
  mkdirSync(folder, { recursive: true });
  for (let i = 0; i * PER_SHEET < rows.length; i++) {
    const part = rows.slice(i * PER_SHEET, (i + 1) * PER_SHEET);
    const height = 60 + part.reduce((sum, r) => sum + (r.includes('class="wide') ? 560 : 60 + Math.ceil((r.match(/<figure>/g) ?? []).length / COLUMNS) * 240), 0);
    const html = join(folder, `${dept}-${i + 1}.html`), png = join(folder, `${dept}-${i + 1}.png`);
    writeFileSync(html, head + part.join(""));
    if (browser) execFileSync(browser, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${profile}`, `--screenshot=${png}`, `--window-size=1520,${height}`, pathToFileURL(html).href], { stdio: "ignore" });
    console.log(browser ? png : html);
  }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* the browser may still hold it */ }
}

void main();
