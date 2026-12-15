# Production multimarque : moteur motion

Le moteur motion de Formations (CISSP Bootcamp, Bâtisseur IA) produit maintenant pour une autre marque. Il reçoit sa charte (`brand-kit.v1`) et une mission (`production-mission.v1`). Premier pilote : CTFFactory.

> **Statut : pilote.** Les deux contrats suivent la description d'EBOS (`services_examboot-ops`, `docs/missions/PROMPTS-PRODUCTION-INTER-MARQUES.md`). Leurs versions officielles ne sont pas encore publiées dans le dépôt EBOS. Les schémas de ce dossier sont ceux que ce produit vérifie : ils seront réalignés sur la publication d'EBOS. La charte officielle de CTFFactory n'existe pas encore non plus (voir « Pilote CTFFactory »).

## 1. Audit du moteur

| Élément | Avant | Maintenant |
|---|---|---|
| Couleurs du rendu (`lib/marketing/motion/draw.ts`) | Palette fixe `BRAND_COLORS`, plus des `rgba(...)` en dur | Palette lue dans la charte (`lib/marketing/motion/kit.ts`) |
| Polices | « Inter Tight » et « Inter » en dur | Polices de la charte. Une police non fournie par le moteur doit avoir son fichier. |
| Signature, adresse, points | `motionKit()` avec un `if (kind === "ia")` | Signature lue dans la charte ; adresse et jours du programme fixés par la plateforme. Une marque externe n'a pas de points. |
| Logo | Aucun | Petit logo de la charte avant la signature |
| Mots ajoutés par les gabarits | Français en dur (« Avant », « Faites glisser »…) | Dans la langue de la charte (`fr`, `en`) |
| Rédaction du scénario (`ai.ts`) | Règles CISSP ou IA, français, vouvoiement | Pour une marque externe : langue, ton et interdits de la charte, faits de la marque seuls, scènes propres aux programmes exclues |
| Fond vidéo MiniMax, voix off, audit | Réglés pour CISSP ou IA | Refusés pour une marque externe dans ce pilote |
| Publication | Liée au post de la cohorte | Une vidéo de mission n'a pas de post : elle ne peut pas être programmée (`planPost` exige l'animation du post). |

Ce qui reste propre à CISSP et IA, hors du moteur motion : les visuels fixes (`lib/marketing/compose*.tsx`, `brand.ts`) et les invites MiniMax d'images et de plans.

## 2. Charte `brand-kit.v1`

Schéma : [`brand-kit.v1.schema.json`](brand-kit.v1.schema.json). Code : `lib/brand-kit/schema.ts`.

- **Champs** : `brand_id`, `version` (semver), `updated_on` ; `palette` avec `background`, `surface`, `text`, `muted`, `accent`, `accent_alt` (#RRGGBB) et une variante `light` facultative ; `typography` avec `display`, `body` et `mono` facultatif (famille et URL du fichier) ; `logos` (`primary`, `mono` ou `small` ; `svg` ou `png` ; URL) ; `photo_style`, `video_style` ; `voice` (ton, `tu`, `vous` ou `none`, langues) ; `forbidden` ; `signature` ; `cta_url`.
- **Sans secret ni donnée personnelle** : URL en https, sans paramètre ni identifiant ; aucun e-mail ni téléphone. Tout champ inconnu fait refuser la charte.
- **Empreinte** : sha256 (hexadécimal) du JSON canonique (clés triées, sans espace, UTF-8). Code : `lib/brand-kit/fingerprint.ts`.
- **Polices** : le moteur fournit « Inter » et « Inter Tight ». Toute autre police doit donner son fichier (woff2, woff, ttf ou otf). Sinon la mission est refusée avant toute dépense. Un fichier qui ne se charge pas arrête le rendu avec son nom : jamais de police système à la place.
- **Fichiers de la marque** : le logo et les polices passent par le site (`/api/marketing/animations/[id]/marque/[asset]`). La marque n'a donc pas à autoriser d'autre origine (les logos de CTFFactory n'envoient pas d'en-tête CORS). Le relais ne lit que les fichiers de la charte de la mission : https, hôte public, type attendu, 2 Mo au plus.

**Les marques de la plateforme** sont deux chartes en données : `content/brand-kits/cissp.json` et `ia.json`. Leur rendu ne change pas. `tests/motion-brand-regression.test.ts` compare chaque opération de dessin, pour tous les types de scène, aux empreintes enregistrées avant le changement (`tests/fixtures/motion-golden.json`, `scripts/motion-golden.ts`).

## 3. Mission `production-mission.v1`

Schéma : [`production-mission.v1.schema.json`](production-mission.v1.schema.json). Code : `lib/production/mission.ts`.

Champs :
- `mission_id`, `created_on`, `requested_by` (un rôle, jamais un nom) ;
- `capability` (`video_motion` seulement ici) ;
- `target_brand`, `brand_kit_version`, `brand_kit_sha256` ;
- `brief` : objectif, public, canal, durée maximale en secondes ;
- `facts` : `label`, `value`, `unit`, `as_of`, `source_product`, `source_tool` ;
- `provider` (`formations` / `animations`) ;
- `status`, `asset_ref`, `cost`.

**Contrôles avant tout appel payant** (sinon rien n'est enregistré ni produit, et le refus est journalisé sans contenu) :
- la marque visée est celle de la charte reçue, à la même version et à la même empreinte ;
- la capacité et le fournisseur sont ceux de ce produit, et la mission arrive au statut `requested` ;
- les faits viennent de la marque visée (`source_product`) et ne sont pas datés dans le futur ;
- la marque n'est pas une marque de la plateforme (CISSP et IA passent par `create`) ;
- la charte donne au moteur tous ses fichiers.

**Production** :
- **Rédaction** : l'IA de rédaction (ChatGPT, comme toutes les communications) écrit le scénario avec la langue, le ton et les interdits de la charte.
- **Scènes exclues** : `product` (une page de ce site), `domains` et `riskmatrix` (CISSP), `dashboard`, `inbox` et `draft` (Bâtisseur IA).
- **Chiffres** : seuls ceux des faits peuvent apparaître à l'écran. Tout autre nombre fait refuser la vidéo, sans rendu.
- **Durée** : la vidéo est ramenée à la durée du brief.
- **Pas de plan MiniMax ni de voix off.**

## 4. Outil MCP `animations`

```
action: "mission", mission: { …production-mission.v1 }, brand_kit: { …brand-kit.v1 }, render: true
action: "mission_get", missionId: "…"
action: "missions", brand: "ctffactory"
```

- La même `mission_id` n'est jamais produite deux fois : le second appel renvoie la mission existante.
- L'outil est un outil d'écriture. **Le collecteur EBOS (identité « Agrégats seulement ») n'y a pas accès** : il ne voit que les outils `ebos_*`. Un agent de mission EBOS a besoin d'un consentement d'écriture distinct, accordé par Ben ; ce PR n'en crée aucun.

## 5. Traçabilité et validation

Chaque mission est une ligne de `production_missions`. `mission_get` donne :

| Information | Champ |
|---|---|
| Mission d'origine | `mission_id`, `requested_by`, `capability`, `provider` ; mission et charte gardées telles que reçues |
| Marque bénéficiaire | `target_brand` |
| Version de la charte | `brand_kit_version`, `brand_kit_sha256` |
| Statut | `requested`, `awaiting_validation`, `delivered`, `rejected`, `expired`, `failed` |
| Livrable | `animation_id` ; `asset_ref` (le MP4) une fois livré |
| Coût | `cost {amount, currency, unknown, parts}` |

**Coût** :
- La rédaction est mesurée : chaque appel IA d'une mission est inscrit au journal `ai_usage` avec `brand` et `mission`.
- Le rendu (GitHub Actions) et le stockage (Vercel Blob) ne sont pas mesurés : ils sont déclarés inconnus.
- Une part inconnue rend le total inconnu (`amount: null`, `unknown: true`), jamais 0.

**Validation avant toute diffusion** :
1. Une fois le MP4 rendu, la mission passe à `awaiting_validation`.
2. Une demande « Livraison d'une vidéo à une autre marque » (`content_brand_delivery`) attend Ben dans Admin › Prise MCP › Demandes. Sa délégation est au plus « Agent avec contrôle ».
3. À la validation, seul le fichier vu est livré. Si la vidéo a été modifiée ou rendue de nouveau, la demande ne livre rien.
4. Une demande refusée donne `rejected` ; une demande expirée donne `expired`.
5. Rien n'est publié sur les canaux de CISSP Bootcamp.

## 6. Démonstration hors ligne

```
pnpm motion:demo --kit <charte.json> --storyboard docs/production/demo-storyboard.json --out <dossier> --format portrait --video
```

Le script dessine chaque scène (PNG) et, avec `--video`, le MP4 (ffmpeg), dans Chromium, avec le même code de dessin que l'aperçu et le rendu. Il ne stocke, n'envoie et ne publie rien ; il n'appelle aucune IA. Avec la charte synthétique (`tests/fixtures/brand-kits/ctffactory.synthetic.json`), il s'arrête sur la première police introuvable : c'est le comportement attendu, puisque les URL de cette charte sont fictives.

## 7. Pilote CTFFactory

1. **Charte officielle** : à publier par CTFFactory (prompt 2 de la mission EBOS) dans un seul fichier, servi par un outil MCP `brand_kit` qui renvoie la charte et son sha256. Une charte provisoire a été tirée de `ctfgen/static/style.css` et des logos publics : couleurs #010302, #0B120F, #F2FFF6, accent #0AFF63 et #05C34B ; Inter et JetBrains Mono ; `logo-saas`. Elle a servi au rendu de démonstration remis à Ben. Elle n'est pas dans ce dépôt, pour ne pas y dupliquer la charte.
2. **Faits** : ceux de l'outil `publishable_figures` de CTFFactory (arrondis vers le bas, datés), transmis tels quels dans `facts`, avec `source_product: "ctffactory"`.
3. **Production** : après fusion et déploiement, `animations` › `mission` avec `render: true`. Le livrable attend ensuite la validation de Ben.

## 8. Suites hors de ce PR

- **Coût par marque dans `ebos_costs`** : il changerait le contrat agrégé épinglé par EBOS. À faire avec un réépinglage.
- **Visuels fixes et carrousels d'images (`compose*.tsx`), plans MiniMax et voix off** : à paramétrer par charte dans un lot suivant.
- **Variante claire de la palette** : non utilisée par le moteur motion, qui dessine sur fond sombre.
