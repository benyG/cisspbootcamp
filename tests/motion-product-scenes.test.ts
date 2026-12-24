import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { builtinBrandKit } from "@/lib/brand-kit/builtin";
import { brandKitSchema } from "@/lib/brand-kit/schema";
import { externalRules, externalSceneTypes } from "@/lib/marketing/motion/ai";
import { type MotionKit, drawCarouselPage, drawFrame, sceneGrounds } from "@/lib/marketing/motion/draw";
import { brandWorld, motionKitFromBrand } from "@/lib/marketing/motion/kit";
import { PRODUCT_SCENE_TYPES } from "@/lib/marketing/motion/product-scenes";
import { MOTION_FORMATS, type RawScene, SCENE_TYPES, type Storyboard, hasProductScene, normalizeScene, normalizeStoryboard, storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";
import { acceptedType, kitAssetUrl } from "@/lib/production/assets";
import { motionProfileSchema } from "@/lib/production/motion-profile";

import { recordingCtx } from "./helpers/recording-ctx";

/**
 * The product scenes and the brand world (CTFFactory pilot, validated by Ben
 * on 15/12): grounds per scene, a logo per ground, the mascot, the footer
 * without signature, twelve product scenes. The kit is canonical
 * (brand-kit.v1); what the engine adds comes from the motion profile beside
 * it. Synthetic files only (fake URLs).
 */
const world = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.world.synthetic.json", "utf8")));
const plain = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")));
const profile = motionProfileSchema.parse(JSON.parse(readFileSync("tests/fixtures/motion-profiles/ctffactory.synthetic.json", "utf8")));

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });

const PRODUCT_RAW: RawScene[] = [
  raw({ type: "fan", title: "One platform, three ways to use it.", items: ["Incident labs", "Spring CTF", "SOC assessment"], rows: ["Training", "Competition", "Assessment"], caption: "One investigation", label: "Ready to run" }),
  raw({ type: "graph", title: "From one brief, a connected scenario.", label: "AI composer", items: ["Incident SIEM", "Altered status report", "Beacon capture", "Containment evidence"], caption: "Every node has a role." }),
  raw({ type: "topology", title: "A real network, deployed for the event.", items: ["Attacker", "VPN gateway", "Pivot box", "Internal host"], label: "Flag validator" }),
  raw({ type: "terminal", title: "Players hack. The platform scores.", items: ["nmap -sV target", "curl target/.git/HEAD", "cat notes"], rows: ["ssh open", "ref: refs/heads/main", ""], label: "CTF{incident_response}" }),
  raw({ type: "scoreboard", title: "Your event, live on the big screen.", items: ["Team Kestrel", "Blue Owls", "Null Pointers", "Root Cause"] }),
  raw({ type: "story", title: "Every exercise tells a story.", text: "A regional provider spots unusual outbound traffic during a busy night shift.", items: ["Operations director", "Systems administrator", "Station lead"], rows: ["A booby-trapped image reaches the station", "A hidden payload stages data", "Containment on the edge firewall"] }),
  raw({ type: "lesson", title: "Learn it. Then prove it.", heading: "Steganography in image carriers", label: "Digital forensics", items: ["Spot the anomaly", "Extract with a script", "Find the flag"] }),
  raw({ type: "badge", title: "Blue-team forensics", label: "Practitioner", caption: "Open Badges, aligned with recognised frameworks" }),
  raw({ type: "levels", title: "From first flag to insane.", items: ["Easy", "Medium", "Hard", "Insane"], answer: 3 }),
  raw({ type: "categories", title: "Every skill, one catalogue.", items: ["Web", "Forensics", "OSINT", "Pwn", "Crypto", "Cloud", "Reverse", "Network"] }),
  raw({ type: "split", title: "You set it up in minutes.", text: "They play for real.", label: "Organizer", heading: "Player", items: ["Challenges ready", "Invites sent"], rows: ["submit CTF{...}", "accepted"] }),
  raw({ type: "outro", text: "Create. Train. Assess. Compete." }),
];
const HOOK = raw({ type: "hook", text: "Your cybersecurity exercises. Without the complexity.", keyword: "Without the complexity" });
const CTA = raw({ type: "cta", text: "Shall I build your first exercise?", button: "Start building for free", url: "ctffactory.example.test" });

/** Storyboards of up to 10 plans covering every product scene, with the hook and the call to action. */
function boards(): Storyboard[] {
  const chunks = [PRODUCT_RAW.slice(0, 4), PRODUCT_RAW.slice(4, 8), PRODUCT_RAW.slice(8, 12)];
  return chunks.map((scenes, i) => {
    const s = normalizeStoryboard([HOOK, ...scenes.map((x) => ({ ...x, seconds: 3 }))], "ctffactory.example.test", { text: CTA.text, button: CTA.button });
    if (!s) throw new Error(`board ${i} invalid`);
    return { ...s, seed: 101 + i * 7 };
  });
}

const img = (width: number, height: number) => ({ source: {} as CanvasImageSource, width, height });

function worldKit(): MotionKit {
  const k = motionKitFromBrand(world, { external: true, profile });
  return { ...k, logos: { dark: img(400, 100), light: img(401, 100) }, mascot: img(1024, 1536) };
}

function record(kit: MotionKit, storyboard: Storyboard, format: keyof typeof MOTION_FORMATS) {
  const { width, height } = MOTION_FORMATS[format];
  const r = recordingCtx(width, height);
  for (let t = 0; t <= totalSeconds(storyboard); t += 0.4) drawFrame(r.ctx, storyboard, kit, width, height, t);
  storyboard.scenes.forEach((_, i) => drawCarouselPage(r.ctx, storyboard, kit, width, height, i));
  return r;
}

describe("motion profile (world)", () => {
  it("turns the canonical kit and the profile into a world: grounds, roles, logos per ground, mascot, no signature", () => {
    const w = brandWorld(world, profile)!;
    expect(Object.keys(w.grounds).sort()).toEqual(["dark", "light", "night", "story"]);
    expect(w.order).toEqual(["dark", "light", "night", "story"]);
    expect(w.grounds.dark!.night).toBe("#0C2A1C");
    expect(w.grounds.dark!.green).toBe("#0AFF63");
    expect(w.grounds.light!.night).toBe("#FFFFFF");
    expect(w.grounds.story!.night).toBe("#0D0A18");
    expect(w.roles.ai).toBe("#A78BFA");
    expect(w.logoUrls).toEqual({ dark: "https://brand.example.test/ctffactory/logo-small-light-text.png", light: "https://brand.example.test/ctffactory/logo-small-dark-text.png" });
    expect(w.mascotUrl).toBe("https://brand.example.test/ctffactory/mascot.png");
    expect(w.signature).toBe(false);
    expect(w.scenes).toEqual([...PRODUCT_SCENE_TYPES]);
  });

  it("gives no world without a profile, nor to this platform's brands", () => {
    expect(brandWorld(world)).toBeNull();
    expect(brandWorld(plain, null)).toBeNull();
    expect(brandWorld(builtinBrandKit("cert"))).toBeNull();
    expect(brandWorld(builtinBrandKit("ia"))).toBeNull();
    expect("world" in motionKitFromBrand(builtinBrandKit("cert"), {})).toBe(false);
  });

  it("refuses an unknown scene, ground, role or mascot format, and keeps the kit canonical", () => {
    const bad = (patch: Record<string, unknown>) => motionProfileSchema.safeParse({ ...profile, ...patch }).success;
    expect(bad({})).toBe(true);
    expect(bad({ scenes: ["domains"] })).toBe(false);
    expect(bad({ grounds: ["neon"] })).toBe(false);
    expect(bad({ mascot: { url: "https://brand.example.test/m.svg", format: "svg" } })).toBe(false);
    expect(bad({ mascot: { url: "http://brand.example.test/m.png", format: "png" } })).toBe(false);
    expect(bad({ footer_signature: "no" })).toBe(false);
    expect(bad({ roles: { glow: "#00FF00" } })).toBe(false);
    expect(bad({ extra: true })).toBe(false);
    // The engine's extensions never go inside the kit: brand-kit.v1 refuses them.
    expect(brandKitSchema.safeParse({ ...world, motion: { scenes: ["fan"] } }).success).toBe(false);
    expect(brandKitSchema.safeParse({ ...world, mascot: profile.mascot }).success).toBe(false);
  });
});

describe("product scenes in the storyboard", () => {
  it("normalises every product scene, clipped to its limits", () => {
    for (const r of PRODUCT_RAW) {
      const scene = normalizeScene(r, "ctffactory.example.test");
      expect(scene?.type, r.type).toBe(r.type);
    }
    const levels = normalizeScene(raw({ type: "levels", title: "Levels", items: ["Easy", "Hard", "Insane"], answer: 9 }), "x")!;
    expect(levels).toMatchObject({ answer: 3 });
    const terminal = normalizeScene(raw({ type: "terminal", title: "T", items: ["a", "b", "c"], rows: ["x"], label: "CTF{flag}" }), "x")!;
    expect(terminal).toMatchObject({ rows: ["x", "", ""] });
  });

  it("drops a product scene that lacks what it shows", () => {
    expect(normalizeScene(raw({ type: "fan", title: "T", items: ["one"], rows: ["Training"] }), "x")).toBeNull();
    expect(normalizeScene(raw({ type: "topology", title: "T", items: ["a", "b", "c"] }), "x")).toBeNull();
    expect(normalizeScene(raw({ type: "outro", text: "" }), "x")).toBeNull();
    expect(normalizeScene(raw({ type: "story", title: "T", text: "x", items: ["a"], rows: ["b", "c"] }), "x")).toBeNull();
  });

  it("keeps the platform's own scene list unchanged (the builtin prompt never offers them)", () => {
    for (const t of PRODUCT_SCENE_TYPES) expect(Object.keys(SCENE_TYPES)).not.toContain(t);
    for (const b of boards()) expect(hasProductScene(b)).toBe(true);
    expect(storyboardSchema.safeParse(boards()[0]).success).toBe(true);
  });
});

describe("writing for a brand with product scenes", () => {
  it("offers a brand the product scenes its profile lists, and only those", () => {
    expect(externalSceneTypes(profile)).toEqual(expect.arrayContaining([...PRODUCT_SCENE_TYPES, "hook", "cta"]));
    expect(externalSceneTypes(null)).not.toContain("fan");
    const rules = externalRules(world, profile);
    expect(rules).toContain("- terminal :");
    expect(rules).toContain("Aucun chiffre dans les scènes terminal, topology, scoreboard et story");
    expect(externalRules(world)).not.toContain("- terminal :");
    const one = { ...profile, scenes: ["badge" as const] };
    expect(externalRules(world, one)).toContain("- badge :");
    expect(externalRules(world, one)).not.toContain("- fan :");
  });
});

describe("grounds per scene", () => {
  it("puts each scene on a ground the brand allows, never twice the same in a row when there is a choice, the story on its stage", () => {
    const w = brandWorld(world, profile)!;
    for (const b of boards()) {
      const g = sceneGrounds(b, w);
      expect(g).toHaveLength(b.scenes.length);
      b.scenes.forEach((s, i) => {
        if (s.type === "story") expect(g[i]).toBe("story");
        if (s.type === "lesson" || s.type === "split") expect(g[i]).toBe("light");
      });
      for (let i = 1; i < g.length; i++) {
        const t = b.scenes[i]!.type;
        if (t !== "story" && t !== "lesson" && t !== "split") expect(g[i], `${i} ${t}`).not.toBe(g[i - 1]);
      }
      expect(sceneGrounds(b, w)).toEqual(g);
    }
  });

  it("varies the alternation with the seed, and keeps to the grounds the kit lists", () => {
    const w = brandWorld(world, profile)!;
    const b = boards()[1]!;
    const seen = new Set([0, 1, 2, 3, 4, 5].map((k) => sceneGrounds({ ...b, seed: 500 + k * 13 }, w).join(",")));
    expect(seen.size).toBeGreaterThan(1);
    const dark = brandWorld(world, { ...profile, grounds: ["dark", "night"] })!;
    for (const g of sceneGrounds({ ...b }, dark)) expect(["dark", "night"]).toContain(g);
  });
});

describe("drawing a brand world", () => {
  it("draws every product scene in the four formats (16:9 included, rapport piste 5) without error, with the kit's colours only", () => {
    const kit = worldKit();
    for (const b of boards()) {
      for (const format of ["vertical", "square", "portrait", "landscape"] as const) {
        const r = record(kit, b, format);
        const log = JSON.stringify(r.log).toLowerCase();
        expect(log).toContain("#0c2a1c");
        for (const c of ["#071a33", "#17b890", "rgba(23,184,144,"]) expect(log, c).not.toContain(c);
      }
    }
  });

  it("draws the site but never the signature text when the footer has no signature, and the mascot in the closing scenes", () => {
    const kit = worldKit();
    const b = boards()[2]!;
    const r = record(kit, b, "vertical");
    const texts = r.log.filter((op) => Array.isArray(op) && op[0] === "fillText").map((op) => (op as unknown[])[1]);
    expect(texts).toContain(kit.domain);
    expect(texts).not.toContain(world.signature);
    // The mascot (1024 × 1536) is drawn as it is: positive width and height, never flipped.
    const mascot = r.log.filter((op) => Array.isArray(op) && op[0] === "drawImage" && (op as number[])[4] > 0 && Math.abs((op as number[])[4]! / (op as number[])[5]! - 1024 / 1536) < 0.01);
    expect(mascot.length).toBeGreaterThan(0);
    for (const op of r.log) if (Array.isArray(op) && op[0] === "scale") expect((op as number[])[1]).toBeGreaterThan(0);
  });

  it("keeps a real mission's texts whole, and shows the address when a long signature takes the footer", () => {
    const base = worldKit();
    const kit = { ...base, domain: "ctffactory.example.test/ctf/new", signature: "CTFFactory — Services ExamBoot inc. ".repeat(3).trim(), world: { ...base.world!, signature: true } };
    const b = normalizeStoryboard([
      HOOK,
      raw({ type: "fan", seconds: 5, title: "Choose your exercise format", items: ["Web challenge", "Crypto challenge", "Forensics challenge"], rows: ["Training", "Competition", "Assessment"], caption: "Standalone or connected, multi-step scenarios" }),
      raw({ type: "story", seconds: 6, title: "Scenario Builder (AI)", text: "A coherent fictional world with connected systems, characters and clues.", items: ["Incident responder", "Threat hunter"], rows: ["Read the suspicious message", "Follow the clue to a connected system", "Explain how the intrusion happened"] }),
      { ...CTA, url: "ctffactory.example.test/ctf/new" },
    ], "ctffactory.example.test/ctf/new", { text: CTA.text, button: CTA.button })!;
    for (const format of ["vertical", "square", "portrait", "landscape"] as const) {
      const texts = record(kit, { ...b, seed: 7 }, format).log.filter((op) => Array.isArray(op) && op[0] === "fillText").map((op) => String((op as unknown[])[1]));
      expect(texts.filter((t) => t.endsWith("…")), format).toEqual([]);
      expect(texts, format).toContain("ctffactory.example.test/ctf/new");
      expect(texts, format).toContain("Follow the clue to a connected system");
    }
  });

  it("draws without a mascot or logos loaded (the files are optional)", () => {
    const kit = motionKitFromBrand(world, { external: true, profile });
    for (const b of boards()) expect(() => record(kit, b, "vertical")).not.toThrow();
  });
});

describe("brand files of a world", () => {
  it("relays the mascot, the logo of each ground and the mono face, of their own types", () => {
    expect(kitAssetUrl(world, "mascot", profile)).toBe("https://brand.example.test/ctffactory/mascot.png");
    expect(kitAssetUrl(world, "logo_dark", profile)).toBe("https://brand.example.test/ctffactory/logo-small-light-text.png");
    expect(kitAssetUrl(world, "logo_light", profile)).toBe("https://brand.example.test/ctffactory/logo-small-dark-text.png");
    expect(kitAssetUrl(world, "mono")).toBe("https://fonts.example.test/jetbrains-mono-400.woff2");
    expect(kitAssetUrl(world, "mascot")).toBeNull();
    expect(kitAssetUrl(plain, "logo_light")).toBeNull();
    expect(acceptedType("mascot", "image/png")).toBe(true);
    expect(acceptedType("mascot", "image/svg+xml")).toBe(false);
    expect(acceptedType("mono", "font/woff2")).toBe(true);
  });
});

describe("the studio's subtitles in a brand's own face (rapport piste 5)", () => {
  const line = "Your exercises, without the complexity.";
  const voiced = () => {
    const b = boards()[0]!;
    return { ...b, subtitles: true, voice: { pathname: "", seconds: 3, lines: b.scenes.map((_, i) => (i === 0 ? { pathname: "v0.mp3", seconds: 3 } : null)) }, scenes: b.scenes.map((s, i) => ({ ...s, audio: { line: i === 0 ? line : "", silence: i !== 0 } })) } as Storyboard;
  };

  it("burns the words heard into a band, in the brand's face, in 16:9 too", () => {
    for (const format of ["vertical", "landscape"] as const) {
      const log = JSON.stringify(record(worldKit(), voiced(), format).log);
      expect(log, format).toContain("Your exercises,");
      expect(log.toLowerCase()).not.toContain("inter tight");
    }
  });

  it("shows none on a mission's video, which has no voice (#193)", () => {
    const log = JSON.stringify(record(worldKit(), { ...voiced(), noVoice: true }, "vertical").log);
    expect(log).not.toContain("Your exercises,");
  });
});
