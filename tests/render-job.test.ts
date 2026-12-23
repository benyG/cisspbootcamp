import { describe, expect, it, vi } from "vitest";

/**
 * A render the app cannot launch itself (23/12: its GitHub token reads the
 * workflow but may not launch it): the same job for a runner that can, and a
 * health check that tells the two apart.
 */
vi.mock("@/lib/db", () => ({ prisma: {} }));

const { renderJobInputs, verifyRenderToken, RENDER_TOKEN_MINUTES } = await import("@/lib/marketing/motion/server");
const { RENDER_PROBE_REF, renderDispatchVerdict } = await import("@/lib/health/checks");

describe("render job for a runner", () => {
  it("is the workflow and its inputs: a signed page for this animation only, valid 45 minutes", () => {
    const now = new Date("2026-12-23T05:00:00Z");
    const job = renderJobInputs(10, now);
    expect(job.workflow).toBe("render-animation.yml");
    expect(job.inputs.animation_id).toBe("10");
    expect(job.expiresAt).toBe("2026-12-23T05:45:00.000Z");
    const url = new URL(job.inputs.render_url);
    expect(url.pathname).toBe("/rendu/animation/10");
    const token = url.searchParams.get("t");
    expect(verifyRenderToken(10, token, now)).toBe(true);
    expect(verifyRenderToken(11, token, now)).toBe(false);
    expect(verifyRenderToken(10, token, new Date(now.getTime() + (RENDER_TOKEN_MINUTES + 1) * 60_000))).toBe(false);
  });
});

describe("render token health", () => {
  it("is ok only when GitHub would let the token launch the workflow (422 on a branch that does not exist)", () => {
    expect(RENDER_PROBE_REF).toMatch(/never-a-branch/);
    expect(renderDispatchVerdict(422, "benyG/cisspbootcamp", []).status).toBe("ok");
    for (const s of [401, 403, 404]) expect(renderDispatchVerdict(s, "benyG/cisspbootcamp", ["x"])).toMatchObject({ status: "fail", fix: ["x"] });
    expect(renderDispatchVerdict(0, "benyG/cisspbootcamp", []).status).toBe("warn");
  });
});
