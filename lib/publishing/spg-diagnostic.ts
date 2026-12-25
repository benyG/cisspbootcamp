import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import { type SpgAccount, type SpgClient, SpgError, buildPublicationMission, spgClient } from "./spg";
import { readSpgConfig } from "./spg-post";

/**
 * « Tester le raccordement » (direction, 19/12/2026, SPG-R01): a manual,
 * dated check of this product's connection to the shared publishing gateway
 * from the real runtime. It reads the accounts (GET /v1/accounts), checks
 * the contract and the brands and formats each one authorises, and that the
 * media route answers; on request it leaves one real draft per brand and
 * checks it is accepted once (idempotence) and that a brand cannot use
 * another brand's account (isolation). It never validates, publishes or
 * lifts any stop: connected ≠ ready to publish ≠ publication attested.
 */

export const FORMATIONS_BRANDS = ["cissp", "ia"] as const;
export type FormationsBrand = (typeof FORMATIONS_BRANDS)[number];
const KEY = "spg:diagnostic";

export type Step = { name: string; ok: boolean; detail: string };
export type BrandCoverage = { brand: FormationsBrand; accounts: Array<{ id: string; network: string; mode: string; formats: string[] }> };
export type Diagnostic = {
  at: string;
  state: "not_configured" | "unreachable" | "connected";
  steps: Step[];
  coverage: BrandCoverage[];
  /** Brands the SPG lists for this product beyond Formations' own: an isolation problem to raise with the direction. */
  foreignBrands: string[];
  firstContactAt: string | null;
  drafts?: Array<{ brand: FormationsBrand; ok: boolean; detail: string; missionId?: string }>;
  note: string;
};

const NOTE = "Raccordé ne veut pas dire prêt à publier : la publication reste soumise à la validation de Ben, à la politique de la SPG et à son arrêt général. Aucun contenu n’a été validé ni publié par ce test.";

/** Pure: which brands each account authorises for Formations, and the ones that are not Formations'. */
export function coverageOf(accounts: SpgAccount[]): { coverage: BrandCoverage[]; foreignBrands: string[] } {
  const coverage = FORMATIONS_BRANDS.map((brand) => ({
    brand,
    accounts: accounts
      .filter((a) => a.mode !== "disabled" && a.brands.some((b) => b.brand_id === brand))
      .map((a) => ({ id: a.account_id, network: a.network, mode: a.mode, formats: a.brands.find((b) => b.brand_id === brand)!.formats })),
  }));
  const foreignBrands = [...new Set(accounts.flatMap((a) => a.brands.map((b) => b.brand_id)).filter((b) => !(FORMATIONS_BRANDS as readonly string[]).includes(b)))];
  return { coverage, foreignBrands };
}

const message = (e: unknown) => (e instanceof SpgError ? e.message : e instanceof Error ? e.message : "erreur inconnue");

/**
 * Runs the check and stores it, dated. The token is never shown: only
 * whether it is set. `deps` lets tests replace the client and the media probe.
 */
export async function diagnoseSpg(options: { now?: Date; env?: Record<string, string | undefined>; client?: SpgClient | null; probeMedia?: (url: string) => Promise<number> } = {}): Promise<Diagnostic> {
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const steps: Step[] = [];
  const previous = await readDiagnostic();
  const url = env.SPG_URL?.trim();
  steps.push({ name: "Adresse de la SPG (SPG_URL)", ok: Boolean(url), detail: url ? url.replace(/\/+$/, "") : "absente : l’adresse API des produits, donnée par EBOS (pas la console)" });
  steps.push({ name: "Jeton produit (SPG_TOKEN)", ok: Boolean(env.SPG_TOKEN?.trim()), detail: env.SPG_TOKEN?.trim() ? "présent (jamais affiché)" : "absent : il est remis par le gestionnaire de secrets d’EBOS, jamais dans une conversation" });
  const media = env.SPG_MEDIA_TOKEN_SHA256?.trim();
  steps.push({ name: "Empreinte du jeton des médias (SPG_MEDIA_TOKEN_SHA256)", ok: Boolean(media && /^[a-f0-9]{64}$/.test(media)), detail: media ? "présente" : "absente : la SPG ne pourra pas télécharger les visuels" });

  const client = options.client === undefined ? spgClient(env) : options.client;
  let state: Diagnostic["state"] = "not_configured";
  let coverage: BrandCoverage[] = FORMATIONS_BRANDS.map((brand) => ({ brand, accounts: [] }));
  let foreignBrands: string[] = [];
  if (client) {
    try {
      const accounts = await client.accounts();
      state = "connected";
      steps.push({ name: "Appel authentifié GET /v1/accounts", ok: true, detail: `${accounts.length} compte(s) listé(s), réponse conforme au contrat` });
      ({ coverage, foreignBrands } = coverageOf(accounts));
      for (const c of coverage) steps.push({ name: `Comptes autorisés pour ${c.brand}`, ok: c.accounts.length > 0, detail: c.accounts.length ? c.accounts.map((a) => `${a.network} (${a.mode}) : ${a.formats.join(", ") || "aucun format"}`).join(" ; ") : "aucun : la direction doit autoriser cette marque sur un compte" });
      for (const brand of FORMATIONS_BRANDS) {
        const c = await readSpgConfig(client, brand, now, env).catch((e: unknown) => ({ ok: false as const, error: message(e) }));
        const campaign = c.ok ? c.config.campaigns[brand] : undefined;
        steps.push({ name: `Règle et campagne de ${brand}, lues dans EBOS`, ok: Boolean(campaign), detail: !c.ok ? c.error : campaign ? `règle ${c.config.policy.id} v${c.config.policy.version} ; campagne ${campaign}` : "aucune campagne pour cette marque" });
      }
      steps.push({ name: "Isolation des marques", ok: foreignBrands.length === 0, detail: foreignBrands.length ? `la SPG liste aussi ${foreignBrands.join(", ")} pour ce produit : à signaler à EBOS` : "seules cissp et ia sont listées pour ce produit" });
    } catch (e) {
      state = "unreachable";
      steps.push({ name: "Appel authentifié GET /v1/accounts", ok: false, detail: message(e) });
    }
  }
  const app = env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (app) {
    const status = await (options.probeMedia ?? probe)(`${app}/api/spg/media`).catch(() => 0);
    // Without the media token, our route must refuse (401/403): it is deployed and closed.
    steps.push({ name: "Route des médias (/api/spg/media)", ok: status === 401 || status === 403, detail: status ? `répond ${status} sans jeton (attendu : 401 ou 403)` : "ne répond pas" });
  }
  const result: Diagnostic = {
    at: now.toISOString(),
    state,
    steps,
    coverage,
    foreignBrands,
    firstContactAt: previous?.firstContactAt ?? (state === "connected" ? now.toISOString() : null),
    note: NOTE,
  };
  await saveDiagnostic(result);
  return result;
}

async function probe(url: string): Promise<number> {
  const res = await fetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(8000) });
  await res.body?.cancel().catch(() => undefined);
  return res.status;
}

export const testMissionId = (brand: FormationsBrand, now: Date) => `pub-formations-raccordement-${brand}-${now.toISOString().slice(0, 10).replace(/-/g, "")}`;
export const TEST_TEXT = "Brouillon de raccordement Formations : à ne pas publier. Ce brouillon vérifie seulement que la SPG reçoit les missions de cette marque.";

/**
 * Leaves one real draft per brand (draft_only: never validated here), sends
 * it twice to check it is accepted once, and checks that a mission of one
 * brand on the other brand's account is refused. A test mission accepted
 * by mistake is cancelled at once.
 */
export async function depositTestDrafts(options: { now?: Date; env?: Record<string, string | undefined>; client?: SpgClient | null } = {}): Promise<Diagnostic["drafts"]> {
  const now = options.now ?? new Date();
  const env = options.env ?? process.env;
  const client = options.client === undefined ? spgClient(env) : options.client;
  if (!client) return FORMATIONS_BRANDS.map((brand) => ({ brand, ok: false, detail: "SPG non configurée (SPG_URL, SPG_TOKEN)." }));
  let accounts: SpgAccount[];
  try {
    accounts = await client.accounts();
  } catch (e) {
    return FORMATIONS_BRANDS.map((brand) => ({ brand, ok: false, detail: message(e) }));
  }
  const { coverage } = coverageOf(accounts);
  const out: NonNullable<Diagnostic["drafts"]> = [];
  for (const c of coverage) {
    const account = c.accounts.find((a) => a.formats.includes("text"));
    const config = await readSpgConfig(client, c.brand, now, env).catch((e: unknown) => ({ ok: false as const, error: message(e) }));
    const campaignId = config.ok ? config.config.campaigns[c.brand] : undefined;
    if (!account || !config.ok || !campaignId) {
      out.push({ brand: c.brand, ok: false, detail: !account ? "aucun compte n’autorise un texte pour cette marque" : config.ok ? "pas de campagne pour cette marque dans EBOS" : config.error });
      continue;
    }
    const mission = buildPublicationMission({
      missionId: testMissionId(c.brand, now),
      createdOn: now,
      issuingBrand: c.brand,
      campaignId,
      policy: config.config.policy,
      source: { production_mission_id: null, asset_ref: null, asset_sha256: null, media_type: null, brand_kit_version: null, brand_kit_sha256: null },
      content: { language: "fr", text: TEST_TEXT, title: null, link_url: null, hashtags: [], alt_text: null },
      targets: [{ targetId: "tgt-1", accountId: account.id, network: account.network as never, format: "text", scheduledFor: null }],
      reviewMode: "draft_only",
    });
    try {
      const first = await client.submit(mission);
      const second = await client.submit(mission);
      const idempotent = second.mission_id === first.mission_id && second.content_sha256 === first.content_sha256;
      let isolation = "isolation non testée (une seule marque a un compte)";
      const other = coverage.find((o) => o.brand !== c.brand && o.accounts.some((a) => a.formats.includes("text")));
      const otherAccount = other?.accounts.find((a) => a.formats.includes("text") && !c.accounts.some((own) => own.id === a.id));
      if (otherAccount) {
        const crossed = buildPublicationMission({ ...{ missionId: `${testMissionId(c.brand, now)}-x`, createdOn: now, issuingBrand: c.brand, campaignId, policy: config.config.policy }, source: mission.source, content: mission.content, targets: [{ targetId: "tgt-1", accountId: otherAccount.id, network: otherAccount.network as never, format: "text", scheduledFor: null }], reviewMode: "draft_only" });
        try {
          const wrong = await client.submit(crossed);
          await client.cancel(wrong.mission_id, `formations:raccordement/${c.brand}/isolation`).catch(() => undefined);
          isolation = `ÉCHEC : la SPG a accepté ${c.brand} sur le compte d’une autre marque (mission annulée aussitôt)`;
        } catch {
          isolation = "isolation vérifiée : la SPG refuse cette marque sur le compte de l’autre";
        }
      }
      out.push({ brand: c.brand, ok: idempotent && !isolation.startsWith("ÉCHEC"), missionId: first.mission_id, detail: `brouillon ${first.mission_id} (${first.status}) ; ${idempotent ? "deuxième envoi : même mission (idempotent)" : "deuxième envoi : mission différente (non idempotent)"} ; ${isolation}` });
    } catch (e) {
      out.push({ brand: c.brand, ok: false, detail: message(e) });
    }
  }
  const previous = await readDiagnostic();
  if (previous) await saveDiagnostic({ ...previous, drafts: out });
  return out;
}

export async function readDiagnostic(): Promise<Diagnostic | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  return (row?.value as unknown as Diagnostic) ?? null;
}

async function saveDiagnostic(d: Diagnostic) {
  const value = d as unknown as Prisma.InputJsonValue;
  await prisma.siteSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } }).catch(() => undefined);
  await prisma.actionLog.create({ data: { type: "spg_diagnostic", payload: { at: d.at, state: d.state, failed: d.steps.filter((s) => !s.ok).map((s) => s.name), drafts: d.drafts?.map((x) => ({ brand: x.brand, ok: x.ok })) ?? null } } }).catch(() => undefined);
}
