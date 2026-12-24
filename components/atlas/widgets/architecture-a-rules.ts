/** The rules behind the widgets of this wing, kept apart so that every case can be tested. */

export type Act = "read" | "write" | "both";
export type Verdict = { ok: boolean; rule: "simple" | "star" | "strong" | null };

/**
 * Bell-LaPadula. `s` and `o` are the levels of the subject and of the object, higher is more secret.
 * "write" is a blind append: the subject does not see what it writes into.
 */
export function bellLapadula(s: number, o: number, act: Act, strong: boolean): Verdict {
  if (act !== "write" && s < o) return { ok: false, rule: "simple" };
  if (act !== "read" && s > o) return { ok: false, rule: "star" };
  if (act !== "read" && strong && s !== o) return { ok: false, rule: "strong" };
  return { ok: true, rule: null };
}

/** Biba, strict integrity. Higher is more trustworthy. */
export function biba(s: number, o: number, act: Act): Verdict {
  if (act !== "write" && s > o) return { ok: false, rule: "simple" };
  if (act !== "read" && s < o) return { ok: false, rule: "star" };
  return { ok: true, rule: null };
}

export type Company = { id: string; name: string; group: string };
export const COMPANIES: Company[] = [
  { id: "palmiers", name: "Clinique des Palmiers", group: "Cliniques" },
  { id: "port", name: "Clinique du Port", group: "Cliniques" },
  { id: "nord", name: "Labo Nord", group: "Laboratoires" },
  { id: "sud", name: "Labo Sud", group: "Laboratoires" },
];

/** The company already read that closes this one, if any. */
export function rival(history: string[], id: string): Company | undefined {
  const group = COMPANIES.find((c) => c.id === id)?.group;
  return COMPANIES.find((c) => c.group === group && c.id !== id && history.includes(c.id));
}
/** Brewer-Nash, reading: nothing read yet from a competitor. */
export const wallRead = (history: string[], id: string) => !rival(history, id);
/** Brewer-Nash, writing: readable, and no other company opened, by reading or by writing (everything here is unsanitised). */
export const wallWrite = (history: string[], id: string) => wallRead(history, id) && history.every((h) => h === id);

/** Number of different teams of m people among n. */
export function teams(n: number, m: number): number {
  let r = 1;
  for (let i = 1; i <= m; i++) r = (r * (n - m + i)) / i;
  return Math.round(r);
}

export type Owner = "you" | "them" | "both";
/** Who runs each layer: on site, IaaS, PaaS, SaaS. */
export const LAYERS: { id: string; name: string; who: [Owner, Owner, Owner, Owner] }[] = [
  { id: "data", name: "Données", who: ["you", "you", "you", "you"] },
  { id: "accounts", name: "Comptes et droits", who: ["you", "you", "you", "you"] },
  { id: "app", name: "Application", who: ["you", "you", "you", "both"] },
  { id: "net", name: "Règles réseau", who: ["you", "you", "both", "them"] },
  { id: "os", name: "Système, exécution", who: ["you", "you", "them", "them"] },
  { id: "host", name: "Hyperviseur, serveurs", who: ["you", "them", "them", "them"] },
  { id: "site", name: "Bâtiment, courant", who: ["you", "them", "them", "them"] },
];
