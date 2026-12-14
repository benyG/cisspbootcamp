import { createHash, randomBytes, randomUUID } from "node:crypto";

import { type APIRequestContext, type Browser, type Page, expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

/**
 * EBOS recette (#186): an MCP request and its amendments through the real
 * plug, on the throwaway test base. Two agents registered by OAuth; the
 * author prepares an e-mail, prepares it again (one request), amends it
 * (twice at once: one wins), the other agent cannot touch it; Ben's page
 * shows the amended version and his refusal runs nothing. Nothing is sent:
 * the e-mail is only prepared, then refused.
 */

const CALLBACK = "http://127.0.0.1:9/recette-demandes";
type Rpc = { result?: { content?: Array<{ text: string }>; isError?: boolean }; error?: { message: string } };

async function adminPage(browser: Browser, baseURL: string): Promise<Page> {
  const name = "authjs.session-token";
  const secret = process.env.AUTH_SECRET;
  const email = process.env.ADMIN_EMAIL;
  if (!secret || !email || new URL(baseURL).hostname !== "127.0.0.1") throw new Error("Ce test exige un serveur de recette local et le compte de test Auth.js.");
  const context = await browser.newContext();
  await context.addCookies([{ name, value: await encode({ secret, salt: name, token: { email } }), url: baseURL, httpOnly: true }]);
  await context.route("http://127.0.0.1:9/**", (route) => route.fulfill({ status: 200, body: "ok" }));
  return context.newPage();
}

/** Registers an agent, consents « Lecture et actions » as Ben, returns its client id and a caller. */
async function agent(request: APIRequestContext, page: Page, label: string) {
  const reg = await request.post("/api/mcp/register", { data: { redirect_uris: [CALLBACK], client_name: label } });
  expect(reg.status()).toBe(201);
  const clientId = (await reg.json()).client_id as string;
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  await page.goto(`/admin/mcp/autoriser?${new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: "S256", state: "x" })}`);
  await page.getByRole("button", { name: "Lecture et actions" }).click();
  await page.waitForURL(/127\.0\.0\.1:9\/recette-demandes/);
  const code = new URL(page.url()).searchParams.get("code")!;
  const tok = await request.post("/api/mcp/token", { form: { grant_type: "authorization_code", code, redirect_uri: CALLBACK, code_verifier: verifier, client_id: clientId } });
  expect(tok.status()).toBe(200);
  const token = (await tok.json()).access_token as string;
  let n = 0;
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = await request.post("/api/mcp", { headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, data: { jsonrpc: "2.0", id: ++n, method: "tools/call", params: { name, arguments: args } } });
    expect(res.status()).toBe(200);
    const r: Rpc = await res.json();
    const text = r.result?.content?.[0]?.text ?? r.error?.message ?? "";
    const isError = Boolean(r.result?.isError || r.error);
    return { isError, text, data: isError ? null : JSON.parse(text) };
  };
  return { clientId, call };
}

test("demande MCP : préparée une fois, modifiée par son seul auteur, une modification à la fois, refusée par Ben sans envoi", async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000);
  if (!baseURL) throw new Error("baseURL manquante");
  const db = new PrismaClient();
  const tag = randomUUID().slice(0, 8);
  const clients: string[] = [];
  let leadId = 0;
  try {
    const lead = await db.lead.create({ data: { firstName: "Recette", lastName: `Demandes ${tag}`, email: `e2e-demandes-${tag}@example.com`, country: "CM", tier: "africa", consentAt: new Date(), source: "recette", unsubscribeToken: `unsub-dem-${tag}` } });
    leadId = lead.id;
    const page = await adminPage(browser, baseURL);
    const author = await agent(request, page, `Recette auteur ${tag}`);
    const other = await agent(request, page, `Recette auteur ${tag}`); // same name, another identity
    clients.push(author.clientId, other.clientId);
    const email = (subject: string) => ({ type: "followup", leadId, subject, text: `Bonjour Recette, voici la suite de notre échange (recette ${tag}).` });

    // Prepared once; the same call again is the same request.
    const first = await author.call("request_email", email(`Recette ${tag} v1`));
    expect(first.isError, first.text).toBe(false);
    const id = first.data!.demande as number;
    expect((await author.call("request_email", email(`Recette ${tag} v1`))).data).toMatchObject({ demande: id, doublon: true });

    // Another identity bearing the same name cannot amend it.
    const foreign = await other.call("request_email", { ...email(`Recette ${tag} pirate`), replaces: id });
    expect(foreign.isError).toBe(true);
    expect(foreign.text).toContain("seul son auteur");

    // Two amendments at once: one wins, the other is told to read it again.
    const [a, b] = await Promise.all([author.call("request_email", { ...email(`Recette ${tag} v2a`), replaces: id }), author.call("request_email", { ...email(`Recette ${tag} v2b`), replaces: id })]);
    const ok = [a, b].filter((r) => !r.isError);
    expect(ok.length, `${a.text} | ${b.text}`).toBe(1);
    const lost = [a, b].find((r) => r.isError);
    if (lost) expect(lost.text).toMatch(/vient d'être modifiée par un autre appel|en cours de préparation/);
    const row = await db.mcpRequest.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: "pending", revisions: 1 });
    const shown = (row.payload as { subject: string }).subject;

    // list_requests: modifiable for its author only.
    const mine = await author.call("list_requests", { status: "pending" });
    expect(mine.data.demandes.find((d: { demande: number }) => d.demande === id)).toMatchObject({ modifiable: true });
    const theirs = await other.call("list_requests", { status: "pending" });
    expect(theirs.data.demandes.find((d: { demande: number }) => d.demande === id)?.modifiable).toBeUndefined();

    // Ben's page shows the amended version; his refusal runs nothing.
    await page.goto("/admin/mcp/demandes");
    const item = page.locator("li").filter({ hasText: `N°${id}` }).first();
    await expect(item).toContainText(shown);
    await expect(item).toContainText("modifiée 1 fois");
    await item.getByRole("button", { name: "Refuser" }).click();
    await expect(page.getByText(`Demande n°${id} : Demande refusée`)).toBeVisible();
    expect(await db.mcpRequest.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "rejected", decidedBy: "ben" });
    // Refused: the amendment is closed too.
    expect((await author.call("request_email", { ...email(`Recette ${tag} v3`), replaces: id })).text).toContain("n'est plus en attente");
  } finally {
    if (leadId) {
      await db.mcpRequest.deleteMany({ where: { summary: { contains: `Demandes ${tag}` } } }).catch(() => undefined);
      await db.actionLog.deleteMany({ where: { leadId } }).catch(() => undefined);
      await db.lead.deleteMany({ where: { id: leadId } }).catch(() => undefined);
    }
    for (const clientId of clients) await db.mcpClient.deleteMany({ where: { clientId } }).catch(() => undefined);
    await db.$disconnect();
  }
});
