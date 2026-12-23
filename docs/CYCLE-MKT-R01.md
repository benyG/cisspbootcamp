# Cycle marketing hebdomadaire — critère MKT-R01

Mandat du 19/12/2026. Le cycle existant (`lib/cycle/`, Admin › Cycle) couvrait déjà les objectifs, le diagnostic, les priorités, les canaux, le budget, les risques, le plan daté (audience, canal, format, visuel), la mesure quotidienne, les ajustements et le rapport du lundi. Ce lot ajoute ce qui manquait.

| Critère MKT-R01 | Avant | Maintenant |
|---|---|---|
| Plusieurs sources indépendantes | Chiffres de l'application seulement | Missions EBOS ouvertes, Veille EBOS et SEO mutualisé EBOS, pour chaque marque (`lib/cycle/sources-server.ts`). Une source vide est nommée avec sa raison et ne peut pas être citée. |
| Point de départ (baseline) | Implicite dans le diagnostic | `baseline` : un chiffre par indicateur, avec sa source. Un chiffre sans source fournie est retiré. |
| Hypothèses | Absentes | `hypotheses` : au plus 4, avec leur test et l'indicateur qui tranche. |
| Stratégie distincte par marque | Un message commun | `brands.cert` et `brands.ia` : objectif, audience, message. |
| Plan : CTA, coût, KPI, mission | Absents | `cta`, `kpi`, `costUsd`, `missionId` par action. Une mission d'une autre marque, ou inconnue, est retirée. Toute dépense passe à Ben. |
| Sources citées | — | `sources` : seulement les noms fournis et non vides. |

Les cycles enregistrés avant ce lot se lisent toujours : les nouveaux champs prennent leur valeur par défaut.

## Pas encore fait (dépend d'autres lots)

- **GA4 dans le cycle** : la collecte est sur main (#230). Décision de Ben (23/12) : seul EBOS lit Google Analytics ; le cycle en recevra les agrégats par EBOS (missions ou SEO mutualisé), jamais par une lecture directe.
- **Attribution directe et assistée** : `lib/blog-attribution.ts` et `lib/marketing/attribution.ts` existent ; leur résultat n'est pas encore une source du cycle.
- **Production via le studio et la SPG** : inchangée. Le plan reste exécuté par les circuits existants (brouillons, studio, publication avec validation).

## Tests

`tests/cycle-mkt.test.ts` vérifie :
- les sources citées et la base de départ sourcée ;
- les missions limitées à leur marque ;
- le coût réservé à Ben ;
- la lecture des anciens cycles ;
- le schéma demandé au modèle ;
- le bloc des sources.

`tests/cycle-rules.test.ts` reste vert.
