import { z } from "zod";

import { prisma } from "@/lib/db";

import { ALL_DESTINATIONS, type MarketingKind, destinationsFor, pillarsFor } from "./plan";

/**
 * The editorial line (Ben, 27/11): what every topic idea and every post is
 * anchored on, per audience — the pillars with their intent, examples, link
 * and share of posts, then the audience, Ben's convictions, the tone, what to
 * avoid and model posts. Ben edits it in Marketing › Ligne éditoriale; it is
 * kept in site_settings and handed to the model before anything else. The
 * pillar slots are fixed in lib/marketing/plan.ts so tracking keeps working;
 * a weight of 0 turns a pillar off.
 */

export type PillarLine = { label: string; intent: string; examples: string[]; destination: string; weight: number };
export type EditorialLine = { pillars: Record<string, PillarLine>; audience: string; convictions: string; tone: string; avoid: string; models: string };

const CERT_INTENTS: Record<string, { intent: string; weight: number }> = {
  decouverte: { intent: "Fondamentaux, culture et notions de cybersécurité, expliqués ou analysés selon le sujet.", weight: 30 },
  carriere: { intent: "Métiers, compétences, évolution et perspectives professionnelles en cybersécurité.", weight: 20 },
  tendances: { intent: "Technologies, nouvelles pratiques, risques et débats ; actualités uniquement avec source.", weight: 15 },
  certification: { intent: "Rôle des certifications CISSP ou CC dans le développement des compétences, selon la cohorte.", weight: 15 },
  bootcamp: { intent: "Progression des connaissances, préparation et apprentissage guidé, avec exemples ou perspectives selon le sujet.", weight: 10 },
  entreprises: { intent: "Gouvernance, culture, responsabilités et compétences en cybersécurité dans les organisations.", weight: 5 },
  offre: { intent: "Présenter l’offre et ses modalités vérifiées, et inviter à rejoindre la cohorte.", weight: 10 },
};

const IA_INTENTS: Record<string, { intent: string; weight: number }> = {
  ia_decouverte: { intent: "Capacités, notions, limites et usages personnels ou professionnels de l’IA, vulgarisés librement.", weight: 25 },
  cas_usage: { intent: "Usages, créativité, organisation, productivité et nouvelles possibilités dans la vie, le travail et les activités.", weight: 20 },
  autonome: { intent: "Agents, systèmes et autonomie sous contrôle, méthodes, possibilités, limites et évaluation.", weight: 10 },
  ia_tendances: { intent: "Évolutions des outils, métiers, compétences et opportunités ; sources pour les actualités.", weight: 15 },
  ia_pourquoi: { intent: "Apprendre à maîtriser, concevoir et adapter des solutions, que l’on soit particulier, salarié ou entrepreneur.", weight: 10 },
  ia_bootcamp: { intent: "Compétences, pratique, perspectives et intérêt de la formation pour différents parcours.", weight: 5 },
  garde_fous: { intent: "Limites, bonnes pratiques, qualité, données et supervision.", weight: 5 },
  ia_entreprises: { intent: "Développement des compétences d’une équipe ou accompagnement d’une transformation, selon l’offre choisie.", weight: 10 },
  offre: { intent: "Présenter le programme et les modalités vérifiés, inviter à l’inscription.", weight: 10 },
};

const CERT_TEXT = {
  "audience": "Professionnels de l’informatique et de la cybersécurité, personnes en reconversion, débutants et décideurs francophones, selon le sujet et la cohorte.",
  "convictions": "La cybersécurité mérite d’être comprise pour elle-même : connaissances, pratiques, métiers, perspectives et progression. La formation est une opportunité crédible de progression.",
  "tone": "Clair, naturel, professionnel. Vulgarisation, analyse, réflexion, récit ou annonce selon le sujet. Liberté d’accroche et de structure. L’intérêt éditorial précède une transition commerciale naturelle.",
  "avoid": "Évite les arguments génériques, le jargon inexpliqué, les structures mécaniques et les faits non vérifiés.",
  "models": ""
};

const IA_TEXT = {
  "audience": "Particuliers, salariés, professionnels, indépendants, consultants, entrepreneurs, porteurs de projet, dirigeants et décideurs francophones, selon le sujet.",
  "convictions": "La maîtrise de l’IA ouvre des perspectives personnelles, professionnelles et économiques. Elle permet de comprendre, concevoir, tester et améliorer des usages sous contrôle. La formation ou l’accompagnement développe ces capacités.",
  "tone": "Clair, naturel, accessible. Explications, observations, analyses, réflexions, conseils, récits ou annonces selon le sujet. La transition commerciale découle naturellement de la valeur éditoriale.",
  "avoid": "Évite les slogans, le jargon inexpliqué, les scénarios répétitifs, les gains garantis et les promesses non vérifiées.",
  "models": ""
};

function defaults(kind: MarketingKind): EditorialLine {
  const base = pillarsFor(kind) as Record<string, { label: string; destination: string; examples: readonly string[] }>;
  const intents = kind === "ia" ? IA_INTENTS : CERT_INTENTS;
  const pillars = Object.fromEntries(Object.entries(base).map(([k, p]) => [k, { label: p.label, intent: intents[k]?.intent ?? "", examples: [...p.examples], destination: p.destination, weight: intents[k]?.weight ?? 10 }]));
  return { pillars, ...(kind === "ia" ? IA_TEXT : CERT_TEXT) };
}

export const DEFAULT_EDITORIAL: Record<MarketingKind, EditorialLine> = { cert: defaults("cert"), ia: defaults("ia") };

const text = (max: number) => z.string().trim().max(max);

export function editorialSchema(kind: MarketingKind) {
  const destinations = Object.keys(destinationsFor(kind)) as [string, ...string[]];
  const pillar = z.object({
    label: text(60).min(2, "Chaque pilier a un nom."),
    intent: text(400),
    examples: z.array(text(160).min(3)).max(8),
    destination: z.enum(destinations),
    weight: z.coerce.number().int().min(0).max(100),
  });
  const keys = Object.keys(pillarsFor(kind));
  return z
    .object({ pillars: z.object(Object.fromEntries(keys.map((k) => [k, pillar]))), audience: text(1200), convictions: text(2000), tone: text(1200), avoid: text(2000), models: text(4000) })
    .refine((v) => Object.values(v.pillars as Record<string, PillarLine>).some((p) => p.weight > 0), { message: "Gardez au moins un pilier avec une part supérieure à 0." });
}

// Known December settings: only migrate parts that match the old saved snapshot.
const LEGACY_PILLARS = {
  "cert": {
    "tendances": {
      "intent": "Approfondis un sujet précis, par exemple les accès, le cloud ou la réponse aux incidents, et montre pourquoi il compte.",
      "examples": [
        "Comment accorder un accès temporaire à un prestataire"
      ]
    },
    "entreprises": {
      "intent": "Mets le lecteur face à un choix concret et explique les conséquences des options possibles.",
      "examples": [
        "À quelles conditions reprendre une activité après un incident ?"
      ]
    },
    "decouverte": {
      "intent": "Explique une notion générale à partir d’une question qu’un professionnel rencontre au travail.",
      "examples": [
        "Ce qu’un test de restauration répond avant un incident"
      ]
    },
    "carriere": {
      "intent": "Aide le lecteur à reconnaître ses acquis, à comprendre les rôles et à envisager sa prochaine étape.",
      "examples": [
        "Quelle expérience IT mettre en avant pour évoluer vers la cybersécurité ?"
      ]
    },
    "bootcamp": {
      "intent": "Montre comment analyser une situation de sécurité et comment la pratique guidée aide à mieux décider. Relie l’exemple au programme de la cohorte.",
      "examples": [
        "Comment expliquer et défendre une décision de sécurité devant une direction"
      ]
    },
    "certification": {
      "intent": "Pour le CISSP, explique à qui le parcours s’adresse, les compétences qu’il développe et les conditions d’éligibilité vérifiées. Pour le CC, présente le rôle de ce parcours selon les faits du programme.",
      "examples": [
        "À quel moment le CISSP correspond-il à votre évolution professionnelle ?"
      ]
    },
    "offre": {
      "intent": "Aide le lecteur à choisir sa prochaine étape avec les informations de la cohorte ou l’analyse de profil adaptée au programme.",
      "examples": [
        "À quoi vous attendre dans la prochaine cohorte et comment vous inscrire"
      ]
    }
  },
  "ia": {
    "cas_usage": {
      "intent": "Montre où le travail se bloque, se répète ou se perd, puis comment mieux l’organiser.",
      "examples": [
        "De la demande de devis à la commande : comment un distributeur peut éviter de ressaisir le même dossier"
      ]
    },
    "autonome": {
      "intent": "Montre comment une activité avance grâce à des informations partagées et à des règles claires, même quand le dirigeant est occupé.",
      "examples": [
        "Trois magasins, un dépôt : qui peut confirmer une commande sans appeler le directeur ?"
      ]
    },
    "ia_bootcamp": {
      "intent": "Présente un projet que le participant pourrait apporter et ce qu’il apprendrait à construire.",
      "examples": [
        "Vous lancez une activité B2B : quel outil pourriez-vous bâtir pour suivre vos demandes, devis et relances ?"
      ]
    },
    "ia_entreprises": {
      "intent": "Présente une offre entreprise par post, avec le problème qu’elle traite et ce que l’entreprise obtient.",
      "examples": [
        "Former l’équipe commerciale à faire évoluer le suivi des devis et des relances",
        "Tester en 30 jours un processus partagé entre les magasins et le dépôt"
      ]
    },
    "ia_pourquoi": {
      "intent": "Montre ce qu’on peut bâtir pour se lancer, gérer une activité existante ou soutenir sa croissance.",
      "examples": [
        "Avant vos premiers clients, quelles informations faut-il prévoir de recueillir pour traiter chaque demande ?"
      ]
    },
    "offre": {
      "intent": "Aide le lecteur à se projeter et à s’inscrire avec les informations vérifiées de la prochaine session.",
      "examples": [
        "Trois projets à apporter en formation : préparer votre lancement, suivre vos devis ou faire avancer une commande entre deux équipes"
      ]
    },
    "ia_decouverte": {
      "intent": "Explique une capacité de l’IA à partir d’un besoin concret, dans un langage accessible.",
      "examples": [
        "Comment un cabinet peut repérer les pièces manquantes dans un dossier reçu par e-mail"
      ]
    },
    "ia_tendances": {
      "intent": "Explique une nouveauté vérifiée et ce qu’elle rend possible pour un entrepreneur ou une équipe.",
      "examples": [
        "Ce que la lecture de documents par l’IA change quand votre équipe reçoit des bons de commande par e-mail"
      ]
    },
    "garde_fous": {
      "intent": "Explique qui valide, comment traiter une exception ou ce qui se passe quand une étape échoue.",
      "examples": [
        "Un client régulier demande un délai de paiement inhabituel : que peut préparer l’outil, et qui décide ?"
      ]
    }
  }
} as Record<MarketingKind, Record<string, {intent: string; examples: string[]}>>;

/** A saved line, completed with the defaults for any missing or invalid part. Pure. */
export function readEditorial(kind: MarketingKind, raw: unknown): EditorialLine {
  const parsed = editorialSchema(kind).safeParse(raw);
  if (!parsed.success) return DEFAULT_EDITORIAL[kind];
  const line = parsed.data as EditorialLine;
  const defaults = DEFAULT_EDITORIAL[kind];
  // The old Studio stored a full mandatory writing recipe as its model post.
  // Migrate that known recipe and the associated stock preferences, leaving
  // custom pillars, weights, destinations and independently edited fields intact.
  if (line.models.includes("QUAND TU PROPOSES UN SUJET") && line.models.includes("QUAND TU RÉDIGES LE POST")) {
    line.models = defaults.models;
    for (const [key, old] of Object.entries(LEGACY_PILLARS[kind])) {
      const pillar = line.pillars[key];
      if (!pillar) continue;
      if (pillar.intent === old.intent) pillar.intent = defaults.pillars[key]!.intent;
      if (JSON.stringify(pillar.examples) === JSON.stringify(old.examples)) pillar.examples = [...defaults.pillars[key]!.examples];
    }
    if (line.audience.startsWith("Public francophone, surtout Afrique francophone") || line.audience.startsWith("Professionnels IT et cyber et personnes")) line.audience = defaults.audience;
    if (line.convictions.startsWith("Alterner entre porteurs de projet") || line.convictions.startsWith("Pour le CISSP, rends la cybersécurité explicite")) line.convictions = defaults.convictions;
    if (line.tone.includes("En vidéo courte, montre ou raconte la situation concrète dès l’ouverture")) line.tone = defaults.tone;
    if (line.avoid.startsWith("Évite les questions génériques, les quiz forcés")) line.avoid = defaults.avoid;
  }
  // Ben, 03/12: every post names the offer now; a line saved before still
  // carrying the old « no selling outside the offer pillar » rule loses it.
  // Saved editorial settings remain editable; replace obsolete generation recipes at the model boundary.
  return { ...line, audience: line.audience, tone: line.tone, avoid: line.avoid.split("\n").filter((l) => !/^-?\s*La vente en dehors du pilier/i.test(l.trim())).join("\n") };
}

/** The pillars that are on (weight above 0), largest share first, with their share in percent. */
export function activePillars(line: EditorialLine): Array<PillarLine & { key: string; share: number }> {
  const on = Object.entries(line.pillars).filter(([, p]) => p.weight > 0);
  const total = on.reduce((a, [, p]) => a + p.weight, 0) || 1;
  return on.map(([key, p]) => ({ key, ...p, share: Math.round((p.weight / total) * 100) })).sort((a, b) => b.weight - a.weight);
}

/** The line as the model reads it, before any data. Pure. */
export function editorialForModel(line: EditorialLine): string {
  const pillars = activePillars(line).map((p) => `- ${p.key} « ${p.label} », ${p.share} % des posts : ${p.intent}${p.examples.length ? ` Exemples : ${p.examples.join(" ; ")}.` : ""} Lien vers : ${ALL_DESTINATIONS[p.destination as keyof typeof ALL_DESTINATIONS]?.label ?? p.destination}.`);
  return [
    "LIGNE ÉDITORIALE (elle précise les préférences, à l'intérieur des règles du système : honnêteté, programme, format de sortie et destination. Les publics, exemples et angles sont indicatifs, jamais exhaustifs.)",
    `Public visé : ${line.audience}`,
    `Piliers et part des posts (seuls ces piliers existent) :\n${pillars.join("\n")}`,
    line.convictions && `Convictions à refléter :\n${line.convictions}`,
    line.tone && `Ton de marque (préférences de style uniquement ; toute recette de structure est indicative) : ${line.tone}`,
    line.avoid && `À éviter absolument :\n${line.avoid}`,
    "Appel à l'action : chaque post nomme l'offre et se termine par une seule action, puis [LIEN] (les hashtags peuvent suivre). L'action dépend de la DESTINATION donnée avec la demande.",
    line.models && `Posts modèles (inspirations facultatives, ne reprends ni leur structure ni leurs formulations par défaut) :\n${line.models}`,
  ].filter(Boolean).join("\n\n");
}

const key = (kind: MarketingKind) => `editorial-line:${kind}`;

export async function loadEditorial(kind: MarketingKind): Promise<EditorialLine> {
  const row = await prisma.siteSetting.findUnique({ where: { key: key(kind) } }).catch(() => null);
  const line = readEditorial(kind, row?.value ?? null);
  // Persist the legacy recipe migration atomically, without overwriting a concurrent edit.
  const original = editorialSchema(kind).safeParse(row?.value);
  if (row && original.success && JSON.stringify(original.data) !== JSON.stringify(line)) {
    const changed = await prisma.siteSetting.updateMany({ where: { key: key(kind), updatedAt: row.updatedAt }, data: { value: line } });
    if (!changed.count) return readEditorial(kind, (await prisma.siteSetting.findUnique({ where: { key: key(kind) } }))?.value ?? null);
  }
  return line;
}

export async function saveEditorial(kind: MarketingKind, value: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = editorialSchema(kind).safeParse(value);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Ligne éditoriale invalide." };
  await prisma.siteSetting.upsert({ where: { key: key(kind) }, create: { key: key(kind), value: parsed.data }, update: { value: parsed.data } });
  return { ok: true };
}

export async function resetEditorial(kind: MarketingKind): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: key(kind) } });
}
