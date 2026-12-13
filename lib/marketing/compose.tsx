import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { CANVAS, brandKit, headlineParts, headlineSize, paletteFor } from "./brand";
import { iaDomain } from "@/lib/ia-domain";

import type { ImageLayout } from "./image-look";
import type { Channel, MarketingKind } from "./plan";

/**
 * The brand layout on top of a generated photograph (Ben, 03/10), drawn by
 * the app with the site's fonts and colours: night-blue fade for legibility,
 * Inter Tight headline in off-white with one word in green, the 15-dot
 * progress line, "CISSP Bootcamp" bottom left. Four layouts (05/12): the
 * headline on a fade at the bottom, at the top, on a solid panel, or on an
 * off-white card, so two visuals in a row never look the same. next/og ships with Next.js,
 * so no new dependency. The fonts are static latin subsets of the site's
 * faces (satori does not read woff2 or variable fonts).
 */

const FONT_DIR = join(process.cwd(), "lib/marketing/fonts");
let fonts: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([readFile(join(FONT_DIR, "inter-tight-800-latin.woff")), readFile(join(FONT_DIR, "inter-600-latin.woff"))]));

/** kind: the Bâtisseur IA visuals carry one dot per journée and their own signature. layout: where the headline sits (image-look.ts). */
export type ComposeInput = { photo: Uint8Array; photoType: string; channel: Channel; headline: string; keyword: string; kind?: MarketingKind; layout?: ImageLayout; size?: { width: number; height: number } };

export async function composeVisual(input: ComposeInput): Promise<Uint8Array> {
  const { width, height } = input.size ?? CANVAS[input.channel];
  // The brand's own colours (Ben, 13/12/2026): CISSP green, or Bâtisseur IA green with the tape yellow on lines and dots.
  const P = paletteFor(input.kind);
  const C = { night: P.night, night2: P.night2, paper: P.paper, green: P.keyword, greenDeep: P.keywordOnLight, rule: P.rule };
  const [display, sans] = await loadFonts();
  const pad = Math.round(width * 0.074);
  const src = `data:${input.photoType};base64,${Buffer.from(input.photo).toString("base64")}`;
  const parts = headlineParts(input.headline, input.keyword);
  const dot = Math.round(width * 0.011);
  const kit = brandKit(input.kind);
  const domain = input.kind === "ia" ? (iaDomain() ?? "batisseur-ia.com") : "cisspbootcamp.online";
  const layout = input.layout ?? "bottom";
  // A side panel needs width: on a tall story frame it becomes a solid band at the bottom.
  const side = layout === "panel" && height < width * 1.5;
  const size = Math.round(headlineSize(input.headline, width) * (side ? 0.78 : layout === "card" ? 0.82 : 1));
  const onCard = layout === "card";

  const headline = (colour: string, marginBottom: number) =>
    parts.length > 0 ? (
      <div style={{ display: "flex", flexWrap: "wrap", columnGap: Math.round(size * 0.24), fontFamily: "Inter Tight", fontWeight: 800, fontSize: size, lineHeight: 1.04, letterSpacing: "-0.04em", color: colour, marginBottom }}>
        {parts.map((p, i) => <span key={i} style={{ color: p.green ? (onCard ? C.greenDeep : C.green) : colour }}>{p.text}</span>)}
      </div>
    ) : null;
  const dots = (
    <div style={{ display: "flex", position: "relative", alignItems: "center", justifyContent: "space-between", height: dot * 2, marginBottom: Math.round(width * 0.035) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: dot - 1, height: 2, backgroundColor: C.rule, opacity: 0.55 }} />
      {Array.from({ length: kit.dots }, (_, i) => <div key={i} style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: C.rule }} />)}
    </div>
  );
  const signature = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: "Inter", fontWeight: 600 }}>
      <span style={{ fontSize: Math.round(width * 0.034), color: C.paper, letterSpacing: "-0.01em" }}>{kit.signature}</span>
      <span style={{ fontSize: Math.round(width * 0.024), color: C.paper, opacity: 0.7 }}>{domain}</span>
    </div>
  );
  const fill = { position: "absolute", top: 0, left: 0, width, height, display: "flex" } as const;
  const photoBox = side ? { left: Math.round(width * 0.4), width: width - Math.round(width * 0.4) } : { left: 0, width };

  let overlay: React.ReactNode;
  if (layout === "top") {
    overlay = (
      <div style={fill}>
        <div style={{ ...fill, backgroundImage: `linear-gradient(180deg, ${C.night} 0%, rgba(7,26,51,0.86) 26%, rgba(7,26,51,0) 50%, rgba(7,26,51,0) 66%, rgba(7,26,51,0.9) 100%)` }} />
        <div style={{ position: "absolute", left: pad, right: pad, top: pad, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", width: Math.round(width * 0.12), height: Math.round(width * 0.012), backgroundColor: C.rule, marginBottom: Math.round(width * 0.04) }} />
          {headline(C.paper, 0)}
        </div>
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, display: "flex", flexDirection: "column" }}>{dots}{signature}</div>
      </div>
    );
  } else if (layout === "panel" && side) {
    overlay = (
      <div style={fill}>
        <div style={{ position: "absolute", top: 0, left: 0, width: Math.round(width * 0.46), height, display: "flex", backgroundColor: C.night }} />
        <div style={{ position: "absolute", top: 0, left: Math.round(width * 0.46), width: Math.round(width * 0.12), height, display: "flex", backgroundImage: `linear-gradient(90deg, ${C.night} 0%, rgba(7,26,51,0) 100%)` }} />
        <div style={{ position: "absolute", top: 0, left: Math.round(width * 0.46) - 6, width: 6, height, display: "flex", backgroundColor: C.rule }} />
        <div style={{ position: "absolute", left: pad, width: Math.round(width * 0.46) - pad * 1.6, top: pad, bottom: pad, display: "flex", flexDirection: "column", justifyContent: "center" }}>{headline(C.paper, 0)}</div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: Math.round(height * 0.24), display: "flex", backgroundImage: `linear-gradient(180deg, rgba(7,26,51,0) 0%, rgba(7,26,51,0.9) 65%)` }} />
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, display: "flex", flexDirection: "column" }}>{dots}{signature}</div>
      </div>
    );
  } else if (layout === "panel") {
    overlay = (
      <div style={fill}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: Math.round(height * 0.42), display: "flex", backgroundColor: C.night }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: Math.round(height * 0.42), height: 6, display: "flex", backgroundColor: C.rule }} />
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, top: height - Math.round(height * 0.42) + pad, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          {headline(C.paper, 0)}
          <div style={{ display: "flex", flexDirection: "column" }}>{dots}{signature}</div>
        </div>
      </div>
    );
  } else if (layout === "card") {
    overlay = (
      <div style={fill}>
        <div style={{ ...fill, backgroundImage: `linear-gradient(180deg, rgba(7,26,51,0.3) 0%, rgba(7,26,51,0) 30%, rgba(7,26,51,0) 55%, rgba(7,26,51,0.9) 88%, ${C.night} 100%)` }} />
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start", maxWidth: Math.round(width * 0.8), backgroundColor: C.paper, borderRadius: Math.round(width * 0.02), padding: `${Math.round(width * 0.045)}px ${Math.round(width * 0.05)}px`, marginBottom: Math.round(width * 0.05), borderLeft: `${Math.round(width * 0.012)}px solid ${C.rule}` }}>
            {headline(C.night, 0)}
          </div>
          {dots}{signature}
        </div>
      </div>
    );
  } else {
    overlay = (
      <div style={fill}>
        <div style={{ ...fill, backgroundImage: `linear-gradient(180deg, rgba(7,26,51,0.45) 0%, rgba(7,26,51,0) 22%, rgba(7,26,51,0) 42%, rgba(7,26,51,0.88) 72%, ${C.night} 100%)` }} />
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, display: "flex", flexDirection: "column" }}>
          {headline(C.paper, Math.round(width * 0.05))}
          {dots}{signature}
        </div>
      </div>
    );
  }

  const response = new ImageResponse(
    (
      <div style={{ width, height, display: "flex", position: "relative", backgroundColor: C.night }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={src} width={photoBox.width} height={height} style={{ position: "absolute", top: 0, left: photoBox.left, width: photoBox.width, height, objectFit: "cover" }} />
        {overlay}
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Inter Tight", data: display, weight: 800, style: "normal" },
        { name: "Inter", data: sans, weight: 600, style: "normal" },
      ],
    },
  );
  return new Uint8Array(await response.arrayBuffer());
}
