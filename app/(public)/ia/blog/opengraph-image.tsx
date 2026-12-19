import { IA_SHARE_ALT, iaShareImage } from "@/lib/og/ia-share-image";
import { SHARE_SIZE } from "@/lib/og/share-image";

export const alt = IA_SHARE_ALT;
export const size = SHARE_SIZE;
export const contentType = "image/png";

/**
 * The Bâtisseur IA card for this page too: it sets its own share title, so it
 * would lose the parent's card otherwise (Ben, 19/12: the /rdv link went out
 * on WhatsApp with no picture).
 */
export default function Image() {
  return iaShareImage();
}
