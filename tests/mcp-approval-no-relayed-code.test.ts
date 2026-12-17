import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import { z } from "zod/v4";

import { APPROVE_TOOLS } from "@/lib/mcp/approve";
import { ALL_TOOLS } from "@/lib/mcp/catalog";

// Security review of #198 (P0): Ben's 6-digit code is typed on an admin page,
// never relayed by an agent. These guards keep the old relayed-code mechanism
// from coming back through a tool input, a tool description or a label.

const keysOf = (schema: z.ZodType): string[] => {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as { properties?: Record<string, unknown> };
  return Object.keys(json.properties ?? {}).sort();
};

const ASKS_FOR_CODE_IN_CHAT = /(demandez|donnez|tapez|transmettez|relayez|recopiez)[^.]{0,60}\bcode\b[^.]{0,40}(conversation|chat|discussion)/i;
const NEGATED = /jamais|ne\s+\S+\s+jamais|n['’]/i;

describe("Avec mon oui: Ben's code never goes through an agent", () => {
  it("the three approval tools take ids, a challenge id or a receipt, never a code", () => {
    const inputs = Object.fromEntries(APPROVE_TOOLS.map((t) => [t.name, keysOf(t.input)]));
    expect(inputs).toEqual({ request_approval: ["requests"], approval_status: ["validation"], approve_request: ["receipt"] });
  });

  it("no tool takes a TOTP-like argument", () => {
    const suspicious = ALL_TOOLS.flatMap((t) => keysOf(t.input).filter((k) => /^(totp|otp|pin|approval_?code|ben_?code|benWords|summarySha|revisions)$/i.test(k)).map((k) => `${t.name}.${k}`));
    expect(suspicious).toEqual([]);
  });

  it("no tool description and no server instruction asks for Ben's code in the conversation", () => {
    const protocol = readFileSync(join(process.cwd(), "lib/mcp/protocol.ts"), "utf8");
    const texts = [...ALL_TOOLS.map((t) => `${t.name}: ${t.description}`), protocol];
    const offending = texts.flatMap((text) => text.split(/(?<=[.!?])\s+/)).filter((sentence) => ASKS_FOR_CODE_IN_CHAT.test(sentence) && !NEGATED.test(sentence));
    expect(offending).toEqual([]);
    expect(protocol).toContain("Ne lui demandez jamais son code");
  });

  it("labels Ben reads no longer describe a code given in the conversation", () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
    expect(read("lib/journal.ts")).not.toMatch(/mcp_request_approved_by_code:[^\n]*conversation/);
    expect(read("lib/ebos/prerequisites.ts")).not.toMatch(/son code dans la conversation/);
  });
});
