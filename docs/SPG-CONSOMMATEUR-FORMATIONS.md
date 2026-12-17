# Formations, consommateur de la SPG et producteur de médias (17/12)

Alignement de cette application sur la directive de la direction du 16/12, `docs/EBOS-SPG-CENTRALISATION-2026-12-16.md` (branche `docs/spg-centralisation-2026-12-16`).

Cette directive prévaut sur les parties fédérées de `docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md`. Sont abandonnés :
- le §3.5 : point d'exécution exposé par le produit ;
- le §3.6 : Buffer côté produit ;
- l'étape P4 « produit exécutant pour EBOS ».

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
- **Production** : aucune de ces migrations n'y est appliquée (#207 n'est pas fusionnée). À la fusion, les deux s'appliquent dans l'ordre. Aucune donnée existante n'est touchée.
- **Base de prévisualisation isolée** : elle a déjà les tables (ancienne étape 1). La nouvelle migration y retire la colonne : vérifié sur MariaDB.
- **Politique de migration (17/12)** : aucun passage implicite. À la première publication sur un compte absent du registre, `syncRegistry()` l'inscrit. Les usages légitimes d'avant le registre deviennent des autorisations « proposées » (CISSP et Bâtisseur IA sur les comptes de la plateforme, y compris le repli Instagram de CISSP ; chaque marque sur ses propres comptes). Ben les voit dans Admin › Marques et peut les refuser. Un refus n'est jamais écrasé par une synchronisation.
- **Fail-closed** : un registre illisible refuse toute publication, ce qui empêche tout contournement d'un refus ou d'une autorisation. Conséquence : si la base ne répond pas, les posts programmés passent en échec certain, avec la raison et une alerte à Ben, comme tout échec, sans jamais être notés « incertains ».
- **Retour arrière** : revenir au commit précédent de ce port, sans changer de schéma.
- **Bascule vers la SPG** (plus tard, autorisée par la direction) : compte par compte, `local` → `delegated`. Elle exige un rapprochement préalable des publications en cours. La SPG garde le journal et les résultats.

## 5. État et prochaines actions

| Élément | Niveau |
|---|---|
| Registre local, interrupteur, connecteur arrêté, aiguillage | codé, testé (simulé) |
| Client SPG | interface et client simulé testés ; client réel absent (`spgClient() = null`) |
| Mode délégué | **non activé** |
| Publication réelle | aucune |

Prochaines actions :
1. **EBOS** : corriger et fusionner les contrats de publication (#52 et #56), puis communiquer le commit exact à épingler.
2. **Ici** : recopier `contracts/publication/` au commit épinglé, aligner `lib/publishing/spg.ts` sur `publication-mission.v1` et `publication-result.v1` (champs, issues, clé d'idempotence déjà conforme), puis ajouter les tests de contrat.
3. **Direction** : autoriser l'intégration (URL de la SPG, identité à droits minimaux), puis la bascule de chaque compte.
