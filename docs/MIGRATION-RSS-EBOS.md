# Transfert du moteur RSS vers EBOS (V1.1)

Date : 18/12/2026. Décision de la direction : le moteur RSS est entièrement transféré dans EBOS. Ici, il est **gelé** : il reste fonctionnel, sans nouvelle fonctionnalité, jusqu'à la bascule validée. Cette migration ne bloque pas la V1.

## 1. Inventaire

Le « moteur RSS » est la **collecte hebdomadaire de sujets** de chaque marque (mission 2, piste 1).

| Élément | Fichier | Rôle |
|---|---|---|
| Règles pures | `lib/topics/topics.ts` | lecture RSS/Atom, adresses Tendances et Actualité, réglages par marque, dédoublonnage, score, contrôle des idées du modèle, consignes |
| Collecte | `lib/topics/server.ts` | lecture des sources, appel au modèle, banque de sujets, flux, archivage |
| Déclenchement | `app/api/cron/topics/route.ts` (`runTopicCollection`) | chaque lundi, une fois par marque active et par semaine |
| Interface | `app/admin/sujets` | flux par marque, collecte à la main, statut des sujets |
| MCP | outil `topics` (`lib/mcp/tools-write.ts`) | lire, ajouter, collecter, gérer les flux |
| Données | tables `topics`, `topic_feeds` ; journal `topic_collection` | banque et sources |

**Hors périmètre, mais lié** : la veille du marché du dimanche (`lib/watch.ts`, `lib/watch-server.ts`) fait une recherche web par Claude et sert d'entrée à la collecte (source `watch`). Ce n'est pas du RSS. **Décision à prendre** : la transférer avec le moteur RSS, ou la garder ici.

## 2. Sources

| Source (`source`) | Ce qui est lu | Limites |
|---|---|---|
| `rss` | les flux RSS 2.0 ou Atom choisis par Ben, par marque (`topic_feeds`) | 12 flux actifs au plus, 6 titres par flux |
| `trends` | Google Trends, recherches du jour : `https://trends.google.com/trending/rss?geo=<pays>` | 3 pays, 8 titres par pays |
| `news` | Google Actualités : `https://news.google.com/rss/search?q=<mot-clé>&hl=<fr\|en>&gl=<pays>&ceid=<pays>:<langue>` | 4 mots-clés, 5 titres chacun |
| `seo` | Search Console du site de la marque, sur 28 jours, 15 requêtes (seulement `cissp` et `ia`) | requêtes sans adresse |
| `watch` | les points de la dernière veille du marché (seulement `cissp` et `ia`) | 8 points |
| `copywriter`, `manual` | ajouts par un agent ou par Ben | hors collecte |

Réglages par défaut : `BUILTIN_TOPIC_SETTINGS`.
- **cissp** : mots-clés cybersécurité, CISSP, RSSI, gouvernance sécurité, cyberattaque Afrique.
- **ia** : IA en entreprise, agents IA, automatisation PME, IA Afrique.
- **Pays** : FR, CI, SN, CM.
- **Langue** : fr.

Le profil de la charte d'une marque peut les remplacer (`topics.keywords`, `topics.geos`).

## 3. Règles de collecte et de qualification

- **Lecture** :
  - fichiers d'au plus 1 Mo, délai de 8 à 12 s, adresses publiques seulement (`fetchPublic` : aucune adresse privée, aucune redirection suivie) ;
  - un élément sans titre, ou sans lien `https`, est écarté ;
  - entités HTML et CDATA décodées, balises retirées, titre de 200 caractères au plus, date au format `AAAA-MM-JJ` ou absente.
- **Doublons** : une adresse lue deux fois ne compte qu'une fois. Un sujet n'est gardé qu'une fois par marque : `sha256` du titre normalisé (sans accents ni casse ni ponctuation), contrainte unique `(brand_id, title_key)`.
- **Qualification par le modèle** : un appel Claude par marque et par semaine, avec effort faible et réponse en JSON imposé. Il reçoit :
  - les consignes `IDEAS_SYSTEM` ;
  - la marque (signature, ton, public, interdits de la charte) ;
  - les candidats lus ;
  - les 60 derniers sujets, à ne pas reproposer.
- **Contrôle des idées** (`checkIdeas`) :
  - toute adresse citée doit avoir été lue ; sinon elle est retirée, et une idée `rss`, `trends` ou `news` sans adresse lue est écartée ;
  - titre de 8 à 200 caractères, angle de 20 à 1 200 ;
  - un titre déjà vu dans la réponse est écarté ;
  - au plus 12 idées.
- **Budget et erreurs** :
  - la collecte est refusée si le budget IA du mois est atteint ;
  - une source en échec est sautée et dite (`skipped`), son erreur gardée sur le flux ;
  - une réponse refusée ou tronquée du modèle donne un échec explicite.

## 4. Priorisation

- **Score de 0 à 100** (`topicScore`) : `pertinence × 9 + demande × 7 + fraîcheur × 20`.
  - Pertinence et demande sont notées de 0 à 5 par le modèle, puis bornées.
  - Fraîcheur selon la source la plus récente : 1 jusqu'à 7 jours, 0,6 jusqu'à 30 jours, 0,3 au-delà, 0,5 sans date.
- **Orientation produit** (`none`, `light`, `strong`) : proposée par le modèle, modifiable par Ben.
- **Ordre de la banque** : épinglés d'abord, puis par score, puis par date.
- **Cycle de vie** :
  - statut `new`, `kept`, `used`, `dropped` ou `archived` ;
  - un sujet `new` ou `kept` non épinglé et intouché depuis 90 jours passe en `archived`, sans jamais être supprimé ;
  - `uses` garde ce qui en a été fait (post, vidéo, article).

## 5. Structures de données

```
topics:       id, brand_id, title, angle, source, sources[{title,url,published}], score, orientation,
              status, pinned, title_key (sha256), uses[{kind,id}], created_by, used_at, created_at, updated_at
              unique (brand_id, title_key)
topic_feeds:  id, brand_id, url, label, active, last_fetched_at, last_error, created_at
              unique (brand_id, url)
actions_log:  type topic_collection { brand, week, added, read, skipped[], by }
ai_usage:     feature topics, brand, mission topics-<brand>
```

## 6. Éléments à transmettre à EBOS

1. **Ce document**, pour les sources, les règles, la priorisation et les structures.
2. **Les cas de parité** `tests/fixtures/topics-parity/cases.v1.json`, générés par le moteur actuel. Entrées synthétiques, sorties attendues, couvrant :
   - la lecture RSS et Atom ;
   - les adresses Tendances et Actualité ;
   - les réglages par marque ;
   - le dédoublonnage ;
   - le score ;
   - le contrôle des idées du modèle.
3. **La liste des flux de chaque marque** : à exporter depuis Admin › Sujets au moment de la migration. Ce sont des données de production, qui ne vont pas dans ce dépôt public.
4. **Les consignes du modèle** (`IDEAS_SYSTEM`, `ideasPrompt`) : dans `lib/topics/topics.ts`.

## 7. Tests de parité

`tests/topics-parity.test.ts` vérifie que le moteur local donne toujours les sorties du fichier de cas. EBOS rejoue le même fichier contre son moteur : mêmes entrées, mêmes sorties attendues. Avant la bascule, il faut aussi comparer en double lecture une semaine réelle par marque : mêmes sources lues et même ordre de priorité, en tolérant les écarts de rédaction du modèle.

## 8. Consommation des données centralisées

**Contrat manquant (EBOS)** : un contrat de lecture des sujets centralisés, par exemple `topic-bank.v1`. Il doit prévoir :
- la marque ;
- les champs ci-dessus ;
- une identité par marque, comme pour le SEO ;
- la lecture par MCP ou REST.

Une fois le contrat publié, il suffit d'adapter un seul point d'entrée : `listTopics` / `getTopic`. Ce point alimente l'admin, l'outil `topics`, les vidéos (`animations request topicId`), les vidéos longues et le pilote de production. Le statut d'usage (`markTopicUsed`) devra être renvoyé à EBOS, ou rester local : **décision à prendre**.

## 9. Bascule et retrait (après validation et autorisation)

1. **Désactiver** : arrêter le déclenchement de `/api/cron/topics`, retirer l'action « collecter » de l'admin et de l'outil `topics`, et laisser la banque en lecture.
2. **Brancher** la lecture sur EBOS (§8).
3. **Retirer** :
   - le code de collecte (`gatherCandidates`, `collectTopics`, `runTopicCollection`, `readFeed`, `parseFeed`, les adresses Tendances et Actualité) ;
   - la table `topic_feeds`, par une migration ;
   - la route cron ;
   - les tests du moteur.

   On garde la banque locale tant qu'EBOS ne la remplace pas entièrement.

Aucune de ces étapes n'est faite avant le GO de la direction.
