import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { iaDomain } from "@/lib/ia-domain";

import { brandKit, headlineParts } from "./brand";
import type { MarketingKind } from "./plan";
import type { Template } from "./templates";

/**
 * The six validated templates (Ben, 13/12/2026), drawn by the app on top of
 * the generated photograph, at any size: the blog cover (1200 × 630) and the
 * posts' formats (portrait, square, story). Each brand keeps its own faces
 * and colours: CISSP Bootcamp in Inter Tight and Inter, night, green
 * #0F8E73, pale mint and white; Bâtisseur IA in Barlow Condensed capitals,
 * Barlow and JetBrains Mono, night, green #17B890, plan blue, the tape
 * yellow and white. satori draws flexboxes only: every box is a flex.
 */

const FONT_DIR = join(process.cwd(), "lib/marketing/fonts");
type Fonts = { interTight: Buffer; inter: Buffer; barlowCondensed: Buffer; barlow: Buffer; mono: Buffer };
let fonts: Promise<Fonts> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all(["inter-tight-800-latin.woff", "inter-600-latin.woff", "barlow-condensed-800-latin.woff", "barlow-600-latin.woff", "jetbrains-mono-600-latin.woff"].map((f) => readFile(join(FONT_DIR, f)))).then(
    ([interTight, inter, barlowCondensed, barlow, mono]) => ({ interTight, inter, barlowCondensed, barlow, mono }),
  ));

const CISSP = { night: "#071A33", green: "#0F8E73", mint: "#DFF8F0", white: "#FFFFFF", muted: "#4B5B6E" };
const IA = { night: "#071A33", green: "#17B890", greenInk: "#0B6E56", plan: "#2F6FB5", tape: "#F5B700", paper: "#F3F5F2", onNight: "#E3EAF1" };

export type TemplateInput = { photo: Uint8Array; photoType: string; width: number; height: number; kind: MarketingKind; template: Template; headline: string; keyword: string; label?: string };

/**
 * Pure: the largest headline size that fits the box in at most four lines,
 * from the average width of a letter (Inter Tight bold ≈ 0.56 em, Barlow
 * Condensed capitals ≈ 0.46 em).
 */
export function fitSize(headline: string, boxWidth: number, boxHeight: number, condensed: boolean): number {
  const chars = Math.max(8, headline.trim().length);
  const em = condensed ? 0.46 : 0.56;
  const lineHeight = condensed ? 0.98 : 1.05;
  let best = 12;
  for (let lines = 1; lines <= 4; lines++) {
    const byWidth = boxWidth / ((chars / lines) * em * 1.08);
    const byHeight = boxHeight / (lines * lineHeight);
    best = Math.max(best, Math.min(byWidth, byHeight));
  }
  return Math.round(best);
}

type Box = { left: number; top: number; width: number; height: number };
const abs = (b: Box) => ({ position: "absolute" as const, left: b.left, top: b.top, width: b.width, height: b.height, display: "flex" as const });

export async function composeTemplate(input: TemplateInput): Promise<Uint8Array> {
  const f = await loadFonts();
  const { width: W, height: H } = input;
  const portrait = H > W * 1.1;
  const u = Math.min(W, H) / 100; // one unit: 1 % of the short side
  const src = `data:${input.photoType};base64,${Buffer.from(input.photo).toString("base64")}`;
  const parts = headlineParts(input.headline, input.keyword);
  const ia = input.kind === "ia";
  const domain = ia ? (iaDomain() ?? "batisseur-ia.com") : "cisspbootcamp.online";
  const signature = brandKit(input.kind).signature;

  const photo = (b: Box, extra: Record<string, unknown> = {}) => (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img src={src} width={b.width} height={b.height} style={{ position: "absolute", left: b.left, top: b.top, width: b.width, height: b.height, objectFit: "cover", ...extra }} />
  );
  /** The headline in a box: CISSP in Inter Tight, Bâtisseur IA in condensed capitals, as large as its box allows. */
  const headline = (boxWidth: number, colour: string, keyColour: string, boxHeight: number) => {
    const size = fitSize(input.headline, boxWidth, boxHeight, ia);
    return (
      <div style={{ display: "flex", flexWrap: "wrap", columnGap: Math.round(size * (ia ? 0.2 : 0.24)), fontFamily: ia ? "Barlow Condensed" : "Inter Tight", fontWeight: 800, fontSize: size, lineHeight: ia ? 0.98 : 1.05, letterSpacing: ia ? "0" : "-0.03em", textTransform: ia ? "uppercase" : "none", color: colour }}>
        {parts.map((p, i) => <span key={i} style={{ color: p.green ? keyColour : colour }}>{p.text}</span>)}
      </div>
    );
  };
  const grid = (line: string, cell: number) => ({ backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`, backgroundSize: `${cell}px ${cell}px` });
  const tape = (text: string, mono: boolean, shadow: boolean) => (
    <div style={{ display: "flex", backgroundColor: IA.tape, color: IA.night, fontFamily: mono ? "JetBrains Mono" : "Barlow Condensed", fontWeight: mono ? 600 : 800, fontSize: Math.round(u * (mono ? 3.4 : 4)), letterSpacing: mono ? "0.08em" : "0.04em", textTransform: "uppercase", padding: `${Math.round(u * 1.8)}px ${Math.round(u * 2.6)}px`, transform: "rotate(-2deg)", ...(shadow ? { boxShadow: `${Math.round(u * 0.7)}px ${Math.round(u * 0.7)}px 0 ${IA.night}` } : {}) }}>{text}</div>
  );
  const pad = Math.round(u * 6);
  let body: React.ReactNode;

  switch (input.template) {
    case "nuit": {
      // A · Panneau nuit: photo and night panel, split by a green rule.
      const split = portrait ? { photo: { left: 0, top: 0, width: W, height: Math.round(H * 0.52) }, panel: { left: 0, top: Math.round(H * 0.52), width: W, height: H - Math.round(H * 0.52) } } : { photo: { left: 0, top: 0, width: Math.round(W * 0.56), height: H }, panel: { left: Math.round(W * 0.56), top: 0, width: W - Math.round(W * 0.56), height: H } };
      const rule = portrait ? { left: 0, top: split.panel.top - Math.round(u), width: W, height: Math.round(u * 1.2) } : { left: split.panel.left - Math.round(u * 0.6), top: 0, width: Math.round(u * 1.2), height: H };
      const inner = split.panel.width - pad * 2;
      body = (
        <>
          {photo(split.photo)}
          <div style={{ ...abs(rule), backgroundColor: CISSP.green }} />
          <div style={{ ...abs({ left: split.panel.left + pad, top: split.panel.top + pad, width: inner, height: split.panel.height - pad * 2 }), flexDirection: "column", justifyContent: "space-between" }}>
            {headline(inner, CISSP.white, CISSP.mint, (split.panel.height - pad * 2) * 0.72)}
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Inter", fontWeight: 600, fontSize: Math.round(u * 3.8), color: CISSP.white }}>
              <span>{signature}</span>
              <span style={{ opacity: 0.7, fontSize: Math.round(u * 3) }}>{domain}</span>
            </div>
          </div>
        </>
      );
      break;
    }
    case "carte": {
      // B · Carte blanche: full photo, a white card with a green edge.
      const cardWidth = Math.round(W * (portrait ? 0.86 : 0.62));
      const inner = cardWidth - Math.round(u * 13);
      body = (
        <>
          {photo({ left: 0, top: 0, width: W, height: H })}
          <div style={{ position: "absolute", left: Math.round(W * 0.05), bottom: Math.round(H * (portrait ? 0.06 : 0.09)), width: cardWidth, display: "flex", flexDirection: "column", backgroundColor: CISSP.white, borderLeft: `${Math.round(u * 2)}px solid ${CISSP.green}`, borderRadius: Math.round(u * 1.6), padding: `${Math.round(u * 5.5)}px ${Math.round(u * 6)}px` }}>
            {headline(inner, CISSP.night, CISSP.green, H * (portrait ? 0.3 : 0.42))}
            <div style={{ display: "flex", marginTop: Math.round(u * 3), fontFamily: "Inter", fontWeight: 600, fontSize: Math.round(u * 3.3), color: CISSP.night }}>
              <span>{signature}</span>
              <span style={{ color: CISSP.green, margin: `0 ${Math.round(u * 1.4)}px` }}>·</span>
              <span style={{ color: CISSP.muted }}>{domain}</span>
            </div>
          </div>
        </>
      );
      break;
    }
    case "clair": {
      // C · Fond vert clair: mint ground, the photo framed, night headline.
      const photoBox = portrait ? { left: pad, top: pad, width: W - pad * 2, height: Math.round(H * 0.5) } : { left: Math.round(W * 0.52), top: Math.round(H * 0.08), width: Math.round(W * 0.44), height: Math.round(H * 0.84) };
      const text = portrait ? { left: pad, top: photoBox.top + photoBox.height + pad, width: W - pad * 2, height: H - (photoBox.top + photoBox.height + pad) - pad } : { left: Math.round(W * 0.05), top: Math.round(H * 0.12), width: Math.round(W * 0.43), height: Math.round(H * 0.76) };
      body = (
        <>
          <div style={{ ...abs({ left: 0, top: 0, width: W, height: H }), backgroundColor: CISSP.mint }} />
          {photo(photoBox, { borderRadius: Math.round(u * 3) })}
          <div style={{ ...abs(text), flexDirection: "column", justifyContent: "space-between" }}>
            <div style={{ display: "flex", width: Math.round(u * 16), height: Math.round(u * 1.6), backgroundColor: CISSP.green }} />
            {headline(text.width, CISSP.night, CISSP.green, text.height * 0.66)}
            <span style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: Math.round(u * 3.6), color: CISSP.night }}>{signature}</span>
          </div>
        </>
      );
      break;
    }
    case "plan": {
      // A · Plan de nuit: night blueprint, tape label, the photo framed in plan blue.
      const photoBox = portrait ? { left: pad, top: Math.round(H * 0.5), width: W - pad * 2, height: Math.round(H * 0.38) } : { left: Math.round(W * 0.62), top: Math.round(H * 0.12), width: Math.round(W * 0.34), height: Math.round(H * 0.76) };
      const textWidth = portrait ? W - pad * 2 : Math.round(W * 0.52);
      body = (
        <>
          <div style={{ ...abs({ left: 0, top: 0, width: W, height: H }), backgroundColor: IA.night, ...grid("rgba(47,111,181,0.22)", Math.round(u * 7.5)) }} />
          <div style={{ position: "absolute", left: pad, top: Math.round(H * (portrait ? 0.06 : 0.09)), display: "flex" }}>{tape(input.label ?? "Bâtisseur IA", true, false)}</div>
          <div style={{ position: "absolute", left: pad, top: Math.round(H * (portrait ? 0.15 : 0.27)), width: textWidth, display: "flex" }}>{headline(textWidth, "#FFFFFF", IA.green, H * (portrait ? 0.3 : 0.52))}</div>
          {photo(photoBox, { border: `${Math.round(u * 1)}px solid ${IA.plan}` })}
          <span style={{ position: "absolute", left: pad, bottom: Math.round(H * (portrait ? 0.04 : 0.08)), display: "flex", fontFamily: "Barlow", fontWeight: 600, fontSize: Math.round(u * 3.4), color: IA.onNight }}>{`${signature} · ${domain}`}</span>
        </>
      );
      break;
    }
    case "fiche": {
      // B · Fiche de plan: paper blueprint, plan-blue label, the tape with the domain.
      const photoBox = portrait ? { left: 0, top: 0, width: W, height: Math.round(H * 0.45) } : { left: Math.round(W * 0.58), top: 0, width: W - Math.round(W * 0.58), height: H };
      const textTop = portrait ? photoBox.height + pad : Math.round(H * 0.12);
      const textWidth = portrait ? W - pad * 2 : Math.round(W * 0.5);
      body = (
        <>
          <div style={{ ...abs({ left: 0, top: 0, width: W, height: H }), backgroundColor: IA.paper, ...grid("rgba(47,111,181,0.10)", Math.round(u * 7.5)) }} />
          {photo(photoBox)}
          <div style={{ position: "absolute", left: pad, top: textTop, width: textWidth, display: "flex", flexDirection: "column" }}>
            <span style={{ display: "flex", fontFamily: "JetBrains Mono", fontWeight: 600, fontSize: Math.round(u * 3.4), letterSpacing: "0.08em", textTransform: "uppercase", color: IA.plan, marginBottom: Math.round(u * 3) }}>{input.label ?? signature}</span>
            {headline(textWidth, IA.night, IA.greenInk, H * (portrait ? 0.3 : 0.5))}
          </div>
          <div style={{ position: "absolute", left: pad, bottom: Math.round(H * (portrait ? 0.05 : 0.1)), display: "flex" }}>{tape(domain, false, true)}</div>
        </>
      );
      break;
    }
    default: {
      // C · Photo et ruban: the photo fading into night, the tape on top.
      const textWidth = W - pad * 2;
      body = (
        <>
          {photo({ left: 0, top: 0, width: W, height: H })}
          <div style={{ ...abs({ left: 0, top: 0, width: W, height: H }), backgroundImage: `linear-gradient(180deg, rgba(7,26,51,0) 35%, rgba(7,26,51,0.92) 78%, ${IA.night} 100%)` }} />
          <div style={{ position: "absolute", left: pad, top: Math.round(H * 0.07), display: "flex" }}>{tape(input.label ?? "Bâtisseur IA", true, false)}</div>
          <div style={{ position: "absolute", left: pad, width: textWidth, bottom: Math.round(H * (portrait ? 0.1 : 0.18)), display: "flex" }}>{headline(textWidth, "#FFFFFF", IA.green, H * (portrait ? 0.3 : 0.36))}</div>
          <div style={{ position: "absolute", left: pad, width: textWidth, bottom: Math.round(H * (portrait ? 0.04 : 0.08)), display: "flex", justifyContent: "space-between", fontFamily: "Barlow", fontWeight: 600, fontSize: Math.round(u * 3.4), color: IA.onNight }}>
            <span>{signature}</span>
            <span style={{ fontFamily: "JetBrains Mono", color: IA.plan }}>{domain}</span>
          </div>
        </>
      );
    }
  }

  const response = new ImageResponse(<div style={{ width: W, height: H, display: "flex", position: "relative", backgroundColor: ia ? IA.night : CISSP.night }}>{body}</div>, {
    width: W,
    height: H,
    fonts: [
      { name: "Inter Tight", data: f.interTight, weight: 800, style: "normal" },
      { name: "Inter", data: f.inter, weight: 600, style: "normal" },
      { name: "Barlow Condensed", data: f.barlowCondensed, weight: 800, style: "normal" },
      { name: "Barlow", data: f.barlow, weight: 600, style: "normal" },
      { name: "JetBrains Mono", data: f.mono, weight: 600, style: "normal" },
    ],
  });
  return new Uint8Array(await response.arrayBuffer());
}
