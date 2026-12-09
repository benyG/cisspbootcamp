# Ateliers et évaluations V2 — candidat pilote

La [fiche de conduite](FICHES-ATELIERS-PILOTE.md) détaille les points de contrôle, la reprise et le secours par journée. Voir aussi la [seconde revue et la répétition technique](REVUE-ATELIERS-V2.md).

J1 (100 min) : 20 min carte conceptuelle et choix projet, 40 min assistant documentaire, 25 min première skill, 15 min test source/refus/injection. Revue : expliquer les briques, comparer réponse avec source et sans source.

## J2 — Architecte de processus
Entrées : Fiche projet J1 et documents autorisés.
Atelier : 115 minutes ; utiliser le kit dans l'ordre suivant, en limitant le périmètre à un processus et des données de test. 
- 15 min indicatives : Comprendre l'organisation : offre, bénéficiaires, objectifs, contraintes, acteurs et outils. Demander une mesure initiale, une cible et une échéance pour chaque objectif prioritaire.
- 20 min indicatives : Inventorier les processus de direction, vente, service, opérations, administration et support ; adapter les familles au projet. Choisir un processus prioritaire et approfondir son déclencheur, ses entrées, acteurs, étapes, décisions, exceptions, sorties et indicateurs.
- 20 min indicatives : Demander un exemple réel anonymisé ou fictif, les volumes, délais, coûts, irritants et conséquences. Marquer les valeurs inconnues, ne pas inventer un ROI.
- 20 min indicatives : Comparer humain, règle déterministe, assistance IA et agent par étape. Noter valeur, faisabilité et risque sur une échelle de 1 à 3 avec justification ; ne pas automatiser une décision sensible sans contrôle.
- 25 min indicatives : Dessiner le processus actuel et cible en Mermaid ou tableau textuel ; identifier les ressources, interfaces, outils, rôles, limites et dépendances. Privilégier une architecture minimale, pas nécessairement un site web.
- 15 min indicatives : Faire choisir un périmètre J3–J6 ; proposer un plan de construction versionné et des instructions persistantes ; demander au participant de justifier un arbitrage et confirmer les décisions.
Preuve : Cartographie actuelle/cible, justification de trois choix de mode, changement versionné.
Revue : l'apprenant explique une décision, montre une preuve observée et identifie ce qui reste à faire. Si bloqué, fournir le jeu de données fictif et un point de reprise ; ne pas valider automatiquement.

## J3 — Architecte de l’environnement IA
Entrées : J2 validé, inventaire des documents et applications.
Atelier : 120 minutes ; utiliser le kit dans l'ordre suivant, en limitant le périmètre à un processus et des données de test. 
- 15 min indicatives : Relire objectifs, processus et exigences J2 ; vérifier leurs identifiants et versions. Interroger le participant sur les données utiles à chaque étape.
- 20 min indicatives : Distinguer données structurées, connaissances, méthodes/skills, mémoire historique et état de travail. Identifier propriétaire, source de vérité, qualité, accès, durée et sensibilité.
- 20 min indicatives : Définir les entités, relations et indicateurs, avec exemples fictifs ; distinguer faits et estimations.
- 20 min indicatives : Inventorier les outils ; définir pour chacun lecture/écriture, paramètres, sortie, authentification, permissions, erreurs et limites. Choisir une intégration simple ou simulée.
- 30 min indicatives : Proposer une interface minimale adaptée (assistant, écran ou tableau), un plan de réalisation par petits changements versionnés. Guider une lecture et une action autorisée sur des données de test.
- 15 min indicatives : Tester les résultats, les droits et le retour arrière ; demander au participant d'expliquer une source de vérité et une limite ; valider les décisions.
Preuve : Catalogue des ressources, lecture/action de test, interface minimale et preuve de restauration.
Revue : l'apprenant explique une décision, montre une preuve observée et identifie ce qui reste à faire. Si bloqué, fournir le jeu de données fictif et un point de reprise ; ne pas valider automatiquement.

## J4 — Concepteur d’agents IA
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

## J5 — Architecte d’orchestration
Entrées : J2 à J4 validés.
Atelier : 125 minutes ; utiliser le kit dans l'ordre suivant, en limitant le périmètre à un processus et des données de test. 
- 15 min indicatives : Relire les missions et ressources ; identifier un second rôle complémentaire plutôt que multiplier artificiellement les agents.
- 20 min indicatives : Définir responsabilités et contrats d'entrée/sortie des deux agents ; choisir séquentiel, parallèle, conditionnel ou superviseur selon les dépendances.
- 20 min indicatives : Dessiner un graphe avec déclencheur, transitions, validations, état partagé, sorties et condition de fin ; référencer les agents et outils existants.
- 20 min indicatives : Définir identifiant d'exécution, dédoublonnage, reprises bornées, journal et escalade ; éviter la répétition d'une action externe.
- 30 min indicatives : Guider la mise en œuvre d'un transfert structuré dans le bac à sable ; valider la sortie avant l'étape suivante.
- 20 min indicatives : Tester échec intermédiaire, sortie invalide et répétition sans double effet ; faire diagnostiquer une anomalie au participant et valider.
Preuve : Deux agents coordonnés, transfert validé, échec et répétition testés.
Revue : l'apprenant explique une décision, montre une preuve observée et identifie ce qui reste à faire. Si bloqué, fournir le jeu de données fictif et un point de reprise ; ne pas valider automatiquement.

## J6 — Architecte de pilotage
Entrées : J2 à J5 validés, objectif global et données de situation.
Atelier : 105 minutes ; utiliser le kit dans l'ordre suivant, en limitant le périmètre à un processus et des données de test. 
- 10 min indicatives : Vérifier objectif global, mesure initiale, échéance et ressources ; décliner une cible hebdomadaire réaliste et mesurable.
- 15 min indicatives : Analyser les écarts avec les données fournies ; distinguer causes confirmées et hypothèses. Comparer au moins deux stratégies selon moyens, risques et coût.
- 20 min indicatives : Proposer un plan d'action et de communication : tâches, agents responsables, dépendances, dates, publics, canaux, messages, critères de réussite et validations.
- 25 min indicatives : Demander validation du plan ; coordonner deux actions autorisées en bac à sable, suspendre les opérations sensibles. Journaliser résultats, erreurs et actions non réalisées.
- 20 min indicatives : Mesurer les résultats à partir de preuves ; rédiger un rapport d'écarts et des ajustements proposés, sans inventer d'effet commercial.
- 15 min indicatives : Définir un cycle récurrent borné, budget, arrêt, reprise et feuille de route 30 jours ; faire modifier une règle au participant et vérifier son effet.
Preuve : Cycle complet simulé, deux actions coordonnées, rapport sourcé, arrêt et preuve de transfert.
Revue : l'apprenant explique une décision, montre une preuve observée et identifie ce qui reste à faire. Si bloqué, fournir le jeu de données fictif et un point de reprise ; ne pas valider automatiquement.

## Évaluation
Utiliser les 36 compétences du référentiel et N0–N3. Seuil pilote 70/100, aucune dimension à zéro, critères critiques de sécurité tous satisfaits. J6 : architecture 20, données 15, agents 20, orchestration 15, pilotage 20, transfert 10. Noter les preuves, pas la qualité rédactionnelle produite par l'IA. Les horaires fins des ateliers seront calibrés en pilote ; réduire les étapes optionnelles si le budget est dépassé.
