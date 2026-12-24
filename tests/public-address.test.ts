import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { beforeSend } from "@/components/tracking/VercelAnalytics";
import { isPublicPath, publicAddress } from "@/lib/public-address";
import { SERVICE_CODES } from "@/lib/services";

/**
 * Vercel Analytics is only told public addresses. This file walks the
 * routes of the repository: a new address holding a token must stay out, a
 * new public page must be declared. Synthetic values only.
 */

const ORIGIN = "https://www.example.test";
/** Dynamic segments whose value is published, not personal. Any other one is taken for a secret. */
const PUBLISHED = ["/blog/[slug]", "/ia/blog/[slug]", "/conseil/[code]", "/programme-cissp/[departement]", "/programme-cissp/[departement]/[notion]", "/programme-cissp/[departement]/reviser", "/programme-cissp/[departement]/pense-bete", "/programme-cissp/parcours/[parcours]"];
/** The shapes our tokens, references and ids take (lib/tokens.ts, lib/registration.ts). */
const SECRETS = ["Zx9_kQ-2bTn7Yw4LmR8sVd1HfJ6pGc3XaE5uNoKiBqM", "CB-7K3M-9QXZ", "0b1c2d3e4f5a", "12"];

const files = (dir: string, match: (name: string) => boolean) =>
  readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf8" })
    .map((f) => f.split(sep).join("/"))
    .filter((f) => !f.includes("node_modules") && match(f));

const routes = files("app", (f) => /(^|\/)(page\.tsx|route\.ts)$/.test(f)).map((f) => ({
  kind: f.endsWith("page.tsx") ? "page" : "route",
  path: `/${f.split("/").slice(0, -1).filter((part) => !/^\(.*\)$/.test(part)).join("/")}`,
}));
const fill = (path: string, value: string) => path.replace(/\[+[^\]]+\]+/g, value);

describe("les routes du dépôt", () => {
  it("le parcours trouve bien les routes", () => {
    expect(routes.length).toBeGreaterThan(80);
    expect(routes.map((r) => r.path)).toEqual(expect.arrayContaining(["/", ...PUBLISHED, "/rdv/[rescheduleToken]"]));
  });

  const secret = routes.filter((r) => (r.path.includes("[") && !PUBLISHED.includes(r.path)) || /^\/(admin|rendu|api|documents)(\/|$)/.test(r.path));
  it.each(secret.map((r) => r.path))("%s n'est jamais comptée", (path) => {
    for (const value of SECRETS) {
      const filled = fill(path, value);
      expect(publicAddress(ORIGIN + filled), filled).toBeNull();
      // The IA domain shows the same pages without the prefix.
      if (path.startsWith("/ia/")) expect(publicAddress(`https://ia.example${filled.slice(3)}`), filled).toBeNull();
    }
  });

  it("les autres pages publiques sont déclarées", () => {
    const open = routes.filter((r) => r.kind === "page" && !secret.includes(r));
    const missing = open.filter((r) => !isPublicPath(fill(r.path.replace("[departement]", "acces"), r.path.includes("[code]") ? SERVICE_CODES[0] : "un-article"))).map((r) => r.path);
    expect(missing).toEqual([]);
    for (const code of SERVICE_CODES) expect(isPublicPath(`/conseil/${code}`), code).toBe(true);
  });
});

describe("ce qui part", () => {
  it("l'origine, le chemin et la campagne, aucun autre paramètre ni fragment", () => {
    for (const key of ["t", "d", "ref", "rdv", "code", "erreur", "nouveau"]) expect(publicAddress(`${ORIGIN}/rdv?${key}=${SECRETS[0]}&utm_source=linkedin#${SECRETS[0]}`), key).toBe(`${ORIGIN}/rdv?utm_source=linkedin`);
    expect(publicAddress("https://ia.example/diagnostic?utm_campaign=c1&d=x")).toBe("https://ia.example/diagnostic?utm_campaign=c1");
    expect(publicAddress(`${ORIGIN}/?utm_source=a@b.test`)).toBe(`${ORIGIN}/`);
  });

  it("une adresse inconnue ou illisible ne part pas", () => {
    for (const address of [`${ORIGIN}/inconnue`, `${ORIGIN}/blog/a/b`, `${ORIGIN}/rdv/${SECRETS[0]}/`, "pas une adresse"]) expect(publicAddress(address), address).toBeNull();
  });

  it("Vercel reçoit l'adresse nettoyée, ou rien", () => {
    expect(beforeSend({ type: "pageview", url: `${ORIGIN}/rdv?t=${SECRETS[0]}` })).toEqual({ type: "pageview", url: `${ORIGIN}/rdv` });
    expect(beforeSend({ type: "pageview", url: `${ORIGIN}/rdv/${SECRETS[0]}` })).toBeNull();
    expect(beforeSend({ type: "event", url: `${ORIGIN}/admin` })).toBeNull();
  });

  it("aucun autre fichier ne charge Vercel Analytics sans ce filtre", () => {
    const loaders = ["app", "components", "lib"].flatMap((dir) => files(dir, (f) => /\.tsx?$/.test(f)).map((f) => `${dir}/${f}`)).filter((f) => readFileSync(join(process.cwd(), f), "utf8").includes("@vercel/analytics"));
    expect(loaders).toEqual(["components/tracking/VercelAnalytics.tsx"]);
  });
});
