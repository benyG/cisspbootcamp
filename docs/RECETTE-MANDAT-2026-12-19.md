# Mandat du 19/12/2026 — matrice avant/après et preuves

État au 23/12/2026. Main : `4b0cdf4`. Sa CI est rouge à cause d'un seul test du blog, cassé par la date du jour depuis le 20/12. Le correctif est porté dans #231, #239 et #241.

Légende :
- **ABSENT** : rien n'existe.
- **PARTIEL** : une partie existe, il manque des pièces.
- **CODE PRÊT NON RECETTÉ** : le code est écrit et testé, mais n'a pas tourné en production avec de vraies données.
- **PROUVÉ** : vu fonctionner en production, avec une trace.

Aucune capacité n'est marquée PROUVÉE sans trace réelle.

| Capacité | CISSP Bootcamp | Bâtisseur IA | Avant le 19/12 | Où | Preuve / ce qui manque |
|---|---|---|---|---|---|
| Lecture des sujets de la Veille d'EBOS | PROUVÉ (lecture) | PROUVÉ (lecture) | PARTIEL | #223 (fusionnée) | `veille_topics` répond `ok` en production le 19/12 pour cissp et ia, avec 0 sujet gardé avec format. Aucun livrable n'a encore été produit depuis un sujet. |
| Usage de la Veille par format et campagne, isolation des marques | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | ABSENT (exclusion globale) | #227 (fusionnée) | Tests ; migration à appliquer au déploiement. |
| R01 Délégation Dispatcher → Strategist → Copywriter → contrôle | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | ABSENT | #228 (fusionnée) | Test sur MySQL réel avec un faux modèle. Recette : Admin › Équipe › Chaînes de délégation, une chaîne par marque (`docs/DELEGATION-AGENTS.md`). |
| COM-R01 Dossier commercial sortant | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | ABSENT | #231 (ouverte) | Test sur MySQL réel. Il faut un dossier réel par marque après fusion, sans envoi externe pendant la recette. |
| Bibliothèque commerciale (approbation, empreinte, version) | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | ABSENT | #231 | Ben dépose et approuve ses plaquettes. |
| Courriel Resend validé (empreinte, pièces jointes, désinscription, rebonds) | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | PARTIEL (relances entrantes) | #231 | `RESEND_WEBHOOK_SECRET` à créer. Réponses entrantes non lues par l'application : elles arrivent dans la boîte de Ben. |
| MKT-R01 Cycle hebdomadaire (sources, point de départ, hypothèses, plan par marque) | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | PARTIEL | #239 (ouverte) | Un cycle réel à écrire depuis Admin › Cycle après fusion (appel payant à Claude). |
| SPG-R01 Raccordement à la SPG, brouillon par marque | CODE PRÊT NON RECETTÉ | CODE PRÊT NON RECETTÉ | PARTIEL (client sans diagnostic) | #241 (ouverte) | `SPG_URL`, `SPG_TOKEN`, la politique, les campagnes et l'empreinte des médias à mettre dans Vercel. Ensuite, cliquer les deux boutons. |
| GA4 (collecte avec consentement, conversions serveur) | selon #230 | selon #230 | ABSENT | #230 (Ben, fusionnée) | Lecture des chiffres : par EBOS seulement (décision de Ben du 23/12). |
| Studio : demandes directes d'ExamBoot et CTFFactory | voir #225 | voir #225 | PARTIEL | #225 (session Studio, ouverte) | Laissé à la session Studio pour éviter les conflits. |
| Analytics : attribution directe et assistée dans le cycle | PARTIEL | PARTIEL | PARTIEL | `lib/marketing/attribution.ts` | Pas encore une source du cycle. |
| DataForSEO | inchangé | inchangé | — | EBOS | Budget global inchangé : aucun appel depuis le produit. |

## Ce que Ben fait, dans l'ordre

1. Fusionner #231, #239 et #241. N'importe laquelle remet la CI de main au vert.
2. Dans Vercel :
   - les valeurs SPG remises par EBOS (`docs/SPG-RACCORDEMENT.md`) ;
   - `RESEND_WEBHOOK_SECRET` (`docs/PROSPECTION-B2B.md`).
3. Dans la Veille d'EBOS : garder des sujets avec au moins un format.
4. Faire les recettes, une par marque :
   - chaîne de délégation ;
   - test du raccordement SPG et brouillons ;
   - un dossier de prospection, sans envoi ;
   - un cycle de la semaine.

## Dépendances vers d'autres sessions

- **EBOS** :
  - valeurs SPG et jeton produit ;
  - compte de service GA4 en lecteur ;
  - sujets gardés avec format ;
  - missions du plan.
- **Studio** : #225, la déclaration à EBOS des vidéos faites pour un autre produit.
