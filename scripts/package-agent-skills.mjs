/**
 * Packages the AI team's skills (skills/agents/<agent>/SKILL.md, plus the
 * shared rules) into one ZIP per agent, to import into Claude or ChatGPT:
 *
 *   node scripts/package-agent-skills.mjs
 *
 * The ZIPs and their manifest (sha256, size) are committed in
 * skills/agents/dist; tests/agents-skills.test.ts fails when they are older
 * than their sources. Deterministic: same sources, same bytes.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { pack } from "../training/ia-v2/presentations/render.mjs";

export const VERSION = "1.0.0";
export const AGENTS = ["dispatcher", "strategist", "copywriter", "seo-blogger", "videographer"];
const root = join(import.meta.dirname, "..", "skills", "agents");

/** The files of one agent's skill, in the ZIP's order: SKILL.md first, then the shared rules. */
export async function skillEntries(agent) {
  const name = `cisspbootcamp-${agent}`;
  return new Map([
    [`${name}/SKILL.md`, await readFile(join(root, agent, "SKILL.md"))],
    [`${name}/references/regles-communes.md`, await readFile(join(root, "_shared", "regles-communes.md"))],
  ]);
}

export async function buildAll() {
  const out = [];
  for (const agent of AGENTS) {
    const bytes = pack(await skillEntries(agent));
    out.push({ agent, version: VERSION, file: `cisspbootcamp-${agent}-${VERSION}.zip`, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length, data: bytes });
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const dist = join(root, "dist");
  await mkdir(dist, { recursive: true });
  const built = await buildAll();
  for (const b of built) await writeFile(join(dist, b.file), b.data);
  // The same files as text, imported by the app (lib/agents/skills.ts): the skills the internal agents run with by default.
  const bundle = {};
  for (const agent of AGENTS) bundle[agent] = { version: VERSION, files: Object.fromEntries([...(await skillEntries(agent))].map(([path, data]) => [path.slice(path.indexOf("/") + 1), data.toString("utf8")])) };
  await writeFile(join(dist, "bundle.json"), JSON.stringify(bundle, null, 2) + "\n");
  await writeFile(join(dist, "manifest.json"), JSON.stringify(built.map((b) => ({ agent: b.agent, version: b.version, file: b.file, sha256: b.sha256, bytes: b.bytes })), null, 2) + "\n");
  console.log(built.map((b) => `${b.file} ${b.bytes} o`).join("\n"));
}
