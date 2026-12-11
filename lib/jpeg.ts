import jpeg from "jpeg-js";
import { PNG } from "pngjs";

/**
 * PNG to JPEG (lot 8): Instagram publishes JPEG images only, and the brand
 * visuals are composed as PNG. Pure JavaScript (pngjs, jpeg-js), so it runs
 * in a Vercel function with no native module. Transparent pixels land on
 * white. A JPEG is returned as is.
 */
export function toJpeg(bytes: Uint8Array, quality = 90): Uint8Array {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return bytes;
  const png = PNG.sync.read(Buffer.from(bytes));
  const data = Buffer.alloc(png.width * png.height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const a = png.data[i + 3]! / 255;
    data[i] = Math.round(png.data[i]! * a + 255 * (1 - a));
    data[i + 1] = Math.round(png.data[i + 1]! * a + 255 * (1 - a));
    data[i + 2] = Math.round(png.data[i + 2]! * a + 255 * (1 - a));
    data[i + 3] = 255;
  }
  return new Uint8Array(jpeg.encode({ data, width: png.width, height: png.height }, quality).data);
}
