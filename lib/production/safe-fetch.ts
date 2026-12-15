import { createHash } from "node:crypto";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import type { ClientRequest, IncomingMessage } from "node:http";
import https from "node:https";
import { isIP } from "node:net";

/**
 * Fetching a brand's file from this server without opening a door to the
 * inside (SSRF): https only, a public host name, no redirect followed, and
 * every address the name resolves to checked at connection time (the check
 * runs in the socket's own lookup, so a name that changes between the check
 * and the connection — DNS rebinding — is caught too). The body is read
 * with a byte ceiling, never whole before it is measured. Server only.
 */

/** IPv4 ranges that are not the public internet (RFC 6890 and the like). */
const V4_BLOCKS: Array<[number, number]> = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
].map(([ip, bits]) => [v4ToInt(ip as string), bits as number]);

function v4ToInt(ip: string): number {
  return ip.split(".").reduce((n, o) => (n << 8) + Number(o), 0) >>> 0;
}

function privateV4(ip: string): boolean {
  const n = v4ToInt(ip);
  return V4_BLOCKS.some(([base, bits]) => (bits === 0 ? true : (n >>> (32 - bits)) === (base >>> (32 - bits))));
}

/** The 16 bytes of an IPv6 address (with an embedded IPv4 written in dotted form). */
function v6Bytes(ip: string): number[] | null {
  let s = ip.toLowerCase().split("%")[0]!;
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (v4) {
    const n = v4ToInt(v4[1]!);
    s = `${s.slice(0, -v4[1]!.length)}${((n >>> 16) & 0xffff).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, tail] = s.split("::") as [string, string | undefined];
  const h = head ? head.split(":") : [];
  const t = tail !== undefined && tail ? tail.split(":") : [];
  const fill = tail === undefined ? [] : new Array(8 - h.length - t.length).fill("0");
  const groups = [...h, ...fill, ...t];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 0xff]);
}

/** Whether an address is outside the public internet (loopback, private, link-local, reserved, mapped onto one). Pure, tested. */
export function isPrivateAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return privateV4(ip);
  if (family !== 6) return true;
  const b = v6Bytes(ip);
  if (!b) return true;
  const zero = (from: number, to: number) => b.slice(from, to).every((x) => x === 0);
  const asV4 = (at: number) => `${b[at]}.${b[at + 1]}.${b[at + 2]}.${b[at + 3]}`;
  if (zero(0, 16) || (zero(0, 15) && b[15] === 1)) return true; // :: and ::1
  if (zero(0, 10) && b[10] === 0xff && b[11] === 0xff) return privateV4(asV4(12)); // ::ffff:a.b.c.d
  if (zero(0, 12)) return true; // ::a.b.c.d (deprecated)
  if (b[0] === 0x00 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b) return privateV4(asV4(12)); // 64:ff9b::/96 (NAT64)
  if (b[0] === 0x20 && b[1] === 0x02) return privateV4(asV4(2)); // 2002::/16 (6to4)
  if ((b[0]! & 0xfe) === 0xfc) return true; // fc00::/7 unique local
  if (b[0] === 0xfe && (b[1]! & 0xc0) === 0x80) return true; // fe80::/10 link-local
  if (b[0] === 0xff) return true; // multicast
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x0d && b[3] === 0xb8) return true; // 2001:db8::/32 documentation
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x00 && b[3] === 0x00) return true; // 2001::/32 Teredo
  return false;
}

/** https, a host name (no IP literal), no port nor credentials, not a local or internal name. Pure, tested. */
export function isPublicAssetUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || u.search || u.hash) return false;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (isIP(host.replace(/^\[|\]$/g, "")) || /^[\d.]+$/.test(host) || host.includes(":") || host === "localhost") return false;
  if (/\.(local|internal|localhost|lan|home|corp|intranet|arpa)$/.test(host) || !host.includes(".")) return false;
  return true;
}

export type Lookup = (hostname: string, options: { all?: boolean; family?: number }, cb: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void) => void;
type Resolve = (hostname: string, options: { all: true }, cb: (err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void) => void;

/** A lookup over `resolve` that refuses a name resolving to any non-public address (every address, not only the first). */
export function guardedLookup(resolve: Resolve): Lookup {
  return (hostname, options, cb) =>
    resolve(hostname, { all: true }, (err, addresses) => {
      if (err) return cb(err, "", 4);
      if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
        const e = new Error(`Adresse non publique pour ${hostname}`) as NodeJS.ErrnoException;
        e.code = "EPRIVATE";
        return cb(e, "", 4);
      }
      if (options?.all) return cb(null, addresses);
      return cb(null, addresses[0]!.address, addresses[0]!.family);
    });
}

/** The socket's own lookup in production: the system resolver, guarded. */
export const publicLookup: Lookup = guardedLookup(dnsLookup as unknown as Resolve);

/** What fetchPublic needs of https.get (replaced in tests, never in production). */
export type Get = (options: https.RequestOptions, onResponse: (res: IncomingMessage) => void) => ClientRequest;

export type Fetched = { ok: true; bytes: Uint8Array; type: string; sha256: string } | { ok: false; error: string };

/**
 * Reads a public https file: refused before any byte when the URL or one of
 * the addresses is not public; a redirect is an error (never followed); the
 * body stops at `maxBytes`; the whole read stops at `deadlineMs` (a server
 * that answers a byte at a time cannot hold it open). `lookup` and `get`
 * are for tests.
 */
export function fetchPublic(url: string, opts: { maxBytes: number; timeoutMs?: number; deadlineMs?: number; lookup?: Lookup; get?: Get }): Promise<Fetched> {
  if (!isPublicAssetUrl(url)) return Promise.resolve({ ok: false, error: "Adresse refusée (https public sans paramètre attendu)." });
  return new Promise((resolve) => {
    let settled = false;
    const timer: { deadline?: ReturnType<typeof setTimeout> } = {};
    const done = (r: Fetched) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer.deadline);
        resolve(r);
      }
    };
    const u = new URL(url);
    const req = (opts.get ?? https.get)(
      { hostname: u.hostname, path: u.pathname, port: 443, lookup: (opts.lookup ?? publicLookup) as never, timeout: opts.timeoutMs ?? 10_000, headers: { "user-agent": "formations-production/1", accept: "*/*" } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return done({ ok: false, error: `Redirection refusée (${status}).` });
        }
        if (status !== 200) {
          res.resume();
          return done({ ok: false, error: `Fichier injoignable (${status}).` });
        }
        const declared = Number(res.headers["content-length"] ?? 0);
        if (declared > opts.maxBytes) {
          res.destroy();
          return done({ ok: false, error: "Fichier trop lourd." });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > opts.maxBytes) {
            res.destroy();
            return done({ ok: false, error: "Fichier trop lourd." });
          }
          chunks.push(c);
        });
        res.on("end", () => {
          const bytes = new Uint8Array(Buffer.concat(chunks));
          if (!bytes.length) return done({ ok: false, error: "Fichier vide." });
          done({ ok: true, bytes, type: String(res.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase(), sha256: createHash("sha256").update(bytes).digest("hex") });
        });
        res.on("error", () => done({ ok: false, error: "Lecture interrompue." }));
      },
    );
    req.on("timeout", () => {
      req.destroy();
      done({ ok: false, error: "Délai dépassé." });
    });
    timer.deadline = setTimeout(() => {
      req.destroy();
      done({ ok: false, error: "Délai dépassé." });
    }, opts.deadlineMs ?? 20_000);
    req.on("error", (e: NodeJS.ErrnoException) => done({ ok: false, error: e.code === "EPRIVATE" ? "Adresse non publique refusée." : "Réseau injoignable." }));
  });
}
