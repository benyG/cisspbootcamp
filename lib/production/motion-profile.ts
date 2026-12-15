import { z } from "zod/v4";

import { brandIdSchema, httpsUrl } from "@/lib/brand-kit/schema";
import { GROUNDS, PRODUCT_SCENE_TYPES } from "@/lib/marketing/motion/product-scenes";

/**
 * The motion profile (provider adaptation, NOT an EBOS contract): what the
 * motion engine of this platform can add to a brand's canonical kit, given
 * by the agent with the mission when the brand wants it. The canonical
 * brand-kit.v1 accepts no field beyond its own (additionalProperties false),
 * so the product colours, the mascot, the footer without signature, the
 * product scenes and the grounds validated with Ben (15/12) travel here,
 * beside the kit, never inside it: the kit and its fingerprint stay the
 * brand's own. Optional: without it, a video uses the kit alone.
 *
 * To make these fields part of the contract, EBOS would add them to
 * brand-kit.v1 (an additive v1.x change); this file then goes.
 */
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const motionProfileSchema = z
  .object({
    brand_id: brandIdSchema,
    /** The product's own colours: its dark product stage, its neon, its functional roles. */
    roles: z.object({ stage: hex, stage_deep: hex, neon: hex, ai: hex, service: hex, artifact: hex, danger: hex, info: hex, badge: hex, story: hex }).partial().strict().optional(),
    /** The brand's mascot, a transparent PNG drawn as it is (never redrawn, never flipped). */
    mascot: z.object({ url: httpsUrl, format: z.literal("png") }).strict().optional(),
    /** false: the footer carries the logo and the site only, without the signature. */
    footer_signature: z.boolean().optional(),
    /** The product scenes the brand allows beyond the common ones. */
    scenes: z.array(z.enum(PRODUCT_SCENE_TYPES)).max(PRODUCT_SCENE_TYPES.length).optional(),
    /** The grounds its videos alternate. */
    grounds: z.array(z.enum(GROUNDS)).min(1).max(GROUNDS.length).optional(),
  })
  .strict();

export type MotionProfile = z.infer<typeof motionProfileSchema>;
