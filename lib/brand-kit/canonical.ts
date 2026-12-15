import { createHash } from "node:crypto";

/**
 * The canonical JSON of EBOS (services_examboot-ops, contracts/production,
 * commit 2fe5d3cb) and of CTFFactory (#1570): what Python writes with
 * `json.dumps(doc, sort_keys=True, separators=(",", ":"), ensure_ascii=False)`,
 * then UTF-8. The fingerprints of brand kits and missions must be the same
 * bytes on every platform, so this reproduces Python's output exactly:
 * keys sorted by code point, strings escaped as Python escapes them, and
 * numbers written as Python's repr writes them (1e-07, 1e-05, 1e+16).
 *
 * One limit, by nature: JSON parsed in JavaScript keeps no difference
 * between 100 and 100.0, which Python writes « 100.0 ». A contract that
 * needs that value as a float would not hash the same; none of the v1
 * contracts does (colours, texts, integers, amounts with decimals).
 * Pure, tested against hashes computed by Python.
 */

const byCodePoint = (a: string, b: string): number => {
  const x = Array.from(a);
  const y = Array.from(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = x[i]!.codePointAt(0)! - y[i]!.codePointAt(0)!;
    if (d) return d;
  }
  return x.length - y.length;
};

/**
 * A number as Python's json module writes it (repr of int or float).
 * Once parsed, JavaScript cannot tell 2.0 from 2: an integral value is
 * written as Python writes an int (the way JSON.stringify writes it too).
 * A document that writes an integral float with its decimal part (2.0)
 * would hash differently in Python: the contracts' integral fields
 * (max_duration_s) are integers, and amounts carry decimals.
 */
export function pythonNumber(n: number): string {
  if (!Number.isFinite(n)) throw new Error("Nombre non fini : pas de JSON canonique.");
  if (Object.is(n, -0)) return "0";
  if (Number.isInteger(n) && Math.abs(n) < 1e16) return String(n);
  if (Number.isInteger(n)) return BigInt(n).toString();
  // The shortest digits that give the number back, then Python's layout:
  // positional for exponents from -4 to 15, scientific with a 2-digit exponent otherwise.
  const [mantissa, exp] = n.toExponential().split("e") as [string, string];
  const negative = mantissa.startsWith("-");
  const digits = mantissa.replace(/^-/, "").replace(".", "");
  const e = Number(exp);
  let out: string;
  if (e >= -4 && e < 16) {
    if (e >= 0) {
      const int = digits.slice(0, e + 1).padEnd(e + 1, "0");
      const frac = digits.slice(e + 1);
      out = `${int}.${frac || "0"}`;
    } else {
      out = `0.${"0".repeat(-e - 1)}${digits}`;
    }
  } else {
    out = `${digits[0]}${digits.length > 1 ? `.${digits.slice(1)}` : ""}e${e < 0 ? "-" : "+"}${String(Math.abs(e)).padStart(2, "0")}`;
  }
  return negative ? `-${out}` : out;
}

/** JSON with sorted keys and no spaces, byte for byte as Python writes it. */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return pythonNumber(value);
  // JSON.stringify escapes strings as Python does with ensure_ascii=False: " \ \b \f \n \r \t, other controls as \u00xx.
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort(byCodePoint)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  throw new Error(`Valeur non JSON : ${typeof value}.`);
}

/** The fingerprint of a JSON document (brand_kit_sha256): sha256, hex, of its canonical JSON in UTF-8. */
export function canonicalSha256(document: unknown): string {
  return createHash("sha256").update(canonicalJson(document), "utf8").digest("hex");
}
