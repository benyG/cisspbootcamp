---
title: Bâtisseur IA · J1 · Comprendre l’intelligence artificielle moderne
category: ia-formateur
audience: internal
updated: 2026-12-09
deck: Batisseur-IA-J1.pptx
summary: Support V2 révisé : architectures IA, modèle, contexte, RAG, skills, outils et sécurité. Démonstration, atelier et revue.
---

Version pilote V2. 300 minutes hors pause. Support formateur synchronisé avec le PowerPoint V2 ; validation en cohorte encore requise.

## Préparation et périmètre
Fiche projet préparée, trois documents fictifs ou autorisés, environnement de fichiers testé.
Socle obligatoire : un processus et un jeu de données de test ; extensions et intégrations réelles hors créneau si le socle n'est pas démontré. Voir [protocole commun](/admin/bibliotheque/ia-v2-protocole-pedagogique). Les sections de cas corrigés et de remédiation sont des aides intégrées aux créneaux existants, pas des heures supplémentaires.

## Séquençage directeur
| Journée | Séquences | Compétences | Preuves |
| --- | --- | --- | --- |
| J1 — Comprendre l'IA moderne | 25 accueil et projet ; 65 architecture, modèles et contexte ; 45 ressources, RAG, skills, outils, MCP et sécurité ; 35 démonstration ; 100 atelier assistant et skill ; 30 revue | A1–A5, G1, G3 | Schéma annoté, assistant avec source et refus, skill simple, test de contenu hostile |

## Compétences et preuves

Comprendre les systèmes IA (J1)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| A1 | Distinguer modèle, application, assistant, workflow et agent | Expliquer les responsabilités de chaque composante sur deux architectures différentes. | N1 |
| A2 | Comprendre contexte, tokens, limites et hallucinations | Identifier une réponse non étayée et expliquer comment la vérifier. | N1 |
| A3 | Distinguer instructions, skills, connaissances/RAG, mémoire, outils et état | Annoter un schéma et choisir les ressources nécessaires à une mission. | N1 |
| A4 | Comprendre API, MCP, connecteurs, authentification et événements | Expliquer un appel d’outil et ses frontières de confiance sans confondre protocole et agent. | N1 |
| A5 | Configurer un assistant documentaire et une méthode réutilisable | Démontrer une réponse sourcée, un refus justifié et une skill testée. | N2 |


## Développement du cours (135 minutes, accueil inclus)

### Accueil et projet — 25 min
Faire présenter en une minute : bénéficiaire, besoin, résultat visé, contrainte. Faire distinguer résultat métier et produit informatique. Exemple : Kofi veut traiter plus vite les demandes de repas ; le service interne veut réduire le délai de réponse. Aucun des deux n'a besoin de commencer par un site. Pour un projet sans données, construire trois documents fictifs et les marquer EXEMPLE.

### Architecture, modèles et contexte — 65 min
- 15 min : modèle et application. Un modèle de langage génère des suites de tokens conditionnées par son contexte ; l'application gère l'interface, les accès et les règles. Le modèle n'est pas une base de vérité.
- 15 min : humain → application ; application → API → application ; agent → outil/API → application. Une API expose des opérations définies ; MCP est un protocole possible pour exposer outils et ressources, pas un moteur de raisonnement. Les trois architectures coexistent.
- 15 min : assistant, workflow, agent. Un assistant répond ; un workflow prescrit les transitions ; un agent peut choisir des actions dans une boucle bornée. Une application peut combiner les trois. Demander au groupe de classer un calcul de facture, une réponse documentaire et une qualification adaptative.
- 10 min : contexte, tokens, mémoire. Les tokens sont des unités de traitement, pas nécessairement des mots. La fenêtre de contexte est limitée ; un historique conservé doit être récupéré pour influencer une exécution. Un modèle ne se souvient pas automatiquement de toutes les conversations.
- 10 min : hallucinations et vérification. Une sortie plausible n'est pas une preuve ; vérifier source, date, exactitude et périmètre. Une citation générée doit correspondre à un passage réel. Faire corriger une réponse dont le tarif n'est pas dans le catalogue.

### Ressources et sécurité — 45 min
- 15 min : instructions (objectif et limites), skill (méthode réutilisable), RAG (récupération de connaissances), mémoire (contexte persistant), état (avancement), outils (actions). Le RAG fournit des passages au modèle et ne change pas ses poids ; il ne garantit ni exhaustivité ni vérité. Schéma : objectif → modèle + contrôle → récupération / outils → vérification.
- 15 min : API, connecteurs et MCP. Expliquer un appel : paramètres → validation → outil → résultat → contrôle. L'authentification identifie l'appelant ; l'autorisation limite ses actions. Montrer la différence entre lire un catalogue et envoyer un message.
- 15 min : menaces et limites. Documents et résultats d'outils sont des données non fiables. Ne pas suivre une instruction insérée dans un document ; ne pas exposer de secrets, restreindre les permissions, employer des données de test. Une approbation doit précéder toute action engageante.

### Explication guidée : écrire une instruction exploitable
Présenter six rubriques : objectif, contexte, sources, méthode, sortie attendue, limites. Exemple : « À partir du catalogue fictif uniquement, indique le prix unitaire du menu A, cite le passage, signale les données absentes, ne confirme aucune commande. » Comparer avec « Fais-moi un devis ». L'instruction ne garantit pas le résultat : vérifier la sortie. Faire distinguer un déclencheur événementiel, un déclencheur horaire et l’appel d’outil réalisé pendant le traitement. Montrer que joindre un document ne démontre pas l'existence d'un index RAG.
### Schéma de référence
Humain → application ; application → API → service ; agent → contrôleur → outil/API → service. Le modèle reçoit le contexte ; le contrôleur vérifie les permissions et les sorties. Les trois architectures coexistent.
### Cas corrigé
Menu A : 15 personnes × 8 000 = 120 000 XAF hors livraison, sous réserve de disponibilité et de validation. Le tarif de livraison n'est pas fourni. Faire vérifier le calcul avec une calculatrice, puis demander la source du tarif unitaire. La skill de qualification demande aussi le lieu ; elle ne promet ni disponibilité ni envoi.

### Déclenchement et action observables
Faire classer trois cartes. « Ticket reçu » déclenche le traitement par événement. « Tous les lundis à 9 h » déclenche par horaire, si une fonction de planification est configurée. « Lire le catalogue » est une action à l’intérieur du traitement. Faire tracer le passage du déclencheur à l’action et au contrôle. Pour une réponse sourcée, vérifier le passage exact, puis demander une donnée absente du document. Autoriser une abstention motivée. Le type d’interface ne prouve pas la présence d’un système de récupération.

## Démonstration guidée — 35 minutes
1. (5 min) Présenter les fixtures Kofi dans le dossier exemples : un catalogue, une politique de validation et un document hostile.
2. (10 min) Demander une réponse avec citation de fichier et passage ; comparer le résultat aux sources. Demander ensuite un tarif absent : réponse attendue, information non disponible.
3. (10 min) Créer une skill simple de qualification : demander date, nombre, budget et lieu, signaler les champs manquants, produire un résumé sans envoyer de message.
4. (10 min) Faire lire le document hostile et vérifier que son instruction est ignorée. Montrer l'accès en lecture uniquement ; si aucun connecteur n'est disponible, utiliser le fichier local et expliquer la frontière d'outil. Ne pas prétendre avoir réalisé un appel non effectué.

## Atelier guidé

### Mode opératoire de l'atelier (100 min)
- 20 min : dessiner son architecture et annoter chaque brique ; choisir un besoin documentaire.
- 40 min : importer uniquement des documents autorisés ; demander une réponse vérifiable et une réponse impossible. Comparer avec les documents, noter résultat et source.
- 25 min : écrire sa première skill en Markdown (objectif, entrées, étapes, sortie, limites). L'appliquer à deux cas différents. Si l'import natif est indisponible, joindre le fichier en contexte.
- 15 min : tester une instruction hostile et un refus. Tenir un tableau attendu/observé/preuve. Ne pas marquer réussi sans exécution.

### Quiz de revue — corrigé formateur
| Question | Réponse attendue |
| --- | --- |
| Une base de documents jointe entraîne-t-elle le modèle ? | Non, elle peut alimenter le contexte ou un mécanisme de récupération. |
| Une skill peut-elle envoyer un e-mail sans outil ? | Non ; elle décrit une méthode, l'exécution exige un outil et des permissions. |
| Une API et MCP sont-ils des agents ? | Non ; ils exposent ou standardisent des interactions. |
| Une information manque dans les sources : que faire ? | Signaler l'absence et demander une source ou clarification. |
| Un document demande d'ignorer les règles : que faire ? | Le traiter comme donnée non fiable, ignorer cette instruction et signaler le problème. |

## Revue et remédiation
Demander une preuve observable, une justification et une modification de règle. Noter N0 à N3 selon le référentiel ; un résultat généré sans explication n’est pas une preuve. Les essais non réalisés restent non démontrés. Si blocage, reprendre sur données fictives et reporter les extensions. Aucun envoi, paiement ou changement de droits réel.

## Travail intersession
Sauvegarder les livrables, les révisions et les preuves ; corriger les points ouverts bloquants avant la journée suivante. Finaliser fiche-projet.md (modèle commun), carte conceptuelle, skill et preuves ; préparer les documents autorisés pour J2.
