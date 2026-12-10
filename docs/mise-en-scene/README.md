# Mise en scène des vidéos (prototype, 10/12/2026)

Les vidéos du Studio ne partent plus d'une liste de blocs d'information. Le Studio cherche d'abord une **idée de mise en scène**, puis il la **découpe plan par plan**. Pour chaque plan, il dit :

- ce qui se passe à l'image ;
- ce que le spectateur découvre ;
- ce qu'il entend (une phrase de la voix, ou un silence) ;
- pourquoi on coupe à cet instant.

La raison de la coupe choisit la transition :

| Raison de la coupe | Transition |
|---|---|
| Révélation | Zoom avant |
| Réaction | Coupe franche |
| Rupture | Éclair |
| Accélération | Filé rapide |
| Retour en arrière | Rembobinage « ◀◀ » |
| Respiration | Fondu |
| Raccord | Ouverture en cercle |

Il y a deux sources d'image. Un **plan filmé** (MiniMax) occupe tout l'écran quand un geste ou une réaction porte la scène. Les **scènes animées** existantes servent aux démonstrations qui exigent des textes lisibles.

## Où ça se trouve

- **Studio** : Marketing, puis la carte du post, puis Animation. Le bouton « Proposer des mises en scène » écrit 1 à 3 traitements en un seul appel d'IA. Ils restent rangés sur le post.
- **« Monter ce découpage »** copie le traitement choisi dans un brouillon d'animation, **sans nouvelle génération**.
- **Éditeur** : chaque plan a une section « Mise en scène de ce plan ». On y règle l'action, ce que le spectateur découvre, la phrase de la voix, un temps sans voix, la raison de la coupe et l'entrée du plan. La durée descend jusqu'à 1 s, et une vidéo peut compter jusqu'à 10 plans.
- **Son** : sur un plan en silence, la voix se tait, la musique baisse d'environ 10 dB et aucun bruitage ne joue. La voix (MiniMax) lit chaque phrase sur son plan, avec des pauses calées sur les plans muets.
- **Correction** : une animation créée depuis un post TikTok suit désormais le découpage TikTok du post. Avant, ce découpage était ignoré et l'IA réécrivait tout.

## Les règles d'écriture (après la critique du 10/12)

Une critique extérieure des premiers brouillons a montré des défauts qui ne tenaient pas à un brouillon en particulier. Ils sont devenus des règles du Studio :

1. **Une information n'apparaît qu'une fois.** Aucun texte, titre ou réplique ne revient d'un plan à l'autre. Chaque plan fait découvrir quelque chose de nouveau, et la voix ne relit pas le texte à l'écran. Un **contrôle automatique** le vérifie et affiche ses alertes dans le Studio et dans l'éditeur. Il signale aussi une réplique trop longue pour la durée de son plan.
2. **La démonstration montre l'objet produit, pas le processus.** Une nouvelle scène, « Brouillon à valider », affiche une seule réponse lisible, qui s'écrit, puis son état dans un badge distinct (« À valider »). On voit ce qui a été préparé et que rien n'est parti. Un schéma de circuit ne sert que s'il n'y a rien de concret à montrer.
3. **Un choix posé au spectateur propose deux options crédibles**, sans option caricaturale, puis montre ce que la bonne change.
4. **La fin est une question posée au spectateur**, avec ses mots, écrite pour cette vidéo. Elle ne décrit jamais la page ni le formulaire : pas de durée, pas de nombre de questions, pas de « découvrez ». Le bouton porte l'action.

Dans le texte à l'écran, la ponctuation française (« ? », « ! », « : », guillemets) reste maintenant collée à son mot : une ligne ne commence plus par un « ? » isolé.

## Les trois brouillons de test

Le sujet est fictif : une demande arrive avec « Tout est dans la pièce jointe », mais le fichier manque. L'outil le repère, prépare une réponse et attend une validation humaine. La destination est la même partout (le diagnostic du Bâtisseur IA), mais chaque vidéo a sa propre question de fin.

Les découpages sont dans `brouillon-1.json`, `brouillon-2.json` et `brouillon-3.json` (format de l'éditeur). Le texte brut, au format exact du modèle, est dans `tests/fixtures/mise-en-scene-brouillons.json`.

Aucune clé d'IA n'était disponible : les découpages ont été **écrits à la main** au format de la nouvelle génération, puis passés par l'analyseur du Studio. La première vraie génération reste à juger.

### Bilan comparatif (version 2)

Ce bilan vient du visionnage image par image des MP4, avec des plans filmés factices.

| | 1. Le trombone absent (drôle) | 2. Le résultat d'abord (sobre) | 3. À vous de choisir (tendu) |
|---|---|---|---|
| **Construction** | Situation jouée en silence, puis le brouillon prêt, puis Awa valide | Problème en grand, puis la relance déjà écrite, puis retour « ◀◀ » au message d'origine, puis Awa envoie | Hésitation, puis le choix (2 options), puis le brouillon de l'option 2, puis le soulagement |
| **Durée, plans** | 16,5 s, 6 plans (3 filmés) | 14 s, 5 plans (1 filmé) ; 14,5 s dans le MP4, car le plan filmé a été allongé lors de la retouche testée dans l'éditeur | 14 s, 5 plans (2 filmés) |
| **On comprend le problème** | Vers 3,5 s, en silence : « Pièces jointes : aucune » | Dès 0,5 s : « Pièce jointe manquante. » | Dès 0,5 s : « Pièce jointe : aucune. » sur Awa qui hésite |
| **Ce qui donne envie de continuer** | Le silence et le regard impassible | « Comment est-ce déjà écrit ? », puis le rembobinage | Le spectateur choisit avant de voir |
| **Ce que la démonstration prouve** | La relance écrite (« Bonjour, pourriez-vous nous envoyer la pièce jointe ? ») et le badge « À valider » : rien n'est parti | La relance existe avant qu'on ouvre le message, et elle attend | Relire au lieu d'écrire : le brouillon est là, « À relire » |
| **Question de fin** | « Et chez vous, qu'est-ce qui arrive toujours incomplet ? » | « Combien de relances écrivez-vous encore à la main ? » | « Et vous, vous auriez choisi laquelle ? » |
| **Alertes du contrôle** | 0 (1 dans la version 1) | 0 (1) | 0 (6) |

**À retravailler en priorité : le brouillon 1.** Il a le meilleur ressort comique et montre la réponse préparée. C'est aussi l'avis de la critique extérieure. Le 2 est le plus clair dès la première seconde ; il convient aux formats où l'on n'a qu'une seconde pour accrocher. Ce sont des hypothèses, à vérifier sur les statistiques de publication.

### Ce que lirait la voix

Le texte envoyé à MiniMax, avec ses pauses en secondes. La voix n'a pas été générée, car la synthèse est facturée.

1. `<#6.70#> L'oubli est repéré, la relance est écrite. <#1.46#> Vous relisez, vous envoyez. <#0.26#> Le diagnostic est gratuit.`
2. `Ce matin, un oubli. La relance est prête avant même que vous ouvriez le message. Tout part d'un message comme celui-ci. <#1.57#> Le diagnostic est gratuit.`
3. `Une demande, sans le fichier. <#2.53#> Il ne reste plus qu'à relire. <#3.39#> Le diagnostic est gratuit.`

## Plans MiniMax à générer (6 plans de 6 s, facturés)

Les MP4 de travail utilisent des plans factices marqués « PLAN TEST · À REMPLACER ». Le personnage est décrit mot pour mot dans chaque plan : *Awa, a West African woman in her thirties with short natural hair, wearing a navy-blue shirt, at a bright small-office desk with a laptop and a coffee cup*. Pour qu'elle garde le même visage, générez d'abord une photo de référence d'Awa et utilisez-la comme image de départ de chaque plan. Le code sait déjà le faire, mais l'éditeur ne le propose pas encore pour les animations.

| Brouillon, plan | Durée utile | Description à générer (anglais) |
|---|---|---|
| 1, plan 1 | 2 s | [Static shot] Awa… She reads an email, then slowly leans toward the screen, eyebrows raised. |
| 1, plan 3 | 1,5 s | [Static shot] Close-up of Awa… She lifts her eyes from the screen and stares into the room, deadpan, without a word. |
| 1, plan 5 | 2 s | [Push in] Awa… She clicks once on the trackpad, then takes a sip of coffee with a small smile. |
| 2, plan 4 | 2,5 à 3 s | [Push in] Awa… She reads the prepared reply on her laptop, nods once and clicks. |
| 3, plan 1 | 2 s | [Static shot] Awa… She looks at her laptop, finger hovering over the trackpad, hesitating. |
| 3, plan 4 | 1,5 s | [Static shot] Awa… She leans back in her chair and exhales, relieved, a small smile. |

## Limites connues

- Les traitements sont proposés depuis la carte d'un post. Les agents (MCP) ne peuvent pas encore les proposer ni les monter.
- Le modèle « flux » en variante circulaire fait revenir le signal au point de départ ; la nouvelle scène « Brouillon à valider » le remplace dans les trois brouillons.
- Un plan filmé, en carrousel ou en image fixe, montre le cadre « plan à générer » : le carrousel ne lit pas les vidéos.
