import { describe, expect, it } from "vitest";

import { base32Decode, base32Encode, codeAt, matchStep, newSecret, otpauthUri, stepAt } from "@/lib/totp";

// RFC 6238, appendix B (SHA-1), last six digits.
const SECRET = Buffer.from("12345678901234567890", "ascii");
const at = (seconds: number) => new Date(seconds * 1000);

describe("totp", () => {
  it("matches the RFC 6238 test vectors", () => {
    expect(codeAt(SECRET, stepAt(at(59)))).toBe("287082");
    expect(codeAt(SECRET, stepAt(at(1111111109)))).toBe("081804");
    expect(codeAt(SECRET, stepAt(at(1111111111)))).toBe("050471");
    expect(codeAt(SECRET, stepAt(at(1234567890)))).toBe("005924");
    expect(codeAt(SECRET, stepAt(at(2000000000)))).toBe("279037");
  });

  it("round-trips base32, and a new secret is 160 bits", () => {
    expect(base32Encode(SECRET)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq")).toEqual(SECRET);
    const s = newSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Decode(s)).toHaveLength(20);
    expect(newSecret()).not.toBe(s);
  });

  it("accepts the current and the previous step only, once each", () => {
    const now = at(1111111111);
    const step = stepAt(now);
    expect(matchStep(SECRET, codeAt(SECRET, step), now, null)).toBe(step);
    expect(matchStep(SECRET, codeAt(SECRET, step - 1), now, null)).toBe(step - 1);
    expect(matchStep(SECRET, codeAt(SECRET, step - 2), now, null)).toBeNull();
    expect(matchStep(SECRET, codeAt(SECRET, step + 1), now, null)).toBeNull();
    // Already used: refused, and so is anything older.
    expect(matchStep(SECRET, codeAt(SECRET, step), now, step)).toBeNull();
    expect(matchStep(SECRET, codeAt(SECRET, step - 1), now, step - 1)).toBeNull();
    expect(matchStep(SECRET, codeAt(SECRET, step), now, step - 1)).toBe(step);
  });

  it("refuses anything that is not six digits", () => {
    const now = at(59);
    for (const bad of ["", "28708", "2870822", "28708a", " 287082"]) expect(matchStep(SECRET, bad, now, null), bad).toBeNull();
  });

  it("builds the otpauth link an authenticator app scans", () => {
    const uri = otpauthUri("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "Ben", "CISSP Bootcamp");
    expect(uri).toMatch(/^otpauth:\/\/totp\/CISSP%20Bootcamp%3ABen\?/);
    expect(uri).toContain("secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(uri).toContain("issuer=CISSP%20Bootcamp");
    expect(uri).toContain("digits=6");
    expect(uri).toContain("period=30");
  });
});
