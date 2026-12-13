/**
 * The e-mail charter (Ben, 13/12/2026, prototype validated): every e-mail of
 * the platform is written as plain text and dressed here, per brand. Same
 * frame for both: navy band with the brand, a coloured rule, a white card of
 * 600 px, one action button, the signature, and a footer with the domain and
 * the one-click unsubscribe link.
 *
 * - CISSP Bootcamp: the site's green for the rule and the button.
 * - Bâtisseur IA: the site's world (navy, green, plan blue, condensed
 *   capitals); the tape yellow only on the label and the action button.
 *
 * Pure and email-safe: tables, inline styles, system fonts, no image.
 * The text version is always sent alongside.
 */

export type Brand = "cissp" | "ia";

type Palette = { paper: string; ink: string; muted: string; line: string; rule: string; button: string; buttonInk: string; link: string; name: string; domain: string; label: string };

const PALETTE: Record<Brand, Palette> = {
  cissp: { paper: "#F7F8F6", ink: "#071A33", muted: "#607085", line: "#DFE5E8", rule: "#0F8E73", button: "#0F8E73", buttonInk: "#FFFFFF", link: "#0D6D5B", name: "CISSP Bootcamp", domain: "cisspbootcamp.online", label: "#17B890" },
  ia: { paper: "#F3F5F2", ink: "#071A33", muted: "#5E6E80", line: "#D7DED8", rule: "#17B890", button: "#F5B700", buttonInk: "#071A33", link: "#2F6FB5", name: "Bâtisseur IA", domain: "batisseur-ia.com", label: "#F5B700" },
};

const BODY_FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const CONDENSED = "'Arial Narrow','Roboto Condensed',Arial,sans-serif";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const URL_RE = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g;
const linkify = (escaped: string, color: string) => escaped.replace(URL_RE, (u) => `<a href="${u}" style="color:${color};word-break:break-all">${u}</a>`);
const bold = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");

/** Which brand an e-mail belongs to, from its sender name. */
export function brandOf(fromName: string | undefined): Brand {
  return fromName && /Bâtisseur IA/i.test(fromName) ? "ia" : "cissp";
}

/** The subject without the brand suffix, as the e-mail's title. */
export function titleOf(subject: string): string {
  return subject.replace(/\s*[·|—-]\s*(Bâtisseur IA|CISSP Bootcamp)\s*$/i, "").trim();
}

type Block = { kind: "p"; text: string } | { kind: "list"; ordered: boolean; items: string[] } | { kind: "button"; label: string; url: string } | { kind: "link"; label: string; url: string };

/** Pure: the text cut into paragraphs, lists, actions, and the footer (after a « — » line). */
export function parseEmail(text: string): { blocks: Block[]; unsubscribe: string | null; footer: string[] } {
  const [main, ...rest] = text.replace(/\r\n/g, "\n").split(/\n—\s*\n|\n-{2,}\s*\n/);
  const footerText = rest.join("\n");
  const all = `${main}\n${footerText}`;
  const unsubscribe = all.match(/https?:\/\/\S+\/desinscription\/\S+/)?.[0]?.replace(/[.,;)]+$/, "") ?? null;
  const footer = footerText.split("\n").map((l) => l.trim()).filter((l) => l && !(unsubscribe && l.includes(unsubscribe)));
  const blocks: Block[] = [];
  let buttons = 0;
  for (const raw of main.split(/\n{2,}/)) {
    const para = raw.trim();
    if (!para) continue;
    if (unsubscribe && para.includes(unsubscribe)) continue;
    const lines = para.split("\n").map((l) => l.trim());
    const action = lines.length === 1 ? para.match(/^(.{3,90}?)\s*:\s*(https?:\/\/\S+)$/) : null;
    if (action) {
      const label = action[1];
      blocks.push(buttons++ === 0 ? { kind: "button", label, url: action[2] } : { kind: "link", label, url: action[2] });
      continue;
    }
    // « Votre appel est confirmé : » followed by dash lines: a sentence, then its list.
    if (lines.length > 2 && !/^[-•]\s+/.test(lines[0]) && lines.slice(1).every((l) => /^[-•]\s+/.test(l))) {
      blocks.push({ kind: "p", text: lines[0] });
      blocks.push({ kind: "list", ordered: false, items: lines.slice(1).map((l) => l.replace(/^[-•]\s+/, "")) });
      continue;
    }
    if (lines.every((l) => /^[-•]\s+/.test(l))) {
      blocks.push({ kind: "list", ordered: false, items: lines.map((l) => l.replace(/^[-•]\s+/, "")) });
      continue;
    }
    if (lines.length > 1 && lines.every((l) => /^\d+[.)]\s+/.test(l))) {
      blocks.push({ kind: "list", ordered: true, items: lines.map((l) => l.replace(/^\d+[.)]\s+/, "")) });
      continue;
    }
    blocks.push({ kind: "p", text: para });
  }
  return { blocks, unsubscribe, footer };
}

function button(label: string, url: string, p: Palette, brand: Brand): string {
  const text = brand === "ia" ? `font:800 15px/1.2 ${CONDENSED};letter-spacing:.04em;text-transform:uppercase` : `font:700 15px/1.2 ${BODY_FONT}`;
  const shadow = brand === "ia" ? `box-shadow:3px 3px 0 ${p.ink};` : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 22px"><tr><td bgcolor="${p.button}" style="background:${p.button};border-radius:${brand === "ia" ? 2 : 8}px;${shadow}"><a href="${esc(url)}" style="display:inline-block;padding:13px 22px;color:${p.buttonInk};text-decoration:none;${text}">${esc(label)}</a></td></tr></table>`;
}

/** Pure: the branded HTML of a plain-text e-mail. */
export function brandedHtml(input: { text: string; subject: string; brand: Brand; domain?: string }): string {
  const p = PALETTE[input.brand];
  const domain = input.domain ?? p.domain;
  const { blocks, unsubscribe, footer } = parseEmail(input.text);
  const title = titleOf(input.subject);
  const firstText = blocks.find((b) => b.kind === "p") as { text: string } | undefined;
  const preheader = (firstText?.text ?? "").replace(/\s+/g, " ").slice(0, 120);

  const body = blocks
    .map((b) => {
      if (b.kind === "p") return `<p style="margin:0 0 14px;font:16px/1.6 ${BODY_FONT};color:${p.ink}">${bold(linkify(esc(b.text), p.link)).replace(/\n/g, "<br>")}</p>`;
      if (b.kind === "button") return button(b.label, b.url, p, input.brand);
      if (b.kind === "link") return `<p style="margin:10px 0 14px;font:15px/1.5 ${BODY_FONT}"><a href="${esc(b.url)}" style="color:${p.link}">${esc(b.label)}</a></p>`;
      if (input.brand === "ia") {
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px">${b.items.map((it, i) => `<tr><td style="padding:0 0 6px"><div style="border:1px solid ${p.line};border-left:4px solid ${p.rule};border-radius:6px;padding:8px 12px;font:15px/1.5 ${BODY_FONT};color:${p.ink}">${b.ordered ? `<b>${i + 1}.</b> ` : ""}${bold(linkify(esc(it), p.link))}</div></td></tr>`).join("")}</table>`;
      }
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag} style="margin:0 0 14px;padding-left:22px;font:16px/1.6 ${BODY_FONT};color:${p.ink}">${b.items.map((it) => `<li style="margin:0 0 4px">${bold(linkify(esc(it), p.link))}</li>`).join("")}</${tag}>`;
    })
    .join("\n");

  const head =
    input.brand === "ia"
      ? `<tr><td style="background:${p.ink};padding:20px 24px 22px;border-radius:10px 10px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font:700 16px/1 ${BODY_FONT};color:#FFFFFF"><span style="display:inline-block;width:16px;height:16px;border-radius:4px;background:${p.rule};vertical-align:-2px;margin-right:8px"></span>${p.name}</td>
<td align="right"><span style="display:inline-block;background:${p.label};color:${p.ink};font:700 11px/1 Consolas,'Courier New',monospace;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px">${esc(domain)}</span></td>
</tr></table>
${title ? `<p style="margin:16px 0 0;font:800 26px/1.05 ${CONDENSED};text-transform:uppercase;color:#FFFFFF">${esc(title)}</p>` : ""}
</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${p.rule}">&nbsp;</td></tr>`
      : `<tr><td style="background:${p.ink};padding:16px 24px;border-radius:10px 10px 0 0;font:700 17px/1 ${BODY_FONT};color:#FFFFFF">${p.name}</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${p.rule}">&nbsp;</td></tr>`;

  const cardTitle = input.brand === "cissp" && title ? `<p style="margin:0 0 14px;font:700 22px/1.25 ${BODY_FONT};color:${p.ink}">${esc(title)}</p>` : "";
  const foot = [
    ...footer.map((l) => linkify(esc(l), p.muted)),
    `${esc(domain)}${unsubscribe ? ` · <a href="${esc(unsubscribe)}" style="color:${p.muted}">Se désinscrire</a>` : ""}`,
  ].join("<br>");

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(input.subject)}</title></head>
<body style="margin:0;padding:0;background:${p.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${p.paper}" style="background:${p.paper}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
${head}
<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:24px;border:1px solid ${p.line};border-top:0;border-radius:0 0 10px 10px">
${cardTitle}${body}
</td></tr>
<tr><td align="center" style="padding:14px 8px 0;font:12px/1.6 ${BODY_FONT};color:${p.muted}">${foot}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}
