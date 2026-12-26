import { readFileSync } from "node:fs";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SharePage } from "@/components/atlas/share-page";
import { notions } from "@/lib/atlas";
import { SHARES, messages, shareImage } from "@/lib/atlas/share";
import CARDS from "@/lib/atlas/share/cards.json";
import { isPage, print } from "@/lib/atlas/share/cards";
import { SIDE, moment } from "@/lib/atlas/share/scene";
import { NETWORKS } from "@/lib/atlas/share/types";
import { crowded } from "@/lib/atlas/stage-check";
import { cisspMeta } from "@/lib/seo";

/** Domains whose pages can all be shared. */
const READY = ["operations"];
const pages = Object.entries(SHARES);

describe("partager une page du programme", () => {
  it.each(READY)("%s : chaque notion et le domaine ont leurs messages", (dept) => {
    expect([dept, ...notions(dept).map((n) => `${dept}/${n.id}`)].filter((k) => !SHARES[k])).toEqual([]);
  });
  it("chaque entrée est une vraie page, et aucune accroche ne sert deux fois", () => {
    expect(pages.map(([k]) => k).filter((k) => !isPage(k))).toEqual([]);
    for (const n of NETWORKS) expect(new Set(pages.map(([, s]) => s[n])).size).toBe(pages.length);
    expect(new Set(pages.map(([, s]) => s.hook.join())).size).toBe(pages.length);
  });
  it.each(pages)("%s : la miniature est à jour, à la bonne taille", (key) => {
    expect((CARDS as Record<string, string>)[key], "pnpm tsx scripts/programme-share-cards.tsx").toBe(print(key));
    const png = readFileSync(`public/partage/programme/${key}.png`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(300_000);
  });
  it.each(pages)("%s : rien ne se cache ni ne sort de l'image", (_, s) => expect(crowded(s.scene.items, moment(s.scene), SIDE)).toEqual([]));
  it.each(pages)("%s : chaque réseau a son lien et son format", (_, s) => {
    for (const n of NETWORKS) expect(s[n].split("{lien}"), n).toHaveLength(2);
    // X counts any address as 23 signs, and an emoji as two.
    expect(s.x.replace("{lien}", "x".repeat(23)).length).toBeLessThanOrEqual(280);
    expect(s.linkedin.length).toBeLessThan(3000);
    expect(s.linkedin).toMatch(/👉[^\n]*\{lien\}/);
    expect(s.linkedin.trimEnd().split("\n").pop()).toMatch(/^#CISSP( #[\p{L}\p{N}]+){2}$/u);
    expect(s.facebook).toContain("👉");
    expect(s.facebook).toMatch(/gratuit/i);
    expect(s.facebook + s.whatsapp).not.toContain("#");
    expect(s.x).toContain("#CISSP");
  });
  it("l'adresse de la page est dans les boutons et la miniature dans ses balises", () => {
    const html = renderToStaticMarkup(createElement(SharePage, { page: "operations/siem" }));
    for (const name of ["LinkedIn", "Facebook", "X", "WhatsApp"]) expect(html).toContain(`</svg>${name}</button>`);
    expect(messages(SHARES["operations/siem"], "https://a.test/p").x).toContain("https://a.test/p\n");
    const image = shareImage("operations/siem")!;
    expect(image.url).toMatch(/^\/partage\/programme\/operations\/siem\.png\?v=[0-9a-f]{10}$/);
    expect(cisspMeta({ title: "t", description: "d", path: "/p", image }).openGraph).toMatchObject({ images: [image] });
    expect(renderToStaticMarkup(createElement(SharePage, { page: "inconnu" }))).toBe("");
  });
});
