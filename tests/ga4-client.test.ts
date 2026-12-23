import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GaSite } from "@/lib/ga4/shared";

/** What the browser tells Google's tag — docs/GOOGLE-ANALYTICS.md. */

const site: GaSite = { ids: { cissp: "G-CISSP00001" }, ask: false, appUrl: "https://www.example.test", iaDomain: "ia.example" };
const page = (group: string) => ({ brand: "cissp" as const, id: "G-CISSP00001", group });
type Command = [string, ...unknown[]];

let place: URL;
let win: { dataLayer?: ArrayLike<unknown>[]; addEventListener: () => void };
const commands = () => (win.dataLayer ?? []).map((c) => Array.from(c) as Command);

beforeEach(() => {
  vi.resetModules();
  place = new URL("https://www.example.test/rdv?t=SECRET&utm_source=linkedin");
  win = { addEventListener: () => undefined };
  const go = (_: unknown, __: string, url?: string | URL | null) => { place = new URL(String(url), place); };
  vi.stubGlobal("window", win);
  vi.stubGlobal("location", { get href() { return place.href; } });
  vi.stubGlobal("history", { pushState: go, replaceState: go });
  vi.stubGlobal("document", { referrer: "", createElement: () => ({}), head: { appendChild: () => undefined } });
});
afterEach(() => vi.unstubAllGlobals());

describe("la balise de Google", () => {
  it("reçoit l'adresse coupée avant de démarrer, puis une seule page vue", async () => {
    const { countPage } = await import("@/lib/ga4/client");
    countPage(page("booking"), site);
    expect(commands().map(([name, what]) => (name === "event" ? what : name))).toEqual(["consent", "set", "js", "config", "page_view"]);
    expect(commands()[1]?.[1]).toMatchObject({ page_location: "https://www.example.test/rdv?utm_source=linkedin", content_group: "booking", brand: "cissp", send_page_view: false });
    expect(JSON.stringify(commands())).not.toContain("SECRET");
  });

  it("compte chaque page suivante, sans se configurer de nouveau", async () => {
    const { countPage } = await import("@/lib/ga4/client");
    place = new URL("https://www.example.test/");
    countPage(page("home"), site);
    history.pushState(null, "", "/entreprises");
    countPage(page("enterprise"), site);
    const seen = { page_location: "https://www.example.test/entreprises", page_referrer: "https://www.example.test/", content_group: "enterprise", brand: "cissp", page_lang: "fr" };
    expect(commands().slice(5)).toEqual([
      ["set", expect.objectContaining(seen)],
      ["event", "page_view", { send_to: "G-CISSP00001", ...seen }],
    ]);
  });
});
