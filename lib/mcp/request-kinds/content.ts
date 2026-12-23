import { z } from "zod";

import { SITE_SECTIONS, setDocumentActive, currentSiteSection, deleteDocumentCore, deletePostCore, fingerprint, resetAllCopyCore, resetSiteSectionCore, saveSiteSectionCore, updateTemplateCore } from "@/lib/admin-ops/content";
import { prisma } from "@/lib/db";

import { type RequestKindDef, defineKind } from "../request-kind";

/**
 * Content requests (MCP parity, Ben 28/11): what goes public at once or
 * reaches people (landing copy, message templates) and deletions. Each
 * re-checks, when Ben validates, that what he read is still what is there.
 */

const id = z.number().int().positive();
const sha = z.string().length(64);
const CHANGED = "a changé depuis la demande : rien n’a été fait. Demandez à Claude de la refaire.";

export const CONTENT_KINDS: Record<string, RequestKindDef> = {
  // A video made for another brand (production-mission.v1): handed over once Ben has seen it; never published here.
  content_brand_delivery: defineKind({
    label: "Livraison d’une vidéo à une autre marque",
    payload: z.object({ missionId: z.string().min(6).max(80), animationId: id, pathname: z.string().min(1).max(255) }),
    execute: async (p) => (await import("@/lib/production/server")).deliverMission(p),
  }),
  // A finished video of the studio (mission 2, piste 13): Ben's validation is its publication on the networks its brand allows.
  content_video_publish: defineKind({
    label: "Publication d’une vidéo du studio (réseaux autorisés)",
    payload: z.union([z.object({ animationId: id }).strict(), z.object({ longVideoId: id }).strict()]),
    execute: async (p) => (await import("@/lib/studio/publish-server")).publishVideo(p),
  }),
  // A video made for another brand, declared to the EBOS SPG by reference and fingerprint (direction 16/12): that brand's product publishes it, never this one.
  content_spg_declare: defineKind({
    label: "Déclaration d’une vidéo à la SPG pour une autre marque",
    payload: z.union([z.object({ animationId: id }).strict(), z.object({ longVideoId: id }).strict()]),
    execute: async (p) => (await import("@/lib/studio/publish-server")).declareVideoToSpg(p),
  }),
  content_post_delete: defineKind({
    label: "Suppression d’un post",
    payload: z.object({ postId: id }),
    execute: async (p) => deletePostCore(p.postId),
  }),
  content_site_section: defineKind({
    label: "Texte du site (en ligne aussitôt)",
    payload: z.object({ section: z.enum(SITE_SECTIONS), value: z.unknown(), baseSha: sha }),
    execute: async (p) => {
      if (fingerprint(await currentSiteSection(p.section)) !== p.baseSha) return { ok: false, error: `La section « ${p.section} » ${CHANGED}` };
      return saveSiteSectionCore(p.section, p.value);
    },
  }),
  content_site_reset: defineKind({
    label: "Textes du site remis par défaut",
    payload: z.object({ target: z.enum([...SITE_SECTIONS, "all_copy"]) }),
    execute: async (p) => (p.target === "all_copy" ? resetAllCopyCore() : resetSiteSectionCore(p.target as (typeof SITE_SECTIONS)[number])),
  }),
  content_template_update: defineKind({
    label: "Gabarit de message",
    payload: z.object({ key: z.string().min(1).max(64), subject: z.string().max(255).optional(), body: z.string().min(1).max(5000), baseSha: sha }),
    execute: async (p) => {
      const current = await prisma.messageTemplate.findUnique({ where: { key: p.key }, select: { subject: true, body: true } });
      if (!current) return { ok: false, error: `Aucun gabarit « ${p.key} ».` };
      if (fingerprint(current) !== p.baseSha) return { ok: false, error: `Le gabarit « ${p.key} » ${CHANGED}` };
      return updateTemplateCore({ key: p.key, subject: p.subject, body: p.body });
    },
  }),
  content_document_delete: defineKind({
    label: "Suppression d’un document",
    payload: z.object({ documentId: id }),
    execute: async (p) => deleteDocumentCore(p.documentId),
  }),
  content_document_activate: defineKind({
    label: "Activation d’un document de préparation",
    payload: z.object({ documentId: id }),
    execute: async (p) => setDocumentActive(p.documentId, true),
  }),
};
