import { IA_SHARE_ALT, iaShareImage } from "@/lib/og/ia-share-image";
import { SHARE_SIZE } from "@/lib/og/share-image";

export const alt = IA_SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = "image/png";

/**
 * The Bâtisseur IA card for this page too: a page that sets its own share
 * title loses the parent's card otherwise (SEO audit, 11/12/2026).
 */
export default function Image() {
  return iaShareImage();
}
