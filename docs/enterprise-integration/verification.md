# Vérification EBOS lot 1 — Formations et services

Rapport technique publiable. Il ne contient que des résultats synthétiques : aucune donnée de pilotage, aucun prospect, aucun secret, aucune observation de production. Les constats faits en direct sont remis au propriétaire en privé.

## Versions examinées

- Base : `main` à `61ad558` (« Supervision MCP des courriels en attente »), plus les deux commits de documents `d20134b` et `dca27d5` (COMMON.md, MISSION.md).
- Travaux : branche `claude/practical-cray-r75u3q`, une pull request dédiée, ni fusionnée ni déployée.
- Outils : Node 24, Next.js 15.5, Prisma 6.19, Vitest 2.1. Tous les tests utilisent des fixtures et des transports simulés : aucun fournisseur appelé, aucun réglage live lu ou modifié.

## Résultats de tests

| Commande | Résultat |
|---|---|
| `pnpm typecheck` | OK |
| `pnpm lint` | OK, 0 avertissement |
| `npx vitest run` (suite complète) | 134 fichiers, 1 176 tests, tous verts |
| Tests ajoutés ou étendus par ce lot | `tests/pilot.test.ts`, `tests/cycle-server.test.ts`, `tests/mcp-request.test.ts`, `tests/marketing-schedule.test.ts`, `tests/registration-ia.test.ts`, `tests/installments-flow.test.ts`, `tests/db-guard.test.ts`, `tests/ebos-*.test.ts` |

Playwright (`tests/e2e`) n'a pas été relancé : le parcours complet demande un serveur et une base. Les étapes du parcours sont couvertes par les tests unitaires listés dans `audit-p0-2-p0-3.md` §3.

## P0-1 — Exécution durable et planification

### Diagnostic

| Constat | Effet | Preuve |
|---|---|---|
| Le cycle et le contrôle de santé horaires ne partaient que si le réveil arrivait entre :00 et :14 (`getUTCMinutes() < 15`). Les tâches planifiées de GitHub arrivent en retard et peuvent être fortement espacées. | Des heures, voire des jours, sans cycle écrit ni mesuré malgré l'activation. | `app/api/cron/reminders/route.ts` (avant correction) |
| L'écriture du cycle n'avait ni verrou ni délai après échec : un échec relançait un appel payant à chaque réveil, sans trace visible ; deux écritures simultanées (réveil et clic « Réécrire ») pouvaient rédiger deux fois les posts. | Coût, doublons de brouillons, cycle absent sans cause affichée. | `lib/cycle/server.ts` `runCycle`/`generateCycle` (avant) |
| Le pilote vérifiait « aucun passage en cours » puis créait le passage : deux réveils simultanés pouvaient lancer deux passages. | Double passage, double plafond d'appels. | `lib/pilot/server.ts` (avant) |
| Un passage coupé par le plafond de tours renvoyait `done` ; un passage interrompu (fonction tuée) n'était repris que le lendemain. | Rapport « du jour » présenté comme complet ; tâches du jour perdues. | `lib/pilot/agent.ts`, `lib/pilot/rules.ts` `pilotDue` (avant) |
| Une demande MCP identique préparée deux fois (reprise, nouvel essai après délai) créait deux demandes. | Double demande, double envoi si déléguée. | `lib/mcp/requests.ts` `createRequest` (avant) |
| Un post programmé n'était pas réservé avant publication. | Double publication possible si deux passages se chevauchent ; republication aveugle après une issue incertaine. | `lib/marketing/schedule.ts` (avant) |

### Corrections

- `lib/leases.ts` : baux à échéance et marques « une seule fois », sur la clé primaire de `site_settings` (création atomique, reprise d'un bail expiré par comparaison-échange). Aucune table ni migration nouvelle.
- Réveil horaire par bail de 55 minutes : le premier réveil de chaque heure lance cycle et santé, quelle que soit sa minute.
- Cycle : un seul rédacteur par semaine (bail de 10 min) ; un échec garde le bail une heure (`state: "backoff"`) avec sa raison et un journal `cycle_failed` ; le clic de Ben ne subit pas ce délai mais n'écrit jamais en même temps qu'un autre rédacteur.
- Pilote :
  - un bail empêche deux passages simultanés, quelle que soit leur origine ;
  - une marque par jour empêche deux réveils de lancer tous deux le passage du jour ;
  - un passage interrompu (`failed`) est repris **une fois**, avec le journal de ce qu'il a déjà fait et seulement les appels qui restent au plafond du jour ;
  - un passage coupé par un plafond est `incomplete`, dans son enregistrement comme dans son e-mail ;
  - le clic « Lancer maintenant » reste une relance volontaire, exclusive, avec son propre plafond.
- Demandes MCP : même type, même agent authentifié (identifiant du client OAuth), mêmes arguments → la demande déjà en attente est renvoyée (`doublon: true`), atomiquement ; une demande décidée ou expirée libère la place. **Fermé en cas d'erreur** : si la vérification anti-doublon ne peut pas s'exécuter, aucune demande n'est créée et l'agent reçoit « Vérification anti-doublon indisponible ». La demande, son auteur et sa marque anti-doublon sont écrits dans une seule transaction.
- Posts programmés : réservation conditionnelle avant l'appel au réseau ; une fonction interrompue laisse une note « Issue incertaine » visible par Ben, jamais republiée à l'aveugle.
- Paiements : `markRegistrationPaid` et `markServiceOrderPaid` passent à « payé » par mise à jour conditionnelle ; deux confirmations simultanées ne donnent qu'un reçu, un e-mail, un événement.

Arrêt général, délégation, plafond quotidien et budget IA restent appliqués aux mêmes endroits qu'avant.

### Tests de recette P0-1

| Exigence de MISSION.md | Test |
|---|---|
| Deux réveils simultanés | `pilot.test.ts` « two simultaneous ticks start one run only » ; « the day's run starts once… » |
| Cycle unique par semaine | `cycle-server.test.ts` « never writes the same week twice at once » |
| Run interrompu et repris | `pilot.test.ts` « resumes a crashed run once… » ; `pilotPlan` |
| Effet externe incertain | `marketing-schedule.test.ts` « claims a post before publishing » ; reprise du pilote qui lit son journal |
| Arrêt général | `pilot.test.ts` « does nothing when off, stopped… » |
| Dépassement de budget ou de limite | `pilot.test.ts` « stops at the action limit… » (`incomplete`), plafond partagé à la reprise ; `cycle-server.test.ts` délai après échec |
| Changement de semaine et fuseau | `cycle-server.test.ts` « waits for Monday morning » ; `cycleWeekKey` en UTC ; `pilotPlan` avant l'heure |
| Pas de double demande ni de double publication | `mcp-request.test.ts` « the same request prepared twice… », « two identical calls at the same time… », « refuses to prepare when the duplicate check fails » ; `marketing-schedule.test.ts` |
| Paiement confirmé une fois | `registration-ia.test.ts` « a confirmation that lost the race… » |

## Identité des agents et isolation des environnements

### Identité des agents

Toute demande MCP est rattachée à l'**identifiant authentifié et stable** de son auteur : `client_id` du client OAuth qui porte le jeton (`app/api/mcp/route.ts`), ou `pilot` pour le pilote interne (aucun client OAuth ne peut porter cet identifiant : les leurs commencent par `mcp_`). Le nom du client n'est plus qu'un libellé affiché à Ben.

| Contrôle | Avant | Après |
|---|---|---|
| Anti-doublon | clé calculée sur le nom du client | clé calculée sur l'identifiant |
| Modifier sa demande (`replaces`) | nom identique, puis unicité du nom parmi les clients | identifiant enregistré avec la demande = identifiant de l'appelant ; auteur absent ou illisible → refus |
| « Vos demandes » dans `list_requests` | nom identique | identifiant identique |
| Préparer une demande sans identifiant | possible | refusé (« Agent non identifié ») |
| Modifier une demande pour qu'elle devienne identique à une autre en attente | accepté : deux demandes identiques, la clé anti-doublon de la seconde passait à la première | refusé (« Une autre demande (n°…) attend déjà Ben avec exactement ces arguments ») ; la nouvelle clé est réservée avant la modification, l'ancienne est libérée dans la même transaction ; erreur de vérification → refus |

Stockage : en attendant une colonne `client_id` sur `mcp_requests`, l'auteur est écrit dans `site_settings` (`lease:mcpauthor:<numéro>`) dans la même transaction que la demande ; aucune migration n'est ajoutée tant que les prévisualisations partagent la base de production. Les demandes en attente préparées avant ce changement n'ont pas d'auteur enregistré : elles ne peuvent plus être modifiées par `replaces`, seulement validées ou refusées par Ben.

Restent des libellés sans contrôle d'accès : `createdBy` des animations (`mcp:<nom>`) et le nom affiché des demandes. Chaque appel MCP est par ailleurs journalisé avec son identifiant (`action_logs`, type `mcp_call`). Cible, une fois les environnements isolés : colonne `client_id` sur les demandes et les objets créés par un agent.

Tests : `mcp-request.test.ts` « knows the author by its authenticated client id… », « records the authenticated author with the request… », « never amends a request into the twin of another pending one… ».

### Isolation des prévisualisations

`scripts/db-guard.sh` décide si un build peut écrire dans sa base ; `pnpm db:deploy` et `pnpm db:seed` le consultent avant Prisma.

| Build | Migrations et seed |
|---|---|
| Vercel production (`VERCEL_ENV=production`) | appliqués |
| Vercel preview ou development | **ignorés**, sauf si `PREVIEW_DATABASE_ISOLATED=1` est déclaré |
| Vercel sans `VERCEL_ENV`, ou valeur inconnue | build refusé (aucune supposition) |
| CI et poste local (pas de `VERCEL_ENV`) | appliqués, comme avant |

Configuration en place (14/12/2026) : une base MySQL distincte est réservée aux prévisualisations ; dans Vercel, `DATABASE_URL` a deux valeurs, l'une limitée à **Production** (base de production, inchangée), l'autre limitée à **Preview** (base de prévisualisation) ; `PREVIEW_DATABASE_ISOLATED=1` est limitée à **Preview**. Une prévisualisation migre, alimente et utilise sa seule base ; elle ne lit ni n'écrit plus la base de production.

Pour refaire cette configuration ailleurs : créer une base distincte avec accès distant ; déclarer `DATABASE_URL` en portée Preview vers cette base ; déclarer `PREVIEW_DATABASE_ISOLATED=1` en portée Preview ; limiter le `DATABASE_URL` de production à Production. Toujours dans cet ordre inverse en cas de retour arrière : retirer d'abord `PREVIEW_DATABASE_ISOLATED`.

Reste partagé avec la production : les clés des services externes en portée Preview (paiement, e-mail, agenda). Une prévisualisation peut donc encore envoyer un vrai e-mail ou ouvrir un vrai paiement ; à séparer (clés de test) si les prévisualisations servent à des essais de bout en bout.

Tests : `tests/db-guard.test.ts`.

## Recette opérationnelle après intégration (#186)

Rapport publiable : résultats techniques seulement. Les relevés de production (réponses détaillées, journaux, cadence mesurée) sont remis au propriétaire en privé.

### Runbook de vérification

À dérouler après chaque fusion dans `main`, sans rien envoyer ni payer :

1. **CI du commit de fusion** : GitHub › Actions › `ci` sur ce commit, vert (lint, types, tests unitaires, migrations sur MySQL jetable, build, parcours Playwright).
2. **Déploiement** : Vercel › Deployments, le dernier de production est *Ready* sur ce commit ; dans son journal de build, la base indiquée est celle de production, et `db:deploy` dit « No pending migrations » ou liste les migrations attendues.
3. **Lecture seule sur le site** (codes attendus) :

| Requête | Attendu |
|---|---|
| `GET /`, `/scanner`, `/rdv`, `/blog`, `/sitemap.xml` | 200 |
| `GET /.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server` | 200, adresses `/api/mcp*` |
| `GET /admin` sans session | 307 vers la connexion |
| `GET /api/mcp` / `POST /api/mcp` sans jeton | 405 / 401 |
| `GET /api/cron/reminders` sans secret | 401 |
| `POST /api/webhooks/stripe` sans signature | 400 |
| `POST /api/webhooks/netticket` sans `verif-hash`, `POST /api/webhooks/examboot` sans signature | 401 |
| `POST /api/track` avec `{"name":"paid"}` | 400 |

4. **Erreurs d'exécution** : Vercel › Logs (ou `get_runtime_errors`) depuis l'heure du déploiement : aucune nouvelle.
5. **Parcours navigateur isolé** : sur une copie du dépôt **sans `.env`**, avec les seules variables de la CI (base MySQL/MariaDB jetable, `E2E_CALENDAR_STUB=1`, clés Stripe factices, aucune clé Resend ni IA) : `pnpm db:deploy && pnpm db:seed && pnpm build && pnpm test:e2e`. Jamais contre la production : `adminPage` refuse tout autre hôte que `127.0.0.1`.
6. **Ordonnanceur** : GitHub › Actions › `reminders`, onglet des exécutions planifiées (`schedule`) : compter les exécutions par jour et l'écart entre deux ; Admin › Santé, carte « Réveil automatique ». Ne pas lancer de cycle commercial à la main.
7. **Pilote** : Admin › Pilote, colonne statut : `done` (passage complet), `incomplete` (coupé par un plafond, signalé dans l'e-mail « passage incomplet »), `failed` (interrompu, repris une fois). Aucun passage ne se lance depuis la recette.

### Résultats (14/12/2026, commit de fusion de #185)

| Contrôle | Résultat |
|---|---|
| CI du commit de fusion | vert : 1 171 tests unitaires, 13 parcours Playwright |
| Déploiement de production | *Ready* ; base de production ; aucune migration en attente ; seed idempotent |
| Lecture seule (tableau ci-dessus) | tous les codes attendus |
| Erreurs d'exécution depuis le déploiement | aucune |
| Parcours Playwright isolés (base MariaDB 10.11 jetable, services simulés) | 14/14 : scanner, réservation, inscription, webhook Stripe signé, conseil, CC, premier contact, Bâtisseur IA, archives, agent de blog, **demande MCP et révision** (nouveau) |
| Ordonnanceur GitHub `*/15` | tourne, mais bien moins souvent que demandé (relevé transmis en privé) : la cadence de 15 minutes n'est pas tenue, comme constaté au lot 1 |
| Pilote complet / incomplet | distinction couverte par `pilot.test.ts` ; l'observation en production se lit dans Admin › Pilote (non déclenché par la recette) |

### Révisions concurrentes

Défauts reproduits sur le commit de fusion (4 tests sur 5 de `tests/mcp-request-concurrency.test.ts` échouent sans le correctif) et corrigés sans migration, le compteur `revisions` servant de version :

| Situation | Avant | Après |
|---|---|---|
| Deux modifications simultanées d'une même demande | les deux réussissent, la dernière écrase l'autre ; la clé anti-doublon du perdant reste réservée | une seule passe (comparaison de version), l'autre est invitée à relire ; la clé du perdant est libérée |
| Demande expirée entre la lecture et l'écriture | la modification la ranime (nouvelle échéance) | refusée : « a expiré » |
| Ben valide une version que l'agent a modifiée depuis l'affichage | la nouvelle version, non lue, est exécutée | rien n'est exécuté : « modifiée depuis que vous l'avez lue » ; le refus reste possible sur toute version |
| Délégation (agent validateur ou agent seul) | exécute la version en base, même modifiée après l'examen | n'exécute que la version examinée |
| Ben modifie pendant que l'agent modifie | l'enregistrement de Ben écrase la version de l'agent sans la voir | refusé, à relire ; chaque modification de Ben crée une nouvelle version |
| Deux demandes modifiées en même temps vers les mêmes arguments | déjà protégé (clé anti-doublon atomique) | inchangé, désormais testé |

Tests : `tests/mcp-request-concurrency.test.ts` (5), `tests/e2e/mcp-request.spec.ts` (parcours réel par OAuth : préparation, doublon, autre identité de même nom refusée, deux modifications simultanées, `list_requests`, refus de Ben sans envoi).

## Configuration des ordonnanceurs (procédure, sans valeurs)

Toutes les heures sont en UTC. La semaine du cycle commence le lundi en UTC.

| Déclencheur | Où | Fréquence | Ce qu'il lance |
|---|---|---|---|
| Vercel Cron | `vercel.json` | quotidien : `/api/cron/rates` 05:00, `/api/cron/reminders` 07:05 | taux de change ; un passage complet de secours |
| GitHub Actions | `.github/workflows/reminders.yml` | `*/15 * * * *` demandé, non garanti | `/api/cron/reminders?source=github`, puis `/api/cron/netticket` |
| Chaîne interne | `app/api/cron/reminders/route.ts` | à chaque réveil | posts programmés, rythme de contenu, veille (dimanche), pilote (à partir de 07:00), santé et cycle (une fois par heure, par bail) |

Écriture du cycle : lundi à partir de 06:00 UTC. Pilote : à partir de 07:00 UTC, une fois par jour.

Pour vérifier :
1. Vercel, variables d'environnement : `CRON_SECRET` présent en production.
2. GitHub, Settings › Secrets and variables › Actions : `CRON_SECRET` (même valeur) et, facultatif, `APP_URL`.
3. GitHub, onglet Actions, workflow `reminders` : regarder la fréquence réelle des exécutions planifiées, pas seulement leur succès.
4. Admin › Santé : la carte « Réveil automatique » signale un réveil GitHub manquant.
5. Admin › Tour de contrôle : interrupteurs `cycle`, `pilot`, `autoPublish`, `scheduledPosts` et arrêt général ; Admin › Cycle et Admin › Pilote : mode Essai ou Actif. La matrice complète est dans `audit-p0-2-p0-3.md` §1.

Durées maximales : `reminders` 60 s ; `cycle`, `pilot`, `posts` 300 s, appelés par `after()` depuis `reminders`.

## Dépendances externes

- Fiabilité du réveil : GitHub n'assure pas la fréquence d'un workflow planifié, et Vercel Hobby ne permet qu'un cron quotidien. Une vraie cadence de 15 minutes demande Vercel Pro ou un ordonnanceur externe authentifié par `CRON_SECRET`.
- Anthropic (cycle, pilote), OpenAI (rédaction), MiniMax (visuels, voix), Resend (e-mails), Stripe, Netticket (coupé dans le code), LinkedIn et Meta (publication), Google Calendar (rendez-vous) : clés et connexions à vérifier par le propriétaire. Leur présence n'a pas été lue.

## Écarts et risques constatés

- **Les déploiements de prévisualisation appliquaient les migrations et le seed à la base de production** (même `DATABASE_URL`, `buildCommand` avec `pnpm db:deploy && pnpm db:seed`). Corrigé dans le code et dans la configuration : les prévisualisations ont leur propre base (voir « Isolation des prévisualisations »). Ce lot n'ajoute aucune migration.
- `reminders` (60 s) lance les fonctions longues par `after()` ; leur exécution complète après la fin de l'appelant repose sur le comportement de Vercel et reste à confirmer en production.
- Points P0-2 restés ouverts, qui demandent une décision : plafond de fréquence des relances, marque et preuve des e-mails Bâtisseur IA, usage de `schedule_post` par les agents. Voir `audit-p0-2-p0-3.md` §4.

## Recommandation de prochaine étape

1. Donner au réveil une cadence réelle de 15 minutes (Vercel Pro ou ordonnanceur externe), puis observer une semaine de cycles et de passages du pilote.
2. Trancher les trois décisions P0-2 avant d'étendre la délégation des e-mails ou des publications.
3. Lot 2 : adaptateur qui lit les manifestes `capabilities.v1.json` et `metrics.v1.json`, sans nouvel orchestrateur ; l'ordre externe passe par la consigne du pilote ou une file de demandes existante (voir README).
