import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Resend webhooks are signed by Svix: HMAC-SHA256 of « id.timestamp.body »
 * with the base64 secret after « whsec_ », compared to each « v1,… » of the
 * svix-signature header, within 5 minutes. Pure: tested.
 */
export function verifySvix(input: { secret: string; id: string | null; timestamp: string | null; signature: string | null; body: string; now: Date }): boolean {
  const { secret, id, timestamp, signature, body } = input;
  if (!secret.startsWith("whsec_") || !id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(input.now.getTime() / 1000 - ts) > 300) return false;
  let key: Buffer;
  try {
    key = Buffer.from(secret.slice(6), "base64");
  } catch {
    return false;
  }
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest();
  return signature.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const got = Buffer.from(value, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}
