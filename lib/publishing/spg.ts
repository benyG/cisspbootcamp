import { createHash } from "node:crypto";
import { z } from "zod";

import { canonicalJson } from "@/lib/brand-kit/canonical";

/**
 * Consumer side of the central Social Publishing Gateway (SPG, direction
 * 16/12, docs/SPG-CONSOMMATEUR-FORMATIONS.md). The SPG is the source of truth
 * for delegated accounts, their brand authorisations, routes, queue, journal
 * and results; it executes delegated publications itself and never calls
 * this product to publish.
 *
 * Contracts pinned from EBOS (contracts/ebos/publication/PIN.json, commit
 * ff015972): publication-mission.v1 and publication-result.v1. The HTTP API
 * is EBOS's src/ebos_spg/api.py with the "product" role: read accounts,
 * submit, validate, read missions and results. Never authorize, never
 * /v1/admin: authorisation belongs to the direction, in the SPG.
 *
 * Not activated by default: spgClient() returns a client only when SPG_URL
 * and SPG_TOKEN are both set (neither is set today). The token travels in the
 * Authorization header only and never appears in an error or a result.
 */

// ---------------------------------------------------------------------------
// Contract shapes (publication-common.v1 patterns, publication-mission.v1)

const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const utc = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/);
const ref = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/#@-]{2,199}$/);
const missionId = z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/);
const slug = z.string().regex(/^[a-z][a-z0-9_]{1,31}$/);
const semver = z.string().regex(/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$/);
const httpsUrl = z.string().max(500).regex(/^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s?#]*)?$/);
const providerId = z.string().regex(/^[a-z][a-z0-9_.-]{1,63}$/);
export const SPG_NETWORKS = ["linkedin", "x", "facebook", "instagram", "tiktok", "youtube"] as const;
export const SPG_FORMATS = ["text", "link", "image", "carousel", "document", "short_video", "long_video"] as const;
export type SpgNetwork = (typeof SPG_NETWORKS)[number];
export type SpgFormat = (typeof SPG_FORMATS)[number];

const content = z
  .object({
    language: z.string().regex(/^[a-z]{2}$/),
    text: z.string().min(1).max(5000),
    title: z.string().min(1).max(300).nullable(),
    link_url: httpsUrl.nullable(),
    hashtags: z
      .array(z.string().regex(/^#[^\s#]{1,60}$/))
      .max(30)
      .refine((h) => new Set(h).size === h.length, "hashtags en double"),
    alt_text: z.string().min(1).max(1000).nullable(),
  })
  .strict();

const route = z
  .object({
    mode: z.enum(["local", "delegated", "hybrid"]),
    execution_authority: z.enum(["spg", "product"]),
    provider_id: providerId,
    fallback_provider_id: providerId.nullable(),
  })
  .strict();

const target = z
  .object({
    target_id: z.string().regex(/^tgt-[a-z0-9][a-z0-9-]{0,40}$/),
    account_id: z.string().regex(/^acc-[a-z0-9][a-z0-9-]{1,60}$/),
    network: z.enum(SPG_NETWORKS),
    format: z.enum(SPG_FORMATS),
    scheduled_for: utc.nullable(),
    route,
    idempotency_key: sha256,
  })
  .strict();

const cost = z
  .object({ amount: z.number().min(0).nullable(), currency: z.string().regex(/^[A-Z]{3}$/).nullable(), unknown: z.boolean() })
  .strict()
  .refine((c) => (c.unknown ? c.amount === null : c.amount !== null && c.currency !== null), "coût incohérent");

export const publicationMissionSchema = z
  .object({
    contract: z.literal("publication-mission.v1"),
    mission_id: missionId,
    created_on: utc,
    requested_by: z.object({ role: slug }).strict(),
    issuing_brand: slug,
    owner_product: slug,
    campaign_id: z.string().regex(/^cmp-[a-z0-9][a-z0-9-]{1,60}$/),
    source: z
      .object({
        production_mission_id: missionId.nullable(),
        asset_ref: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,199}$/).nullable(),
        asset_sha256: sha256.nullable(),
        media_type: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/).nullable(),
        brand_kit_version: semver.nullable(),
        brand_kit_sha256: sha256.nullable(),
      })
      .strict()
      .refine((s) => s.asset_ref === null || (s.asset_sha256 !== null && s.media_type !== null), "un média cite son empreinte et son type")
      .refine((s) => s.production_mission_id === null || (s.asset_ref !== null && s.brand_kit_version !== null && s.brand_kit_sha256 !== null), "une mission de production cite son livrable et sa charte"),
    content,
    content_sha256: sha256,
    targets: z.array(target).min(1).max(12),
    review_mode: z.enum(["draft_only", "human_review", "autonomous"]),
    validation: z
      .object({ status: z.enum(["pending", "approved", "rejected", "not_required"]), decision_ref: ref.nullable(), validated_content_sha256: sha256.nullable() })
      .strict(),
    authorization: z
      .object({
        status: z.enum(["not_requested", "requested", "authorized", "refused"]),
        decision_ref: ref.nullable(),
        policy_id: z.string().regex(/^pol-[a-z0-9][a-z0-9-]{1,60}$/),
        policy_version: semver,
      })
      .strict(),
    status: z.enum(["draft", "awaiting_review", "awaiting_authorization", "authorized", "queued", "dispatching", "reconciling", "partially_published", "published", "failed", "rejected", "cancelled", "expired"]),
    cost,
  })
  .strict();
export type PublicationMission = z.infer<typeof publicationMissionSchema>;

export const SPG_OUTCOMES = ["published", "scheduled_at_provider", "failed_retryable", "failed_permanent", "uncertain", "cancelled", "skipped_duplicate"] as const;
export type SpgOutcome = (typeof SPG_OUTCOMES)[number];

/** What this product reads of a publication-result.v1: the SPG keeps the whole document (journal, measurement). */
export const publicationResultSchema = z.object({
  contract: z.literal("publication-result.v1"),
  mission_id: missionId,
  target_id: z.string(),
  account_id: z.string(),
  network: z.enum(SPG_NETWORKS),
  mode: z.enum(["local", "delegated", "hybrid"]),
  provider_id: providerId,
  idempotency_key: sha256,
  attempt: z.number().int().min(1),
  outcome: z.enum(SPG_OUTCOMES),
  provider_post_ref: z.string().nullable(),
  public_url: z.string().nullable(),
  observed_at: utc,
  retry_allowed: z.boolean(),
});
export type PublicationResult = z.infer<typeof publicationResultSchema>;

/** A delegated account as GET /v1/accounts lists it for this product: read, never stored here as authority. */
export const spgAccountSchema = z.object({
  account_id: z.string(),
  network: z.enum(SPG_NETWORKS),
  label: z.string(),
  status: z.string(),
  mode: z.enum(["local", "delegated", "hybrid", "disabled"]),
  brands: z.array(z.object({ brand_id: z.string(), formats: z.array(z.string()) })),
});
export type SpgAccount = z.infer<typeof spgAccountSchema>;

/**
 * A studio deliverable as the SPG holds it (POST /v1/productions): made by
 * this product for a brand, by reference and fingerprint only. The file stays
 * here; the SPG reads it at publication time (media_sources, /api/spg/media).
 */
export const PRODUCTION_MEDIA_TYPES = ["video/mp4", "image/png", "image/jpeg", "application/pdf"] as const;
export const productionDeclarationSchema = z
  .object({
    asset_ref: z.string().regex(/^formations:[A-Za-z0-9][A-Za-z0-9._/-]{0,158}$/).refine((r) => !r.split(":")[1]!.split("/").includes(".."), "chemin simple"),
    asset_sha256: sha256,
    media_type: z.enum(PRODUCTION_MEDIA_TYPES),
    brand_id: z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/),
    title: z.string().trim().min(1).max(200),
    description: z.string().max(1000).nullable(),
    production_mission_id: missionId.nullable(),
    view_url: z.string().max(300).regex(/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._/-]*$/).nullable(),
  })
  .strict();
export type ProductionDeclaration = z.infer<typeof productionDeclarationSchema>;
export const productionSchema = z.object({ asset_ref: z.string(), asset_sha256: z.string(), media_type: z.string(), brand_id: z.string(), title: z.string(), declared_at: z.string() });
export type SpgProduction = z.infer<typeof productionSchema>;

/**
 * An order to the studio (production-order.v1, GET /v1/orders): what a
 * product asks to have made for its brand. The studio reads everyone's, says
 * where it stands, and delivers a production it has already declared.
 */
export const SPG_ORDER_STATUSES = ["requested", "accepted", "in_production", "delivered", "declined", "cancelled"] as const;
export type SpgOrderStatus = (typeof SPG_ORDER_STATUSES)[number];
export const spgOrderSchema = z.object({
  contract: z.literal("production-order.v1"),
  order_id: z.string().regex(/^ord-[a-z0-9-]{4,76}$/),
  brand_id: z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/),
  format: z.enum(["short_video", "long_video", "image"]),
  language: z.enum(["en", "fr"]),
  title: z.string().min(1).max(120),
  objective: z.string().min(1).max(300),
  audience: z.string().min(1).max(300),
  brief: z.string().min(1).max(6000),
  source_url: httpsUrl.nullable(),
  source_text: z.string().max(12_000).nullable(),
  call_to_action: z.object({ label: z.string().min(1).max(80), url: httpsUrl }),
  networks: z.array(z.enum(SPG_NETWORKS)).max(6),
  due_on: z.string().max(10).nullable(),
  requested_by: z.string().max(80),
  status: z.enum(SPG_ORDER_STATUSES),
  note: z.string().nullable(),
});
export type SpgOrder = z.infer<typeof spgOrderSchema>;
export type OrderProgress = { status: "accepted" | "in_production" | "delivered" | "declined"; note?: string; asset_ref?: string; asset_sha256?: string; cost_usd?: number };

export const missionSummarySchema = z.object({ mission_id: z.string(), issuing_brand: z.string(), status: z.string(), updated_at: z.string(), note: z.string().nullable() });
export type SpgMissionSummary = z.infer<typeof missionSummarySchema>;

// ---------------------------------------------------------------------------
// Fingerprints (EBOS contracts/publication/README.md, ebos_publication.contracts)

/** sha256 of the canonical JSON of `content` (sorted keys, compact separators, UTF-8), as EBOS's canonical_sha256. */
export function contentSha256(value: PublicationMission["content"]): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

/** sha256("publication-idem.v1\n{mission}\n{target}\n{account}\n{content_sha256}"): independent of provider and attempt. */
export function idempotencyKey(missionIdValue: string, targetId: string, accountId: string, contentSha: string): string {
  return createHash("sha256").update(`publication-idem.v1\n${missionIdValue}\n${targetId}\n${accountId}\n${contentSha}`, "utf8").digest("hex");
}

/** Fingerprint problems the SPG would report (content_sha256, idempotency keys): checked before sending. */
export function missionFingerprintProblems(m: PublicationMission): string[] {
  const problems: string[] = [];
  const sha = contentSha256(m.content);
  if (m.content_sha256 !== sha) problems.push("content_sha256 ne correspond pas au contenu.");
  for (const t of m.targets) {
    if (t.idempotency_key !== idempotencyKey(m.mission_id, t.target_id, t.account_id, sha)) problems.push(`Clé d'idempotence fausse pour ${t.target_id}.`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Building a mission

/**
 * The route a product declares. The SPG resolves each target's route from its
 * own registry on submission (service.resolve_routes) and overwrites this:
 * the product never chooses the provider or the execution authority.
 */
export const DECLARED_ROUTE = { mode: "delegated", execution_authority: "spg", provider_id: "spg", fallback_provider_id: null } as const;

export type MissionDraft = {
  missionId: string;
  createdOn: Date;
  issuingBrand: string;
  /** A campaign of the SPG registry, issued by this brand. */
  campaignId: string;
  /** The SPG's policy (id and version), given by the direction: the SPG refuses a mission citing another. */
  policy: { id: string; version: string };
  source: PublicationMission["source"];
  content: PublicationMission["content"];
  targets: { targetId: string; accountId: string; network: SpgNetwork; format: SpgFormat; scheduledFor: Date | null }[];
  /** Ben's validation is required; autonomous publication is never requested from this product. */
  reviewMode: "draft_only" | "human_review";
};

const isoSeconds = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

/**
 * A publication-mission.v1 as this product submits it: a draft or awaiting
 * Ben's review, never validated nor authorised in the document itself (the
 * SPG refuses that), fingerprints computed as the SPG recomputes them.
 * Throws with the contract's problems when the draft does not fit it.
 */
export function buildPublicationMission(draft: MissionDraft): PublicationMission {
  const ids = draft.targets.map((t) => t.targetId);
  if (new Set(ids).size !== ids.length) throw new Error("Mission non conforme : deux cibles portent le même identifiant.");
  const contentSha = contentSha256(draft.content);
  const doc = {
    contract: "publication-mission.v1" as const,
    mission_id: draft.missionId,
    created_on: isoSeconds(draft.createdOn),
    requested_by: { role: "formations" },
    issuing_brand: draft.issuingBrand,
    owner_product: "formations",
    campaign_id: draft.campaignId,
    source: draft.source,
    content: draft.content,
    content_sha256: contentSha,
    targets: draft.targets.map((t) => ({
      target_id: t.targetId,
      account_id: t.accountId,
      network: t.network,
      format: t.format,
      scheduled_for: t.scheduledFor ? isoSeconds(t.scheduledFor) : null,
      route: { ...DECLARED_ROUTE },
      idempotency_key: idempotencyKey(draft.missionId, t.targetId, t.accountId, contentSha),
    })),
    review_mode: draft.reviewMode,
    validation: { status: "pending" as const, decision_ref: null, validated_content_sha256: null },
    authorization: { status: "not_requested" as const, decision_ref: null, policy_id: draft.policy.id, policy_version: draft.policy.version },
    status: draft.reviewMode === "draft_only" ? ("draft" as const) : ("awaiting_review" as const),
    cost: { amount: null, currency: null, unknown: true },
  };
  const parsed = publicationMissionSchema.safeParse(doc);
  if (!parsed.success) throw new Error(`Mission non conforme à publication-mission.v1 : ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")}`);
  return parsed.data;
}

// ---------------------------------------------------------------------------
// Client

export class SpgError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "SpgError";
  }
}

/**
 * Whether a submission that failed this way may have been taken all the
 * same: no answer (network, delay), a server error, or a success whose
 * answer could not be read. A refusal (4xx) is sure: the SPG holds nothing.
 */
export const maybeHeld = (e: unknown): boolean => e instanceof SpgError && (e.status === 0 || e.status >= 500 || (e.status >= 200 && e.status < 300));

/** GET /v1/publishing-context: the policy in force and the campaigns of this product's brands, to cite in a mission. */
export const publishingContextSchema = z.object({
  policy: z.object({ policy_id: z.string(), version: z.string() }),
  campaigns: z.array(z.object({ campaign_id: z.string(), issuing_brand: z.string(), label: z.string(), starts_on: z.string(), ends_on: z.string().nullable() })),
});
export type PublishingContext = z.infer<typeof publishingContextSchema>;

export interface SpgClient {
  /** GET /v1/accounts: the delegated accounts the SPG lists for this product, with the brands and formats it authorises. */
  accounts(): Promise<SpgAccount[]>;
  /** GET /v1/publishing-context: the policy and the campaigns a mission cites. */
  publishingContext(): Promise<PublishingContext>;
  /** POST /v1/missions: submits a draft or a mission awaiting review; the same content twice is accepted once. */
  submit(mission: PublicationMission): Promise<PublicationMission>;
  /** GET /v1/missions/{id}: the mission as the SPG holds it (routes resolved, status). */
  mission(missionId: string): Promise<PublicationMission>;
  /** GET /v1/missions[?status=]: this product's missions. */
  missions(status?: string): Promise<SpgMissionSummary[]>;
  /** POST /v1/missions/{id}/validate: Ben's validation of the exact content (its fingerprint), with the reference of his decision. */
  validate(missionId: string, contentSha: string, decisionRef: string): Promise<PublicationMission>;
  /** POST /v1/missions/{id}/cancel: before the queue only. */
  cancel(missionId: string, decisionRef: string | null): Promise<PublicationMission>;
  /** GET /v1/missions/{id}/results: one publication-result.v1 per attempt. */
  results(missionId: string): Promise<PublicationResult[]>;
  /** POST /v1/productions: the studio declares a deliverable made for a brand (reference and fingerprint, never the file). */
  declareProduction(doc: ProductionDeclaration): Promise<SpgProduction>;
  /** GET /v1/orders?status=: every brand's orders, the oldest first. One that cannot be read is left out, never the others. */
  orders(status: SpgOrderStatus): Promise<SpgOrder[]>;
  /** GET /v1/orders/{id}: read again before starting, the order may have been cancelled. */
  order(orderId: string): Promise<SpgOrder>;
  /** POST /v1/orders/{id}/progress: where the studio stands; delivered names a production already declared. */
  orderProgress(orderId: string, body: OrderProgress): Promise<SpgOrder>;
}

export type SpgFetch = (input: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ status: number; text(): Promise<string> }>;

const TIMEOUT_MS = 15_000;

/** An HTTP client for the SPG API (product role). `fetchImpl` is injected for tests. */
export function httpSpgClient(options: { baseUrl: string; token: string; fetchImpl?: SpgFetch; timeoutMs?: number }): SpgClient {
  const base = new URL(options.baseUrl);
  const loopback = base.hostname === "127.0.0.1" || base.hostname === "localhost";
  if (base.protocol !== "https:" && !(base.protocol === "http:" && loopback)) throw new Error("SPG_URL doit être en HTTPS.");
  if (base.search || base.hash || base.username || base.password) throw new Error("SPG_URL ne porte ni requête, ni fragment, ni identifiant.");
  const root = base.toString().replace(/\/+$/, "");
  const doFetch: SpgFetch = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const token = options.token;
  const redact = (s: string) => (token ? s.split(token).join("[jeton masqué]") : s);

  async function call<T>(method: "GET" | "POST", path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);
    let res: { status: number; text(): Promise<string> };
    let raw: string;
    try {
      res = await doFetch(`${root}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      raw = await res.text();
    } catch (e) {
      throw new SpgError(0, redact(`SPG injoignable (${method} ${path}) : ${e instanceof Error ? e.message : "erreur réseau"}`));
    } finally {
      clearTimeout(timer);
    }
    let json: unknown = null;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch {
      throw new SpgError(res.status, `Réponse de la SPG illisible (${method} ${path}, ${res.status}).`);
    }
    if (res.status < 200 || res.status >= 300) {
      const message = json && typeof json === "object" && typeof (json as { error?: unknown }).error === "string" ? (json as { error: string }).error : "erreur";
      throw new SpgError(res.status, redact(`SPG ${res.status} (${method} ${path}) : ${message.slice(0, 500)}`));
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new SpgError(res.status, `Réponse de la SPG hors contrat (${method} ${path}).`);
    return parsed.data;
  }

  const id = (value: string) => {
    if (!missionId.safeParse(value).success) throw new Error("Identifiant de mission invalide.");
    return value;
  };

  const order = (value: string) => {
    if (!spgOrderSchema.shape.order_id.safeParse(value).success) throw new Error("Numéro de commande invalide.");
    return value;
  };

  return {
    accounts: () => call("GET", "/v1/accounts", z.array(spgAccountSchema)),
    publishingContext: () => call("GET", "/v1/publishing-context", publishingContextSchema),
    async submit(m) {
      const problems = missionFingerprintProblems(m);
      if (problems.length) throw new Error(problems.join(" "));
      if (m.validation.status === "approved" || m.authorization.status === "authorized") throw new Error("Une mission soumise n'est ni validée ni autorisée : la SPG s'en charge.");
      if (m.review_mode === "autonomous") throw new Error("Ce produit ne demande jamais de publication autonome.");
      return call("POST", "/v1/missions", publicationMissionSchema, m);
    },
    mission: async (value) => call("GET", `/v1/missions/${id(value)}`, publicationMissionSchema),
    missions: (status) => call("GET", `/v1/missions${status ? `?status=${encodeURIComponent(status)}` : ""}`, z.array(missionSummarySchema)),
    async validate(value, contentSha, decisionRef) {
      if (!sha256.safeParse(contentSha).success) throw new Error("Empreinte de contenu invalide.");
      if (!ref.safeParse(decisionRef).success) throw new Error("Référence de décision invalide.");
      return call("POST", `/v1/missions/${id(value)}/validate`, publicationMissionSchema, { content_sha256: contentSha, decision_ref: decisionRef });
    },
    cancel: async (value, decisionRef) => call("POST", `/v1/missions/${id(value)}/cancel`, publicationMissionSchema, { decision_ref: decisionRef }),
    results: async (value) => call("GET", `/v1/missions/${id(value)}/results`, z.array(publicationResultSchema)),
    async declareProduction(doc) {
      const parsed = productionDeclarationSchema.safeParse(doc);
      if (!parsed.success) throw new Error(`Déclaration non conforme : ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")}`);
      return call("POST", "/v1/productions", productionSchema, parsed.data);
    },
    async orders(status) {
      return (await call("GET", `/v1/orders?status=${status}`, z.array(z.unknown()))).flatMap((o) => {
        const parsed = spgOrderSchema.safeParse(o);
        return parsed.success ? [parsed.data] : [];
      });
    },
    order: async (value) => call("GET", `/v1/orders/${order(value)}`, spgOrderSchema),
    orderProgress: async (value, body) => call("POST", `/v1/orders/${order(value)}/progress`, spgOrderSchema, body),
  };
}

/**
 * The live client: only when SPG_URL and SPG_TOKEN are both set in the
 * environment (direction 16/12: integration validated first). Neither is set
 * today, so nothing here reaches the SPG.
 */
export function spgClient(env: Record<string, string | undefined> = process.env): SpgClient | null {
  const url = env.SPG_URL?.trim();
  const token = env.SPG_TOKEN?.trim();
  if (!url || !token) return null;
  return httpSpgClient({ baseUrl: url, token });
}

// ---------------------------------------------------------------------------
// Simulation for consumer tests

/**
 * A simulated SPG: lists accounts and brand authorisations as the SPG would,
 * resolves routes, refuses a brand or a format it does not authorise on an
 * account, recomputes the fingerprints, accepts the same content twice
 * (idempotent) and refuses a changed content under the same mission id.
 */
export function simulatedSpg(accounts: SpgAccount[], routes: Record<string, PublicationMission["targets"][number]["route"]> = {}, opts: { brands?: string[]; context?: PublishingContext; orders?: SpgOrder[] } = {}): SpgClient & { held: Map<string, PublicationMission>; productions: Map<string, SpgProduction>; asked: Map<string, SpgOrder & OrderProgress>; told: string[] } {
  const held = new Map<string, PublicationMission>();
  const productions = new Map<string, SpgProduction>();
  const asked = new Map<string, SpgOrder & OrderProgress>((opts.orders ?? []).map((o) => [o.order_id, { ...o } as SpgOrder & OrderProgress]));
  const told: string[] = [];
  // The brands this product owns at the SPG: a mission is submitted only for one of them (service.submit).
  const own = new Set(opts.brands ?? ["cissp", "ia"]);
  const get = (mid: string) => {
    const m = held.get(mid);
    if (!m) throw new SpgError(404, `introuvable : ${mid}`);
    return m;
  };
  return {
    held,
    productions,
    asked,
    told,
    async orders(status) {
      // As an SPG older than this route, unless the test gives orders.
      if (!opts.orders) throw new SpgError(404, "introuvable");
      return [...asked.values()].filter((o) => o.status === status);
    },
    async order(id) {
      const o = asked.get(id);
      if (!o) throw new SpgError(404, "commande inconnue");
      return { ...o };
    },
    async orderProgress(id, body) {
      const o = asked.get(id);
      if (!o) throw new SpgError(404, "commande inconnue");
      if (body.status === "declined" && !body.note) throw new SpgError(422, "declined : note attendue");
      if (body.status !== "delivered" && (body.asset_ref || body.cost_usd !== undefined)) throw new SpgError(422, "livrable : seulement avec delivered");
      if (o.status === body.status) return { ...o };
      const next: Record<string, string[]> = { requested: ["accepted", "in_production", "delivered", "declined"], accepted: ["in_production", "delivered", "declined"], in_production: ["delivered", "declined"] };
      if (!next[o.status]?.includes(body.status)) throw new SpgError(409, `commande ${o.status}`);
      if (body.status === "delivered") {
        const made = productions.get(body.asset_ref ?? "");
        if (!made || made.brand_id !== o.brand_id || made.asset_sha256 !== body.asset_sha256 || made.media_type.startsWith("video/") !== o.format.endsWith("_video")) throw new SpgError(422, "livrable non déclaré pour cette commande");
      }
      told.push(`${id}:${body.status}`);
      Object.assign(o, body);
      return { ...o };
    },
    async accounts() {
      return accounts;
    },
    async publishingContext() {
      // As an SPG older than this route, unless the test gives a context.
      if (!opts.context) throw new SpgError(404, "introuvable");
      return opts.context;
    },
    async submit(input) {
      const m = publicationMissionSchema.parse(structuredClone(input));
      if (!own.has(m.issuing_brand)) throw new SpgError(403, "une mission n'est soumise que par le produit propriétaire de sa marque émettrice");
      if (m.validation.status === "approved") throw new SpgError(409, "la validation se fait par la SPG (operation validate), pas dans la soumission");
      const sha = contentSha256(m.content);
      m.content_sha256 = sha;
      for (const t of m.targets) {
        const acc = accounts.find((a) => a.account_id === t.account_id && a.network === t.network);
        if (!acc || acc.mode === "disabled") throw new SpgError(422, `mission refusée : compte ${t.account_id} inconnu ou arrêté`);
        const grant = acc.brands.find((b) => b.brand_id === m.issuing_brand);
        if (!grant) throw new SpgError(422, `mission refusée : marque ${m.issuing_brand} non autorisée sur ${t.account_id}`);
        if (!grant.formats.includes(t.format)) throw new SpgError(422, `mission refusée : format ${t.format} non autorisé sur ${t.account_id}`);
        t.route = routes[t.account_id] ?? { ...DECLARED_ROUTE };
        t.idempotency_key = idempotencyKey(m.mission_id, t.target_id, t.account_id, sha);
      }
      const previous = held.get(m.mission_id);
      if (previous) {
        if (previous.content_sha256 === sha && (previous.status === "draft" || previous.status === "awaiting_review")) return previous;
        throw new SpgError(409, `${m.mission_id} existe déjà (${previous.status}) : créer une nouvelle mission`);
      }
      held.set(m.mission_id, m);
      return m;
    },
    async mission(mid) {
      return get(mid);
    },
    async missions(status) {
      return [...held.values()].filter((m) => !status || m.status === status).map((m) => ({ mission_id: m.mission_id, issuing_brand: m.issuing_brand, status: m.status, updated_at: m.created_on, note: null }));
    },
    async validate(mid, contentSha, decisionRef) {
      const m = get(mid);
      if (m.review_mode === "draft_only") throw new SpgError(409, "draft_only : jamais distribué");
      if (m.status !== "awaiting_review" && m.status !== "draft") throw new SpgError(409, `${mid} : ${m.status}`);
      if (contentSha !== m.content_sha256) throw new SpgError(409, "empreinte différente du contenu soumis : validation refusée");
      m.validation = { status: "approved", decision_ref: decisionRef, validated_content_sha256: m.content_sha256 };
      m.status = "awaiting_authorization";
      m.authorization = { ...m.authorization, status: "requested" };
      return m;
    },
    async cancel(mid) {
      const m = get(mid);
      if (!["draft", "awaiting_review", "awaiting_authorization", "authorized"].includes(m.status)) throw new SpgError(409, `${mid} : ${m.status}`);
      m.status = "cancelled";
      return m;
    },
    async results(mid) {
      get(mid);
      return [];
    },
    async declareProduction(doc) {
      const d = productionDeclarationSchema.parse(doc);
      const row = { asset_ref: d.asset_ref, asset_sha256: d.asset_sha256, media_type: d.media_type, brand_id: d.brand_id, title: d.title, declared_at: "2026-12-23T00:00:00Z" };
      productions.set(d.asset_ref, row);
      return row;
    },
  };
}
