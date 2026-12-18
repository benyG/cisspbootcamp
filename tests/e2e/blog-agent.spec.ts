import { createHash, randomBytes, randomUUID } from "node:crypto";

import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";

/**
 * Recette of the agent blog chain (Ben, 11/12/2026), through the real plug:
 * OAuth registration, consent and token, tools/list, then the agent's work
 * on a test article explicitly named « Recette e2e », which never stays
 * online: drafted, checked, refused without permission, granted from the
 * admin screen, published, verified on the public page and the sitemap,
 * updated, unpublished, then deleted.
 */

const CALLBACK = "http://127.0.0.1:9/recette-blog";
const BLOG_TOOLS = ["blog_guide", "blog_posts", "blog_check", "blog_draft", "blog_image", "blog_publish", "blog_update", "blog_unpublish", "blog_performance", "seo_overview", "seo_audit"];

type Rpc = { result?: { tools?: Array<{ name: string }>; content?: Array<{ text: string }>; isError?: boolean }; error?: { message: string } };

async function adminPage(browser: import("@playwright/test").Browser, baseURL: string): Promise<Page> {
  const name = "authjs.session-token";
  const secret = process.env.AUTH_SECRET;
  const email = process.env.ADMIN_EMAIL;
  if (!secret || !email || new URL(baseURL).hostname !== "127.0.0.1") throw new Error("Ce test exige un serveur de recette local et le compte de test Auth.js.");
  const context = await browser.newContext();
  await context.addCookies([{ name, value: await encode({ secret, salt: name, token: { email } }), url: baseURL, httpOnly: true }]);
  await context.route("http://127.0.0.1:9/**", (route) => route.fulfill({ status: 200, body: "ok" }));
  return context.newPage();
}

function mcp(request: APIRequestContext, token: string) {
  let n = 0;
  const raw = async (method: string, params: Record<string, unknown> = {}): Promise<Rpc> => {
    const res = await request.post("/api/mcp", { headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, data: { jsonrpc: "2.0", id: ++n, method, params } });
    expect(res.status()).toBe(200);
    return res.json();
  };
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = await raw("tools/call", { name, arguments: args });
    const text = r.result?.content?.[0]?.text ?? r.error?.message ?? "";
    return { isError: Boolean(r.result?.isError || r.error), text, data: r.result?.isError ? null : JSON.parse(text) };
  };
  return { raw, call };
}

const body = (extra = "") => {
  const para = (topic: string) =>
    `Le ${topic} se prépare avec méthode : un candidat qui comprend la logique de l’examen gagne du temps à chaque question. Cette recette vérifie la chaîne de publication et ne restera pas en ligne.`.repeat(4);
  return [
    "Cet article de recette décrit la préparation au CISSP en quelques étapes simples.",
    "## Comprendre les attentes",
    para("domaine de la gestion des risques"),
    `Pour situer votre profil, faites [l’analyse de profil](/scanner) puis comparez avec [le blog](/blog).`,
    "## Organiser ses révisions",
    para("domaine de la sécurité des réseaux"),
    "## Passer à l’action",
    para("domaine des opérations de sécurité"),
    extra,
  ].join("\n\n");
};

test("un agent autorisé écrit, contrôle, publie, modifie et dépublie un article ; sans permission il est refusé", async ({ browser, request, baseURL }) => {
  test.setTimeout(180_000);
  if (!baseURL) throw new Error("baseURL manquante");
  const db = new PrismaClient();
  const tag = randomUUID().slice(0, 8);
  const slug = `recette-e2e-agent-${tag}`;
  let clientId = "";
  try {
    // ── OAuth: registration, consent with « Lecture et actions », token.
    const reg = await request.post("/api/mcp/register", { data: { redirect_uris: [CALLBACK], client_name: `Recette blog ${tag}` } });
    expect(reg.status()).toBe(201);
    clientId = (await reg.json()).client_id;
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const page = await adminPage(browser, baseURL);
    await page.goto(`/admin/mcp/autoriser?${new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: "S256", state: tag })}`);
    await page.getByRole("button", { name: "Lecture et actions" }).click();
    await page.waitForURL(/127\.0\.0\.1:9\/recette-blog/);
    const code = new URL(page.url()).searchParams.get("code");
    expect(code).toBeTruthy();
    const tok = await request.post("/api/mcp/token", { form: { grant_type: "authorization_code", code: code!, redirect_uri: CALLBACK, code_verifier: verifier, client_id: clientId } });
    expect(tok.status()).toBe(200);
    const { raw, call } = mcp(request, (await tok.json()).access_token);

    // ── Discovery.
    const listed = (await raw("tools/list")).result?.tools?.map((t) => t.name) ?? [];
    expect(listed).toEqual(expect.arrayContaining(BLOG_TOOLS));

    const guide = await call("blog_guide", { site: "cissp" });
    expect(guide.isError).toBe(false);
    expect(guide.data).toMatchObject({ site: "cissp", publication: { yourPermissions: { "blog:publish": { allowed: false } } } });
    expect(guide.data!.internalPages).toContain("/scanner");

    const overview = await call("seo_overview", { site: "cissp" });
    expect(overview.data).toMatchObject({ site: "cissp", searchConsole: { available: false }, ebos: { state: "not_configured" } });

    // ── Draft with problems, check, fix, check again.
    const weak = await call("blog_draft", { site: "cissp", idempotencyKey: `recette-${tag}`, slug, title: `Recette e2e ${tag} : préparer le CISSP`, description: "Article de recette de la chaîne de publication des agents, retiré à la fin du test automatique.", question: "Comment préparer le CISSP ?", keyword: `préparer le cissp ${tag}`, body: "# Un H1 interdit\n\nTrop court, avec [un lien cassé](/page-qui-n-existe-pas)." });
    expect(weak.isError).toBe(false);
    const id = weak.data!.id as number;
    expect(weak.data!.report.errors.map((e: { code: string }) => e.code)).toEqual(expect.arrayContaining(["h1_in_body", "link_broken", "too_short"]));
    const again = await call("blog_draft", { site: "cissp", idempotencyKey: `recette-${tag}`, title: `Recette e2e ${tag} : préparer le CISSP`, description: "Article de recette de la chaîne de publication des agents, retiré à la fin du test automatique." });
    expect(again.data).toMatchObject({ id, already: true });

    const fixed = await call("blog_draft", { id, site: "cissp", slug, title: `Recette e2e ${tag} : préparer le CISSP`, description: "Article de recette de la chaîne de publication des agents, retiré à la fin du test automatique.", question: "Comment préparer le CISSP ?", keyword: `préparer le cissp ${tag}`, body: body(), imageUrl: "https://www.cisspbootcamp.online/opengraph-image", imageAlt: "Carte de partage de CISSP Bootcamp, utilisée pour la recette." });
    expect(fixed.data!.report.errors).toEqual([]);
    const checked = await call("blog_check", { id });
    expect(checked.data).toMatchObject({ ok: true, facts: { slug, internalLinks: 2 } });

    // ── Publication refused without the permission, then granted from the admin.
    const refused = await call("blog_publish", { id });
    expect(refused.isError).toBe(true);
    expect(refused.text).toMatch(/Permission manquante : blog:publish/);

    await page.goto("/admin/mcp/blog");
    const box = (scope: string, site = "cissp") => page.locator(`input[name="g:${clientId}:${scope}:${site}"]`);
    for (const scope of ["blog:publish", "blog:update_published", "blog:unpublish"]) await box(scope).check();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Permissions enregistrées")).toBeVisible();

    // The IA blog stays closed to this agent: permissions are per site.
    const ia = await call("blog_draft", { site: "ia", title: `Recette e2e ${tag} : blog IA séparé`, description: "Article de recette du blog IA, jamais publié, supprimé à la fin du test automatique." });
    const iaRefused = await call("blog_publish", { id: ia.data!.id });
    expect(iaRefused.text).toMatch(/blog:publish sur le blog ia/);

    // ── Publish: the result says where, and the site serves it.
    const published = await call("blog_publish", { id });
    expect(published.isError, published.text).toBe(false);
    const url = `${baseURL}/blog/${slug}`;
    expect(published.data).toMatchObject({ id, status: "published", online: true, url, by: expect.stringContaining(clientId), report: { ok: true }, verification: { page: "ok" } });
    expect((await request.get(`/blog/${slug}`)).status()).toBe(200);
    await expect.poll(async () => (await (await request.get("/sitemap.xml")).text()).includes(url), { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await (await request.get("/blog")).text()).includes(slug), { timeout: 30_000 }).toBe(true);
    expect((await call("blog_publish", { id })).data).toMatchObject({ already: true });
    const row = await db.blogPost.findUniqueOrThrow({ where: { id } });
    expect(row.publishedBy).toBe(clientId);

    // ── Update online: same address, new title served.
    const updated = await call("blog_update", { id, title: `Recette e2e ${tag} : réviser le CISSP` });
    expect(updated.data).toMatchObject({ url, status: "published" });
    await expect.poll(async () => (await (await request.get(`/blog/${slug}`)).text()).includes("réviser le CISSP"), { timeout: 30_000 }).toBe(true);
    const history = await call("blog_posts", { id });
    expect(history.data!.revisions.map((r: { action: string }) => r.action)).toEqual(expect.arrayContaining(["create", "update", "publish"]));

    // ── Unpublish: gone from the site and the sitemap, kept as a draft.
    const off = await call("blog_unpublish", { id });
    expect(off.data).toMatchObject({ status: "draft", online: false });
    await expect.poll(async () => (await request.get(`/blog/${slug}`)).status(), { timeout: 30_000 }).toBe(404);
    await expect.poll(async () => (await (await request.get("/sitemap.xml")).text()).includes(url), { timeout: 30_000 }).toBe(false);

    // ── Revocation: unticked, refused at the next call.
    await page.goto("/admin/mcp/blog");
    for (const scope of ["blog:read", "blog:write", "blog:publish", "blog:update_published", "blog:unpublish"]) await box(scope).uncheck();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Permissions enregistrées")).toBeVisible();
    const revoked = await call("blog_draft", { id, site: "cissp", title: `Recette e2e ${tag} : préparer le CISSP`, description: "Article de recette de la chaîne de publication des agents, retiré à la fin du test automatique." });
    expect(revoked.text).toMatch(/Permission manquante : blog:write/);
    expect(listed).not.toContain("blog_delete");
  } finally {
    await db.blogPost.deleteMany({ where: { slug: { startsWith: "recette-e2e" } } }).catch(() => undefined);
    await db.blogPost.deleteMany({ where: { title: { startsWith: `Recette e2e ${tag}` } } }).catch(() => undefined);
    if (clientId) await db.mcpClient.deleteMany({ where: { clientId } }).catch(() => undefined);
    await db.siteSetting.deleteMany({ where: { key: "blog-agents" } }).catch(() => undefined);
    await db.$disconnect();
  }
});
