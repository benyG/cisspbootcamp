import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Delegation on a real MySQL database (CI runs it after the migrations, with
 * INTEGRATION_DB=1). The model is replaced by a fake run that records which
 * agent identity ran each step: no AI call, no cost.
 */
const enabled = process.env.INTEGRATION_DB === "1";

describe.skipIf(!enabled)("délégation sur base réelle", async () => {
  const { prisma } = await import("@/lib/db");
  const { advanceChain, cancelChain, startChain } = await import("@/lib/agents/delegation-server");
  const { saveTeamSettings } = await import("@/lib/agents/team-server");
  const calls: Array<{ clientId: string; mode: string; brief: string }> = [];
  let failNext = 0;
  const fakeRun = (async (input: { mode: string; brief: string; as?: { clientId: string; guard?: (t: string, a: unknown) => string | null }; onResult?: (t: string, text: string, ok: boolean) => void }) => {
    calls.push({ clientId: input.as!.clientId, mode: input.mode, brief: input.brief });
    if (failNext > 0) {
      failNext--;
      return { status: "failed", report: "", actions: [], error: "panne simulée" };
    }
    if (input.as!.clientId === "agent:copywriter") {
      expect(input.as!.guard!("blog_posts", { site: "ia" })).toMatch(/seulement/);
      input.onResult?.("generate_posts", JSON.stringify({ brouillons: [{ postId: 901 }] }), true);
    }
    const report = input.as!.clientId === "agent:dispatcher" ? "Verdict : conforme\nRien publié." : `Rapport de ${input.as!.clientId}`;
    return { status: "done", report, actions: [] };
  }) as never;
  let missionId = 0;

  beforeAll(async () => {
    await prisma.agentTask.deleteMany({});
    for (const id of ["strategist", "copywriter"] as const) await saveTeamSettings(id, { mode: "trial", brief: "", hourUtc: 9, weekday: "" });
    const m = await prisma.ebosAction.create({ data: { actionId: "act-test-delegation-01", planId: "plan-test", brandId: "cissp", objectiveId: "obj", title: "Mission de test", dueOn: "2026-12-31", content: {}, approvalRef: "test", approvedOn: "2026-12-19" } });
    missionId = m.id;
  });
  afterAll(async () => {
    await prisma.agentTask.deleteMany({});
    await prisma.ebosAction.deleteMany({ where: { actionId: "act-test-delegation-01" } });
  });

  it("CISSP : Dispatcher → Strategist → Copywriter → contrôle, identités distinctes, compte rendu EBOS", async () => {
    const s = await startChain({ brand: "cissp", objective: "Trouver l'opportunité la plus utile pour la prochaine cohorte", mode: "prepare", ebosActionId: missionId }, "ben");
    expect(s.ok).toBe(true);
    const rootId = (s as { rootId: number }).rootId;
    expect(await startChain({ brand: "cissp", objective: "Une deuxième chaîne en même temps", mode: "read" }, "ben")).toMatchObject({ ok: false });

    failNext = 1;
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("failed");
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("advanced");
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("advanced");
    const end = await advanceChain(rootId, new Date(), { run: fakeRun });
    expect(end.outcome).toBe("complete");
    expect(end.message).toMatch(/Compte rendu déposé/);

    expect(calls.map((c) => c.clientId)).toEqual(["agent:strategist", "agent:strategist", "agent:copywriter", "agent:dispatcher"]);
    expect(calls[2]!.brief).toMatch(/<<<RAPPORT ANALYZE\nRapport de agent:strategist/);
    const tasks = await prisma.agentTask.findMany({ where: { parentId: rootId }, orderBy: { id: "asc" } });
    expect(tasks.map((t) => `${t.step}:${t.assignee}:${t.assignedBy}:${t.status}`)).toEqual(["analyze:strategist:dispatcher:done", "communicate:copywriter:dispatcher:done", "control:dispatcher:dispatcher:done"]);
    expect(tasks[0]!.attempts).toBe(2);
    expect(tasks.every((t) => t.receivedAt && t.finishedAt && t.runLogId)).toBe(true);
    expect(tasks[1]!.deliverables).toEqual([{ kind: "post", id: 901 }]);
    const events = await prisma.ebosActionEvent.findMany({ where: { ebosActionId: missionId } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ event: "deliverable", kind: "report", ref: `chain:${rootId}`, actor: "Dispatcher" });
    expect((await prisma.ebosAction.findUnique({ where: { id: missionId } }))!.verdict).toBe("pending");
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("complete");
    expect(await prisma.agentTask.count({ where: { parentId: rootId } })).toBe(3);
  });

  it("IA : chaîne distincte ; une mission CISSP est refusée ; agent arrêté = étape bloquée", async () => {
    expect(await startChain({ brand: "ia", objective: "Préparer une communication pour les dirigeants", mode: "read", ebosActionId: missionId }, "ben")).toMatchObject({ ok: false });
    const s = await startChain({ brand: "ia", objective: "Préparer une communication pour les dirigeants", mode: "read" }, "ben");
    expect(s.ok).toBe(true);
    const rootId = (s as { rootId: number }).rootId;
    await saveTeamSettings("strategist", { mode: "off", brief: "", hourUtc: 9, weekday: "" });
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("blocked");
    await saveTeamSettings("strategist", { mode: "trial", brief: "", hourUtc: 9, weekday: "" });
    calls.length = 0;
    expect((await advanceChain(rootId, new Date(), { run: fakeRun })).outcome).toBe("advanced");
    expect(calls[0]).toMatchObject({ clientId: "agent:strategist", mode: "trial" });
    expect(calls[0]!.brief).toMatch(/Bâtisseur IA \(ia\) uniquement/);
    expect(await cancelChain(rootId)).toBe(true);
    expect((await prisma.agentTask.findUnique({ where: { id: rootId } }))!.status).toBe("cancelled");
  });
});
