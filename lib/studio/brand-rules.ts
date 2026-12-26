import type { BrandKit } from "@/lib/brand-kit/schema";
import { displayUrl } from "@/lib/marketing/motion/storyboard";

/**
 * What every video of another product's brand respects, whoever asked for it
 * (Ben, 12/2026), applied by code and not only asked of the writer: the
 * company is never named, and CTFFactory says « CTF » in its site's name
 * only, signs with its logo and its site. Pure. Tested.
 */
const COMPANY = /\s*[—–|·(-]*\s*\bServices ExamBoot\b(?:\s+inc\b\.?)?\)?/gi;

type Rules = { /** The signature is the logo and the site alone. */ logoOnly?: boolean; /** The one language its videos are made in. */ language?: string; lines: string[]; words?: (text: string, language: string) => string };
const RULES: Record<string, Rules> = {
  ctffactory: {
    logoOnly: true,
    language: "en",
    lines: ["« CTF » ne s'écrit et ne se dit jamais seul : la personne qui regarde ne connaît pas ce mot. Dis « hacking challenge » (en français : « défi de cybersécurité »). « CTF » n'apparaît que dans le nom CTFFactory et dans son adresse."],
    words: (text, language) => {
      const [one, many] = language === "fr" ? ["défi de cybersécurité", "défis de cybersécurité"] : ["hacking challenge", "hacking challenges"];
      return text
        .replace(/\bcapture[ -]the[ -]flag\b/gi, "CTF")
        .replace(/\bCTF (challenges?|events?|competitions?|contests?)\b/g, "hacking $1")
        .replace(/\bCTFs\b/g, many!)
        .replace(/\bCTF\b(?!\s*Factory)/g, one!);
    },
  },
};

/** The one language this brand's videos are made in; null when its charter decides. */
export const onlyLanguage = (brandId: string): string | null => RULES[brandId]?.language ?? null;
export const signsWithLogoOnly = (brandId: string): boolean => RULES[brandId]?.logoOnly === true;

/** The kit as a video uses it: signed by the brand and not by its company, in the language ordered when there is one. */
export function videoKit(kit: BrandKit, language?: string | null): BrandKit {
  const signature = kit.signature.replace(COMPANY, "").trim() || kit.signature;
  const languages = language && kit.voice.languages.includes(language) ? [language, ...kit.voice.languages.filter((l) => l !== language)] : kit.voice.languages;
  return { ...kit, signature, voice: { ...kit.voice, languages } };
}

/** The address a video shows: the site alone for a brand that signs so, else its call to action. */
export function shownAddress(kit: Pick<BrandKit, "brand_id" | "cta_url">): string {
  return signsWithLogoOnly(kit.brand_id) ? displayUrl(new URL(kit.cta_url).origin) : displayUrl(kit.cta_url);
}

/** The address an order asks for, when it is on the brand's own site; the brand's otherwise. */
export function orderAddress(kit: Pick<BrandKit, "brand_id" | "cta_url">, url: string): string {
  const host = (u: string) => {
    try {
      return new URL(u).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  return !signsWithLogoOnly(kit.brand_id) && host(url) && host(url) === host(kit.cta_url) ? displayUrl(url) : shownAddress(kit);
}

/** What the writer is told besides the charter. */
export function brandRuleLines(brandId: string): string[] {
  return [
    "Ne nomme jamais la société « Services ExamBoot » : seule la marque parle.",
    "Aucune capture d'écran du produit : ne montre pas une interface présentée comme la vraie.",
    ...(RULES[brandId]?.lines ?? []),
  ];
}

/** Every text of what the model wrote, held to the brand's words. */
export function inBrandWords<T>(brandId: string, language: string, value: T): T {
  const say = (text: string) => {
    const own = text.replace(COMPANY, "");
    return RULES[brandId]?.words?.(own, language) ?? own;
  };
  const walk = (v: unknown): unknown => (typeof v === "string" ? say(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
  return walk(value) as T;
}
