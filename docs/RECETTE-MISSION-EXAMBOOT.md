# Recette multimarque : chartes externes et première mission vidéo ExamBoot (17/12)

En production depuis `2dc5835` (#211), après #210 et #213 :
- catalogue EBOS 1.1.0, où `formations/animations` sert `ctffactory` et `examboot` ;
- import contrôlé des chartes externes ;
- consommateur SPG, non activé.

Aucune publication réelle n'a été faite pour cette recette, et aucune dépense.

## 1. Chartes externes : ce qui est vérifié

Les chartes ont été lues au registre EBOS (`production/brand-kits/`), aux commits `4b866448` et `ff015972`, où elles sont identiques. Elles ont été passées dans le code de production (`parseCharter`, puis `importControlProblems`). Elles ne sont pas recopiées dans ce dépôt, qui est public.

| Marque | Version | Empreinte canonique | Contrôle d'import | Prête pour une mission |
|---|---|---|---|---|
| CTFFactory | 2.0.0 | `0a6b5917acd832459f579a1ce52e2932cc8edde82370c001e6ad496b17f11b74` | accepté | oui |
| ExamBoot | 1.0.1 | `c9308aa87f884aa461d3265aa9bc693d1fe6639148fb2646c24fca70b7768c01` | accepté | **non** : voir § 3 |

État en production le 17/12 : seules les chartes CISSP Bootcamp et Bâtisseur IA, issues du code, sont en service. Aucune charte externe n'est encore enregistrée (outil `brands list`, lecture seule).

## 2. Importer et mettre en service une charte (Ben, Admin › Marques)

1. Récupérer le fichier **tel quel** dans le dépôt EBOS (`benyG/services_examboot-ops`, branche `main`) :
   - `production/brand-kits/examboot.json` ;
   - `production/brand-kits/ctffactory.json`.

   Sur GitHub, ouvrir le fichier, puis « Download raw file ». Ne pas le recopier dans un éditeur qui le reformate.
2. Admin › Marques › « Ajouter une marque ou une nouvelle version » :
   - choisir le fichier ;
   - libellé « ExamBoot » ou « CTFFactory » ;
   - « Importer ».
3. Importée par Ben, la version est **mise en service aussitôt**. Importée par un agent (`brands import`), elle attend Ben : il clique « Mettre en service ».
4. Contrôler sur la page :
   - la version (1.0.1 ou 2.0.0) ;
   - l'empreinte affichée, égale à celle du tableau ci-dessus ;
   - le lien « Brand kit (brand-kit.v1) », qui télécharge un fichier de même empreinte.
5. Si l'import est refusé : le message donne l'empreinte calculée. Une autre version ou une autre empreinte doit d'abord être publiée au registre EBOS, puis la liste régénérée (`scripts/ebos-brand-kits.ts`).
6. Pour ExamBoot, tant que #217 n'est pas fusionnée, l'avertissement « Police display « Space Grotesk » sans fichier » s'affiche à l'import : voir § 3.

## 3. Point bloquant pour la première mission ExamBoot

La charte ExamBoot 1.0.1 nomme sa police d'affichage « Space Grotesk » **sans URL de fichier** (`typography.display.url: null`). Or le moteur n'embarque que « Inter » et « Inter Tight » (`BUNDLED_FONTS`). Faute de fichier, une mission ExamBoot est donc **refusée à la réception**, avant toute dépense, avec le motif « Police display « Space Grotesk » sans fichier ». C'est voulu : le moteur ne remplace jamais une police de la marque en silence.

**Correction attendue côté ExamBoot :**
1. Publier une charte 1.0.2 au registre EBOS, avec `typography.display.url` vers un fichier Space Grotesk hébergé (licence OFL-1.1).
2. Ici, régénérer `contracts/ebos/brand-kits.expected.json` sur ce commit EBOS.
3. Importer la version 1.0.2.

**Décision de la direction (17/12) : embarquer Space Grotesk dans le moteur.** C'est fait dans #217 : le fichier woff2 est sous licence OFL et servi depuis `public/motion`. Sur la vraie charte 1.0.1, `engineReadiness` ne renvoie plus aucun problème. Une fois #217 fusionnée, la charte 1.0.1 est utilisable telle quelle, et une charte 1.0.2 n'est plus nécessaire.

## 4. Recevoir la première mission ExamBoot

**Prérequis :**
- [ ] Charte ExamBoot en service, désignée par son empreinte (§ 2), dans une version qui a un fichier de police (§ 3).
- [ ] Le client MCP d'EBOS a la permission « production pour une autre marque » (Admin › Prise MCP). Une identité « Agrégats seulement » ne peut pas l'avoir.
- [ ] La mission porte les faits **d'ExamBoot** (`source_product: "examboot"`), datés au plus tard du jour de la mission. Un chiffre absent des faits refuse la mission ; EBOS la renvoie.
- [ ] `brief.max_duration_s` est renseigné.

**Parcours**, recetté par `tests/production-examboot-recette.test.ts` avec une charte et des faits synthétiques, sans aucune dépense :

| Étape | Ce qui se passe | Preuve dans le test |
|---|---|---|
| Réception | Catalogue 1.1.0 : `examboot` est servie. Mission contrôlée avant tout appel payant. | refus d'une empreinte inconnue ou de faits d'un autre produit, sans appel |
| Charte | Version enregistrée, désignée par son empreinte | `charterBySha("examboot", sha)` |
| Faits | Seuls les faits ExamBoot apparaissent. Un chiffre non sourcé (« 98 % ») fait refuser la mission, qui est renvoyée. | refus « Chiffres absents des faits de la marque : 98 », puis réussite |
| Brief | Durée totale ≤ `max_duration_s` | somme des plans ≤ 30 s |
| Production | Coût annoncé d'abord ; rien n'est rendu sans `accept_cost` ; un seul rendu | `requestRender` appelé une fois |
| Livraison | Demande de validation à Ben (« Rien n'est publié ») | `content_brand_delivery` |
| Empreinte | La mission livrée porte `brand_kit_sha256` et une référence opaque `formations:animation/<id>` | aucun chemin de stockage exposé |
| Coût | Rédaction imputée à la mission, MiniMax à 0, rendu et stockage non mesurés : total « inconnu », jamais 0 | `measureMissionCost` |
| Validation | Seul le fichier validé par Ben est livré, une fois | statut `delivered`, conforme au schéma |

## 5. Premier livrable sans dépense non autorisée

| Poste | Quand | Montant | Autorisation |
|---|---|---|---|
| Rédaction du scénario (IA) | à chaque réception, refusée ou non | de l'ordre de 0,005 $ par essai, imputé à la mission | réception de la mission EBOS |
| Plans et voix MiniMax | jamais pour une autre marque | 0 $ | — |
| Rendu MP4 (GitHub Actions) | après `accept_cost` seulement | non mesuré (minutes Actions) | `accept_cost` par EBOS |
| Stockage (Vercel Blob) | après rendu | non mesuré | idem |

Aucun agent du studio ne dépense pour une marque cliente d'EBOS : `gateSpend` refuse. Rien n'est publié, la vidéo est livrée.

## Vérifications complémentaires (17/12) : identité agrégée et validation propriétaire

**Cinq outils de l'identité agrégée lue par EBOS**
- Outils : `ebos_revenue`, `ebos_leads`, `ebos_cohorts`, `ebos_operations` et `ebos_costs`. C'est exactement la liste de `contracts/formations/aggregate-contract.v1.json` dans EBOS `ff015972` et de `capabilities.v1.json` d'EBOS. Aucun outil n'a été ajouté.
- Le contrat agrégé, les métriques et les cinq fixtures de `docs/enterprise-integration/` sont identiques, octet pour octet, aux copies d'EBOS.
- `tests/ebos-aggregate.test.ts`, `tests/ebos-aggregate-access.test.ts` : verts.

**Écart d'épinglage, côté EBOS**
- `capabilities.v1.json` et `aggregate-contract.md` sont plus récents ici que dans la copie d'EBOS.
- Il manque à EBOS la capacité `cisspbootcamp.mcp.approve_by_code` (#206) et la décision du 14/12 sur l'ordonnanceur externe.
- EBOS doit les recopier à sa prochaine synchronisation. Aucun fichier de `docs/enterprise-integration/` n'est modifié ici.

**Validation par challenge propriétaire**
- En production :
  - `approve_request` ne prend qu'un reçu `rcpt_…` ;
  - `request_approval` renvoie un lien vers `/admin/mcp/valider/[id]`, où Ben lit les demandes et tape son code ;
  - aucun outil ne reçoit ni ne renvoie de code.
- Les instructions du serveur sur main (`lib/mcp/protocol.ts`) disent : « Ne lui demandez jamais son code ». Un client MCP connecté avant #206 peut encore afficher l'ancienne consigne en cache : il suffit de le reconnecter.
- `delegation_settings` en production indique « validation par code : active ». Cette validation passe uniquement par la page de l'admin : le code ne circule dans aucune conversation. Aucune autorisation n'a été ajoutée ni élargie.
- `tests/mcp-approval.test.ts` et `tests/mcp-approval-no-relayed-code.test.ts` : verts.
