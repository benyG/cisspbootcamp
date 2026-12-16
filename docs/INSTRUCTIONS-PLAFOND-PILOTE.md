# Instructions pour Claude Code : plafond du pilote et raisons des échecs

Demande de Ben (16/12/2026) : « je veux connaître exactement les raisons pour lesquelles un plafond ou un agent n'arrive pas à exécuter les actions qui sont attendues ». Chaque passage du pilote finit en « incomplete » avec « Plafond d'actions du jour atteint avant la fin du plan. », souvent avec un rapport vide, et les appels d'outils en échec n'ont aucune raison enregistrée.

## Ce qui existe aujourd'hui

- `lib/pilot/rules.ts:23` : `PILOT_MAX_TOOL_CALLS = 24` (appels d'outils par jour, une reprise n'a que le reste). `PILOT_MAX_TURNS = 14` ligne 25.
- `lib/agents/team.ts:24` : `TEAM_MAX_TOOL_CALLS = 12` pour les agents de l'équipe (Admin › Équipe).
- `lib/pilot/agent.ts` : chaque appel, réussi ou non (y compris un refus du `guard`), est poussé dans `actions` et compte dans le plafond. `PilotAction` = `{ tool, ok, args }` : le texte d'erreur est renvoyé au modèle mais jamais enregistré.
- Quand le plafond est atteint, le dernier tour (`tool_choice: none`) produit souvent un rapport vide : le passage est enregistré avec « (rapport vide) ».
- L'outil MCP `pilot_runs` (`lib/mcp/tools.ts:307`) renvoie `actions` et `erreur`, donc rien sur la cause d'un échec.

## À faire

1. **Plafond en paramètre.** Ajouter `maxToolCalls` (entier, 24 par défaut, bornes raisonnables par ex. 5 à 60) à `pilotSettingsSchema` et le rendre réglable dans Admin › Pilote (`app/admin/pilote`). `pilotPlan` et `runPilotAgent` lisent la valeur réglée au lieu de la constante. Garder la constante comme valeur par défaut. Faire de même pour le plafond des agents de l'équipe (12 par défaut, Admin › Équipe). Afficher la valeur actuelle dans le texte de la page à la place de `{PILOT_MAX_TOOL_CALLS}`.
2. **Raison de chaque échec.** Étendre `PilotAction` avec `error?: string` (texte court, par ex. 300 caractères) : le message d'erreur de l'outil, le texte du refus du `guard`, ou « Pas de réponse. ». L'enregistrer dans le journal du passage (pilote et agents de l'équipe), l'afficher dans le détail du passage dans l'admin, à côté de l'action en échec.
3. **Rapport toujours écrit quand le plafond est atteint.** Si le dernier tour ne renvoie pas de texte, construire côté serveur un rapport minimal au lieu de « (rapport vide) » : le plafond, le nombre d'actions utilisées (réussies et en échec), la liste des actions en échec avec leur raison, et les étapes prévues qui n'ont pas été faites (à défaut d'un plan structuré, demander au modèle au dernier tour de les lister, et le dire dans le rapport s'il ne l'a pas fait). Même chose dans l'e-mail envoyé à Ben.
4. **Raisons visibles par MCP.** `pilot_runs` renvoie pour chaque passage : le plafond appliqué, le nombre d'actions utilisées et en échec, et pour chaque action en échec sa raison. Même chose pour les passages des agents de l'équipe s'ils ont un outil de lecture.
5. **Tests.** Mettre à jour `tests/pilot.test.ts` : plafond réglé lu depuis les réglages, défaut 24, raison enregistrée pour un appel en échec et pour un refus du `guard`, rapport minimal quand le dernier tour est vide.

## Règles

- Textes visibles en français, code et commits en anglais (CLAUDE.md).
- Ouvrir une PR sur cette branche, sans la fusionner : Ben décide.
- Une fois le travail fait, supprimer ce fichier `docs/INSTRUCTIONS-PLAFOND-PILOTE.md` dans la même PR.
