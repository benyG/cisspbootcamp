/**
 * Derives contracts/ebos/brand-kits.expected.json from the EBOS brand-kit
 * registry (production/brand-kits/) at one commit:
 *   pnpm exec tsx scripts/ebos-brand-kits.ts <checkout of services_examboot-ops> <commit>
 * Reads the files with `git show`, never the working tree. Refuses to write
 * when a file is invalid. tests/brand-import-control.test.ts checks the result.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { expectedFromRegistry } from "../lib/brands/import-control";

const [repo, commit] = process.argv.slice(2);
if (!repo || !commit || !/^[0-9a-f]{7,40}$/.test(commit)) {
  console.error("Usage : tsx scripts/ebos-brand-kits.ts <dépôt services_examboot-ops> <commit>");
  process.exit(2);
}
const git = (...args: string[]) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" });
const full = git("rev-parse", "--verify", `${commit}^{commit}`).trim();
const names = git("ls-tree", "--name-only", full, "production/brand-kits/").split("\n").map((p) => p.trim()).filter((p) => p.endsWith(".json"));
const files = names.map((p) => ({ name: p.split("/").pop()!, raw: JSON.parse(git("show", `${full}:${p}`)) as unknown }));
const { registry, problems } = expectedFromRegistry(files, full.slice(0, 8));
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
writeFileSync(join(process.cwd(), "contracts/ebos/brand-kits.expected.json"), `${JSON.stringify(registry, null, 2)}\n`);
console.log(`${registry.kits.length} charte(s) externe(s) au registre EBOS ${full.slice(0, 8)}.`);
