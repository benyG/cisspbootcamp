import { z } from "zod/v4";

import { AGGREGATE_CONTRACT, AGGREGATE_SCHEMAS, MIN_BUCKET, projectCohorts, projectCosts, projectLeads, projectOperations, projectRevenue } from "./aggregate";
import { COHORT_ROWS, COST_ROWS, FIXTURE_NOW, HEAT_THRESHOLDS, LEAD_ROWS, LEAD_STOCK, OPERATIONS_ROWS, REVENUE_ROWS } from "./aggregate-fixtures";
import { AGGREGATE_TOOLS } from "./tools-aggregate";
import { toolListing } from "./protocol";

/**
 * The published contract (docs/enterprise-integration/aggregate-contract.v1.json)
 * and its synthetic fixtures, computed from the code so they cannot drift:
 * tests/ebos-aggregate.test.ts fails when the files differ from this.
 */

export function aggregateFixtures() {
  return {
    ebos_revenue: projectRevenue(REVENUE_ROWS, 30, FIXTURE_NOW),
    ebos_leads: projectLeads(LEAD_ROWS, LEAD_STOCK, HEAT_THRESHOLDS, 30, FIXTURE_NOW),
    ebos_cohorts: projectCohorts(COHORT_ROWS, 0, FIXTURE_NOW),
    ebos_operations: projectOperations(OPERATIONS_ROWS, 7, FIXTURE_NOW),
    ebos_costs: projectCosts(COST_ROWS, 30, FIXTURE_NOW),
  };
}

export function aggregateContract() {
  const listing = new Map(toolListing(AGGREGATE_TOOLS).map((t) => [t.name, t]));
  return {
    contract: AGGREGATE_CONTRACT,
    status: "proposed",
    identity: {
      grant: "OAuth 2.1 + PKCE de la prise MCP existante ; consentement « Agrégats seulement » donné par le propriétaire dans l'admin.",
      tokenScope: "aggregate",
      tools: AGGREGATE_TOOLS.map((t) => t.name),
      decidedAt: "à chaque appel, côté serveur (liste d'autorisation site_settings mcp-aggregate:<client_id>) ; la portée du jeton n'est qu'informative",
      refusals: {
        otherTool: "JSON-RPC error -32602 « Outil inconnu : <nom> » (outil absent de tools/list)",
        identityUnavailable: "HTTP 503, JSON-RPC error -32603, Retry-After: 30",
        noToken: "HTTP 401 + WWW-Authenticate: Bearer resource_metadata=…",
        revoked: "HTTP 401 (client et jetons supprimés, inscription agrégée retirée)",
      },
    },
    envelope: {
      transport: "POST /api/mcp, JSON-RPC 2.0, Streamable HTTP sans flux (réponse JSON)",
      success: "result.structuredContent = l'objet ci-dessous (MCP 2025-06-18, outputSchema publié dans tools/list) ; result.content[0] = { type: \"text\", text: le même objet en JSON } pour les clients plus anciens",
      toolError: "result.isError = true, result.content[0].text = message en français",
      topLevel: "objet (jamais un tableau) pour tous les outils ebos_*",
    },
    rules: {
      money: "revenus en centimes USD (entiers) ; coûts IA en USD décimal (4 décimales) ; publicité en centimes",
      time: "UTC, ISO 8601 ; window = [to - days, to] ; ebos_cohorts n'a pas de fenêtre (days = 0)",
      privacy: `aucun nom, e-mail, téléphone, texte libre ni identifiant de personne ou d'organisation ; clés de catégorie /^[a-z0-9_:-]{1,40}$/ sinon « other » ; groupes de moins de ${MIN_BUCKET} fondus dans « other » (sources, pays) ; comptes de test et de l'administrateur exclus des prospects et revenus`,
      strictness: "chaque réponse est validée par un schéma strict avant de partir : un champ imprévu fait échouer l'appel",
    },
    tools: Object.fromEntries(
      Object.entries(AGGREGATE_SCHEMAS).map(([name, schema]) => {
        const output = z.toJSONSchema(schema) as Record<string, unknown>;
        delete output.$schema;
        return [name, { description: listing.get(name)?.description, input: listing.get(name)?.inputSchema, output }];
      }),
    ),
  };
}
