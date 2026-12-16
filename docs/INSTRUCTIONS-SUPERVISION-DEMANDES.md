# Instructions pour Claude Code : supervision des demandes MCP

> Quand tout ce qui suit est fait, testé et fusionné, **supprime ce fichier** dans le même commit ou la même PR.

## Ce que Ben veut

Ben, le 16/12/2026, au téléphone : « Si je pouvais juste aller quelque part et puis te donner le privilège, ce serait intéressant » et « j'ai pas envie que ce soit dû à réinstaller ».

Quand Ben accorde à un agent connecté (un client OAuth) un droit de supervision dans Admin › Prise MCP, cet agent peut :

1. **Réécrire avec `replaces`** une demande en attente préparée par un autre agent, quel que soit son type.
2. **Refuser une demande en attente**, la sienne ou celle d'un autre agent, avec un nouvel outil MCP.

## État actuel (main, commit f8ad6bd)

- `lib/mcp/requests.ts`, `reviseRequest` : la modification par `replaces` (appelée depuis `lib/mcp/prepare.ts`) refuse si `recorded.clientId !== author.clientId` (« Cette demande a été préparée par un autre agent : seul son auteur peut la modifier. »). Ce contrôle vaut pour tous les types, mais seulement pour `replaces`.
- Aucun outil MCP ne refuse ni n'annule une demande. `approve_request` (`lib/mcp/approve.ts`) ne fait que valider. Le refus passe uniquement par l'admin : `decideMcpRequestAction` dans `app/admin/mcp/actions.ts`, qui appelle `decideRequest(id, false, …, "ben")`.
- La supervision des courriels existe déjà (`lib/mcp/email-supervision.ts`) : `get_pending_email` / `edit_pending_email`, limitées aux relances à un prospect (type `email`, `followup`), objet et texte seulement. Le droit est stocké dans `site_settings`, clé `mcp_email_supervisors` (liste de clientId), accordé par le bouton « Autoriser la supervision des courriels » sur la ligne de l'application connectée (`app/admin/mcp/page.tsx`, `saveEmailSupervisorAction`). Il est relu à chaque appel d'outil : il prend effet au prochain appel, sans reconnexion ni nouvelle identité client. Vérifie que c'est bien le cas et dis-le dans la PR.

## À faire

### 1. Le droit

- Un seul droit, par exemple « Supervision des demandes », accordé ou retiré **d'un clic** sur la ligne existante de l'application connectée dans Admin › Prise MCP. Pas de réinstallation du connecteur, pas de nouvelle identité client, pas de reconnexion : il prend effet au prochain appel d'outil.
- Décide, et écris dans la PR, si ce droit remplace la supervision des courriels ou s'y ajoute. Si tu fusionnes les deux, migre la liste `mcp_email_supervisors` sans retirer le droit à ceux qui l'ont déjà.
- Réservé aux clients autorisés en « lecture et actions » (`authorizedAt` présent, pas `readOnly`). Jamais aux clients agrégés (EBOS) ni au pilote interne (`lib/pilot/agent.ts`), sauf décision de Ben.
- Chaque octroi et chaque retrait est journalisé (`actionLog`), comme `mcp_email_supervision_grant`.

### 2. Réécrire la demande d'un autre agent

- Dans `reviseRequest`, un client superviseur passe le contrôle d'auteur. Tous les autres contrôles restent : statut en attente, non expirée, même type, même outil, anti-doublon, compare-and-set sur la version.
- L'auteur initial reste enregistré. La note de révision dit qui a modifié (« Modifiée par le superviseur X le … »).
- Une demande réécrite par un superviseur qui n'en est pas l'auteur passe à `humanReviewRequired: true`, comme avec `edit_pending_email` : elle ne se valide plus par code (`approve_request`) ni par délégation, seulement par le clic de Ben dans l'admin. Garde ce comportement et écris-le noir sur blanc dans la PR et dans la description de l'outil.
- Si la réécriture change un destinataire (e-mail, prospect, cohorte…), le résumé présenté à Ben le dit clairement.
- Une demande déjà en `humanReviewRequired` reste verrouillée pour son auteur. Décide si un superviseur peut la corriger encore (comme `edit_pending_email` aujourd'hui) et écris-le.

### 3. Refuser une demande

- Nouvel outil MCP, par exemple `refuse_request`, niveau `write` : `{ requestId, reason }`, la raison est obligatoire (Ben veut toujours savoir pourquoi).
- Sans le droit de supervision : un agent ne refuse que ses propres demandes. Avec le droit : n'importe quelle demande en attente.
- Passe par `decideRequest(id, false, …)` avec un décideur qui dit que c'est un agent, et journalise qui a refusé, quand et pourquoi. La raison apparaît dans Admin › Prise MCP › Demandes et dans `list_requests`.
- Le refus est définitif dans le code actuel (statut `rejected`). Si tu n'ajoutes pas de moyen de revenir en arrière, dis-le dans la description de l'outil (« refus définitif : préparez une nouvelle demande »).
- Libère les clés anti-doublon comme le fait un refus de Ben, pour qu'une demande corrigée puisse être préparée ensuite.
- Exclu du pilote interne, comme `approve_request`.

### 4. Tests

- Superviseur : réécrit la demande d'un autre agent, `humanReviewRequired` passe à vrai, `approve_request` la refuse ensuite.
- Non-superviseur : toujours refusé avec le message actuel.
- Droit retiré : refusé dès l'appel suivant, sans reconnexion.
- `refuse_request` : refuse la sienne sans droit, refuse celle d'un autre avec droit, refusée sans droit, raison obligatoire, demande déjà traitée ou expirée refusée, journalisation.
- Mets à jour le compte d'outils du catalogue dans `tests/mcp-request.test.ts` (111 aujourd'hui).
- `pnpm test`, `pnpm lint`, `pnpm typecheck` verts.

## Fin

Ouvre une PR vers `main` avec un résumé en français pour Ben, puis supprime ce fichier.
