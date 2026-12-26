import { createHash } from "node:crypto";

import { DEPARTMENTS, department, notion } from "../index";
import { SHARES } from "./index";

/** The grey line on top of the picture. */
export function kicker(key: string): string {
  const [dept, id] = key.split("/"), d = department(dept)!;
  return `CISSP, domaine ${d.number} · ${id ? notion(dept, id)!.name : d.name}`;
}

/** What the picture shows, in ten signs: when it changes, the picture must be drawn again. */
export function print(key: string): string {
  const { hook, ask, cta, scene } = SHARES[key];
  return createHash("sha256").update(JSON.stringify([kicker(key), hook, ask, cta, scene])).digest("hex").slice(0, 10);
}

export const isPage = (key: string) => { const [dept, id] = key.split("/"); return DEPARTMENTS.some((d) => d.id === dept) && (!id || Boolean(notion(dept, id))); };
