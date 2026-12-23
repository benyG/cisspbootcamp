import { Resend } from "resend";

import { withSenderName } from "@/lib/ia-brand";
import { iaDomain } from "@/lib/ia-domain";

import { brandOf, brandedHtml } from "./branded";

/**
 * Transactional e-mail through Resend (SPECS A8).
 *
 * Without RESEND_API_KEY the message is logged instead of sent, so every flow
 * stays runnable in development and in preview deployments. The caller learns
 * which happened.
 */
export type EmailResult = { sent: true; id: string | null } | { sent: false; reason: string };

export type EmailAttachment = { filename: string; content: Buffer };

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachment[];
  /** Display name instead of the default one (Bâtisseur IA e-mails); same address. */
  fromName?: string;
  /** Where "Reply" goes: the visitor of a hand-over question, for Ben. */
  replyTo?: string;
  /** false for the integration alerts themselves: a Resend failure there is recorded by the caller. */
  report?: boolean;
  /** Extra headers (List-Unsubscribe for prospecting, 19/12). */
  headers?: Record<string, string>;
  /** Resend keeps one e-mail per key for 24 h: a retry never sends twice. */
  idempotencyKey?: string;
}): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = withSenderName(process.env.EMAIL_FROM ?? "CISSP Bootcamp <bonjour@cisspbootcamp.online>", input.fromName);

  if (!apiKey) {
    console.warn(`[email] RESEND_API_KEY absent — non envoyé à ${input.to} : ${input.subject}`);
    return { sent: false, reason: "RESEND_API_KEY manquante" };
  }

  const resend = new Resend(apiKey);
  // Loaded lazily: the alerts module needs the database and env, which plain e-mail sending does not.
  const alerts = () => (input.report === false ? null : import("@/lib/integration-alerts-server").catch(() => null));
  const { data, error } = await resend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html ?? emailHtml(input),
    attachments: input.attachments?.map((a) => ({ filename: a.filename, content: a.content })),
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    ...(input.headers ? { headers: input.headers } : {}),
  }, input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined);

  if (error) {
    console.error("[email] échec Resend", error);
    await (await alerts())?.reportIntegrationError("email", error);
    return { sent: false, reason: error.message };
  }

  await (await alerts())?.reportIntegrationSuccess("email");
  return { sent: true, id: data?.id ?? null };
}

/** The charter's HTML for a plain-text e-mail, dressed for its brand (lib/messaging/branded.ts). */
export function emailHtml(input: { text: string; subject: string; fromName?: string }): string {
  const brand = brandOf(input.fromName);
  return brandedHtml({ text: input.text, subject: input.subject, brand, domain: brand === "ia" ? (iaDomain() ?? undefined) : undefined });
}

/** Minimal, readable HTML for plain-text drafts: paragraphs and line breaks. */
export function textToHtml(text: string): string {
  const escape = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escape(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("\n");

  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:16px;line-height:1.55;color:#0f172a;max-width:600px">${paragraphs}</div>`;
}
