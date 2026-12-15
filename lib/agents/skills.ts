import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";

import bundle from "@/skills/agents/dist/bundle.json";

import { AGENT_IDS, type AgentId } from "./registry";

/**
 * An agent's skill as the internal agents run it (Ben, 15/12: « importer les
 * skills active les agents internes », as in CTFFactory). By default the
 * skill of the repository (skills/agents, bundled at build); Ben may import
 * another version (a ZIP) without a deploy. The skill gives instructions
 * only: an agent's tools, delegation and ceilings stay in the code, a skill
 * cannot widen them. Pure; storage in skill-store-server.ts.
 */

export type SkillFiles = Record<string, string>;
export type Skill = { files: SkillFiles; version: string; sha256: string };

/** The repository's version of an agent's skill. */
export function bundledSkill(id: AgentId): Skill {
  const entry = (bundle as Record<string, { version: string; files: SkillFiles }>)[id]!;
  return { files: entry.files, version: entry.version, sha256: skillSha256(entry.files) };
}

/** A fingerprint of a skill's files (paths sorted). Pure. */
export function skillSha256(files: SkillFiles): string {
  const h = createHash("sha256");
  for (const path of Object.keys(files).sort()) h.update(`${path}\0${files[path]}\0`);
  return h.digest("hex");
}

const FRONT = /^---\n([\s\S]*?)\n---\n/;

/** The name and description of a SKILL.md's front matter, or null. Pure. */
export function frontMatter(md: string): { name: string; description: string } | null {
  const m = FRONT.exec(md.replace(/\r\n/g, "\n"));
  if (!m) return null;
  const name = /^name:\s*(.+)$/m.exec(m[1]!)?.[1]?.trim();
  const description = /^description:\s*(.+)$/m.exec(m[1]!)?.[1]?.trim();
  return name && description ? { name, description } : null;
}

/** What the agent reads: the SKILL.md after its front matter, as written. Pure. */
export function skillInstructions(skill: Skill): string {
  return (skill.files["SKILL.md"] ?? "").replace(/\r\n/g, "\n").replace(FRONT, "").replace(/\s+$/, "");
}

export const SKILL_LIMITS = { files: 20, fileBytes: 100_000, totalBytes: 300_000, zipBytes: 1_000_000 } as const;
const TEXT_FILE = /\.(md|txt|json)$/i;

/**
 * Reads an imported skill ZIP, as built by scripts/package-agent-skills.mjs or
 * re-zipped by hand (stored or deflated entries): text files only, inside one
 * top folder named after the agent or at the root, no path leaving it, sizes
 * bounded before inflating (no ZIP bomb), and a SKILL.md whose name is this
 * agent's. Throws a message for Ben. Pure.
 */
export function readSkillZip(id: AgentId, zip: Uint8Array): SkillFiles {
  if (zip.length > SKILL_LIMITS.zipBytes) throw new Error("Archive trop lourde (1 Mo au plus).");
  const buf = Buffer.from(zip);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65_535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Ce fichier n'est pas une archive ZIP.");
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  if (count > SKILL_LIMITS.files * 2) throw new Error(`Trop de fichiers (${SKILL_LIMITS.files} au plus).`);
  const top = `cisspbootcamp-${id}/`;
  const files: SkillFiles = {};
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) throw new Error("Archive ZIP illisible.");
    const method = buf.readUInt16LE(at + 10);
    const compressed = buf.readUInt32LE(at + 20);
    const size = buf.readUInt32LE(at + 24);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const raw = buf.subarray(at + 46, at + 46 + nameLen).toString("utf8");
    at += 46 + nameLen + extraLen + commentLen;
    if (raw.endsWith("/") || raw.startsWith("__MACOSX/") || /(^|\/)\.[^/]*$/.test(raw)) continue;
    const path = raw.startsWith(top) ? raw.slice(top.length) : raw;
    if (!path || path.startsWith("/") || path.split("/").some((p) => p === ".." || p === "") || path.includes("\\") || path.includes("\0")) throw new Error(`Chemin refusé : ${raw}`);
    if (!TEXT_FILE.test(path)) throw new Error(`Fichier non texte refusé : ${path}`);
    if (size > SKILL_LIMITS.fileBytes) throw new Error(`Fichier trop lourd : ${path}`);
    total += size;
    if (total > SKILL_LIMITS.totalBytes || Object.keys(files).length >= SKILL_LIMITS.files) throw new Error("Skill trop volumineuse.");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new Error("Archive ZIP illisible.");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + compressed);
    if (data.length !== compressed) throw new Error("Archive ZIP tronquée.");
    let bytes: Buffer;
    if (method === 0) bytes = data;
    else if (method === 8) {
      try {
        bytes = inflateRawSync(data, { maxOutputLength: SKILL_LIMITS.fileBytes });
      } catch {
        throw new Error(`Fichier illisible : ${path}`);
      }
    } else throw new Error(`Compression non prise en charge : ${path}`);
    if (bytes.length !== size) throw new Error(`Fichier abîmé : ${path}`);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) throw new Error(`Caractères de contrôle refusés : ${path}`);
    files[path] = text;
  }
  const front = frontMatter(files["SKILL.md"] ?? "");
  if (!front) throw new Error("SKILL.md manquant, ou sans nom et description.");
  if (front.name !== `cisspbootcamp-${id}`) throw new Error(`Cette skill est « ${front.name} » : il faut « cisspbootcamp-${id} ».`);
  if (!skillInstructions({ files, version: "", sha256: "" })) throw new Error("SKILL.md sans consignes.");
  return files;
}

export const isAgentId = (raw: string): raw is AgentId => (AGENT_IDS as readonly string[]).includes(raw);
