import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { PassThrough } from "node:stream";

import { describe, expect, it } from "vitest";

import { brandKitSchema } from "@/lib/brand-kit/schema";
import { acceptedBytes, acceptedType, isPublicAssetUrl, kitAssetUrl, pinVerdict, sniff, unreachableAssets } from "@/lib/production/assets";
import { type Get, type Lookup, fetchPublic, guardedLookup, isPrivateAddress } from "@/lib/production/safe-fetch";

/**
 * The relay of a brand's files (SSRF audit, PR #193): https and a public
 * name only, every resolved address public (checked in the socket's own
 * lookup, so DNS rebinding is caught), no redirect followed, a byte
 * ceiling, the expected kind by its first bytes, and the same bytes for
 * the whole mission. No network: the request and the resolver are fakes.
 */
const kit = brandKitSchema.parse(JSON.parse(readFileSync("tests/fixtures/brand-kits/ctffactory.synthetic.json", "utf8")));
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

/** A fake https.get that answers its headers and then a byte now and then, never ending. */
function dribblingGet(): Get {
  return ((_options: unknown, onResponse: (res: unknown) => void) => {
    const req = new EventEmitter() as EventEmitter & { destroy: () => void };
    let timer: ReturnType<typeof setInterval> | undefined;
    req.destroy = () => clearInterval(timer);
    queueMicrotask(() => {
      const res = Object.assign(new PassThrough(), { statusCode: 200, headers: { "content-type": "image/png" } });
      onResponse(res);
      timer = setInterval(() => res.write(Buffer.from([0])), 5);
    });
    return req;
  }) as unknown as Get;
}

/** A fake https.get: answers with a status, headers and body chunks, and records the options it was given. */
function fakeGet(status: number, headers: Record<string, string>, chunks: Uint8Array[], seen: Array<Record<string, unknown>> = []): Get {
  return ((options: Record<string, unknown>, onResponse: (res: unknown) => void) => {
    seen.push(options);
    const req = new EventEmitter() as EventEmitter & { destroy: () => void };
    req.destroy = () => undefined;
    queueMicrotask(() => {
      const res = Object.assign(new PassThrough(), { statusCode: status, headers });
      onResponse(res);
      for (const c of chunks) res.write(Buffer.from(c));
      res.end();
    });
    return req;
  }) as unknown as Get;
}

describe("brand files relayed for the drawing page", () => {
  it("relays only the files the kit names: the small logo first, then the faces", () => {
    expect(kitAssetUrl(kit, "logo")).toBe("https://brand.example.test/ctffactory/logo-small.png");
    expect(kitAssetUrl(kit, "display")).toBe("https://fonts.example.test/jetbrains-mono-800.woff2");
    expect(kitAssetUrl(kit, "body")).toBeNull();
    expect(unreachableAssets(kit)).toEqual([]);
  });

  it("never fetches from an IP, a local or internal host, a port, with credentials or parameters", () => {
    expect(isPublicAssetUrl("https://ctffactory.example.test/static/logo.svg")).toBe(true);
    for (const bad of ["http://ctffactory.example.test/a.svg", "https://169.254.169.254/latest", "https://localhost/a.png", "https://intranet/a.png", "https://files.corp/a.png", "https://metadata.google.internal/a", "https://a.example.test:8443/a.png", "https://[::1]/a.png", "https://user:pw@a.example.test/a.png", "https://a.example.test/a.png?sig=1", "https://2130706433/a.png", "https://0x7f.0.0.1/a.png", "not a url"]) {
      expect(isPublicAssetUrl(bad), bad).toBe(false);
    }
    // A kit may name a port (EBOS allows it): the mission says before any cost that the relay refuses it.
    const withPort = { ...kit, logos: [{ ...kit.logos[0]!, url: "https://brand.example.test:8443/logo.svg" }] };
    expect(unreachableAssets(withPort).join(" ")).toContain("adresse refusée par le relais");
  });

  it("knows the addresses that are not the public internet, mapped and translated ones included", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fc00::1", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::", "2001:db8::1", "ff02::1", "not-an-ip"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700::1111", "::ffff:8.8.8.8"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it("refuses a name that resolves to a private address, even among public ones (DNS rebinding)", async () => {
    const resolveTo = (addresses: string[]) => guardedLookup((_h, _o, cb) => cb(null, addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }))));
    const run = (lookup: Lookup) => new Promise<string>((resolve) => lookup("brand.example.test", {}, (err, address) => resolve(err ? String(err.code) : String(address))));
    expect(await run(resolveTo(["93.184.216.34"]))).toBe("93.184.216.34");
    expect(await run(resolveTo(["93.184.216.34", "10.0.0.5"]))).toBe("EPRIVATE");
    expect(await run(resolveTo(["::ffff:169.254.169.254"]))).toBe("EPRIVATE");
    expect(await run(resolveTo([]))).toBe("EPRIVATE");
  });

  it("connects with the guarded lookup on port 443, and never follows a redirect", async () => {
    const seen: Array<Record<string, unknown>> = [];
    const lookup: Lookup = (_h, _o, cb) => cb(null, "93.184.216.34", 4);
    const ok = await fetchPublic("https://brand.example.test/logo.png", { maxBytes: 1000, lookup, get: fakeGet(200, { "content-type": "image/png" }, [PNG], seen) });
    expect(ok).toMatchObject({ ok: true, type: "image/png" });
    expect(seen[0]).toMatchObject({ hostname: "brand.example.test", path: "/logo.png", port: 443 });
    expect(seen[0]!.lookup).toBe(lookup);
    expect(await fetchPublic("https://brand.example.test/logo.png", { maxBytes: 1000, get: fakeGet(302, { location: "http://169.254.169.254/" }, []) })).toMatchObject({ ok: false, error: expect.stringContaining("Redirection refusée") });
    expect(await fetchPublic("https://brand.example.test/logo.png", { maxBytes: 1000, get: fakeGet(404, {}, []) })).toMatchObject({ ok: false });
    expect(await fetchPublic("https://10.0.0.1/logo.png", { maxBytes: 1000, get: fakeGet(200, {}, [PNG]) })).toMatchObject({ ok: false, error: expect.stringContaining("Adresse refusée") });
  });

  it("stops a server that dribbles its file at the overall deadline", async () => {
    expect(await fetchPublic("https://brand.example.test/a.png", { maxBytes: 1_000_000, deadlineMs: 60, get: dribblingGet() })).toMatchObject({ ok: false, error: "Délai dépassé." });
  });

  it("stops at the byte ceiling, declared or streamed", async () => {
    expect(await fetchPublic("https://brand.example.test/a.png", { maxBytes: 10, get: fakeGet(200, { "content-length": "5000000" }, [PNG]) })).toMatchObject({ ok: false, error: "Fichier trop lourd." });
    expect(await fetchPublic("https://brand.example.test/a.png", { maxBytes: 10, get: fakeGet(200, {}, [PNG, PNG]) })).toMatchObject({ ok: false, error: "Fichier trop lourd." });
    expect(await fetchPublic("https://brand.example.test/a.png", { maxBytes: 10, get: fakeGet(200, {}, []) })).toMatchObject({ ok: false, error: "Fichier vide." });
  });

  it("accepts only the types an asset may have, by header and by first bytes", () => {
    expect(acceptedType("logo", "image/svg+xml; charset=utf-8")).toBe(true);
    expect(acceptedType("logo", "text/html")).toBe(false);
    expect(acceptedType("display", "font/woff2")).toBe(true);
    expect(acceptedType("display", "image/png")).toBe(false);
    expect(sniff(PNG)).toBe("png");
    expect(sniff(new TextEncoder().encode("wOF2xxxx"))).toBe("font");
    expect(sniff(new TextEncoder().encode('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe("svg");
    expect(sniff(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
    expect(acceptedBytes("mascot", PNG)).toBe(true);
    expect(acceptedBytes("logo", new TextEncoder().encode("<html></html>"))).toBe(false);
    expect(acceptedBytes("display", PNG)).toBe(false);
  });

  it("pins the first bytes relayed and refuses other bytes later", () => {
    const url = "https://brand.example.test/logo.png";
    const first = pinVerdict(null, "logo", url, "a".repeat(64));
    expect(first).toMatchObject({ verdict: "new", key: `logo:${url}` });
    const pins = { [first.key]: "a".repeat(64) };
    expect(pinVerdict(pins, "logo", url, "a".repeat(64)).verdict).toBe("same");
    expect(pinVerdict(pins, "logo", url, "b".repeat(64)).verdict).toBe("changed");
    expect(pinVerdict(pins, "logo", "https://brand.example.test/other.png", "b".repeat(64)).verdict).toBe("new");
  });
});
