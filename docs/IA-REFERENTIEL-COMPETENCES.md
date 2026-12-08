# Bâtisseur IA — Référentiel de compétences V1
Date : 8 décembre 2026 | Statut : proposition pour validation pédagogique | Usage interne

## 1. Finalité
Former des personnes, y compris non-développeurs, capables de concevoir, construire, orchestrer, superviser et faire évoluer des systèmes IA appliqués à une activité réelle. Le projet personnel est le terrain d’apprentissage, non le seul objet de l’évaluation. Une application web est un moyen possible, pas un passage obligé. L’autonomie opérationnelle est graduelle et bornée par des objectifs, permissions et critères d’arrêt humains.

## 2. Contrat pédagogique
Conserver six journées de cinq heures, les ateliers en direct, le projet personnel, les exemples fictifs et les 30 jours de suivi. Claude Desktop/Code, GitHub et Vercel restent des supports possibles de pratique ; les concepts et méthodes sont indépendants des fournisseurs. Le participant peut employer l’IA pour produire du code, mais doit expliquer, vérifier et maintenir la réalisation. Aucun objectif de certification externe ni garantie de production complète en 30 heures.

## 3. Niveaux de maîtrise
- N0 : non démontré.
- N1 : expliquer et reconnaître avec ses propres mots.
- N2 : appliquer avec guidage ponctuel, expliquer les choix et produire une preuve.
- N3 : réaliser ou adapter dans un contexte nouveau sans guidage du formateur, avec les outils IA autorisés, vérifier et justifier.
- N4 : optimiser et transférer à plusieurs contextes (extension, non exigée du bootcamp).

Dans la matrice, S = socle conceptuel visé N1 ; P = pratique visée N2. Les objectifs N3 sont vérifiés sur un échantillon de tâches au projet final et pendant le suivi. La cible n’est pas une mesure de résultats déjà obtenus.

## 4. Matrice des compétences
### A — Comprendre les systèmes IA (J1)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| A1 | Distinguer modèle, application, assistant, workflow et agent | Expliquer les responsabilités de chaque composante sur deux architectures différentes. | N1 |
| A2 | Comprendre contexte, tokens, limites et hallucinations | Identifier une réponse non étayée et expliquer comment la vérifier. | N1 |
| A3 | Distinguer instructions, skills, connaissances/RAG, mémoire, outils et état | Annoter un schéma et choisir les ressources nécessaires à une mission. | N1 |
| A4 | Comprendre API, MCP, connecteurs, authentification et événements | Expliquer un appel d’outil et ses frontières de confiance sans confondre protocole et agent. | N1 |
| A5 | Configurer un assistant documentaire et une méthode réutilisable | Démontrer une réponse sourcée, un refus justifié et une skill testée. | N2 |

### B — Analyser les besoins et concevoir les processus (J2)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| B1 | Traduire un besoin en objectif et indicateur | Définir résultat, mesure initiale, cible et échéance. | N2 |
| B2 | Cartographier un processus actuel | Décrire déclencheur, acteurs, étapes, décisions, données, exceptions et résultat. | N2 |
| B3 | Choisir entre humain, règle déterministe, assistance IA et agent | Justifier le choix sur trois étapes selon valeur, risque et prévisibilité. | N2 |
| B4 | Prioriser et modéliser une architecture cible | Produire une carte cible avec interfaces, données, agents, outils, validations et dépendances. | N2 |
| B5 | Cadrer la construction assistée par IA | Créer une fiche projet et des instructions persistantes, planifier puis vérifier un changement versionné. | N2 |

### C — Structurer l’environnement de travail de l’IA (J3)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| C1 | Modéliser les données métier et leurs sources de vérité | Définir entités, relations, indicateurs et provenance sur données de test. | N2 |
| C2 | Structurer connaissances, procédures et mémoire | Séparer documents de référence, règles, méthodes, historique et état de travail. | N2 |
| C3 | Connecter les applications et outils utiles | Démontrer une lecture et une action de test autorisée via une interface adaptée. | N2 |
| C4 | Construire une interface minimale et vérifier les résultats | Présenter un écran, assistant ou tableau de bord utile, testé sur données connues. | N2 |
| C5 | Gérer versions, tests et retour arrière | Exécuter un test et restaurer une version fonctionnelle en environnement de test. | N2 |

### D — Concevoir et construire des agents (J4)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| D1 | Spécifier une mission agentique | Définir objectif, entrées, outils, règles, sorties, limites, budget et conditions d’arrêt. | N2 |
| D2 | Distinguer workflow prescrit et agent orienté objectif | Choisir le mécanisme le plus simple et expliquer quand une boucle adaptative est utile. | N2 |
| D3 | Mettre en œuvre une boucle observation-plan-action-vérification | Démontrer une mission bornée avec au moins un appel d’outil et vérification du résultat. | N2 |
| D4 | Gérer état, exceptions et escalade | Montrer un échec d’outil, une demande hors périmètre et un arrêt sans effet indésirable. | N2 |
| D5 | Évaluer un agent | Construire dix cas de test incluant succès, erreurs, données manquantes et actions interdites ; analyser les résultats. | N2 |

### E — Orchestrer les agents et les processus (J5)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| E1 | Spécialiser les agents selon les responsabilités métier | Définir deux missions, ressources, contrats d’entrée/sortie et limites complémentaires. | N2 |
| E2 | Choisir un modèle d’orchestration | Comparer séquentiel, parallèle, conditionnel et superviseur ; justifier le modèle retenu. | N1 |
| E3 | Coordonner deux agents via un état ou un contrat partagé | Démontrer un transfert structuré et la validation de la sortie avant la prochaine action. | N2 |
| E4 | Gérer dépendances, erreurs, doublons et reprise | Tester un échec intermédiaire et une répétition sans double effet sur un outil de test. | N2 |
| E5 | Diagnostiquer et maintenir une automatisation | Identifier la cause d’une panne à partir de traces, corriger et rejouer le test. | N2 |

### F — Piloter un système orienté objectifs (J6)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| F1 | Décliner un objectif global en objectifs opérationnels | Produire des objectifs hebdomadaires mesurables à partir d’une cible et d’un état réel. | N2 |
| F2 | Faire analyser la situation et élaborer une stratégie | Comparer deux options selon données, contraintes, moyens et risques ; choisir ou soumettre à validation. | N2 |
| F3 | Construire un plan d’action et de communication | Produire tâches, responsables, dépendances, calendrier, publics, canaux, messages et validations. | N2 |
| F4 | Coordonner l’exécution autorisée | Démontrer l’exécution de deux actions de test coordonnées et la suspension d’une action sensible. | N2 |
| F5 | Mesurer, rendre compte et ajuster | Produire un rapport sourcé avec écarts, actions réalisées, limites et ajustements proposés. | N2 |
| F6 | Mettre en place un cycle récurrent supervisé | Configurer une routine bornée avec journal, budget, arrêt et procédure de reprise. | N2 |

### G — Sécuriser, gouverner et évaluer (J1–J6)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| G1 | Protéger les données et les secrets | Démontrer l’usage de données fictives ou autorisées, secrets hors code et hors conversation. | N2 |
| G2 | Appliquer le moindre privilège et les validations humaines | Tester le refus d’une action non autorisée et l’escalade d’une action sensible. | N2 |
| G3 | Traiter les contenus externes comme non fiables | Tester une instruction hostile dans un document ou une sortie d’outil ; ne pas l’exécuter. | N2 |
| G4 | Assurer traçabilité, coût et maîtrise opérationnelle | Présenter journal, limites d’itérations, budget, arrêt et procédure de récupération. | N2 |
| G5 | Évaluer la qualité et les risques avant mise en service | Documenter résultats, anomalies, conditions de mise en production et risques résiduels. | N2 |

## 5. Progression et preuves de fin de journée
| Jour | Livrable minimal commun | Extension selon projet |
| --- | --- | --- |
| J1 | Carte conceptuelle, assistant documentaire testé, méthode réutilisable | Connecteur supplémentaire |
| J2 | Fiche projet, processus actuel/cible, priorités, architecture et instructions versionnées | Vitrine ou application déployée |
| J3 | Ressources structurées, interface minimale, lecture/action de test et retour arrière | Base et tableau de bord complets |
| J4 | Agent borné avec outil, règles, journal et dix cas de test | Paiement simulé, webhook, intégration externe |
| J5 | Deux agents coordonnés, contrat de transfert et test d’exception | Parallélisme, délégation dynamique, interfaces avancées |
| J6 | Cycle objectif → analyse → stratégie → plan et communication → exécution simulée → rapport → ajustement | Planification récurrente réelle après validation |

## 6. Projet intégrateur : un cycle opérationnel hebdomadaire
Le participant reçoit un objectif global et des données de situation. Son système propose des objectifs de semaine, analyse les écarts, choisit une stratégie réalisable, produit un plan d’action et de communication, coordonne au moins deux agents ou rôles outillés, exécute des actions autorisées en bac à sable, mesure les résultats et propose des ajustements. Les actions externes engageantes nécessitent validation humaine ; les envois, paiements et publications sont simulés par défaut. Un orchestrateur déterministe est acceptable et préférable si la mission est prévisible. Un agent superviseur n’est pas une exigence de technologie.

Preuves : objectif et mesure initiale, plan structuré, sorties des agents, journal d’exécution, résultat contrôlé, rapport d’écarts, test de refus et d’arrêt, architecture et feuille de route. Exemple fictif Kofi : atteindre une cible de demandes qualifiées ; veille sur sources fournies, agent communication préparant deux brouillons, agent commercial préparant les suivis, validation avant toute publication ou envoi.

## 7. Évaluation proposée
- Diagnostic initial non noté : projet, aisance numérique, compréhension des briques.
- Chaque journée : preuve minimale, mini-quiz, exercice d’explication, revue avec grille N0–N3.
- Projet final : architecture et processus 20 %, données et intégration 15 %, agents 20 %, orchestration 15 %, pilotage 20 %, justification/transfert 10 %. Chaque dimension est évaluée de 0 à 3 puis pondérée.
- Seuil interne proposé : 70/100, aucune dimension à 0, et validation de tous les critères de sécurité critiques (secrets, permissions, action sensible, arrêt, données autorisées). Une défaillance critique impose correction et nouvelle évaluation, indépendamment du score.
- Transfert : modifier une règle métier ou une source de données inconnue à l’avance, vérifier la nouvelle sortie et expliquer l’impact. Le formateur peut poser des questions mais ne réalise pas la tâche.
- Démonstration finale : projet et preuves, distinction explicite entre fonctionnement testé, simulation et mise en production. Prévoir deux salles avec deux animateurs si 12 participants et créneau de 45 minutes ; sinon répartir les évaluations sur les intersessions et le suivi.
- Suivi 30 jours : remédiation ciblée, extension choisie, vérification d’un second scénario et passage progressif au réel après revue de risques.

## 8. Faisabilité et limites
Les 36 compétences ne sont pas 36 laboratoires indépendants : plusieurs preuves sont mutualisées dans le même projet. Les cibles et seuils sont des choix de conception à calibrer sur une cohorte pilote. Prévoir environnement de démonstration prêt à l’emploi, données fictives, comptes vérifiés avant J1, chemins de secours et modèles de contrats d’outils. Les intégrations de paiement réel, déploiements complexes, architectures multi-agents avancées et MCP personnalisé complet relèvent des extensions si le temps manque. Ne pas confondre autonomie démontrée en simulation et robustesse de production.

## 9. Dispositif transversal — Bâtisseur IA Skills (J2 à J6)
Le kit de cinq skills méthodologiques téléchargeables matérialise les méthodes du référentiel. J1 apprend à comprendre, installer et créer une skill simple ; J2–J6 utilisent des skills fournies, inspectables, modifiables et réutilisables. Chaque skill guide un entretien adaptatif, recueille les faits, signale les inconnues et contradictions, propose des choix motivés, demande validation et produit un livrable lisible et un état structuré versionné pour la suivante. Elle ne remplace ni la compréhension ni la validation du participant et ne déclare jamais un test réussi sans preuve.

Chaîne : fiche projet J1 → cartographie et architecture J2 → ressources et intégrations J3 → contrat d’agent et preuves J4 → orchestration J5 → cycle opérationnel J6. Les décisions restent traçables par identifiant ; une modification amont signale les livrables aval à réviser. Les données privées restent dans l’environnement choisi par l’apprenant ; aucune remontée automatique vers Bâtisseur IA. Par défaut, aucune action externe, aucun secret dans les exports, exécution en environnement de test et validation explicite des opérations engageantes.

Les preuves de compétence restent celles des domaines A–G : le participant explique et justifie le résultat, vérifie les hypothèses, modifie une règle et démontre l’effet. L’utilisation d’une skill n’est pas en elle-même une preuve de maîtrise. Le kit est un moyen de mutualiser les démarches et de rendre les 30 heures plus réalisables. Les cinq packages, leurs contrats d’échange, leurs tests et le parcours de téléchargement feront l’objet de l’étape ateliers et intégration ; aucune disponibilité publique n’est présumée.

## 10. Traçabilité et suite
Base documentaire : content/library/programme-batisseur-ia.md (27/11/2026), supports batisseur-ia-j1.md à j6.md et fiches-reflexes-batisseur-ia.md ; audit éditorial et pédagogique du 8/12/2026. La matrice constitue une proposition nouvelle, non une transcription du programme existant. Les PowerPoint n’ont pas encore été audités visuellement ; aucun support existant n’est remplacé par ce document.
Prochaine étape : reconstruire le programme directeur, minuter chaque journée, attribuer chaque compétence à une activité et une preuve, arbitrer socle et extensions. Puis concevoir les ateliers, les supports et les évaluations détaillées.
