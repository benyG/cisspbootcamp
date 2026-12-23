import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Documents go straight from the browser to Vercel Blob (lib/documents.ts). */
  /* The reading plan route reads its HTML template at runtime. */
  /* The marketing page composes visuals with fonts read at runtime (lib/marketing/compose.tsx). */
  outputFileTracingIncludes: {
    /* The scripts sent to the render machine: a render starts from many pages and crons (lib/marketing/motion/runner.ts). */
    "/**": ["./scripts/render-animation.mjs", "./scripts/assemble-video.mjs"],
    "/admin/bibliotheque/skill/*": ["./training/ia-v2/dist/*.zip"],
    /* The AI team's skills, to import into Claude or ChatGPT (lib/agents/skill-download.ts). */
    "/admin/equipe/skill/*": ["./skills/agents/dist/*.zip"],
    "/ia/calendrier/*/skill/*": ["./training/ia-v2/dist/*.zip"],
    "/plan-de-lecture": ["./lib/reading-plan/template.html"],
    "/admin/marketing": ["./lib/marketing/fonts/**"],
    /* Agents and Ben draw the brand templates there too (lib/marketing/compose-templates.tsx). */
    "/admin/blog/[id]": ["./lib/marketing/fonts/**"],
    "/api/mcp": ["./lib/marketing/fonts/**"],
    "/api/cron/*": ["./lib/marketing/fonts/**"],
    /* The share image reads the same fonts and Ben's photo (lib/og/share-image.tsx). */
    "/opengraph-image": ["./lib/marketing/fonts/**", "./lib/og/**"],
    "/twitter-image": ["./lib/marketing/fonts/**", "./lib/og/**"],
    "/ia/opengraph-image": ["./lib/marketing/fonts/**", "./lib/og/**"],
    "/ia/twitter-image": ["./lib/marketing/fonts/**", "./lib/og/**"],
    /* The library's documents are Markdown files read at runtime (lib/library.ts). */
    "/admin/bibliotheque": ["./content/library/**"],
    "/admin/bibliotheque/[slug]": ["./content/library/**"],
    "/ia/fiches": ["./content/library/**"],
    "/admin/bibliotheque/presentation/[name]": ["./content/library/files/**"],
  },
  /* A LinkedIn post may carry an image of up to 4 MB (lib/linkedin.ts); the default is 1 MB. */
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
