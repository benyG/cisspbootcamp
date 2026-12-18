# CISSP Bootcamp et Bâtisseur IA dans EBOS — V1

Date : 18/12/2026. Orientation de la direction : les deux marques partagent ce dépôt, mais gardent dans EBOS des identités, objectifs, marchés, missions et résultats distincts. Ce document fait l'audit et dit ce qui est prêt, ce qui manque et qui doit décider.

## 1. Audit des capacités agentiques

Les cinq agents de la plateforme (`lib/agents/registry.ts`) servent les deux marques avec les mêmes outils. La marque est toujours un paramètre de l'appel, jamais implicite.

| Agent | Rôle | Outils principaux | Paramètre de marque |
|---|---|---|---|
| Dispatcher (pilote automatique) | coordination quotidienne, rapport à Ben | `pilot_overview`, `action_queue`, `weekly_cycle`, `cycle_plan` | par cohorte (programme CISSP / CC ou Bâtisseur IA) |
| Strategist | analyse, rapport du lundi | `analyst`, `funnel_report`, `marketing_overview`, `topics` | tunnel CISSP et diagnostic Bâtisseur IA séparés |
| Copywriter | posts, relances | `generate_posts`, `schedule_post`, `draft_followup`, `request_email` | `kind` cissp ou ia, puis la cohorte |
| SEO blogger | blogs `cissp` et `ia` | `blog_*`, `seo_overview`, `seo_audit` | `site` cissp ou ia, un blog et un domaine par marque |
| Videographer | vidéos, images, missions EBOS | `animations`, `long_videos`, `studio_produce`, `brands` | `brand` : la charte de la marque |

- **Garde-fous communs** : plafond d'actions réglable par agent (#218), raison de chaque échec, budget IA, délégation et validation propriétaire. Le code ne passe jamais par l'agent.
- **Attribution des coûts** : chaque appel d'IA payant est enregistré avec sa fonctionnalité, et avec sa marque et sa mission quand il en a une (`ai_usage` : `brand`, `mission`).

## 2. Missions EBOS pour chacune des deux marques

- **Fait (cette PR)** : la réception accepte une mission `production-mission.v1` qui vise `cissp` ou `ia`, aux conditions suivantes :
  - le catalogue EBOS dit que `formations/animations` sert cette marque ;
  - la mission porte la charte de **cette** marque (version et empreinte : `cissp` 1.0.0 `449a4cad…`, `ia` 1.0.0 `1e63035a…`) ;
  - ses faits viennent de `formations`.

  Avant, ces deux marques étaient refusées en dur. Une mission pour l'une avec la charte de l'autre est refusée. Tests : `tests/production-mission.test.ts`.
- **Traçabilité, déjà en place** :
  - la mission est enregistrée avec sa marque cible et l'empreinte de sa charte ;
  - le scénario et le rendu lui sont rattachés ;
  - son coût est mesuré par mission ;
  - la livraison passe par la validation de Ben ;
  - le journal EBOS (`mission-journal.v1`) est tenu par EBOS.
- **Contrat manquant (EBOS)** : le catalogue de production 1.1.0 rattache bien `cissp` et `ia` à `formations`, mais **aucune capacité ne les sert**. `video_motion` ne sert que `ctffactory` et `examboot` (EBOS, rapport du lot 3C : « aucune capacité pour cissp »). EBOS doit :
  1. ajouter `cissp` et `ia` à `serves` dans une version du catalogue ;
  2. définir les capacités voulues pour elles (vidéo, article de blog, post ?) ;
  3. publier la nouvelle version.

  Formations ré-épinglera alors le catalogue (`contracts/ebos/capability-catalog.v1.json`). La réception est prête.

## 3. SEO mutualisé : deux identités

Branché dans le code le 18/12/2026 (`docs/SEO-MUTUALISE-CISSP-IA.md` §2) : le jeton `EBOS_SEO_MCP_TOKEN_CISSP` ne lit que `cissp`, le jeton `EBOS_SEO_MCP_TOKEN_IA` ne lit que `ia`, et chacune a son rapport, rendu par `seo_overview`. Aucune acquisition DataForSEO n'est faite ici.

**Reste à faire (Ben)** : mettre les deux jetons dans Vercel, puis redéployer.

## 4. SPG

Le client du rôle `product` est prêt et épinglé sur la révision 4 (#215, fusionnée). Il n'est pas activé : `SPG_URL` et `SPG_TOKEN` ne sont pas définis. Les soumissions d'exemple d'EBOS pour `cissp` et `ia` sont complétées exactement comme le fait la SPG, et testées. Aucune intégration sociale concurrente n'a été ajoutée. Les connecteurs locaux ne publient que sur la route `local`, explicitement autorisée.

**Bloquant (EBOS et direction)** :
- la révision 4 est sur `feature/spg-admin`, alors que main d'EBOS est en révision 3 ;
- le rôle `product` ne peut lire ni la politique ni les campagnes qu'une mission doit citer ;
- il faut l'identité `product` de Formations et le GO d'activation.

## 5. Rédaction et publication locales des articles

Rien ne change. Les deux blogs restent locaux : rédaction, `blog_check`, permissions par agent, publication et sitemaps. Le SEO mutualisé n'apporte que des mesures, et la SPG ne concerne que les réseaux sociaux.

## 6. Résultats propres à chaque marque

| Résultat | Séparé par marque aujourd'hui ? | Où |
|---|---|---|
| Encaissements | oui, par programme (CISSP / CC, Bâtisseur IA formation, Bâtisseur IA Entreprises) | `ebos_revenue` |
| Cohortes et remplissage | oui, par programme | `ebos_cohorts` |
| Prospects | **non** dans l'agrégat (par source, pays, palier) ; oui dans l'admin (scanner CISSP, diagnostic IA) | `ebos_leads`, `funnel_report` |
| Coûts | **non** dans l'agrégat (par fonctionnalité) ; oui par mission | `ebos_costs`, `ai_usage` |
| SEO | oui, par site | `seo_overview cissp` / `seo_overview ia` |
| Missions de production | oui, par marque cible | `animations missions brand=…` |

**Décision requise (direction et EBOS)** : ajouter une dimension « marque » à `ebos_leads` et à `ebos_costs`. Cela change le contrat agrégé épinglé par EBOS (`docs/enterprise-integration/aggregate-contract.v1.json`), pour lequel la règle est « aucun outil ajouté ». Le changement se ferait donc par une nouvelle version du contrat, sans nouvel outil. Rien n'est modifié tant qu'elle n'est pas décidée.

## 7. Première recette opérationnelle, une par marque

Elle est possible dès que le catalogue EBOS sert la marque (§2). Ce sera le même parcours que la recette ExamBoot (`docs/RECETTE-MISSION-EXAMBOOT.md`), avec la charte de la marque :

| Étape | CISSP Bootcamp | Bâtisseur IA |
|---|---|---|
| Mission | `video_motion`, `target_brand: cissp`, charte 1.0.0 `449a4cad…`, faits `formations` | idem avec `ia`, charte `1e63035a…` |
| Réception et scénario | contrôle sans dépense, puis rédaction (≈ 0,005 $) | idem |
| Rendu | annonce du coût, puis `accept_cost` après accord de la direction | idem |
| Livraison | validation de Ben, référence opaque `formations:animation/<id>`, aucune publication | idem |
| Résultats | coût de la mission, rattaché à `cissp` | rattaché à `ia` |

Bâtisseur IA ne nomme jamais Ben, et les faits ne viennent que de la marque concernée.

## 8. Contrats manquants et décisions bloquantes

| # | Quoi | Qui |
|---|---|---|
| 1 | Capacités qui servent `cissp` et `ia` dans le catalogue de production | EBOS |
| 2 | `seo-consumers.v1` sur main, avec `formations-cissp` et `formations-ia` ; GO d'exposition et jetons | EBOS, direction |
| 3 | SPG : révision 4 sur main, lecture de la politique et des campagnes par `product`, identité et GO | EBOS, direction |
| 4 | Dimension « marque » dans `ebos_leads` et `ebos_costs` | direction, EBOS |
| 5 | Contrat de données de sujets centralisés (moteur RSS, V1.1) | EBOS (voir `docs/MIGRATION-RSS-EBOS.md`) |

## Sujets de la Veille (18/12/2026)

Blog, studio et publications lisent les sujets gardés dans la Veille d'EBOS par l'outil `veille_topics` : voir `docs/VEILLE-EBOS-FORMATIONS.md`. La collecte RSS locale reste en place (gel de `lib/topics/*`).
