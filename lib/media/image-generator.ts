import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { type MediaBrand, brandedImagePrompt } from "@/lib/marketing/brand";
import type { ImageLook } from "@/lib/marketing/image-look";
import { generatePhoto, minimaxEnabled } from "@/lib/minimax";
import { generateOpenaiPhoto } from "@/lib/openai-image";

import { IMAGE_GENERATOR_KEY, type ImageGeneratorSettings, chooseImageGenerator, resolveImageGenerator } from "./image-generator-settings";

/**
 * The photograph of a post visual or a blog cover, from the generator Ben
 * chose in the admin (Ben, 19/12/2026): MiniMax by default, OpenAI when he
 * picks it. The same brand prompt goes to both. When OpenAI fails, the reason
 * is kept (integration alert + action log) and, if MiniMax is configured,
 * the photograph is drawn by MiniMax instead, with a notice that says so.
 */

export async function loadImageGenerator(): Promise<ImageGeneratorSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: IMAGE_GENERATOR_KEY } }).catch(() => null);
  return resolveImageGenerator(row?.value);
}

export async function saveImageGenerator(value: unknown): Promise<ImageGeneratorSettings> {
  const parsed = resolveImageGenerator(value);
  await prisma.siteSetting.upsert({ where: { key: IMAGE_GENERATOR_KEY }, create: { key: IMAGE_GENERATOR_KEY, value: parsed }, update: { value: parsed } });
  return parsed;
}

/** Whether some generator can draw a photograph now: MiniMax, or an OpenAI key. Sync, for the pages and the autopilot. */
export function imageGeneratorReady(): boolean {
  return minimaxEnabled() || Boolean(process.env.OPENAI_API_KEY?.trim());
}

export type BrandPhoto =
  | { ok: true; bytes: Uint8Array; type: string; prompt: string; model: string; provider: "minimax" | "openai"; notice?: string }
  | { ok: false; error: string };

export async function generateBrandPhoto(scene: string, aspectRatio: string, kind: MediaBrand = "cert", look?: ImageLook): Promise<BrandPhoto> {
  const choice = chooseImageGenerator(await loadImageGenerator(), process.env);
  if (choice.ok && choice.provider === "minimax") return withProvider(await generatePhoto(scene, aspectRatio, kind, look), "minimax");

  const prompt = brandedImagePrompt(scene, kind, look);
  const model = choice.ok ? choice.model : "";
  const openai = choice.ok ? await generateOpenaiPhoto(prompt, aspectRatio, choice.model) : { ok: false as const, error: choice.error };
  if (openai.ok) return { ok: true, bytes: openai.bytes, type: openai.type, prompt, model: `openai:${openai.model}`, provider: "openai" };

  // The reason is always kept (Ben, 16/12: « les raisons doivent toujours être dites »).
  console.error("[image] OpenAI", openai.error);
  const status = "status" in openai ? openai.status : undefined;
  const code = "code" in openai ? openai.code : undefined;
  await reportIntegrationError("openai", { status: status ?? (choice.ok ? 503 : 400), code, message: openai.error }).catch(() => undefined);
  const fallback = minimaxEnabled();
  await prisma.actionLog.create({ data: { type: "image_generator_failed", payload: { provider: "openai", model, reason: openai.error.slice(0, 300), fellBackTo: fallback ? "minimax" : null } } }).catch(() => undefined);
  if (!fallback) return { ok: false, error: `${openai.error} (MiniMax n'est pas configuré pour prendre le relais.)` };

  const mini = await generatePhoto(scene, aspectRatio, kind, look);
  if (!mini.ok) return { ok: false, error: `OpenAI a échoué (${openai.error}), puis MiniMax aussi (${mini.error}).` };
  return { ...withProvider(mini, "minimax"), notice: `Image faite par MiniMax : OpenAI a échoué (${openai.error}).` } as BrandPhoto;
}

function withProvider(photo: Awaited<ReturnType<typeof generatePhoto>>, provider: "minimax"): BrandPhoto {
  return photo.ok ? { ...photo, provider } : photo;
}
