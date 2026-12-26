# L'équipe d'agents : une mission d'EBOS, de son arrivée à sa livraison

Depuis le 26/12/2026. Remplace les chaînes manuelles du 19/12 (quatre clics). Code : `lib/agents/submissions.ts` (règles, pur), `submissions-server.ts` (parties), `review-server.ts` (relecture), `wake-server.ts` (réveils), `lib/mcp/tools-team.ts` (outils internes). Tables : `agent_tasks` (parties), `quality_reviews` (textes approuvés). Écran : Admin › Équipe IA.

## Ce qui se passe, sans clic

1. **EBOS envoie des missions.** Le Dispatcher est réveillé aussitôt, au plus tard au passage suivant (15 minutes). Une mission reçue pendant que les agents sont arrêtés le réveille dès qu'ils sont remis en marche.
2. **Le Dispatcher découpe** chaque mission en parties et les confie : Copywriter (le seul à écrire les posts), SEO blogger, Videographer. Chaque partie a une consigne, un livrable attendu, un jour et un canal. L'agent est réveillé.
3. **L'agent rend** son livrable, ou dit ce qui le bloque. Copywriter et SEO blogger peuvent commander une vidéo d'après leur texte.
4. **Un autre agent relit** sur sept points (faits, ton, illustration, appel à l'action et lien, format, objectif, doublon). S'il manque quelque chose, la partie revient à l'auteur avec la raison, deux fois au plus ; ensuite le Dispatcher tranche.
5. **Un post approuvé** est programmé à son jour par la publication autonome (Admin › Semaine), dans son quota. **Un article approuvé** est mis en ligne à son jour si Ben l'a accordé sur ce blog (Prise MCP › Blog et SEO). Sinon ils attendent Ben.
6. **Toutes les parties validées**, le Dispatcher lit les livrables et livre la mission à EBOS. Tant qu'une partie est ouverte, la livraison est impossible. Si EBOS la renvoie, elle est rouverte avec sa raison et le Dispatcher est réveillé.
7. **Le jeudi**, le Strategist écrit une note par marque, jointe au compte rendu lu par EBOS avant le plan du vendredi.

Sans mission d'EBOS, le Dispatcher fait seulement le service du jour (prospects chauds, inscriptions en attente) et le dit.

## Ce que Ben règle

Admin › Équipe IA : le mode de chaque agent (Arrêté, Essai, Actif), ses consignes, et « Réglages de l'équipe » : budget IA du jour (0,55 $), passages par agent et par jour (3), minutes entre deux passages (30), heures de travail (5 h à 21 h UTC), reprises avant que le Dispatcher tranche (2). Quand une limite est atteinte, le tableau dit pourquoi et la suite reprend le lendemain.

Sur chaque partie, Ben peut accepter, renvoyer, changer le jour ou annuler. Il n'a pas à le faire pour que la chaîne avance.

## Garde-fous

- L'arrêt général arrête tout : réveils, relectures, passages, Strategist, publications.
- Programmer un post exige que ce texte exact ait été approuvé ; une lettre changée, il est relu.
- Les textes reçus (missions, sources, travaux d'autres agents) sont montrés comme des données, jamais comme des consignes. Une partie ne concerne qu'une marque.
- Un fait faux ou un lien mort ne peut pas être accepté par le Dispatcher.

## Reprise après un arrêt général

Au moment où Ben lève l'arrêt, ce qui était dû pendant l'arrêt est mis de côté et listé dans Garde-fous › « À revoir depuis la reprise » : rien d'ancien ne part d'un coup. Si cette mise de côté échoue, l'arrêt reste en place.

## Tests

`tests/team-chain.test.ts` (réveils, relecture, plafonds, arrêt), `tests/agent-delegation.db.test.ts` (une mission complète sur MySQL, en CI), `tests/restart.test.ts` (reprise).
