import type { Publisher } from "@/lib/publishing/publisher";
import { RESCHEDULE_PREFIX, type SpgPostState, readSpgState, spgLine } from "@/lib/publishing/spg-post-state";

import { ALL_DESTINATIONS, CHANNELS, type Channel, type Destination, trackedLink } from "./plan";

/**
 * A post as an agent needs it to rewrite it (Ben, 19/12): its whole text, its
 * tracked link and what it goes out with. Before this, the MCP plug only gave
 * a post's first line (communication_calendar), so no agent could fix a post
 * with edit_post without losing its link. Pure; tools-content.ts reads the rows.
 */

export type PostDetailsRow = {
  id: number;
  cohortId: number | null;
  channel: string;
  destination: string;
  code: string;
  topic: string | null;
  pillar: string | null;
  format: string | null;
  text: string;
  autoDraft: boolean;
  createdAt: Date;
  scheduledFor: Date | null;
  publishedAt: Date | null;
  publishError: string | null;
  linkedinUrn: string | null;
  media: string | null;
  scheduledImageId: number | null;
  scheduledAnimationId: number | null;
  spgMissionId?: string | null;
  spgState?: unknown;
};

export const POST_STATES = ["a_publier", "brouillons", "programmes", "publies", "tous"] as const;
export type PostState = (typeof POST_STATES)[number];

export type PostStatus = "brouillon" | "brouillon proposé" | "programmé" | "à reprogrammer" | "échec de publication" | "publié";

export function postStatus(p: Pick<PostDetailsRow, "publishedAt" | "linkedinUrn" | "scheduledFor" | "publishError" | "autoDraft">): PostStatus {
  if (p.publishedAt || p.linkedinUrn) return "publié";
  if (p.scheduledFor) return !p.publishError ? "programmé" : p.publishError.startsWith(RESCHEDULE_PREFIX) ? "à reprogrammer" : "échec de publication";
  return p.autoDraft ? "brouillon proposé" : "brouillon";
}

/** The Prisma filter of each state the tool offers. */
export function stateWhere(state: PostState): Record<string, unknown> {
  const unpublished = { publishedAt: null, linkedinUrn: null };
  if (state === "a_publier") return unpublished;
  if (state === "brouillons") return { ...unpublished, scheduledFor: null };
  if (state === "programmes") return { ...unpublished, scheduledFor: { not: null } };
  if (state === "publies") return { OR: [{ publishedAt: { not: null } }, { linkedinUrn: { not: null } }] };
  return {};
}

const URL_PATTERN = /https?:\/\/[^\s<>"'()[\]{}]+/g;
const TRAILING = /[.,;:!?»”’…]+$/;

/** The link of the text that carries the post's code (its utm_content), as written. */
export function linkInText(text: string, code: string): string | null {
  for (const raw of text.match(URL_PATTERN) ?? []) {
    const url = raw.replace(TRAILING, "");
    if (url.includes(code)) return url;
  }
  return null;
}

/** The tracked link the post was written with, rebuilt from its fields; null when a field is unknown. */
export function rebuiltLink(appUrl: string, p: Pick<PostDetailsRow, "channel" | "cohortId" | "code" | "destination">): string | null {
  if (!(p.channel in CHANNELS) || !(p.destination in ALL_DESTINATIONS)) return null;
  return trackedLink(appUrl, p.channel as Channel, p.cohortId, p.code, p.destination as Destination);
}

const ACCOUNT_STATE: Record<NonNullable<SpgPostState["targets"]>[number]["state"], string> = { waiting: "à venir", published: "publié", failed: "pas publié" };

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function postDetails(p: PostDetailsRow, appUrl: string, images: ReadonlyArray<{ id: number; headline: string }> = [], publisher: Publisher = "site") {
  const inText = linkInText(p.text, p.code);
  const status = postStatus(p);
  const editable = status !== "publié";
  return {
    postId: p.id,
    cohortId: p.cohortId,
    canal: p.channel,
    statut: status,
    date: iso(p.publishedAt ?? p.scheduledFor),
    programmePour: iso(p.scheduledFor),
    publieLe: iso(p.publishedAt),
    erreurDePublication: p.publishError,
    ebos: spgLine(p, publisher),
    comptes: (readSpgState(p.spgState).targets ?? []).map((t) => ({ compte: t.label, etat: ACCOUNT_STATE[t.state], adresse: t.url ?? null })),
    creeLe: iso(p.createdAt),
    sujet: p.topic,
    pilier: p.pillar,
    format: p.format,
    destination: p.destination,
    texte: p.text,
    lienSuivi: inText ?? rebuiltLink(appUrl, p),
    lienDansLeTexte: Boolean(inText),
    codeSuivi: p.code,
    visuel: {
      imageId: p.scheduledImageId,
      animationId: p.scheduledAnimationId,
      support: p.media,
      titresDesVisuels: images.map((i) => ({ imageId: i.id, titre: i.headline })),
    },
    modifiable: editable,
    pourModifier: editable
      ? inText
        ? "edit_post (postId, text) remplace tout le texte : gardez lienSuivi tel quel dans le nouveau texte."
        : `Le lien suivi n'est plus dans le texte : remettez lienSuivi dans le nouveau texte (edit_post exige « ${p.code} »).`
      : "Publié : ne se modifie plus.",
  };
}
