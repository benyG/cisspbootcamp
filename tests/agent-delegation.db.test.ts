import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * The team's chain on a real MySQL database (CI runs it after the migrations,
 * with INTEGRATION_DB=1): one EBOS mission, from its arrival to its delivery,
 * with a piece sent back once, a video ordered by the writer, and EBOS
 * sending the mission back. Only Claude is replaced: each fake run does what
 * the agent would do with its tools. No AI call, no cost, nothing sent.
 */
const enabled = process.env.INTEGRATION_DB === "1";

type Run = { mode: string; context?: string; as?: { clientId: string } };
const fake = vi.hoisted(() => ({ run: null as null | ((input: unknown) => Promise<string>), verdicts: [] as boolean[] }));
vi.mock("@/lib/pilot/agent", () => ({
  runPilotAgent: vi.fn(async (input: unknown) => ({ status: "done", report: await fake.run!(input), actions: [], error: null })),
}));
vi.mock("@/lib/mcp/validator", () => ({
  reviewContent: vi.fn(async () => {
    const approved = fake.verdicts.shift() ?? true;
    return { ok: true, verdict: { approved, reason: approved ? "Les sept points sont vérifiés." : "Un appel à l’action et un lien : il manque le lien.", points: [{ key: "cta", ok: approved, why: approved ? "Lien présent." : "Pas de lien." }] } };
  }),
}));

describe.skipIf(!enabled)("la chaîne de l’équipe sur base réelle", async () => {
  const { prisma } = await import("@/lib/db");
  const { wakeTeam } = await import("@/lib/agents/wake-server");
  const subs = await import("@/lib/agents/submissions-server");
  const { savePilot, loadPilot } = await import("@/lib/pilot/server");
  const { saveTeamSettings } = await import("@/lib/agents/team-server");
  const { recordVerdict } = await import("@/lib/ebos/missions-server");
  const { DEFAULT_GUARDRAILS } = await import("@/lib/guardrails");
  const { saveGuardrails } = await import("@/lib/guardrails-server");

  const ACTION = "act-test-chain-01";
  const order: string[] = [];
  let postId = 0;
  let videoId = 0;
  const today = () => new Date().toISOString().slice(0, 10);
  const partOf = (assignee: string) => prisma.agentTask.findFirst({ where: { step: "mission", assignee, status: { not: "cancelled" } }, orderBy: { id: "desc" } });
  /** Passes of the cron until nobody has anything to do. */
  const untilQuiet = async (max = 12) => {
    for (let i = 0; i < max; i++) {
      const r = await wakeTeam(new Date());
      if (!r.woken && !r.reviewed) return r;
    }
    throw new Error("the chain does not stop");
  };

  /** What each agent does with its tools, in one run. */
  const agents: Record<string, (input: Run) => Promise<string>> = {
    dispatcher: async () => {
      const mission = await prisma.ebosAction.findUniqueOrThrow({ where: { actionId: ACTION } });
      const parts = await prisma.agentTask.findMany({ where: { ebosActionId: mission.id, status: { not: "cancelled" } } });
      if (!parts.length) {
        const r = await subs.assignPart({ brand: "cissp", mission: ACTION, assignee: "copywriter", title: "Post : décider en manager", brief: "Un cas de décision.", expected: "Un post LinkedIn", day: today(), channel: "linkedin" }, "dispatcher", new Date());
        expect(r).toMatchObject({ ok: true });
        // Asked for before its parts are over, the delivery does not go through.
        expect(await subs.finishMission({ brand: "cissp", mission: ACTION, to: "delivered", note: "Trop tôt" }, new Date())).toMatchObject({ ok: false });
        return "Répartie.";
      }
      const rejected = await prisma.ebosActionEvent.findFirst({ where: { ebosActionId: mission.id, event: "rejected" }, orderBy: { id: "desc" } });
      if (rejected && !(await prisma.agentTask.count({ where: { ebosActionId: mission.id, statusAt: { gt: rejected.at } } }))) {
        expect(await subs.decidePart("dispatcher", parts.find((p) => p.assignee === "copywriter")!.id, { action: "return", reason: "EBOS demande un exemple chiffré." }, new Date())).toMatchObject({ ok: true });
        return "Reprise demandée.";
      }
      // The real deliverable is read before the delivery.
      expect((await subs.readDeliverable(parts.find((p) => p.assignee === "copywriter")!))!.text).toContain("Décider");
      expect(await subs.finishMission({ brand: "cissp", mission: ACTION, to: "delivered", note: "Un post et sa vidéo." }, new Date())).toMatchObject({ ok: true });
      return "Livrée.";
    },
    copywriter: async ({ context }) => {
      expect(context).toContain("Vendre la session de janvier");
      const mine = (await partOf("copywriter"))!;
      if (mine.returns) expect(context).toContain("À REPRENDRE");
      await prisma.marketingPost.update({ where: { id: postId }, data: { text: `Décider, pas réciter. Version ${mine.returns + 1}. https://www.cisspbootcamp.online` } });
      if (!mine.returns) expect(await subs.assignPart({ brand: "cissp", parentId: mine.id, assignee: "videographer", title: "Vidéo du post", brief: "20 secondes.", expected: "Une vidéo", day: today() }, "copywriter", new Date())).toMatchObject({ ok: true });
      expect(await subs.deliverPart("copywriter", mine.id, { kind: "post", id: postId }, new Date())).toMatchObject({ ok: true, status: "submitted" });
      return "Rendu.";
    },
    videographer: async ({ context }) => {
      // It works from the text itself, not from a status.
      expect(context).toContain("Décider, pas réciter");
      expect(await subs.deliverPart("videographer", (await partOf("videographer"))!.id, { kind: "video", id: videoId }, new Date())).toMatchObject({ ok: true });
      return "Rendue.";
    },
  };

  const clean = async () => {
    await prisma.agentTask.deleteMany({});
    await prisma.ebosAction.deleteMany({ where: { actionId: ACTION } });
    await prisma.marketingPost.deleteMany({ where: { code: "test-chain-01" } });
    await prisma.qualityReview.deleteMany({});
    await prisma.actionLog.deleteMany({ where: { type: { in: ["agent_run", "agent_run_started", "agent_task_assigned", "agent_task_moved", "quality_review", "pilot_run"] } } });
    await prisma.pilotRun.deleteMany({});
    await prisma.siteSetting.deleteMany({ where: { key: { in: ["agent-team", "pilot", "agent-run:copywriter", "agent-run:videographer", "agent-run:strategist", "agent-run:seo-blogger"] } } });
  };

  beforeAll(async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 200 })));
    await clean();
    await saveGuardrails({ ...DEFAULT_GUARDRAILS });
    await subs.saveBoardSettings({ dailyBudgetUsd: 5, maxRunsPerDay: 12, minGapMinutes: 0, fromHourUtc: 0, toHourUtc: 24, maxReturns: 2 });
    postId = (await prisma.marketingPost.create({ data: { channel: "linkedin", angle: "test", code: "test-chain-01", text: "Brouillon", visualBrief: JSON.stringify({ scene: "Une responsable devant un tableau de risques." }) } })).id;
    videoId = (await prisma.marketingAnimation.create({ data: { postId, kind: "cert", format: "portrait", title: "Décider", storyboard: JSON.stringify({ scenes: [{ title: "Décider" }] }), status: "ready", blobPathname: "motion/test.mp4" } })).id;
    await prisma.ebosAction.create({ data: { actionId: ACTION, planId: "plan-test", brandId: "cissp", objectiveId: "obj", title: "Vendre la session de janvier", dueOn: today(), content: { brief: "Remplir la session.", deliverable: "Un post et sa vidéo", facts: [], due_on: today() }, approvalRef: "test", approvedOn: today() } });
    fake.run = async (input) => {
      const id = (input as Run).as?.clientId.replace("agent:", "") ?? "dispatcher";
      order.push(id);
      return agents[id]!(input as Run);
    };
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    await clean();
  });

  it("agents arrêtés, puis arrêt général : la mission attend, rien ne tourne", async () => {
    await savePilot({ ...(await loadPilot()), mode: "off" });
    expect((await wakeTeam(new Date())).held).toMatchObject({ dispatcher: expect.stringContaining("arrêté") });
    await savePilot({ ...(await loadPilot()), mode: "on" });
    for (const id of ["copywriter", "videographer"] as const) await saveTeamSettings(id, { mode: "on", brief: "" });
    await saveGuardrails({ ...DEFAULT_GUARDRAILS, stopped: true, stoppedAt: new Date().toISOString() });
    expect((await wakeTeam(new Date())).state).toBe("stopped");
    expect(order).toEqual([]);
    await saveGuardrails({ ...DEFAULT_GUARDRAILS });
  });

  it("remise en marche : la mission reçue entre-temps va seule jusqu’à sa livraison", async () => {
    // The post is sent back once; the corrected post and the video pass.
    fake.verdicts = [false, true, true];
    await untilQuiet();
    expect(order[0]).toBe("dispatcher");
    expect(order.at(-1)).toBe("dispatcher");
    expect(order.filter((a) => a === "copywriter")).toHaveLength(2);
    expect(order.filter((a) => a === "videographer")).toHaveLength(1);
    const post = (await partOf("copywriter"))!;
    expect(post).toMatchObject({ status: "done", returns: 1 });
    expect((post.history as Array<{ event: string }>).map((h) => h.event)).toEqual(expect.arrayContaining(["Prise en charge", "Rendue", "À reprendre (Relecture)", "Validée (Relecture)"].map((e) => expect.stringContaining(e.split(" (")[0]!))));
    expect((await prisma.ebosAction.findUniqueOrThrow({ where: { actionId: ACTION } })).status).toBe("delivered");
    // EBOS reads what was made, by reference.
    const events = await prisma.ebosActionEvent.findMany({ where: { ebosAction: { actionId: ACTION }, kind: { not: null } } });
    expect(events.map((e) => e.ref)).toEqual(expect.arrayContaining([`marketing_post:${postId}`, `marketing_animation:${videoId}`]));
  });

  it("EBOS la renvoie avec sa raison : le Dispatcher est réveillé, la partie reprise, la mission rendue de nouveau", async () => {
    order.length = 0;
    fake.verdicts = [];
    expect(await recordVerdict({ actionId: ACTION, brandId: "cissp", verdict: "rejected", decisionRef: "dec-1", reason: "Il manque un exemple chiffré." })).toMatchObject({ ok: true, reopened: true });
    await untilQuiet();
    expect(order).toEqual(["dispatcher", "copywriter", "dispatcher"]);
    expect((await prisma.ebosAction.findUniqueOrThrow({ where: { actionId: ACTION } })).status).toBe("delivered");
  });
});
