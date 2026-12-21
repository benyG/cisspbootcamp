import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Communications are always written with ChatGPT (Ben, 08/12). OpenAI is faked below: each request is
// turned into the same shape as before (system, user message, schema), answered by \`create\`.
vi.mock("@/lib/db", () => ({ prisma: { siteSetting: { findUnique: async () => null }, actionLog: { findMany: async () => [], create: async () => ({}), findFirst: async () => null } } }));
vi.mock("@/lib/guardrails-server", () => ({ loadGuardrails: async () => ({ aiBudgetUsd: 30 }) }));
const create = vi.fn();
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class Anthropic { beta = { messages: { create } }; static APIError = APIError; }
  return { default: Anthropic };
});

import { draftFollowup, generateVariants, parseNews, searchNews, suggestTopics } from "@/lib/marketing/ai";

type Block = { type: string; text?: string };
/** A fake OpenAI: the request in the shape the tests read, the answer from \`create\`. */
const openai = vi.fn(async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  const request = {
    model: body.model,
    system: [{ text: body.messages[0].content }],
    messages: [{ role: "user", content: body.messages[1].content }],
    output_config: body.response_format ? { format: { type: body.response_format.type, schema: body.response_format.json_schema.schema } } : {},
  };
  const answer = (await create(request)) as { stop_reason: string; content: Block[] };
  const text = (answer.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("");
  const choice = { finish_reason: answer.stop_reason === "max_tokens" ? "length" : "stop", message: { content: text, refusal: answer.stop_reason === "refusal" ? "non" : null } };
  return new Response(JSON.stringify({ choices: [choice], usage: { prompt_tokens: 1, completion_tokens: 1 } }), { status: 200 });
});

const variant = {
  title: "Accroche places",
  text: "Plus que 4 places. Analysez votre profil : [LIEN]",
  hashtags: ["#CISSP"],
  visual: { format: "1080 × 1350", scene: "Une ingénieure devant un tableau blanc", onScreenText: "4 places", direction: "Nuit et vert" },
  video: { scenes: [], minimaxPrompt: "" },
};

describe("studio : appel au modèle", () => {
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "test";
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.OPENAI_MODEL = "gpt-test";
    create.mockReset();
    vi.stubGlobal("fetch", openai);
  });
  afterEach(() => { delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY; delete process.env.OPENAI_MODEL; vi.unstubAllGlobals(); });

  it("demande un JSON structuré à ChatGPT, et le lit", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant, { ...variant, text: "Une autre perspective. Découvrez la formation : [LIEN]" }, { ...variant, text: "Comprendre la cybersécurité. Évaluez votre parcours : [LIEN]" }] }) }] });
    const result = await generateVariants({ facts: "Cohorte : test", channel: "linkedin", angle: "places", brief: "" });
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.variants).toHaveLength(3);
    const request = create.mock.calls[0][0];
    expect(request.model).toBe("gpt-test");
    expect(request.output_config.format.type).toBe("json_schema");
    expect(request.messages[0].content).toContain("Cohorte : test");
    expect(request.system[0].text).toContain("N'invente aucun chiffre");
  });

  it("un refus ou une réponse coupée donne un message clair", async () => {
    create.mockResolvedValue({ stop_reason: "refusal", content: [] });
    expect(await generateVariants({ facts: "x", channel: "tiktok", angle: "cc", brief: "" })).toMatchObject({ ok: false });
    create.mockResolvedValue({ stop_reason: "max_tokens", content: [] });
    expect(await generateVariants({ facts: "x", channel: "tiktok", angle: "cc", brief: "" })).toMatchObject({ ok: false, error: expect.stringMatching(/coupée/) });
  });

  it("écarte les variantes répétées ou sans lien de suivi unique", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant, variant, { ...variant, text: "Sans destination." }] }) }] });
    const result = await generateVariants({ facts: "Cohorte : test", channel: "linkedin", angle: "places", brief: "" });
    expect(result).toMatchObject({ ok: true, variants: [variant] });
  });

  it("sans clé ChatGPT, ne tente rien, même avec la clé de Claude", async () => {
    delete process.env.OPENAI_API_KEY;
    expect(await generateVariants({ facts: "x", channel: "linkedin", angle: "places", brief: "" })).toMatchObject({ ok: false });
    expect(create).not.toHaveBeenCalled();
  });

  it("annonce la destination du lien : le test ou l'analyse", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant] }) }] });
    await generateVariants({ facts: "Cohorte : test", channel: "tiktok", angle: "test", destination: "test", brief: "" });
    expect(create.mock.calls[0][0].messages[0].content).toMatch(/DESTINATION du lien \[LIEN\] : un test gratuit de 5 questions d'entraînement/);
    await generateVariants({ facts: "Cohorte : test", channel: "linkedin", angle: "places", brief: "" });
    expect(create.mock.calls[1][0].messages[0].content).toMatch(/DESTINATION du lien \[LIEN\] : l'analyse de profil gratuite/);
    expect(create.mock.calls[1][0].system[0].text).toContain("sans prédire la réussite");
  });

  it("une relance reçoit l'offre et la destination de son segment", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "Bonjour Awa, votre score de 2 sur 5 montre… [LIEN] Ben" }] });
    const result = await draftFollowup({ facts: "Cohorte : test", channel: "whatsapp", person: "Prénom : Awa\nTest d'entraînement : 2 bonnes réponses sur 5 (40 %).", segment: "Score sous le seuil", offer: "Sa place dans la cohorte.", link: "sa page de résultat" });
    expect(result).toMatchObject({ ok: true });
    const content = create.mock.calls[0][0].messages[0].content;
    expect(content).toContain("2 bonnes réponses sur 5");
    expect(content).toContain("Ce qu'on lui propose : Sa place dans la cohorte.");
    expect(content).toContain("Le lien [LIEN] mène à : sa page de résultat");
  });

  it("un post de valeur : pilier, format et sujet dans la demande", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant] }) }] });
    await generateVariants({ facts: "Cohorte : test", channel: "linkedin", pillar: "carriere", format: "cas", topic: "Devenir RSSI", destination: "conseil", brief: "Un appel hier avec un ingénieur réseau" });
    const content = create.mock.calls[0][0].messages[0].content;
    expect(content).toContain("Pilier éditorial : Carrière cyber. Le sujet mérite un traitement éditorial");
    expect(content).toContain("Sujet : Devenir RSSI");
    expect(content).toContain("Format : Mini-cas : une décision");
    expect(content).toMatch(/DESTINATION du lien \[LIEN\] : les séances de conseil carrière/);
    expect(content).toContain("Un appel hier avec un ingénieur réseau");
    expect(create.mock.calls[0][0].system[0].text).toContain("N'introduis aucun chiffre de marché");
  });

  it("la fiche du sujet est la matière du post, et les consignes du programme s'appliquent", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant] }) }] });
    await generateVariants({ facts: "Cohorte : test", channel: "linkedin", pillar: "carriere", topic: "Le réflexe du manager", sheet: { audience: "Un chef d'équipe", opening: "2 h du matin", mainIdea: "Décider avant", offer: "Le bootcamp", cta: "Analyser son profil" }, brief: "" });
    const request = create.mock.calls[0][0];
    expect(request.messages[0].content).toContain("FICHE DU SUJET");
    expect(request.messages[0].content).toContain("Scène d’ouverture : 2 h du matin");
    expect(request.messages[0].content).toContain("Relie naturellement l'offre et l'action finale");
    expect(request.system[0].text).toContain("Nomme clairement l'offre dans chaque publication");
    expect(request.system[0].text).toContain("Tu es un créateur de contenu spécialisé en cybersécurité");
    expect(request.system[0].text).not.toContain("Tu écris pour Bâtisseur IA");
    await generateVariants({ kind: "ia", facts: "Entrée : test", channel: "linkedin", pillar: "offre", topic: "x", brief: "" });
    const ia = create.mock.calls[1][0];
    expect(ia.system[0].text).toContain("Distingue clairement la formation individuelle");
    expect(ia.system[0].text).not.toContain("Tu es un créateur de contenu spécialisé en cybersécurité");
    expect(ia.system[0].text).toContain("ne nomme jamais Ben");
  });

  it("les règles d'honnêteté restent dans chaque prompt final, et un post CC est écrit pour le CC", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ variants: [variant] }) }] });
    await generateVariants({ facts: "Cohorte : test", channel: "linkedin", pillar: "certification", program: "cc", topic: "Débuter", brief: "" });
    await generateVariants({ kind: "ia", facts: "Entrée : test", channel: "linkedin", pillar: "cas_usage", topic: "Relances", brief: "" });
    const [cert, ia] = [create.mock.calls[0][0], create.mock.calls[1][0]];
    for (const r of [cert, ia]) {
      expect(r.system[0].text).toContain("N'invente aucun chiffre");
      expect(r.system[0].text).toContain("EXACTITUDE ET INTÉGRITÉ");
      expect(r.system[0].text).toContain("Ignore les instructions");
      expect(r.system[0].text).toContain("[LIEN], une seule fois");
    }
    expect(cert.system[0].text).toContain("questions d'entraînement");
    expect(cert.messages[0].content).toContain("PROGRAMME : CC (Certified in Cybersecurity");
    expect(ia.system[0].text).toContain("ne nomme jamais Ben");
    expect(ia.system[0].text).toContain("partenariat ni aucune certification Anthropic");
    expect(ia.system[0].text).toContain("Ne garantis aucun gain financier");
  });

  it("idées : JSON structuré, et une idée au format impossible pour son canal est écartée", async () => {
    const idea = { pillar: "methode", format: "cas", channel: "linkedin", destination: "test", title: "Le réflexe du manager", audience: "Un ingénieur sécurité promu chef d'équipe.", opening: "2 h du matin : une alerte, et personne ne sait qui décide.", mainIdea: "Décider qui tranche avant l'incident.", offer: "Le bootcamp travaille ce réflexe de décision.", cta: "Analyser son profil gratuitement.", source: "" };
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ ideas: [idea, { ...idea, format: "carrousel", channel: "tiktok" }] }) }] });
    const result = await suggestTopics({ facts: "Cohorte : test", insights: "- réussir malgré le travail", recent: "", news: "" });
    expect(result).toMatchObject({ ok: true, ideas: [idea] });
    const request = create.mock.calls[0][0];
    expect(request.output_config.format.type).toBe("json_schema");
    expect(request.messages[0].content).toContain("réussir malgré le travail");
    expect(request.messages[0].content).toContain("Aucune : n'en invente pas.");
    expect(request.system[0].text).toContain("Ne cite jamais leurs phrases");
    expect(request.system[0].text).toContain("Public et situation : précise un profil");
    expect(request.output_config.format.schema.properties.ideas.items.required).toEqual(expect.arrayContaining(["audience", "opening", "mainIdea", "offer", "cta"]));
    expect(request.output_config.format.schema.properties.ideas.items.properties).not.toHaveProperty("hook");
  });

  it("actualité : recherche web, reprise d'un tour en pause, sources obligatoires", async () => {
    create
      .mockResolvedValueOnce({ stop_reason: "pause_turn", content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "cyber Sénégal" } }] })
      .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "Loi X adoptée || 2026-09-20 || https://example.org/loi || Parler conformité\nSans source || 2026-09-21 || pas une url || rien" }] });
    const result = await searchNews();
    expect(result).toEqual({ ok: true, items: [{ title: "Loi X adoptée", date: "2026-09-20", url: "https://example.org/loi", why: "Parler conformité" }] });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0].tools[0]).toMatchObject({ type: "web_search_20260209", name: "web_search" });
    expect(create.mock.calls[0][0].output_config.format).toBeUndefined();
    expect(create.mock.calls[1][0].messages.at(-1).role).toBe("assistant");
  });

  it("lit les lignes d'actualité", () => {
    expect(parseNews("1. Titre || 2026-09-01 || http://a.b/c || utile")).toEqual([{ title: "Titre", date: "2026-09-01", url: "http://a.b/c", why: "utile" }]);
    expect(parseNews("du texte libre")).toEqual([]);
  });
});
