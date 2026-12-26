import { z } from "zod/v4";

import {
  SITE_SECTIONS,
  TEMPLATE_LABELS,
  type ImageRow,
  type VideoRow,
  currentSiteSection,
  fingerprint,
  generatePostVisual,
  postImages,
  postVideos,
  refreshPostVideos,
  resetEditorialLineWithBackup,
  restoreEditorialLine,
  saveEditorialLineWithBackup,
  setDocumentActive,
  setPostMedia,
  setPostPublished,
  setTestThreshold,
  startPostVideo,
} from "@/lib/admin-ops/content";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { MEDIA_KEYS, MIN_POSTS, counted, resultsBy } from "@/lib/marketing/attribution";
import { HEADLINE_MAX } from "@/lib/marketing/brand";
import { postResults } from "@/lib/marketing/data";
import { DEFAULT_EDITORIAL, type PillarLine, loadEditorial } from "@/lib/marketing/editorial";
import { pillarsFor } from "@/lib/marketing/plan";
import { POST_STATES, postDetails, stateWhere } from "@/lib/marketing/post-details";
import { loadMarketingSettings } from "@/lib/marketing/settings";
import { PROGRAM_CODES, PROGRAMS, type ProgramCode } from "@/lib/programs";
import { loadPublisher } from "@/lib/publishing/publisher";
import { SITE_DEFAULTS, siteSettingsSchema } from "@/lib/site-settings";

import { prepare } from "./prepare";
import { type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * MCP parity, content domain (docs/MCP.md): posts and their generated media,
 * the editorial line, the landing copy, message templates and participant
 * documents. Same code as the admin buttons (lib/admin-ops/content.ts).
 */

const done = <T extends { ok: true }>(r: T | { ok: false; error: string }): T => {
  if (!r.ok) throw new ToolError(r.error);
  return r;
};
const base = () => env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
const imageLinks = (i: ImageRow) => ({ ...i, visuel: `${base()}/admin/marketing/images/${i.id}`, photo: `${base()}/admin/marketing/images/${i.id}?photo` });
const videoLinks = (v: VideoRow) => ({ ...v, mp4: v.ready ? `${base()}/admin/marketing/videos/${v.id}` : null });
const programName = (p: string) => PROGRAMS[p as ProgramCode]?.name ?? p;
const KINDS = ["cert", "ia"] as const;
const BILLED = "Chaque génération est facturée par MiniMax : ne la lancer que pour un post que Ben veut illustrer, une à la fois.";

// --- Read --------------------------------------------------------------------------

export const siteContent = defineTool({
  name: "site_content",
  title: "Contenus du site et du marketing",
  description: [
    "Lecture seule. what :",
    "post_media (postId) : visuels et clips MiniMax d'un post, avec leurs liens (session admin) ;",
    "editorial_line (kind cert = CISSP/CC, ia = Bâtisseur IA) : la ligne éditoriale qui guide les idées et les posts, et si une version précédente peut être remise ;",
    "marketing_settings : le seuil du « test réussi » ;",
    `site_copy (section facultative : ${SITE_SECTIONS.join(", ")}) : les textes de la page d'accueil tels qu'en ligne ;`,
    "email_templates (key facultative) : les gabarits des messages envoyés aux prospects, avec leurs marqueurs ;",
    "documents (program facultatif) : les documents de préparation envoyés aux participants (actifs ou non) et les fichiers internes.",
  ].join(" "),
  level: "read",
  input: z.object({
    what: z.enum(["post_media", "editorial_line", "marketing_settings", "site_copy", "email_templates", "documents"]),
    postId: z.number().int().positive().optional(),
    kind: z.enum(KINDS).default("cert"),
    section: z.enum(SITE_SECTIONS).optional(),
    key: z.string().trim().min(1).max(64).optional(),
    program: z.enum(PROGRAM_CODES).optional(),
  }),
  run: async ({ what, postId, kind, section, key, program }) => {
    if (what === "post_media") {
      if (!postId) throw new ToolError("postId requis.");
      const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true, channel: true } });
      if (!post) throw new ToolError(`Aucun post n°${postId}.`);
      const [images, videos] = await Promise.all([postImages(postId), postVideos(postId)]);
      return { postId, canal: post.channel, visuels: images.map(imageLinks), clips: videos.map(videoLinks) };
    }
    if (what === "editorial_line") {
      const [line, custom, previous] = await Promise.all([
        loadEditorial(kind),
        prisma.siteSetting.findUnique({ where: { key: `editorial-line:${kind}` }, select: { key: true } }),
        prisma.siteSetting.findUnique({ where: { key: `editorial-line-previous:${kind}` }, select: { key: true } }),
      ]);
      return { public: kind, personnalisee: Boolean(custom), versionPrecedenteGardee: Boolean(previous), ligne: line };
    }
    if (what === "marketing_settings") return { ...(await loadMarketingSettings()), sens: "testThreshold : score (en %) au test à partir duquel un prospect est « test réussi »." };
    if (what === "site_copy") {
      const keys = section ? [section] : SITE_SECTIONS;
      return Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await currentSiteSection(k)] as const)));
    }
    if (what === "email_templates") {
      const rows = await prisma.messageTemplate.findMany({ where: key ? { key } : {}, orderBy: { key: "asc" } });
      if (key && rows.length === 0) throw new ToolError(`Aucun gabarit « ${key} ».`);
      return {
        marqueurs: "{{prenom}}, {{nom}}, {{lien_rdv}}, {{lien_resultat}}, {{lien_paiement}}, {{lien_test}}, {{cohorte}}, {{mois_cohorte}}, {{liste_documents}} (onboarding). Un marqueur inconnu reste visible dans le message.",
        gabarits: rows.map((t) => ({ key: t.key, nom: TEMPLATE_LABELS[t.key] ?? t.key, canal: t.channel, objet: t.subject, texte: t.body, modifie: t.updatedAt })),
      };
    }
    const docs = await prisma.document.findMany({ where: program ? { program } : {}, orderBy: [{ program: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, program: true, filename: true, mimeType: true, size: true, active: true, audience: true, createdAt: true } });
    return { documents: docs.map((d) => ({ documentId: d.id, nom: d.name, formation: programName(d.program), fichier: d.filename, type: d.mimeType, taille: d.size, actif: d.active, public: d.audience === "internal" ? "interne (jamais envoyé)" : "participants", ajoute: d.createdAt })) };
  },
});

const POST_DETAILS_SELECT = {
  id: true, cohortId: true, channel: true, destination: true, code: true, topic: true, pillar: true, format: true, text: true, autoDraft: true, createdAt: true,
  scheduledFor: true, publishedAt: true, publishError: true, linkedinUrn: true, media: true, scheduledImageId: true, scheduledAnimationId: true, spgMissionId: true, spgState: true,
} as const;

/** Programmed posts first, by day, then the drafts, newest first. */
const byDayThenNewest = (a: { scheduledFor: Date | null; createdAt: Date }, b: { scheduledFor: Date | null; createdAt: Date }) =>
  a.scheduledFor && b.scheduledFor ? a.scheduledFor.getTime() - b.scheduledFor.getTime() : a.scheduledFor ? -1 : b.scheduledFor ? 1 : b.createdAt.getTime() - a.createdAt.getTime();

export const postDetailsTool = defineTool({
  name: "post_details",
  title: "Posts : texte complet et lien suivi",
  description: [
    "Lecture seule. Le texte complet d'un post (postId) ou des posts d'une cohorte (cohortId), avec son identifiant, son statut, son canal, sa date (programmée ou de publication), son lien suivi tel qu'écrit dans le texte (lienSuivi, lienDansLeTexte) son visuel (imageId ou animationId programmés, support, titres des visuels générés) et où il en est chez EBOS, compte par compte (ebos, comptes).",
    "state (avec cohortId) : a_publier (brouillons et programmés, par défaut), brouillons, programmes, publies ou tous ; limit 1 à 50 (20 par défaut).",
    "Pour corriger un post non publié : edit_post avec le nouveau texte entier, lienSuivi gardé tel quel.",
  ].join(" "),
  level: "read",
  input: z.object({
    postId: z.number().int().positive().optional(),
    cohortId: z.number().int().positive().optional(),
    state: z.enum(POST_STATES).default("a_publier"),
    limit: z.number().int().min(1).max(50).default(20),
  }),
  run: async ({ postId, cohortId, state, limit }) => {
    if (!postId && !cohortId) throw new ToolError("postId ou cohortId requis.");
    const headlines = async (ids: number[]) => {
      if (ids.length === 0) return new Map<number, Array<{ id: number; headline: string }>>();
      const rows = await prisma.marketingImage.findMany({ where: { postId: { in: ids } }, orderBy: { createdAt: "desc" }, select: { id: true, postId: true, headline: true } });
      const out = new Map<number, Array<{ id: number; headline: string }>>();
      for (const r of rows) out.set(r.postId, [...(out.get(r.postId) ?? []), { id: r.id, headline: r.headline }].slice(0, 6));
      return out;
    };
    if (postId) {
      const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: POST_DETAILS_SELECT });
      if (!post) throw new ToolError(`Aucun post n°${postId}.`);
      return postDetails(post, base(), (await headlines([post.id])).get(post.id), (await loadPublisher()).publisher);
    }
    const rows = await prisma.marketingPost.findMany({ where: { cohortId, ...stateWhere(state) }, select: POST_DETAILS_SELECT, orderBy: { createdAt: "desc" }, take: limit + 1 });
    const posts = rows.slice(0, limit).sort(byDayThenNewest);
    const [images, { publisher }] = await Promise.all([headlines(posts.map((p) => p.id)), loadPublisher()]);
    return {
      cohortId,
      state,
      posts: posts.map((p) => postDetails(p, base(), images.get(p.id), publisher)),
      plus: rows.length > limit ? `D'autres posts existent : augmentez limit (50 au plus) ou précisez state.` : null,
    };
  },
});

// --- Write -------------------------------------------------------------------------

export const marketingPosts = defineTool({
  name: "marketing_posts",
  title: "Posts : suivi et médias",
  description: [
    "mark_published / mark_unpublished (postId, media facultatif) : note qu'un post a été publié à la main par Ben (ou annule cette note) ; rien n'est publié par cet outil. media : ce avec quoi il est parti (text, photo, scheme = une scène d'animation en image fixe, animation, carousel, video), pour savoir quel support ramène des prospects ; set_media (postId, media, null pour effacer) le change seul. results : ce que les posts des 90 derniers jours ont rapporté (visites, analyses ou contacts, rendez-vous, inscriptions), par support, format, canal et pilier (cohortId ou kind cert | ia). Refusé pour remettre en non publié un post programmé (il repartirait au planning) : utilisez schedule_post.",
    "set_test_threshold (threshold, 20 à 100) : score au test à partir duquel un prospect est « test réussi » (segments des relances).",
    `generate_visual (postId, scene en une ou deux phrases, headline ≤ ${HEADLINE_MAX} caractères, keyword : le mot du titre à mettre en vert, donné à part, jamais écrit dans headline) : le générateur d'images choisi dans l'admin (MiniMax par défaut, ou OpenAI) dessine la photo sans aucun texte, l'application ajoute le titre et la signature au format du canal ; fichiers privés, rien n'est publié.`,
    "generate_video (postId, prompt de 20 à 1 200 caractères, imageId facultatif d'un visuel du post comme première image) : lance un clip MiniMax de 6 s pour un post TikTok ; prêt en quelques minutes, suivre avec refresh_videos.",
    `refresh_videos (postId) : vérifie les clips en cours chez MiniMax et les liste. ${BILLED}`,
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["mark_published", "mark_unpublished", "set_media", "results", "set_test_threshold", "generate_visual", "generate_video", "refresh_videos"]),
    media: z.enum(MEDIA_KEYS).nullable().optional().describe("mark_published, set_media : text, photo, scheme, animation, carousel ou video"),
    kind: z.enum(["cert", "ia"]).optional().describe("results : cert (CISSP et CC) ou ia (Bâtisseur IA)"),
    postId: z.number().int().positive().optional(),
    threshold: z.number().int().min(20).max(100).optional(),
    scene: z.string().trim().max(650).optional().describe("generate_visual : la scène de la photo"),
    headline: z.string().trim().max(HEADLINE_MAX).optional().describe("generate_visual : titre posé sur la photo, sans consigne de couleur"),
    keyword: z.string().trim().max(60).optional().describe("generate_visual : mot du titre en vert"),
    prompt: z.string().trim().max(1200).optional().describe("generate_video : description du clip"),
    imageId: z.number().int().positive().optional().describe("generate_video : visuel du post en première image"),
  }),
  run: async ({ action, postId, threshold, scene, headline, keyword, prompt, imageId, media, kind }, { now }) => {
    if (action === "results") {
      const results = await postResults(kind ?? "cert", now);
      const out = results.filter(counted);
      return {
        periode: "90 derniers jours",
        posts: out.length,
        supportNonPrecise: out.filter((p) => !p.media).length,
        parSupport: resultsBy(out, "media"),
        parFormat: resultsBy(out, "format"),
        parCanal: resultsBy(out, "channel"),
        parPilier: resultsBy(out, "pillar"),
        lecture: `perPost = prospects par post ; solid = au moins ${MIN_POSTS} posts (sinon à confirmer). Comptes réels, aucune estimation.`,
      };
    }
    if (action === "set_test_threshold") {
      if (threshold === undefined) throw new ToolError("threshold requis.");
      return done(await setTestThreshold(threshold));
    }
    if (!postId) throw new ToolError("postId requis.");
    if (action === "mark_published" || action === "mark_unpublished") {
      if (action === "mark_unpublished") {
        const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { scheduledFor: true, linkedinUrn: true } });
        if (post?.scheduledFor && !post.linkedinUrn) throw new ToolError("Ce post est programmé : le remettre en non publié le ferait publier par la tâche quotidienne. Déprogrammez-le d'abord avec schedule_post (day null).");
      }
      return done(await setPostPublished(postId, action === "mark_published", now, action === "mark_published" ? media : undefined));
    }
    if (action === "set_media") {
      if (media === undefined) throw new ToolError("media requis (ou null pour l'effacer).");
      return done(await setPostMedia(postId, media));
    }
    if (action === "generate_visual") {
      const r = done(await generatePostVisual({ postId, scene: scene ?? "", headline: headline ?? "", keyword: keyword ?? "" }));
      return { message: `Visuel créé (privé, rien n'est publié).${r.notice ? ` ${r.notice}` : ""}`, visuels: r.images.map(imageLinks) };
    }
    if (action === "generate_video") {
      const r = done(await startPostVideo({ postId, prompt: prompt ?? "", imageId: imageId ?? null }));
      return { message: "Clip lancé chez MiniMax : quelques minutes ; suivre avec refresh_videos.", clips: r.videos.map(videoLinks) };
    }
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { id: true } });
    if (!post) throw new ToolError(`Aucun post n°${postId}.`);
    return { clips: (await refreshPostVideos(postId)).map(videoLinks) };
  },
});

const pillarPatch = z.object({
  label: z.string().trim().max(60).optional(),
  intent: z.string().trim().max(400).optional(),
  examples: z.array(z.string().trim().max(160)).max(8).optional(),
  destination: z.string().trim().max(40).optional(),
  weight: z.number().int().min(0).max(100).optional().describe("0 éteint le pilier"),
});

export const editorialLine = defineTool({
  name: "editorial_line",
  title: "Ligne éditoriale",
  description: [
    "La ligne éditoriale guide toutes les idées de sujets et tous les posts générés (kind cert = CISSP/CC, ia = Bâtisseur IA). Lire d'abord avec site_content (what editorial_line).",
    "save : ne change que les champs donnés (audience, convictions, tone, avoid, models, et pillars : { clé du pilier : champs à changer }) ; les clés de piliers sont fixes, weight 0 éteint un pilier ; validée comme dans l'admin.",
    "reset : remet la ligne par défaut.",
    "restore_previous : remet la version qu'a remplacée le dernier save ou reset fait ici (refusé si Ben l'a modifiée dans l'admin depuis).",
    "Chaque save ou reset garde la version remplacée : un seul retour en arrière possible.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["save", "reset", "restore_previous"]),
    kind: z.enum(KINDS),
    audience: z.string().trim().max(1200).optional(),
    convictions: z.string().trim().max(2000).optional(),
    tone: z.string().trim().max(1200).optional(),
    avoid: z.string().trim().max(2000).optional(),
    models: z.string().trim().max(4000).optional(),
    pillars: z.record(z.string(), pillarPatch).optional(),
  }),
  run: async ({ action, kind, pillars, ...text }) => {
    if (action === "reset") return done(await resetEditorialLineWithBackup(kind));
    if (action === "restore_previous") return done(await restoreEditorialLine(kind));
    const changes = Object.fromEntries(Object.entries(text).filter(([, v]) => v !== undefined));
    if (!Object.keys(changes).length && !pillars) throw new ToolError("Rien à changer : audience, convictions, tone, avoid, models ou pillars.");
    const known = Object.keys(pillarsFor(kind));
    const unknown = Object.keys(pillars ?? {}).filter((k) => !known.includes(k));
    if (unknown.length) throw new ToolError(`Piliers inconnus : ${unknown.join(", ")}. Piliers de ce public : ${known.join(", ")}.`);
    const current = await loadEditorial(kind);
    const merged: Record<string, PillarLine> = { ...current.pillars };
    for (const [k, patch] of Object.entries(pillars ?? {})) merged[k] = { ...(merged[k] ?? DEFAULT_EDITORIAL[kind].pillars[k]!), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
    return done(await saveEditorialLineWithBackup(kind, { ...current, ...changes, pillars: merged }));
  },
});

export const participantDocuments = defineTool({
  name: "participant_documents",
  title: "Désactiver un document",
  description: "Désactive un document de préparation (active false) : il ne part plus avec les prochains envois aux participants ; rien n'est envoyé. L'activer (il partirait alors avec chaque envoi, y compris automatique après un paiement) : request_document_activation. Liste : site_content (what documents). Supprimer : request_document_deletion.",
  level: "write",
  input: z.object({ documentId: z.number().int().positive(), active: z.literal(false) }),
  run: async ({ documentId }) => done(await setDocumentActive(documentId, false)),
});

// --- Requests ----------------------------------------------------------------------

export const requestPostDeletion = defineTool({
  name: "request_post_deletion",
  title: "Préparer la suppression d'un post",
  description: "Prépare la suppression définitive d'un post de la bibliothèque, avec ses visuels et clips (son lien suivi ne comptera plus de visites). Ne retire rien de LinkedIn ni d'ailleurs. Ben valide avant.",
  level: "request",
  input: z.object({ postId: z.number().int().positive() }),
  run: async ({ postId }, ctx) => {
    const p = await prisma.marketingPost.findUnique({ where: { id: postId }, include: { _count: { select: { images: true, videos: true } } } });
    if (!p) throw new ToolError(`Aucun post n°${postId}.`);
    return prepare("content_post_delete", { postId }, [
      `Post n°${p.id} (${p.channel}${p.topic ? `, « ${p.topic} »` : ""})${p.publishedAt ? `, publié le ${p.publishedAt.toISOString().slice(0, 10)}` : ""}${p.scheduledFor ? `, programmé le ${p.scheduledFor.toISOString().slice(0, 10)}` : ""}.`,
      `Supprimé avec ${p._count.images} visuel(s) et ${p._count.videos} clip(s). Irréversible. Rien n'est retiré des réseaux.`,
      "",
      p.text.slice(0, 400),
    ], ctx);
  },
});

const COPY_KEYS = ["hero", "proof", "method", "coach", "offer", "faq"] as const;

export const requestSiteCopyChange = defineTool({
  name: "request_site_copy_change",
  title: "Préparer un changement des textes du site",
  description: [
    "Prépare un changement de la page d'accueil publique (en ligne dès que Ben valide). Lire d'abord avec site_content (what site_copy).",
    "save (section) : fields remplace seulement les champs donnés d'une section (pas pour faq), ou value remplace toute la section (obligatoire pour faq : la liste complète des questions {q, a}) ; validé comme dans l'admin (longueurs, nombre d'éléments).",
    "reset (section) : remet la section au texte par défaut. reset_all_copy : remet hero, proof, method, coach, offer et faq par défaut (contact, vidéo et société gardés).",
    "Si la section change avant la validation, la demande échoue sans rien faire.",
  ].join(" "),
  level: "request",
  input: z.object({
    action: z.enum(["save", "reset", "reset_all_copy"]),
    section: z.enum(SITE_SECTIONS).optional(),
    fields: z.record(z.string(), z.unknown()).optional().describe("save : champs de la section à remplacer"),
    value: z.unknown().optional().describe("save : la section entière"),
  }),
  run: async ({ action, section, fields, value }, ctx) => {
    if (action === "reset_all_copy") return prepare("content_site_reset", { target: "all_copy" }, [`Remettre par défaut les sections ${COPY_KEYS.join(", ")} de la page d'accueil (contact, vidéo et société gardés). En ligne aussitôt.`], ctx);
    if (!section) throw new ToolError("section requise.");
    if (action === "reset") return prepare("content_site_reset", { target: section }, [`Remettre la section « ${section} » de la page d'accueil au texte par défaut. En ligne aussitôt.`, "", JSON.stringify(SITE_DEFAULTS[section], null, 1).slice(0, 3000)], ctx);
    const current = await currentSiteSection(section);
    let next: unknown;
    if (value !== undefined) next = value;
    else if (fields && !Array.isArray(current)) next = { ...(current as Record<string, unknown>), ...fields };
    else throw new ToolError(section === "faq" ? "faq : donnez value (la liste complète des questions)." : "Donnez fields ou value.");
    const parsed = siteSettingsSchema.shape[section].safeParse(next);
    if (!parsed.success) throw new ToolError(`${section} : ${parsed.error.issues.map((i) => `${i.path.join(".") || "(section)"} ${i.message}`).join(" ; ")}`);
    if (JSON.stringify(parsed.data) === JSON.stringify(current)) throw new ToolError("Rien ne change dans cette section.");
    const changed = Array.isArray(current) ? ["(liste complète)"] : Object.keys(parsed.data as object).filter((k) => JSON.stringify((parsed.data as Record<string, unknown>)[k]) !== JSON.stringify((current as Record<string, unknown>)[k]));
    return prepare("content_site_section", { section, value: parsed.data, baseSha: fingerprint(current) }, [
      `Section « ${section} » de la page d'accueil, en ligne dès la validation. Champs changés : ${changed.join(", ")}.`,
      "",
      JSON.stringify(Array.isArray(parsed.data) ? parsed.data : Object.fromEntries(changed.map((k) => [k, (parsed.data as Record<string, unknown>)[k]])), null, 1).slice(0, 3000),
    ], ctx);
  },
});

export const requestTemplateUpdate = defineTool({
  name: "request_template_update",
  title: "Préparer un changement de gabarit",
  description: "Prépare la modification d'un gabarit de message envoyé automatiquement aux prospects ou participants (key ; body ; subject pour un e-mail, gardé s'il est omis). Lire d'abord avec site_content (what email_templates) ; garder les marqueurs utiles ({{prenom}}, {{lien_paiement}}…). Si le gabarit change avant la validation, la demande échoue sans rien faire.",
  level: "request",
  input: z.object({ key: z.string().trim().min(1).max(64), subject: z.string().trim().max(255).optional(), body: z.string().trim().min(1).max(5000) }),
  run: async ({ key, subject, body }, ctx) => {
    const current = await prisma.messageTemplate.findUnique({ where: { key }, select: { subject: true, body: true, channel: true } });
    if (!current) throw new ToolError(`Aucun gabarit « ${key} ». Gabarits : ${(await prisma.messageTemplate.findMany({ select: { key: true } })).map((t) => t.key).join(", ")}.`);
    const nextSubject = current.channel === "email" ? subject ?? current.subject ?? undefined : undefined;
    if (body === current.body && (nextSubject ?? null) === current.subject) throw new ToolError("Rien ne change dans ce gabarit.");
    return prepare("content_template_update", { key, subject: nextSubject, body, baseSha: fingerprint({ subject: current.subject, body: current.body }) }, [
      `Gabarit « ${TEMPLATE_LABELS[key] ?? key} » (${current.channel}), utilisé pour les prochains envois automatiques.`,
      ...(nextSubject !== undefined && nextSubject !== current.subject ? [`Objet : « ${current.subject ?? ""} » → « ${nextSubject} »`] : []),
      "",
      "Nouveau texte :",
      body,
    ], ctx);
  },
});

export const requestDocumentDeletion = defineTool({
  name: "request_document_deletion",
  title: "Préparer la suppression d'un document",
  description: "Prépare la suppression définitive d'un document (fiche et fichier stocké). Pour simplement ne plus l'envoyer, préférez participant_documents (active false), réversible. Ben valide avant.",
  level: "request",
  input: z.object({ documentId: z.number().int().positive() }),
  run: async ({ documentId }, ctx) => {
    const d = await prisma.document.findUnique({ where: { id: documentId }, select: { name: true, program: true, filename: true, audience: true, active: true } });
    if (!d) throw new ToolError(`Aucun document n°${documentId}.`);
    return prepare("content_document_delete", { documentId }, [`Supprimer « ${d.name} » (${d.filename}, ${programName(d.program)}, ${d.audience === "internal" ? "fichier interne" : `document des participants, ${d.active ? "actif" : "inactif"}`}) et son fichier. Irréversible.`], ctx);
  },
});

export const requestDocumentActivation = defineTool({
  name: "request_document_activation",
  title: "Préparer l'activation d'un document",
  description: "Prépare l'activation d'un document de préparation : une fois validé par Ben, il part avec chaque envoi aux participants de son programme (onboarding automatique après paiement, envoi de cohorte). Rien n'est envoyé à la validation elle-même.",
  level: "request",
  input: z.object({ documentId: z.number().int().positive() }),
  run: async ({ documentId }, ctx) => {
    const d = await prisma.document.findUnique({ where: { id: documentId }, select: { name: true, program: true, filename: true, audience: true, active: true } });
    if (!d) throw new ToolError(`Aucun document n°${documentId}.`);
    if (d.audience === "internal") throw new ToolError("Fichier interne : il n'est jamais envoyé aux participants.");
    if (d.active) throw new ToolError("Ce document est déjà actif.");
    return prepare("content_document_activate", { documentId }, [`Activer « ${d.name} » (${d.filename}, ${programName(d.program)}) : il partira avec les prochains envois aux participants, y compris les envois automatiques après paiement.`], ctx);
  },
});

export const CONTENT_TOOLS: readonly ToolDef[] = [siteContent, postDetailsTool, marketingPosts, editorialLine, participantDocuments, requestPostDeletion, requestSiteCopyChange, requestTemplateUpdate, requestDocumentDeletion, requestDocumentActivation];
