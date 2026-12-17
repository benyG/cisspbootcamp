/**
 * Faces the motion engine ships beside the site's own (public/motion, OFL),
 * served by this site: a brand kit may name them without a file. Kept apart
 * from the kit schema so the browser renderer imports a constant, not Zod.
 *
 * Space Grotesk: ExamBoot's display face (direction 17/12). Variable weight,
 * Latin subset, @fontsource-variable/space-grotesk 5.3.1; licence in
 * public/motion/SPACE-GROTESK-OFL.txt.
 */
export const ENGINE_FONT_FILES: Readonly<Record<string, string>> = { "Space Grotesk": "/motion/space-grotesk-latin-wght.woff2" };
