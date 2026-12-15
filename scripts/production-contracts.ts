/**
 * Writes the JSON Schemas of brand-kit.v1 and production-mission.v1 as this
 * platform checks them:
 *   pnpm production:contracts
 * tests/production-contracts.test.ts fails when the committed files differ.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { productionContracts } from "../lib/production/contracts";

const dir = join(process.cwd(), "docs/production");
mkdirSync(dir, { recursive: true });
for (const [name, schema] of Object.entries(productionContracts())) writeFileSync(join(dir, `${name}.schema.json`), `${JSON.stringify(schema, null, 2)}\n`);
console.log("Schémas écrits dans docs/production/.");
