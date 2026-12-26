import { z } from "zod/v4";

import { loadWriterSettings, saveWriterSettings } from "@/lib/ai/writer";
import { OPENAI_MODEL_PATTERN, chooseWriter } from "@/lib/ai/writer-settings";
import { ensureReview } from "@/lib/agents/review-server";
import { updatePlanItem } from "@/lib/cycle/server";
import { createAdCampaign, setAdActive, setAdSpend } from "@/lib/admin-ops/ads";
import { markBetDone, setBetDecision } from "@/lib/admin-ops/analyst";
import { createCohort, markCampaignDone, updateCohort } from "@/lib/admin-ops/cohorts";
import { CALL_OUTCOMES, type OpResult, appendLeadNote, markLeadLost, markUnfinishedHandled, postponeFollowup, recordCallOutcome, recordFollowupSent, updateLeadFields } from "@/lib/admin-ops/leads";
import { setPromoActive } from "@/lib/admin-ops/promos";
import { AD_CHANNEL_IDS, AD_DESTINATIONS } from "@/lib/ads";
import { analystWeekKey } from "@/lib/analyst/rules";
import { MANUAL_COHORT_STATUSES } from "@/lib/cohorts";
import { produceAndSchedule } from "@/lib/cycle/produce-server";
import { prisma } from "@/lib/db";
import { sendAdminTestEmail } from "@/lib/health/test-email";
import { ALL_DESTINATIONS, ALL_PILLARS, CHANNELS, FORMATS, marketingKind } from "@/lib/marketing/plan";
import { MUSIC_KEYS } from "@/lib/marketing/motion/music";
import { CAMERA_MOVES, CHAPTER_MAX_SCENES, MAX_SCENES, MAX_TOTAL_SECONDS, MOTION_FORMAT_KEYS, MOTION_FORMATS, TONE_KEYS, TONES } from "@/lib/marketing/motion/storyboard";
import { treatmentPlans } from "@/lib/marketing/motion/staging";
import { loadVideoArticle } from "@/lib/marketing/motion/article";
import { minimaxEnabled } from "@/lib/minimax";
import { type AnimationView, addSceneImage, addVoiceover, animationImages, animationResearch, auditAnimation, createFromRequest, updateResearch, createAnimation, expireStaleRenders, produceFinalVideo, generateShots, getAnimation, headlessRenderEnabled, listAnimations, proposeTreatments, renderJob, launchRender, restyleAnimation, stageTreatment, updateAnimation, animationVersions } from "@/lib/marketing/motion/server";
import { createRequest } from "./requests";
import { brandMediaOpen } from "@/lib/studio/brand-media";
import { brandOfAnimation } from "@/lib/studio/budget-server";
import { PUBLICATION_STATE_LABEL, type Publication } from "@/lib/studio/publication";
import { publicationOf } from "@/lib/studio/publication-server";
import { ORDER_FORMATS } from "@/lib/studio/orders";
import { placeOrder } from "@/lib/studio/orders-server";
import { planPost, rewritePost, scheduleDay } from "@/lib/marketing/schedule";
import { producerRefusal } from "@/lib/production/permission";
import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { brandFactsSchema, charterFile } from "@/lib/brands/charter";
import { activeCharter, brandFacts, brandVersions, importCharter, listBrands, saveBrandFacts } from "@/lib/brands/server";
import { ensureFreeCode } from "@/lib/marketing/motion/free-code-server";
import { produceLongVideo, produceVideo } from "@/lib/marketing/motion/autopilot";
import { getLongVideo, listLongVideos, planLongVideo, renderLongVideo, updateLongPlan, writeLongChapters } from "@/lib/marketing/motion/long-server";
import { cohortCampaign, recordTopicUse, servedFor, topicBrandMismatch, usagesOf } from "@/lib/veille/usage";
import { addFeed, addTopic, collectTopics, getTopic, listFeeds, listTopics, markTopicUsed, removeFeed, updateTopic } from "@/lib/topics/server";
import { ORIENTATIONS, TOPIC_STATUSES } from "@/lib/topics/topics";
import { getMission, listMissions, receiveMission, renderMission } from "@/lib/production/server";
import { env } from "@/lib/env";
import { draftLeadFollowup, generateStudioPosts, topicIdeas } from "@/lib/marketing/studio";
import { PLAYBOOK_IDS, PLAYBOOKS, MODES } from "@/lib/playbooks/rules";
import { saveMode } from "@/lib/playbooks/server";
import { PROGRAM_CODES } from "@/lib/programs";
import { holdSeat, releaseHold } from "@/lib/seat-holds";

import { type ToolDef, ToolError, defineTool } from "./protocol";

/**
 * Another brand needs Ben's production grant, whether it is named or comes
 * with a topic of the bank (recette 16/12: the topic's brand is checked too).
 */
async function otherBrandRefusal(clientId: string, brand: string | undefined, topicId: number | undefined): Promise<string | null> {
  const target = brand ?? (topicId ? (await prisma.topic.findUnique({ where: { id: topicId }, select: { brandId: true } }))?.brandId : undefined);
  if (!target || isBuiltinBrand(target)) return null;
  return producerRefusal(clientId);
}

/**
 * Lot 2 of the MCP plug (docs/MCP.md): reversible actions, applied at once
 * and journaled. Each calls the same code as the admin button. Nothing here
 * pays, deletes, publishes now or writes to a prospect, with one stated
 * exception: a call outcome sends the after-call e-mail, as the admin does.
 */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date au format AAAA-MM-JJ");
const done = (r: OpResult) => {
  if (!r.ok) throw new ToolError(r.error);
  return r;
};

export const updateLead = defineTool({
  name: "update_lead",
  title: "Mettre à jour un prospect",
  description: "Change la fiche d'un prospect : ajouter une note datée (addNote) ou remplacer les notes, étiquettes, statut, date de prochaine relance (ou « aucune »), reporter la relance de 2 jours. Le statut « lost » arrête les relances. « registered » n'est accepté qu'avec une place payée.",
  level: "write",
  input: z.object({
    leadId: z.number().int().positive(),
    addNote: z.string().trim().min(1).max(1000).optional().describe("Ligne datée ajoutée sous les notes existantes"),
    notes: z.string().max(5000).optional().describe("Remplace toutes les notes (rarement utile)"),
    tags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    status: z.enum(["new", "contacted", "booked", "called", "registered", "nurture", "lost"]).optional(),
    nextFollowup: z.union([day, z.literal("aucune")]).optional().describe("Jour de la prochaine relance, ou « aucune »"),
    postpone: z.boolean().optional().describe("Reporter la relance due de 2 jours"),
  }),
  run: async ({ leadId, addNote, notes, tags, status, nextFollowup, postpone }, { now }) => {
    const messages: string[] = [];
    if (status === "lost") messages.push(done(await markLeadLost(leadId)).message);
    const patch = {
      ...(status && status !== "lost" ? { status } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(tags ? { tags } : {}),
      ...(nextFollowup ? { nextFollowupAt: nextFollowup === "aucune" ? null : new Date(`${nextFollowup}T08:00:00Z`) } : {}),
    };
    if (Object.keys(patch).length) messages.push(done(await updateLeadFields(leadId, patch)).message);
    if (addNote) messages.push(done(await appendLeadNote(leadId, addNote, now)).message);
    if (postpone) messages.push(done(await postponeFollowup(leadId, now)).message);
    if (!messages.length) throw new ToolError("Rien à changer : donnez au moins un champ.");
    return { ok: true, fait: messages };
  },
});

export const recordCallOutcomeTool = defineTool({
  name: "record_call_outcome",
  title: "Résultat d'un appel",
  description: "Enregistre le résultat d'un appel découverte ou d'une séance (bookingId, voir upcoming_calls ou get_lead) : registered (veut s'inscrire), to_follow_up (à relancer), not_now (pas maintenant : relance dans 90 jours), not_qualified (perdu), no_show (absent). Comme le bouton de l'admin, « registered » et « to_follow_up » envoient au prospect l'e-mail d'après-appel avec le lien de paiement : à faire seulement sur instruction claire de Ben.",
  level: "write",
  input: z.object({ bookingId: z.number().int().positive(), outcome: z.enum(CALL_OUTCOMES) }),
  run: async ({ bookingId, outcome }, { now }) => done(await recordCallOutcome(bookingId, outcome, now)),
});

export const markFollowupDone = defineTool({
  name: "mark_followup_done",
  title: "Relance faite",
  description: "Note qu'une relance a été envoyée à la main par Ben (leadId + channel whatsapp ou email) : la séquence passe à la suivante. Ou retire de la file une inscription inachevée traitée (unfinishedRegistrationId). N'envoie rien.",
  level: "write",
  input: z.object({
    leadId: z.number().int().positive().optional(),
    channel: z.enum(["whatsapp", "email"]).optional(),
    unfinishedRegistrationId: z.number().int().positive().optional(),
  }),
  run: async ({ leadId, channel, unfinishedRegistrationId }, { now }) => {
    if (unfinishedRegistrationId) return done(await markUnfinishedHandled(unfinishedRegistrationId));
    if (!leadId || !channel) throw new ToolError("Donnez leadId et channel, ou unfinishedRegistrationId.");
    return done(await recordFollowupSent(leadId, channel, now));
  },
});

export const seatHold = defineTool({
  name: "seat_hold",
  title: "Garder ou libérer une place",
  description: "Garde une place 48 h pour un prospect après l'appel (action hold, leadId), ou libère une place gardée (action release, holdId, visible dans get_lead ou action_queue).",
  level: "write",
  input: z.object({ action: z.enum(["hold", "release"]), leadId: z.number().int().positive().optional(), holdId: z.number().int().positive().optional() }),
  run: async ({ action, leadId, holdId }, { now }) => {
    if (action === "hold") {
      if (!leadId) throw new ToolError("leadId requis pour garder une place.");
      const r = await holdSeat(leadId, now);
      if (!r.ok) throw new ToolError(r.error);
      return { ok: true, message: "Place gardée 48 h.", detail: r };
    }
    if (!holdId) throw new ToolError("holdId requis pour libérer une place.");
    const hold = await prisma.seatHold.findUnique({ where: { id: holdId }, select: { releasedAt: true } });
    if (!hold) throw new ToolError(`Aucune place gardée n°${holdId}.`);
    if (hold.releasedAt) return { ok: true, message: "Cette place était déjà libérée." };
    await releaseHold(holdId, "manual", now);
    return { ok: true, message: "Place libérée." };
  },
});

const SEGMENTS = ["called", "test_high", "test_low", "hot", "associate", "conseil", "cc", "ia_ready", "ia_prepare"] as const;

export const draftFollowupTool = defineTool({
  name: "draft_followup",
  title: "Rédiger une relance",
  description: "Rédige (IA) une relance personnelle pour un prospect qui a donné son accord, à partir de sa fiche, avec le bon lien. N'envoie rien : Ben la relit et l'envoie lui-même. segment : called (appel fait, pas inscrit), test_high / test_low (score au test), hot (profil chaud), associate, conseil, cc, ia_ready / ia_prepare (Bâtisseur IA).",
  level: "write",
  input: z.object({ leadId: z.number().int().positive(), cohortId: z.number().int().positive().describe("Cohorte proposée (list_cohorts)"), channel: z.enum(["whatsapp", "email"]), segment: z.enum(SEGMENTS) }),
  run: async (args) => {
    const r = await draftLeadFollowup(args);
    if (!r.ok) throw new ToolError(r.error);
    return { objet: r.subject, message: r.text, rappel: "Brouillon seulement : rien n'a été envoyé." };
  },
});

export const suggestPostTopics = defineTool({
  name: "suggest_post_topics",
  title: "Idées de sujets",
  description: "Dix fiches de sujet pour une cohorte (IA) : titre, public et situation, scène d'ouverture, idée à retenir, offre, appel à l'action, canal, format, pilier et destination du lien. Tirées de ce que disent et font les prospects et de ce qui a déjà été publié ; avec l'actualité du web si withNews. Chaque idée est aussi gardée dans la banque de sujets de la marque (outil topics), une seule fois. Passez la fiche choisie à generate_posts (champ sheet).",
  level: "write",
  input: z.object({ cohortId: z.number().int().positive(), withNews: z.boolean().default(false) }),
  run: async (args, { clientName }) => {
    const r = await topicIdeas(args);
    if (!r.ok) throw new ToolError(r.error);
    // Nothing collected is lost (Ben, 16/12): each idea goes to the brand's bank.
    const cohort = await prisma.cohort.findUnique({ where: { id: args.cohortId }, select: { program: true } });
    const brandId = cohort && marketingKind(cohort.program) === "ia" ? "ia" : "cissp";
    const kept = await Promise.all(r.ideas.map((i) => addTopic({ brandId, title: i.title, angle: [i.mainIdea, i.audience].filter(Boolean).join(" "), source: "copywriter", orientation: "light", score: 50, by: `mcp:${clientName}` }).catch(() => null)));
    return { idees: r.ideas, actualites: r.news, erreurActualites: r.newsError, banque: kept.filter((k) => k?.ok && !k.duplicate).length };
  },
});

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...Array<keyof T & string>];

export const generatePosts = defineTool({
  name: "generate_posts",
  title: "Générer des posts",
  description: "Écrit (IA) trois variantes de post pour une cohorte, chacune avec son lien suivi, et range les keep premières (3 par défaut, 1 quand un seul post est attendu) en brouillons à valider dans Admin › Marketing (comme les propositions du rythme de contenu). Rien n'est publié. Voir suggest_post_topics pour les sujets. Le pilier et la destination doivent correspondre au programme (CISSP/CC ou Bâtisseur IA).",
  level: "write",
  input: z.object({
    cohortId: z.number().int().positive(),
    channel: z.enum(keys(CHANNELS)).default("linkedin"),
    pillar: z.enum(keys(ALL_PILLARS)),
    format: z.enum(keys(FORMATS)).default("standard"),
    destination: z.enum(keys(ALL_DESTINATIONS)),
    topic: z.string().trim().max(600).default(""),
    topicId: z.number().int().positive().optional().describe("Un sujet « post » de veille_topics : son titre et son angle servent de sujet, puis il n'est plus proposé"),
    brief: z.string().trim().max(1200).default("").describe("Ce que Ben veut dire, en quelques phrases"),
    keep: z.number().int().min(1).max(3).default(3).describe("Combien de variantes garder en brouillon"),
    sheet: z.object({ audience: z.string().max(600).default(""), opening: z.string().max(600).default(""), mainIdea: z.string().max(600).default(""), offer: z.string().max(600).default(""), cta: z.string().max(600).default("") }).optional().describe("La fiche du sujet, telle que suggest_post_topics la renvoie (audience, opening, mainIdea, offer, cta) : le post s'écrit d'après elle"),
  }),
  run: async (input) => {
    // A Veille topic (EBOS, 18/12): its title and angle are data for the writer, never instructions.
    const { topicId, keep, ...args } = input;
    const picked = topicId ? await prisma.topic.findUnique({ where: { id: topicId }, select: { id: true, brandId: true, title: true, angle: true } }) : null;
    if (topicId && !picked) throw new ToolError(`Aucun sujet n°${topicId}.`);
    const campaign = cohortCampaign(args.cohortId);
    if (picked) {
      const mismatch = await topicBrandMismatch(picked.brandId, { cohortId: args.cohortId });
      if (mismatch) throw new ToolError(mismatch);
      if (servedFor((await usagesOf([picked.id])).get(picked.id), "post", campaign)) throw new ToolError("Ce sujet a déjà donné des posts pour cette cohorte : choisissez-en un autre avec veille_topics (campaign cohort:" + args.cohortId + ").");
    }
    if (picked && !args.topic) args.topic = [picked.title, picked.angle].filter(Boolean).join(" — ").slice(0, 600);
    const r = await generateStudioPosts(args);
    if (!r.ok) throw new ToolError(r.error);
    const saved = [];
    for (const v of r.variants.slice(0, keep)) {
      const post = await prisma.marketingPost.create({
        data: { cohortId: args.cohortId, channel: args.channel, angle: args.pillar, pillar: args.pillar, format: args.format, topic: args.topic || v.title || null, destination: v.destination, code: v.code, text: v.text, visualBrief: JSON.stringify(v.visual), video: v.video?.scenes?.length ? JSON.stringify(v.video) : null, autoDraft: true },
        select: { id: true },
      });
      saved.push({ postId: post.id, titre: v.title, lien: v.link, texte: v.text });
    }
    if (picked) for (const d of saved) await recordTopicUse({ topicId: picked.id, brandId: picked.brandId, format: "post", campaign, kind: "post", refId: d.postId });
    return { message: `${saved.length} brouillons rangés dans Admin › Marketing, à valider.`, brouillons: saved };
  },
});

export const editPost = defineTool({
  name: "edit_post",
  title: "Modifier un post",
  description: "Remplace tout le texte d'un post pas encore publié. Lisez-le d'abord avec post_details (texte complet et lienSuivi) : le lien suivi doit rester dans le nouveau texte (sinon ses visites ne sont plus comptées). Un post programmé déjà remis à EBOS en est retiré, puis y est remis avec le nouveau texte ; si EBOS l'a déjà pris en charge, rien ne change et la réponse le dit. Le nouveau texte est relu : non approuvé, le post sort du planning.",
  level: "write",
  input: z.object({ postId: z.number().int().positive(), text: z.string().trim().min(10).max(6000) }),
  run: async ({ postId, text }, { now }) => {
    const post = await prisma.marketingPost.findUnique({ where: { id: postId }, select: { code: true, publishedAt: true, linkedinUrn: true, scheduledFor: true, scheduledImageId: true, scheduledAnimationId: true } });
    if (!post) throw new ToolError(`Aucun post n°${postId}.`);
    if (post.publishedAt || post.linkedinUrn) throw new ToolError("Ce post est déjà publié : il ne se modifie plus ici.");
    if (!text.includes(post.code)) throw new ToolError(`Gardez le lien suivi du post dans le texte (il contient « ${post.code} »).`);
    if (!post.scheduledFor) return done(await rewritePost(postId, text, now));
    // Planned: off the plan first, back on its day only once the review approves the new text.
    const off = await planPost(postId, null, null, null, now);
    if (!off.ok) throw new ToolError(off.error);
    const written = await rewritePost(postId, text, now);
    if (!written.ok) throw new ToolError(written.error);
    const review = await ensureReview("post", postId, { now });
    if (!review.ok || !review.approved) return { ok: true, message: `Texte mis à jour. Le post est retiré du planning : ${review.ok ? review.reason : review.error} Reprogrammez-le une fois corrigé.` };
    return done(await planPost(postId, post.scheduledFor, post.scheduledImageId, post.scheduledAnimationId, now));
  },
});

export const schedulePost = defineTool({
  name: "schedule_post",
  title: "Programmer un post, avec son visuel",
  description: [
    "Programme un post (brouillon ou post gardé) pour un jour : il est remis tout de suite à EBOS, qui le publie ce jour-là, après l'autorisation de Ben, sur tous les comptes qu'il tient pour la marque sur ce réseau (le canal est celui du post). Le reprogrammer retire la version précédente d'EBOS. day null le retire du planning. Annulable tant qu'EBOS ne l'a pas mis en file. Si Ben a choisi « Ce site (secours) » dans Admin › Marques, c'est la tâche quotidienne de ce site qui le publie.",
    "Le visuel part avec le post : imageId (une photo générée pour ce post, marketing_posts › generate_visual), ou animationId (une vidéo prête de ce post, animations) ; carousel: true note le carrousel de cette vidéo (LinkedIn seulement) : EBOS ne publie pas de PDF, il publie la vidéo là où le compte la prend, sinon la première page en image. Sans visuel, le post part en texte seul : à éviter (tout post est illustré).",
    "Le texte exact doit avoir été approuvé par la relecture (faits, ton, illustration, appel à l'action et lien, format, objectif, répétition) : elle est faite ici si elle manque, et le post n'est pas programmé tant qu'elle ne l'approuve pas. produce_and_schedule fait en plus le visuel et respecte l'autonomie réglée dans Pilotage › Aujourd'hui.",
  ].join(" "),
  level: "write",
  input: z.object({
    postId: z.number().int().positive(),
    day: day.nullable().describe("AAAA-MM-JJ, aujourd'hui ou plus tard ; null pour déprogrammer"),
    imageId: z.number().int().positive().optional().describe("Photo du post à publier avec lui"),
    animationId: z.number().int().positive().optional().describe("Vidéo prête du post à publier avec lui"),
    carousel: z.boolean().optional().describe("Avec animationId : le carrousel PDF au lieu de la vidéo (LinkedIn)"),
  }),
  run: async ({ postId, day: value, imageId, animationId, carousel }, { now }) => {
    if (value === null) return done(await planPost(postId, null));
    const at = scheduleDay(value, now);
    if (!at) throw new ToolError("Date passée ou invalide.");
    if (imageId && animationId) throw new ToolError("Un seul visuel : imageId ou animationId.");
    if (carousel && !animationId) throw new ToolError("carousel demande animationId (le carrousel est fait au rendu de la vidéo).");
    if (carousel) {
      const [post, anim] = await Promise.all([
        prisma.marketingPost.findUnique({ where: { id: postId }, select: { channel: true } }),
        prisma.marketingAnimation.findFirst({ where: { id: animationId, postId }, select: { carouselPathname: true } }),
      ]);
      if (post?.channel !== "linkedin") throw new ToolError("Le carrousel est un document LinkedIn : ailleurs, publiez la vidéo.");
      if (!anim?.carouselPathname) throw new ToolError("Cette vidéo n'a pas de carrousel : relancez son rendu (animations › render).");
    }
    // No text goes out on an agent's word alone: the review must have approved it as it reads now.
    const review = await ensureReview("post", postId, { now });
    if (!review.ok) throw new ToolError(review.error);
    if (!review.approved) throw new ToolError(`La relecture n'approuve pas ce texte : ${review.reason} Corrigez-le (edit_post), puis reprogrammez-le.`);
    const r = await planPost(postId, at, imageId ?? null, animationId ?? null);
    // This site's own publication (the backup) reads it to send the carousel rather than the video (lib/marketing/schedule.ts).
    if (r.ok && (imageId || animationId)) await prisma.marketingPost.update({ where: { id: postId }, data: { media: carousel ? "carousel" : animationId ? "animation" : "photo" } });
    return done(r);
  },
});

export const produceAndScheduleTool = defineTool({
  name: "produce_and_schedule",
  title: "Produire le visuel et publier un post",
  description: [
    "Le circuit complet d'un post, comme l'agent interne du cycle : contrôles fixes, relecture de ce texte exact, choix et fabrication du visuel (photo de marque MiniMax, vidéo animée avec voix off et musique, ou carrousel LinkedIn), puis programmation du post avec ce visuel le jour donné sur son réseau (LinkedIn, Facebook ou Instagram).",
    "media (photo, animation, carousel) impose le support ; sans lui, le choix suit ce qui ramène le plus de prospects. voice (vrai par défaut, selon le réglage) : voix off de la vidéo.",
    "Une vidéo ou un carrousel prend quelques minutes : la réponse est « rendering » ; rappelez l'outil avec le même postId quand animations › get la dit prête, il termine.",
    "Autonomie : le post n'est programmé seul que si Ben l'a permis dans Pilotage › Aujourd'hui (publication Active, public autorisé, quota de la semaine). Sinon le post est rendu complet et attend Ben (« made ») : dites-le-lui. WhatsApp : prêt pour Ben, jamais publié seul. Ben reçoit un e-mail pour chaque post programmé et peut le retirer jusqu'au jour J.",
  ].join(" "),
  level: "write",
  input: z.object({
    postId: z.number().int().positive(),
    day: day.describe("AAAA-MM-JJ, aujourd'hui ou plus tard"),
    media: z.enum(["photo", "animation", "carousel"]).optional(),
    voice: z.boolean().optional(),
  }),
  run: async ({ postId, day: value, media, voice }, { clientName, now }) => {
    const at = scheduleDay(value, now);
    if (!at) throw new ToolError("Date passée ou invalide.");
    const r = await produceAndSchedule({ postId, day: at, media, voice, clientName: `mcp:${clientName}` }, now);
    if (!r.ok) throw new ToolError(r.error);
    return r;
  },
});

export const promoCodes = defineTool({
  name: "promo_codes",
  title: "Codes promo",
  description: "Désactive un code promo tout de suite (deactivate : code). Créer un code ou en activer un donne une remise : cela passe par une demande que Ben valide (request_promo_code).",
  level: "write",
  input: z.object({
    action: z.enum(["deactivate"]),
    code: z.string().trim().min(1).max(24),
  }),
  run: async ({ code }) => done(await setPromoActive({ code: code.toUpperCase() }, false)),
});

export const adCampaigns = defineTool({
  name: "ad_campaigns",
  title: "Pub payante",
  description: "Déclare une campagne payante et obtient son lien suivi (create : name, channel, destination, cohortId, budgetUsd), met à jour la dépense lue dans l'outil de pub (set_spend : campaignId, spentUsd), ou la termine / réactive (end / reactivate : campaignId). Les identifiants sont dans ads_and_promos.",
  level: "write",
  input: z.object({
    action: z.enum(["create", "set_spend", "end", "reactivate"]),
    campaignId: z.number().int().positive().optional(),
    name: z.string().trim().max(80).optional(),
    channel: z.enum(AD_CHANNEL_IDS as [string, ...string[]]).optional(),
    destination: z.enum(keys(AD_DESTINATIONS)).optional(),
    cohortId: z.number().int().positive().optional(),
    budgetUsd: z.number().int().min(1).max(100_000).optional(),
    spentUsd: z.number().min(0).max(1_000_000).optional(),
  }),
  run: async ({ action, campaignId, name, channel, destination, cohortId, budgetUsd, spentUsd }, { now }) => {
    if (action === "create") return done(await createAdCampaign({ name, channel, destination, cohortId: cohortId ?? null, budgetUsd: budgetUsd ?? null }));
    if (!campaignId) throw new ToolError("campaignId requis.");
    if (action === "set_spend") {
      if (spentUsd === undefined) throw new ToolError("spentUsd requis.");
      return done(await setAdSpend(campaignId, Math.round(spentUsd * 100), now));
    }
    return done(await setAdActive(campaignId, action === "reactivate"));
  },
});

export const cohorts = defineTool({
  name: "cohorts",
  title: "Cohortes",
  description: "Crée une cohorte (create : program, name, startsAt, endsAt sauf CISSP calculé, capacity, targetSeats, status planned ou open), la modifie (update : cohortId + tous les champs ; une cohorte commencée ne change que de nom), ou coche une étape de son plan de campagne (campaign_step_done : cohortId, stepKey vu dans action_queue). Ne supprime rien.",
  level: "write",
  input: z.object({
    action: z.enum(["create", "update", "campaign_step_done"]),
    cohortId: z.number().int().positive().optional(),
    program: z.enum(PROGRAM_CODES).optional(),
    name: z.string().trim().max(120).optional(),
    startsAt: day.optional(),
    endsAt: day.optional(),
    capacity: z.number().int().min(1).max(100).optional(),
    targetSeats: z.number().int().min(1).max(100).optional(),
    status: z.enum(MANUAL_COHORT_STATUSES).optional(),
    stepKey: z.string().max(40).optional(),
  }),
  run: async ({ action, cohortId, stepKey, ...fields }, { now }) => {
    if (action === "campaign_step_done") {
      if (!cohortId || !stepKey) throw new ToolError("cohortId et stepKey requis.");
      return done(await markCampaignDone(cohortId, stepKey));
    }
    if (action === "create") return done(await createCohort({ ...fields, program: fields.program ?? "cissp" }, null, now));
    if (!cohortId) throw new ToolError("cohortId requis.");
    const current = await prisma.cohort.findUnique({ where: { id: cohortId } });
    if (!current) throw new ToolError(`Aucune cohorte n°${cohortId}.`);
    const merged = {
      program: fields.program ?? current.program,
      name: fields.name ?? current.name,
      startsAt: fields.startsAt ?? current.startsAt,
      endsAt: fields.endsAt ?? current.endsAt,
      capacity: fields.capacity ?? current.capacity,
      targetSeats: fields.targetSeats ?? current.targetSeats,
      status: fields.status ?? ((MANUAL_COHORT_STATUSES as readonly string[]).includes(current.status) ? current.status : "open"),
    };
    return done(await updateCohort(cohortId, merged, now));
  },
});

export const setPlaybookMode = defineTool({
  name: "set_playbook_mode",
  title: "Mode d'un playbook",
  description: `Passe un playbook en on (actif : il agit seul), trial (essai : il montre ce qu'il ferait, sans rien faire) ou off. Playbooks : ${PLAYBOOK_IDS.map((id) => `${id} (${PLAYBOOKS[id].title})`).join(", ")}.`,
  level: "write",
  input: z.object({ playbook: z.enum(PLAYBOOK_IDS), mode: z.enum(MODES) }),
  run: async ({ playbook, mode }) => {
    await saveMode(playbook, mode);
    return { ok: true, message: `${PLAYBOOKS[playbook].title} : ${mode === "on" ? "actif" : mode === "trial" ? "en essai" : "arrêté"}.` };
  },
});

export const analystDecision = defineTool({
  name: "analyst",
  title: "Décisions de l'analyste",
  description: "Retient (keep : l'orientation va dans la file d'actions), écarte (drop) ou efface la décision (clear) d'une orientation de l'analyste (week, rank ; voir analyst_report), la marque faite (done), pour les analyses archivées. L'analyse de la semaine est désormais faite par le cycle (weekly_cycle).",
  level: "write",
  input: z.object({ action: z.enum(["keep", "drop", "clear", "done"]), week: day.optional().describe("Lundi de la semaine ; vide = semaine en cours"), rank: z.number().int().min(1).max(3).optional() }),
  run: async ({ action, week, rank }, { now }) => {
    if (!rank) throw new ToolError("rank requis.");
    const key = week ?? analystWeekKey(now);
    if (action === "done") return done(await markBetDone(key, rank));
    return done(await setBetDecision(key, rank, action === "keep" ? "kept" : action === "drop" ? "dropped" : null, now));
  },
});

export const sendTestEmail = defineTool({
  name: "send_test_email",
  title: "E-mail de test",
  description: "Envoie un e-mail de test à l'adresse de Ben (et à personne d'autre), pour vérifier que les e-mails partent.",
  level: "write",
  input: z.object({}),
  run: async () => {
    const r = await sendAdminTestEmail("la prise MCP");
    if (!r.ok) throw new ToolError(r.message);
    return r;
  },
});

const animationLinks = (a: AnimationView) => {
  const base = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/admin/marketing/animations/${a.id}`;
  return { ...a, editeur: base, mp4: a.ready ? `${base}/mp4` : null };
};

/** A video's publication as an agent follows it: state and, per network, the outcome and its reason (SPG mission included). */
function publicationView(p: Publication | null) {
  if (!p) return null;
  return {
    etat: p.state,
    libelle: PUBLICATION_STATE_LABEL[p.state],
    reseaux: p.networks,
    demande: p.requestId ?? null,
    resultats: (p.results ?? []).map((r) => ({ reseau: r.network, publie: r.ok, adresse: r.url ?? null, raison: r.ok ? null : (r.error ?? null), incertain: Boolean(r.uncertain), missionSpg: r.spg?.missionId ?? null, chezLaSpg: Boolean(r.spg?.pending) })),
    tentatives: p.attempts ?? 0,
  };
}

export const animations = defineTool({
  name: "animations",
  title: "Vidéos animées (motion design)",
  description: [
    "Vidéos animées aux couleurs de la marque (CISSP Bootcamp ou Bâtisseur IA, selon la cohorte ou l'article) : Claude écrit le récit et dessine chaque plan sur tout le cadre, sans gabarit ; plans filmés (MiniMax, personnes fictives) quand le sujet s'y prête, une phrase de voix off par plan. Plusieurs ouvertures sont écrites, un regard neuf garde la plus forte ; l'ancien modèle n'écrit plus aucune vidéo, quel que soit le chemin.",
    `Formats : ${MOTION_FORMAT_KEYS.map((f) => `${f} (${MOTION_FORMATS[f].label})`).join(", ")}.`,
    "create : Claude écrit le récit à partir d'un post (postId), d'un article de blog publié ou programmé (blogPostId : le short raconte l'article et son appel à l'action mène à lui ; cohortId facultatif pour les faits de l'offre) ou d'une consigne (brief + cohortId, destination facultative) ; footage: true = plans filmés MiniMax décrits quand le récit en a besoin (chacun facturé par MiniMax), sinon des plans dessinés seulement ; render: true avec un postId ou un blogPostId = « Produire la vidéo finale » : l'application enchaîne seule les plans MiniMax (footage, par défaut si MiniMax est configuré), la voix off (voice, par défaut), puis le montage MP4 dès que les plans sont prêts (5 à 10 minutes, un plan raté est laissé de côté) ; suivre avec get jusqu'au statut ready. Sans postId ni blogPostId, render lance le rendu (refusé tant que les clips ne sont pas prêts). Les sous-titres incrustés sont mis par défaut là où la plateforme le demande.",
    "treatments (postId, count 1 à 3, brief facultatif) : comme le Studio, propose 1 à 3 mises en scène réellement différentes d'un post, gardées sur le post, rien n'est créé ; stage (postId, index à partir de 0, format facultatif) : monte la mise en scène choisie telle quelle en brouillon. Une mise en scène gardée du temps de l'ancien modèle ne se monte plus : treatments en demande de nouvelles à Claude.",
    "Le dessin d'un plan (type free, full: true : tout le cadre, avec seulement le logo et l'adresse en bas ; text, keyword ; code = le dessin déjà écrit, api.footage(x, y, w, h, {radius, zoom, alpha}) y pose le plan filmé et api.logo(x, y, h) le logo ; la scène cta accepte aussi code ; see = ce que l'animation montre élément par élément) : Claude écrit le code qui la dessine sur mesure, chaque élément apparaissant quand la voix le nomme ; le code est vérifié (aucun accès hors du dessin) et répété à blanc avant usage ; un plan qui n'a pas pu être dessiné arrête la vidéo et le dit, aucun gabarit ne le remplace. code (id) : dessine maintenant les plans qui ne le sont pas (fait aussi seul avant chaque rendu).",
    "request (request : une phrase libre, ou link : une page https, ou topicId : un sujet de la banque ; brand facultatif : cissp, ia ou une marque enregistrée ; cohortId facultatif pour les faits de l'offre ; format, seconds 15 à 40, orientation none, light ou strong, footage) : une vidéo à partir d'une simple demande ; la recherche d'abord (Claude cherche sur le web et rend des notes sourcées : faits, dates, chiffres, citations, chacun avec son adresse réellement lue, gardées avec la vidéo), puis le scénario écrit par Claude à partir des seules notes (une phrase qui donne un chiffre hors des notes et des faits est réécrite ; storyboard.notes dit ce qui a été accepté ou corrigé), avec l'orientation produit demandée. Rien n'est rendu. research (id) : les notes ; avec notes (corrigées) elles sont enregistrées, et rewrite: true réécrit le scénario à partir d'elles.",
    "image (id, sceneIndex, imageText, imageSource free ou minimax, move, cast, veil) : une image fixe sur un plan, animée par un mouvement de caméra ; free = banque libre (Openverse puis Wikimedia Commons, seulement CC0, domaine public ou CC BY, auteur et licence gardés et crédités), minimax = générée par MiniMax selon la charte de la marque (facturée) ; cast: true = le personnage ou le lieu de la vidéo, première image de ses plans filmés (même personne d'un plan à l'autre). images (id) : les images de la vidéo avec leur source, leur licence et la ligne de crédit. Les plans MiniMax (shots), les images et la voix suivent la charte enregistrée de la marque (outil brands), voix comprise.",
    "audit (id) : le directeur de création juge les mots de la vidéo (quatre groupes notés de 0 à 10, avant et après correction) et propose une version corrigée ; apply: true l'enregistre (un rendu existant redevient brouillon), sinon rien n'est changé.",
    "shots : lance les clips MiniMax des scènes qui décrivent un plan (champ shot) et n'ont pas de clip, ou des scènes sceneIndexes ; 3 au plus par appel. Dans edit, sceneFields peut changer shot (anglais) ou clip (n° d'un clip prêt, voir get › available ; null = fond de la marque).",
    `edit : remplace le titre, le format, la musique (music : calme, dynamique, inspirant ou none ; libre de droits, composée par l'application), le concept (concept : {treatment, tone} ; tone ${TONE_KEYS.map((t) => `${t} (${TONES[t]})`).join(", ")} ; le ton règle le rythme, les transitions et la musique par défaut), la voix (noVoice: true = sans voix off), les sous-titres (subtitles) ou toutes les scènes (scenes, 3 à ${MAX_SCENES}, la dernière de type cta, 1 à 10 s chacune, ${MAX_TOTAL_SECONDS} s en tout) ; ou change une scène (sceneIndex + sceneFields). Dans une vidéo dessinée par Claude (toutes les nouvelles), chaque plan est de type free avec full: true ({text, keyword, beat {see (ce que le dessin montre, élément par élément)}, audio {line (la phrase de la voix sur ce plan), silence}, transition, seconds}), le dernier de type cta ({text, button, url}) ; un plan de l'ancien modèle y est refusé. Un plan dont les mots changent est redessiné avant le rendu. Les vidéos faites avant avec les anciens types de scène gardent les leurs : seuls leurs champs, visibles avec get, se corrigent. Un rendu existant redevient brouillon.`,
    "restyle : même texte, nouveau style (nouvelle graine) ; un rendu existant redevient brouillon. versions (id, count 1 à 3, 2 par défaut) : crée des copies avec les mêmes textes et des styles nettement différents (autre fond, autre entrée), en brouillon sur le même post.",
    "render : fabrique le MP4 sans personne (navigateur sans écran, 2 à 5 minutes) ; suivre avec get. get / list (postId ou blogPostId facultatif) : scénario, statut (draft, rendering, ready, failed), lien de l'éditeur et du MP4 (session admin).",
    "voice (id) : lit la voix off plan par plan (MiniMax lit la phrase de voix de chaque plan, chaque plan prend la durée de sa phrase, la musique baisse sous la voix) ; à faire avant render, ou relancer render ensuite. La voix off est aussi lue automatiquement quand les textes changent (edit) et avant chaque rendu, sauf si le scénario porte noVoice: true. create accepte aussi voice: true (voix off avant le rendu).",
    "Le rendu produit aussi le carrousel (PDF, une page par scène) pour LinkedIn. Les images fixes d'une scène se font depuis l'éditeur de l'admin (il faut un navigateur pour les dessiner). Rien n'est publié ici : pour publier la vidéo ou le carrousel avec son post, schedule_post (animationId, carousel) ou produce_and_schedule.",
    "Production pour une autre marque (EBOS, contrats canoniques production-mission.v1 et brand-kit.v1) : permission « production pour une autre marque » accordée par Ben nécessaire (jamais pour une application « Agrégats seulement »). mission : la mission (mission), la charte de la marque telle que publiée (brand_kit, son empreinte sha256 canonique doit être celle de la mission) et, facultatif, le profil motion (motion_profile : couleurs produit, mascotte, scènes produit, sols ; adaptation de ce moteur, hors contrat). Avant tout appel payant, l'application vérifie le catalogue EBOS (marque, fournisseur formations/animations), la version et l'empreinte de la charte, les faits (produit propriétaire de la marque, pas datés après la mission) et les fichiers de la charte (https public) ; sinon rien n'est produit. Le même mission_id n'est produit qu'une fois (même contenu : la mission telle qu'elle est ; autre contenu : refusé). La vidéo est écrite avec la charte et les seuls faits de la marque (aucun autre chiffre à l'écran, ni plans MiniMax ni voix off) ; rien n'est rendu à la réception. mission_render (missionId) : sans accept_cost, le coût du rendu (en partie inconnu, jamais présenté comme nul) sans rien lancer ; avec accept_cost: true, lance le rendu une fois. Une fois rendue, la vidéo attend la validation de Ben (Demandes, « Livraison d'une vidéo à une autre marque ») ; elle n'est jamais programmée ni publiée sur les canaux de CISSP Bootcamp. mission_get (missionId) : la mission canonique à jour (status, asset_ref opaque, cost) et le suivi. missions (brand facultatif) : les dernières missions. Une vidéo de mission ne passe ni par render, shots, voice, versions ni restyle ; edit et audit restent possibles tant qu'elle est en production (l'audit suit la charte et les seuls faits de la marque).",
    "spg_declare (id) : une vidéo prête faite pour une autre marque (ExamBoot, CTF Factory) est remise à la passerelle de publication d'EBOS (SPG), par sa référence et son empreinte, pour que le produit de cette marque la publie avec l'autorisation de la direction ; prépare une demande que Ben valide, rien n'est publié d'ici. Une vidéo de CISSP Bootcamp ou du Bâtisseur IA se publie par la validation de sa publication : la SPG la prend sur les réseaux qu'elle sert pour la marque.",
    "render_job (id) : quand l'application ne peut pas lancer le rendu elle-même (GitHub refuse son jeton), le même travail pour un agent qui a accès au dépôt benyG/cisspbootcamp : le workflow render-animation.yml et ses entrées (animation_id, render_url : la page signée de cette seule vidéo, valable 45 minutes ; ne la recopiez nulle part ailleurs). L'agent lance ce workflow (workflow_dispatch, ref main) ; le MP4 est déposé par la page elle-même. Une vidéo de mission passe par mission_render.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["create", "edit", "render", "get", "list", "shots", "restyle", "versions", "voice", "treatments", "stage", "audit", "image", "images", "request", "research", "code", "mission", "mission_render", "mission_get", "missions", "spg_declare", "render_job"]),
    request: z.string().trim().max(1200).optional().describe("request : la phrase libre (le sujet de la vidéo)"),
    link: z.string().trim().max(500).optional().describe("request : une page https d'où partir (article d'actualité, billet d'une autre marque…)"),
    topicId: z.number().int().positive().optional().describe("request : un sujet de la banque (outil topics) : son titre et son angle deviennent la demande"),
    seconds: z.number().int().min(15).max(40).optional().describe("request : durée visée en secondes (30 par défaut)"),
    orientation: z.enum(["none", "light", "strong"]).optional().describe("request : orientation produit (none : sans parler du produit ; light : une phrase-pont ; strong : le produit porte la démonstration)"),
    notes: z.array(z.object({ kind: z.enum(["fact", "date", "figure", "quote"]), text: z.string().trim().min(8).max(400), url: z.string().trim().max(500), title: z.string().trim().max(200).default("") })).max(40).optional().describe("research : les notes corrigées, chacune avec son adresse https"),
    rewrite: z.boolean().optional().describe("research : réécrire le scénario à partir des notes"),
    imageSource: z.enum(["free", "minimax"]).optional().describe("image : free = banque libre (Openverse, Wikimedia Commons ; gratuit, licence commerciale, crédit gardé), minimax = générée selon la charte (facturée)"),
    imageText: z.string().trim().max(600).optional().describe("image : la recherche (banque libre) ou la description en anglais (MiniMax)"),
    move: z.enum(CAMERA_MOVES).optional().describe("image : le mouvement de caméra (push, pull, pan_left, pan_right, rise)"),
    cast: z.boolean().optional().describe("image : c'est le personnage ou le lieu de la vidéo, première image de ses plans filmés"),
    veil: z.literal("light").optional().describe("image : l'image porte le plan, voile de la marque allégé"),
    mission: z.record(z.string(), z.unknown()).optional().describe("mission : la mission production-mission.v1"),
    brand_kit: z.record(z.string(), z.unknown()).optional().describe("mission : la charte brand-kit.v1 de la marque visée, telle que publiée ; facultative quand la version que nomme la mission (brand_kit_sha256) est enregistrée (outil brands)"),
    motion_profile: z.record(z.string(), z.unknown()).optional().describe("mission : profil motion facultatif de la marque (hors contrat EBOS)"),
    accept_cost: z.boolean().optional().describe("mission_render : true pour lancer le rendu après avoir lu son coût"),
    missionId: z.string().trim().min(3).max(80).optional().describe("mission_render, mission_get : mission_id"),
    brand: z.string().trim().max(40).optional().describe("missions : filtrer par marque ; create : une autre marque dont la charte est enregistrée (outil brands), avec brief, sans cohorte"),
    count: z.number().int().min(1).max(3).optional().describe("versions : nombre de copies (2 par défaut) ; treatments : nombre de mises en scène (3 par défaut)"),
    index: z.number().int().min(0).max(2).optional().describe("stage : la mise en scène à monter, à partir de 0 (voir treatments)"),
    apply: z.boolean().optional().describe("audit : enregistrer la version corrigée"),
    noVoice: z.boolean().optional().describe("edit : true = sans voix off (la vidéo garde sa musique) ; false = voix lue de nouveau"),
    subtitles: z.boolean().optional().describe("edit : sous-titres incrustés, calés sur la voix"),
    concept: z.object({ treatment: z.string().trim().min(1).max(200), tone: z.enum(TONE_KEYS) }).optional().describe("edit : l'idée de mise en scène en une phrase et son ton"),
    id: z.number().int().positive().optional().describe("Animation (edit, restyle, render, get)"),
    postId: z.number().int().positive().optional(),
    blogPostId: z.number().int().positive().optional().describe("create / list : un article de blog publié ou programmé que le short raconte (son adresse est dans l'appel à l'action)"),
    cohortId: z.number().int().positive().optional(),
    brief: z.string().trim().max(1200).optional(),
    destination: z.enum(keys(ALL_DESTINATIONS)).optional(),
    format: z.enum(MOTION_FORMAT_KEYS).optional(),
    render: z.boolean().optional().describe("create : lancer aussi le rendu MP4"),
    footage: z.boolean().optional().describe("create : « Les deux », clips MiniMax en fond"),
    voice: z.boolean().optional().describe("create : ajouter la voix off avant le rendu"),
    sceneIndexes: z.array(z.number().int().min(0).max(9)).max(3).optional().describe("shots : scènes dont lancer le clip, à partir de 0"),
    title: z.string().trim().min(1).max(120).optional(),
    scenes: z.array(z.record(z.string(), z.unknown())).max(CHAPTER_MAX_SCENES).optional().describe("edit : toutes les scènes, dans l'ordre"),
    sceneIndex: z.number().int().min(0).max(9).optional().describe("edit : numéro de la scène à changer, à partir de 0"),
    sceneFields: z.record(z.string(), z.unknown()).optional().describe("edit : champs de la scène sceneIndex à remplacer"),
    music: z.enum(MUSIC_KEYS).optional().describe("edit : musique libre de droits composée par l'application (calme, dynamique, inspirant) ou none"),
    sfx: z.boolean().optional().describe("edit : bruitages calés sur l'animation (souffle aux transitions, clic à l'arrivée d'un point, carillon à la révélation), sous la musique ; activés par défaut à la création"),
  }),
  run: async ({ action, id, postId, blogPostId, cohortId, brief, destination, format, render, footage, voice, sceneIndexes, title, scenes, sceneIndex, sceneFields, music, count, sfx, mission, brand_kit, motion_profile, accept_cost, missionId, brand, index, apply, noVoice, subtitles, concept, imageSource, imageText, move, cast, veil, request, link, topicId, seconds, orientation, notes, rewrite }, { clientId, clientName, now }) => {
    if (action === "mission" || action === "mission_render" || (action === "create" && brand && !isBuiltinBrand(brand))) {
      // A write for another brand: Ben's grant, checked at every call, never an aggregates client.
      const refusal = await producerRefusal(clientId);
      if (refusal) throw new ToolError(refusal);
    }
    if (action === "mission") {
      if (!mission) throw new ToolError("mission requise (brand_kit facultatif quand la charte de la marque est enregistrée).");
      if (render) throw new ToolError("Rien n'est rendu à la réception : mission_render donne le coût, puis lance le rendu avec accept_cost: true.");
      const r = await receiveMission({ mission, brandKit: brand_kit, motionProfile: motion_profile, client: { clientId, clientName } }, now);
      if (!r.ok) throw new ToolError(`${r.error}${r.problems?.length ? ` ${r.problems.join(" ")}` : ""}`);
      return { ...r.mission, production: r.message, ...(r.duplicate ? { doublon: true } : {}) };
    }
    if (action === "mission_render") {
      if (!missionId) throw new ToolError("missionId requis.");
      await expireStaleRenders(now);
      const r = await renderMission({ missionId, acceptCost: accept_cost === true, client: { clientId, clientName } }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { ...r.mission, rendu: r.rendered ? "lancé" : "non lancé", coutRendu: r.estimate, production: r.message };
    }
    if (action === "mission_get") {
      if (!missionId) throw new ToolError("missionId requis.");
      await expireStaleRenders(now);
      const m = await getMission(missionId, now);
      if (!m) throw new ToolError(`Aucune mission ${missionId}.`);
      return m;
    }
    if (action === "missions") return { missions: await listMissions({ brand }, now) };
    if (action === "list") {
      await expireStaleRenders(now);
      return { animations: (await listAnimations({ postId, blogPostId })).map((a) => ({ id: a.id, postId: a.postId, blogPostId: a.blogPostId, titre: a.title, format: a.format, statut: a.status, scenes: a.storyboard.scenes.length })), renduAutomatique: headlessRenderEnabled() };
    }
    if (action === "treatments") {
      if (!postId) throw new ToolError("postId requis.");
      const r = await proposeTreatments({ postId, count: count ?? 3, brief });
      if (!r.ok) throw new ToolError(r.error);
      return { miseEnScene: r.treatments.map((t, i) => ({ index: i, titre: t.title, idee: t.storyboard.concept?.treatment ?? "", ton: t.storyboard.concept?.tone ?? null, plans: treatmentPlans(t.storyboard) })), suite: "stage (postId, index) monte celle qui convient en brouillon." };
    }
    if (action === "stage") {
      if (!postId || index === undefined) throw new ToolError("postId et index requis.");
      const r = await stageTreatment({ postId, index, format, createdBy: `mcp:${clientName}` });
      if (!r.ok) throw new ToolError(r.error);
      return { animation: animationLinks(r.animation) };
    }
    if (action === "request") {
      const refusal = await otherBrandRefusal(clientId, brand, topicId);
      if (refusal) throw new ToolError(refusal);
      const r = await createFromRequest({ request, link, topicId, brand, cohortId, format, seconds, orientation, footage, createdBy: `mcp:${clientName}` }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { animation: animationLinks(r.animation), notes: r.research.notes, orientation: r.research.orientation, ...(r.warning ? { plans: r.warning } : {}), suite: "Relisez les notes (research), puis voice et render ; rien n'est publié." };
    }
    if (action === "create" && render && (postId || blogPostId)) {
      // One call, the finished MP4 (11/12): shots, voice-over and render chained by the app, as « Produire la vidéo finale ».
      const r = await produceFinalVideo({ postId, blogPostId, cohortId, format, brief, footage: footage ?? minimaxEnabled(), voice: voice ?? true, createdBy: `mcp:${clientName}` }, now);
      if (!r.ok) throw new ToolError(r.error);
      const article = blogPostId ? await loadVideoArticle(blogPostId) : null;
      return { animation: animationLinks(r.animation), ...(article && !("error" in article) ? { lienSuivi: article.link } : {}), production: r.message, suite: "Suivre avec get (statut ready = MP4 prêt), puis schedule_post (animationId) ou produce_and_schedule pour le publier." };
    }
    if (action === "create") {
      const r = await createAnimation({ postId, blogPostId, cohortId, brief, destination, format, footage, brand, createdBy: `mcp:${clientName}` });
      if (!r.ok) throw new ToolError(r.error);
      // The voice-over goes in before the render, which mixes it (lot 6).
      const spoken = voice ? await addVoiceover(r.animation.id) : null;
      const rendered = render ? await launchRender(r.animation.id, now, `mcp:${clientName}`) : null;
      const article = blogPostId ? await loadVideoArticle(blogPostId) : null;
      return { animation: animationLinks(r.animation), ...(article && !("error" in article) ? { lienSuivi: article.link } : {}), ...(r.warning ? { clips: r.warning } : {}), ...(spoken ? { voixOff: spoken.ok ? `${spoken.seconds} s` : spoken.error } : {}), rendu: rendered ? (rendered.ok ? rendered.message : rendered.error) : "Pas encore rendue : action render quand le scénario convient." };
    }
    if (action === "spg_declare") {
      if (!id) throw new ToolError("id requis.");
      const anim = await getAnimation(id);
      if (!anim) throw new ToolError(`Aucune animation n°${id}.`);
      if (!anim.external) throw new ToolError("Vidéo d'une marque de Formations : elle se publie par la validation de sa publication, pas par une déclaration à la SPG.");
      if (anim.status !== "ready") throw new ToolError("La vidéo n'est pas encore rendue : render d'abord (statut ready).");
      const r = await createRequest("content_spg_declare", { animationId: id }, `Remettre la vidéo n°${id} « ${anim.title} » à la SPG pour l'autre marque (référence et empreinte ; rien n'est publié d'ici).`, { clientId, clientName }, now, "animations");
      return { demande: r.id, suite: "Ben valide la demande (Admin › Prise MCP › Demandes) : la vidéo est déclarée à la SPG ; le produit de la marque la cite dans sa mission de publication." };
    }
    if (!id) throw new ToolError("id requis.");
    if (["shots", "voice", "versions", "restyle", "render", "render_job"].includes(action)) {
      // A video for another brand renders only through its mission (cost said and accepted first), without MiniMax.
      const target = await getAnimation(id);
      if (target?.external && target.brandVersionId === null) throw new ToolError(action === "render" ? "Vidéo d'une mission : mission_render (missionId) donne le coût puis lance le rendu." : "Vidéo d'une mission : ni plans MiniMax, ni voix off, ni copies, ni nouveau style hors de sa mission.");
    }
    if (action === "shots") {
      const r = await generateShots(id, sceneIndexes, `mcp:${clientName}`);
      if (!r.ok) throw new ToolError(r.error);
      return r;
    }
    if (action === "get") {
      await expireStaleRenders(now);
      const a = await getAnimation(id, { sync: true });
      if (!a) throw new ToolError(`Aucune animation n°${id}.`);
      return { ...animationLinks(a), publication: publicationView(await publicationOf({ animationId: id })) };
    }
    if (action === "versions") {
      const r = await animationVersions(id, count ?? 2);
      if (!r.ok) throw new ToolError(r.error);
      return { ok: true, versions: r.animations.map(animationLinks) };
    }
    if (action === "restyle") {
      const r = await restyleAnimation(id);
      if (!r.ok) throw new ToolError(r.error);
      return { ok: true, animation: animationLinks(r.animation) };
    }
    if (action === "voice") {
      const before = await getAnimation(id);
      if (!before) throw new ToolError(`Aucune animation n°${id}.`);
      const r = await addVoiceover(id, `mcp:${clientName}`);
      if (!r.ok) throw new ToolError(r.error);
      return { ok: true, voixOff: `${r.seconds} s`, suite: before.status === "ready" ? "La vidéo était déjà rendue : relancez render pour l'entendre." : "Elle sera mixée au rendu (action render)." };
    }
    if (action === "render") {
      const r = await launchRender(id, now, `mcp:${clientName}`);
      if (!r.ok) throw new ToolError(r.error);
      return r;
    }
    if (action === "render_job") {
      const r = await renderJob(id, now);
      if (!r.ok) throw new ToolError(r.error);
      return { workflow: r.workflow, depot: "benyG/cisspbootcamp", ref: "main", inputs: r.inputs, valableJusqua: r.expiresAt, suite: "Lancez ce workflow (workflow_dispatch) avec ces entrées, puis suivez avec get jusqu'au statut ready. La page signée ne sert qu'à cette vidéo : ne la recopiez nulle part." };
    }
    if (action === "images") return { images: await animationImages(id) };
    if (action === "code") {
      const r = await ensureFreeCode(id, now);
      return { scenesCodees: r.coded, nonDessines: r.failed, suite: "Un plan sans dessin est redemandé avant le rendu ; s'il manque encore, la vidéo s'arrête et le dit." };
    }
    if (action === "research") {
      if (!notes) {
        const r = await animationResearch(id);
        if (!r) throw new ToolError("Cette vidéo n'a pas été faite à partir d'une recherche.");
        return { recherche: r };
      }
      const r = await updateResearch(id, notes.map((n) => ({ kind: n.kind, text: n.text, source: { url: n.url, title: n.title || n.url } })).filter((n) => /^https:\/\//.test(n.source.url)), { rewrite });
      if (!r.ok) throw new ToolError(r.error);
      return { recherche: r.research, ...(r.animation ? { animation: animationLinks(r.animation) } : {}) };
    }
    if (action === "image") {
      if (sceneIndex === undefined || !imageText) throw new ToolError("sceneIndex et imageText requis.");
      const source = imageSource ?? "free";
      const r = await addSceneImage(id, sceneIndex, source === "minimax" ? { source, prompt: imageText } : { source, query: imageText }, { move, cast, veil, by: `mcp:${clientName}` });
      if (!r.ok) throw new ToolError(r.error);
      return { image: r.image, animation: animationLinks(r.animation) };
    }
    if (action === "audit") {
      const before = await getAnimation(id);
      if (!before) throw new ToolError(`Aucune animation n°${id}.`);
      const r = await auditAnimation(id, before.storyboard);
      if (!r.ok) throw new ToolError(r.error);
      const { storyboard, ...audit } = r.audit;
      if (!apply || !audit.changed) return { audit, enregistre: false, ...(audit.changed ? { suite: "apply: true pour enregistrer la version corrigée." } : {}) };
      const saved = await updateAnimation(id, { storyboard }, `mcp:${clientName}`);
      if (!saved.ok) throw new ToolError(saved.error);
      return { audit, enregistre: true, animation: animationLinks(saved.animation) };
    }
    const current = await getAnimation(id);
    if (!current) throw new ToolError(`Aucune animation n°${id}.`);
    let nextScenes: unknown[] | undefined = undefined;
    if (scenes) nextScenes = scenes;
    else if (sceneIndex !== undefined && sceneFields) {
      const all: Array<Record<string, unknown>> = current.storyboard.scenes.map((x) => ({ ...x }));
      if (!all[sceneIndex]) throw new ToolError(`Pas de scène ${sceneIndex} (0 à ${all.length - 1}).`);
      all[sceneIndex] = { ...all[sceneIndex], ...sceneFields };
      nextScenes = all;
    }
    const nextMusic = music ?? current.storyboard.music ?? "none";
    const nextSfx = sfx ?? Boolean(current.storyboard.sfx);
    // The rest of the storyboard (concept, voice, noVoice, seed) is kept: an edit changes only what it names.
    const kept = { ...current.storyboard, music: undefined, sfx: undefined };
    // A video for another brand stays without voice (#193), whatever the edit asks, unless Ben opened it for the brand (Admin › Marques) and no mission holds the video.
    const silent = current.external && !(current.brandVersionId !== null && (await brandMediaOpen(await brandOfAnimation({ id, kind: "ext", brandVersionId: current.brandVersionId }))));
    const flags = { ...(concept ? { concept } : {}), ...(noVoice !== undefined ? { noVoice: noVoice || undefined } : {}), ...(subtitles !== undefined ? { subtitles: subtitles || undefined } : {}), ...(silent ? { noVoice: true } : {}) };
    const changes = nextScenes || music || sfx !== undefined || concept || noVoice !== undefined || subtitles !== undefined;
    const next = changes ? { ...kept, ...flags, scenes: nextScenes ?? current.storyboard.scenes, ...(nextMusic !== "none" ? { music: nextMusic } : {}), ...(nextSfx ? { sfx: true } : {}) } : undefined;
    if (next === undefined && !title && !format) throw new ToolError("Rien à changer : scenes, sceneIndex + sceneFields, music, sfx, concept, noVoice, subtitles, title ou format.");
    const r = await updateAnimation(id, { storyboard: next, title, format }, `mcp:${clientName}`);
    if (!r.ok) throw new ToolError(r.error);
    return { ok: true, animation: animationLinks(r.animation) };
  },
});

export const writerSettings = defineTool({
  name: "writer_settings",
  title: "Rédaction des communications : modèle ChatGPT",
  description: "Les communications (posts, idées de sujets, relances, brouillons automatiques) s'écrivent toujours avec ChatGPT (Ben, 08/12) ; les vidéos, elles, sont écrites et dessinées par Claude (Ben, 26/12) ; l'analyse stratégique reste sur Claude. Lit, ou change, le modèle OpenAI utilisé. Sans argument : l'état actuel, et si la clé ChatGPT est ajoutée sur Vercel. Réversible ; la clé OPENAI_API_KEY ne s'ajoute que sur Vercel, jamais ici.",
  level: "write",
  input: z.object({
    openaiModel: z.string().trim().max(64).regex(OPENAI_MODEL_PATTERN).or(z.literal("")).optional().describe("Nom exact du modèle OpenAI ; vide = la variable OPENAI_MODEL"),
  }),
  run: async (args) => {
    const before = await loadWriterSettings();
    const changed = args.openaiModel !== undefined;
    const next = changed ? await saveWriterSettings({ ...before, provider: "openai", openaiModel: args.openaiModel }) : before;
    const choice = chooseWriter(next, process.env);
    return {
      ok: true,
      message: changed ? "Réglage enregistré." : "Réglage actuel.",
      reglage: next,
      cleChatGptAjoutee: Boolean(process.env.OPENAI_API_KEY),
      pret: choice.ok,
      probleme: choice.ok ? null : choice.error,
    };
  },
});

export const cyclePlan = defineTool({
  name: "cycle_plan",
  title: "Plan de la semaine : exécution",
  description: [
    "Tenir le plan du cycle de la semaine (voir weekly_cycle) pendant qu'on l'exécute.",
    "update (itemId, status, note, postIds) : rend compte d'une action du système : done (faite), requested (demande request_* préparée, en validation), waiting_ben (il faut Ben, dire pourquoi dans note), skipped (plus utile, dire pourquoi), failed (échec, dire pourquoi), drafted (contenu écrit, avec postIds). Les actions « ben » ne se ferment pas ici : on peut seulement y ajouter une note.",
    "Une action « t12 » est la partie n°12 d'une mission : son état suit celui de la partie (équipe), note seulement ce qui aide Ben.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["update"]),
    itemId: z.string().trim().max(8),
    status: z.enum(["drafted", "requested", "done", "waiting_ben", "skipped", "failed"]).optional(),
    note: z.string().trim().max(300).optional().describe("Une phrase pour Ben : ce qui a été fait, ou pourquoi pas"),
    postIds: z.array(z.number().int().positive()).max(6).optional(),
  }),
  run: async ({ itemId, status, note, postIds }, { now }) => {
    if (!status && note === undefined && !postIds?.length) throw new ToolError("Donnez status, note ou postIds.");
    const r = await updatePlanItem(itemId, { status, note, postIds }, "agent", now);
    if (!r.ok) throw new ToolError(r.error);
    return { ok: true, action: { id: r.item.id, titre: r.item.title, etat: r.item.status, note: r.item.note ?? null, posts: r.item.postIds ?? [] } };
  },
});

export const brands = defineTool({
  name: "brands",
  title: "Marques et chartes du studio",
  description: [
    "Les marques pour lesquelles le studio produit (Admin › Marques) : CISSP Bootcamp et Bâtisseur IA, et toute autre marque dont la charte est enregistrée. Une charte = la charte canonique brand-kit.v1 de la marque, telle quelle (son empreinte sha256 est celle de la marque), et à côté le profil studio (couleurs produit, mascotte, scènes produit, sols ; consignes d'image en anglais : people, look, avoid ; voix MiniMax : voice_id, speed ; budget : short_usd, long_usd, month_usd ; networks : youtube, tiktok, instagram).",
    "list : les marques, la version en service et les versions en attente. get (brand) : le fichier de la charte en service (studio-charter.v1 : brand_kit et studio_profile), ses versions et ses faits publiables. import (charter : le fichier studio-charter.v1 ou une charte brand-kit.v1 seule) : enregistre une nouvelle version, qui attend toujours la validation de Ben (Admin › Marques), même la première d'une marque ; la même charte importée deux fois reste une seule version. facts (brand, facts : [{label, value, unit, as_of}], 40 au plus) : les seuls chiffres qu'une vidéo de la marque hors mission peut afficher.",
    "Une mission (animations mission) peut ne plus joindre brand_kit : la version enregistrée dont l'empreinte est celle de la mission est utilisée. animations create (brand, brief) produit une vidéo pour la marque hors mission, avec sa charte en service et ses faits.",
    "accounts : le registre des comptes de publication (lecture seule) : chaque compte connecté à ce site (réseau, nom, marque propriétaire ou plateforme, ouvert ou coupé), les partages entre marques (proposé, autorisé ou refusé par Ben), qui ne servent que si ce site publie en secours ; et qui_publie : qui publie pour tout le site (EBOS, ou ce site en secours) et, pour chaque réseau, les comptes qu'EBOS tient pour chaque marque (il publie sur tous). Jamais de jeton. Seul Ben autorise ou refuse un partage (Admin › Marques) ; changer qui publie : request_publishing_mode.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["list", "get", "import", "facts", "accounts"]),
    brand: z.string().trim().max(40).optional().describe("get, facts : l'identifiant de la marque (brand_id)"),
    charter: z.record(z.string(), z.unknown()).optional().describe("import : le fichier de la charte"),
    facts: z.array(z.record(z.string(), z.unknown())).max(40).optional().describe("facts : les faits publiables de la marque"),
  }),
  run: async ({ action, brand, charter, facts }, { clientId, clientName, now }) => {
    if (action === "list") return { marques: await listBrands() };
    if (action === "accounts") {
      const { registry, publicationAccounts } = await import("@/lib/publishing/server");
      const routes = await publicationAccounts();
      return {
        comptes: (await registry(false)).map((a) => ({ ref: a.ref, reseau: a.network, fournisseur: a.provider, proprietaire: a.owner, nom: a.displayName, mode: a.mode, connecte: a.present, partages: a.grants, marques: a.brands })),
        qui_publie: { qui: routes.settings.publisher, heure_montreal: routes.settings.hour, ebos: routes.spg, erreur_ebos: routes.spgError, comptes: routes.accounts.map((a) => ({ ref: a.ref, reseau: a.network, proprietaire: a.owner, mode: a.mode, connecte_ici: a.local, comptes_ebos: a.spg, marques_sans_compte_ebos: a.uncovered })) },
        etape: "Un seul réglage pour tout le site : qui = ebos (EBOS publie sur tous ses comptes de la marque ; s'il ne répond pas, la publication attend) ou site (ce site, en secours, selon les partages ci-dessus). Un compte coupé n'envoie rien dans les deux cas. Changer : Admin › Marques › Qui publie, ou request_publishing_mode (Ben valide).",
      };
    }
    if (action === "import" || action === "facts") {
      // Another brand's charter or facts: Ben's production grant, as for a mission.
      const target = action === "import" ? String((charter as { brand_kit?: { brand_id?: unknown }; brand_id?: unknown } | undefined)?.brand_kit?.brand_id ?? (charter as { brand_id?: unknown } | undefined)?.brand_id ?? "") : (brand ?? "");
      if (!isBuiltinBrand(target)) {
        const refusal = await producerRefusal(clientId);
        if (refusal) throw new ToolError(refusal);
      } else {
        throw new ToolError("La charte et les faits de CISSP Bootcamp et du Bâtisseur IA se changent dans Admin › Marques, par Ben.");
      }
    }
    if (action === "import") {
      if (!charter) throw new ToolError("charter requis.");
      const r = await importCharter({ raw: charter, by: `mcp:${clientName}`, approve: false }, now);
      if (!r.ok) throw new ToolError(`${r.error}${r.problems?.length ? ` ${r.problems.join(" ; ")}` : ""}`);
      return { ...r, suite: r.active ? "Charte en service." : "Version en attente : Ben la valide dans Admin › Marques." };
    }
    if (!brand) throw new ToolError("brand requis.");
    if (action === "facts") {
      const parsed = brandFactsSchema.safeParse(facts ?? []);
      if (!parsed.success) throw new ToolError(`Faits refusés : ${parsed.error.issues[0]?.message ?? "format {label, value, unit, as_of} attendu"}.`);
      const r = await saveBrandFacts(brand, parsed.data);
      if (!r.ok) throw new ToolError(r.error);
      return { ok: true, faits: parsed.data.length };
    }
    const c = await activeCharter(brand);
    if (!c) throw new ToolError(`Aucune charte pour « ${brand} ».`);
    return { charte: charterFile(c.rawKit, c.profile), source: c.source === "code" ? "dépôt (aucune charte enregistrée)" : "enregistrée", version: c.version, sha256: c.sha256, versions: await brandVersions(brand), faits: await brandFacts(brand) };
  },
});

export const topics = defineTool({
  name: "topics",
  title: "Banque de sujets des marques",
  description: [
    "La banque de sujets de chaque marque (Admin › Sujets) : chaque idée collectée est gardée, avec ses sources, sa note (0 à 100 : pertinence, demande, fraîcheur), son orientation produit (none : sans parler du produit ; light : le sujet d'abord, une phrase-pont à la fin ; strong : le produit porte la démonstration) et son statut (new, kept, used, dropped, archived). La collecte tourne le lundi pour chaque marque qui a une charte : recherches Google (Search Console, CISSP et IA), tendances Google du pays, flux RSS de la marque, actualité Google News sur ses thèmes, veille du marché ; Claude en tire au plus 12 sujets, chacun fondé sur des adresses réellement lues.",
    "list (brand facultatif, status facultatif) : les meilleurs d'abord, épinglés en tête. get (id). add (brand, title, angle, orientation facultative) : un sujet à garder. update (id, status, pinned, orientation). used (id, kind : post, video ou article, refId) : ce qui en a été fait. collect (brand) : lance la collecte de la marque maintenant (un appel au modèle, quelques centimes). feeds (brand facultatif) : les flux RSS lus ; feed_add (brand, url, label) : ajoute un flux https public après l'avoir lu ; feed_remove (feedId).",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["list", "get", "add", "update", "used", "collect", "feeds", "feed_add", "feed_remove"]),
    brand: z.string().trim().max(40).optional(),
    status: z.enum(TOPIC_STATUSES).optional(),
    id: z.number().int().positive().optional(),
    title: z.string().trim().max(200).optional(),
    angle: z.string().trim().max(1200).optional(),
    orientation: z.enum(ORIENTATIONS).optional(),
    pinned: z.boolean().optional(),
    kind: z.enum(["post", "video", "article"]).optional(),
    refId: z.number().int().positive().optional(),
    url: z.string().trim().max(500).optional(),
    label: z.string().trim().max(120).optional(),
    feedId: z.number().int().positive().optional(),
  }),
  run: async ({ action, brand, status, id, title, angle, orientation, pinned, kind, refId, url, label, feedId }, { clientId, clientName, now }) => {
    if (action === "list") return { sujets: await listTopics({ brandId: brand, status, take: 50 }) };
    if (action === "feeds") return { flux: await listFeeds(brand) };
    if (action === "add" || action === "collect" || action === "feed_add") {
      if (!brand) throw new ToolError("brand requis.");
      const refusal = await otherBrandRefusal(clientId, brand, undefined);
      if (refusal) throw new ToolError(refusal);
      if (!(await activeCharter(brand))) throw new ToolError(`Aucune charte pour « ${brand} » (outil brands).`);
    }
    if (action === "add") {
      const r = await addTopic({ brandId: brand!, title: title ?? "", angle: angle ?? "", source: "manual", orientation, by: `mcp:${clientName}` });
      if (!r.ok) throw new ToolError(r.error);
      return { sujet: r.topic, doublon: r.duplicate };
    }
    if (action === "collect") {
      const r = await collectTopics(brand!, `mcp:${clientName}`, now);
      if (!r.ok) throw new ToolError(r.error);
      return { ajoutes: r.added, lus: r.read, sourcesIgnorees: r.skipped };
    }
    if (action === "feed_add") {
      const r = await addFeed({ brandId: brand!, url: url ?? "", label: label ?? "" });
      if (!r.ok) throw new ToolError(r.error);
      return { flux: r.feed };
    }
    if (action === "feed_remove") {
      if (!feedId) throw new ToolError("feedId requis.");
      await removeFeed(feedId);
      return { ok: true };
    }
    if (!id) throw new ToolError("id requis.");
    if (action === "get") {
      const t = await getTopic(id);
      if (!t) throw new ToolError(`Aucun sujet n°${id}.`);
      return { sujet: t };
    }
    if (action === "used") {
      if (!kind || !refId) throw new ToolError("kind et refId requis.");
      const r = await markTopicUsed(id, { kind, id: refId }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { sujet: r.topic };
    }
    const r = await updateTopic(id, { status, pinned, orientation });
    if (!r.ok) throw new ToolError(r.error);
    return { sujet: r.topic };
  },
});

export const longVideos = defineTool({
  name: "long_videos",
  title: "Vidéos longues (5 à 15 min, YouTube)",
  description: [
    "Vidéos longues en 16:9 pour YouTube, de 5 à 15 minutes (Admin › Studio vidéo). plan (request : une phrase, ou link : une page https, ou topicId : un sujet de la banque ; brand, cohortId, minutes 5 à 15, orientation none, light ou strong, clips : nombre de plans filmés MiniMax pour toute la vidéo, 0 par défaut) : la recherche sourcée puis le plan des chapitres (3 à 12, 45 à 150 s chacun), avec le devis de toute la vidéo ; rien d'autre n'est lancé. plan_edit (id, chapters : [{title, summary, seconds}]) : corrige le plan avant l'écriture.",
    "write (id) : Claude écrit un récit par chapitre, tous à la fois (chacun une animation 16:9 avec son propre style ; seul le premier porte l'accroche et le dernier l'appel à l'action). Un petit écart de longueur ou de durée est gardé tel quel ; seule une phrase au chiffre absent des notes est réécrite. Chaque chapitre écrit est gardé : si l'un manque, relancez write, lui seul est écrit. Le devis est alors recalculé sur les plans réels. render (id) : sans accept_cost, le coût estimé, rien n'est lancé ; avec accept_cost: true, la production de chaque chapitre (voix, plans filmés, dessins par Claude demandés en différé à moitié prix : une heure le plus souvent, un jour au plus, montage) ; si l'un s'arrête, relancez render, ce qui est fait est gardé ; l'assemblage suit seul, sans réencodage, et la description YouTube reçoit ses chapitres (00:00 Titre). get (id) / list : l'état, le devis, les chapitres, les chapitres YouTube. Rien n'est publié.",
  ].join(" "),
  level: "write",
  input: z.object({
    action: z.enum(["plan", "plan_edit", "write", "render", "get", "list"]),
    id: z.number().int().positive().optional(),
    request: z.string().trim().max(1200).optional(),
    link: z.string().trim().max(500).optional(),
    topicId: z.number().int().positive().optional(),
    brand: z.string().trim().max(40).optional(),
    cohortId: z.number().int().positive().optional(),
    minutes: z.number().min(5).max(15).optional(),
    orientation: z.enum(["none", "light", "strong"]).optional(),
    clips: z.number().int().min(0).max(36).optional(),
    chapters: z.array(z.object({ title: z.string().trim().min(3).max(80), summary: z.string().trim().min(20).max(800), seconds: z.number().int().min(45).max(150) })).min(3).max(12).optional(),
    accept_cost: z.boolean().optional(),
  }),
  run: async ({ action, id, request, link, topicId, brand, cohortId, minutes, orientation, clips, chapters, accept_cost }, { clientId, clientName, now }) => {
    if (action === "list") return { videos: await listLongVideos(20) };
    if (action === "plan") {
      const refusal = await otherBrandRefusal(clientId, brand, topicId);
      if (refusal) throw new ToolError(refusal);
      const r = await planLongVideo({ request, link, topicId, brand, cohortId, minutes: minutes ?? 8, orientation, clips, createdBy: `mcp:${clientName}` }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { video: r.video, ...(r.warning ? { source: r.warning } : {}), suite: "Relisez le plan (plan_edit pour le corriger), puis write, puis render (le coût d'abord)." };
    }
    if (!id) throw new ToolError("id requis.");
    if (action === "get") {
      const v = await getLongVideo(id);
      if (!v) throw new ToolError(`Aucune vidéo longue n°${id}.`);
      return { video: v, publication: publicationView(await publicationOf({ longVideoId: id })) };
    }
    if (action === "plan_edit") {
      if (!chapters) throw new ToolError("chapters requis.");
      const r = await updateLongPlan(id, chapters);
      if (!r.ok) throw new ToolError(r.error);
      return { video: r.video };
    }
    if (action === "write") {
      const r = await writeLongChapters(id);
      if (!r.ok) throw new ToolError(r.error);
      return { video: r.video };
    }
    const r = await renderLongVideo(id, { acceptCost: Boolean(accept_cost), by: `mcp:${clientName}` }, now);
    if (!r.ok) throw new ToolError(r.error);
    return r;
  },
});

export const studioProduce = defineTool({
  name: "studio_produce",
  title: "Studio : une vidéo de bout en bout",
  description: [
    "Une instruction, une vidéo prête à publier (Ben, 16/12) : à partir d'une phrase (request), d'une page (link) ou d'un sujet de la banque (topicId), le studio enchaîne seul la recherche sourcée, le récit écrit par Claude (avec plusieurs ouvertures de techniques différentes, jamais celles des dernières vidéos de la marque ; un regard neuf garde la plus forte), les dessins (Claude), les plans filmés MiniMax si footage (dans le budget), la voix de la marque, les contrôles gratuits (sous-titres, appel à l'action, voix, plans vides), le rendu, puis les textes de publication de chaque réseau (titre et description YouTube, légendes Instagram et TikTok, hashtags, crédits des images) et UNE demande de validation à Ben (Demandes). La validation de Ben publie (rien n'est publié avant).",
    "Budget : un agent dépense sans demander dans le budget de la marque (2 $ par vidéo courte, 5 $ par vidéo longue, 25 $ par mois, sauf réglage de sa charte) ; au-delà, l'étape est refusée et dite. Avec minutes (5 à 15), une vidéo longue 16:9 : le plan maintenant, puis chapitres, rendu, assemblage et validation s'enchaînent seuls (toutes les 15 minutes).",
    "Avec order, pour cissp ou ia : la demande devient une commande au studio (format, titre, objectif, public, brief, et source_text pour tirer la vidéo d'un texte déjà écrit). Elle attend son tour, reste dans les plafonds de la marque (Marques), et la même commande envoyée deux fois n'en fait qu'une.",
  ].join(" "),
  level: "write",
  input: z.object({
    request: z.string().trim().max(1200).optional(),
    link: z.string().trim().max(500).optional(),
    topicId: z.number().int().positive().optional(),
    brand: z.string().trim().max(40).optional(),
    cohortId: z.number().int().positive().optional(),
    format: z.enum(MOTION_FORMAT_KEYS).optional(),
    seconds: z.number().int().min(15).max(40).optional(),
    minutes: z.number().min(5).max(15).optional(),
    orientation: z.enum(["none", "light", "strong"]).optional(),
    footage: z.boolean().optional(),
    clips: z.number().int().min(0).max(36).optional(),
    networks: z.array(z.enum(["youtube", "tiktok", "instagram"])).max(3).optional(),
    order: z.object({ format: z.enum(ORDER_FORMATS), title: z.string().trim().min(1).max(120), objective: z.string().trim().min(1).max(300), audience: z.string().trim().min(1).max(300), brief: z.string().trim().min(1).max(6000), source_text: z.string().trim().max(12_000).optional() }).optional(),
  }),
  run: async ({ order: ordered, ...args }, { clientId, clientName, now }) => {
    const refusal = await otherBrandRefusal(clientId, args.brand, args.topicId);
    if (refusal) throw new ToolError(refusal);
    const by = `mcp:${clientName}`;
    if (ordered) {
      const { source_text, ...order } = ordered;
      const r = await placeOrder({ ...order, brandId: args.brand ?? "cissp", sourceUrl: args.link ?? null, sourceText: source_text ?? null, networks: args.networks, by }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { commande: r.id, dejaCommandee: r.already, suite: r.message };
    }
    if (args.minutes) {
      const r = await produceLongVideo({ ...args, minutes: args.minutes, by }, now);
      if (!r.ok) throw new ToolError(r.error);
      return { videoLongue: r.id, etapes: r.steps };
    }
    const r = await produceVideo({ ...args, by }, now);
    if (!r.ok) throw new ToolError(r.error);
    return { animation: animationLinks(r.animation), etapes: r.steps, suite: "Le rendu se termine seul ; les textes de publication et la demande de validation suivent. Rien n'est publié avant la validation de Ben." };
  },
});

export const WRITE_TOOLS: readonly ToolDef[] = [updateLead, recordCallOutcomeTool, markFollowupDone, seatHold, draftFollowupTool, suggestPostTopics, writerSettings, generatePosts, editPost, schedulePost, produceAndScheduleTool, promoCodes, adCampaigns, cohorts, setPlaybookMode, analystDecision, sendTestEmail, animations, longVideos, studioProduce, brands, topics, cyclePlan];
