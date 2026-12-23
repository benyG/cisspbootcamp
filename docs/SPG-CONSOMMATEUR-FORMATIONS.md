# Formations, consommateur de la SPG et producteur de médias (17/12)

Alignement de cette application sur la directive de la direction du 16/12, `docs/EBOS-SPG-CENTRALISATION-2026-12-16.md` (branche `docs/spg-centralisation-2026-12-16`).

Cette directive prévaut sur les parties fédérées de `docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md`. Sont abandonnés :
- le §3.5 : point d'exécution exposé par le produit ;
- le §3.6 : Buffer côté produit ;
- l'étape P4 « produit exécutant pour EBOS ».

## Mode d'emploi (22/12)

### Tester le raccordement

1. Admin › Marques › **Publication par EBOS (SPG)** › « Tester le raccordement ».
2. Lire les cinq étapes : raccordé, compatible, prêt, envoi réel, publication attestée. Chaque étape manquante dit quoi faire.
3. « Pas raccordée » : `SPG_URL` et `SPG_TOKEN` manquent dans Vercel (le jeton s'y saisit directement, jamais ailleurs).

Le test ne publie et n'envoie rien : la SPG note seulement la date du premier appel.

### Confier un compte à EBOS, ou le reprendre

1. Admin › Marques › **Registre des comptes de publication**.
2. Sur le compte : cocher la confirmation, puis « Confier à EBOS » (ou « Publier par cette application » pour le reprendre).
3. Le changement est noté dans le journal, avec l'adresse de la personne connectée.

Un compte confié à EBOS :
- chaque post programmé y est remis à la SPG, qui attend l'accord de la direction dans la console d'EBOS ;
- cette application n'y publie plus elle-même, même si la SPG ne répond pas : jamais les deux ;
- la politique et la campagne se lisent dans la SPG avant chaque envoi. Une seule campagne ouverte par marque, ou celle que
  nomme `SPG_CAMPAIGNS`.

Un post dont l'envoi reste sans réponse suit sa mission : la SPG la garde ou ne l'a jamais reçue, et le post est alors noté
en échec, rien n'étant parti. Les posts déjà remis à la SPG y restent quand on reprend le compte.

Seule la session d'administration change ce choix : aucun agent ni outil MCP ne le peut.

## 1. Rôle de cette application

- **Studio de production** : il livre le média et ses métadonnées. Il ne publie jamais une mission inter-marques : `missionBound`, dans `lib/studio/publication-server.ts`, reste inchangé, et `publishes: false` reste inscrit au catalogue EBOS.
- **Publication locale historique** : les connecteurs de cette application (LinkedIn, Meta, YouTube et TikTok par marque) restent utilisables pour ses propres marques (cissp, ia). Cela passe par le registre local et l'interrupteur de chaque compte.
- **Publication déléguée** : elle est exécutée par la SPG seule. Cette application choisira une destination parmi les comptes que la SPG autorise pour la marque, puis lui remettra la cible. Aucun rappel au produit n'est nécessaire pour publier. **Ce mode n'est pas activé.**

## 2. Ce qui a changé dans #207

| Avant (étape 1 du 16/12) | Maintenant |
|---|---|
| Registre présenté comme registre des comptes de publication | **Registre local** : connexions historiques de cette application uniquement |
| Colonne `buffer_channel_id` (« un canal Buffer par compte physique »), fournisseur `buffer` | Supprimés : Buffer, ses emplacements et ses quotas appartiennent à la SPG (migration `20261217110000_publishing_registry_local_only`) |
| Modes `delegated` et `hybrid` refusés « en attendant les contrats » | Interrupteur par compte : `local` (connecteur historique), `delegated` ou `hybrid` (SPG seule, **jamais de repli local**), `disabled` (rien). Une seule autorité d'exécution à la fois |
| — | **Connecteur arrêté** : aucune publication locale sur un réseau dont ce déploiement n'a pas la clé d'application (`lib/publishing/connectors.ts`) |
| Autorisations des marques décidées ici pour tout compte | Ici, uniquement pour les comptes **locaux**. Celles des comptes délégués sont lues depuis la SPG, sans copie qui fasse autorité |
| — | Client SPG consommateur (`lib/publishing/spg.ts`) : interface, client simulé, clé d'idempotence EBOS. `spgClient()` renvoie `null` : non activé |

**Aiguillage**, dans `lib/publishing/port.ts` et `lib/publishing/gate.ts`, appelé juste avant chaque connecteur par :
- `publishDuePosts` (`lib/marketing/schedule.ts`) ;
- `deliverPublication` (`lib/studio/publish-server.ts`).

| Interrupteur du compte | Effet |
|---|---|
| Compte absent du registre | **Migration explicite** : la passerelle inscrit d'abord les comptes connectés et leurs usages d'avant le registre comme autorisations « proposées » (visibles, journalisées, refusables par Ben), puis décide d'après le registre. Compte toujours inconnu : refus |
| Registre illisible (base injoignable, table absente) | **Refus certain** (fail-closed) : aucune publication sans le contrôle du registre |
| `local` | Connecteur historique, sauf si Ben a refusé la marque, si le compte est déconnecté ou si le connecteur est arrêté |
| `delegated`, `hybrid` | SPG seule. Tant qu'elle n'est pas activée : refus certain, rien ne part, **aucun repli local** |
| `disabled` | Refus certain, rien ne part |

Un refus est un échec **certain** : rien n'est envoyé, il n'est jamais noté « incertain » et la raison est notée. Seule la route `local` appelle un connecteur.

## 3. Code réutilisable des adaptateurs, pour l'équipe EBOS

Il s'agit de références de code source, **sans service distant et sans secret**. Les jetons restent scellés dans la base de cette application. La SPG gardera les siens.

| Réseau / fonction | Fichier | Fonctions | Tests |
|---|---|---|---|
| LinkedIn (profil membre, `w_member_social`) | `lib/linkedin.ts` | `linkedinConsentUrl`, `connectLinkedin`, `publishOnLinkedin` (texte, image, vidéo, document PDF), `toLittleText` | `tests/linkedin.test.ts` |
| Rappel OAuth LinkedIn | `app/api/linkedin/callback/route.ts` | état et vérification du retour | — |
| Meta : Page Facebook et Instagram | `lib/meta.ts` | `metaConsentUrl`, `metaPagesFromCode`, `pickPage`, `connectMeta`, `publishOnFacebook` (`/feed`, `/photos`, `/videos`), `publishOnInstagram` (image, Reel, médias par lien signé) | `tests/meta.test.ts` |
| Rappel OAuth Meta | `app/api/meta/callback/route.ts` | — | — |
| YouTube (Shorts et longues, envoi résumable) | `lib/social/server.ts` | `publishOnYouTube` | `tests/studio-social.test.ts` |
| Métadonnées YouTube | `lib/social/networks.ts` | `youtubeMetadata` (titre ≤ 100, description ≤ 5000 octets, catégorie) | `tests/studio-social.test.ts` |
| TikTok (Direct Post `PULL_FROM_URL`) | `lib/social/server.ts`, `lib/social/networks.ts` | `publishOnTikTok`, `tiktokPrivacy`, `tiktokPostBody` | `tests/studio-social.test.ts` |
| OAuth par marque (YouTube, TikTok, Instagram) | `lib/social/networks.ts`, `lib/social/server.ts`, `app/api/social/[network]/callback/route.ts` | `consentUrl`, `makeState` et `brandOfState` (marque dans l'état), `connect`, renouvellement d'accès | `tests/social-tokens.test.ts`, `tests/studio-social.test.ts` |
| Jetons scellés | `lib/crypto.ts` | `encrypt` et `decrypt` (AES-GCM, clé hors dépôt) | `tests/crypto.test.ts`, `tests/tokens.test.ts` |
| Erreur certaine ou incertaine | `lib/social/server.ts` | `SocialError(message, definite)` | `tests/studio-social.test.ts` |
| Réclamation atomique et « aucune relance à l'aveugle » | `lib/studio/publication.ts`, `lib/studio/publish-server.ts`, `lib/marketing/schedule.ts` | `publicationOutcome`, `pendingNetworks`, `interruptedResult`, préfixe `UNCERTAIN_PREFIX` | `tests/studio-social.test.ts`, `tests/marketing-schedule.test.ts` |

Ces connecteurs n'ont **aucune publication réelle observée sur 90 jours** (audit du 16/12, §2.1). Ils sont codés et testés, pas prouvés en production.

## 4. Impacts de migration

- Les migrations sont **additives**, puis une suppression de colonne sur une table pas encore en production :
  - `20261217100000_publishing_registry` : tables `publishing_accounts` et `publishing_grants` ;
  - `20261217110000_publishing_registry_local_only` : suppression de `buffer_channel_id` et de son index unique.
- **Production** : les deux migrations y sont appliquées depuis la fusion de #213 (journal de build du déploiement `2dc5835`). Aucune donnée existante n'a été touchée.
- **Base de prévisualisation isolée** : elle a déjà les tables (ancienne étape 1). La nouvelle migration y retire la colonne : vérifié sur MariaDB.
- **Politique de migration (17/12)** : aucun passage implicite. À la première publication sur un compte absent du registre, `syncRegistry()` l'inscrit. Les usages légitimes d'avant le registre deviennent des autorisations « proposées » (CISSP et Bâtisseur IA sur les comptes de la plateforme, y compris le repli Instagram de CISSP ; chaque marque sur ses propres comptes). Ben les voit dans Admin › Marques et peut les refuser. Un refus n'est jamais écrasé par une synchronisation.
- **Fail-closed** : un registre illisible refuse toute publication, ce qui empêche tout contournement d'un refus ou d'une autorisation. Conséquence : si la base ne répond pas, les posts programmés passent en échec certain, avec la raison et une alerte à Ben, comme tout échec, sans jamais être notés « incertains ».
- **Retour arrière** : revenir au commit précédent de ce port, sans changer de schéma.
- **Bascule vers la SPG** (plus tard, autorisée par la direction) : compte par compte, `local` → `delegated`. Elle exige un rapprochement préalable des publications en cours. La SPG garde le journal et les résultats.

## 5. Contrats épinglés et client réel (17/12)

- **Contrats** : `contracts/ebos/publication/` est une copie exacte de `contracts/publication/` d'EBOS, **révision 13 du verrou**, au commit `d329c7f7` de main d'EBOS (`PIN.json`). La copie contient six schémas, le catalogue 1.1.0, le contrat d'API `spg-api.v1.openapi.json` 1.10.0, `publication.lock.json`, `reuse.lock.json`, les soumissions d'exemple par marque (`examples/consumers/`), et les exemples valides et invalides de missions. Le test `tests/publishing-spg.test.ts` vérifie chaque empreinte contre le verrou d'EBOS, et que les contrats de production réutilisés sont ceux déjà épinglés ici.
- **Empreintes** : `content_sha256` et les clés d'idempotence sont recalculés à l'identique sur les trois missions valides d'EBOS. L'exemple invalide `cle-idempotence-fausse` est bien détecté.
- **Construction** : `buildPublicationMission()` produit une mission `publication-mission.v1` en brouillon (`draft_only`) ou en attente de la revue de Ben (`human_review`). Elle n'est jamais validée ni autorisée dans le document : c'est la SPG qui le fait. La route déclarée est provisoire. La SPG la résout depuis son registre à la soumission, car le produit ne choisit ni le fournisseur ni l'autorité d'exécution. Le mode autonome n'est jamais demandé.
- **Client HTTP** (`httpSpgClient`, rôle `product`) :
  - routes appelées : `GET /v1/accounts`, `GET /v1/publishing-context`, `GET /v1/diagnostic?revision=13`, `POST /v1/missions`, `GET /v1/missions[?status=]`, `GET /v1/missions/{id}`, `POST /v1/missions/{id}/cancel`, `GET /v1/missions/{id}/results` ;
  - routes jamais appelées : ni `authorize`, ni `validate` (inutile depuis la révision 12), ni `/v1/admin`. Le client n'a pas ces opérations, et un test le vérifie ;
  - toute réponse hors contrat est refusée ;
  - le jeton n'apparaît dans aucune erreur, même si la SPG ou le réseau le renvoyait. Un test le vérifie aussi.
- **Activation** : `spgClient()` ne renvoie un client que si `SPG_URL` (HTTPS) et `SPG_TOKEN` sont définis.
- **Publications locales préservées** : ce lot ne change ni l'aiguillage (`lib/publishing/port.ts`), ni le registre local, ni les connecteurs. Un compte en mode `local` continue de publier par le connecteur de Formations, avec son autorisation explicite. La bascule vers la SPG reste compte par compte (section 4).

### Branchement de la publication (18/12)

- Un post programmé dont le compte est servi par la SPG (route `delegated` ou `hybrid`) **n'est plus refusé**. Il est confié à la SPG (`lib/publishing/spg-post.ts`) :
  1. mission `pub-formations-post-<id>`, au compte que la SPG autorise pour cette marque, ce réseau et ce format ;
  2. soumission, avec la politique et la campagne lues dans `GET /v1/publishing-context` ;
  3. accord de la direction dans la console d'EBOS (aucune validation côté produit depuis la révision 12).
- Le post garde la mission (`marketing_posts.spg_mission_id`). Il est noté publié quand la SPG le dit, ou en échec explicite.
- **Médias (M1)** : `GET /api/spg/media?ref=formations:animation/<id>[/carousel]` ou `formations:image/<id>`. Ils ne sont servis qu'avec le jeton de lecture de la SPG, comparé à son empreinte `SPG_MEDIA_TOKEN_SHA256`. Le point de service est à déclarer par EBOS dans `media_sources`.
- **Politique et campagnes** : lues dans la SPG avant chaque envoi. `SPG_POLICY_ID`, `SPG_POLICY_VERSION` et `SPG_CAMPAIGNS` sont facultatives (voir `.env.example`). Sans `SPG_URL` et `SPG_TOKEN`, rien ne part, et la raison est notée sur le post.
- Les vidéos publiées directement par le studio (YouTube, TikTok) sur un compte confié à la SPG restent refusées. Elles passent par un post programmé.
