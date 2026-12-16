import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { AGGREGATE_TOOLS } from "@/lib/mcp/tools-aggregate";
import { policyOf } from "@/lib/mcp/delegation";
import { REQUEST_REGISTRY } from "@/lib/mcp/requests";

/**
 * EBOS lot 1 (docs/enterprise-integration): the published manifests must
 * stay true to the code. Valid JSON, unique ids, coherent statuses, every
 * MCP tool inventoried, every reference resolvable, no real data.
 */

const ROOT = resolve(__dirname, "..");
const DIR = "docs/enterprise-integration";
const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");

type Effect = { kind: string; detail: string };
type Capability = {
  capability_id: string;
  namespaces: string[];
  status: string;
  transport: string;
  tool_name: string | null;
  related_tools?: string[];
  endpoint: string | null;
  related_endpoints?: string[];
  input_schema: unknown;
  output_schema: unknown;
  auth: string;
  scopes: unknown;
  read_or_write: string;
  side_effects: Effect[];
  idempotency: string;
  rate_limit: string | null;
  approval_required: boolean;
  request_kinds?: Array<{ kind: string; max_level: string }>;
  evidence: string[];
  known_limits: string[];
};
type Metric = {
  metric_id: string;
  namespaces: string[];
  kind: string;
  status: string;
  definition: string;
  unit: string;
  currency: string | null;
  period_semantics: string;
  source: string | null;
  population: string | null;
  exclusions: string | null;
  limitations: string[];
  evidence: string[];
};
type Manifest<K extends string, T> = { schema_version: string; product: string; namespaces: string[] } & Record<K, T[]>;

const capabilities = JSON.parse(read(`${DIR}/capabilities.v1.json`)) as Manifest<"capabilities", Capability>;
const metrics = JSON.parse(read(`${DIR}/metrics.v1.json`)) as Manifest<"metrics", Metric>;

const NAMESPACES = ["cissp", "cc", "batisseur_formation", "batisseur_entreprises"];
const STATUSES = ["missing", "implemented", "tested", "live_verified"];
const TRANSPORTS = ["mcp", "http", "internal", "none"];
const ACCESS = ["read", "write", "request"];
const EFFECTS = ["none", "mutation", "proposal", "publication", "send", "payment_state"];
const METRIC_KINDS = ["flow", "stock", "rate", "config", "estimate", "not_applicable"];

const CAPABILITY_FIELDS = ["capability_id", "namespaces", "status", "transport", "tool_name", "endpoint", "input_schema", "output_schema", "auth", "scopes", "read_or_write", "side_effects", "idempotency", "rate_limit", "approval_required", "evidence", "known_limits"] as const;
const METRIC_FIELDS = ["metric_id", "namespaces", "kind", "status", "definition", "unit", "currency", "period_semantics", "source", "population", "exclusions", "limitations", "evidence"] as const;

// The plug's tools, plus the aggregate identity's (EBOS 2D), which live outside ALL_TOOLS.
const TOOLS = new Map([...ALL_TOOLS, ...AGGREGATE_TOOLS].map((t) => [t.name, t]));
const toolsOf = (c: Capability) => [...(c.tool_name ? [c.tool_name] : []), ...(c.related_tools ?? [])];

/** "lib/x.ts#symbol" (or a path with ?query): the file exists and, when a symbol is given, contains it. */
function referenceProblem(ref: string): string | null {
  const [path, fragment] = ref.split("#");
  const file = path.split("?")[0]!;
  const full = resolve(ROOT, file);
  if (!existsSync(full)) return `${ref}: fichier absent`;
  if (fragment && statSync(full).isFile() && !readFileSync(full, "utf8").includes(fragment)) return `${ref}: symbole absent`;
  return null;
}

/** The local references a source line names ("lib/x.ts#fn ; table y"). */
const sourceRefs = (source: string | null) => (source ?? "").split(" ; ").map((s) => s.split(" ")[0]!).filter((s) => /^(lib|app|prisma)\//.test(s));

describe("EBOS manifests: shape", () => {
  it("declares version 1.0, the product and its four namespaces", () => {
    for (const m of [capabilities, metrics]) {
      expect(m.schema_version).toBe("1.0");
      expect(m.product).toBe("cisspbootcamp");
      expect([...m.namespaces].sort()).toEqual([...NAMESPACES].sort());
    }
  });

  it("gives every capability all its fields, with allowed values", () => {
    expect(capabilities.capabilities.length).toBeGreaterThan(0);
    for (const c of capabilities.capabilities) {
      for (const f of CAPABILITY_FIELDS) expect(c, `${c.capability_id} › ${f}`).toHaveProperty(f);
      expect(STATUSES, c.capability_id).toContain(c.status);
      expect(TRANSPORTS, c.capability_id).toContain(c.transport);
      expect(ACCESS, c.capability_id).toContain(c.read_or_write);
      expect(typeof c.approval_required, c.capability_id).toBe("boolean");
      expect(c.side_effects.length, c.capability_id).toBeGreaterThan(0);
      for (const e of c.side_effects) expect(EFFECTS, `${c.capability_id} › ${e.kind}`).toContain(e.kind);
      expect(c.evidence.length, c.capability_id).toBeGreaterThan(0);
    }
  });

  it("gives every metric all its fields, with allowed values", () => {
    expect(metrics.metrics.length).toBeGreaterThan(0);
    for (const m of metrics.metrics) {
      for (const f of METRIC_FIELDS) expect(m, `${m.metric_id} › ${f}`).toHaveProperty(f);
      expect(STATUSES, m.metric_id).toContain(m.status);
      expect(METRIC_KINDS, m.metric_id).toContain(m.kind);
      if (/USD/.test(m.unit)) expect(m.currency, m.metric_id).toBe("USD");
      if (m.kind !== "not_applicable") expect(m.source, m.metric_id).toBeTruthy();
      expect(m.evidence.length, m.metric_id).toBeGreaterThan(0);
    }
  });

  it("keeps ids unique and namespaced", () => {
    const prefixes = [...NAMESPACES, "cisspbootcamp"];
    for (const ids of [capabilities.capabilities.map((c) => c.capability_id), metrics.metrics.map((m) => m.metric_id)]) {
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-z_]+(\.[a-z_]+)+$/);
        expect(prefixes, id).toContain(id.split(".")[0]);
      }
    }
    for (const entry of [...capabilities.capabilities, ...metrics.metrics]) {
      expect(entry.namespaces.length).toBeGreaterThan(0);
      for (const ns of entry.namespaces) expect(NAMESPACES).toContain(ns);
    }
  });

  it("never claims a live proof in this public repository", () => {
    for (const s of [...capabilities.capabilities.map((c) => c.status), ...metrics.metrics.map((m) => m.status)]) expect(s).not.toBe("live_verified");
  });
});

describe("EBOS manifests: coherent with the code", () => {
  it("keeps a missing capability out of reach: no transport, no tool, no endpoint", () => {
    for (const c of capabilities.capabilities.filter((x) => x.status === "missing")) {
      expect(c.transport, c.capability_id).toBe("none");
      expect(c.tool_name, c.capability_id).toBeNull();
      expect(c.related_tools ?? [], c.capability_id).toEqual([]);
      expect(c.endpoint, c.capability_id).toBeNull();
    }
    for (const c of capabilities.capabilities.filter((x) => x.status !== "missing")) expect(c.transport, c.capability_id).not.toBe("none");
  });

  it("names only real MCP tools, on MCP capabilities, at a level that matches", () => {
    for (const c of capabilities.capabilities) {
      const names = toolsOf(c);
      if (names.length) expect(c.transport, c.capability_id).toBe("mcp");
      if (c.transport === "mcp") expect(c.endpoint, c.capability_id).toBe("POST /api/mcp");
      for (const name of names) expect(TOOLS.has(name), `${c.capability_id} › ${name}`).toBe(true);
      const levels = names.map((n) => TOOLS.get(n)?.level);
      if (c.read_or_write === "read") expect(levels.every((l) => l === "read"), c.capability_id).toBe(true);
      if (c.read_or_write === "write") expect(levels.every((l) => l !== "request"), c.capability_id).toBe(true);
      if (c.read_or_write === "request" && names.length) expect(levels, c.capability_id).toContain("request");
      if (names.length && levels.includes("request")) expect(c.approval_required, c.capability_id).toBe(true);
    }
  });

  it("inventories every tool of the MCP catalog", () => {
    const listed = new Set(capabilities.capabilities.flatMap(toolsOf));
    expect(ALL_TOOLS.filter((t) => !listed.has(t.name)).map((t) => t.name)).toEqual([]);
  });

  it("gives request kinds that exist, with their real delegation ceiling", () => {
    for (const c of capabilities.capabilities) {
      for (const k of c.request_kinds ?? []) {
        expect(REQUEST_REGISTRY[k.kind], `${c.capability_id} › ${k.kind}`).toBeDefined();
        expect(k.max_level, `${c.capability_id} › ${k.kind}`).toBe(policyOf(k.kind).max);
      }
    }
  });

  it("points every evidence and schema reference to a file that exists", () => {
    const problems: string[] = [];
    for (const c of capabilities.capabilities) {
      for (const ref of c.evidence) problems.push(referenceProblem(ref) ?? "");
      for (const schema of [c.input_schema, c.output_schema]) if (typeof schema === "string") problems.push(referenceProblem(schema) ?? "");
      if (c.transport === "mcp" && c.tool_name) expect(c.input_schema, c.capability_id).toMatch(new RegExp(`#${c.tool_name}$`));
    }
    for (const m of metrics.metrics) {
      for (const ref of [...m.evidence, ...sourceRefs(m.source)]) problems.push(referenceProblem(ref) ?? "");
    }
    expect(problems.filter(Boolean)).toEqual([]);
  });

  it("keeps a proposed schema (an object) only on a missing capability", () => {
    for (const c of capabilities.capabilities) {
      if (c.input_schema !== null && typeof c.input_schema === "object") expect(c.status, c.capability_id).toBe("missing");
    }
  });
});

describe("EBOS manifests: no real data in the public repository", () => {
  const files = [`${DIR}/capabilities.v1.json`, `${DIR}/metrics.v1.json`, `${DIR}/README.md`];
  const ALLOWED_EMAIL = /@(example\.com|example\.test|x\.test|[a-z0-9-]+\.example\.test)$/i;

  it("contains no e-mail address outside the example domains", () => {
    for (const f of files) {
      const emails = read(f).match(/[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi) ?? [];
      expect(emails.filter((e) => !ALLOWED_EMAIL.test(e)), f).toEqual([]);
    }
  });

  it("contains no phone number", () => {
    for (const f of files) expect(read(f).match(/\+\d{1,3}[\s.-]?\(?\d{1,4}\)?([\s.-]?\d{2,4}){2,}/g) ?? [], f).toEqual([]);
  });

  it("contains no secret-looking value", () => {
    const secret = /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{8,}|\bwhsec_[A-Za-z0-9]{8,}|\bBearer\s+[A-Za-z0-9._~+/-]{24,}|\bmcp_(?![a-z_]+\b)[A-Za-z0-9_-]{20,}/g;
    for (const f of files) expect(read(f).match(secret) ?? [], f).toEqual([]);
    // A journal type name (snake_case) is not a token; a random token still is.
    expect("mcp_request_refused_by_agent".match(secret)).toBeNull();
    expect("mcp_x7Kp2Qa9Zr4Lm8Tn3Vb6".match(secret)).not.toBeNull();
  });
});
