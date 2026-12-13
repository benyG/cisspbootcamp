# Audit EBOS lot 1 — P0-2 (communications et autorisations) et P0-3 (parcours de conversion)

Date : 2026-12-13. Base examinée : `main` à `7ecbc11` (après « prepare the same MCP request once while it waits for Ben »). Vérification **code + tests sur simulations** uniquement : aucun fournisseur appelé, aucun réglage live lu, aucune donnée réelle. Ce document est publiable : il ne contient ni secret, ni valeur de configuration, ni donnée de prospect.

Légende : **OK** vérifié dans le code et couvert par un test ; **KO** écart confirmé ; **Risque** comportement voulu mais à arbitrer par Ben ; **N/A** sans objet ici.

## 1. Matrice des prérequis des automatismes

Implémentée comme fonction pure, sans branchement sur une page : `lib/ebos/prerequisites.ts` (`automationPrerequisites(input)` → par automatisme `ready`, `missing[]` avec l'endroit où agir, `note`), testée dans `tests/ebos-prerequisites.test.ts`. L'appelant passe les réglages chargés par les chargeurs existants (`loadGuardrails`, `loadPublishSettings`, `loadPilot`, `loadDelegation`, `loadGrants`, `emailSupervisors`, `linkedinStatus`, `metaStatus`, `headlessRenderEnabled`) et **la seule présence** des variables d'environnement. Elle complète `lib/loop-health.ts` (la boucle est-elle vivante ?) et `lib/health/checks.ts` (les fournisseurs répondent-ils ?).

| Automatisme | Interrupteurs / réglages | Variables (noms) | Connexions | Ce que voit Ben s'il manque quelque chose |
|---|---|---|---|---|
| Réveil (cron) | — | `CRON_SECRET` (Vercel + secret du dépôt GitHub, avec `APP_URL`) | GitHub Actions `*/15` (`.github/workflows/reminders.yml:24`), Vercel 1×/jour (`vercel.json`) | Bulletin de la Tour de contrôle orange/rouge (`lib/loop-health.ts`), routes cron en 401 |
| Cycle de la semaine | Garde-fou `cycle` ; mode cycle ≠ `off` (`trial` : écrit et mesure, ne publie pas) | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | — | `cycle: "off"/"stopped"` dans la réponse du cron ; page Cycle sans cycle |
| Publication autonome LinkedIn | Garde-fous `cycle`, `autoPublish`, `scheduledPosts` ; cycle `on` ; publication `on` ; quota > 0 ; public autorisé (`cert`/`ia`) | `ANTHROPIC_API_KEY` (relecture), `OPENAI_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `MINIMAX_API_KEY` **ou** rendu vidéo (`GITHUB_RENDER_TOKEN` + dépôt) ; `LINKEDIN_CLIENT_ID/SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY` | Profil LinkedIn connecté, non expiré | Post « escaladé » vers Ben avec la raison ; canal déconnecté : le post attend (alerte d'intégration) — `lib/cycle/publish-server.ts:138` |
| Publication autonome Facebook / Instagram | Idem | Idem + `META_APP_ID/SECRET` | Page connectée ; Instagram : compte pro lié à la Page | Idem |
| WhatsApp statut / groupe | Idem (sans connexion) | Idem | **Aucune API** : jamais publié par l'app | Post complet dans la file de Ben (`READY_CHANNELS`, `lib/cycle/publish.ts:48`) |
| Posts programmés (cron `/api/cron/posts`) | Garde-fou `scheduledPosts` | `CRON_SECRET` | Le réseau du post | Échec gardé sur le post + e-mail à Ben (`lib/marketing/schedule.ts:80-88`) |
| Pilote automatique | Garde-fou `pilot` ; mode `trial` (lecture) ou `on` | `ANTHROPIC_API_KEY` | — | Rapport du pilote ; `outcome: "off"/"stopped"` |
| Relance e-mail sans Ben | Délégation `email` ≠ « Moi seul » ; pas d'arrêt général ; plafond du jour > 0 ; si « avec contrôle » : validateur | `RESEND_API_KEY`, `EMAIL_FROM` (+ `ANTHROPIC_API_KEY` si contrôlé) | — | Demande en attente dans Admin › Prise MCP › Demandes avec la raison (arrêt, plafond, note du validateur) |
| Supervision des relances (MCP) | Permission par application (`mcp_email_supervisors`) | — | Application autorisée « Lecture et actions » | Refus explicite : « Permission de supervision des courriels manquante… » |
| Blog : publication par un agent (par site) | Garde-fou `blogAgents` ; scope `blog:publish` ou `blog:schedule` sur le site | — | Application non lecture seule (ou pilote) | Refus « Permission manquante : blog:publish sur le blog ia… » ; brouillons toujours possibles |
| E-mails transactionnels | — | `RESEND_API_KEY`, `EMAIL_FROM` | Domaine vérifié chez Resend | `sent: false` + alerte d'intégration |
| Prise de RDV | — | `GOOGLE_TOKEN_ENCRYPTION_KEY`, `AUTH_GOOGLE_*` | Google Agenda de Ben connecté | Page RDV dégradée (`tests/booking-calendar-down.test.ts`) |
| Carte (Stripe) | — | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Webhook `checkout.session.completed` déclaré chez Stripe | Inscription « en cours de confirmation » sans fin ; alerte « webhook signature » |
| Mobile money (Netticket) | **Constante de code** `MOBILE_MONEY_ENABLED = false` (`lib/payments/netticket.ts:27`) | `NETTICKET_API_KEY`, `NETTICKET_WEBHOOK_SECRET`, `NETTICKET_FALLBACK_URL` ; code de billet par palier | — | Option invisible ; carte + astuce « Max it » (`lib/payments/card-only.ts`) |

Diagnostic actionnable proposé (non branché) : `blockedAutomations(automationPrerequisites(...))` donne une ligne par automatisme bloqué avec ses manques, utilisable tel quel dans la Tour de contrôle ou l'e-mail du matin.

## 2. P0-2 — Communications et autorisations

| Point | Verdict | Preuve |
|---|---|---|
| `get_pending_email` / `edit_pending_email` au catalogue | OK | `lib/mcp/catalog.ts:17` ; niveaux `read` / `write` (`lib/mcp/email-supervision.ts:58,65`) ; test « au catalogue, une seule fois » |
| Supervision explicite, refus des clients lecture seule et du pilote | OK | `requireSupervisor` `email-supervision.ts:25-29` ; le pilote n'a pas de ligne `mcpClient` → refus ; tests « lecture seule », « pilote » |
| `expectedVersion` (concurrence optimiste) | OK | `email-supervision.ts:68` + écriture conditionnelle sur `revisions` et `reviewNote` (`:79`) ; tests « deux superviseurs », « ligne changée entre lecture et écriture » |
| Consentement revérifié | OK | `email-supervision.ts:69` ; à l'exécution aussi : `sendLeadEmail` (`lib/admin-ops/sensitive.ts:124`) ; tests « consentement retiré », « désinscription entre préparation et validation » |
| Destinataire immuable | OK | schéma `.strict()` sans `leadId` ; test « un argument de plus est refusé avant toute lecture » |
| Validation humaine maintenue après édition | OK | `humanReviewRequired: true` (`email-supervision.ts:80`) ; `decideRequest` par agent/validateur exige `humanReviewRequired: false` (`lib/mcp/requests.ts:218`) ; `reviseRequest` refuse (`:195`) |
| Lien de réservation quand un échange est proposé | OK | `bookingLinkProblems` (`lib/marketing/followup-policy.ts:41-54`) appelé par `request_email` et `edit_pending_email` ; tests existants `followup-policy.test.ts` + test outil « invitation sans lien » |
| Amendement générique `replaces` | OK (+ correctif) | `protocol.ts` (`replaces` réservé aux outils `request`), `prepare.ts`, `reviseRequest` ; tests existants `mcp-request.test.ts`. **Écart corrigé** : voir §4, bogue 1 |
| Demande → validation → exécution → preuve | OK, preuve faible | Préparer n'envoie rien ; `decideRequest` réclame atomiquement, exécute, stocke `done/failed` + `result`, journalise `mcp_request_decided` ; tests « prépare seulement », « envoie une fois », « échec fournisseur ». Preuve : l'identifiant du message Resend est perdu (KO mineur, §4 patch 4) |
| Arrêt général | OK | délégation suspendue (`lib/mcp/delegation.ts:151`), pilote, cycle, publication, blog agents (`lib/guardrails.ts:76-79`, `lib/blog-agent-server.ts:49`) ; tests existants `guardrails`, `mcp-delegation`, `blog-agent` + matrice |
| Droits insuffisants (niveaux, exclusions du pilote, essai) | OK | route MCP lecture seule `app/api/mcp/route.ts:32` ; `pilotAllows` `lib/pilot/rules.ts:58-61` ; tests « le pilote en essai n'a que la lecture » (balaye tout le catalogue) |
| Règles de marque (Bâtisseur IA ne nomme jamais Ben) | OK posts/blog, **KO e-mails** | posts : `screenPost` `lib/cycle/publish.ts:59` ; blog : `tests/blog-agent.test.ts` ; e-mail de relance : envoyé sous l'expéditeur et la charte CISSP, sans contrôle « Ben » (§4 patch 3) |
| Contenu non inventé | OK partiel | posts : contrôles fixes argent/urgence/promesse/questions officielles (`publish.ts:54-60`) + relecture Claude ; blog : `blog-check` ; e-mails : consigne au pilote + `followupTextProblems` (pas de contrôle de chiffres inventés dans un e-mail) |
| Plafond de fréquence | **KO** | la pression hebdo (`DEFAULT_PRESSURE_PER_WEEK`) ne compte que les automatismes (`AUTO_MESSAGE_TYPES`, `lib/playbooks/rules.ts:85`) ; l'espacement de 3 jours des relances n'existe que dans la liste des segments (`lib/marketing/data.ts:212,220`). `request_email`/`sendLeadEmail` ne le vérifient pas : avec la délégation « Agent seul », un agent peut écrire chaque jour à la même personne (§4 patch 2) |
| Désinscription | OK | lien ajouté à chaque relance (`sensitive.ts:125`), test « lien de désinscription » |
| Publication sociale par agent | **Risque** | `schedule_post` est de niveau `write` (`lib/mcp/tools-write.ts:210`) : un agent « lecture et actions », et le pilote en mode `on`, programment un post qui part au prochain tick, sans relecture, sans contrôle de marque, sans quota ni réglage d'autonomie — alors que `produce_and_schedule` les respecte (`lib/cycle/produce-server.ts:63-68`) et que la demande `linkedin` est plafonnée à « avec contrôle » (`delegation.ts:57`). Documenté comme voulu (`tools-request.ts:132`), à arbitrer (§4 patch 5) |
| Publication programmée : double envoi | **Risque** | `publishDuePosts` (`lib/marketing/schedule.ts:36-78`) lit puis publie sans réclamer le post ; deux ticks qui se chevauchent (GitHub retardé + Vercel 07:05, vidéos jusqu'à 300 s) peuvent publier deux fois (§4 patch 6) |
| WhatsApp | Manuel | jamais publié par l'app, prêt pour Ben (`publish.ts:42-48`) |

## 3. P0-3 — Parcours de conversion

| Étape | Verdict | Couverture (tests existants → ajoutés) |
|---|---|---|
| Landing | OK | `landing.test.ts`, `public-cohort.test.ts` ; e2e `tests/e2e/journey.spec.ts`, `smoke.spec.ts` |
| Diagnostic (scanner), consentement, UTM premier contact | OK | `scoring.test.ts`, `ia-diagnostic*.test.ts` ; UTM conservées à la mise à jour du prospect (`app/(public)/scanner/actions.ts:116-120`, pas d'écrasement en `update`) |
| Résultat | OK | `message.test.ts`, `ai-message.test.ts` ; `result_return` → `ebos-conversion-funnel` |
| Rendez-vous | OK | `slots.test.ts`, `booking-calendar-down.test.ts`, e2e `ia-rdv.spec.ts` |
| Offre, prix (non modifiés), cohorte ouverte | OK | `offer.test.ts`, `pricing*.test.ts`, `cohort-status.test.ts`, `cohorts.test.ts`, `registration-ia.test.ts` |
| Inscription, deux versements, code promo | OK | `installments-flow.test.ts`, `promo.test.ts` |
| « Payé » par webhook Stripe signé | OK | `stripe.test.ts` (pur), `webhook-balance.test.ts` → `ebos-conversion-webhooks` : sans signature / mauvais secret = 400, session non payée / autre application / autre événement ignorés, livraison en double |
| « Payé » par Netticket vérifié serveur | OK | `netticket.test.ts` (pur) → `ebos-conversion-webhooks` : en-tête faux = 401, transaction inconnue, vérification `unknown` = rien de payé + journal, montant pris chez nous (pas dans la notification), solde |
| Confirmation manuelle admin | OK, **KO via MCP** | `confirmRegistrationPayment` (`sensitive.ts:28-35`) ; voir §4 bogue 2 |
| Jamais depuis le retour navigateur | OK | page `app/(public)/inscription/merci/page.tsx:12` (lecture seule) ; `/api/track` refuse `paid`, `booking_done`, `scanner_submit`… → `ebos-conversion-funnel` |
| Attribution (UTM, événements serveur) | OK | `recordEvent` copie les UTM du premier contact (`lib/tracking/server.ts:33-56`) → test ajouté ; « avant OAuth » : N/A (aucun compte public, OAuth réservé à l'admin) |
| Déduplication webhook | OK séquentiel, **Risque** concurrent | rejouer = `alreadyPaid` sans effet (`lib/registration.ts:309`) → test ajouté ; deux confirmations **simultanées** (notification + sondage Netticket) passent toutes deux la lecture : la mise à jour n'est pas conditionnelle (`:333`), d'où événement `paid`, reçu et e-mail possiblement doublés (§4 patch 7) |
| Montant insuffisant | OK | journalisé `payment_amount_mismatch`, place non prise → test ajouté |

### Moyens de paiement et public cible

- **Carte (Stripe Checkout)** : seul moyen actif, carte uniquement (`lib/payments/stripe.ts:70`), USD. Disponible partout si les deux clés Stripe sont posées et le webhook déclaré.
- **Mobile money (Netticket)** : coupé dans le code depuis le 16/11/2026 (`MOBILE_MONEY_ENABLED = false`). Même réactivé, il ne serait proposé qu'en zone CEMAC (`NETTICKET_COUNTRIES` = CM, GA, CG, TD, CF, GQ ; XAF) et pour un palier ayant un code de billet. **L'Afrique de l'Ouest (zone XOF : SN, CI, ML, BF…) n'a aucun moyen mobile money**, seulement la carte et l'astuce « carte Visa virtuelle Orange Max it » (`lib/payments/card-only.ts`, pays Orange Money).
- **Parcours alternatifs** : page d'achat Netticket de secours (aussi coupée), confirmation manuelle par Ben (virement, espèces, mobile money hors application) depuis l'admin ou par demande MCP `payment` (toujours « Moi seul », `delegation.ts:52`).

## 4. Bogues et correctifs

**Corrigé dans ce lot**

1. *Une demande modifiée par Ben pouvait être réécrite par l'agent puis exécutée par la délégation.* `editRequest` promettait « la délégation ne s'applique plus » (note) sans le garantir : l'agent pouvait appeler le même outil avec `replaces`, écraser le texte de Ben, et si le type était délégué « Agent seul », l'envoi partait sans Ben. Correctif d'une ligne : `humanReviewRequired: true` à l'enregistrement (`lib/mcp/request-edit.ts:82`) ; libellé admin rendu générique (`app/admin/mcp/demandes/page.tsx:55`). Test : `ebos-communications` « verrouillée pour lui ». Les tests existants `mcp-request-edit` restent verts.

**Appliqués ensuite dans ce lot** : 2 (commit `1c1fa67`), 6 et 7 (commit `ba44cc1`, solde déjà conditionnel ; commande de conseil traitée aussi), avec leurs tests. Restent à décider : 3, 4 et 5.

**Patchs proposés (fichiers du lot du responsable ou décision de Ben)**

2. *Confirmation de paiement MCP : la note est stockée comme identifiant de transaction unique.* `lib/mcp/requests.ts:56,58` passe `p.note` (« n° de transaction ou mode », p. ex. « virement ») comme `netticketTransactionId`, colonne `@unique` (`prisma/schema.prisma:442,772`). Deux confirmations notées « virement » : la seconde échoue (« L'action a échoué côté serveur »). Patch : `confirmRegistrationPayment(p.id, null, now)` et `confirmServiceOrder(p.id, null, now)` (la note reste dans la demande et son résumé). Test à ajouter : deux demandes `payment` notées « virement » → `markRegistrationPaid` appelé avec `netticketTransactionId` commençant par `manuel-`.
3. *Plafond de fréquence des relances.* Dans `request_email` (`lib/mcp/tools-request.ts`, après la vérification du consentement) : refuser, ou forcer la validation de Ben, si une `marketing_followup_sent` existe depuis moins de 3 jours pour ce prospect, ou si une autre demande `email` `pending` vise le même `leadId` (la déduplication du commit `7ecbc11` ne couvre que des arguments identiques). Le même contrôle dans `sendLeadEmail` protège l'exécution différée.
4. *Marque et preuve des relances.* `sendLeadEmail` (`sensitive.ts:122-128`) n'a ni `fromName` ni charte Bâtisseur IA : une relance IA part sous « CISSP Bootcamp ». Patch : ajouter `program` optionnel au payload `email` (`requests.ts`) et passer `fromName: senderFor(program)` ; refuser « Ben » dans le texte quand `program === "ia"` (comme `screenPost`). Garder `result.id` de Resend et `requestId` dans le journal `marketing_followup_sent` (preuve corrélable).
5. *`schedule_post` pour les agents.* Au choix de Ben : (a) ajouter `schedule_post` à `PILOT_EXCLUDED_TOOLS` (`lib/pilot/rules.ts:48`) — le pilote passe déjà par `request_linkedin_publish` ou `produce_and_schedule` ; (b) pour les autres agents, appliquer `screenPost` et refuser le jour même, ou exiger que le post ait été relu (`autoReview`/validation Ben).
6. *Double publication programmée.* Dans `publishDuePosts`, réclamer chaque post avant de publier : `updateMany({ where: { id, publishedAt: null, linkedinUrn: null, publishError: null }, data: { publishError: "Publication en cours…" } })`, ignorer si `count === 0`, puis remettre `publishError: null` avec `publishedAt` au succès. Un arrêt en cours de publication laisse alors un état « issue incertaine » visible par Ben, jamais republié à l'aveugle. Les tests `marketing-schedule.test.ts` devront simuler `updateMany`.
7. *Confirmation de paiement concurrente.* Dans `markRegistrationPaid` (`lib/registration.ts:333`), remplacer `tx.registration.update` par `updateMany({ where: { id, status: { not: "paid" } } })` et sortir avec `alreadyPaid: true` si `count === 0` (avant reçu, e-mail et événement). Idem pour le solde et la commande de conseil.

## 5. Tests ajoutés

Commande : `DATABASE_URL=… ADMIN_EMAIL=coach@example.test AUTH_SECRET=ci-secret NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000 npx vitest run tests/ebos-*.test.ts`

| Fichier | Tests | Couvre |
|---|---|---|
| `tests/ebos-prerequisites.test.ts` | 11 | matrice : défaut sûr, arrêt général vs interrupteur, canaux séparés, essai, quota, délégation, supervision, blog, mobile money |
| `tests/ebos-communications.test.ts` | 15 | catalogue et droits, pilote en essai, préparation sans envoi, contrôle des liens et du consentement, exécution unique avec désinscription et preuve, échec fournisseur, refus, destinataire immuable, édition concurrente, verrou humain |
| `tests/ebos-conversion-webhooks.test.ts` | 9 | Stripe signature / application tierce / double livraison ; Netticket en-tête, inconnu, vérification négative, montant, solde |
| `tests/ebos-conversion-funnel.test.ts` | 8 | événements refusés au navigateur, UTM et cookie, retour sur résultat, attribution serveur, mesure non bloquante, rejeu, montant insuffisant, référence inconnue |

Résultat : 43/43 verts ; avec les suites voisines (`mcp-request`, `mcp-request-edit`, `mcp-email-supervision`, `mcp-delegation`, `stripe`, `netticket`, `webhook-balance`, `tracking`) : 102/102. `pnpm typecheck` et `eslint` sur les fichiers touchés : OK.

## 6. Interventions de Ben (au plus trois)

1. Décider de la politique de `schedule_post` pour les agents et le pilote (§4 patch 5) : c'est aujourd'hui la seule voie de publication publique sans relecture ni quota.
2. Valider la règle de fréquence des relances e-mail (3 jours, une seule demande en attente par personne) avant toute délégation « Agent seul » des e-mails.
3. Mobile money : confirmer si Netticket fonctionne de nouveau (test sandbox) et quel moyen proposer en zone XOF ; sinon garder carte + Max it, en le disant clairement sur la page d'inscription.
