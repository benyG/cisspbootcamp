# Publication sociale — audit et proposition (session Formations)

> **17/12 — Directive de la direction : SPG centralisée** (`docs/EBOS-SPG-CENTRALISATION-2026-12-16.md`).
> Elle prévaut sur ce document. Sont abandonnés :
> - le point d'exécution exposé par le produit (§3.5) ;
> - Buffer côté produit (§3.6) ;
> - le mode délégué exécuté par le produit (P4).
>
> Le registre ne couvre plus que les comptes locaux. L'état actuel est décrit dans `docs/SPG-CONSOMMATEUR-FORMATIONS.md`.


Réponse de la session Formations à `docs/EBOS-DIRECTION-2026-12-16.md` (branche `docs/ebos-direction-2026-12-16`, commit `457fe18`).

- Audit fait sur `main` `bab497f` de `benyG/cisspbootcamp`.
- Contrats EBOS lus sur `main` `fb2a94f` de `benyG/services_examboot-ops`.

Ce document **ne change aucun comportement**. Il n'introduit aucun code inter-produits et ne fait aucune publication, aucun appel payant, aucune fusion ni aucun déploiement.

Échelle utilisée tout au long du document :

| Niveau | Sens |
|---|---|
| envisagé | Idée seulement. |
| spécifié | Écrit dans un document. |
| codé | Le code est sur `main`. |
| testé | Un test vitest couvre ce code. |
| réellement opérationnel | Clés en production, compte connecté et une publication réelle observée. |

Une recette synthétique ne prouve aucune publication réelle.

---

## 1. Rapport d'état

### 1.1 Travaux autorisés déjà livrés (sur `main`, en production)

| Sujet | Livraison | Niveau |
|---|---|---|
| Studio multimarque (chartes brand-kit.v1, profil studio, versions validées par Ben) | #196 et suivantes, migration `20261216100000_brands` | codé, testé, en production |
| Shorts et animations (rendu MP4, voix, musique, scènes libres) | studio p2 à p8 | codé, testé, en production |
| Vidéos longues 16:9 avec chapitres YouTube | migration `20261216180000_long_videos` | codé, testé. Aucune vidéo longue en production (`long_videos list` est vide). |
| Publication vidéo du studio, adaptateur YouTube long compris | migrations `20261216200000_video_publication` et `20261216220000_social_connections` | codé, testé. Non prouvé en réel (voir §2). |
| Missions EBOS : livraison au commanditaire (`content_brand_delivery`) et règle missionBound | `lib/marketing/motion/server.ts:145` et `lib/studio/publication-server.ts:63` | codé, testé, recette EBOS close (#45 et #46 fusionnées dans `services_examboot-ops`) |
| Agents blog et SEO (dix outils MCP, permissions, révisions, Search Console) | #175, #178 | en production |
| Image obligatoire sur chaque article, six gabarits validés par Ben | #180 | en production |
| Pilotage unifié, conversation de validation, supervision des demandes | #198, #200, #201 | en production |

### 1.2 Contrôle de santé en production (16/12, `health_check` en lecture seule)

Bilan : 18 services en état « ok », 0 avertissement, 0 panne, 2 services désactivés.

- **LinkedIn** : connecté sur le profil personnel de Ben. Le jeton expire dans 41 jours, vers le 26/01/2027.
- **Facebook et Instagram** : désactivés. L'application Meta n'est pas configurée (`META_APP_ID` et `META_APP_SECRET` sont absents de Vercel).
- **Mobile money** : désactivé volontairement. Sans rapport avec la publication.

### 1.3 Travaux en cours d'autres sessions

Les PR ouvertes #202 (approval-owner-challenge), #203 (mission-free-scene-cost), #204 (ten-minute-call-texts), #205 (ebos-charters-agents, téléchargement des chartes de marque) et #206 (validation-page-admin) n'ont pas été touchées.

### 1.4 Règles maintenues

- **missionBound est intact.** Une vidéo de mission EBOS est livrée au commanditaire et jamais publiée par le studio. `publishVideo` la refuse avant toute autre vérification.
- **ExamBoot_TikTok est suspendu.** Aucun travail n'a été engagé.
- **Le mode local reste le seul mode actif.** Aucun jeton n'est exporté et aucun produit tiers n'accède à la base.

---

## 2. Inventaire des connecteurs réellement présents

### 2.1 Tableau des connecteurs

| Réseau | Code | Compte | Droits demandés | Formats | Points d'entrée | Clés en prod | Preuve de connexion | Preuve de publication réelle | Niveau |
|---|---|---|---|---|---|---|---|---|---|
| **LinkedIn** | `lib/linkedin.ts` (`publishOnLinkedin`) | Un seul pour toute la plateforme : `LinkedinCredential` id 1, profil membre (`urn:li:person`). Pas de page entreprise, pas de compte par marque. | `openid`, `profile`, `w_member_social` (écriture seule, aucune lecture des posts) | texte, image, vidéo, document PDF (carrousel) | cron `publishDuePosts` (`lib/marketing/schedule.ts`) ; `publishPostNow` (`lib/admin-ops/sensitive.ts`) ; demande MCP `request_linkedin_publish` | oui | oui (`health_check`) | aucune sur 90 jours (`marketing_posts results` : 0 post) | codé, testé (`tests/linkedin.test.ts`), connecté ; opérationnel **non prouvé récemment** |
| **Facebook** (Page) | `lib/meta.ts` (`publishOnFacebook`) | Une seule Page pour la plateforme : `MetaCredential` id 1 | `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management` | texte (`/feed`), photo (`/photos`), vidéo (`/videos`, `file_url` signé) | cron `publishDuePosts` | **non** | non | aucune | codé, testé (`tests/meta.test.ts`), **non configuré** |
| **Instagram** (plateforme) | `lib/meta.ts` (`publishOnInstagram`) | Compte professionnel lié à la Page de la plateforme | `instagram_basic`, `instagram_content_publish` | image, Reel ; jamais sans visuel | cron `publishDuePosts` ; repli CISSP du studio | **non** | non | aucune | codé, testé, **non configuré** |
| **Instagram** (par marque) | `lib/social/server.ts` (`publishOnBrandInstagram`) | `SocialConnection(brandId, "instagram")`. Pour cissp, repli implicite sur la Page de la plateforme (`shared: true`). | comme ci-dessus | Reel | `content_video_publish` (validation de Ben) | **non** (dépend de Meta) | non | aucune | codé, testé (`tests/studio-social.test.ts`), **non configuré** |
| **YouTube** (Shorts et vidéos longues) | `lib/social/server.ts` (`publishOnYouTube`, upload résumable) | `SocialConnection(brandId, "youtube")`, une chaîne par marque | `youtube.upload`, `youtube.readonly` | Shorts : animation verticale, classée en Short par YouTube selon le format. Longues : 16:9, 5 à 15 min, chapitres `00:00`. Titre ≤ 100 caractères, description ≤ 5000 octets, catégorie 27. | `content_video_publish` (`animationId` ou `longVideoId`) ; cron `publishValidatedVideos` | oui (client Google de l'application) | **inconnue** : aucun outil en lecture n'expose `SocialConnection` | aucune. Les envois restent **privés** tant que Google n'a pas vérifié l'application. Quota d'environ 6 envois par jour. | codé, testé, clés présentes ; **non prouvé** |
| **TikTok** | `lib/social/server.ts` (`publishOnTikTok`, Direct Post `PULL_FROM_URL`) | `SocialConnection(brandId, "tiktok")` | `user.info.basic`, `video.publish` | vidéo verticale. Diffusion `SELF_ONLY` tant que TikTok n'a pas audité l'application. | `content_video_publish` | **non** (`TIKTOK_CLIENT_KEY` absent) | non | aucune | codé, testé, **non configuré**. ExamBoot_TikTok est suspendu. |
| **X** | — | — | — | — | — | — | — | — | absent (envisagé seulement) |
| WhatsApp | liens `wa.me` (`lib/messaging`) | — | — | lien de conversation, pas une publication | — | — | — | — | hors périmètre |
| Blog du site (cissp, ia) | `blog_publish` et autres | propre au site | — | article et image | outils MCP blog | oui | — | oui | **réellement opérationnel**. Hors passerelle sociale, relève de l'ADR-004 SEO. |

### 2.2 Files, idempotence et journal existants

**Posts programmés** (`MarketingPost`, LinkedIn, Facebook et Instagram) :

- Le cron réclame d'abord le post en écrivant `UNCERTAIN_PREFIX` dans `publishError`. Deux passages qui se chevauchent ne publient donc jamais deux fois.
- Si la fonction meurt en cours de route, la note « Issue incertaine » reste. Le post n'est jamais relancé à l'aveugle : Ben vérifie d'abord sur le réseau.
- Un échec reste noté sur le post et Ben est prévenu par e-mail.

**Vidéos du studio** (`Publication` JSON porté par l'animation ou la vidéo longue) :

- La réclamation est atomique (`claimPublication`) et le résultat est enregistré réseau par réseau.
- Une erreur qui n'est pas certaine (`SocialError.definite = false`) est notée `uncertain`.
- Une exécution coupée depuis plus de 30 min est notée `uncertain`, jamais renvoyée d'elle-même.
- Seuls les échecs certains sont réessayés, 3 fois au plus.
- Chaque publication est journalisée dans `actionLog` sous le type `studio_published`.
- La validation reste à Ben : la délégation `content_video_publish` a pour maximum `"ben"`.

**Restrictions par marque** : la charte peut restreindre les réseaux d'une marque (`networksOf`, `lib/brands/charter.ts`).

### 2.3 Écarts avec la directive

1. **Pas de registre de comptes.** Rien ne distingue la marque émettrice, le propriétaire, le compte, la campagne et le fournisseur.
   - LinkedIn et Meta sont des singletons de plateforme.
   - `SocialConnection` est unique par couple (marque, réseau).
2. **Un partage implicite.** Le repli Instagram de CISSP sur la Page de la plateforme devra devenir une autorisation explicite.
3. **Pas d'aiguillage local / délégué / hybride / désactivé**, ni par compte ni par réseau.
4. **Deux mécanismes d'idempotence et deux journaux séparés** (posts et vidéos). Il n'existe pas de clé d'intention commune à tous les fournisseurs.
5. **Pas de rapprochement automatique d'un résultat incertain.** C'est Ben qui vérifie. LinkedIn ne le permettrait d'ailleurs pas : le droit `w_member_social` ne donne aucune lecture.
6. **Quotas.** Seul le quota YouTube est documenté. Il n'y a pas de calendrier commun à toutes les publications.
7. **Attribution de campagne partielle.** Les posts portent `cohortId` et le pilier. Les vidéos publiées n'ont pas de campagne.

---

## 3. Proposition : un port de publication local

Objectif : placer **devant** les connecteurs existants une interface unique, sans modifier ces connecteurs.

- Le mode local garde exactement le comportement actuel.
- Le mode délégué ne s'active qu'après les contrats canoniques EBOS et une autorisation de la direction.

```
studio / posts / agents ──► PublishPort.submit(intent)
                               │  garde-fous : missionBound, mode d'autonomie, autorisation de marque
                               ▼
                          Router (par compte × réseau)
           ┌──────────────┬───────────────┬──────────────┬────────────┐
         local         delegated        hybrid        disabled
           │          (passerelle EBOS,   (local +       (refus
           ▼           après contrat)     copie du       journalisé)
   ConnectorAdapter                       journal)
   (linkedin, meta-fb, meta-ig, youtube, tiktok)
           │
           ▼
   PublishResult ──► journal local (actionLog) ──► rapport vers EBOS (après contrat)
```

### 3.1 Intention de publication

Les noms de champs seront alignés sur le contrat EBOS dès qu'il existera.

```ts
type PublishIntent = {
  intentId: string;           // UUID : clé d'idempotence, la même pour tous les fournisseurs
  emittingBrand: string;      // brand_id brand-kit.v1, qui garde la responsabilité éditoriale
  accountRef: string;         // entrée du registre, jamais un jeton
  network: "linkedin" | "facebook" | "instagram" | "youtube" | "tiktok" | "x";
  format: "text" | "image" | "video_short" | "video_long" | "document" | "reel";
  media?: { kind: "blob"; pathname: string; sha256: string }; // le connecteur lit le fichier lui-même
  texts: { title?: string; body: string; hashtags?: string[] };
  campaign?: { id: string; utm?: Record<string, string> };
  autonomy: "draft_only" | "human_review" | "autonomous";
  authorization?: { by: string; at: string; ref: string }; // validation de Ben ou de la délégation
  source: { kind: "post" | "animation" | "long_video"; id: number }; // une source rattachée à une mission est refusée
};

type PublishResult = {
  intentId: string;
  provider: "native_linkedin" | "native_meta" | "native_youtube" | "native_tiktok" | "buffer";
  status: "published" | "failed_definite" | "uncertain" | "refused" | "skipped";
  externalId?: string; url?: string; at: string; reason?: string;
};
```

**Aucun secret dans une intention ni dans un résultat.**

- Un adaptateur résout `accountRef` en jeton à l'intérieur de l'application (`openSealed`) au moment de l'appel.
- Le jeton ne sort jamais du processus.

### 3.2 Registre des comptes

Modèle additif `PublishingAccount` :

| Champ | Contenu |
|---|---|
| `id`, `ref` | Identifiants de l'entrée. |
| `network`, `provider` | Réseau, et fournisseur `native_*` ou `buffer`. |
| `ownerBrand` | Marque propriétaire, ou `platform`. |
| `displayName` | Nom affiché du compte. |
| `connection` | Pointeur vers `SocialConnection`, `LinkedinCredential` ou `MetaCredential`. Les jetons restent là où ils sont, scellés. |
| ~~`bufferChannelId`~~ | *(abandonné le 17/12 : Buffer relève de la SPG)* |
| `status` | État de l'entrée. |

Modèle `PublishingAccountGrant(accountId, brandId, grantedBy, grantedAt, revokedAt?)` :

- Un compte partagé n'émet pour une marque que si une autorisation explicite existe.
- Le repli Instagram de CISSP devient une ligne d'autorisation proposée à Ben. Il garde son comportement actuel tant que Ben ne l'a pas confirmée ou refusée.

### 3.3 Aiguillage

Modèle `PublishingRoute(accountId, network, mode)`, avec `mode` parmi `local`, `delegated`, `hybrid` et `disabled`. Le mode par défaut est **local**.

- **Bascule réversible** : changer de mode est une écriture journalisée (`publishing_route_changed`), refaite en un clic.
- **Autorité de contrôle séparée du moteur d'exécution** :
  - la route et l'autorisation sont décidées par Ben dans l'admin ;
  - l'adaptateur ne fait qu'exécuter ;
  - un agent MCP ne peut changer ni la route ni l'autorisation.

### 3.4 Idempotence et rapprochement

Table `PublishingAttempt` :

- Colonnes : `intentId`, `network`, `accountId`, `status`, `externalId`, `startedAt`, `finishedAt`, `reason`.
- Unicité sur `(intentId, network, accountId)`.
- **Le même intent soumis deux fois ne s'exécute qu'une fois**, quel que soit le fournisseur (natif ou Buffer).

Avant toute relance d'un `uncertain`, l'outil `reconcile(attempt)` interroge le fournisseur en lecture :

| Fournisseur | Moyen de vérifier |
|---|---|
| YouTube | `youtube.readonly` : derniers envois de la chaîne, par titre et par horodatage |
| TikTok | `/v2/post/publish/status/fetch/` avec le `publish_id` |
| Meta | lecture du flux de la Page (`pages_read_engagement`) |
| LinkedIn | **aucune lecture possible.** Le résultat reste « à vérifier par Ben ». |

Sans preuve, rien n'est relancé.

Les deux mécanismes existants (§2.2) deviennent des cas particuliers de cette table. Leurs règles restent inchangées : réclamation atomique et aucune relance à l'aveugle.

### 3.5 Interface d'exécution sécurisée (après le contrat EBOS)

Ces connecteurs pourraient être exposés à la passerelle fédérée (connecteur produit) par un point d'entrée unique, par exemple `POST /api/publishing/execute`. Conditions :

- L'appel porte une intention signée par EBOS. La clé de signature reste hors des contrats et hors du dépôt.
- Le compte doit être dans le registre, et la marque émettrice autorisée.
- La route doit être `delegated` ou `hybrid`, et le mode d'autonomie doit permettre l'exécution.
- L'appel renvoie un `PublishResult` et **jamais** de jeton.
- Il n'existe aucun accès à la base depuis l'extérieur, ni aucun export de compte.

`autonomous` reste refusé tant qu'aucune autorisation écrite de la direction n'est enregistrée.

### 3.6 Buffer

- Buffer ne sert qu'à combler les trous de couverture native. Aujourd'hui, le seul candidat évident est X, qui n'a pas de connecteur natif.
- Buffer reste sur l'offre gratuite, avec 3 canaux physiques au plus.
- **Aucun client Buffer n'est créé dans ce produit.** Si Buffer est retenu, il passe par la passerelle EBOS, avec `provider: "buffer"` dans le registre.

---

## 4. Impacts

**Code** (rien n'est écrit dans cette PR) :

- Nouveaux fichiers : `lib/publishing/port.ts`, `registry.ts`, `router.ts`, `reconcile.ts` et `adapters/{linkedin,meta,youtube,tiktok}.ts`. Ces adaptateurs enveloppent les fonctions existantes sans les modifier.
- `lib/studio/publish-server.ts` et `lib/marketing/schedule.ts` appelleront `PublishPort` au lieu des fonctions directes. En mode local, le comportement reste identique.
- `missionBound` reste contrôlé à l'entrée de `publishVideo` et sera vérifié une seconde fois à l'entrée du port.

**Prisma** : trois tables additives, `PublishingAccount`, `PublishingAccountGrant` et `PublishingRoute`, plus `PublishingAttempt`. Aucune colonne existante n'est supprimée.

**Admin** : Admin › Marques › Comptes de publication affichera, pour chaque compte :

- le propriétaire ;
- les marques autorisées (ajout et retrait explicites) ;
- le mode (local, délégué, hybride, désactivé) ;
- les tentatives incertaines à rapprocher.

**MCP** :

- Un nouvel outil en lecture, `publishing_accounts` : comptes, routes et autorisations, sans aucun jeton.
- Les demandes existantes (`content_video_publish`, `request_linkedin_publish`) ne changent pas.
- Aucun outil MCP ne pourra changer une route ou une autorisation.

**Agents et compétences** :

- Les consignes du studio et des agents de contenu préciseront que la publication passe par le port, et qu'une mission EBOS ne se publie jamais.
- Les instructions du serveur MCP seront mises à jour.

**Documentation** :

- `docs/SETUP-SOCIAL.md` et `docs/SETUP-META.md` : registre et partage explicite.
- Nouveau `docs/PUBLICATION.md` : modes, rapprochement, réversibilité.

**EBOS** :

- `contracts/formations/capabilities.v1.json` : statuts de publication recalés sur ce tableau.
- Aucune capacité n'est déclarée `live_verified` sans preuve.

---

## 5. Plan de migration

| Phase | Contenu | Condition | Réversibilité |
|---|---|---|---|
| P0 | Cet audit | — | — |
| P1 | Registre, autorisations et routes. Les tables sont remplies à partir de `LinkedinCredential`, `MetaCredential` et `SocialConnection`. Toutes les routes passent en `local`. Le repli Instagram de CISSP est proposé comme autorisation. **Codé et testé (voir §8), lancé par Ben le 16/12.** | Accord de Ben. Produit seul, sans inter-produits. | Tables additives ; les anciens chemins restent. |
| P2 | Adaptateurs et routeur. `publish-server` et `schedule.ts` passent par le port. Comportement identique, prouvé par les tests existants et de nouveaux tests. | P1 | Revenir aux appels directs (un seul commit). |
| P3 | `PublishingAttempt` et rapprochement YouTube, TikTok et Meta. Écran des incertains. | P2 | La table seule ; les notes existantes restent lues. |
| P4 | Modes `delegated` et `hybrid`, interface d'exécution sécurisée, rapport de résultats vers EBOS. | **Contrats canoniques EBOS publiés et autorisation explicite de la direction** | Route remise à `local` en un clic. |

---

## 6. Tests prévus

**Tests unitaires purs (vitest)** :

- **Routeur.** Chacun des quatre modes est vérifié. `disabled` refuse et journalise. `delegated` n'appelle jamais l'adaptateur local.
- **Autorisations.**
  - Un compte partagé est refusé sans autorisation explicite.
  - Une autorisation révoquée bloque l'émission.
  - Un compte physique n'a qu'un seul canal Buffer.
- **Idempotence.** La même intention soumise deux fois donne une seule exécution, y compris quand deux appels arrivent en même temps (réclamation atomique).
- **Rapprochement.** Un `uncertain` n'est jamais relancé sans preuve en lecture. Pour LinkedIn, il reste « à vérifier par Ben ».
- **missionBound.** Une intention issue d'une source rattachée à une mission est refusée par le port.
- **Modes d'autonomie.** `draft_only` n'exécute rien. `autonomous` est refusé sans autorisation enregistrée.
- **Secrets.** Les sérialisations d'intention, de résultat et du journal ne contiennent aucun champ ni aucune valeur de jeton.
- **Adaptateurs.**
  - `SocialError.definite` donne `failed_definite`.
  - Toute autre erreur donne `uncertain`.
  - Les formats sont refusés par réseau, par exemple Instagram sans visuel.

**Non-régression** : `tests/studio-social.test.ts`, `linkedin.test.ts`, `meta.test.ts`, `social-tokens.test.ts`, `studio-long.test.ts` et `studio-mcp.test.ts` restent verts sans modification.

**Recette synthétique** : elle s'appuie sur des fournisseurs simulés. Elle est **explicitement distinguée** d'une preuve en production, qui exige une publication réelle autorisée.

---

## 7. Blocages et actions exactes

| # | Blocage | Qui | Action |
|---|---|---|---|
| 1 | Pas de contrats canoniques de publication dans EBOS (`contracts/` sur `fb2a94f` ne contient que production, seo, strategy et les produits) | Direction EBOS | Publier les schémas intention, résultat, registre et route. La phase P4 attend ces schémas. |
| 2 | Application Meta non configurée : Facebook et Instagram sont désactivés | Ben | Suivre `docs/SETUP-META.md`, puis renseigner `META_APP_ID` et `META_APP_SECRET` dans Vercel (Production) et redéployer. |
| 3 | YouTube : état de connexion par marque invisible en lecture seule, et envois privés tant que Google n'a pas vérifié l'application | Ben | Vérifier Admin › Marques › Comptes de publication. Demander la vérification de l'application à Google, ou accepter des envois privés. |
| 4 | TikTok : clés absentes | Ben, plus tard | Rien à faire tant qu'ExamBoot_TikTok est suspendu. |
| 5 | Jeton LinkedIn (profil personnel) expirant vers le 26/01/2027 | Ben | Reconnecter LinkedIn avant cette date (Admin › Paramètres › LinkedIn). |
| 6 | Aucune publication sociale réelle observée sur 90 jours | — | Aucun connecteur social ne peut être déclaré « réellement opérationnel » à ce jour. |

**Prochaine action proposée** : lancer P1 (registre et routes, mode local) dès l'accord de la direction, et attendre les contrats EBOS pour P4. Les travaux studio, vidéo et SEO déjà autorisés continuent en parallèle.

---

## 8. Étape 1 livrée : le registre des comptes (16/12)

Lancée par Ben. **Rien ne change dans la publication** : aucun chemin de publication ne lit encore le registre. C'est l'étape 2, avec l'aiguillage, qui l'appliquera.

| Élément | Fichier |
|---|---|
| Règles pures : comptes dérivés des connexions, « qui peut émettre », modes | `lib/publishing/registry.ts` |
| Base : synchronisation idempotente, vue, décision de Ben journalisée (`publishing_grant_decided`) | `lib/publishing/server.ts` |
| Tables `publishing_accounts` et `publishing_grants`, additives | `prisma/migrations/20261217100000_publishing_registry/` |
| Admin › Marques › Registre des comptes de publication : propriétaire, mode, boutons Autoriser et Refuser par marque | `app/admin/marques/PublishingRegistry.tsx`, `publishing-actions.ts` |
| MCP : `brands action: "accounts"`, en lecture, sans jeton ni identifiant de connexion | `lib/mcp/tools-write.ts` |
| 11 tests vitest | `tests/publishing-registry.test.ts` |

**Règles appliquées par le registre**

- **Un compte par compte physique.** La référence est `<réseau>:<propriétaire>`, par exemple `youtube:cissp` ou `linkedin:platform`.
- **Comptes de la plateforme** (LinkedIn, Page Facebook et son Instagram) :
  - leur propriétaire est « Plateforme » ;
  - CISSP et Bâtisseur IA, qui les utilisent déjà, y reçoivent une autorisation **proposée** ;
  - cette autorisation reste valable jusqu'à ce que Ben la refuse, puis Ben la confirme ou la refuse ;
  - une nouvelle synchronisation n'écrase jamais sa décision.
- **Compte d'une marque** : seule la marque propriétaire y émet sans autorisation. Toute autre marque a besoin d'une autorisation explicite.
- **Compte déconnecté** : il est gardé, marqué absent, avec ses autorisations.
- **Modes** : tous les comptes sont en `local`. Les modes `delegated` et `hybrid` sont refusés tant que les contrats EBOS ne sont pas publiés. Aucun écran ne change encore le mode.
- **Buffer** : *(remplacé le 17/12)* la colonne `buffer_channel_id` a été retirée par la migration `20261217110000_publishing_registry_local_only`. Buffer, ses emplacements et ses quotas appartiennent à la SPG centrale. Aucun client Buffer n'existe dans ce produit.

**Vérifications faites**

- Typecheck, lint et vitest verts (1605 tests, après fusion de `main`, qui contient la correction du test `ebos-manifests` apportée par #206).
- La migration s'applique sur MariaDB local.
- Page Admin › Marques testée en local à 360 px : le refus d'une marque est enregistré et affiché.

**Niveau** : codé et testé. Aucune utilisation réelle en production avant la fusion par Ben.

---

## 9. Étape 2 : le port devant les connecteurs (17/12)

Chaque publication passe par le port juste avant l'appel au connecteur :
- les posts programmés : `publishDuePosts`, dans `lib/marketing/schedule.ts` ;
- les vidéos du studio : `deliverPublication`, dans `lib/studio/publish-server.ts`.

Les connecteurs eux-mêmes ne changent pas.

| Élément | Fichier |
|---|---|
| Règles pures : marque d'un post, compte utilisé (dont le repli Instagram de CISSP sur la plateforme), route `local` ou `refused` | `lib/publishing/port.ts` |
| Lecture du registre avant l'appel (aucun jeton, aucun appel réseau) | `lib/publishing/gate.ts` |
| Tests | `tests/publishing-port.test.ts`, plus un cas chacun dans `tests/marketing-schedule.test.ts` et `tests/studio-social.test.ts` |

**Comportement**

| Situation | Effet |
|---|---|
| Compte absent du registre | *(corrigé le 17/12)* Inscrit d'abord par la migration explicite (`syncRegistry`), puis décidé d'après le registre ; toujours inconnu : refus |
| Registre illisible | *(corrigé le 17/12)* Refus certain (fail-closed) |
| Usage d'avant le registre (autorisation « proposée », inscrite par la migration) | Publication, tant que Ben ne la refuse pas |
| Partage refusé par Ben, compte coupé, compte déconnecté, compte d'une autre marque sans autorisation | **Rien n'est envoyé.** Échec certain (jamais « incertain »), raison notée, Ben prévenu comme pour tout échec |
| Modes `delegated` et `hybrid` | Refusés tant que les contrats EBOS de publication n'existent pas (étape 4) |

**Non-régression** : `marketing-schedule`, `studio-social`, `studio-long`, `studio-mcp`, `linkedin`, `meta` et `social-tokens` restent verts. Seuls deux cas ont été ajoutés.

**Contre-épreuve** : sans le branchement du port, les deux cas d'intégration échouent. Le connecteur est appelé malgré le refus.

**Reste à faire** :
- P3 : table `PublishingAttempt` et rapprochement des résultats incertains ;
- P4 : passerelle EBOS, après les contrats.

Aucune publication réelle n'a été faite pour cette étape.

