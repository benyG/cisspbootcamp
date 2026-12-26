# Formations, consommateur de la SPG et producteur de médias (17/12)

Alignement de cette application sur la directive de la direction du 16/12, `docs/EBOS-SPG-CENTRALISATION-2026-12-16.md` (branche `docs/spg-centralisation-2026-12-16`).

Cette directive prévaut sur les parties fédérées de `docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md`. Sont abandonnés :
- le §3.5 : point d'exécution exposé par le produit ;
- le §3.6 : Buffer côté produit ;
- l'étape P4 « produit exécutant pour EBOS ».

## 1. Rôle de cette application

- **Studio de production** : il livre le média et ses métadonnées. Il ne publie jamais une mission inter-marques : `missionBound`, dans `lib/studio/publication-server.ts`, reste inchangé, et `publishes: false` reste inscrit au catalogue EBOS.
- **EBOS publie** (réglage normal, 26/12) : la SPG publie sur tous les réseaux, pour les deux marques, sur **tous** les comptes qu'elle tient pour chacune. Cette application lui remet ses publications et lit les résultats.
- **Ce site en secours** : ses connecteurs (LinkedIn, Meta, YouTube et TikTok par marque) ne servent que si l'administrateur le choisit. **Un seul interrupteur**, pour tout le site : Admin › Marques › « Qui publie ».

## 2. Ce qui a changé dans #207

| Avant (étape 1 du 16/12) | Maintenant |
|---|---|
| Registre présenté comme registre des comptes de publication | **Registre local** : connexions historiques de cette application uniquement |
| Colonne `buffer_channel_id` (« un canal Buffer par compte physique »), fournisseur `buffer` | Supprimés : Buffer, ses emplacements et ses quotas appartiennent à la SPG (migration `20261217110000_publishing_registry_local_only`) |
| Modes `delegated` et `hybrid` refusés « en attendant les contrats » | Un interrupteur pour tout le site (`lib/publishing/publisher.ts`) : EBOS, ou ce site en secours, **jamais de repli de l'un à l'autre**. Chaque compte est ouvert ou coupé (`disabled`) ; les autres modes enregistrés avant le 26/12 se lisent « ouvert » |
| — | **Connecteur arrêté** : aucune publication locale sur un réseau dont ce déploiement n'a pas la clé d'application (`lib/publishing/connectors.ts`) |
| Autorisations des marques décidées ici pour tout compte | Ici, uniquement pour les comptes **locaux**. Celles des comptes d'EBOS sont lues depuis la SPG, sans copie qui fasse autorité |
| — | Client SPG consommateur (`lib/publishing/spg.ts`) : interface, client simulé, clé d'idempotence EBOS. `spgClient()` renvoie `null` sans `SPG_URL` et `SPG_TOKEN` |

**Aiguillage**, dans `lib/publishing/port.ts` et `lib/publishing/gate.ts`, appelé juste avant chaque connecteur par :
- `publishDuePosts` (`lib/marketing/schedule.ts`) ;
- `deliverPublication` (`lib/studio/publish-server.ts`).

| Situation | Effet |
|---|---|
| Compte coupé (`disabled`) | Rien ne part, quel que soit celui qui publie |
| EBOS publie | SPG seule. Si elle ne répond pas : la publication attend, dit pourquoi, et est retentée. **Aucun repli local** |
| Réglage illisible (base injoignable) | Rien ne part |
| Ce site publie, compte absent du registre | **Migration explicite** : la passerelle inscrit d'abord les comptes connectés et leurs usages d'avant le registre comme autorisations « proposées » (visibles, journalisées, refusables par Ben), puis décide d'après le registre. Compte toujours inconnu : refus |
| Ce site publie, registre illisible (base injoignable, table absente) | **Refus certain** (fail-closed) : aucune publication sans le contrôle du registre |
| Ce site publie, compte ouvert | Connecteur historique, sauf si Ben a refusé la marque, si le compte est déconnecté ou si le connecteur est arrêté |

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
- **Bascule vers la SPG** (26/12) : pour tout le site à la fois, sans migration de données (`publishing-publisher` absent = EBOS). Ce qu'EBOS a déjà reçu n'est jamais publié d'ici, même après un retour à « Ce site ».

## 5. Contrats épinglés et client réel (17/12)

- **Contrats** : `contracts/ebos/publication/` est une copie exacte de `contracts/publication/` d'EBOS, **révision 4 du verrou**, au commit `d5645d05` de la branche EBOS `feature/spg-admin` (`PIN.json`). Cette branche n'est pas encore fusionnée dans main d'EBOS : il faudra ré-épingler sur son commit de fusion. La copie contient six schémas, le catalogue 1.1.0, le contrat d'API `spg-api.v1.openapi.json` 1.1.0, `publication.lock.json`, `reuse.lock.json`, les soumissions d'exemple par marque (`examples/consumers/`), et les exemples valides et invalides de missions. Les schémas sont inchangés depuis la révision 2. Le test `tests/publishing-spg.test.ts` vérifie chaque empreinte contre le verrou d'EBOS, et que les contrats de production réutilisés sont ceux déjà épinglés ici.
- **Empreintes** : `content_sha256` et les clés d'idempotence sont recalculés à l'identique sur les trois missions valides d'EBOS. L'exemple invalide `cle-idempotence-fausse` est bien détecté.
- **Construction** : `buildPublicationMission()` produit une mission `publication-mission.v1` en brouillon (`draft_only`) ou en attente de la revue de Ben (`human_review`). Elle n'est jamais validée ni autorisée dans le document : c'est la SPG qui le fait. La route déclarée est provisoire. La SPG la résout depuis son registre à la soumission, car le produit ne choisit ni le fournisseur ni l'autorité d'exécution. Le mode autonome n'est jamais demandé.
- **Client HTTP** (`httpSpgClient`, rôle `product`) :
  - routes appelées : `GET /v1/accounts`, `POST /v1/missions`, `GET /v1/missions[?status=]`, `GET /v1/missions/{id}`, `POST /v1/missions/{id}/validate`, `POST /v1/missions/{id}/cancel`, `GET /v1/missions/{id}/results` ;
  - routes jamais appelées : ni `authorize`, ni `/v1/admin`. Le client n'a pas ces opérations, et un test le vérifie ;
  - toute réponse hors contrat est refusée ;
  - le jeton n'apparaît dans aucune erreur, même si la SPG ou le réseau le renvoyait. Un test le vérifie aussi.
- **Activation** : `spgClient()` ne renvoie un client que si `SPG_URL` (HTTPS) et `SPG_TOKEN` sont définis. Sinon, les publications attendent et le disent.

### Posts programmés (18/12, revu le 26/12)

- Un post est remis à la SPG **dès qu'il a un jour** (`lib/marketing/schedule.ts`), pour paraître dans le calendrier d'EBOS. L'heure demandée est celle d'Admin › Marques › « Qui publie » (midi à Montréal par défaut).
  1. mission `pub-formations-post-<id>`, avec **une cible par compte** que la SPG tient pour cette marque, ce réseau et ce format (12 au plus) ;
  2. soumission, puis validation avec la décision de programmation de Formations (`formations:post/<id>/scheduled`) ;
  3. autorisation par la direction dans la SPG.
- **Changer** le jour, le texte ou le visuel, ou déprogrammer : la mission est annulée dans EBOS, puis une nouvelle est remise (`pub-formations-post-<id>-r<n>`). Si EBOS l'a déjà mise en file, rien ne change ici et l'écran le dit : la retirer d'abord dans EBOS.
- **Format** : la SPG ne publie pas de PDF. Un carrousel part en vidéo là où un compte prend `short_video`, sinon en image (sa première page). Si aucun format ne convient, le post attend et dit pourquoi.
- **Résultats** : le post est publié dès qu'un compte l'a publié ; l'état de chaque compte est écrit sous le post et dans le calendrier (`marketing_posts.spg_state`).
- **Rien ne part en retard** : un post dont l'heure est passée de plus d'un jour sans être remis devient « À reprogrammer », avec un seul e-mail pour tous.
- **Arrêt général** : tant qu'il est en place, rien n'est remis.
- **Médias (M1)** : `GET /api/spg/media?ref=formations:animation/<id>[/carousel]` ou `formations:image/<id>`. Ils ne sont servis qu'avec le jeton de lecture de la SPG, comparé à son empreinte `SPG_MEDIA_TOKEN_SHA256`. Le point de service est à déclarer par EBOS dans `media_sources`.
- **Règle et campagne** : lues dans EBOS avant chaque envoi (`GET /v1/publishing-context`). Rien à recopier dans Vercel. `SPG_CAMPAIGNS` ne sert qu'à choisir quand une marque a plusieurs campagnes ouvertes. Sans campagne ouverte, ou sans `SPG_URL` et `SPG_TOKEN`, le post attend, et la raison est écrite dessous.
- **EBOS ne répond pas à un envoi** : le post, ou la vidéo, n'est pas noté en échec. L'application suit la mission et regarde au passage suivant si EBOS l'a reçue. Si oui, elle attend l'autorisation comme d'habitude. Sinon, le post ou la vidéo est renvoyé de lui-même, sous la même mission, donc jamais en double.

### Point à régler avec EBOS

Réglé : EBOS sert la règle et les campagnes au produit (`GET /v1/publishing-context`), et l'application les lit. Ce qui suit est gardé pour mémoire.

Pour la soumission, la SPG exige que la mission cite **sa** politique (`policy_id` et `version`, contrôle `policy_mismatch`) et une campagne de **son** registre (`unknown_campaign`). Le rôle `product` ne peut lire ni l'une ni l'autre : seules les routes `/v1/admin` les exposent. Le client attend donc ces valeurs de la direction, comme données de configuration. L'alternative serait qu'EBOS les expose en lecture au rôle `product`, par exemple dans `GET /v1/accounts` ou dans une route `GET /v1/policy`. Cette décision revient à EBOS.

## 6. État et prochaines actions

| Élément | Niveau |
|---|---|
| Registre local, connecteur arrêté, aiguillage | en production (#213) |
| Interrupteur unique, remise dès la programmation, plusieurs comptes par marque | codé, testé (26/12) |
| Contrats de publication | révision 4 épinglée (EBOS `d5645d05`), empreintes et API vérifiées |
| Client SPG | réel ; actif quand `SPG_URL` et `SPG_TOKEN` sont définis dans Vercel |

## 7. Vidéos du studio sur la SPG (23/12)

Demande de Ben : vérifier en grandeur nature que la publication par la SPG (Buffer : YouTube, Instagram, TikTok) fonctionne pour une vidéo du studio.

| Vidéo | Ce que fait le studio | Qui publie |
|---|---|---|
| CISSP Bootcamp ou Bâtisseur IA (marques de Formations) | Après la validation de Ben (`content_video_publish`), et tant qu'EBOS publie, chaque réseau devient **une mission**, avec une cible par compte qu'EBOS tient pour la marque (`pub-formations-anim-<id>-<réseau>` ou `pub-formations-long-<id>-<réseau>`). Chaque mission a le texte de son réseau, porte la vidéo par sa référence et son empreinte (`formations:animation/<id>` ou `formations:long/<id>`), et elle est validée avec `formations:video/…/validated`. | La SPG, après l'autorisation de la direction dans sa console |
| ExamBoot, CTF Factory (autres marques) | **Jamais soumise d'ici** : la SPG ne prend une mission que du produit propriétaire de la marque émettrice. Le studio **déclare** la vidéo (`POST /v1/productions`, d'elle-même dès que Ben valide la livraison ou la publication de la vidéo. Si EBOS ne répond pas, nouvel essai automatique toutes les 6 heures pour une vidéo livrée. Le bouton « Déclarer à la SPG » et la demande `content_spg_declare` restent utilisables). **Le studio ne publie jamais lui-même pour ces marques**, même si un de leurs comptes est encore relié dans Admin › Marques. | Le produit de la marque, qui cite la vidéo dans sa mission, puis la SPG, après l'autorisation de la direction |

**Commandes au studio (`production-order.v1`, 26/12)** : toutes les 15 minutes, `/api/cron/commandes` lit `GET /v1/orders`, annonce `in_production` avant toute dépense, produit, déclare, puis livre avec le coût (`/v1/orders/{id}/progress`). Personne ne valide au studio une vidéo commandée : la direction décide une fois, dans EBOS. Une commande au-dessus des plafonds de la marque est `declined` avec sa raison ; si seul le mois est plein, elle attend le mois suivant. Pour cissp et ia, la vidéo commandée part aussi à la publication par EBOS sans demande au studio. Code : `lib/studio/orders.ts`, `lib/studio/orders-server.ts`.

- **Suivi** : la tâche de publication (cron) relit les missions en attente. Un réseau devient « publié », avec son adresse, quand la SPG le dit, ou « échec » avec sa raison. Il n'est jamais confié une seconde fois.
- **Envoi relancé dans EBOS** : la direction peut y relancer un envoi refusé par un réseau. Rien n'est à faire ici.
  - Pendant 7 jours après l'échec, la tâche continue de relire la mission, au même rythme que les missions en attente.
  - Relance en cours : le réseau repasse en attente chez la SPG. Relance réussie : il devient « publié », avec son adresse. Nouvel échec : 7 jours de plus.
  - Après 7 jours sans relance, l'échec reste affiché et la mission n'est plus relue.
  - La SPG garde un résultat par essai : tant que la mission est `queued`, `dispatching` ou `reconciling`, un ancien refus ne compte pas.
  - Les posts programmés suivent la même règle (`syncSpgPosts`). La date de l'échec est notée dans `actions_log` (`spg_post_failed`) : un post en échec avant cette version n'est pas relu.
- **EBOS ne répond pas, ou arrêt général** : la vidéo reste validée, la raison est écrite, et la tâche réessaie sans compter d'essai.
- **Nouvel état** : « confiée à la SPG » (`handed`) tant qu'aucun réseau n'a échoué ici.
- **Ce qui ne change pas** :
  - si « Qui publie » est sur « Ce site (secours) », le studio publie par les comptes connectés ici ;
  - `missionBound` reste inchangé ;
  - aucune publication autonome n'est demandée (`human_review`).
- **Médias** : `/api/spg/media` sert aussi `formations:long/<id>`, et `formations:still/<id>` pour une image commandée au studio.
- **Retrait** : voir la section 8.
- **Code** :
  - `lib/studio/spg-video.ts` (mission, remise, suivi) ;
  - `lib/studio/publish-server.ts` (aiguillage, `syncSpgVideos`, `declareVideoToSpg`) ;
  - `lib/publishing/spg.ts` (`declareProduction`).
- **Tests** : `tests/studio-spg-video.test.ts`, `tests/marketing-schedule.test.ts` (posts), `tests/spg-post.test.ts`.

Prérequis côté SPG pour le test :
1. Un compte par réseau qui autorise la marque et le format `short_video`.
2. Une campagne de la marque ouverte dans EBOS.
3. Le compte TikTok pilote doit avoir ses marques. ExamBoot_TikTok reste suspendu.

## 8. Retrait des fichiers publiés

La SPG garde sa copie d'un fichier 72 h. Quand elle l'a supprimée et que toutes les publications qui le citent sont finies, elle envoie `DELETE /api/spg/media?ref=<référence>`, avec le même jeton que la lecture. Une vidéo déclarée pour une autre marque et restée 14 jours sans publication reçoit le même ordre, et ne peut plus être citée.

| Fichier | Ce qui est supprimé | Ce qui reste |
|---|---|---|
| Vidéo courte (`formations:animation/<id>`) | le MP4 | le scénario : la vidéo repasse en brouillon et peut être rendue de nouveau |
| Carrousel (`…/carousel`) | le PDF | la vidéo |
| Vidéo longue (`formations:long/<id>`) | le MP4 assemblé | le plan et les chapitres ; la page dit quand le fichier a été supprimé |
| Visuel (`formations:image/<id>`) | l'image finale et sa photo d'origine | le post |

Pour garder un fichier, le télécharger depuis sa page avant la fin des 72 h.

| Réponse | Quand |
|---|---|
| 204 | c'est fait |
| 401 | jeton absent ou différent |
| 404 | rien à retirer : fichier jamais confié à la SPG, ou déjà retiré |
| 409 | encore utile ici : confié il y a moins de 10 minutes, post encore à publier, réseau encore à servir par le studio, ou chapitre d'une vidéo longue pas encore assemblée. La SPG redemande plus tard |
| 503 | stockage ou base indisponible. La SPG redemande plus tard |

- **Nouveau rendu** : la référence d'une vidéo ne change pas quand elle est rendue de nouveau. Chaque remise note donc le fichier exact (`spg_media_handed`, dans `actions_log`), et l'ordre ne supprime que les fichiers notés.
- **Fichiers confiés avant cette version** : sans note, ils restent en place.
- **Code** : `lib/publishing/spg-media-server.ts`. **Tests** : `tests/spg-media-removal.test.ts`.

## 9. Durée de conservation des fichiers du studio

Une fois par jour, le studio supprime définitivement les fichiers dont le délai est passé.

| Fichier | Délai par défaut |
|---|---|
| Utilisé nulle part | 14 jours |
| Publié sur les réseaux | 7 jours après la publication |
| Image montrée par un article de blog, même en brouillon | toujours gardée |

### Savoir quand un fichier sera supprimé

1. Ouvrir la page de la vidéo (Marketing › Studio vidéo). Pour un visuel ou un plan filmé, ouvrir le post dans Marketing › Publications.
2. Lire la ligne « Suppression du fichier prévue le… », ou « Fichier gardé : … » avec la raison.

### Garder un fichier

- **Pour s'en servir** : le programmer dans un post ou demander sa publication. Le délai s'arrête. Il repart de zéro si le fichier ne sert plus.
- **Pour l'archiver** : le télécharger depuis sa page avant la date prévue.

### Changer les durées

1. Ouvrir Marketing › Studio vidéo, section « Durée de conservation des fichiers ».
2. Saisir les deux durées, de 1 à 90 jours, puis « Enregistrer ». Elles s'appliquent dès le passage suivant, aussi aux fichiers déjà présents.

### Refaire une vidéo supprimée

1. Ouvrir la page de la vidéo : le scénario et les textes y sont toujours.
2. Relancer les plans filmés et rajouter les images des plans, si la vidéo en avait. MiniMax les facture de nouveau.
3. Lancer le rendu. La voix est relue à ce moment, et facturée de nouveau.

Une vidéo longue garde son plan et ses chapitres, mais son MP4 ne se refait pas : la télécharger avant la date prévue.

### Retrouver ce qui a été supprimé

Ouvrir Admin › Journal : chaque suppression y a sa ligne, « Fichier du studio supprimé (durée de conservation) ».

### Vérifier après un incident

1. Dans les journaux Vercel, chercher `[cron:media]` : la ligne donne le nombre de fichiers lus, supprimés et en attente.
2. Une erreur à cet endroit signifie que la base ou le stockage n'a pas répondu. Il n'y a rien à relancer : le passage du lendemain reprend.

### Ce qui n'est jamais supprimé par cette règle

- un fichier attendu par un post programmé, une demande en attente de validation ou une demande en cours à la SPG ;
- un fichier dont un envoi a échoué à la SPG depuis moins de 7 jours : la direction peut encore le relancer dans EBOS. Son délai commence ensuite ;
- une vidéo déclarée à la SPG pour une autre marque : c'est EBOS qui ordonne son retrait (section 8), après sa publication, ou après 14 jours sans publication. Il n'y a rien à faire ici ;
- un chapitre d'une vidéo longue pas encore assemblée, un rendu ou une mission de production en cours ;
- les documents, les replays, les portraits et les couvertures d'articles.

**Code** : `lib/studio/media-retention.ts` (règle), `lib/studio/media-retention-server.ts` (passage), `app/api/cron/media`. **Tests** : `tests/media-retention.test.ts`.
