# Instructions pour Claude Code : validation par Ben dans la conversation

Suis ces étapes dans l'ordre. La spécification complète est dans
`docs/VALIDATION-CONVERSATION.md`, sur cette même branche
(`spec/validation-conversation`).

1. Lis `docs/VALIDATION-CONVERSATION.md` (sur cette branche), puis `CLAUDE.md`
   et `docs/MCP.md` (sur `main`).
2. Avant d'écrire du code, pose-moi les questions de la section 5 de la
   spécification, une par une, et attends chaque réponse.
3. Note mes réponses dans la section 5 de `docs/VALIDATION-CONVERSATION.md`,
   puis ajuste les tableaux de la section 4 en conséquence.
4. Crée une nouvelle branche partie de `main`, et copie-y les deux fichiers de
   spécification (`docs/VALIDATION-CONVERSATION.md` à jour et ce fichier).
5. Implémente la spécification avec mes réponses :
   - le niveau `ben_chat` et les nouveaux plafonds (`lib/mcp/delegation.ts`) ;
   - l'enrôlement du code TOTP dans Admin › Prise MCP › Délégation ;
   - l'outil MCP `approve_request` ;
   - les colonnes de traçabilité sur `McpRequest`, avec leur migration Prisma ;
   - ce que renvoient `prepare()` et `list_requests` au niveau 3 ;
   - l'affichage dans Admin › Demandes et la page Délégation ;
   - la mise à jour de `docs/MCP.md` et de la description du serveur MCP.
6. Écris tous les tests de la section 6, puis fais passer
   `pnpm test`, `pnpm lint` et `pnpm typecheck`.
7. Fais de petits commits, un sujet par commit, avec des messages en anglais.
   Ne mets aucun secret dans le dépôt.
8. Ouvre une PR vers `main`.
9. Avant de fusionner, décris-moi en quelques lignes ce qui change pour moi dans
   l'admin, et attends mon accord.
