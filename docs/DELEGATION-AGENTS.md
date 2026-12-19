# Délégation entre agents (R01) — CISSP Bootcamp et Bâtisseur IA

Mandat de direction du 19/12/2026, critère R01. Code : `lib/agents/delegation.ts` (règles, pur), `lib/agents/delegation-server.ts` (exécution), table `agent_tasks`, écran `app/admin/equipe/chains.tsx`, commande de secours `app/api/agents/chain/route.ts`.

## Ce que fait une chaîne

1. **Dispatcher** (racine) reçoit l'objectif de Ben, pour une marque (`cissp` ou `ia`), avec ou sans mission EBOS.
2. Dispatcher confie **l'analyse** à **Strategist** : tâche enfant persistante (`analyze`).
3. Strategist rend son rapport ; Dispatcher confie **la communication** à **Copywriter** (`communicate`), avec l'analyse en données.
4. Copywriter rend ses brouillons ; Dispatcher fait **le contrôle** (`control`) : verdict conforme / à reprendre, livrables, suite.
5. Fin : si la chaîne répond à une mission EBOS, Dispatcher dépose un **compte rendu** (livrable `report`, référence `chain:<n>`) ; le **verdict d'EBOS reste distinct** (en attente jusqu'à sa décision).

Chaque étape est une tâche en base (`agent_tasks`) avec : agent qui confie (`assigned_by`), agent qui reçoit (`assignee`), heures de réception, de début et de fin, nombre d'essais, rapport, livrables, ligne de journal (`agent_run`). Chaque étape tourne sous **l'identité de son agent** (`agent:strategist`, `agent:copywriter`, `agent:dispatcher`), avec ses outils, sa skill, ses quotas et son budget IA : ce n'est pas un seul modèle qui joue tous les rôles.

## Modes

| Mode de la chaîne | Strategist | Copywriter | Contrôle |
|---|---|---|---|
| Lecture seule | lit | lit, dit ce qu'il écrirait | lit |
| Préparation | lit | brouillons de posts seulement (`generate_posts`, `edit_post`, `suggest_post_topics`) | lit |
| Exécution autorisée | lit | ses outils habituels, dans ses quotas ; les demandes vont à la validation de Ben | lit |

Le réglage de chaque agent (Admin › Équipe) prime : **Arrêté** bloque l'étape ; **Essai** la garde en lecture seule.

## Garde-fous

- Une chaîne ouverte par marque à la fois ; **3 chaînes par jour et par marque** ; plafond d'actions par étape (8, 8, 4).
- Verrou (bail) par chaîne : deux clics simultanés n'exécutent pas deux fois l'étape.
- Réessai sans doublon : une étape a une clé unique (`chain:<n>:<étape>`) ; un échec se relance (2 essais au plus), puis la chaîne s'arrête.
- Isolation : un appel d'outil qui nomme l'autre marque est refusé ; une mission EBOS d'une autre marque est refusée.
- Arrêt général des garde-fous : rien ne démarre ni n'avance.
- Rien n'est publié ni envoyé par une chaîne.

## Recette manuelle (une par marque)

**Chemin de clics** : Admin › Équipe › section « Chaînes de délégation ».

1. Vérifier que Strategist et Copywriter sont en **Essai** ou **Actif** (carte de chaque agent).
2. Marque : **CISSP Bootcamp** ; mode : **Préparation** ; objectif : une opportunité réelle (ex. « remplir la prochaine cohorte CISSP ») ; mission EBOS si une est ouverte.
3. Cliquer **Lancer la chaîne** : message « Chaîne n°N lancée ».
4. Cliquer **Étape suivante** trois fois (une à deux minutes chacune). Attendu : `analyze` faite par Strategist, `communicate` faite par Copywriter avec liens vers les brouillons, `control` faite par Dispatcher, puis le verdict sur la chaîne et « Compte rendu déposé sur la mission EBOS » si une mission était choisie.
5. Contrôler : Admin › Journal (lignes `agent_task_assigned`, `agent_task_received`, `agent_run`, `agent_task_done`, `agent_chain_done`), Admin › Marketing (brouillons non publiés), Admin › Missions EBOS (livrable `report`, verdict en attente).
6. Recommencer avec **Bâtisseur IA**.

**Commande de secours** (page admin indisponible), avec le secret du cron :

```
curl -X POST https://www.cisspbootcamp.online/api/agents/chain \
  -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"action":"start","brand":"cissp","objective":"Remplir la prochaine cohorte CISSP","mode":"read"}'
curl -X POST https://www.cisspbootcamp.online/api/agents/chain \
  -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"action":"advance","chain":N}'
```

**Retour arrière** : bouton **Annuler** sur la chaîne (rien n'est supprimé). Code : revenir au commit précédent ; table : `DROP TABLE agent_tasks;` (migration `20261219120000_agent_tasks`, ajout seul).

## Tests

- `tests/agent-delegation.test.ts` : enchaînement, consignes en données, isolation de marque, écritures limitées, livrables, compte rendu EBOS.
- `tests/agent-delegation.db.test.ts` : sur MySQL réel (CI, après migrations) avec un faux modèle : chaîne CISSP complète (échec puis réessai sans doublon, identités distinctes, livrable, compte rendu EBOS, verdict EBOS resté en attente), chaîne IA distincte, mission d'une autre marque refusée, agent arrêté = étape bloquée, annulation.

## Pas encore prouvé

Aucune chaîne n'a encore tourné en production avec le vrai modèle. La preuve R01 attend la recette ci-dessus, une par marque, après fusion et déploiement.
