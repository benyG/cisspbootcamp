/**
 * Free picture banks for the studio (mission 2, piste 6): Openverse (the
 * open-licence image search of WordPress) and Wikimedia Commons, both
 * without a key. Only licences that allow a commercial video without
 * passing its own licence on are kept: CC0, public domain (PDM) and
 * CC BY (credit given). « Non commercial », « no derivatives » and
 * « share alike » are left out. Pure: the addresses and the readers of the
 * banks' answers. Tested.
 */

export type FreeImage = {
  origin: "openverse" | "wikimedia";
  title: string;
  author: string | null;
  /** As the bank names it: CC0 1.0, CC BY 4.0, Public domain… */
  licence: string;
  licenceUrl: string | null;
  /** The image's page at its bank. */
  sourceUrl: string;
  /** The file to fetch (a large preview at most). */
  fileUrl: string;
  width: number | null;
  height: number | null;
};

/** Whether a licence lets the studio put the picture in a commercial video, credit given. Pure. */
export function commercialOk(licence: string): boolean {
  const l = licence.toLowerCase().replace(/[-_]/g, " ").trim();
  if (/\b(nc|nd|sa)\b|non ?commercial|no ?deriv|share ?alike/.test(l)) return false;
  return /^(cc0|cc ?zero|pdm|public domain|domaine public|cc by(\s[\d.]+)?)(\s|$)/.test(l) || l === "by";
}

/** Openverse: images whose licence allows commercial use and modification. */
export function openverseSearchUrl(query: string, count = 10): string {
  return `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=cc0,pdm,by&page_size=${count}&mature=false`;
}

type OpenverseResult = { title?: string; creator?: string | null; license?: string; license_version?: string | null; license_url?: string | null; foreign_landing_url?: string; url?: string; width?: number | null; height?: number | null };

export function readOpenverse(json: unknown): FreeImage[] {
  const results = (json as { results?: OpenverseResult[] } | null)?.results ?? [];
  return results
    .map((r) => {
      const licence = r.license === "cc0" ? "CC0 1.0" : r.license === "pdm" ? "Public domain" : `CC ${String(r.license ?? "").toUpperCase()}${r.license_version ? ` ${r.license_version}` : ""}`;
      return { origin: "openverse" as const, title: (r.title ?? "Sans titre").slice(0, 200), author: r.creator?.slice(0, 200) ?? null, licence, licenceUrl: r.license_url ?? null, sourceUrl: r.foreign_landing_url ?? "", fileUrl: r.url ?? "", width: r.width ?? null, height: r.height ?? null };
    })
    .filter((i) => /^https:\/\//.test(i.fileUrl) && /^https:\/\//.test(i.sourceUrl) && commercialOk(i.licence));
}

/** Wikimedia Commons: files matching the query, with their licence and author (extmetadata), as a preview of at most 1920 px. */
export function commonsSearchUrl(query: string, count = 10): string {
  return `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${count}&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1920`;
}

type CommonsPage = { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; descriptionurl?: string; thumbwidth?: number; thumbheight?: number; extmetadata?: Record<string, { value?: string }> }> };

const plain = (html: string | undefined) => (html ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

export function readCommons(json: unknown): FreeImage[] {
  const pages = Object.values((json as { query?: { pages?: Record<string, CommonsPage> } } | null)?.query?.pages ?? {});
  return pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      const meta = info?.extmetadata ?? {};
      return {
        origin: "wikimedia" as const,
        title: (plain(meta.ObjectName?.value) || (p.title ?? "").replace(/^File:/, "").replace(/\.[a-z]+$/i, "")).slice(0, 200),
        author: plain(meta.Artist?.value).slice(0, 200) || null,
        licence: plain(meta.LicenseShortName?.value).slice(0, 60),
        licenceUrl: meta.LicenseUrl?.value ?? null,
        sourceUrl: info?.descriptionurl ?? "",
        fileUrl: info?.thumburl ?? info?.url ?? "",
        width: info?.thumbwidth ?? null,
        height: info?.thumbheight ?? null,
      };
    })
    .filter((i) => /^https:\/\//.test(i.fileUrl) && /^https:\/\//.test(i.sourceUrl) && i.licence && commercialOk(i.licence));
}

/** The best picture for a plan: large enough for the frame, closest to its shape. Pure. */
export function pickImage(images: FreeImage[], aspect: number): FreeImage | null {
  const scored = images
    .filter((i) => !i.width || !i.height || Math.min(i.width, i.height) >= 720)
    .map((i) => ({ i, d: i.width && i.height ? Math.abs(Math.log(i.width / i.height / aspect)) : 0.5 }))
    .sort((a, b) => a.d - b.d);
  return scored[0]?.i ?? null;
}

/** The credit line for a published video: title, author, bank and licence. Pure. */
export function creditLine(img: { title: string; author: string | null; licence: string; origin: string; sourceUrl: string | null }): string {
  if (img.origin === "minimax") return "";
  const bank = img.origin === "wikimedia" ? "Wikimedia Commons" : "Openverse";
  return `« ${img.title} »${img.author ? `, ${img.author}` : ""}, ${img.licence}, via ${bank}${img.sourceUrl ? ` (${img.sourceUrl})` : ""}`;
}
