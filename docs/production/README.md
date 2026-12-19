# Production multimarque : moteur motion

Le moteur motion de Formations (CISSP Bootcamp, Bâtisseur IA) produit pour une autre marque. Il reçoit sa charte (`brand-kit.v1`) et une mission (`production-mission.v1`). Premier pilote : CTFFactory.

> **Statut : pilote, aligné sur les contrats canoniques d'EBOS.** Les contrats font foi dans `services_examboot-ops`, `contracts/production/`, commit `2fe5d3cb`. Ils sont copiés sans modification dans [`contracts/ebos/`](../../contracts/ebos/) et épinglés par leur sha256 (`PIN.json`). Ce produit ne publie plus de schéma à lui.

## 1. Audit du moteur

| Élément | Avant | Maintenant |
|---|---|---|
| Couleurs du rendu (`lib/marketing/motion/draw.ts`) | Palette fixe `BRAND_COLORS`, plus des `rgba(...)` en dur | Palette lue dans la charte (`lib/marketing/motion/kit.ts`) |
| Polices | « Inter Tight » et « Inter » en dur | Polices de la charte. Une police non fournie par le moteur doit avoir son fichier. |
| Signature, adresse, points | `motionKit()` avec un `if (kind === "ia")` | Signature lue dans la charte ; adresse et jours du programme fixés par la plateforme. Une marque externe n'a pas de points. |
| Logo | Aucun | Petit logo de la charte avant la signature |
| Mots ajoutés par les gabarits | Français en dur (« Avant », « Faites glisser »…) | Dans la langue de la charte (`fr`, `en`) |
| Rédaction du scénario (`ai.ts`) | Règles CISSP ou IA, français, vouvoiement | Pour une marque externe : langue (celle du brief, sinon la première de la charte), registre, ton et interdits de la charte, faits de la marque seuls, scènes propres aux programmes exclues |
| Fond vidéo MiniMax, voix off, audit | Réglés pour CISSP ou IA | Refusés pour une marque externe |
| Publication | Liée au post de la cohorte | Une vidéo de mission n'a pas de post : elle ne peut pas être programmée. |

Ce qui reste propre à CISSP et IA, hors du moteur motion : les visuels fixes (`lib/marketing/compose*.tsx`, `brand.ts`) et les invites MiniMax d'images et de plans.

## 2. Charte `brand-kit.v1` (canonique)

Contrat : [`contracts/ebos/brand-kit.v1.schema.json`](../../contracts/ebos/brand-kit.v1.schema.json). Miroir zod : `lib/brand-kit/schema.ts`.

- **Champs** : `contract`, `brand_id`, `version` (semver, préversion permise), `updated_on` ; `palette` (six couleurs #RRGGBB, `default_mode`, `variants.dark` et `variants.light` partielles) ; `typography` (`display`, `body`, `mono` : famille, `url` https ou `null`, licence) ; `logos` (usage `primary`, `mono`, `small`, `icon` ou `wordmark` ; format `svg`, `png` ou `webp` ; `background` `dark`, `light` ou `any`) ; `photo_style`, `video_style` ; `voice` (`tone`, `register`, `languages`) ; `forbidden` (`claims`, `expressions`, `representations`) ; `signature` ; `cta_url`. Tout champ inconnu fait refuser la charte.
- **Contrôles d'EBOS repris** (`check_brand_kit`) : aucun motif de secret, aucune adresse e-mail hors domaines d'exemple, `updated_on` pas dans le futur.
- **Empreinte** : sha256 du JSON canonique, la fonction d'EBOS et de CTFFactory (`json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=False)`, UTF-8). Code : `lib/brand-kit/canonical.ts`. Elle est calculée sur le document **tel que reçu**, jamais sur une copie remise en forme. Limite connue : une fois le JSON lu, JavaScript ne distingue pas `2.0` de `2` ; une valeur entière est écrite comme un entier. Les champs entiers du contrat sont des entiers, les montants ont des décimales.
- **Polices** : le moteur fournit « Inter » et « Inter Tight ». Toute autre police de titre ou de texte doit avoir son fichier (`url`), sinon la mission est refusée avant toute dépense.

**Les marques de la plateforme** sont deux chartes canoniques en données : `content/brand-kits/cissp.json` et `ia.json`. Leur rendu ne change pas : `tests/motion-brand-regression.test.ts` compare chaque opération de dessin aux empreintes enregistrées avant le changement (`tests/fixtures/motion-golden.json`).

### Profil motion (adaptation de ce moteur, hors contrat)

La charte canonique n'accepte aucun champ en plus. Ce que le moteur sait ajouter à une marque voyage donc **à côté** de la charte, dans un profil motion facultatif envoyé avec la mission (`lib/production/motion-profile.ts`). La charte et son empreinte restent celles de la marque. Ces champs ont été validés par Ben le 15/12 sur prototypes :

- `roles` : les couleurs du produit. `stage` et `stage_deep` donnent la scène produit sombre, `neon` la lueur, puis viennent les rôles `ai`, `service`, `artifact`, `danger`, `info`, `badge`, et `story` pour la scène des récits.
- `mascot` : PNG transparent (https), dessiné tel quel, jamais redessiné ni retourné.
- `footer_signature: false` : le pied de page ne garde que le logo et le site.
- `scenes` : les scènes produit permises (12, `lib/marketing/motion/product-scenes.ts`). Elles ne sont jamais proposées à CISSP Bootcamp ni au Bâtisseur IA.
- `grounds` : les fonds que la marque alterne (`dark`, `light`, `night`, `story`). Le fond clair vient de `palette.variants.light` de la charte ; le logo de chaque fond vient de `logos[].background`.

Sans profil, la vidéo utilise la charte seule, sur un seul fond. Pour que ces champs entrent dans le contrat, EBOS les ajouterait à `brand-kit.v1` (extension additive v1.x) ; le profil disparaîtrait alors.

Fixtures synthétiques (URL fictives) : `tests/fixtures/brand-kits/ctffactory.*.synthetic.json`, `tests/fixtures/motion-profiles/ctffactory.synthetic.json`.

## 3. Mission `production-mission.v1` (canonique)

Contrat : [`contracts/ebos/production-mission.v1.schema.json`](../../contracts/ebos/production-mission.v1.schema.json). Miroir zod et contrôles : `lib/production/mission.ts`. Catalogue : [`contracts/ebos/capability-catalog.v1.json`](../../contracts/ebos/capability-catalog.v1.json).

**Contrôles avant tout appel payant** (sinon rien n'est enregistré ni produit, et le refus est journalisé sans contenu) :
- ceux d'EBOS (`check_mission`) : la marque est au catalogue, le fournisseur `formations` / `animations` y est déclaré pour cette capacité et sert cette marque ; la version et l'empreinte de la charte sont celles de la mission ; chaque fait vient du produit propriétaire de la marque et n'est pas daté après la mission ; la devise est une devise revue ;
- ceux de ce produit : capacité `video_motion` seulement, mission reçue en `draft` ou `requested` sans livrable, durée maximale donnée, `created_on` pas dans le futur, marque qui n'est pas une marque de la plateforme, polices disponibles, fichiers de la charte et du profil joignables par le relais (§ 5), profil de la même marque.

**Cycle de vie** (transitions d'EBOS) : `draft` → `requested` → `awaiting_validation` → `delivered`, avec `rejected` et `expired` ; `delivered`, `rejected` et `expired` sont terminaux. La réception vaut demande (`requested`). Un échec (écriture, rendu) laisse la mission `requested` avec son erreur : EBOS n'a pas d'état « échec ».

**Production** :
- **Rédaction** : l'IA de rédaction (ChatGPT, comme toutes les communications) écrit le scénario.
- **Chiffres** : seuls ceux des faits peuvent apparaître à l'écran. Tout autre nombre fait refuser le scénario.
- **Durée** : `max_duration_s`, 40 secondes au plus.
- **Pas de plan MiniMax ni de voix off.**

## 4. Outil MCP `animations`

```
action: "mission", mission: {…}, brand_kit: {…}, motion_profile: {…} (facultatif)
action: "mission_render", missionId: "…"                    → coût du rendu, rien n'est lancé
action: "mission_render", missionId: "…", accept_cost: true → rendu lancé, une fois
action: "mission_get", missionId: "…"
action: "missions", brand: "ctffactory"
```

- **Permission d'écriture distincte** : `mission` et `mission_render` exigent la permission « production pour une autre marque », accordée par Ben client par client (Admin › Prise MCP › Applications connectées ; `lib/production/permission.ts`). Elle est refusée à une application en lecture seule et à une application « Agrégats seulement » : le collecteur EBOS ne peut ni la recevoir ni s'en servir, même si elle a été accordée avant. Elle est revérifiée à chaque appel ; une vérification impossible refuse l'appel.
- **Idempotence** : la même `mission_id` n'est produite qu'une fois. L'empreinte du contenu de la mission (`mission_sha256`, sans `status`, `asset_ref` ni `cost`) est gardée : même contenu, la mission est renvoyée telle qu'elle est (et son écriture est relancée si elle avait échoué, par un seul appel) ; autre contenu ou autre profil, refus.
- **Coût avant rendu** : rien n'est rendu à la réception. `mission_render` sans `accept_cost` donne le coût du rendu sans rien lancer : aucun appel MiniMax (0), minutes de rendu et stockage non mesurés, donc total inconnu, jamais 0. Avec `accept_cost: true`, l'acceptation est journalisée, les chiffres à l'écran et les fichiers sont revérifiés, et le rendu est demandé une fois : un rendu en cours ou un MP4 déjà fait ne sont pas relancés, et deux acceptations simultanées ne lancent qu'un rendu.
- Une vidéo de mission ne passe ni par `render`, `shots`, `voice`, `versions` ni `restyle`. Elle se modifie (`edit`) tant que la mission est `requested`, puis plus du tout.

## 5. Relais des fichiers de la marque

Le logo, les polices et la mascotte passent par le site (`/api/marketing/animations/[id]/marque/[asset]`), pour l'aperçu de l'admin ou le rendu (jeton de rendu). La marque n'a pas à autoriser d'autre origine. Code : `lib/production/safe-fetch.ts`, `lib/production/assets.ts`.

- **Adresse** : seulement les fichiers de la charte et du profil de la mission ; https, nom d'hôte (pas d'IP), port 443, sans identifiant, paramètre ni fragment, pas de nom local ou interne.
- **Résolution DNS** : chaque adresse obtenue est vérifiée dans la résolution même du socket (privées, réservées, boucle locale, lien local, IPv6 locales, adresses IPv4 encapsulées). Un nom qui change entre la vérification et la connexion (DNS rebinding) est donc refusé aussi.
- **Redirections** : jamais suivies.
- **Taille et durée** : 2 Mo au plus, contrôlés sur l'en-tête puis pendant la lecture ; 15 secondes au plus pour toute la lecture, même si le serveur envoie ses octets un à un.
- **Type** : celui annoncé et celui des premiers octets (PNG, WebP, SVG, police) doivent convenir à l'usage. La réponse porte `nosniff` et une CSP `sandbox`.
- **Empreinte** : les premiers octets servis pour un fichier sont épinglés (sha256 sur la mission) ; d'autres octets plus tard sont refusés (409).

## 6. Traçabilité et validation

Chaque mission est une ligne de `production_missions` (mission et charte gardées telles que reçues, `mission_sha256`, profil, empreintes des fichiers). `mission_get` renvoie :
- `mission` : le document canonique à jour, valide contre le contrat. `status` ; `asset_ref` opaque (`formations:animation/<id>`, jamais une URL) en `awaiting_validation` et `delivered` ; `cost` (`{amount: null, currency: null, unknown: true}` tant qu'une part est inconnue).
- `suivi` : étape, vidéo, demande de validation, détail du coût, empreintes, erreur.

**Validation avant toute diffusion** :
1. Une fois le MP4 rendu, une demande « Livraison d'une vidéo à une autre marque » attend Ben dans Admin › Prise MCP › Demandes, et la mission passe à `awaiting_validation`.
2. À la validation, seul le fichier vu est livré (`delivered`). Si la vidéo a changé, rien n'est livré. Le fichier reste au studio : la vidéo est déclarée à EBOS, et la marque la cite dans ses publications ([mode d'emploi](../SPG-CONSOMMATEUR-FORMATIONS.md)).
3. Une demande refusée donne `rejected` ; une demande expirée donne `expired`.
4. Rien n'est publié sur les canaux de CISSP Bootcamp.

## 7. Tests d'interopérabilité

- `tests/ebos-contracts.test.ts` : fichiers épinglés ; empreinte de la charte d'exemple d'EBOS (`3eef1804…`) et d'un document piège (accents, caractères de contrôle, émoji, séparateurs Unicode, nombres) identique à Python ; mêmes verdicts que le validateur d'EBOS (Draft 2020-12) sur 53 vecteurs (`tests/fixtures/ebos/schema-vectors.json`, produits par `ebos.production` au commit épinglé) ; fixtures 001 à 004 d'EBOS.
- `tests/production-server.test.ts` : idempotence, coût avant rendu, rendu unique, transitions, livraison.
- `tests/production-assets.test.ts` : relais (adresses, DNS, redirections, taille, type, empreinte).
- `tests/production-permission.test.ts` : permission distincte du jeton agrégats.

Pour suivre une nouvelle version d'EBOS : recopier les contrats et fixtures, mettre à jour `PIN.json`, régénérer les vecteurs avec le validateur d'EBOS, relancer les tests.

## 8. Démonstration hors ligne

```
pnpm motion:demo --kit <charte.json> [--profile <profil.json>] --storyboard docs/production/demo-storyboard.json --out <dossier> --format portrait --video
```

Le script dessine chaque scène (PNG) et, avec `--video`, le MP4 (ffmpeg), dans Chromium, avec le même code de dessin que l'aperçu et le rendu. Il ne stocke, n'envoie et ne publie rien ; il n'appelle aucune IA.

## 9. Pilote CTFFactory

1. **Charte officielle** : à publier par CTFFactory au format canonique `brand-kit.v1`, avec son empreinte calculée par la fonction partagée. Elle n'est pas dans ce dépôt, pour ne pas y dupliquer la charte.
2. **Faits** : ceux de l'outil `publishable_figures` de CTFFactory, transmis tels quels dans `facts`, avec `source_product: "ctffactory"`.
3. **Couleurs produit, mascotte, scènes et fonds** : dans le profil motion envoyé avec la mission, tant qu'EBOS ne les a pas ajoutés au contrat.
4. **Production** : après revue, fusion et déploiement, `animations` › `mission`, puis `mission_render` (coût lu, puis `accept_cost`). Le livrable attend ensuite la validation de Ben.

## 10. Suites hors de ce PR

- **Coût par marque dans `ebos_costs`** : il changerait le contrat agrégé épinglé par EBOS. À faire avec un réépinglage.
- **Visuels fixes et carrousels d'images (`compose*.tsx`), plans MiniMax et voix off** : à paramétrer par charte dans un lot suivant.
- **Éditeur de l'admin** : les scènes produit s'y affichent mais leurs textes se modifient par l'outil MCP, pas encore par des champs dédiés.
