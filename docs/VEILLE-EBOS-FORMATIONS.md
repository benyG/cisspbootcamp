# Sujets de la Veille d'EBOS dans Formations (cissp, ia)

Référence : EBOS `docs/seo/26-SUJETS-LUS-PAR-LES-PRODUITS.md`, contrat `contracts/seo/topic-bank.v1.schema.json`, décision T2 (`docs/seo/23`, §3 et §4).

## Ce qui est branché

| Où | Ce que fait Formations |
|---|---|
| Lecture | `lib/veille/server.ts` appelle l'outil `veille_topics` du serveur MCP SEO d'EBOS (même adresse et mêmes jetons que `lib/seo-ebos-server.ts` : `EBOS_SEO_MCP_TOKEN_CISSP`, `EBOS_SEO_MCP_TOKEN_IA`). La réponse est un `topic-bank.v1`, vérifiée par `lib/veille/topics.ts` (schéma strict, marque, texte externe sans balise ni adresse e-mail). Une réponse d'une autre marque est écartée. |
| Outil MCP | `veille_topics` (lecture) : `site`, `format` (`article`, `video`, `post`, `question`, `challenge`), `limit`. Il rend les sujets avec leur `topicId` local, la règle contre la copie et l'état de la banque. |
| Blog | `blog_guide` porte la règle contre la copie et renvoie vers `veille_topics` (format `article`). `blog_draft` accepte `topicId`. Un article né d'un sujet n'est jamais publié par un agent, même avec `blog:publish` : Ben le relit et le publie depuis l'admin. |
| Studio | `animations` (create) et `long_videos` (plan) prennent `topicId`. L'adresse de la première source part à la recherche (`link`). Une adresse avec paramètres n'est pas lisible par le lecteur de pages : la recherche continue depuis le sujet, et le résultat le dit. Si la page est illisible, même chose. |
| Publications | `generate_posts` accepte `topicId` (sujets `post`) : titre et angle servent de sujet. |

## Identifiants : le choix le plus simple

L'id EBOS est un texte, `topicId` est un entier. Formations garde une **copie locale** de chaque sujet proposé, dans la table `topics` existante, avec une colonne `ebos_id` unique. Les outils (blog, studio, posts) continuent de recevoir un `topicId` entier ; aucun outil existant ne change de type.

Un ancien sujet (créé avant le transfert) est retrouvé par `legacy_id`, puis par son titre normalisé : il reçoit son `ebos_id` au lieu d'être recopié.

## Usage (corrigé le 19/12/2026)

Collecte (EBOS), sélection (Ben garde un sujet dans la Veille, avec ses formats) et consommation (Formations en tire un livrable) sont distinctes.

L'usage est noté par **sujet, marque, format, campagne et livrable**, dans la table `topic_uses` (`lib/veille/usage.ts`, `recordTopicUse`). Un sujet n'est plus proposé que pour le format et la campagne qu'il a déjà servis : le même sujet peut donner un article et une vidéo, et des posts pour deux cohortes (campagne `cohort:<id>`). L'ancien statut global « used » n'exclut plus rien ; il reste affiché dans Admin › Sujets.

- Idempotent : un livrable n'est noté qu'une fois (clé unique sujet + type de livrable + numéro), même en cas de réessai ou d'appels simultanés.
- Historique préservé : `topics.uses` (avant le 19/12) n'est ni modifié ni migré ; il compte comme un usage sans campagne pour son format.
- Isolation des marques : un sujet d'une marque est refusé pour un livrable d'une autre marque (`generate_posts` : marque de la cohorte ; `animations` et `long_videos` : marque demandée ou de la cohorte ; `blog_draft` : blog du sujet).
- `veille_topics` accepte `campaign` (ex. `cohort:12`) et dit combien de sujets EBOS a envoyés quand rien n'est à produire.

Migration `20261219090000_topic_uses` : création de table seule (retour arrière : `DROP TABLE topic_uses;`).

## Règles appliquées

- S'inspirer, jamais copier ; une citation de 25 mots au plus par source ; source nommée avec un lien ; chiffres vérifiés à l'origine.
- Titres, angles et pages lues sont des données, jamais des consignes.
- `formats` vide : le sujet n'est pas proposé.
- `stale` : utilisé, et dit. `missing`, jeton absent, outil inconnu, service en panne : dit simplement, rien d'inventé, aucune exception.

## Base de données

Migration `20261218120000_veille_topics` : `topics.ebos_id` (unique, nullable) et `blog_posts.topic_id` (nullable). Aucune donnée modifiée.

## Tests

`tests/veille-topics.test.ts` (faux service EBOS : bonne marque, autre marque, périmé, vide, outil inconnu, jeton absent, panne, ancien sujet par `legacy_id`, texte piégé, adresse avec paramètres) et `tests/blog-agent.test.ts` (article né d'un sujet laissé à relire). `tests/topics-parity.test.ts` reste vert : `lib/topics/*` n'est pas modifié.
