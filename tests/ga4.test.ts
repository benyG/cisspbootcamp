import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { type GaSite, cleanReferrer, cleanUrl, hasPrivateQuery, asksFirst, measuredPage, measurementIds, pageGroup, visitFrom } from "@/lib/ga4/shared";

/** Google Analytics 4 — docs/GOOGLE-ANALYTICS.md: what may be measured, and what an address may say. */

const ID = { NEXT_PUBLIC_GA4_ID_CISSP: "G-CISSP00001", NEXT_PUBLIC_GA4_ID_IA: "G-BATIA00001" };
const site: GaSite = { ids: { cissp: "G-CISSP00001", ia: "G-BATIA00001" }, ask: true, appUrl: "https://www.example.test", iaDomain: "ia.example" };
const brand = (url: string, s = site) => measuredPage(new URL(url), s)?.brand ?? null;

describe("réglages", () => {
  it("rien sans identifiant, ni hors de la production", () => {
    expect(measurementIds({ VERCEL_ENV: "production" })).toEqual({});
    expect(measurementIds({ ...ID, VERCEL_ENV: "preview" })).toEqual({});
    expect(measurementIds({ ...ID, NODE_ENV: "production" })).toEqual({});
    expect(measurementIds({ ...ID, VERCEL_ENV: "production" })).toEqual(site.ids);
  });

  it("un identifiant mal saisi est ignoré, l'autre marque reste mesurée", () => {
    expect(measurementIds({ ...ID, NEXT_PUBLIC_GA4_ID_IA: "UA-12345-1", VERCEL_ENV: "production" })).toEqual({ cissp: "G-CISSP00001" });
  });
});

describe("la question", () => {
  it("est posée, sauf réglage exprès", () => {
    for (const GA4_ASK_CONSENT of [undefined, "", "1", "non"]) expect(asksFirst({ GA4_ASK_CONSENT })).toBe(true);
    expect(asksFirst({ GA4_ASK_CONSENT: "0" })).toBe(false);
  });
});

describe("la marque vient du domaine et du chemin", () => {
  it("chaque domaine a sa propriété, y compris pour les pages communes", () => {
    expect(brand("https://www.example.test/")).toBe("cissp");
    expect(brand("https://example.test/rdv")).toBe("cissp");
    expect(brand("https://ia.example/")).toBe("ia");
    expect(brand("https://www.ia.example/diagnostic")).toBe("ia");
    expect(brand("https://ia.example/inscription/merci?ref=CB-AAAA-BBBB")).toBe("ia");
    expect(brand("https://ia.example/confidentialite")).toBe("ia");
  });

  it("sans domaine propre, /ia appartient à Bâtisseur IA", () => {
    const one = { ...site, iaDomain: null };
    expect(brand("https://www.example.test/ia/blog/un-article", one)).toBe("ia");
    expect(brand("https://www.example.test/blog/un-article", one)).toBe("cissp");
  });

  it("aucun autre hôte, et rien pour une marque sans identifiant", () => {
    expect(brand("https://cisspbootcamp-git-x.vercel.app/")).toBeNull();
    expect(brand("http://localhost:3000/")).toBeNull();
    expect(brand("https://ia.example/", { ...site, ids: { cissp: "G-CISSP00001" } })).toBeNull();
  });
});

describe("pages mesurées", () => {
  const root = join(process.cwd(), "app");
  const pages = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(`${sep}page.tsx`) || f === "page.tsx")
    .map((f) => `/${relative(".", f).split(sep).slice(0, -1).filter((p) => p !== "(public)").join("/")}`);

  it("aucune adresse à jeton ou à référence, ni l'administration, ni le rendu", () => {
    expect(pages.length).toBeGreaterThan(30);
    for (const page of pages) {
      const secret = /\[(?!slug\]|code\])/.test(page) || /^\/(admin|rendu)(\/|$)/.test(page);
      const path = page.replace(/\[[^\]]+\]/g, "CB-7K3M-9QXZ".toLowerCase());
      if (secret) expect(pageGroup(path), page).toBeNull();
    }
    for (const path of ["/admin", "/admin/leads/12", "/rendu/animation/3", "/documents/x", "/scanner/resultat/abc", "/rdv/abcdef", "/ia/rdv/abcdef", "/inscription/recu/cb-1", "/conseil/rdv", "/rdv/confirme", "/ia/fiches", "/inconnu"]) expect(pageGroup(path), path).toBeNull();
  });

  it("toutes les autres pages publiques ont un groupe", () => {
    const left = pages.filter((p) => !/^\/(admin|rendu)(\/|$)/.test(p) && !/\[(?!slug\]|code\])/.test(p) && !pageGroup(p.replace(/\[[^\]]+\]/g, "bilan")));
    expect(left.sort()).toEqual(["/ia/fiches", "/rdv/confirme"]);
  });
});

describe("ce qui part d'une adresse", () => {
  it("l'origine, le chemin et la campagne, jamais un jeton ni une référence", () => {
    expect(cleanUrl(new URL("https://www.example.test/rdv?t=SECRET&type=gratuit&utm_source=linkedin&utm_campaign=c1#x"))).toBe("https://www.example.test/rdv?utm_source=linkedin&utm_campaign=c1");
    expect(cleanUrl(new URL("https://ia.example/rdv?d=SECRET"))).toBe("https://ia.example/rdv");
    expect(cleanUrl(new URL("https://www.example.test/?utm_source=a@b.test&utm_medium=email"))).toBe("https://www.example.test/?utm_medium=email");
  });

  it("reconnaît une adresse qui doit rester privée", () => {
    for (const q of ["t=x", "d=x", "ref=CB-1", "erreur=texte", "type=gratuit&t=x"]) expect(hasPrivateQuery(new URL(`https://www.example.test/rdv?${q}`)), q).toBe(true);
    for (const q of ["", "type=gratuit", "utm_source=x&pays=CM"]) expect(hasPrivateQuery(new URL(`https://www.example.test/rdv?${q}`)), q).toBe(false);
  });

  it("la provenance est un site, et le paiement n'en est pas une", () => {
    expect(cleanReferrer("https://www.linkedin.com/feed/?x=1")).toBe("https://www.linkedin.com/");
    expect(cleanReferrer("https://checkout.stripe.com/c/pay/cs_live")).toBe("");
    expect(cleanReferrer("")).toBe("");
  });
});

describe("les identifiants du visiteur", () => {
  const jar = (over: Record<string, string> = {}) => (name: string) => ({ cb_consent: "granted", _ga: "GA1.1.111222333.1700000000", _ga_CISSP00001: "GS2.1.s1700000100$o1$g0", ...over })[name];

  it("sont lus après un accord, avec ou sans session", () => {
    expect(visitFrom(jar(), null, "G-CISSP00001")).toBe("111222333.1700000000|1700000100");
    expect(visitFrom(jar({ _ga_CISSP00001: "GS1.1.1700000100.3.0" }), null, "G-CISSP00001")).toBe("111222333.1700000000|1700000100");
    expect(visitFrom(jar(), null, "G-BATIA00001")).toBe("111222333.1700000000");
  });

  it("ne le sont pas sans accord, après un refus, ou avec Global Privacy Control", () => {
    expect(visitFrom(jar({ cb_consent: "" }), null, "G-CISSP00001")).toBeNull();
    expect(visitFrom(jar({ cb_consent: "denied" }), null, "G-CISSP00001")).toBeNull();
    expect(visitFrom(jar(), "1", "G-CISSP00001")).toBeNull();
    expect(visitFrom(jar({ _ga: "n'importe quoi" }), null, "G-CISSP00001")).toBeNull();
  });

  it("sans question posée, seuls un refus et Global Privacy Control les retiennent", () => {
    expect(visitFrom(jar({ cb_consent: "" }), null, "G-CISSP00001", false)).toBe("111222333.1700000000|1700000100");
    expect(visitFrom(jar({ cb_consent: "denied" }), null, "G-CISSP00001", false)).toBeNull();
    expect(visitFrom(jar({ cb_consent: "" }), "1", "G-CISSP00001", false)).toBeNull();
  });
});
