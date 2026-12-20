/**
 * One photograph from OpenAI's image API (Ben, 19/12/2026), for when the
 * image generator is set to OpenAI in the admin. POST /v1/images/generations;
 * GPT image models always answer in base64 (data[0].b64_json) and refuse
 * the legacy response_format. Only the three standard sizes are asked, as
 * every GPT image model takes them; the layout crops to the channel's
 * canvas afterwards. The key is read from OPENAI_API_KEY, never echoed.
 */

const base = () => (process.env.OPENAI_BASE_URL ?? "https://api.openai.com").replace(/\/$/, "");

/** Pure: the standard GPT image size closest to an aspect ratio (« 3:4 », « 16:9 »…). */
export function openaiImageSize(aspectRatio: string): "1024x1024" | "1024x1536" | "1536x1024" {
  const [w, h] = aspectRatio.split(":").map(Number);
  if (!w || !h) return "1024x1024";
  const ratio = w / h;
  if (ratio < 0.9) return "1024x1536";
  if (ratio > 1.1) return "1536x1024";
  return "1024x1024";
}

type ImageErrorBody = { error?: { message?: string; code?: string | null; type?: string } } | null;

/** Pure: what a refused call means for Ben, with OpenAI's own words when they help, never the key. */
export function openaiImageError(status: number, body: ImageErrorBody, model: string): string {
  const code = body?.error?.code ?? "";
  const said = (body?.error?.message ?? "").replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-…").slice(0, 200);
  if (status === 401) return "OpenAI refuse la clé : vérifiez OPENAI_API_KEY sur Vercel.";
  if (status === 403) return `OpenAI refuse l'accès au modèle « ${model} » pour cette clé${said ? ` (${said})` : ""} : vérifiez dans votre compte OpenAI les modèles d'images autorisés, ou saisissez-en un autre dans l'admin.`;
  if (status === 404 || code === "model_not_found") return `OpenAI ne trouve pas le modèle « ${model} » : vérifiez son nom dans Admin › Marketing › Studio.`;
  if (status === 429 && code === "insufficient_quota") return "OpenAI : plus de crédit sur ce compte. Ajoutez du solde sur platform.openai.com › Billing.";
  if (status === 429) return "OpenAI : trop de demandes à la fois. Réessayez dans une minute.";
  if (status === 400 && code === "moderation_blocked") return "OpenAI a refusé la scène (filtre de contenu) : reformulez-la.";
  if (status === 400) return `OpenAI a refusé la demande : ${said || "requête invalide"}`;
  return `OpenAI a répondu ${status}${said ? ` : ${said}` : ""}.`;
}

export type OpenaiPhoto = { ok: true; bytes: Uint8Array; type: string; model: string } | { ok: false; error: string; status?: number; code?: string };

export async function generateOpenaiPhoto(prompt: string, aspectRatio: string, model: string): Promise<OpenaiPhoto> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return { ok: false, error: "La clé OPENAI_API_KEY n'est pas configurée sur Vercel." };
  try {
    const res = await fetch(`${base()}/v1/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, n: 1, size: openaiImageSize(aspectRatio), quality: "high", output_format: "png" }),
      signal: AbortSignal.timeout(180_000),
    });
    const body = (await res.json().catch(() => null)) as ({ data?: Array<{ b64_json?: string }> } & NonNullable<ImageErrorBody>) | null;
    if (!res.ok) return { ok: false, status: res.status, code: body?.error?.code ?? undefined, error: openaiImageError(res.status, body, model) };
    const b64 = body?.data?.[0]?.b64_json;
    if (!b64) return { ok: false, error: "OpenAI n'a pas rendu d'image." };
    const bytes = new Uint8Array(Buffer.from(b64, "base64"));
    const type = bytes[0] === 0x89 ? "image/png" : bytes[0] === 0xff ? "image/jpeg" : bytes[0] === 0x52 ? "image/webp" : "image/png";
    return { ok: true, bytes, type, model };
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { ok: false, error: timeout ? "OpenAI n'a pas répondu à temps (3 minutes)." : "Appel à OpenAI impossible (réseau)." };
  }
}
