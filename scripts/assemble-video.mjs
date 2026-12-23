// Assembly of a long video (mission 2, piste 10), run on a Vercel Sandbox (lib/marketing/motion/runner.ts) or by .github/workflows/assemble-video.yml:
// downloads its rendered chapters in order, puts them end to end WITHOUT re-encoding
// (ffmpeg concat demuxer, stream copy: the chapters come from the same encoder, same
// size, frame rate and audio), uploads the whole to private Blob storage through the
// app, and tells the app. A failure is reported to the app too.
import { execFileSync } from "node:child_process";
import { createWriteStream, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { upload } from "@vercel/blob/client";

const { LONG_VIDEO_ID: id, APP_URL: app, ASSEMBLY_TOKEN: t } = process.env;
if (!id || !app || !t) {
  console.error("LONG_VIDEO_ID, APP_URL et ASSEMBLY_TOKEN requis.");
  process.exit(2);
}
const report = (body) => fetch(`${app}/api/marketing/long/${id}/assembled`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, t }) });

try {
  const manifest = await fetch(`${app}/api/marketing/long/${id}/manifest?t=${encodeURIComponent(t)}`);
  if (!manifest.ok) throw new Error(`Liste des chapitres : HTTP ${manifest.status}`);
  const { parts } = await manifest.json();
  const dir = mkdtempSync(join(tmpdir(), "long-"));
  const list = [];
  for (const p of parts) {
    const file = join(dir, `part-${String(p.index).padStart(2, "0")}.mp4`);
    const res = await fetch(p.url);
    if (!res.ok || !res.body) throw new Error(`Chapitre ${p.index + 1} : HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
    list.push(`file '${file}'`);
  }
  writeFileSync(join(dir, "list.txt"), list.join("\n"));
  const out = join(dir, "long.mp4");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-c", "copy", "-movflags", "+faststart", out]);
  const blob = await upload(`marketing/long/${id}-${Date.now()}.mp4`, new Blob([readFileSync(out)], { type: "video/mp4" }), {
    access: "private",
    contentType: "video/mp4",
    handleUploadUrl: `${app}/api/marketing/long/upload`,
    clientPayload: JSON.stringify({ id: Number(id), t }),
    multipart: true,
  });
  const done = await report({ pathname: blob.pathname });
  if (!done.ok) throw new Error(`Enregistrement : HTTP ${done.status}`);
  console.log(`Vidéo longue ${id} assemblée (${parts.length} chapitres).`);
} catch (error) {
  console.error(error);
  await report({ error: `Assemblage : ${error instanceof Error ? error.message : String(error)}`.slice(0, 300) }).catch(() => undefined);
  process.exitCode = 1;
}
