# Délégation à quatre niveaux et validation par Ben

Spécification d'évolution, 16 décembre 2026. **Révisée le 17 décembre 2026** après la revue de sécurité de #198 : la validation par code TOTP relayé par l'agent est retirée et remplacée par la validation sur lien (§3). Les sections 1, 2 et 4 restent valables ; §3, §6 et §7 décrivent la version en service.
Fichiers concernés : `lib/mcp/delegation.ts`, `lib/mcp/delegation-server.ts`,
`lib/mcp/prepare.ts`, `lib/mcp/requests.ts`, `lib/mcp/tools-request.ts`,
`app/admin/mcp/actions.ts`, la page Admin › Prise MCP › Délégation et
Demandes, `prisma/schema.prisma`, `tests/mcp-delegation.test.ts`, `docs/MCP.md`.

## 1. Le besoin, dans les mots de Ben

Le 16 décembre, Ben a demandé à Claude de valider le tarif de lancement CISSP
de février (demande n°16). Claude ne pouvait pas : il fallait encore aller dans
l'admin cliquer « Valider ». Ben veut que l'agent lui demande son accord dans la
conversation et que, dès son oui, l'agent applique lui-même. Il a décrit quatre
niveaux (propos dictés pendant un appel) :

1. l'agent fait tout seul ;
2. l'agent fait, un autre agent valide ;
3. l'agent prépare, Ben valide, et l'agent applique lui-même ;
4. l'agent prépare, mais c'est Ben qui termine l'opération.

Les demandes qui touchent à l'argent et celles qui contactent des personnes
passent au minimum par le niveau 3. Les autres peuvent être décidées par les
agents.

## 2. Les quatre niveaux

| Niveau | Clé stockée | Libellé admin | Ce qui se passe |
|---|---|---|---|
| 1 | `agent` (existe) | Agent seul | Exécuté dès la demande, journalisé. |
| 2 | `checked` (existe) | Agent avec contrôle | L'agent validateur (`lib/mcp/validator.ts`) relit ; s'il approuve, c'est exécuté, sinon la demande attend Ben avec sa remarque. |
| 3 | `ben_chat` (nouveau) | Avec mon oui | La demande attend Ben. L'agent la lui présente avec `request_approval` et lui donne un lien ; Ben lit le texte exact sur sa page d'admin et dit oui d'un clic ; l'exécution suit. Ben peut aussi toujours cliquer « Valider » dans Demandes. Désactivé tant que Ben ne l'active pas. |
| 4 | `ben` (existe) | Moi seul | La demande attend le clic de Ben dans Admin › Prise MCP › Demandes. Aucun code ne l'approuve. |

Ordre, du plus surveillé au plus autonome : `ben` (0) < `ben_chat` (1) <
`checked` (2) < `agent` (3). Mettre à jour `LEVELS`, `RANK`, `LEVEL_LABEL`,
`LEVEL_HINT`. Le plafond d'un type (`KIND_POLICY[kind].max`) reste « le niveau le
plus autonome autorisé » ; `chosenLevel` et `allowedLevels` gardent leur logique
avec le nouveau rang. Valeur par défaut d'un type non réglé : `ben` (inchangé).

## 3. Validation sur lien (révision du 17/12)

### 3.1 Pourquoi le code TOTP relayé est retiré

La revue de sécurité de #198 a relevé que :
- le code à 6 chiffres transmis à l'agent était **générique** : rien ne le liait aux demandes réellement présentées à Ben ;
- versions (`revisions`), empreintes (`summarySha`) et réponse de Ben (`benWords`) venaient **du même client** que le code ;
- un agent qui détient un code valide pouvait donc faire exécuter d'autres demandes au niveau « Avec mon oui » dans la même fenêtre de 30 secondes.

Le code n'est plus jamais transmis à un agent. Le secret TOTP éventuellement enrôlé est supprimé par la migration `20261217090000_mcp_approval_challenges`.

### 3.2 Le circuit

1. **Présenter.** L'agent appelle `request_approval { requests: [{ id, revisions, summarySha }] }` (1 à 5 demandes). Le serveur vérifie, pour chaque demande, qu'elle est :
   - en attente et non expirée ;
   - à la version et au résumé présentés ;
   - au niveau « Avec mon oui » ;
   - non supervisée.

   Sinon rien n'est ouvert. Il enregistre une validation (`mcp_approval_challenges`) : référence aléatoire de 24 caractères, numéros, types, versions, empreintes, empreinte commune `digest`, expiration à 30 minutes. Il renvoie le lien `/admin/mcp/validation/<réf>`.
2. **Décider.** Ben ouvre le lien. La page est derrière sa connexion Google, comme toute l'admin : la référence n'est pas une autorisation. Il y lit chaque demande **telle qu'elle est maintenant**, puis valide ou refuse. Son oui ne s'exécute que si :
   - la page affichait cette validation (même `digest`) ;
   - la validation est ouverte et non expirée ;
   - la validation sur lien est active et l'arrêt général n'est pas en place ;
   - chaque demande est encore la version présentée. Si l'une a changé, rien ne s'exécute et la validation est close.
3. **Une seule fois.** La validation est réservée par une mise à jour conditionnelle (ouverte, non expirée, même `digest`) : deux onglets, deux clics ou un rejeu n'exécutent rien deux fois. Chaque demande passe ensuite par `decideRequest`, qui la réserve sur sa version **et son texte exact**.
4. **Retour à l'agent.** `approval_status` donne l'issue : en attente, validée (résultat de chaque demande et reçu `rcpt_…`), refusée, annulée ou expirée. Le reçu est un HMAC du serveur ; c'est une référence, pas une autorisation : aucun outil ne l'accepte. `cancel: true` retire une validation encore ouverte.

### 3.3 Révocation et arrêt d'urgence

- « Désactiver » (Délégation) révoque toutes les validations ouvertes. « Tout révoquer » fait de même sans désactiver.
- L'arrêt général des garde-fous révoque les validations ouvertes et en empêche de nouvelles. Ben valide alors demande par demande dans Demandes.

### 3.4 Sémantique d'un lot

Valider plusieurs demandes ensemble est une **prévalidation**, pas une transaction : chacune s'exécute seule, dans l'ordre, et garde son résultat. Un e-mail parti ne se rattrape pas si la demande suivante échoue. La page de Ben et la réponse à l'agent le disent.

### 3.5 Traçabilité et journaux

- `mcp_requests.approved_via` = `owner`, `approval_client_id` (l'application qui a présenté), `approval_summary_sha`. `approval_words` n'est plus rempli.
- Journal : `mcp_approval_opened`, `mcp_request_approved_by_owner`, `mcp_approval_refused`, `mcp_approval_enabled`, `mcp_approval_disabled`.
- Aucun code ni secret n'existe dans ce circuit : aucun ne peut se retrouver dans un journal, une réponse d'outil ou la télémétrie.
- La file d'actions et le bulletin du matin signalent les validations ouvertes.

### 3.6 Ce que renvoie `prepare()` au niveau 3

`statut: "attend le oui de Ben"`, `aLireABen`, `revisions`, `summarySha`, `rappel` (« présentez-la avec request_approval… ne demandez jamais de code »), `aValider`. `list_requests` donne aussi `niveau`, `revisions` et `summarySha` de chaque demande en attente.

## 4. Classement des types

Plafonds proposés. « Plafond » = niveau le plus autonome que Ben peut choisir.
Les types marqués ⚠ étaient ceux dont la catégorie n'était pas évidente ; Ben
a tranché le 16 décembre (section 5), et les tableaux ci-dessous en tiennent compte.

### 4.1 Argent (plafond niveau 3, ou niveau 4)

| Type | Libellé | Plafond actuel | Plafond proposé |
|---|---|---|---|
| `payment` | Confirmer un paiement | ben | **4** (inchangé, réponse 1) |
| `registration` | Inscription directe (place payée) | ben | **4** (inchangé, réponse 1) |
| `offers_deposit_confirm` | Confirmer un acompte entreprise | ben | **4** (inchangé, réponse 1) |
| `ops_guardrails` | Garde-fous à desserrer (dont budget IA) | ben | **4** (inchangé) |
| `price` | Changement de prix | checked | **3** |
| `cohorts_campaign_launch_price` | Tarif de lancement d'une cohorte | checked | **3** |
| `ops_tier_update` | Palier de prix (pays, montant, Netticket) | checked | **3** |
| `ops_program_price_update` | Prix d'un programme | checked | **3** |
| `offers_service_update` | Service de conseil : activation ou prix | checked | **3** |
| `offers_promo_code` (nouveau) | Créer ou activer un code promo | — (outil direct) | **3** (réponse 7) |

Codes promo (réponse 7) : l'outil `promo_codes` (codes partenaires et de
parrainage jusqu'à 50 %, activation) s'appliquait tout de suite, sans demande.
Créer un code partenaire, créer les codes de parrainage ou activer un code
devient le type de demande `offers_promo_code`, plafond 3. Désactiver un code
reste immédiat : ce qui resserre agit directement (docs/MCP.md). `ad_campaigns` ne fait que déclarer une
campagne et noter une dépense lue ailleurs (aucun argent ne bouge) : reste
`write`. `seat_hold` (place gardée 48 h) : reste `write`.

### 4.2 Contact avec des personnes (plafond niveau 3)

| Type | Qui est contacté | Plafond actuel | Plafond proposé |
|---|---|---|---|
| `email` | Un prospect, par e-mail | agent | **3** |
| `diagnosis` | Un prospect (son analyse) | agent | **3** |
| `catch_up` | Les inscrits d'une cohorte (rattrapage) | agent | **3** |
| `cohort_send` | Les inscrits d'une cohorte | agent | **3** |
| `cohorts_session_send` | Les inscrits (invitation Google) | agent | **3** |
| `cohorts_session_move` | Chaque invité (Google le prévient) | agent | **3** |
| `cohorts_session_reissue` | Les inscrits (nouvelle invitation) | agent | **3** |
| `cohorts_session_resend` | Un inscrit (lien renvoyé) | agent | **3** (réponse 2) |
| `cohorts_personal_invite` | Un inscrit (lien de calendrier) | agent | **3** |
| `cohorts_personal_confirm` | Un inscrit (invitations Google) | agent | **3** |
| `cohorts_personal_refuse` | Un inscrit (refus) | agent | **3** |
| `cohorts_evaluation_create` | Des inscrits (évaluation ExamBoot) | agent | **3** |
| `cohorts_evaluation_resend` | Un inscrit (lien renvoyé) | agent | **3** (réponse 2) |
| `cohorts_ia_day_invite` | Les inscrits Bâtisseur IA | agent | **3** |
| `cohorts_replay_publish` | Les participants (e-mail) | agent | **3** |
| `cohorts_replay_reopen` | Un participant (e-mail) | agent | **3** |
| `cohorts_replay_refuse_reopen` | Un participant (e-mail) | agent | **3** |
| `offers_onboarding_send` | Un inscrit (documents) | agent | **3** |
| `content_brand_delivery` | Une autre marque (livraison) | checked | **3** |
| `linkedin` | Le public (post LinkedIn) | checked | **3** (réponse 3) |

### 4.3 Décidés par les agents (niveaux 1 ou 2), sauf mention

| Type | Plafond actuel = proposé |
|---|---|
| `deletion` (prospect ou cohorte) | **3** (réponse 6 : irréversible) |
| `offers_deletion` | 2 |
| `content_post_delete` | 2 |
| `content_document_delete` | 2 |
| `content_document_activate` | 1 |
| `cohorts_replay_delete`, `cohorts_replay_remove_video`, `cohorts_replay_remove_lab` | 2 |
| `cohorts_ia_dates_open` | 2 (réponse 5) |
| `cohorts_ia_day_update` | 2 ; **3** quand la date a déjà des inscrits et que la demande change son heure ou la ferme (réponse 5) |
| `cohorts_ia_day_delete` | 2 (une date avec des inscrits est déjà refusée par le code) |
| `content_site_section`, `content_site_reset` | 2 (réponse 3) |
| `offers_catalog_update` | 2 (réponse 3) |
| `offers_testimonial_save` | 2 (réponse 3) |
| `content_template_update` | 2 (réponse 4) |
| `ops_business` (identité sur les reçus) | **3** (réponse 8) |
| `ops_deadline_delete` | 1 |
| `ops_availability_add` | 1 |
| `ops_calendar_update` | 2 |
| `ops_retention_purge` | 4 (inchangé : suppression de masse) |

### 4.4 Ce que deviennent les réglages actuels

`chosenLevel` plafonne déjà à la lecture : un réglage stocké plus autonome que
le nouveau plafond descend au plafond. Avec la délégation lue le 16 décembre
2026, ces types passent au niveau 3 : `linkedin`, `cohort_send`,
`cohorts_session_send`, `cohorts_session_move`, `cohorts_session_resend`,
`cohorts_session_reissue`, `cohorts_personal_invite`,
`cohorts_evaluation_create`, `cohorts_evaluation_resend`,
`cohorts_ia_day_invite`, `cohorts_replay_publish`, `offers_onboarding_send`,
ainsi que `deletion` et `ops_business` s'ils étaient réglés au-dessus du niveau 3
(réponses 6 et 8).
Les autres types restent où Ben les a mis. Les types financiers aujourd'hui à
`ben` (dont le tarif de lancement) restent à `ben` jusqu'à ce que Ben choisisse
« Avec mon oui ».

Au premier chargement après le déploiement : réécrire la délégation plafonnée,
journaliser `mcp_delegation_saved` avec avant et après, et afficher sur la page
Délégation la liste des types descendus au niveau 3.

## 5. Questions pour Ben avant l'implémentation, et ses réponses (16 décembre 2026)

1. **Confirmations d'argent reçu** (`payment`, `registration`,
   `offers_deposit_confirm`) : rester au niveau 4 (clic admin, conforme à la
   règle « payé » de CLAUDE.md), ou autoriser le niveau 3 (ton code compte
   comme ta confirmation) ? Proposition : niveau 4.
   **Réponse : niveau 4.** Aucun code ne confirme de l'argent reçu ; le clic
   dans l'admin reste la seule confirmation manuelle.
2. **Renvois de lien** (`cohorts_session_resend`, `cohorts_evaluation_resend`) :
   même message renvoyé à quelqu'un qui l'a déjà reçu. Niveau 3, ou garder
   le niveau 2 ?
   **Réponse : niveau 3.**
3. **Publications publiques sans destinataire** (`linkedin`,
   `content_site_section`, `content_site_reset`, `offers_catalog_update`,
   `offers_testimonial_save`) : comptent-elles comme « communication avec des
   personnes » ? Proposition : `linkedin` au niveau 3, le reste au niveau 2.
   **Réponse : `linkedin` au niveau 3, le reste au niveau 2.**
4. **Gabarits de message** (`content_template_update`) : ne contacte personne
   sur le moment, mais change tous les messages futurs. Niveau 2 ou 3 ?
   **Réponse : niveau 2.**
5. **Dates Bâtisseur IA** (`cohorts_ia_dates_open`, `cohorts_ia_day_update`,
   `cohorts_ia_day_delete`) : le code lu ne prévient personne directement ;
   faut-il bloquer la suppression ou la modification d'une date qui a déjà des
   inscrits ?
   Constat du code : supprimer une date qui a des inscrits, changer sa journée
   ou baisser sa capacité sous le nombre d'inscrits est déjà refusé. Restait :
   changer l'heure ou fermer une date qui a des inscrits, sans les prévenir.
   **Réponse : niveau 3 dans ce cas précis** (date avec inscrits, heure changée
   ou date fermée) ; sans inscrits, niveau 2.
6. **Suppression d'un prospect ou d'une cohorte** (`deletion`) : irréversible ;
   rester au niveau 2 ou passer au niveau 3 ?
   **Réponse : niveau 3.**
7. **Codes promo** : passer `promo_codes` en demande au niveau 3 (proposé) ?
   **Réponse : oui, niveau 3** (création et activation ; la désactivation
   reste immédiate).
8. **Identité sur les reçus** (`ops_business`) : niveau 2 ou 3 ?
   **Réponse : niveau 3.**

## 6. Tests

`tests/mcp-owner-approval.test.ts` couvre :
- la validation désactivée ;
- les identités lecture seule et agrégats ;
- l'arrêt général ;
- la liaison aux versions et empreintes, et une demande périmée ou supervisée, qui n'ouvre rien ;
- l'absence de tout code dans les outils et le journal ;
- l'exécution liée à la version et au texte exact, une seule fois ;
- trois clics simultanés, qui donnent une seule exécution ;
- une demande modifiée après sa présentation ;
- l'expiration, le refus, la révocation, la désactivation et l'arrêt d'urgence ;
- la sémantique de lot ;
- le reçu opaque, lisible seulement par l'application qui a présenté.

`tests/mcp-request.test.ts` vérifie :
- la réservation de `decideRequest` (version et texte) ;
- l'absence de ces outils pour les identités lecture seule et agrégats, et pour les agents internes ;
- la disparition de `approve_request`.

## 7. Documentation

`docs/MCP.md` (outils et section « Validation sur lien »), la consigne MCP du serveur et `docs/enterprise-integration/capabilities.v1.json` décrivent ce circuit.

## 8. Hors périmètre

- Aucune validation par un simple « oui » rapporté par un agent : seul le clic de Ben sur sa page compte.
- Aucun code transmis à un agent, par aucun canal.
- Pas de changement des niveaux 1 et 2 ni de l'agent validateur, hors
  plafonds.
