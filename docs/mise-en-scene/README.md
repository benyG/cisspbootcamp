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

## Les trois brouillons de test

Le sujet est fictif : une demande arrive avec « Tout est dans la pièce jointe », mais le fichier manque. L'outil le repère, prépare une réponse et attend une validation humaine. L'appel à l'action est le même partout : le diagnostic du Bâtisseur IA.

Les découpages sont dans `brouillon-1.json`, `brouillon-2.json` et `brouillon-3.json` (format de l'éditeur). Le texte brut, au format exact que produit le modèle, est dans `tests/fixtures/mise-en-scene-brouillons.json`.

Aucune clé d'IA n'était disponible dans l'environnement de travail. Les trois découpages ont donc été **écrits à la main** au format de la nouvelle génération, puis passés par l'analyseur du Studio (`parseTreatments`). Ils n'ont pas été produits par le modèle : la première vraie génération reste à juger.

### Bilan comparatif

Ce qui suit vient du visionnage image par image des MP4, avec des plans filmés factices. Le ressenti au son reste à faire à l'oreille.

| | 1. Le trombone absent (drôle) | 2. Le résultat d'abord (sobre) | 3. À vous de choisir (tendu) |
|---|---|---|---|
| **Construction** | Situation jouée, en silence, puis démonstration, puis retour au personnage | Résultat en grand, puis alerte, puis retour au message d'origine, puis circuit, puis validation | Hésitation, puis choix posé, puis conséquences, puis circuit, puis soulagement |
| **Durée, plans** | 19,5 s, 7 plans (3 filmés) | 19 s, 7 plans (1 filmé) ; 19,5 s dans le MP4, car le plan filmé est passé de 2 à 2,5 s lors de la retouche testée dans l'éditeur | 17,5 s, 6 plans (2 filmés) |
| **On comprend le problème** | À environ 3 s : la ligne « Pièces jointes : aucune » arrive et reste à l'écran 1,2 s, en silence | Dès 0,5 s : « Pièce jointe manquante. » en grand | À environ 1 s : « Une demande. Sans la pièce annoncée. » |
| **Ce qui donne envie de continuer** | Le silence et le regard impassible : on attend la suite | La question « comment on en est arrivé là ? », renforcée par le rembobinage « ◀◀ » | Le spectateur choisit lui-même pendant 2,5 s avant la réponse |
| **Ce que la démonstration prouve** | La fiche de la demande marque la pièce « introuvable », puis la réponse se prépare et reste « en attente de votre validation » | Les quatre étapes du circuit, jusqu'à « Attendre votre accord » | Les conséquences des trois options, puis le circuit qui s'arrête à « Votre accord » |
| **Sans le son** | Compréhensible : la citation, le message et la fiche portent tout | Compréhensible | Compréhensible |

Corrections faites après le premier visionnage :
- **Brouillon 1** :
  - le silence sur la pièce absente durait trop peu (2,5 s, la ligne arrivait à la toute fin), il passe à 3,5 s ;
  - la démonstration montrait une boîte qui se vide alors que l'histoire dit « une demande est signalée » : elle est remplacée par la fiche de la demande.
- **Brouillon 2** : la première seconde était une carte presque vide. Le brouillon ouvre maintenant sur le résultat, en grand.
- **Brouillon 3** :
  - la bonne réponse s'allumait au bout d'environ 1,5 s, sans laisser le temps de choisir. Le choix et ses conséquences sont maintenant deux plans séparés ;
  - la conséquence (« boîte vide ») contredisait « attend votre validation ». Elle est remplacée par un circuit en trois étapes qui finit sur « Votre accord ».
- **Voix** : une réplique trop longue pour son plan était coupée au milieu d'un mot. Elle est maintenant coupée à la fin d'une phrase (tolérance de 25 %), et trois répliques ont été raccourcies.

Hypothèses, à vérifier sur les vraies statistiques et non mesurées ici :
- Le brouillon 1 devrait mieux retenir sur TikTok, car il joue sur une situation que tout le monde connaît.
- Le brouillon 2 convient mieux à LinkedIn ou aux statuts.
- Le brouillon 3 fait participer, au prix d'un démarrage plus lent.

### Ce que lirait la voix

Le texte envoyé à MiniMax, avec ses pauses en secondes. La voix n'a pas été générée, car la synthèse est facturée : les MP4 n'ont que la musique et les bruitages.

1. `<#6.70#> Cette fois, l'outil repère ce qui manque. <#0.46#> Il prépare la réponse… et attend votre accord. <#0.52#> Vous gardez la main. <#0.26#> Faites le diagnostic : trois minutes.`
2. `Pièce jointe manquante. La réponse est déjà prête. <#0.22#> Tout part d'un message comme celui-ci. <#0.39#> Il lit, il vérifie, il prépare… puis il attend. <#2.09#> Repérer ce qui manque, avant de relancer. Faites le diagnostic : trois minutes.`
3. `Une demande. Sans la pièce. Vous faites quoi ? <#0.29#> De mémoire, un devis faux. Plus tard, le client attend. Avec l'outil… La pièce manquante est signalée, la réponse est prête. <#0.87#> Faites le diagnostic : trois minutes.`

## Plans MiniMax à générer (6 plans de 6 s, facturés)

Les MP4 de travail utilisent des plans factices marqués « PLAN TEST · À REMPLACER ». Ce sont les seuls éléments à remplacer pour la finition.

Le personnage est le même dans tous les plans, décrit mot pour mot : *Awa, a West African woman in her thirties with short natural hair, wearing a navy-blue shirt, at a bright small-office desk with a laptop and a coffee cup*. Pour qu'elle garde le même visage, générez d'abord une photo de référence d'Awa et utilisez-la comme image de départ de chaque plan. Le code peut déjà lancer un plan à partir d'une image, mais l'éditeur ne le propose pas encore pour les animations.

| Brouillon, plan | Durée utile | Description à générer (anglais) |
|---|---|---|
| 1, plan 1 | 2 s | [Static shot] Awa… She reads an email, then slowly leans toward the screen, eyebrows raised. |
| 1, plan 3 | 1,5 s | [Static shot] Close-up of Awa… She lifts her eyes from the screen and stares into the room, deadpan, without a word. |
| 1, plan 6 | 2 s | [Push in] Awa… She clicks once on the trackpad, then takes a sip of coffee with a small smile. |
| 2, plan 5 | 2 à 2,5 s | [Push in] Awa… She reads the prepared reply on her laptop, nods once and clicks. |
| 3, plan 1 | 2 s | [Static shot] Awa… She looks at her laptop, finger hovering over the trackpad, hesitating. |
| 3, plan 5 | 1,5 s | [Static shot] Awa… She leans back in her chair and exhales, relieved, a small smile. |

Dans l'éditeur, chaque plan filmé a son bouton « Générer ce plan (6 s, facturé par MiniMax) ». Les plans de premier plan reçoivent une consigne de jeu : action lisible dès la première seconde, sans parole ni mouvement des lèvres.

## Limites connues

- Les traitements sont proposés depuis la carte d'un post. Les agents (MCP) ne peuvent pas encore les proposer ni les monter.
- Le modèle « flux » en variante circulaire fait revenir le signal au point de départ. Dans un circuit qui doit s'arrêter à une étape, choisissez un autre style (« Changer de style ») si cette variante sort.
- Un plan filmé, en carrousel ou en image fixe, montre le cadre « plan à générer » : le carrousel ne lit pas les vidéos.
