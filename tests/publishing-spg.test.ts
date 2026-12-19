import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { stoppedConnector } from "@/lib/publishing/connectors";
import {
  buildPublicationMission,
  contentSha256,
  httpSpgClient,
  idempotencyKey,
  missionFingerprintProblems,
  PRODUCTIONS_REVISION,
  publicationMissionSchema,
  publicationResultSchema,
  simulatedSpg,
  spgClient,
  SpgError,
  type MissionDraft,
  type ProductionDeclaration,
  type SpgAccount,
  type SpgFetch,
} from "@/lib/publishing/spg";

/**
 * Consumer side of the central SPG, on the contracts pinned from EBOS
 * (contracts/ebos/publication, commit ff015972). No SPG, no network, no
 * token: the HTTP client runs against an injected fetch.
 */
const dir = path.join(process.cwd(), "contracts/ebos/publication");
const json = (rel: string) => JSON.parse(readFileSync(path.join(dir, rel), "utf8"));

describe("pinned publication contracts (EBOS d5645d05, lock revision 4)", () => {
  const lock = json("publication.lock.json") as { revision: number; schemas: Record<string, string>; catalog: { path: string; sha256: string; version: string }; api: { path: string; sha256: string; contract: string } };
  const pin = json("PIN.json") as { commit: string; lock: string };

  it("are exact copies: every schema and the catalog have the fingerprint of publication.lock.json", () => {
    expect(pin.commit).toBe("d5645d05");
    expect(lock.revision).toBe(4);
    expect(lock.api.contract).toBe("spg-api.v1");
    expect(createHash("sha256").update(readFileSync(path.join(dir, path.basename(lock.api.path)))).digest("hex")).toBe(lock.api.sha256);
    expect(Object.keys(lock.schemas)).toHaveLength(6);
    for (const [file, sha] of Object.entries(lock.schemas)) {
      expect(createHash("sha256").update(readFileSync(path.join(dir, file))).digest("hex"), file).toBe(sha);
    }
    expect(lock.catalog.version).toBe("1.1.0");
    expect(createHash("sha256").update(readFileSync(path.join(dir, path.basename(lock.catalog.path)))).digest("hex")).toBe(lock.catalog.sha256);
  });

  it("reuse the production contracts this product already pins, unchanged", () => {
    const reuse = json("reuse.lock.json") as { contracts: Record<string, { path: string; sha256: string }> };
    for (const name of ["brand-kit.v1", "production-mission.v1", "capability-catalog.v1"]) {
      const file = path.join(process.cwd(), "contracts/ebos", path.basename(reuse.contracts[name]!.path));
      expect(createHash("sha256").update(readFileSync(file)).digest("hex"), name).toBe(reuse.contracts[name]!.sha256);
    }
  });
});

describe("fingerprints, as the SPG recomputes them", () => {
  const missions = readdirSync(path.join(dir, "examples/valid/missions")).map((f) => json(`examples/valid/missions/${f}`));

  it("match every valid EBOS mission: content_sha256 and each target's idempotency key", () => {
    expect(missions.length).toBeGreaterThanOrEqual(3);
    for (const m of missions) {
      expect(publicationMissionSchema.safeParse(m).success, m.mission_id).toBe(true);
      expect(missionFingerprintProblems(publicationMissionSchema.parse(m)), m.mission_id).toEqual([]);
    }
    const cissp = missions.find((m) => m.mission_id === "pub-cissp-cohorte-001");
    expect(contentSha256(cissp.content)).toBe("1804420d2c7d00b1f450716cfc71b927738add13a80b4e64ece165a9a1c21c68");
    expect(idempotencyKey("pub-cissp-cohorte-001", "tgt-li", "acc-li-fondateur", cissp.content_sha256)).toBe("ee2f9f7f2407e203c293ee00ec7daa682501e770787de32ae58b835cb62dd606");
    expect(idempotencyKey("pub-cissp-cohorte-001", "tgt-ig", "acc-ig-cissp", cissp.content_sha256)).toBe("ea613b050eabe0655117df07545645fd114f19fb919c84d5cc0a68405acccbad");
  });

  it("complete EBOS's consumer submissions (spg-api.v1) exactly as the SPG does, for every brand", () => {
    for (const f of readdirSync(path.join(dir, "examples/consumers"))) {
      const sub = json(`examples/consumers/${f}`);
      const sha = contentSha256(sub.content);
      const full = { ...sub, content_sha256: sha, targets: sub.targets.map((t: { target_id: string; account_id: string }) => ({ ...t, route: { mode: "delegated", execution_authority: "spg", provider_id: "spg", fallback_provider_id: null }, idempotency_key: idempotencyKey(sub.mission_id, t.target_id, t.account_id, sha) })) };
      expect(publicationMissionSchema.safeParse(full).success, f).toBe(true);
    }
  });

  it("catch EBOS's invalid example with a false idempotency key", () => {
    const bad = publicationMissionSchema.parse(json("examples/invalid/missions/cle-idempotence-fausse.json"));
    expect(missionFingerprintProblems(bad).join(" ")).toContain("Clé d'idempotence fausse");
  });

  it("read every valid EBOS result", () => {
    for (const f of readdirSync(path.join(dir, "examples/valid/results"))) expect(publicationResultSchema.safeParse(json(`examples/valid/results/${f}`)).success, f).toBe(true);
  });
});

const draft: MissionDraft = {
  missionId: "pub-cissp-cohorte-001",
  createdOn: new Date("2026-12-16T18:05:00.000Z"),
  issuingBrand: "cissp",
  campaignId: "cmp-cissp-cohorte-janvier",
  policy: { id: "pol-synthetique", version: "1.0.0" },
  source: { production_mission_id: null, asset_ref: "formations:marketing/visuel-0042", asset_sha256: "c".repeat(64), media_type: "image/png", brand_kit_version: null, brand_kit_sha256: null },
  content: { language: "fr", text: "La cohorte CISSP de janvier ouvre ses inscriptions (exemple synthétique).", title: null, link_url: "https://cissp.example/cohorte", hashtags: ["#CISSP"], alt_text: "Visuel synthétique de la cohorte." },
  targets: [
    { targetId: "tgt-li", accountId: "acc-li-fondateur", network: "linkedin", format: "image", scheduledFor: new Date("2026-12-18T08:00:00Z") },
    { targetId: "tgt-ig", accountId: "acc-ig-cissp", network: "instagram", format: "image", scheduledFor: new Date("2026-12-18T09:00:00Z") },
  ],
  reviewMode: "human_review",
};

describe("building a mission", () => {
  it("gives the same fingerprints as EBOS's example for the same content and targets", () => {
    const m = buildPublicationMission(draft);
    const ebos = json("examples/valid/missions/pub-cissp-cohorte-001.json");
    expect(m.content_sha256).toBe(ebos.content_sha256);
    expect(m.targets.map((t) => t.idempotency_key)).toEqual(ebos.targets.map((t: { idempotency_key: string }) => t.idempotency_key));
    expect(m).toMatchObject({ owner_product: "formations", status: "awaiting_review", validation: { status: "pending" }, authorization: { status: "not_requested", policy_id: "pol-synthetique" }, cost: { unknown: true } });
    expect(m.created_on).toBe("2026-12-16T18:05:00Z");
  });

  it("is a draft never distributed in draft_only, and never validated or authorised by itself", () => {
    expect(buildPublicationMission({ ...draft, reviewMode: "draft_only" }).status).toBe("draft");
    expect(JSON.stringify(buildPublicationMission(draft))).not.toMatch(/approved|authorized"/);
  });

  it("refuses what the contract refuses: a link with a query, a duplicate target, a media without fingerprint", () => {
    expect(() => buildPublicationMission({ ...draft, content: { ...draft.content, link_url: "https://cissp.example/c?utm=1" } })).toThrow(/link_url/);
    expect(() => buildPublicationMission({ ...draft, targets: [draft.targets[0]!, draft.targets[0]!] })).toThrow(/même identifiant/);
    expect(() => buildPublicationMission({ ...draft, source: { ...draft.source, asset_sha256: null } })).toThrow(/empreinte/);
  });
});

const accounts: SpgAccount[] = [
  { account_id: "acc-li-fondateur", network: "linkedin", label: "Profil (synthétique)", status: "active", mode: "local", brands: [{ brand_id: "cissp", formats: ["image", "text"] }, { brand_id: "ia", formats: ["text"] }] },
  { account_id: "acc-ig-cissp", network: "instagram", label: "Instagram (synthétique)", status: "active", mode: "hybrid", brands: [{ brand_id: "cissp", formats: ["image"] }] },
];

describe("simulated SPG", () => {
  it("resolves routes, and leaves the decision to the direction", async () => {
    const spg = simulatedSpg(accounts, { "acc-li-fondateur": { mode: "local", execution_authority: "product", provider_id: "formations.linkedin", fallback_provider_id: null } });
    const m = await spg.submit(buildPublicationMission(draft));
    expect(m.targets[0]!.route.provider_id).toBe("formations.linkedin");
    expect(await spg.submit(buildPublicationMission(draft))).toBe(m);
    await expect(spg.validate(m.mission_id, "0".repeat(64), "formations:decision/1")).rejects.toThrow(/empreinte différente/);
    const v = await spg.validate(m.mission_id, m.content_sha256, "formations:decision/1");
    expect(v).toMatchObject({ status: "awaiting_authorization", validation: { status: "pending" }, authorization: { status: "requested" } });
  });

  it("refuses a brand or a format it does not authorise, and a changed content under the same id", async () => {
    const spg = simulatedSpg(accounts);
    await expect(spg.submit(buildPublicationMission({ ...draft, issuingBrand: "ia", campaignId: "cmp-ia-x", targets: [draft.targets[1]!] }))).rejects.toThrow(/marque ia non autorisée/);
    await expect(spg.submit(buildPublicationMission({ ...draft, targets: [{ ...draft.targets[1]!, format: "short_video" }] }))).rejects.toThrow(/format/);
    await spg.submit(buildPublicationMission(draft));
    await expect(spg.submit(buildPublicationMission({ ...draft, content: { ...draft.content, text: "Autre texte." } }))).rejects.toThrow(/existe déjà/);
  });
});

type Call = { url: string; method: string; headers: Record<string, string>; body?: string };
function fakeFetch(reply: (c: Call) => { status: number; body: unknown }): { fetchImpl: SpgFetch; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      const c = { url, method: init.method, headers: init.headers, body: init.body };
      calls.push(c);
      const r = reply(c);
      return { status: r.status, text: async () => (typeof r.body === "string" ? r.body : JSON.stringify(r.body)) };
    },
  };
}
const TOKEN = "spg_synthetic-token-for-tests";

describe("HTTP client (product role)", () => {
  it("is not activated without SPG_URL and SPG_TOKEN", () => {
    expect(spgClient({})).toBeNull();
    expect(spgClient({ SPG_URL: "https://spg.example.test" })).toBeNull();
    expect(spgClient({ SPG_TOKEN: TOKEN })).toBeNull();
    expect(spgClient({ SPG_URL: "https://spg.example.test", SPG_TOKEN: TOKEN })).not.toBeNull();
  });

  it("refuses a plain-HTTP or credentialed SPG_URL (loopback excepted for local tests)", () => {
    expect(() => httpSpgClient({ baseUrl: "http://spg.example.test", token: TOKEN })).toThrow(/HTTPS/);
    expect(() => httpSpgClient({ baseUrl: "https://u:p@spg.example.test", token: TOKEN })).toThrow(/identifiant/);
    expect(() => httpSpgClient({ baseUrl: "http://127.0.0.1:8080", token: TOKEN })).not.toThrow();
  });

  it("calls the product routes with the bearer token, and parses the contract", async () => {
    const mission = buildPublicationMission(draft);
    const { fetchImpl, calls } = fakeFetch((c) => {
      if (c.url.endsWith("/v1/accounts")) return { status: 200, body: accounts };
      if (c.url.endsWith("/v1/missions") && c.method === "POST") return { status: 201, body: JSON.parse(c.body!) };
      if (c.url.endsWith("/validate")) return { status: 200, body: { ...mission, status: "awaiting_authorization", validation: { status: "approved", decision_ref: "formations:decision/1", validated_content_sha256: mission.content_sha256 }, authorization: { ...mission.authorization, status: "requested" } } };
      if (c.url.endsWith("/results")) return { status: 200, body: [json("examples/valid/results/pub-ctf-video-001.tgt-li.1.json")] };
      return { status: 404, body: { error: "route inconnue" } };
    });
    const spg = httpSpgClient({ baseUrl: "https://spg.example.test/", token: TOKEN, fetchImpl });
    expect(await spg.accounts()).toHaveLength(2);
    expect((await spg.submit(mission)).content_sha256).toBe(mission.content_sha256);
    expect((await spg.validate(mission.mission_id, mission.content_sha256, "formations:decision/1")).status).toBe("awaiting_authorization");
    expect((await spg.results(mission.mission_id))[0]!.outcome).toBe("published");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET https://spg.example.test/v1/accounts",
      "POST https://spg.example.test/v1/missions",
      "POST https://spg.example.test/v1/missions/pub-cissp-cohorte-001/validate",
      "GET https://spg.example.test/v1/missions/pub-cissp-cohorte-001/results",
    ]);
    for (const c of calls) expect(c.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(calls[2]!.body!)).toEqual({ content_sha256: mission.content_sha256, decision_ref: "formations:decision/1" });
  });

  it("never calls authorize nor /v1/admin: the client has no such operation", () => {
    const spg = httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl: fakeFetch(() => ({ status: 500, body: {} })).fetchImpl });
    expect(Object.keys(spg).sort()).toEqual(["accounts", "cancel", "declareProduction", "mission", "missions", "results", "submit", "validate"]);
    const source = readFileSync(path.join(process.cwd(), "lib/publishing/spg.ts"), "utf8");
    expect(source).not.toMatch(/\/authorize|\/v1\/admin\//);
  });

  it("refuses to send a mission with wrong fingerprints, validated, or autonomous", async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ status: 201, body: {} }));
    const spg = httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl });
    const m = buildPublicationMission(draft);
    await expect(spg.submit({ ...m, content: { ...m.content, text: "modifié" } })).rejects.toThrow(/content_sha256/);
    await expect(spg.submit({ ...m, validation: { status: "approved", decision_ref: "x:1/2", validated_content_sha256: m.content_sha256 } })).rejects.toThrow(/ni validée/);
    await expect(spg.submit({ ...m, review_mode: "autonomous" })).rejects.toThrow(/autonome/);
    expect(calls).toEqual([]);
  });

  it("reports the SPG's refusal without ever echoing the token, and rejects an out-of-contract reply", async () => {
    const echo = fakeFetch(() => ({ status: 401, body: { error: `jeton refusé ${TOKEN}` } }));
    const err = await httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl: echo.fetchImpl }).accounts().catch((e) => e);
    expect(err).toBeInstanceOf(SpgError);
    expect(err.status).toBe(401);
    expect(err.message).not.toContain(TOKEN);
    const down: SpgFetch = async () => {
      throw new Error(`connect ECONNREFUSED Bearer ${TOKEN}`);
    };
    const e2 = await httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl: down }).accounts().catch((e) => e);
    expect(e2.status).toBe(0);
    expect(e2.message).not.toContain(TOKEN);
    const odd = fakeFetch(() => ({ status: 200, body: [{ account_id: 1 }] }));
    await expect(httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl: odd.fetchImpl }).accounts()).rejects.toThrow(/hors contrat/);
    await expect(httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl: odd.fetchImpl }).mission("../v1/admin")).rejects.toThrow(/invalide/);
  });
});

describe("declaring a video made for another brand (POST /v1/productions)", () => {
  const production: ProductionDeclaration = {
    asset_ref: "formations:animation/70",
    asset_sha256: "a".repeat(64),
    media_type: "video/mp4",
    brand_id: "examboot",
    title: "ExamBoot · Révisez autrement (synthétique)",
    description: "Montrer l'entraînement. Public : candidats.",
    production_mission_id: "ebos-examboot-video-0001",
    view_url: "https://www.formations.example/admin/marketing/animations/70",
  };
  const spgAt = (revision: number, api = "spg-api.v1") =>
    fakeFetch((c) =>
      c.url.endsWith("/v1/health")
        ? { status: 200, body: { status: "ok", service: "spg", version: "1", api, contract_revision: revision } }
        : { status: 201, body: { studio: "formations", ...JSON.parse(c.body!), declared_at: "2026-12-19T10:00:00Z" } },
    );
  const client = (fetchImpl: SpgFetch) => httpSpgClient({ baseUrl: "https://spg.example.test", token: TOKEN, fetchImpl });

  it("sends the reference and the fingerprint, never the file, to a SPG of revision 12 or later", async () => {
    for (const revision of [PRODUCTIONS_REVISION, PRODUCTIONS_REVISION + 3]) {
      const { fetchImpl, calls } = spgAt(revision);
      expect(await client(fetchImpl).declareProduction(production)).toMatchObject({ asset_ref: "formations:animation/70", declared_at: "2026-12-19T10:00:00Z" });
      expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual(["GET https://spg.example.test/v1/health", "POST https://spg.example.test/v1/productions"]);
      expect(JSON.parse(calls[1]!.body!)).toEqual(production);
    }
  });

  it("sends nothing to an older SPG or to another contract", async () => {
    for (const fake of [spgAt(11), spgAt(12, "spg-api.v2")]) {
      await expect(client(fake.fetchImpl).declareProduction(production)).rejects.toThrow(/révision 12 ou plus/);
      expect(fake.calls).toHaveLength(1);
    }
  });

  it("asks the revision for a declaration only: the other calls keep working with an older SPG", async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ status: 200, body: accounts }));
    await client(fetchImpl).accounts();
    expect(calls.map((c) => c.url)).toEqual(["https://spg.example.test/v1/accounts"]);
  });

  it("checks the declaration before any call: own media only, a plain https page, 1 000 characters", async () => {
    const { fetchImpl, calls } = spgAt(12);
    const wrong: Partial<ProductionDeclaration>[] = [{ asset_ref: "examboot:video/1" }, { view_url: "https://www.formations.example/a?t=1" }, { view_url: "http://www.formations.example/a" }, { description: "x".repeat(1001) }, { title: "" }];
    for (const bad of wrong) {
      await expect(client(fetchImpl).declareProduction({ ...production, ...bad })).rejects.toThrow(/Déclaration non conforme/);
    }
    expect(calls).toEqual([]);
  });
});

describe("stopped connectors (no active local mode for them)", () => {
  it("are the ones this deployment has no application key for", () => {
    const all = { LINKEDIN_CLIENT_ID: "x", META_APP_ID: "x", AUTH_GOOGLE_ID: "x", TIKTOK_CLIENT_KEY: "x" };
    for (const n of ["linkedin", "facebook", "instagram", "youtube", "tiktok"] as const) expect(stoppedConnector(n, all)).toBeNull();
    expect(stoppedConnector("tiktok", { ...all, TIKTOK_CLIENT_KEY: "" })).toContain("TIKTOK_CLIENT_KEY absent");
    expect(stoppedConnector("instagram", { ...all, META_APP_ID: "" })).toContain("Meta");
    expect(stoppedConnector("facebook", { ...all, META_APP_ID: "" })).toContain("Meta");
    expect(stoppedConnector("youtube", { ...all, AUTH_GOOGLE_ID: "" })).toContain("YouTube");
    expect(stoppedConnector("linkedin", { ...all, LINKEDIN_CLIENT_ID: "" })).toContain("LinkedIn");
  });
});
