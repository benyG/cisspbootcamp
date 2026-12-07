/**
 * A PDF made of full-page JPEG images (Ben, 07/12: the LinkedIn carousel).
 * LinkedIn shows a « document » post as swipeable pages, one per PDF page.
 * Written by hand so no PDF library ships to the browser: one image per
 * page, drawn edge to edge (JPEG kept as is, DCTDecode). Pure, tested.
 */

export type JpegPage = { bytes: Uint8Array; width: number; height: number };

const enc = new TextEncoder();

export function jpegPdf(pages: readonly JpegPage[], pageWidth: number, pageHeight: number): Uint8Array<ArrayBuffer> {
  if (!pages.length) throw new Error("Aucune page.");
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (n: number, body: string | Array<string | Uint8Array>) => {
    offsets[n] = size;
    push(`${n} 0 obj\n`);
    for (const part of typeof body === "string" ? [body] : body) push(part);
    push("\nendobj\n");
  };
  // 1 catalog, 2 page tree, then per page: page, content stream, image.
  const pageIds = pages.map((_, i) => 3 + i * 3);
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  pages.forEach((page, i) => {
    const id = pageIds[i]!;
    const draw = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${enc.encode(draw).length} >>\nstream\n${draw}\nendstream`);
    object(id + 2, [`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`, page.bytes, "\nendstream"]);
  });
  const count = 3 + pages.length * 3;
  const xref = size;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
