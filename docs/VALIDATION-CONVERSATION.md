# Délégation à quatre niveaux et validation par Ben dans la conversation

Spécification d'évolution, 16 décembre 2026. À implémenter par Claude Code.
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
| 3 | `ben_chat` (nouveau) | Avec mon oui | La demande attend Ben. L'agent la lui présente dans la conversation ; Ben répond oui en donnant son code à 6 chiffres ; l'agent appelle `approve_request` et l'exécution suit, sans clic. Ben peut aussi toujours cliquer « Valider » dans l'admin. |
| 4 | `ben` (existe) | Moi seul | La demande attend le clic de Ben dans Admin › Prise MCP › Demandes. Aucun code ne l'approuve. |

Ordre, du plus surveillé au plus autonome : `ben` (0) < `ben_chat` (1) <
`checked` (2) < `agent` (3). Mettre à jour `LEVELS`, `RANK`, `LEVEL_LABEL`,
`LEVEL_HINT`. Le plafond d'un type (`KIND_POLICY[kind].max`) reste « le niveau le
plus autonome autorisé » ; `chosenLevel` et `allowedLevels` gardent leur logique
avec le nouveau rang. Valeur par défaut d'un type non réglé : `ben` (inchangé).

## 3. Pourquoi un code, et pas un simple « oui »

Le site ne voit que l'appel de l'agent. Il ne peut pas distinguer « Ben a dit
oui » de « l'agent affirme que Ben a dit oui ». Un « oui » relayé ne prouve donc
rien et un agent pourrait valider à la place de Ben. Un code envoyé par e-mail
ne suffit pas non plus : les agents de Ben lisent sa boîte Gmail.

La preuve retenue est un **code TOTP à 6 chiffres** (application
d'authentification sur le téléphone de Ben, type Google Authenticator), dont le
secret n'existe que sur le serveur et sur ce téléphone. Ben le dit ou le tape
dans la conversation, l'agent le transmet. Aucun agent ne peut le produire.

> **Révision du 17/12 (revue de direction sur #198).** Un code transmis par
> l'agent est générique : il n'est pas lié cryptographiquement aux demandes
> réellement présentées à Ben, et `revisions`, `summarySha` et la réponse citée
> viennent du même client. Le code ne passe donc plus jamais par l'agent :
> l'agent demande la validation avec les seuls numéros (`request_approval`), le
> serveur fige versions et empreintes dans un challenge à usage unique, Ben lit
> les demandes et tape son code sur une page de l'admin authentifiée, l'agent
> reçoit un reçu opaque à usage unique (`approval_status`) et l'exécute
> (`approve_request`). L'arrêt général suspend ce niveau ; un lot est prévalidé
> en entier mais ses effets externes ne sont pas atomiques. Détail :
> `docs/MCP.md`, « Validation par code ». Les §3.2 et §3.3 ci-dessous décrivent
> la première version, remplacée.

### 3.1 Enrôlement (une fois, dans l'admin)

- Nouvelle section « Validation dans la conversation » sur
  Admin › Prise MCP › Délégation, accessible seulement avec la session Google
  admin (`requireAdmin`).
- « Activer » génère un secret, l'affiche une seule fois en QR code et en clair,
  et demande un premier code pour confirmer. Le secret est chiffré au repos avec
  `lib/crypto.ts` (clé tirée d'une variable d'environnement, jamais dans le
  dépôt) dans `SiteSetting` (clé `mcp-approval-totp`).
- « Réinitialiser » et « Désactiver » sont réservés à la session admin.
  Désactivé : les types au niveau 3 se comportent comme le niveau 4.
- Aucun outil MCP, aucune réponse, aucun journal ne contient le secret.
- Bibliothèque : implémentation TOTP RFC 6238 maison avec `node:crypto` (HMAC-SHA1,
  pas de 30 s, 6 chiffres), ou `otpauth` si la justification est écrite dans le
  commit (CLAUDE.md : pas de dépendance lourde sans justification).

### 3.2 Nouvel outil MCP `approve_request`

Entrée :

```ts
{
  code: string,            // 6 chiffres, donné par Ben
  requests: Array<{        // 1 à 5 demandes que Ben a approuvées ensemble
    id: number,
    revisions: number,     // la version lue à Ben
    summarySha: string,    // sha256 du résumé lu à Ben
  }>,
  benWords: string,        // la réponse de Ben, citée telle quelle (max 500 caractères)
}
```

Règles, toutes vérifiées côté serveur, dans une transaction :

1. Le client OAuth est autorisé en « lecture et actions » (pas `readOnly`, pas
   « agrégats seulement »).
2. La validation par code est activée et non verrouillée.
3. Le code est valide pour le pas courant ou le précédent (±30 s), et ce pas
   n'a jamais servi (`lastUsedStep` stocké). Un code sert une seule fois, pour
   l'ensemble des demandes listées dans l'appel.
4. Chaque demande est `pending`, non expirée, de `revisions` identique, et
   `sha256(summary) === summarySha` : seule la version lue à Ben s'exécute.
5. Le niveau choisi pour son type, au moment de l'appel, est exactement
   `ben_chat`. Une demande au niveau 4 est refusée même avec un bon code.
6. `humanReviewRequired` vrai (brouillon modifié par un superviseur) : refusé,
   reste au clic de Ben.
7. Erreur de code : compteur d'échecs. 5 échecs en 15 minutes verrouillent la
   validation par code pour 30 minutes, écrivent une entrée au Journal
   (`mcp_approval_locked`) et ajoutent une alerte dans `action_queue`.
8. Tout bon : chaque demande passe par `decideRequest(id, true, now, "ben_chat",
   revisions)`, le même chemin que le clic de Ben.

Réponse : pour chaque demande, `statut` (`exécutée` ou `échec`) et le message du
résultat, comme `prepare()` aujourd'hui.

`decideRequest` accepte le nouveau décideur `ben_chat` et le traite comme
`ben` pour la garde `humanReviewRequired` (sauf la règle 6 ci-dessus, vérifiée
avant). `autoDecidedToday` ne compte que `agent` et `validator` : une demande
approuvée par Ben ne consomme pas le plafond du jour.

L'arrêt général des garde-fous suspend les niveaux 1 et 2, pas le niveau 3 :
c'est Ben qui décide.

### 3.3 Ce que renvoie `prepare()` au niveau 3

Pour un type au niveau `ben_chat`, la demande reste `pending` et la réponse
contient :

- `statut: "attend le oui de Ben"` ;
- `aLireABen` : le résumé en une ou deux phrases, prêt à être dit à voix haute
  (montant, personnes, date) ;
- `revisions` et `summarySha`, à repasser à `approve_request` ;
- `rappel` : « Lisez ce résumé à Ben. S'il est d'accord, demandez-lui son code
  de validation à 6 chiffres et appelez approve_request. Sans code, rien n'est
  fait. Il peut aussi valider dans l'admin. »
- `aValider` : le lien de la demande dans l'admin, comme aujourd'hui.

`list_requests` expose aussi `revisions`, `summarySha` et le niveau en vigueur
pour chaque demande en attente, pour qu'un agent puisse reprendre une demande
préparée plus tôt (comme la n°16).

### 3.4 Traçabilité

Nouvelles colonnes sur `McpRequest` (migration Prisma) :

- `approvedVia` : `admin` | `code` (null tant que non approuvée par Ben) ;
- `approvalClientId` : le client OAuth qui a transmis le code ;
- `approvalSummarySha` : le sha du résumé approuvé ;
- `approvalWords` : la réponse de Ben citée par l'agent (information, pas une preuve).

`decidedBy` prend la valeur `ben_chat`, `decidedAt` l'heure. Une entrée
`ActionLog` `mcp_request_approved_by_code` reprend l'id, le client, le sha et
l'heure. Admin › Demandes affiche « Validée par Ben avec son code, via
<client>, le <date> » et le texte exact du résumé approuvé. Le clic admin
renseigne `approvedVia: "admin"`.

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

## 6. Tests à écrire (`tests/mcp-delegation.test.ts` et nouveaux)

- Rang et plafonds : `ben_chat` placé entre `ben` et `checked` ; chaque type
  enregistré a une politique ; aucun type financier ou de contact au-dessus de
  `ben_chat`.
- `approve_request` : bon code → exécution et traces remplies ; code faux →
  refus et compteur ; même pas TOTP réutilisé → refus ; révision ou sha
  différents → refus sans exécution ; type au niveau 4 → refus avec bon code ;
  type au niveau 1 ou 2 → refus (rien à approuver) ; client `readOnly` →
  refus ; 5 échecs → verrou 30 min et Journal ; `humanReviewRequired` → refus ;
  validation par code désactivée → refus.
- Une demande approuvée par code ne compte pas dans le plafond du jour.
- L'agent validateur n'a aucun accès à `approve_request` ni au secret.
- Le secret n'apparaît dans aucune réponse d'outil ni dans `ActionLog`.
- Migration : un réglage stocké `agent` sur `email` est lu `ben_chat`.

## 7. Documentation

Mettre à jour `docs/MCP.md` (section délégation et nouvel outil) et la
description MCP du serveur : « Au niveau Avec mon oui, lisez le résumé à Ben,
demandez son code à 6 chiffres et appelez approve_request ; sans code, rien
n'est fait. »

## 8. Hors périmètre

- Aucune validation par un simple « oui » sans code.
- Aucun envoi du code par e-mail ou SMS.
- Pas de changement des niveaux 1 et 2 ni de l'agent validateur, hors
  plafonds.
