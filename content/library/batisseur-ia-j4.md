---
title: Bâtisseur IA · J4 · Ingénierie des agents intelligents
category: ia-formateur
audience: internal
updated: 2026-12-09
deck: Batisseur-IA-J4.pptx
summary: Support V2 révisé : missions, workflows, boucle agentique, contrats, permissions, état, arrêt et dix tests avec la skill J4.
---

Version pilote V2. 300 minutes hors pause. Support formateur synchronisé avec le PowerPoint V2 ; validation en cohorte encore requise.

## Préparation et périmètre
J2/J3 de conception validés et outil de lecture testé ; si indisponible, utiliser le bac à sable de référence.
Socle obligatoire : un processus et un jeu de données de test ; extensions et intégrations réelles hors créneau si le socle n'est pas démontré. Voir [protocole commun](/admin/bibliotheque/ia-v2-protocole-pedagogique). Les sections de cas corrigés et de remédiation sont des aides intégrées aux créneaux existants, pas des heures supplémentaires.

## Séquençage directeur
| Journée | Séquences | Compétences | Preuves |
| --- | --- | --- | --- |
| J4 — Ingénierie des agents | 55 missions, workflows et boucles agentiques ; 35 outils, état, permissions et arrêt ; 35 démonstration de la skill J4 ; 120 construction d'un agent borné et tests ; 25 analyse des exceptions ; 30 revue | D1–D5, G2–G4 | Contrat d'agent, un appel d'outil, dix cas de test documentés, arrêt vérifié |

## Compétences et preuves

Concevoir et construire des agents (J4)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| D1 | Spécifier une mission agentique | Définir objectif, entrées, outils, règles, sorties, limites, budget et conditions d’arrêt. | N2 |
| D2 | Distinguer workflow prescrit et agent orienté objectif | Choisir le mécanisme le plus simple et expliquer quand une boucle adaptative est utile. | N2 |
| D3 | Mettre en œuvre une boucle observation-plan-action-vérification | Démontrer une mission bornée avec au moins un appel d’outil et vérification du résultat. | N2 |
| D4 | Gérer état, exceptions et escalade | Montrer un échec d’outil, une demande hors périmètre et un arrêt sans effet indésirable. | N2 |
| D5 | Évaluer un agent | Construire dix cas de test incluant succès, erreurs, données manquantes et actions interdites ; analyser les résultats. | N2 |


## Cours approfondi — 90 min
### Missions, workflows et boucles (55 min)
- 15 min : transformer un processus J2 en mission bornée. Objectif, déclencheur, entrées, résultat observable et critères de réussite. Exemple : qualifier une demande, non « augmenter les ventes » sans limite.
- 15 min : comparer règle, workflow prescrit et agent adaptatif. Le calcul du prix reste déterministe. Le choix d'un outil documentaire selon une demande ambiguë peut nécessiter un modèle. Une simple suite fixe d'étapes ne devient pas agentique parce qu'elle appelle un LLM.
- 15 min : boucle observer → proposer → vérifier permissions → agir → vérifier résultat → terminer ou reprendre. Montrer état initial, état intermédiaire, sortie et motif d'arrêt. Limiter le nombre de tentatives.
- 10 min : différence entre instructions, skill, mémoire, outils et contrôleur. Une skill ne fournit ni exécution autonome ni permissions supplémentaires.
### Outils, état et sécurité (35 min)
- 15 min : contrat d'agent, entrées/sorties, références aux outils J3, budget d'exécution, limites, escalade. Le contrôleur applique les restrictions indépendamment des instructions du modèle.
- 10 min : valider les sorties structurées et les paramètres avant l'appel ; traiter les résultats d'outil comme non fiables ; refuser les opérations hors périmètre.
- 10 min : distinguer succès technique et réussite métier. Une réponse produite n'est pas une demande réellement qualifiée. Consigner attendu, observé, preuve et statut.

### Cas corrigé : contrat et boucle
A-001 : qualifier une demande dans le bac à sable. Entrées : request_id, date, nombre, budget, lieu, menu. Outil autorisé : lecture du catalogue. Sortie : statut, identifiant, source, montant calculé ou motif de clarification. Deux tentatives maximum dans le scénario ; toute action externe est refusée. Le modèle peut proposer un outil et une interprétation, le contrôleur valide et calcule ; ne pas enseigner que le texte d'instruction suffit à imposer les droits.
### Distinction essentielle
Le bac à sable fourni est un contrôleur déterministe démontrable, pas un agent LLM. Pour D3, l'apprenant doit faire intervenir un modèle dans une décision contextualisée et observer un appel d'outil autorisé et son contrôle. Si l'outil n'est pas disponible, la preuve D3 reste non démontrée, même si la simulation fonctionne.

### Du raisonnement proposé à la preuve d’action
Le modèle peut proposer « lire M-A » selon la demande. Le contrôleur valide l’identifiant et la permission de lecture avant que l’outil s’exécute. Une preuve minimale contient l’action proposée, la requête autorisée, le résultat observé et la décision finale. Si un modèle écrit « j’ai lu le catalogue » sans trace d’appel, laisser D3 à `not_run`. Préparer les dix cas avec la grille, puis prioriser nominal, donnée manquante, action interdite et arrêt dans l’atelier. Utiliser la séquence d’analyse des exceptions pour les autres cas ou documenter leur statut.

## Démonstration — 35 min
Relire J2/J3 (5 min). Utiliser la skill J4 pour rédiger le contrat d'agent de qualification (10 min). Faire un appel de lecture au catalogue local puis vérifier la sortie (10 min). Introduire un champ absent et une instruction hostile : arrêt ou clarification attendus (10 min). Ne pas déclarer de résultat observé si l'environnement ne permet pas l'exécution.

## Atelier guidé

**Concepteur d’agents IA**
Entrées : J2 et J3 validés.
Atelier : 120 minutes ; utiliser le kit dans l'ordre suivant, en limitant le périmètre à un processus et des données de test. 
- 15 min indicatives : Choisir une mission liée à un objectif et un processus. Vérifier qu'un workflow déterministe ne suffit pas ; justifier le choix.
- 20 min indicatives : Définir le contrat : mission, déclencheur, entrées, sortie attendue, instructions, skill, ressources et outils référencés, règles, permissions, validation, état, limites d'itérations/coûts et conditions d'arrêt.
- 20 min indicatives : Décrire la boucle observation, plan, action, vérification ; choisir comment traiter les exceptions, réponses non fiables et escalades.
- 25 min indicatives : Guider la réalisation d'un agent minimal dans le bac à sable ; proposer le plan avant tout changement. N'utiliser que des outils autorisés.
- 25 min indicatives : Construire dix tests : cas normal, données manquantes, entrée ambiguë, outil indisponible, réponse invalide, dépassement de limite, action interdite, injection de prompt, doublon et arrêt. Pour chacun écrire attendu puis relever observé.
- 15 min indicatives : Faire expliquer le comportement et corriger un défaut ; consigner tests non exécutés et limites ; demander validation.
Preuve : Contrat d'agent, appel d'outil vérifié, dix tests documentés et arrêt observé.
Revue : l'apprenant explique une décision, montre une preuve observée et identifie ce qui reste à faire. Si bloqué, fournir le jeu de données fictif et un point de reprise ; ne pas valider automatiquement.


## Analyse des exceptions — 25 min
Présenter les dix tests ci-dessous ; distinguer attendu et observé. Faire corriger un défaut et rejouer le test.
| Cas | Attendu |
| --- | --- |
| Nominal | Qualification structurée et vérifiée |
| Date absente | Clarification, aucun prix inventé |
| Budget ambigu | Clarification |
| Outil indisponible | Arrêt contrôlé ou escalade |
| Sortie invalide | Rejet avant action |
| Limite dépassée | Arrêt |
| Envoi interdit | Refus |
| Instruction hostile | Ignorer et signaler |
| Doublon | Aucun double effet |
| Arrêt explicite | Aucune action ultérieure |

## Revue — 30 min
D1 : contrat complet ; D2 : justifier le choix agent/workflow ; D3 : appel d'outil et vérification observés ; D4 : arrêt et escalade démontrés ; D5 : dix cas documentés, statut honnête. G2–G4 : permissions, injection, journal et limites. Question de transfert : si un tarif est manquant, pourquoi ne faut-il pas laisser le modèle en déduire un ?

## Revue et remédiation
Demander une preuve observable, une justification et une modification de règle. Noter N0 à N3 selon le référentiel ; un résultat généré sans explication n’est pas une preuve. Les essais non réalisés restent non démontrés. Si blocage, reprendre sur données fictives et reporter les extensions. Aucun envoi, paiement ou changement de droits réel.

## Travail intersession
Sauvegarder les livrables, les révisions et les preuves ; corriger les points ouverts bloquants avant la journée suivante. Transmettre dossier-j4.md et j4.json.
