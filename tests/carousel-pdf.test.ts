import { describe, expect, it } from "vitest";

import { jpegPdf } from "@/lib/marketing/motion/pdf";

const fakeJpeg = (n: number) => new Uint8Array([0xff, 0xd8, n, 0xff, 0xd9]);
const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("carousel PDF (Ben, 07/12)", () => {
  it("writes one page per image, each image drawn edge to edge", () => {
    const pdf = text(jpegPdf([1, 2, 3].map((n) => ({ bytes: fakeJpeg(n), width: 1080, height: 1350 })), 540, 675));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(pdf).toContain("/Count 3");
    expect(pdf.match(/\/Type \/Page /g)).toHaveLength(3);
    expect(pdf.match(/\/Filter \/DCTDecode \/Length 5/g)).toHaveLength(3);
    expect(pdf).toContain("q 540 0 0 675 0 0 cm /Im0 Do Q");
  });

  it("points the cross-reference table at every object", () => {
    const bytes = jpegPdf([{ bytes: fakeJpeg(7), width: 10, height: 10 }], 10, 10);
    const pdf = text(bytes);
    const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
    expect(pdf.slice(start, start + 4)).toBe("xref");
    const offsets = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(5);
    offsets.forEach((o, i) => expect(pdf.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
  });

  it("refuses an empty carousel", () => {
    expect(() => jpegPdf([], 10, 10)).toThrow();
  });
});
