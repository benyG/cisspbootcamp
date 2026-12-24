/** The rules behind the widgets of domain 4, room by room: no drawing here, so that they can be tried alone. */

/* Collision and broadcast domains. */

export type Device = "hub" | "switch" | "vlan" | "routeur";
export type Cast = "un" | "tous";

/** Half of the machines on each side. The first machine speaks to the last one, or to everybody. */
export function domains(device: Device, n: number) {
  const split = device === "vlan" || device === "routeur";
  return { split, collision: device === "hub" ? 1 : device === "routeur" ? n + 2 : n, broadcast: split ? 2 : 1 };
}

/** What machine `i` gets when machine 0 speaks: its own frame, a frame meant for another, or nothing. */
export function hears(device: Device, n: number, cast: Cast, i: number): "envoie" | "reçoit" | "ignore" | "rien" {
  if (i === 0) return "envoie";
  const same = !domains(device, n).split || i < n / 2;
  if (cast === "tous") return same ? "reçoit" : "rien";
  if (i === n - 1) return device === "vlan" ? "rien" : "reçoit";
  return device === "hub" ? "ignore" : "rien";
}

/* A packet filter: first match wins, then the implicit deny. */

export type Rule = { id: string; allow: boolean; proto: "tcp" | "udp" | "ip"; src: string; dst: string; port: number | null };
export type Packet = { src: string; sport: number; dst: string; dport: number; proto: "tcp" | "udp" };

const toInt = (ip: string) => ip.split(".").reduce((n, b) => n * 256 + Number(b), 0);
export function inside(ip: string, net: string) {
  const [base, bits] = net.split("/"), size = 2 ** (32 - Number(bits));
  return Math.floor(toInt(ip) / size) === Math.floor(toInt(base) / size);
}

/** The first field that does not match, or null when the whole line matches. */
export function differs(rule: Rule, p: Packet): "protocole" | "source" | "destination" | "port" | null {
  if (rule.proto !== "ip" && rule.proto !== p.proto) return "protocole";
  if (!inside(p.src, rule.src)) return "source";
  if (!inside(p.dst, rule.dst)) return "destination";
  return rule.port !== null && rule.port !== p.dport ? "port" : null;
}

/** The place of the line that decides, or -1 for the implicit deny. */
export const firstMatch = (rules: Rule[], p: Packet) => rules.findIndex((r) => differs(r, p) === null);
export const reply = (p: Packet): Packet => ({ src: p.dst, sport: p.dport, dst: p.src, dport: p.sport, proto: p.proto });

/* Which cable for which distance. */

export type Speed = 1 | 10 | 25;
export type Medium = { id: string; name: string; reach: Record<Speed, number>; kind: "cuivre" | "blindé" | "fibre" | "onde" };
/** Usual reach in metres of the common Ethernet variants; for radio, an order of magnitude indoors. */
export const MEDIA: Medium[] = [
  { id: "cat6", name: "Cuivre Cat 6, sans blindage", kind: "cuivre", reach: { 1: 100, 10: 55, 25: 0 } },
  { id: "cat6a", name: "Cuivre Cat 6A, blindé", kind: "blindé", reach: { 1: 100, 10: 100, 25: 0 } },
  { id: "om4", name: "Fibre multimode OM4", kind: "fibre", reach: { 1: 550, 10: 400, 25: 100 } },
  { id: "os2", name: "Fibre monomode OS2", kind: "fibre", reach: { 1: 10000, 10: 10000, 25: 10000 } },
  { id: "wifi", name: "Wi-Fi", kind: "onde", reach: { 1: 15, 10: 0, 25: 0 } },
];
export type Level = "ok" | "warn" | "bad";

export function judge(m: Medium, distance: number, speed: Speed, noise: boolean, spy: boolean): { level: Level; why: string } {
  const reach = m.reach[speed];
  if (reach === 0) return { level: "bad", why: m.kind === "onde" ? "pas à ce débit, en pratique" : `pas à ${speed} Gbit/s` };
  if (distance > reach) return { level: "bad", why: "portée trop courte pour cette distance" };
  if (m.kind === "onde") return { level: "warn", why: spy ? "reçu aussi par les voisins" : noise ? "débit instable ici" : "débit partagé, variable" };
  if (m.kind === "cuivre" && noise) return { level: "warn", why: "les parasites passent" };
  if (m.kind !== "fibre" && spy) return { level: "warn", why: "rayonne un peu" };
  return { level: "ok", why: m.kind === "fibre" && noise ? "ignore les moteurs" : m.kind === "blindé" && noise ? "si le blindage est bien relié à la terre" : "rien ne s’y oppose" };
}

/* TLS: the version two ends agree on, and the round trips it costs. */

export type TlsVersion = 10 | 11 | 12 | 13;
/** Round trips before the request leaves: one for TCP, then the handshake. */
export function handshake(clientMax: TlsVersion, serverMin: TlsVersion, resumed: boolean, early: boolean) {
  if (clientMax < serverMin) return null;
  const tls = clientMax < 13 ? 2 : resumed && early ? 0 : 1;
  return { version: clientMax, tls, before: 1 + tls };
}

/* IPsec: the packet, field by field. */

export type Field = { id: string; name: string; bytes: number; secret: boolean; signed: "oui" | "partie" | "non"; note: string };

/** AES-GCM for ESP, HMAC-SHA-256-128 for AH. The ESP trailer pads to a multiple of 4 bytes. */
export function packet(proto: "ah" | "esp", mode: "transport" | "tunnel", nat: boolean, data: number): Field[] {
  const tunnel = mode === "tunnel", esp = proto === "esp";
  const inner: Field[] = [
    { id: "tcp", name: "En-tête TCP", bytes: 20, secret: esp, signed: "oui", note: "Les ports, donc l’application utilisée." },
    { id: "data", name: "Données", bytes: data, secret: esp, signed: "oui", note: "Le contenu du message." },
  ];
  const original: Field = { id: "ip", name: "En-tête IP d’origine", bytes: 20, secret: esp && tunnel, signed: tunnel ? "oui" : esp ? "non" : "partie", note: "Les adresses des deux machines." };
  const outer: Field = { id: "new", name: "Nouvel en-tête IP", bytes: 20, secret: false, signed: esp ? "non" : "partie", note: "Les adresses des deux passerelles." };
  const body = tunnel ? [original, ...inner] : inner;
  const front = tunnel ? outer : original;
  if (!esp) return [front, { id: "ah", name: "En-tête AH", bytes: 28, secret: false, signed: "oui", note: "Protocole 51 : numéro de SA, compteur, contrôle d’intégrité." }, ...body];
  const size = body.reduce((n, f) => n + f.bytes, 0);
  return [
    front,
    ...(nat ? [{ id: "udp", name: "UDP 4500", bytes: 8, secret: false, signed: "non" as const, note: "Donne au NAT des ports à réécrire." }] : []),
    { id: "esp", name: "En-tête ESP", bytes: 16, secret: false, signed: "oui", note: "Protocole 50 : numéro de SA, compteur, vecteur d’initialisation." },
    ...body,
    { id: "end", name: "Fin ESP", bytes: 2 + ((4 - ((size + 2) % 4)) % 4), secret: true, signed: "oui", note: "Le bourrage et le type de contenu." },
    { id: "icv", name: "Contrôle d’intégrité", bytes: 16, secret: false, signed: "non", note: "Le résultat du calcul, vérifié à l’arrivée." },
  ];
}

/* DMARC: one aligned success is enough. */

export type Check = { result: "pass" | "fail" | "none"; domain: string };
export type Policy = "none" | "quarantine" | "reject";
/** Good enough for our examples, all of the form name.example; the standard walks up the DNS. */
const organisation = (domain: string) => domain.split(".").slice(-2).join(".");
export const aligned = (domain: string, from: string, strict: boolean) => (strict ? domain === from : organisation(domain) === organisation(from));

export function dmarc(from: string, spf: Check, dkim: Check, strict: boolean, policy: Policy, testing: boolean) {
  const good = (c: Check) => c.result === "pass" && aligned(c.domain, from, strict);
  const pass = good(spf) || good(dkim);
  const applied: Policy = !testing ? policy : policy === "reject" ? "quarantine" : "none";
  return { spf: good(spf), dkim: good(dkim), pass, applied };
}
