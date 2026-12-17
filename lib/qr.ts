import qrcode from "qrcode-generator";

/**
 * A QR code as an inline SVG, built on the server: the enrollment link of
 * the approval code (otpauth://), scanned by Ben's authenticator app.
 */
export function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
}
