/**
 * Renders a storyboard with a brand kit, offline, in Chromium: one PNG per
 * scene and, with --video, an MP4 (ffmpeg). The same drawing code as the
 * admin preview and the headless render (lib/marketing/motion/draw.ts), so
 * a brand kit can be checked before any mission is sent. Nothing is stored,
 * uploaded or published; no AI is called (the storyboard is given).
 *
 *   pnpm motion:demo --kit tests/fixtures/brand-kits/ctffactory.synthetic.json \
 *     --storyboard docs/production/demo-storyboard.json --out /tmp/demo [--format portrait] [--video] \
 *     [--profile tests/fixtures/motion-profiles/ctffactory.synthetic.json]
 *
 * The kit's files (faces, logos, mascot) are fetched here, as the site's relay does
 * (app/api/marketing/animations/[id]/marque); a file that does not load
 * stops the demo with its name, as it stops a render.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

import { chromium } from "@playwright/test";

import { brandKitSchema } from "@/lib/brand-kit/schema";
import { motionProfileSchema } from "@/lib/production/motion-profile";
import { motionKitFromBrand } from "@/lib/marketing/motion/kit";
import { FPS, MOTION_FORMATS, type MotionFormat, storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";

async function main() {
  const { values } = parseArgs({ options: { kit: { type: "string" }, storyboard: { type: "string" }, out: { type: "string" }, format: { type: "string", default: "portrait" }, video: { type: "boolean", default: false }, profile: { type: "string" } } });
  if (!values.kit || !values.storyboard || !values.out) throw new Error("--kit, --storyboard et --out sont requis.");
  const format = values.format as MotionFormat;
  if (!(format in MOTION_FORMATS)) throw new Error(`Format inconnu : ${format}`);

  const kit = brandKitSchema.parse(JSON.parse(readFileSync(values.kit, "utf8")));
  const storyboard = storyboardSchema.parse(JSON.parse(readFileSync(values.storyboard, "utf8")));
  const profile = values.profile ? motionProfileSchema.parse(JSON.parse(readFileSync(values.profile, "utf8"))) : null;
  const motion = motionKitFromBrand(kit, { external: true, profile });
  const { width, height } = MOTION_FORMATS[format];
  mkdirSync(values.out, { recursive: true });

  // The drawing code as one browser script (esbuild, as tsx ships it).
  const esbuild = createRequire(createRequire(path.resolve("package.json")).resolve("tsx/package.json"))("esbuild") as { build: (o: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }> };
  const root = path.resolve(".");
  const bundle = await esbuild.build({
    stdin: { contents: 'import { drawFrame, drawCarouselPage } from "@/lib/marketing/motion/draw"; (window as any).motion = { drawFrame, drawCarouselPage };', loader: "ts", resolveDir: root },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    alias: { "@": root },
  });
  const script = bundle.outputFiles[0]!.text;

  // The kit's files, fetched once; the engine's own faces from public/motion.
  const ORIGIN = "https://demo.invalid";
  const files = new Map<string, { body: Buffer; type: string }>();
  files.set(`${ORIGIN}/motion/inter-600-latin.woff`, { body: readFileSync("public/motion/inter-600-latin.woff"), type: "font/woff" });
  files.set(`${ORIGIN}/motion/inter-tight-800-latin.woff`, { body: readFileSync("public/motion/inter-tight-800-latin.woff"), type: "font/woff" });
  const world = motion.world;
  for (const url of [motion.fonts.displayUrl, motion.fonts.textUrl, motion.fonts.monoUrl, motion.logoUrl, world?.logoUrls.dark, world?.logoUrls.light, world?.mascotUrl].filter((u): u is string => Boolean(u))) {
    if (files.has(url)) continue;
    const res = await fetch(url, { redirect: "error" }).catch(() => null);
    if (!res?.ok) throw new Error(`Fichier de la charte introuvable : ${url}`);
    files.set(url, { body: Buffer.from(await res.arrayBuffer()), type: res.headers.get("content-type") ?? "application/octet-stream" });
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
    await page.route("**/*", (route) => {
      const file = files.get(route.request().url());
      return file ? route.fulfill({ status: 200, body: file.body, headers: { "content-type": file.type, "access-control-allow-origin": "*" } }) : route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><canvas></canvas>" });
    });
    await page.goto(`${ORIGIN}/`);
    // tsx keeps function names with a __name helper: the page needs it for the functions sent to it.
    await page.addScriptTag({ content: "window.__name = (f) => f;" });
    await page.addScriptTag({ content: script });
    const fonts = { display: motion.fonts.display, text: motion.fonts.text, mono: motion.fonts.mono, displayUrl: motion.fonts.displayUrl, textUrl: motion.fonts.textUrl, monoUrl: motion.fonts.monoUrl, logoUrl: motion.logoUrl, logoDark: world?.logoUrls.dark, logoLight: world?.logoUrls.light, mascotUrl: world?.mascotUrl };
    await page.evaluate(async ({ fonts, origin, width, height }) => {
      const add = async (family: string, url: string, weight: string) => {
        const face = new FontFace(family, `url("${url}")`, { weight });
        await face.load();
        document.fonts.add(face);
      };
      await add("Inter Tight", `${origin}/motion/inter-tight-800-latin.woff`, "800");
      await add("Inter", `${origin}/motion/inter-600-latin.woff`, "600");
      if (fonts.displayUrl) await add(fonts.display, fonts.displayUrl, "100 900");
      if (fonts.textUrl) await add(fonts.text, fonts.textUrl, "100 900");
      if (fonts.monoUrl && fonts.mono) await add(fonts.mono, fonts.monoUrl, "100 900");
      type Img = { source: HTMLImageElement; width: number; height: number };
      const w = window as unknown as { logo?: Img; logos?: { dark?: Img; light?: Img }; mascot?: Img };
      const load = async (url: string): Promise<Img> => {
        const img = new Image();
        img.src = URL.createObjectURL(await (await fetch(url)).blob());
        await img.decode();
        return { source: img, width: img.naturalWidth || 200, height: img.naturalHeight || 100 };
      };
      if (fonts.logoUrl) w.logo = await load(fonts.logoUrl);
      w.logos = { ...(fonts.logoDark ? { dark: await load(fonts.logoDark) } : {}), ...(fonts.logoLight ? { light: await load(fonts.logoLight) } : {}) };
      if (fonts.mascotUrl) w.mascot = await load(fonts.mascotUrl);
      const canvas = document.querySelector("canvas")!;
      canvas.width = width;
      canvas.height = height;
    }, { fonts, origin: ORIGIN, width, height });

    const draw = (fn: "frame" | "page", arg: number) =>
      page.evaluate(({ fn, arg, storyboard, kit, width, height }) => {
        const w = window as unknown as { motion: { drawFrame: (...a: unknown[]) => void; drawCarouselPage: (...a: unknown[]) => void }; logo?: unknown; logos?: unknown; mascot?: unknown };
        const ctx = document.querySelector("canvas")!.getContext("2d")!;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const k = { ...kit, logo: w.logo ?? null, logos: w.logos ?? {}, mascot: w.mascot ?? null };
        if (fn === "page") w.motion.drawCarouselPage(ctx, storyboard, k, width, height, arg);
        else w.motion.drawFrame(ctx, storyboard, k, width, height, arg);
        return document.querySelector("canvas")!.toDataURL("image/png").split(",")[1]!;
      }, { fn, arg, storyboard, kit: motion, width, height });

    for (let i = 0; i < storyboard.scenes.length; i++) writeFileSync(path.join(values.out, `scene-${i + 1}.png`), Buffer.from(await draw("page", i), "base64"));
    console.log(`${storyboard.scenes.length} scènes dessinées dans ${values.out}`);

    if (values.video) {
      const frames = path.join(values.out, "frames");
      mkdirSync(frames, { recursive: true });
      const n = Math.ceil(totalSeconds(storyboard) * FPS);
      for (let f = 0; f < n; f++) writeFileSync(path.join(frames, `${String(f).padStart(5, "0")}.png`), Buffer.from(await draw("frame", f / FPS), "base64"));
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(frames, "%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", path.join(values.out, "demo.mp4")]);
      console.log(`MP4 : ${path.join(values.out, "demo.mp4")} (${n} images, sans son)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
