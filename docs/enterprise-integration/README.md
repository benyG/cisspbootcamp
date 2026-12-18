# Intégration EBOS — application CISSP / CC / Bâtisseur IA

Lot 1, publié le 2026-12-13. Ce dossier documente les **contrats réels** de cette application pour le pilotage fédéré EBOS ([COMMON.md](COMMON.md), [MISSION.md](MISSION.md)). Il ne contient aucune donnée de pilotage, aucun prospect, aucun montant réel, aucun secret ni réglage de production : tous les exemples sont synthétiques (domaines `example.test`, identifiants arbitraires).

| Fichier | Contenu |
|---|---|
| [capabilities.v1.json](capabilities.v1.json) | Inventaire des capacités : 116 outils MCP regroupés par fonction, routes HTTP appelées par des tiers, modules internes, capacités absentes (`missing`) |
| [aggregate-contract.md](aggregate-contract.md), [aggregate-contract.v1.json](aggregate-contract.v1.json), [fixtures/](fixtures/) | EBOS 2D : identité « Agrégats seulement » (5 outils `ebos_*`), enveloppes MCP réelles, schémas de sortie stricts, exemples synthétiques, ordonnanceur |
| [metrics.v1.json](metrics.v1.json) | Inventaire des métriques calculées par le code : définition, unité, devise, bornes de période, source, population, exclusions, limites |
| [`tests/ebos-manifests.test.ts`](../../tests/ebos-manifests.test.ts) | Validation automatique des deux manifestes |
| [verification.md](verification.md) | Résultats techniques synthétiques du lot 1 (tests, écarts, configuration à réaliser) |

Statuts : `implemented` = le code existe ; `tested` = un test de `tests/` couvre l'outil ou la fonction qu'il appelle (le niveau, outil ou module, est précisé dans `known_limits`) ; `missing` = proposé ou absent, **pas une capacité disponible**. Rien n'est `live_verified` ici : la preuve en production se remet au propriétaire, hors dépôt public.

---

## 1. Inventaire

Une seule application Next.js (`product: "cisspbootcamp"`) sert quatre espaces de noms EBOS :

| Namespace | Ce que c'est dans le code | Entrées publiques principales |
|---|---|---|
| `cissp` | Programme `cissp` (enum `Program`), scanner d'éligibilité, appels découverte, cohortes CISSP, prix par palier `pricing_tiers`, blog `cissp` | `/`, scanner, `/rdv`, inscription, `/conseil` |
| `cc` | Programme `cc` (cours ISC² CC), mêmes parcours scanner / RDV / inscription, prix `program_prices` | page CC, inscription |
| `batisseur_formation` | Programme `ia` : cohortes Bâtisseur IA, journées (`IaDay`), diagnostic d'automatisation (`IaDiagnostic`), blog `ia`, domaine dédié `NEXT_PUBLIC_IA_DOMAIN` | `/ia`, `/ia/rdv`, diagnostic |
| `batisseur_entreprises` | Demandes `EnterpriseRequest`, catalogue de marches (`SiteSetting enterprise_offer`), propositions, acomptes `CE-` | `/ia/entreprises`, pages client par jeton |

Les devis de formation d'équipe (`QuoteRequest`, formulaire `/entreprises`, certification `cissp`, `cc`, `ia` ou « à définir ») relèvent de `cissp`, `cc` ou `batisseur_formation` ; les demandes de projet Bâtisseur IA Entreprises (automatisation dans l'entreprise) de `batisseur_entreprises`. Les deux sont lues dans une même boîte (`lib/company-requests.ts`) mais restent deux enregistrements distincts.

Dans les manifestes, `capability_id` et `metric_id` commencent par le namespace concerné ; le préfixe `cisspbootcamp.` désigne une capacité **transverse** de l'application hôte (prise MCP, file de demandes, cycle, paiements communs), et le champ `namespaces` de chaque entrée dit quelles marques elle sert. Les marques partagent une seule base de prospects (une fiche par e-mail) : ne jamais additionner des comptes de marques comme des personnes uniques.

Transports :

- **mcp** — la prise MCP `POST /api/mcp` (JSON-RPC, Streamable HTTP sans état) : 116 outils (`lib/mcp/catalog.ts`), de niveau `read`, `write` ou `request`.
- **http** — routes appelées par un tiers : webhooks (Stripe, Netticket, ExamBoot), tâches planifiées (`/api/cron/*`), suivi du tunnel (`/api/track`), tests ExamBoot, assistant public, OAuth de la prise MCP, export comptable (session admin).
- **internal** — modules serveur (`lib/cycle`, `lib/pilot`, `lib/enterprise-server.ts`, `lib/quotes.ts`, `lib/company-requests.ts`, `lib/examboot`) : **ce ne sont pas des API distantes**.
- **none** — capacité absente.

Les routes techniques propres à l'interface (téléversements, médias signés, rappels OAuth Google/LinkedIn/Meta, rendus vidéo, plans de lecture) ne sont pas listées : elles ne sont pas destinées à un service tiers.

## 2. Démarrage local

```bash
pnpm install
cp .env.example .env.local      # puis remplir avec des valeurs de développement
pnpm db:migrate && pnpm db:seed # MySQL 8 local
pnpm dev                        # http://localhost:3000
pnpm test                       # Vitest
pnpm -s lint && pnpm -s typecheck
```

Valider seulement les manifestes (aucune base requise, valeurs factices) :

```bash
DATABASE_URL=mysql://root:root@127.0.0.1:3306/x ADMIN_EMAIL=coach@example.test \
AUTH_SECRET=ci-secret NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000 \
npx vitest run tests/ebos-manifests.test.ts
```

## 3. Authentification

| Surface | Mécanisme | Code |
|---|---|---|
| Prise MCP | OAuth 2.1 : enregistrement dynamique (`POST /api/mcp/register`, 30 par 24 h), autorisation `/admin/mcp/autoriser` derrière la connexion Google de l'admin (seul `ADMIN_EMAIL`), PKCE S256, `POST /api/mcp/token` ; accès 1 h, renouvellement 30 j à usage unique (réutilisation = client révoqué). Métadonnées : `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`. | `lib/mcp/oauth.ts`, `lib/mcp/oauth-server.ts` |
| Missions EBOS | Identité séparée, portée `ebos_missions` (« Missions EBOS seulement » sur la page d'autorisation) : dépose les missions d'un plan approuvé, relit leur état, rend son verdict, sur `/api/ebos/v1/*` uniquement ; aucun outil MCP. Aucune autre identité n'ouvre ces routes. | `lib/mcp/missions-access.ts`, `lib/ebos/missions-route.ts` |
| Mode du client MCP | Choisi par Ben à l'autorisation : **lecture seule** (ne voit et n'appelle que les outils `read`) ou **lecture et actions**. Déconnexion immédiate dans `/admin/mcp`. | `app/api/mcp/route.ts` |
| Scopes | Un seul scope OAuth annoncé : `admin` (les deux identités d'EBOS reçoivent `aggregate` ou `ebos_missions`). **Pas de scope par outil.** Les restrictions existent ailleurs : niveau de l'outil, mode du client, délégation par type de demande, permission « supervision des courriels » par client, scopes blog par client et par site (`blog:read`, `blog:write`, `blog:publish`, `blog:schedule`, `blog:update_published`, `blog:unpublish`, `seo:read`, `analytics:read`). | `lib/mcp/delegation.ts`, `lib/mcp/email-supervision.ts`, `lib/blog-permissions.ts` |
| Tâches planifiées | `Authorization: Bearer <CRON_SECRET>` comparé à temps constant ; 401 sinon. Vercel (quotidien, `vercel.json`) et GitHub Actions (toutes les 15 min, `.github/workflows/reminders.yml`). | `app/api/cron/*/route.ts` |
| Webhook Stripe | Signature `stripe-signature` sur le corps brut (`STRIPE_WEBHOOK_SECRET`). | `app/api/webhooks/stripe/route.ts` |
| Webhook Netticket | En-tête `verif-hash` (secret partagé) **puis revérification serveur** de la transaction avant tout `paid`. | `app/api/webhooks/netticket/route.ts` |
| Webhook ExamBoot | HMAC-SHA256 `x-webhook-signature` (`EXAMBOOT_WEBHOOK_SECRET`). | `app/api/webhooks/examboot/route.ts` |
| Admin | Auth.js, Google, un seul e-mail (`ADMIN_EMAIL`). | `auth.ts` |
| Prospects | Pas de compte : jetons signés et opaques (résultat, reprogrammation, appel Entreprises, acompte). | `lib/tokens.ts` |

Chaque appel d'outil MCP est journalisé (`actions_log`, type `mcp_call`). Le pilote automatique utilise les mêmes outils sous l'identité `pilot`.

## 4. Lecture, mutation, proposition, publication, envoi

`read_or_write` vaut `read`, `write` ou `request` ; `side_effects[].kind` distingue ce que l'appel fait réellement :

| Effet | Sens | Exemples |
|---|---|---|
| `none` | Lecture seule | `pilot_overview`, `get_lead`, `weekly_cycle`, `funnel_report` |
| `mutation` | Écrit dans la base, tout de suite, journalisé, sans contact extérieur | `update_lead`, `cohorts`, `quotes`, `enterprise_requests`, `cycle_plan`, `guardrails_safer` |
| `proposal` | Prépare une **demande** ; rien n'est fait tant qu'elle n'est pas décidée | tous les `request_*`, `edit_pending_email` |
| `publication` | Rend un contenu ou un prix public | `schedule_post` (différé), `blog_publish`, exécution de `request_linkedin_publish`, `request_site_copy_change`, `request_testimonial_publish`, `request_enterprise_catalog_update` |
| `send` | Envoie un message à un tiers | exécution de `request_email`, `request_onboarding_send`, `request_session_invitation` ; `record_call_outcome` (e-mail d'après-appel) |
| `payment_state` | Change un statut de paiement | webhooks Stripe et Netticket ; exécution de `request_payment_confirmation`, `request_direct_registration`, `request_enterprise_deposit_confirmation` (plafond « Ben ») |

**Une demande préparée n'est pas un e-mail envoyé, ni un post publié.** La chaîne est : demande (`pending`) → décision (Ben dans Admin › Prise MCP › Demandes, ou délégation : validateur / agent) → exécution par le même code que le bouton de l'admin (`running` → `done` ou `failed`) → preuve (`result`, `actions_log`). Une demande expire après 7 jours.

- **Délégation** (`lib/mcp/delegation.ts`) : pour chaque type, `ben`, `checked` (agent validateur) ou `agent`, plafonné par `KIND_POLICY` (argent et garde-fous : toujours Ben ; irréversible ou public : au plus `checked`) ; plafond quotidien de décisions sans Ben ; l'arrêt général renvoie tout à Ben. Les plafonds de chaque type figurent dans `request_kinds` des capacités.
- **Amender sa propre demande** : tout outil `request_*` accepte `replaces: <n°>` ; même numéro, mêmes contrôles, nouvelle expiration, Ben voit la révision (`lib/mcp/requests.ts#reviseRequest`).
- **Supervision des courriels** : `get_pending_email` et `edit_pending_email` existent ; permission accordée par Ben par client, `expectedVersion` obligatoire, destinataire et type immuables, consentement revérifié, liens de rendez-vous contrôlés, validation humaine rendue obligatoire.

## 5. Découverte MCP

```bash
# 1. Sans jeton : 401 avec WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource"
curl -i -X POST https://app.example.test/api/mcp -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}'

# 2. Après OAuth (jeton factice ci-dessous) : liste des outils et de leurs schémas d'entrée JSON
curl -s -X POST https://app.example.test/api/mcp \
  -H 'Authorization: Bearer <jeton-d-acces>' -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

Dans Claude Code : `claude mcp add --transport http cisspbootcamp https://app.example.test/api/mcp` (remplacer par l'adresse réelle du site). `tools/list` donne pour chaque outil `inputSchema` (JSON Schema généré depuis Zod) et `annotations.readOnlyHint`. Les outils `request` y reçoivent en plus la propriété `replaces`. Le résultat est du JSON dans un bloc texte, et les manifestes renvoient au code (`fichier#outil`). Exception : les outils `ebos_*` de l'identité agrégée publient un `outputSchema` et renvoient aussi `structuredContent` (voir [aggregate-contract.md](aggregate-contract.md)).

Exemple synthétique d'appel à une demande et de sa réponse :

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"request_email","arguments":{"type":"followup","leadId":101,"subject":"Votre analyse CISSP","text":"Bonjour, voici la suite proposée après votre analyse. Lien de désinscription ajouté automatiquement."}}}
```

```json
{"demande":42,"statut":"en attente de validation par Ben","aValider":"https://app.example.test/admin/mcp/demandes","rappel":"Rien n'est fait tant que Ben n'a pas cliqué « Valider »."}
```

## 6. Pipeline B2B

| Étape | Bâtisseur IA Entreprises (`batisseur_entreprises`) | Devis de formation d'équipe CISSP / CC / Bâtisseur IA (`cissp`, `cc`, `batisseur_formation`) |
|---|---|---|
| Demande | Formulaire `/ia/entreprises`, consentement horodaté → `lib/enterprise-server.ts#createRequest` (fiche prospect, `EnterpriseRequest` statut `new`, événement `enterprise_request`, e-mail à Ben) | Formulaire `/entreprises`, consentement horodaté → `lib/quotes.ts#submitQuote` (`QuoteRequest` statut `new`, e-mail à Ben, accusé de réception au demandeur) |
| Qualification | Admin › Entreprises (`/admin/entreprises/[id]`), boîte commune `/admin/demandes` ; MCP `company_requests` (lecture), `enterprise_requests` action `update` | Admin › Devis ; MCP `quotes` action `update` |
| Rendez-vous | Appel de cadrage de 30 min par jeton `/ia/entreprises/appel/[token]` (`bookEnterpriseCall`, `BookingKind enterprise`, statut `call`) | **Absent** (capacité `cissp.quotes.scoping_call`, `missing`) |
| Devis | Proposition `proposalSchema`, numéro `DEV-` (`saveProposal`, statut `proposal`) ; MCP `enterprise_requests` `save_proposal` ; totaux `proposalTotals` (centimes) | Offre `lib/offer.ts` (numéro `DEV-`, USD entiers), PDF imprimé et envoyé par Ben ; MCP `quotes` `save_offer` |
| Validation | Acompte fixé (`prepareDeposit`, MCP `prepare_deposit`) ; le client valide en payant `/ia/entreprises/acompte/[token]` | Statut `sent` / `won` / `lost` posé à la main ; `won` n'encaisse rien |
| Paiement | Stripe Checkout `CE-…` → webhook vérifié → `markDepositPaid` (statut `won`, reçu, événement `enterprise_won`) ; ou virement confirmé par `request_enterprise_deposit_confirmation` (Ben seul) | **Pas de paiement en ligne** (`cissp.quotes.online_payment`, `missing`) ; inscription de participants possible par `request_direct_registration` (paiement reçu hors application, Ben seul) |
| Suivi | E-mail d'accusé au client ; **solde, mensualités et livraison non suivis** (`batisseur_entreprises.balance_and_delivery`, `missing`) | Aucun suivi après `won` |

**Prix catalogue ≠ revenu.** Les prix de `pricing_tiers`, `program_prices`, `service_prices`, du catalogue Entreprises, des propositions et des offres sont des valeurs nominales (`kind: config` dans `metrics.v1.json`). Le revenu réel observé est la somme des **reçus** (`receipts.amount_usd`, un reçu par paiement vérifié : inscription, solde, conseil, acompte) — métrique `cisspbootcamp.receipts.amount_received`. `payments_overview.encaisse` ne compte que les premiers versements d'inscriptions. Aucun remboursement n'est enregistré par le code, et il n'y a pas de MRR (pas d'abonnement facturé) : `cisspbootcamp.mrr` est documenté comme non applicable, valeur `null`.

## 7. Cycle hebdomadaire et pilote : interfaces existantes

- **Cadre stratégique** (`lib/cycle/rules.ts#strategySchema`, `SiteSetting strategy`) : objectifs, contraintes, priorités, heures de Ben par semaine. Réglé dans Admin › Cycle uniquement. Le budget publicitaire de la semaine vient des budgets de campagne des cohortes.
- **Cycle de la semaine** (`lib/cycle/server.ts`, table `weekly_cycles`, une ligne par lundi UTC) : Claude écrit objectifs (au plus 5, sur les métriques `METRICS`), stratégie, communication et plan daté ; le code ajoute les objectifs de courbe des cohortes ; mesure quotidienne (`lib/cycle/measure.ts`) ; revue quotidienne, publication autonome éventuelle, bilan et mémoire en fin de semaine. Modes `off`, `trial`, `on`. Lecture : MCP `weekly_cycle` ; compte rendu d'exécution : MCP `cycle_plan`.
- **Pilote automatique** (`lib/pilot/*`, table `pilot_runs`) : un passage par jour UTC, mode `off` / `trial` / `on`, consigne libre (`brief`) réglée dans Admin › Pilote ; il appelle les outils MCP permis par son mode, au plus 24 appels d'outil, et prépare des demandes que la délégation décide. Lecture : MCP `pilot_runs`.
- **File de demandes MCP** (`mcp_requests`) : le seul point d'entrée d'un effet sensible, avec délégation, plafond quotidien et arrêt général.

## 8. Ordre externe → cycle local (proposition, capacité `missing`)

Capacité : `cisspbootcamp.cycle.external_order_intake` — **n'existe pas**. Aujourd'hui aucun outil ni endpoint ne modifie depuis l'extérieur le cadre stratégique, les objectifs de la semaine ou la consigne du pilote. La proposition ci-dessous réutilise l'existant, **sans nouvel orchestrateur** : le cycle reste le seul planificateur, le pilote le seul exécutant automatique, la file de demandes le seul passage des effets.

Correspondance d'un ordre (objectif, échéance, segment, budget, action autorisée, preuve attendue) :

| Champ de l'ordre | Interface existante réutilisée |
|---|---|
| objectif + cible | Une métrique de `METRICS` (`analyses`, `diagnostics`, `calls`, `paid`, `visitors`, `posts`, `cohort_paid`) et une cible entière ; à défaut, texte ajouté aux `priorities` du cadre (2 000 caractères au plus pour les objectifs, 1 000 pour les priorités) |
| échéance (`due_at`) | Semaine(s) `cycleWeekKey(due_at)` ; un ordre reçu en cours de semaine s'applique au prochain cycle, sauf régénération décidée par Ben dans Admin › Cycle |
| segment | Namespace → audience du plan (`cert` pour cissp/cc, `ia` pour batisseur_*) et, si utile, une cohorte (`cohortId`) ; jamais d'identifiant personnel |
| budget | Plafond, jamais une dépense : budget de campagne des cohortes et budget IA mensuel des garde-fous ; l'ordre ne peut que les **baisser** sans Ben |
| action autorisée | `observe` = pilote/cycle en `trial` ; `draft` = cycle `on` (brouillons, rien n'est publié) ; `request` = demandes MCP soumises à la délégation existante |
| preuve attendue | `weekly_cycles.measurements` (comptes datés), statuts des actions du plan, `mcp_requests` (`pending/running/done/failed/rejected/expired` + `result`), `actions_log` |

Déroulé proposé :

1. L'émetteur (identité de service distincte, autorisée par Ben) dépose l'ordre comme **nouvelle demande MCP** d'un type `cycle_order` plafonné à `ben` ; `idempotency_key` est gardé dans la charge utile et une seconde demande avec la même clé est refusée.
2. Ben valide : l'exécution enrichit le cadre (`saveStrategy`) ou la consigne du pilote, rien d'autre. **L'ordre ne crée aucune action** : les actions naissent du plan du cycle suivant, qui porte déjà ses statuts (`planned`, `drafted`, `requested`, `done`, `waiting_ben`, `skipped`, `failed`). C'est ce qui empêche le doublon : une même action ne peut venir que du plan, et chaque effet passe une fois par la file.
3. Correspondance avec les états de COMMON.md : `assigned` = demande en attente ; `in_progress` = cycle actif qui porte l'objectif ; `done` / `failed` = bilan de fin de semaine ; effets externes : `proposed` = `pending`, `approved` = `running`, `executed` = `done`, `rejected` = `rejected`, `failed` = `failed`. Un effet incertain (délai dépassé chez un fournisseur) n'a pas d'état dédié aujourd'hui : à réconcilier avant tout nouvel essai.
4. Retour de preuve : lecture de `weekly_cycle` et `list_requests` par le même client, ou un futur snapshot normalisé (`cisspbootcamp.metrics.snapshot`, `missing`).

Ce qui manque pour la réaliser : le type de demande `cycle_order` et son exécuteur, une identité de service dédiée (le seul scope OAuth est `admin`), la règle d'application en cours de semaine, l'export de preuve normalisé.

## 9. ExamBoot

Cette application n'accède jamais à la base d'ExamBoot. Elle utilise uniquement :

- l'**API documentée** d'ExamBoot, serveur à serveur, avec une clé de plateforme (`EXAMBOOT_API_KEY`, `EXAMBOOT_BASE_URL`, `EXAMBOOT_CISSP_ID`) : tests d'entraînement (`lib/examboot/client.ts`, `lib/examboot/service.ts`) et évaluations de cohorte par domaine (`lib/examboot/v1.ts`, `lib/evaluations-server.ts`, outil `request_evaluation`) ;
- le **webhook** signé `POST /api/webhooks/examboot` pour les scores.

Limite : une seule identité de service (la clé de plateforme), pas d'identité par participant chez ExamBoot. La fonction est désactivée sans clé.

## 10. Limites et écarts constatés

- `set_playbook_mode` est un outil `write` : un client « lecture et actions » peut passer un playbook en `on` (il enverra seul des messages, dans les garde-fous) sans demande, alors que rallumer une automatisation des garde-fous exige `request_guardrails_change` (Ben seul). À arbitrer (P0-2).
- `record_call_outcome` (`write`) envoie l'e-mail d'après-appel pour `registered` et `to_follow_up`, sans demande. Il est exclu du pilote automatique.
- `schedule_post` (`write`) programme une publication qui partira sans autre validation ; c'est voulu (« ne programmer que ce que Ben a relu »).
- Aucune métrique n'exclut les comptes de l'administrateur ou de test.
- `/api/track` n'a pas de limite de débit ; les événements qui prouvent un paiement ou une réservation sont refusés depuis le navigateur.
- Le statut `refunded` existe dans le schéma mais n'est posé par aucun code.
- Unités : centimes USD partout, sauf les offres de devis CISSP/CC (USD entiers) et la dépense IA (USD décimal).
- Montant Netticket : valeur USD du palier (ticket vendu en XAF), pas un montant converti reçu.
- Auteur d'une demande : identifiant OAuth du client (ou `pilot`), enregistré avec la demande ; le nom n'est qu'un libellé. Les libellés `createdBy` des animations restent des noms (voir `verification.md`, « Identité des agents »).
- Les prévisualisations Vercel ont leur propre base : elles n'appliquent migrations et seed qu'à elle, et ne touchent plus la base de production. Elles partagent encore les clés des services externes.
- L'exécution durable du cycle et du pilote (verrou, reprise, rapport incomplet) est traitée par le lot P0-1, hors de ce dossier.

## 11. Vérification extérieure

Sans accès à la base ni aux secrets :

1. `GET /.well-known/oauth-protected-resource` et `GET /.well-known/oauth-authorization-server` répondent avec `scopes_supported: ["admin"]` et les adresses `/api/mcp`, `/api/mcp/token`, `/api/mcp/register`.
2. `POST /api/mcp` sans jeton → 401 avec `WWW-Authenticate: Bearer resource_metadata=…` ; `GET /api/mcp` → 405.
3. `GET /api/cron/reminders` sans en-tête → 401.
4. `POST /api/webhooks/stripe` sans signature → 400 ; `POST /api/webhooks/netticket` sans `verif-hash` → 401 ; `POST /api/webhooks/examboot` sans signature → 401.
5. `POST /api/track` avec `{"name":"paid"}` → 400 (événement serveur refusé au navigateur).
6. Avec un client MCP autorisé en **lecture seule** par le propriétaire : `tools/list` ne renvoie que des outils `read` (la liste doit correspondre aux `tool_name`/`related_tools` de `read_or_write: "read"`), et un appel à un outil `write` répond « Outil inconnu ».
7. Comparer `tools/list` (116 outils attendus) au manifeste : le test `tests/ebos-manifests.test.ts` garantit que chaque outil du catalogue figure dans une capacité.

Les résultats d'une vérification sur la production (identités, journaux, montants) se remettent au propriétaire en privé.

## 12. Configuration manuelle

Noms des variables seulement (valeurs : jamais dans Git ; modèle dans `.env.example`) :

| Domaine | Variables |
|---|---|
| Base et admin | `DATABASE_URL` (une valeur par portée : Production, et Preview vers une base distincte), `PREVIEW_DATABASE_ISOLATED` (Preview seulement, `1` une fois la base distincte en place), `ADMIN_EMAIL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTH_TRUST_HOST`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_IA_DOMAIN` |
| Tâches planifiées | `CRON_SECRET` (Vercel et secret GitHub Actions du même nom ; `APP_URL` facultatif côté GitHub) |
| Paiement | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NETTICKET_API_KEY`, `NETTICKET_EVENT_REFERENCE`, `NETTICKET_WEBHOOK_SECRET`, `NETTICKET_FALLBACK_URL` |
| E-mail et agenda | `RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_TOKEN_ENCRYPTION_KEY` |
| IA | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `MINIMAX_API_KEY` |
| ExamBoot | `EXAMBOOT_API_KEY`, `EXAMBOOT_BASE_URL` (facultatif), `EXAMBOOT_CISSP_ID`, `EXAMBOOT_WEBHOOK_SECRET` |
| Réseaux et médias | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `META_APP_ID`, `META_APP_SECRET`, `BLOB_READ_WRITE_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_TOKEN`, `GITHUB_RENDER_TOKEN` |

Réglages dans l'admin (aucun par variable d'environnement) : clients MCP et leur mode (`/admin/mcp`), délégation et plafond quotidien (`/admin/mcp/delegation`), supervision des courriels, scopes blog (`/admin/mcp/blog`), garde-fous et arrêt général (`/admin/garde-fous`), mode et cadre du cycle (`/admin/cycle`), mode et consigne du pilote (`/admin/pilote`). Procédures détaillées : [docs/MCP.md](../MCP.md), [docs/NETTICKET.md](../NETTICKET.md), [docs/SETUP-GOOGLE.md](../SETUP-GOOGLE.md), [docs/SETUP-META.md](../SETUP-META.md).

## 13. Liens vers le code et les tests

- Prise MCP : `app/api/mcp/route.ts`, `lib/mcp/protocol.ts`, `lib/mcp/catalog.ts`, `lib/mcp/tools*.ts`, `lib/mcp/requests.ts`, `lib/mcp/request-kinds/`, `lib/mcp/delegation*.ts`, `lib/mcp/email-supervision.ts` — tests `tests/mcp*.test.ts`.
- Cycle et pilote : `lib/cycle/`, `lib/pilot/`, `app/api/cron/cycle`, `app/api/cron/pilot` — tests `tests/cycle-*.test.ts`, `tests/pilot.test.ts`.
- Paiements : `app/api/webhooks/*`, `lib/payments/`, `lib/registration.ts`, `lib/admin-records*.ts` — tests `tests/stripe.test.ts`, `tests/webhook-balance.test.ts`, `tests/netticket.test.ts`, `tests/receipt.test.ts`.
- B2B : `lib/company-requests.ts`, `lib/enterprise*.ts`, `lib/quotes.ts`, `lib/offer.ts` — tests `tests/company-requests.test.ts`, `tests/enterprise.test.ts`, `tests/quotes.test.ts`, `tests/offer.test.ts`, `tests/mcp-offers.test.ts`.
- Tunnel et attribution : `lib/tracking/`, `lib/marketing/attribution.ts`, `docs/CONVERSION.md` — tests `tests/tracking.test.ts`, `tests/attribution.test.ts`.
- ExamBoot : `lib/examboot/`, `lib/evaluations-server.ts` — tests `tests/examboot.test.ts`, `tests/evaluations.test.ts`.
