import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { bundledSkill, readSkillZip, skillInstructions, skillSha256 } from "@/lib/agents/skills";
import { pilotInstructions } from "@/lib/pilot/agent";

import { pack } from "../training/ia-v2/presentations/render.mjs";

/**
 * Internal agents run with their skill (Ben, 15/12, as in CTFFactory): the
 * Dispatcher's skill is the pilot's instructions; Ben may import another
 * version, read safely.
 */
const enc = (s: string) => new TextEncoder().encode(s);
const skillMd = (name: string, body = "Consignes.") => `---\nname: ${name}\ndescription: Une skill de test.\n---\n${body}\n`;

/** A ZIP with deflated entries (as a person re-zipping by hand makes it). */
function deflatedZip(entries: Array<[string, string]>): Uint8Array {
  const out: number[] = [];
  const central: number[] = [];
  const le = (n: number, b: number) => Array.from({ length: b }, (_, i) => (n >>> (8 * i)) & 0xff);
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (d: Uint8Array) => { let c = 0xffffffff; for (const x of d) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  for (const [name, text] of entries) {
    const data = enc(text);
    const z = deflateRawSync(data);
    const n = enc(name);
    const off = out.length;
    out.push(...le(0x04034b50, 4), 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, ...le(crc(data), 4), ...le(z.length, 4), ...le(data.length, 4), ...le(n.length, 2), 0, 0, ...n, ...z);
    central.push(...le(0x02014b50, 4), 20, 0, 20, 0, 0, 0, 8, 0, 0, 0, 0, 0, ...le(crc(data), 4), ...le(z.length, 4), ...le(data.length, 4), ...le(n.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(off, 4), ...n);
  }
  const start = out.length;
  out.push(...central, ...le(0x06054b50, 4), 0, 0, 0, 0, ...le(entries.length, 2), ...le(entries.length, 2), ...le(central.length, 4), ...le(start, 4), 0, 0);
  return new Uint8Array(out);
}

describe("the Dispatcher runs with its skill", () => {
  it("gives the pilot the repository's skill, or the one Ben imported", () => {
    const before = skillInstructions(bundledSkill("dispatcher"));
    // 26/12: it coordinates the missions of EBOS, and writes nothing itself.
    for (const said of ["EBOS fixe les objectifs", "submission_assign", "weekly_mission_finish", "ni objectif ni stratégie"]) expect(before).toContain(said);
    expect(pilotInstructions()).toBe(before);
    expect(pilotInstructions("Autres consignes importées.")).toBe("Autres consignes importées.");
    expect(pilotInstructions("   ")).toBe(before);
  });
});

describe("importing a skill", () => {
  it("reads the committed ZIP of each agent back to its repository files", () => {
    for (const id of ["dispatcher", "videographer", "seo-blogger"] as const) {
      const files = readSkillZip(id, new Uint8Array(readFileSync(`skills/agents/dist/cisspbootcamp-${id}-1.0.0.zip`)));
      expect(skillSha256(files)).toBe(bundledSkill(id).sha256);
    }
  });

  it("reads a hand-made ZIP, deflated, with files at the root", () => {
    const files = readSkillZip("copywriter", deflatedZip([["SKILL.md", skillMd("cisspbootcamp-copywriter", "Écris juste.")], ["references/notes.md", "Notes"]]));
    expect(Object.keys(files).sort()).toEqual(["SKILL.md", "references/notes.md"]);
    expect(skillInstructions({ files, version: "", sha256: "" })).toBe("Écris juste.");
  });

  it("refuses another agent's skill, a missing SKILL.md, paths leaving the folder, binaries and junk", () => {
    const zip = (entries: Array<[string, string]>) => pack(new Map(entries.map(([n, t]) => [n, enc(t)]))) as Uint8Array;
    expect(() => readSkillZip("copywriter", zip([["SKILL.md", skillMd("cisspbootcamp-videographer")]]))).toThrow("il faut « cisspbootcamp-copywriter »");
    expect(() => readSkillZip("copywriter", zip([["notes.md", "x"]]))).toThrow("SKILL.md manquant");
    expect(() => readSkillZip("copywriter", zip([["SKILL.md", skillMd("cisspbootcamp-copywriter")], ["../evil.md", "x"]]))).toThrow("Chemin refusé");
    expect(() => readSkillZip("copywriter", zip([["SKILL.md", skillMd("cisspbootcamp-copywriter")], ["run.sh", "rm -rf /"]]))).toThrow("non texte");
    expect(() => readSkillZip("copywriter", zip([["SKILL.md", skillMd("cisspbootcamp-copywriter", "")]]))).toThrow("sans consignes");
    expect(() => readSkillZip("copywriter", enc("pas un zip"))).toThrow("pas une archive ZIP");
    expect(() => readSkillZip("copywriter", new Uint8Array(1_000_001))).toThrow("trop lourde");
  });

  it("refuses a ZIP bomb before inflating it whole", () => {
    const bomb = deflatedZip([["SKILL.md", skillMd("cisspbootcamp-copywriter", "a".repeat(500_000))]]);
    expect(bomb.length).toBeLessThan(5_000);
    expect(() => readSkillZip("copywriter", bomb)).toThrow(/trop lourd/);
  });
});
