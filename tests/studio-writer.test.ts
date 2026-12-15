import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));

import { writeText } from "@/lib/ai/writer";
import { parseTreatments, stagingRules, writeStoryboard } from "@/lib/marketing/motion/ai";

/**
 * Rapport studio vidéo, piste 1 : every production goes through the staging
 * writer (idea of staging, the voice's line on each plan, filmed plans when
 * footage is allowed), never through the old « no people, no voice » rules.
 */
const scene = (over: Record<string, unknown>) => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", cells: [], trend: "up", answer: 0, shot: "", action: "", reveal: "", cut: "", voice: "", silence: false, transition: "", ...over });

const ANSWER = JSON.stringify({
  treatments: [
    {
      title: "La pièce manquante",
      treatment: "Un silence sur l'oubli, puis l'outil qui le repère.",
      tone: "chaleureux",
      music: "calme",
      scenes: [
        scene({ type: "shot", seconds: 2, caption: "Tout est joint.", shot: "[Static shot] A woman reads an email", cut: "reaction", silence: true }),
        scene({ type: "hook", seconds: 3, text: "Et si rien n'était joint ?", keyword: "rien", voice: "Elle croit avoir tout envoyé.", cut: "reveal" }),
        scene({ type: "cta", seconds: 3, text: "Et chez vous, qui vérifie ?", button: "Je teste", voice: "Faites le test." }),
      ],
    },
  ],
});

const input = { kind: "cert" as const, facts: "Cohorte de janvier.", destination: { forModel: "le test", url: "cisspbootcamp.online/test" } };

beforeEach(() => vi.mocked(writeText).mockReset());

describe("writeStoryboard goes through the staging writer", () => {
  it("returns one staged storyboard: concept, voice line per plan, filmed plan kept when footage is allowed", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: ANSWER, provider: "openai", model: "test" });
    const r = await writeStoryboard({ ...input, footage: true, format: "portrait" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.title).toBe("La pièce manquante");
    expect(r.storyboard.concept).toEqual({ treatment: "Un silence sur l'oubli, puis l'outil qui le repère.", tone: "chaleureux" });
    expect(r.storyboard.scenes.map((s) => s.type)).toEqual(["shot", "hook", "cta"]);
    expect(r.storyboard.scenes[1]!.audio).toEqual({ line: "Elle croit avoir tout envoyé.", silence: false });
    const call = vi.mocked(writeText).mock.calls[0]![0];
    expect(call.system).toContain("Tu es réalisateur");
    expect(call.system).toContain("Portrait 4:5");
    expect(call.system).not.toMatch(/pas de personnes|pas de voix off/i);
    expect(call.json?.name).toBe("treatments");
  });

  it("films nothing without footage: the prompt says so, a filmed plan keeps its moment as a line on screen", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: ANSWER, provider: "openai", model: "test" });
    const r = await writeStoryboard({ ...input, footage: false });
    expect(vi.mocked(writeText).mock.calls[0]![0].prompt).toContain("Pas de plan filmé");
    expect(r.ok && r.storyboard.scenes.map((s) => s.type)).toEqual(["statement", "hook", "cta"]);
    expect(r.ok && r.storyboard.scenes[0]).toMatchObject({ text: "Tout est joint." });
    expect(r.ok && r.storyboard.scenes.every((s) => !s.shot)).toBe(true);
  });

  it("passes the writer's failure on", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: false, kind: "api", error: "Panne." });
    expect(await writeStoryboard(input)).toEqual({ ok: false, error: "Panne." });
  });
});

describe("staging rules", () => {
  it("speak of the format asked, vertical by default", () => {
    expect(stagingRules()).toContain("Vertical 9:16");
    expect(stagingRules("square")).toContain("Carré 1:1");
  });

  it("keep filmed plans when footage is not said (the Studio's treatments)", () => {
    const out = parseTreatments(ANSWER, input);
    expect(out[0]!.storyboard.scenes[0]!.type).toBe("shot");
  });
});
