import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));

import { writeText } from "@/lib/ai/writer";
import { parseTreatments, writeStoryboard } from "@/lib/marketing/motion/ai";

/**
 * The former writer (templates chosen by ChatGPT) writes nothing any more
 * (Ben, 26/12): only the reading of what it wrote stays, for older drafts.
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

describe("writeStoryboard", () => {
  it("never falls back on the former model: without Claude, nothing is written and it is said", async () => {
    const key = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await writeStoryboard(input)).toMatchObject({ ok: false, error: expect.stringContaining("l'ancien modèle n'est plus utilisé") });
    expect(writeText).not.toHaveBeenCalled();
    if (key) process.env.ANTHROPIC_API_KEY = key;
  });
});

describe("a former draft", () => {
  it("keeps its filmed plans when footage is not said, and its moment as a line on screen without footage", () => {
    const out = parseTreatments(ANSWER, input);
    expect(out[0]!.storyboard.scenes[0]!.type).toBe("shot");
    const unfilmed = parseTreatments(ANSWER, { ...input, footage: false })[0]!.storyboard;
    expect(unfilmed.scenes.map((s) => s.type)).toEqual(["statement", "hook", "cta"]);
    expect(unfilmed.scenes.every((s) => !s.shot)).toBe(true);
  });
});

describe("a former draft for another brand (production-mission.v1, #193)", () => {
  const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8"));
  const brand = { kit, profile: null, missionId: "ebos-mission-test-0001" };

  it("drops a scene type the brand may not use", () => {
    const answer = JSON.stringify({ treatments: [{ title: "T", treatment: "x", tone: "", music: "calme", scenes: [scene({ type: "hook", text: "Ready?", keyword: "Ready" }), scene({ type: "domains", title: "CISSP", answer: 3 }), scene({ type: "steps", title: "How", items: ["a", "b", "c"] }), scene({ type: "cta", text: "Try?", button: "Go" })] }] });
    const parsed = parseTreatments(answer, { ...input, footage: false, brand });
    expect(parsed[0]!.storyboard.scenes.map((s) => s.type)).toEqual(["hook", "steps", "cta"]);
  });
});
