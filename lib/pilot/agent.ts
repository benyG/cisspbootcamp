import Anthropic from "@anthropic-ai/sdk";

import type { AiFeature } from "@/lib/ai-usage";
import { aiBudgetGate, recordAiUsage } from "@/lib/ai-usage-server";
import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { MARKETING_MODEL } from "@/lib/marketing/ai";
import { APPROVAL_TOOL_NAMES } from "@/lib/mcp/approve";
import { ALL_TOOLS } from "@/lib/mcp/catalog";
import { TEAM_TOOLS } from "@/lib/mcp/tools-team";
import { handleMessage, toolListing } from "@/lib/mcp/protocol";
import { bundledSkill, skillInstructions } from "@/lib/agents/skills";

import { ACTION_ERROR_MAX, PILOT_MAX_TOOL_CALLS, PILOT_MAX_TURNS, type PilotMode, ceilingReport, pilotAllows, shortArgs } from "./rules";

/**
 * The automatic pilot's run (Ben, 28/11): Claude, with the MCP plug's tools
 * called in-process exactly as Ben's own agent calls them over MCP (same
 * validation, same code, same journal). Its requests go through the
 * delegation like any agent's. It ends with a report to Ben.
 */

export const PILOT_CLIENT = "Pilote automatique";

/**
 * The pilot's instructions are the Dispatcher's skill (skills/agents/dispatcher,
 * or the version Ben imported: lib/agents/skill-store-server.ts), passed in
 * by the caller. The repository's version, when none is given.
 */
export function pilotInstructions(skill?: string): string {
  return skill?.trim() ? skill : skillInstructions(bundledSkill("dispatcher"));
}

const LAST_TURN = "Limite du passage atteinte : n'appelle plus d'outil. Écris maintenant ton rapport à Ben, et termine-le par la liste des étapes prévues que tu n'as pas faites.";

const TRIAL = "MODE ESSAI : tu n'as que les outils de lecture. Ne fais rien : regarde tout ce qu'il faut et écris dans ton rapport, partie « Fait », ce que tu AURAIS fait (outil et effet), en le disant au conditionnel.";

/** One tool call of a run; a failed one keeps why (the tool's message, the guard's refusal), cut to ACTION_ERROR_MAX. */
export type PilotAction = { tool: string; ok: boolean; args: string; error?: string };
/** incomplete: cut by a ceiling (turns, tool calls, the team's budget of the day), its report written without finishing the plan (EBOS P0-1). */
export type PilotResult = { status: "done" | "incomplete" | "stopped" | "failed"; report: string; actions: PilotAction[]; error?: string };

type Message = Anthropic.Beta.BetaMessageParam;

/**
 * Another agent of the team running with this loop (lib/agents/team-server.ts):
 * its identity in the journal, its AI budget line, the tools it may call, a
 * refusal on some arguments (a paid step), its own trial note and ceiling.
 * Without it, the pilot (Dispatcher) as before.
 */
export type AgentRunAs = {
  clientId: string;
  clientName: string;
  feature: AiFeature;
  allow: (tool: { name: string; level: "read" | "write" | "request" }) => boolean;
  guard?: (tool: string, args: unknown) => string | null;
  trialNote?: string;
  maxToolCalls?: number;
};

/**
 * The conversation so far is cached at the last message (26/12/2026): each
 * turn then pays its new answers only, where the whole conversation used to
 * be billed again at full price every turn. One mark moves along; with the
 * tools and the instructions, three in all.
 */
function markConversation(messages: Message[]): void {
  for (const m of messages) {
    if (!Array.isArray(m.content)) continue;
    for (const b of m.content) if ("cache_control" in b) delete (b as { cache_control?: unknown }).cache_control;
  }
  const last = messages[messages.length - 1];
  const block = last?.role === "user" && Array.isArray(last.content) ? last.content[last.content.length - 1] : undefined;
  if (block) (block as { cache_control?: { type: "ephemeral" } }).cache_control = { type: "ephemeral" };
}

/**
 * `context`: the agent's board (lib/agents/submissions-server.ts), given with
 * its first message. `gate`: why the run must end now (the team's budget of
 * the day), asked before each turn: it then writes its report and stops.
 */
export async function runPilotAgent(input: { mode: Exclude<PilotMode, "off">; brief: string; now: Date; instructions?: string; maxToolCalls?: number; resume?: string; context?: string; gate?: () => Promise<string | null>; onAction?: (a: PilotAction) => Promise<void> | void; onResult?: (tool: string, text: string, ok: boolean) => Promise<void> | void; as?: AgentRunAs }): Promise<PilotResult> {
  // A resumed run only gets the calls the day has left: the daily ceiling holds.
  const ceiling = input.as?.maxToolCalls ?? PILOT_MAX_TOOL_CALLS;
  const cap = Math.max(0, Math.min(ceiling, input.maxToolCalls ?? ceiling));
  const feature: AiFeature = input.as?.feature ?? "pilot";
  const who = input.as ? { clientId: input.as.clientId, clientName: input.as.clientName } : { clientId: "pilot", clientName: PILOT_CLIENT };
  if (!process.env.ANTHROPIC_API_KEY) return { status: "failed", report: "", actions: [], error: "La clé ANTHROPIC_API_KEY n'est pas configurée." };
  const tools = [...ALL_TOOLS, ...TEAM_TOOLS].filter((t) => !APPROVAL_TOOL_NAMES.has(t.name) && (input.as ? input.as.allow(t) : pilotAllows(input.mode, t)));
  const listing = toolListing(tools);
  const apiTools = listing.map((t, i) => ({
    name: t.name,
    description: t.description,
    input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
    // The tool list is the same every day: cached with the mission.
    ...(i === listing.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}),
  }));
  const system = [
    { type: "text" as const, text: input.mode === "trial" ? `${pilotInstructions(input.instructions)}\n\n${input.as?.trialNote ?? TRIAL}` : pilotInstructions(input.instructions), cache_control: { type: "ephemeral" as const } },
  ];
  const day = input.now.toISOString().slice(0, 10);
  const messages: Message[] = [{ role: "user", content: [`Nous sommes le ${day}. ${input.resume ? "Reprise du passage du jour." : "Passage du jour."}`, input.brief ? `Consignes de Ben (elles priment, dans le respect des règles) :\n${input.brief}` : "Pas de consigne particulière de Ben.", ...(input.resume ? [input.resume] : []), ...(input.context ? [input.context] : [])].join("\n\n") }];
  const actions: PilotAction[] = [];
  const ctx = { ...who, now: input.now };
  const client = new Anthropic();

  for (let turn = 0; turn < PILOT_MAX_TURNS + 1; turn++) {
    const gate = await aiBudgetGate(feature);
    if (!gate.ok) return { status: "stopped", report: "", actions, error: gate.error };
    const held = turn > 0 ? ((await input.gate?.()) ?? null) : null;
    const last = turn === PILOT_MAX_TURNS || actions.length >= cap || held !== null;
    // The last turn asks for the report and the plan's steps left undone, beside the tool results it answers.
    const pending = messages[messages.length - 1];
    if (last && turn > 0 && pending?.role === "user" && Array.isArray(pending.content)) {
      pending.content.push({ type: "text", text: LAST_TURN });
    }
    markConversation(messages);
    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await client.beta.messages.create({
        model: MARKETING_MODEL,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system,
        tools: apiTools,
        // The last turn: the report, without tools.
        tool_choice: last ? { type: "none" } : { type: "auto" },
        output_config: { effort: "medium" },
        messages,
      });
    } catch (error) {
      await reportIntegrationError("anthropic", error);
      console.error("[pilot]", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
      return { status: "failed", report: "", actions, error: error instanceof Anthropic.APIError ? `Le service d'IA a répondu ${error.status}.` : "L'appel à l'IA a échoué." };
    }
    await recordAiUsage(feature, response);
    messages.push({ role: "assistant", content: response.content });
    const uses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (!uses.length || response.stop_reason !== "tool_use") {
      const report = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
      // A report written on the forced last turn was cut by a ceiling: the run is incomplete, whatever the report says.
      if (!last) return { status: "done", report: report || "(rapport vide)", actions };
      const reason = held ?? (actions.length >= cap ? "Plafond d'actions du jour atteint avant la fin du plan." : "Nombre de tours maximal atteint.");
      // Never an empty report at the ceiling (16/12): one is written from the journal.
      return { status: "incomplete", report: report || ceilingReport({ cap, actions, reason }), actions, error: reason };
    }
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const use of uses) {
      if (actions.length >= cap) {
        results.push({ type: "tool_result", tool_use_id: use.id, content: "Limite d'actions du passage atteinte : rédigez maintenant votre rapport.", is_error: true });
        continue;
      }
      const refused = input.as?.guard?.(use.name, use.input) ?? null;
      if (refused) {
        const action: PilotAction = { tool: use.name, ok: false, args: shortArgs(use.input), error: refused.slice(0, ACTION_ERROR_MAX) };
        actions.push(action);
        await input.onAction?.(action);
        results.push({ type: "tool_result", tool_use_id: use.id, content: refused, is_error: true });
        continue;
      }
      const res = await handleMessage({ jsonrpc: "2.0", id: use.id, method: "tools/call", params: { name: use.name, arguments: use.input } }, ctx, tools, (tool, ok) =>
        prisma.actionLog.create({ data: { type: "mcp_call", payload: { tool, ok, client: who.clientName, clientId: who.clientId } } }).then(() => undefined, () => undefined),
      );
      const result = (res?.result ?? null) as { content?: Array<{ text: string }>; isError?: boolean } | null;
      const text = result?.content?.[0]?.text ?? (res?.error?.message ?? "Pas de réponse.");
      const ok = Boolean(result) && !result?.isError;
      // The caller may read the answer (a chain notes the drafts it names, 19/12).
      await input.onResult?.(use.name, text, ok);
      const action: PilotAction = { tool: use.name, ok, args: shortArgs(use.input), ...(ok ? {} : { error: text.slice(0, ACTION_ERROR_MAX) }) };
      actions.push(action);
      await input.onAction?.(action);
      // Long answers are cut: the model needs the gist, and the context stays small.
      results.push({ type: "tool_result", tool_use_id: use.id, content: text.length > 12_000 ? `${text.slice(0, 12_000)}\n… (tronqué)` : text, ...(ok ? {} : { is_error: true }) });
    }
    messages.push({ role: "user", content: results });
  }
  return { status: "incomplete", report: "", actions, error: "Nombre de tours maximal atteint sans rapport." };
}
