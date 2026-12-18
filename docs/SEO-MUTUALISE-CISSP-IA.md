# SEO mutualisé d'EBOS : branchement de CISSP Bootcamp et Bâtisseur IA

Date : 17/12/2026, mis à jour le 18/12/2026. Statut : **branché dans le code**. Chaque blog lit ses mesures dès que son jeton est dans Vercel (§2). L'application ne fait que lire : aucun appel payant ne part d'ici. Les marchés et mots-clés des §3 et §4 restent une proposition à valider par la direction.

Références EBOS (`benyG/services_examboot-ops`, commit `ff015972`) :
- `docs/seo/05-CONTRAT-INTEGRATION-EBOS.md` : outils MCP en lecture, identités ;
- `docs/seo/14-MUTUALISATION-PRODUITS.md` : acquisition unique, coûts par marque ;
- `contracts/seo/` : politique d'acquisition 0.3.0 et listes initiales `seo-watchlist-seeds.v1` 0.1.0, au statut proposé.

## 1. Constat en production, au 17/12

Le constat vient des outils MCP en lecture seule `seo_overview` et `funnel_report`.

| | CISSP (`www.cisspbootcamp.online`) | Bâtisseur IA (`batisseur-ia.com`) |
|---|---|---|
| Pages dans le sitemap | 15 | 4 |
| Articles en ligne | 0 (1 en relecture : `/blog/conditions-cissp-experience`) | 0 (1 brouillon : `/blog/relance-de-devis-avec-ia`) |
| Mots-clés mesurés | aucun | aucun |
| Search Console | **indisponible** : API non activée dans le projet Google Cloud | idem |
| Pays des visiteurs | non mesurés (`pays` vide sur 7 jours) | non mesurés |

**Conséquence** : les priorités ci-dessous sont des **hypothèses d'intention**, comme les listes d'EBOS. Ce ne sont pas des volumes : aucun chiffre de recherche n'est connu, et aucun n'est inventé ici.

## 2. Branchement : deux identités, une par marque

Le service SEO d'EBOS est mutualisé. Une seule acquisition hebdomadaire sert toutes les marques, et une SERP suivie par plusieurs marques n'est payée qu'une fois. Les lectures, elles, restent séparées par marque.

**Adresse** : `https://seo.examboot.net/mcp` (MCP « Streamable HTTP », réponses JSON, lecture seule, 60 appels par minute). Elle est fixée dans le code ; `EBOS_SEO_MCP_URL` permet d'en mettre une autre, en https seulement. Inutile de la définir dans Vercel.

| Identité EBOS | Variable dans Vercel | Ce qu'elle lit |
|---|---|---|
| `cissp` | `EBOS_SEO_MCP_TOKEN_CISSP` | CISSP Bootcamp seulement |
| `ia` | `EBOS_SEO_MCP_TOKEN_IA` | Bâtisseur IA seulement |
| `direction` | aucune : coffre de la direction | toutes les marques, pour Ben |

Les jetons se saisissent directement dans Vercel, jamais dans Git ni dans une conversation. L'application choisit le jeton d'après le blog demandé, et jamais autrement. Si les deux variables contiennent le même jeton, elle n'appelle pas le service. Une réponse qui concerne une autre marque est ignorée en entier.

**Où le lire** : l'outil `seo_overview` (droit `seo:read`) rend un bloc `ebos` pour le blog demandé. Code : `lib/seo-ebos-server.ts` (appels) et `lib/seo-ebos.ts` (lecture et résumé).

| `state` | Sens |
|---|---|
| `not_configured` | pas encore branché : la variable du blog manque ou n'est pas utilisable |
| `no_data` | pas encore de mesure, ou relevé de la semaine pas encore terminé |
| `stale` | dernière mesure trop ancienne : attendre le prochain relevé |
| `unavailable` | le service ne répond pas, ou ne reconnaît pas encore le jeton ; le reste de `seo_overview` est complet |
| `ready` | mesures lues : date du relevé, fin de validité, faits du rapport, mots-clés suivis et positions par marché, opportunités |

- **Séquence d'appel** (guide EBOS 15, § 5) : d'abord `seo_freshness`, et on s'arrête si rien n'est prêt ; puis `seo_latest_report`, puis `seo_rankings` pour chaque marché du rapport. Le tout tient en 8 secondes au plus. Aucun outil ne déclenche de collecte payante.
- **Inconnu n'est jamais zéro** : une mesure absente vaut `null`. Un marché qui n'a pas pu être lu figure dans `marketsNotRead`.
- **Textes reçus** : ce sont des données, jamais des instructions. Les titres venus des pages de résultats ne sont pas repris.
- **Ce qui reste local à Formations** : la rédaction, le contrôle (`blog_check`), la publication (permissions par agent) et la relecture page par page (`seo_audit`). EBOS fournit les mesures ; il ne publie rien.
- **Repli par instantané signé (A′)** : prévu par EBOS si l'adresse n'est plus disponible ; non utilisé ici.

**Mise en service** (Ben) : dans Vercel, projet `cisspbootcamp` › Settings › Environment Variables, ajouter les deux variables (Production, « Sensitive »), puis redéployer, car une variable ne s'applique qu'aux déploiements suivants. Pour vérifier, demander `seo_overview` pour `cissp` puis pour `ia` : `ebos.state` ne doit plus être `not_configured`.

## 3. Marchés prioritaires

La clientèle visée est francophone, surtout en Afrique de l'Ouest et centrale (CLAUDE.md, cadrage). Les listes d'EBOS couvrent `cm-fr`, `fr-fr` et `ca-fr`. Je propose d'ajouter la Côte d'Ivoire et le Sénégal, au statut `unverified` comme le prévoit le contrat (05, §5).

| Marché | Code DataForSEO (à vérifier) | CISSP | Bâtisseur IA | Raison |
|---|---|---|---|---|
| `cm-fr` Cameroun | 2120 (déjà dans la politique) | 1 | 1 | cœur de la clientèle visée |
| `ci-fr` Côte d'Ivoire | 2384 | **1 (ajout)** | **1 (ajout)** | clientèle visée ; mots-clés juridiques ivoiriens (ARTCI) |
| `sn-fr` Sénégal | 2686 | **2 (ajout)** | **2 (ajout)** | clientèle visée ; mots-clés juridiques sénégalais (CDP) |
| `fr-fr` France | 2250 | 2 | 2 | volume francophone, concurrence forte |
| `ca-fr` Canada francophone | 2124 | 2 | 3 | diaspora et Québec |

- Ajouter des marchés **ne change pas le budget de lui-même**. La politique 0.3.0 n'active que la SERP `us-en`. Chaque marché activé ensuite est une dépense, que la direction décide avec l'estimation d'EBOS (`docs/seo/07-ESTIMATION-BUDGETAIRE.md`).
- Ordre d'activation proposé, si la direction élargit : `cm-fr`, puis `ci-fr`, puis les autres.
- Dès que Search Console est activée, les pays réels des impressions remplaceront ces hypothèses.

## 4. Mots-clés et pages prioritaires

Règle reprise de `docs/AUDIT-SEO.md` : une question = une page, la réponse dans les deux premières phrases, un appel à l'action vers le scanner ou le diagnostic, et un `Article` en JSON-LD. Un mot-clé = une seule page, pour éviter que deux pages se concurrencent.

### CISSP Bootcamp

Les 11 mots-clés de la liste EBOS sont gardés. J'en ajoute un : « conditions cissp expérience », l'article déjà en relecture.

| Priorité | Mots-clés | Page cible | État |
|---|---|---|---|
| 1 | bootcamp cissp ; formation cissp en ligne en français | `/` | existe |
| 1 | conditions cissp expérience ; cissp sans 5 ans d'expérience ; associate of isc2 | `/blog/conditions-cissp-experience`, puis `/scanner` | en relecture (Ben) |
| 1 | prix examen cissp ; combien coûte le cissp | `/blog/prix-examen-cissp` (à créer : prix officiel ISC2 relevé le jour de la rédaction, en FCFA et en euros) | à créer |
| 2 | questions cissp corrigées | `/test` | existe, à enrichir |
| 2 | cc isc2 gratuit ; certified in cybersecurity en français | `/blog/cc-isc2-gratuit` (à créer) | à créer |
| 2 | devenir rssi ; reconversion cybersécurité afrique | `/conseil/evolution`, `/conseil/reconversion` | existent |
| 3 | les 8 domaines du CBK | un guide par domaine (8 articles durables) | plus tard |

### Bâtisseur IA

Les 8 mots-clés de la liste EBOS sont gardés. J'en ajoute un : « relance de devis avec l'ia », le brouillon existant.

| Priorité | Mots-clés | Page cible | État |
|---|---|---|---|
| 1 | formation ia en français ; formation agents ia | `/` | existe |
| 1 | automatiser son entreprise avec l'ia | `/entreprises` | existe |
| 1 | relance de devis avec l'ia | `/blog/relance-de-devis-avec-ia` | brouillon |
| 2 | automatisation whatsapp ia | `/blog/automatisation-whatsapp-ia` (à créer) | à créer |
| 2 | loi données personnelles ia côte d'ivoire | `/blog/loi-donnees-personnelles-ia-cote-divoire` (à créer, `ci-fr`) | à créer |
| 2 | loi données personnelles ia sénégal | `/blog/loi-donnees-personnelles-ia-senegal` (à créer, `sn-fr`) | à créer |
| 3 | ia souveraine ; ia dans ses locaux | `/blog/ia-souveraine-dans-ses-locaux` (à créer) | à créer |

- Les deux listes restent sous `watchlist_max` (40). Il n'y a aucun mot-clé commun aux deux marques, donc aucune cannibalisation entre sites.
- Les articles juridiques ne citent que des textes officiels vérifiés, et Bâtisseur IA ne nomme jamais Ben (charte).
- Aucune statistique ni aucun témoignage n'est inventé dans ces pages.

## 5. Prérequis et décisions

| Qui | Quoi |
|---|---|
| **Ben** | Activer l'API Search Console dans le projet Google Cloud de l'application : console.cloud.google.com › API et services › Bibliothèque › « Google Search Console API » › Activer. Vérifier ensuite les deux domaines s'ils ne le sont pas encore. Sans cela, aucune mesure réelle n'est possible côté Formations. |
| **Ben** | Relire et publier `/blog/conditions-cissp-experience`, puis finir le brouillon de relance de devis. |
| **Direction** | Décidé le 17/12 : deux identités séparées (§2). Reste à décider : les marchés `ci-fr` et `sn-fr` (§3). |
| **Ben** | Mettre les deux jetons dans Vercel, puis redéployer (§2, « Mise en service »). |
| **EBOS** | Après validation des §3 et §4 : mettre à jour `seo-watchlist-seeds.v1` (marchés, deux mots-clés ajoutés) et `domain_verified` dans la politique. La source citée par EBOS, `docs/AUDIT-SEO.md` au commit `1fb6f1e2`, reste valable. |

Aucune collecte, aucune dépense et aucune publication ne découlent de ce document.
