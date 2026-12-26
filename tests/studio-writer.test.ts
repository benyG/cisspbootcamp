import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/writer", () => ({ writeText: vi.fn() }));

import { writeText } from "@/lib/ai/writer";
import { parseTreatments, stagingRules, writeStoryboard, writeTreatments } from "@/lib/marketing/motion/ai";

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

/** The former writer, which only the chapters of a long video still use (Ben, 26/12). */
const former = async (i: Parameters<typeof writeStoryboard>[0]) => {
  const r = await writeTreatments({ ...i, count: 1 });
  return r.ok ? { ok: true as const, ...r.treatments[0]! } : r;
};

describe("writeStoryboard", () => {
  it("never falls back on the former model: without Claude, nothing is written and it is said", async () => {
    const key = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await writeStoryboard(input)).toMatchObject({ ok: false, error: expect.stringContaining("l'ancien modèle n'est plus utilisé") });
    expect(writeText).not.toHaveBeenCalled();
    if (key) process.env.ANTHROPIC_API_KEY = key;
  });
});

describe("the staging writer", () => {
  it("returns one staged storyboard: concept, voice line per plan, filmed plan kept when footage is allowed", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: ANSWER, provider: "openai", model: "test" });
    const r = await former({ ...input, footage: true, format: "portrait" });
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
    const r = await former({ ...input, footage: false });
    expect(vi.mocked(writeText).mock.calls[0]![0].prompt).toContain("Pas de plan filmé");
    expect(r.ok && r.storyboard.scenes.map((s) => s.type)).toEqual(["statement", "hook", "cta"]);
    expect(r.ok && r.storyboard.scenes[0]).toMatchObject({ text: "Tout est joint." });
    expect(r.ok && r.storyboard.scenes.every((s) => !s.shot)).toBe(true);
  });

  it("passes the writer's failure on", async () => {
    vi.mocked(writeText).mockResolvedValue({ ok: false, kind: "api", error: "Panne." });
    expect(await former(input)).toEqual({ ok: false, error: "Panne." });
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

describe("the staging writer for another brand (production-mission.v1, #193)", () => {
  const kit = JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8"));
  const brand = { kit, profile: null, missionId: "ebos-mission-test-0001" };

  it("speaks the brand's language, keeps to its own scene types and names none of this platform's offers", () => {
    const rules = stagingRules("portrait", brand);
    expect(rules).toContain("Textes à l'écran en anglais");
    expect(rules).not.toContain("Français, vouvoiement");
    expect(rules).toContain("Types de scène permis pour cette marque");
    expect(rules).toContain(kit.signature);
    expect(rules).toContain("Ne nomme jamais CISSP Bootcamp");
    expect(rules).not.toContain("Une scène product montre une page réelle du site");
  });

  it("drops a scene type the brand may not use, and bills the writing to the mission", async () => {
    const answer = JSON.stringify({ treatments: [{ title: "T", treatment: "x", tone: "", music: "calme", scenes: [scene({ type: "hook", text: "Ready?", keyword: "Ready" }), scene({ type: "domains", title: "CISSP", answer: 3 }), scene({ type: "steps", title: "How", items: ["a", "b", "c"] }), scene({ type: "cta", text: "Try?", button: "Go" })] }] });
    const parsed = parseTreatments(answer, { ...input, footage: false, brand });
    expect(parsed[0]!.storyboard.scenes.map((s) => s.type)).toEqual(["hook", "steps", "cta"]);
    vi.mocked(writeText).mockResolvedValue({ ok: true, text: answer, provider: "openai", model: "test" });
    await former({ ...input, footage: false, brand });
    const call = vi.mocked(writeText).mock.calls[0]![0] as unknown as { attribution?: unknown; json: { schema: { properties: { treatments: { items: { properties: { scenes: { items: { properties: { type: { enum: string[] } } } } } } } } } } };
    expect(call.attribution).toEqual({ brand: "ctffactory", mission: "ebos-mission-test-0001" });
    expect(call.json.schema.properties.treatments.items.properties.scenes.items.properties.type.enum).not.toContain("domains");
  });
});
