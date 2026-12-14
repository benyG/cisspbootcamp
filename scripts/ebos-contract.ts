/**
 * Writes the aggregate contract and its synthetic fixtures (EBOS 2D, #188):
 *   pnpm ebos:contract
 * tests/ebos-aggregate.test.ts fails when the committed files differ.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { aggregateContract, aggregateFixtures } from "../lib/mcp/aggregate-contract";

const dir = join(process.cwd(), "docs/enterprise-integration");
mkdirSync(join(dir, "fixtures"), { recursive: true });
writeFileSync(join(dir, "aggregate-contract.v1.json"), `${JSON.stringify(aggregateContract(), null, 2)}\n`);
for (const [name, value] of Object.entries(aggregateFixtures())) writeFileSync(join(dir, "fixtures", `${name}.json`), `${JSON.stringify(value, null, 2)}\n`);
console.log("Contrat et fixtures écrits dans docs/enterprise-integration/.");
