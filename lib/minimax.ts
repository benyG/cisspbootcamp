import { get, put } from "@vercel/blob";

import { prisma } from "@/lib/db";
import { reportIntegrationError } from "@/lib/integration-alerts-server";
import { type MediaBrand, brandedImagePrompt, brandedVideoPrompt } from "@/lib/marketing/brand";
import type { ImageLook } from "@/lib/marketing/image-look";

/**
 * MiniMax text-to-video for the TikTok posts (Ben, 03/10), over plain
 * fetch: create a task, poll it, fetch the file and copy it to private Blob
 * storage, since MiniMax download links expire. One call makes one clip of
 * 6 seconds; a 15 to 30 second TikTok is assembled from several clips.
 * Model and resolution are environment settings, so a new MiniMax model is
 * a Vercel change, not a code change.
 */

const config = () => ({
  apiKey: process.env.MINIMAX_API_KEY ?? "",
  groupId: process.env.MINIMAX_GROUP_ID ?? "",
  baseUrl: (process.env.MINIMAX_BASE_URL ?? "https://api.minimax.io").replace(/\/$/, ""),
  model: process.env.MINIMAX_VIDEO_MODEL ?? "MiniMax-Hailuo-02",
  resolution: process.env.MINIMAX_VIDEO_RESOLUTION ?? "768P",
  imageModel: process.env.MINIMAX_IMAGE_MODEL ?? "image-01",
});

export const CLIP_SECONDS = 6;
/** A task still running after this long is marked failed (MiniMax usually takes a few minutes). */
export const GIVE_UP_MINUTES = 60;

export function minimaxEnabled(): boolean {
  return Boolean(config().apiKey);
}

type BaseResp = { status_code?: number; status_msg?: string };

class MinimaxError extends Error {}

async function call<T extends { base_resp?: BaseResp }>(path: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<T> {
  const { apiKey, baseUrl } = config();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    throw new MinimaxError(`MiniMax a répondu ${response.status} : ${text.slice(0, 200)}`);
  }
  if (!response.ok || (data.base_resp?.status_code ?? 0) !== 0) {
    const msg = data.base_resp?.status_msg ?? text.slice(0, 200);
    // MiniMax answers 200 with its own codes: 1004 key refused, 1008 balance empty, 1002 rate limit.
    const code = data.base_resp?.status_code;
    await reportIntegrationError("minimax", { status: code === 1004 ? 401 : code === 1008 ? 402 : code === 1002 ? 429 : response.status, message: msg });
    // MiniMax's own words stay in the message (11/12): « clé refusée » alone hid what really failed, and where.
    const step = path.split("?")[0];
    throw new MinimaxError(response.status === 401 || code === 1004 ? `Clé MiniMax refusée sur ${step} (code ${code ?? response.status} : ${msg}) : vérifiez MINIMAX_API_KEY sur Vercel.` : `MiniMax : ${msg}`);
  }
  return data;
}

/** Pure: MiniMax task status → ours. */
export function mapStatus(status: string | undefined): "queued" | "processing" | "done" | "failed" {
  switch ((status ?? "").toLowerCase()) {
    case "success":
      return "done";
    case "fail":
    case "failed":
      return "failed";
    case "processing":
      return "processing";
    default:
      return "queued";
  }
}

/**
 * Starts one clip for a post, or for an animation's scene (« Les deux »). The brand's film rules are added to Ben's
 * prompt (lib/marketing/brand.ts); a first frame, when given, is one of the
 * post's generated photographs, so the clip opens on the brand's image.
 */
export async function startVideo(owner: { postId?: number | null; animationId?: number | null }, prompt: string, firstFrame?: { bytes: Uint8Array; type: string } | null, kind: MediaBrand = "cert", role?: "background" | "opening" | "performance"): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  if (!minimaxEnabled()) return { ok: false, error: "La clé MINIMAX_API_KEY n'est pas configurée sur Vercel." };
  const { model, resolution } = config();
  try {
    const task = await call<{ task_id: string; base_resp?: BaseResp }>("/v1/video_generation", {
      method: "POST",
      body: JSON.stringify({
        model,
        // Under an animation's text the clip stays calm; alone at the opening of a TikTok it may move more.
        prompt: brandedVideoPrompt(prompt, kind, role ?? (owner.animationId ? "background" : "opening")),
        duration: CLIP_SECONDS,
        resolution,
        ...(firstFrame ? { first_frame_image: `data:${firstFrame.type};base64,${Buffer.from(firstFrame.bytes).toString("base64")}` } : {}),
      }),
    });
    const row = await prisma.marketingVideo.create({ data: { postId: owner.postId ?? null, animationId: owner.animationId ?? null, prompt, model, duration: CLIP_SECONDS, taskId: task.task_id } });
    return { ok: true, id: row.id };
  } catch (error) {
    console.error("[minimax] création", error);
    return { ok: false, error: error instanceof Error ? error.message : "La création de la vidéo a échoué." };
  }
}

/**
 * The download link of a finished clip. The key alone is enough (MiniMax's current API); a MINIMAX_GROUP_ID that
 * does not match the key made this step fail with « token not match group » although the clip was ready (11/12),
 * so the GroupId is only tried when the call without it is refused.
 */
async function retrieveFile(fileId: string): Promise<{ file?: { download_url?: string } }> {
  type File = { file?: { download_url?: string }; base_resp?: BaseResp };
  const path = `/v1/files/retrieve?file_id=${encodeURIComponent(fileId)}`;
  const { groupId } = config();
  try {
    return await call<File>(path);
  } catch (error) {
    if (!groupId.trim()) throw error;
    return call<File>(`${path}&GroupId=${encodeURIComponent(groupId.trim())}`);
  }
}

/** Checks one pending clip; when MiniMax is done, copies the file to Blob. */
export async function syncVideo(id: number, now = new Date()): Promise<void> {
  const row = await prisma.marketingVideo.findUnique({ where: { id } });
  if (!row || row.status === "done" || row.status === "failed") return;
  if (now.getTime() - row.createdAt.getTime() > GIVE_UP_MINUTES * 60_000) {
    // The last reason MiniMax gave, if any, says why (a key, a balance, a refused prompt).
    await prisma.marketingVideo.update({ where: { id }, data: { status: "failed", error: (row.error ? `${row.error.replace(/^Suivi en attente : /, "")} (abandonné après une heure)` : "Pas de résultat après une heure : relancez la génération.").slice(0, 300) } });
    return;
  }
  try {
    const task = await call<{ status?: string; file_id?: string; base_resp?: BaseResp }>(`/v1/query/video_generation?task_id=${encodeURIComponent(row.taskId)}`);
    const status = mapStatus(task.status);
    if (status === "failed") {
      await prisma.marketingVideo.update({ where: { id }, data: { status, error: "MiniMax n'a pas pu générer ce plan : reformulez le prompt." } });
      return;
    }
    if (status !== "done" || !task.file_id) {
      if (status !== row.status) await prisma.marketingVideo.update({ where: { id }, data: { status } });
      return;
    }
    const file = await retrieveFile(task.file_id);
    if (!file.file?.download_url) throw new MinimaxError("MiniMax n'a pas donné de lien de téléchargement.");
    const download = await fetch(file.file.download_url, { signal: AbortSignal.timeout(60_000) });
    if (!download.ok) throw new MinimaxError(`Téléchargement de la vidéo refusé (${download.status}).`);
    const blob = await put(`marketing-videos/${row.postId ? `post-${row.postId}` : `animation-${row.animationId}`}-video-${row.id}.mp4`, Buffer.from(await download.arrayBuffer()), { access: "private", contentType: "video/mp4", addRandomSuffix: true });
    await prisma.marketingVideo.update({ where: { id }, data: { status: "done", blobPathname: blob.pathname, error: null } });
  } catch (error) {
    console.error("[minimax] suivi", row.id, error);
    // Any error while following a clip leaves it pending, with MiniMax's reason shown; the next check retries until
    // GIVE_UP_MINUTES. The key launched this clip, so a refusal here is not final (11/12).
    if (error instanceof MinimaxError) await prisma.marketingVideo.update({ where: { id }, data: { error: `Suivi en attente : ${error.message}`.slice(0, 300) } });
  }
}

/** Cron, every 15 minutes: clips still pending from the last day. */
export async function syncPendingVideos(now = new Date()): Promise<number> {
  if (!minimaxEnabled()) return 0;
  const pending = await prisma.marketingVideo.findMany({ where: { status: { in: ["queued", "processing"] }, createdAt: { gt: new Date(now.getTime() - 24 * 3_600_000) } }, select: { id: true }, take: 20 });
  for (const v of pending) await syncVideo(v.id, now);
  return pending.length;
}

/** The bytes of a stored file (clip or image), for the admin-only routes. */
export async function readStored(pathname: string): Promise<ReadableStream<Uint8Array> | null> {
  const result = await get(pathname, { access: "private" });
  return result && result.statusCode === 200 ? result.stream : null;
}

/** A stored file as a stream with its size, to serve it without holding it in memory (a Vercel function answers 4.5 MB at most unless it streams). */
export async function readStoredSized(pathname: string): Promise<{ stream: ReadableStream<Uint8Array>; size: number | null } | null> {
  const result = await get(pathname, { access: "private" });
  return result && result.statusCode === 200 ? { stream: result.stream, size: result.blob.size ?? null } : null;
}

export async function readBytes(pathname: string): Promise<Uint8Array | null> {
  const stream = await readStored(pathname);
  return stream ? new Uint8Array(await new Response(stream).arrayBuffer()) : null;
}

/**
 * One photograph (Ben, 03/10): the scene wrapped in the brand's photography
 * rules, no text drawn by the model. Synchronous on MiniMax's side (a few
 * seconds to a minute). MiniMax's own prompt rewriting stays off, so the
 * brand rules reach the model as written.
 */
export async function generatePhoto(scene: string, aspectRatio: string, kind: MediaBrand = "cert", look?: ImageLook): Promise<{ ok: true; bytes: Uint8Array; type: string; prompt: string; model: string } | { ok: false; error: string }> {
  if (!minimaxEnabled()) return { ok: false, error: "La clé MINIMAX_API_KEY n'est pas configurée sur Vercel." };
  const { imageModel } = config();
  const prompt = brandedImagePrompt(scene, kind, look);
  try {
    const result = await call<{ data?: { image_base64?: string[] }; metadata?: { failed_count?: string | number }; base_resp?: BaseResp }>(
      "/v1/image_generation",
      { method: "POST", body: JSON.stringify({ model: imageModel, prompt, aspect_ratio: aspectRatio, response_format: "base64", n: 1, prompt_optimizer: false }) },
      90_000,
    );
    const b64 = result.data?.image_base64?.[0];
    if (!b64) return { ok: false, error: "MiniMax n'a pas rendu d'image (scène refusée par son filtre ?) : reformulez la scène." };
    const bytes = new Uint8Array(Buffer.from(b64, "base64"));
    return { ok: true, bytes, type: bytes[0] === 0x89 ? "image/png" : "image/jpeg", prompt, model: imageModel };
  } catch (error) {
    console.error("[minimax] image", error);
    return { ok: false, error: error instanceof Error ? error.message : "La génération de l'image a échoué." };
  }
}

/**
 * The French voices this MiniMax account may use (its system voices and the
 * ones it cloned or designed), for the Santé page when the configured voice
 * is refused: Ben copies one identifier into MINIMAX_VOICE_ID.
 */
export async function frenchVoices(): Promise<string[]> {
  if (!minimaxEnabled()) return [];
  type Voice = { voice_id?: string; voice_name?: string };
  const r = await call<{ system_voice?: Voice[]; voice_cloning?: Voice[]; voice_generation?: Voice[]; base_resp?: BaseResp }>("/v1/get_voice", { method: "POST", body: JSON.stringify({ voice_type: "all" }) }, 15_000);
  const all = [...(r.voice_cloning ?? []), ...(r.voice_generation ?? []), ...(r.system_voice ?? [])];
  return [...new Set(all.filter((v) => /french|fran[cç]ais/i.test(`${v.voice_id ?? ""} ${v.voice_name ?? ""}`)).map((v) => v.voice_id!).filter(Boolean))].slice(0, 12);
}

/**
 * A voice-over (lot 6): MiniMax's speech synthesis reads a French text.
 * The voice and the model are set on Vercel (MINIMAX_VOICE_ID,
 * MINIMAX_SPEECH_MODEL) without a code change. Returns the MP3 and its
 * length when MiniMax gives it.
 */
/** The voice used when none is set, or when the one set does not exist on the account. */
export const DEFAULT_VOICE_ID = "French_MaleNarrator";
export const DEFAULT_SPEECH_MODEL = "speech-02-hd";

/** The voice and model in use, as one string (the Santé test retests when it changes). */
export const speechSetting = () => `${process.env.MINIMAX_VOICE_ID?.trim() || DEFAULT_VOICE_ID}|${process.env.MINIMAX_SPEECH_MODEL?.trim() || DEFAULT_SPEECH_MODEL}`;

/** A brand's own voice (its charter's studio profile): its voice id, speed and language. Absent: the platform's voice, in French. */
export type VoiceChoice = { voiceId?: string; speed?: number; language?: string };

export async function generateSpeech(text: string, choice: VoiceChoice = {}): Promise<{ ok: true; bytes: Uint8Array; seconds: number | null; fellBack?: string } | { ok: false; error: string }> {
  if (!minimaxEnabled()) return { ok: false, error: "La clé MINIMAX_API_KEY n'est pas configurée sur Vercel." };
  // A brand that speaks another language never gets the platform's French voice by default.
  const own = VOICE_BY_LANGUAGE[choice.language ?? "fr"];
  const fallback = own ?? DEFAULT_VOICE_ID;
  const configured = choice.voiceId?.trim() || own || process.env.MINIMAX_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
  const opts = { speed: choice.speed ?? 1, boost: LANGUAGE_BOOST[choice.language ?? "fr"] ?? "auto" };
  const first = await speak(text, configured, opts);
  // Ben's rule (11/12): a voice that does not exist on the account falls back to the default one, never to no voice.
  if (!first.ok && configured !== fallback && /voice id/i.test(first.error)) {
    const again = await speak(text, fallback, opts);
    return again.ok ? { ...again, fellBack: configured } : again;
  }
  return first;
}

/** The voice of a language other than French when the brand's charter names none (MiniMax's own system voices). */
const VOICE_BY_LANGUAGE: Record<string, string> = { en: "English_expressive_narrator" };

/** What the voice reads: an acronym stuck to a word is said apart (« CTFFactory » is read « CTF Factory »). Pure. */
export const spoken = (text: string) => text.replace(/(\p{Lu}{2,})(\p{Lu}\p{Ll}+)/gu, "$1 $2");

/** MiniMax's language boost for a brand's language (ISO 639-1). */
const LANGUAGE_BOOST: Record<string, string> = { fr: "French", en: "English", es: "Spanish", pt: "Portuguese", de: "German", it: "Italian", ar: "Arabic" };

async function speak(text: string, voiceId: string, opts: { speed: number; boost: string } = { speed: 1, boost: "French" }): Promise<{ ok: true; bytes: Uint8Array; seconds: number | null } | { ok: false; error: string }> {
  const body = spoken(text).trim().slice(0, 3000);
  if (!body) return { ok: false, error: "Rien à lire." };
  try {
    const result = await call<{ data?: { audio?: string }; extra_info?: { audio_length?: number }; base_resp?: BaseResp }>(
      "/v1/t2a_v2",
      {
        method: "POST",
        body: JSON.stringify({
          // Trimmed: a value pasted into Vercel with a space or a line break is refused (« voice id not exist »).
          model: process.env.MINIMAX_SPEECH_MODEL?.trim() || DEFAULT_SPEECH_MODEL,
          text: body,
          stream: false,
          language_boost: opts.boost,
          output_format: "hex",
          voice_setting: { voice_id: voiceId, speed: opts.speed, vol: 1, pitch: 0 },
          audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
        }),
      },
      60_000,
    );
    const hex = result.data?.audio ?? "";
    if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex.slice(0, 64))) return { ok: false, error: "MiniMax n'a pas renvoyé d'audio." };
    const bytes = new Uint8Array(Buffer.from(hex, "hex"));
    const ms = result.extra_info?.audio_length;
    return { ok: true, bytes, seconds: typeof ms === "number" && ms > 0 ? ms / 1000 : null };
  } catch (error) {
    console.error("[minimax] voix", error);
    return { ok: false, error: error instanceof MinimaxError ? error.message : "La synthèse vocale a échoué." };
  }
}
