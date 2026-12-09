import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, posix } from "node:path";

import { pack } from "./presentations/render.mjs";

const root = import.meta.dirname;
const output = join(root, "dist");
const version = "1.0.0-rc.3";
const required = [
  "SKILL.md", "README.md", "schemas/livrable.schema.json", "examples/kofi-design.json",
  "examples/support-design.json", "references/contrat.md", "references/methode.md",
  "templates/dossier.md",
];

async function collect(directory, prefix = "") {
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = posix.join(prefix, entry.name);
    if (entry.isDirectory() && entry.name !== "__pycache__") {
      paths.push(...await collect(join(directory, entry.name), name));
    } else if (entry.isFile()) {
      paths.push(name);
    }
  }
  return paths;
}

await mkdir(output, { recursive: true });
const manifest = [];
for (let day = 2; day <= 6; day++) {
  const name = `batisseur-ia-j${day}`;
  const directory = join(root, "skills", name);
  const paths = (await collect(directory)).sort();
  for (const entry of required) {
    if (!paths.includes(entry)) throw new Error(`${name}: missing ${entry}`);
  }
  const entries = new Map();
  for (const entry of paths) {
    entries.set(posix.join(name, entry), await readFile(join(directory, entry)));
  }
  const bytes = pack(entries);
  const file = `${name}-${version}.zip`;
  await writeFile(join(output, file), bytes);
  manifest.push({ day, version, file, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length });
}

await writeFile(join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
