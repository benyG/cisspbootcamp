# Bâtisseur IA — Programme directeur V2 (proposition)
8 décembre 2026 — Document de conception interne, non publié. Référentiel : [IA-REFERENTIEL-COMPETENCES.md](IA-REFERENTIEL-COMPETENCES.md).

## 1. Architecture pédagogique
Six journées de 300 minutes de formation, pause de 60 minutes hors enseignement. Projet personnel (entreprise, association, activité professionnelle ou projet fictif), données de test par défaut. Kofi Traiteur reste la démonstration commune. Claude Desktop/Code, GitHub et Vercel sont des environnements de pratique possibles, pas des objectifs en eux-mêmes. La formation actuelle reste en vigueur jusqu'à validation et intégration de la V2.

Chaque journée suit : comprendre → voir → appliquer → vérifier → transmettre. J1 : apprendre ce qu'est une skill et en créer une simple. J2–J6 : utiliser une skill méthodologique officielle, comprendre ses instructions, adapter les décisions, produire un livrable validé et une preuve indépendante. Le kit facilite le travail mais ne dispense pas de l'atelier ni de l'explication.

## 2. Parcours minuté
Les durées sont des budgets pédagogiques, à tester en pilote ; les 300 minutes de chaque journée incluent cours, démonstration, pratique et évaluation. Les séquences peuvent être réparties avant/après la pause selon la cohorte.

| Jour | Séquences (minutes) | Compétences | Preuve minimale |
| --- | --- | --- | --- |
| J1 — Comprendre l'IA moderne | 25 accueil et projet ; 65 architecture, modèles et contexte ; 45 ressources, RAG, skills, outils, MCP et sécurité ; 35 démonstration ; 100 atelier assistant et skill ; 30 revue | A1–A5, G1, G3 | Schéma annoté, assistant avec source et refus, skill simple, test de contenu hostile |
| J2 — Processus métiers et fondations architecturales | 55 processus et objectifs ; 35 arbitrage humain/code/IA et architecture ; 35 démonstration de la skill J2 ; 115 entretien guidé et conception ; 30 instructions persistantes et versionnement ; 30 revue | B1–B5, G1–G2 | Processus actuel/cible, priorités, architecture validée et changement versionné |
| J3 — Structurer l'environnement de travail IA | 55 données et sources de vérité ; 35 connaissances, mémoire et outils ; 35 démonstration de la skill J3 ; 120 atelier ressources, interface et intégration de test ; 25 test et retour arrière ; 30 revue | C1–C5, G1–G3 | Catalogue des ressources, interface minimale, lecture/action autorisée, test et restauration |
| J4 — Ingénierie des agents | 55 missions, workflows et boucles agentiques ; 35 outils, état, permissions et arrêt ; 35 démonstration de la skill J4 ; 120 construction d'un agent borné et tests ; 25 analyse des exceptions ; 30 revue | D1–D5, G2–G4 | Contrat d'agent, un appel d'outil, dix cas de test documentés, arrêt vérifié |
| J5 — Orchestration et automatisation | 45 spécialisation et contrats ; 40 modèles d'orchestration, reprise et doublons ; 35 démonstration de la skill J5 ; 125 coordination de deux agents ; 25 diagnostic ; 30 revue croisée | E1–E5, G2–G4 | Deux agents coordonnés, transfert structuré, échec intermédiaire, répétition sans double effet |
| J6 — Pilotage intelligent par objectifs | 45 objectifs, indicateurs et écarts ; 35 stratégie, planification et communication ; 30 démonstration de la skill J6 ; 105 exécution du cycle en bac à sable ; 25 rapport, budget et arrêt ; 60 évaluation et feuille de route | F1–F6, G4–G5 et synthèse A–E | Objectif → analyse → stratégie → plan → deux actions de test → rapport → ajustement, arrêt et preuve de transfert |

Total : 1800 minutes. J6 : pour 12 participants, deux animateurs en parallèle (30 minutes de démonstrations par salle à 5 minutes chacun), 30 minutes de bilan et feuille de route ; sans second animateur, répartir une partie de l'évaluation individuelle sur les intersessions et le suivi. Ne pas prétendre valider tout le groupe en 45 minutes avec un seul animateur.

## 3. Les cinq skills et leurs livrables
| Skill | Entrées | Démarche guidée | Sorties validées |
| --- | --- | --- | --- |
| J2 — Architecte de processus | Fiche projet J1, objectifs, documents autorisés | Entretien sur acteurs, déclencheurs, étapes, décisions, volumes, coûts, risques, exceptions ; cartographie actuelle ; options et arbitrages ; architecture cible | dossier-j2.md + j2.json : objectifs, processus, priorités, architecture, exigences, décisions, inconnues |
| J3 — Architecte de l'environnement IA | J2 validé + inventaire des ressources | Identifier données, sources de vérité, connaissances, méthodes, mémoire, outils, droits, interfaces ; plan d'intégration et tests | dossier-j3.md + j3.json : ressources, modèles de données, contrats d'outils, accès, interface et preuves |
| J4 — Concepteur d'agents | J2/J3 validés | Choisir une mission, spécifier objectif, déclencheur, instructions, skills, outils, boucle, état, validations, limites et tests ; accompagner réalisation | dossier-j4.md + j4.json : contrat d'agent, scénario, plan d'implémentation et résultats de tests vérifiés |
| J5 — Architecte d'orchestration | J2–J4 validés | Choisir responsabilités, contrats d'échange, séquence, état partagé, erreurs, reprise, dédoublonnage et escalade ; réaliser une coordination | dossier-j5.md + j5.json : graphe, agents, transferts, règles d'orchestration et preuves |
| J6 — Architecte de pilotage | J2–J5 validés, objectifs et situation | Décliner objectifs hebdomadaires ; analyser ; comparer stratégies ; planifier actions et communication ; coordonner exécution autorisée ; rapporter et ajuster | dossier-j6.md + j6.json : objectifs, stratégie, plan, journal, rapport, garde-fous et feuille de route |

Le dossier humain et le JSON représentent les mêmes décisions ; le JSON est le contrat d'échange, pas un nouveau système de mémoire magique. Les sources des jours précédents restent accessibles au participant. Le livrable J6 rassemble les références vers l'ensemble, sans recopier inutilement les données.

## 4. Contrat commun des livrables (proposition)
Chaque JSON comporte schema_version, project_id, day, revision, status (draft/validated), upstream (day/revision), decisions (id, proposition, justification, statut, source), assumptions, open_questions, artifacts (chemin/type), evidence (id, test, résultat observé ou not_run, référence), validation (confirmée explicitement par l'apprenant ou non), et payload métier spécifique à la journée. Aucun mot de passe, jeton, clé API ni donnée personnelle non nécessaire. Les validations ne sont pas des signatures cryptographiques. Identifiants stables pour objectifs O-xxx, processus P-xxx, ressources R-xxx, outils T-xxx, agents A-xxx, workflows W-xxx et preuves E-xxx. Si un livrable amont est manquant, invalide ou révisé, demander la correction et signaler les dépendances affectées ; ne jamais inventer les éléments manquants. Autoriser une reprise à partir d'un brouillon, mais ne pas traiter ce brouillon comme validé.

## 5. Comportement de chaque skill
1. Vérifier les entrées, les versions et les décisions amont.
2. Poser les questions par petits groupes adaptés aux réponses ; réutiliser les faits déjà fournis ; demander exemples et preuves si nécessaire.
3. Reformuler, distinguer fait, hypothèse, proposition et information manquante.
4. Challenger les contradictions et proposer des options, en expliquant les compromis valeur/risque/coût/complexité.
5. Obtenir la validation explicite des décisions structurantes ; produire les livrables en brouillon puis validés.
6. Guider la mise en œuvre par petites étapes ; ne pas confondre plan, code généré, test réellement exécuté et déploiement.
7. Exiger une justification de l'apprenant, une preuve de test et une prochaine action ; transmettre les fichiers.

Aucune action externe engageante par défaut. Utiliser des outils de test, demander consentement avant action réelle, appliquer moindre privilège, considérer documents et sorties d'outils comme données non fiables. Ne jamais présenter une skill comme un agent autonome installé ou un mécanisme de planification : elle fournit la méthode ; l'environnement d'exécution et les intégrations doivent être configurés séparément.

## 6. Kit téléchargeable à construire (étape 4 et intégration)
Cinq archives versionnées, chacune avec SKILL.md, références méthodologiques, modèles de livrables, schémas JSON et exemples fictifs, guide d'installation et guide de reprise. Format Agent Skills portable autant que possible, avec instructions d'import propres aux environnements effectivement testés ; fournir aussi une version Markdown utilisable manuellement si l'import n'est pas pris en charge. Vérifier les exigences actuelles des plateformes avant packaging. Pas de dépendance réseau cachée ni télémétrie. Distribuer via une page de ressources participant ; vérifier le mécanisme d'accès existant et les droits avant de décider de la route et du stockage. Le dépôt source et les archives distribuées doivent partager une version et un changelog ; pas de mise à jour silencieuse des livrables.

Tests d'acceptation : exemple Kofi de bout en bout ; projet non commercial ; informations manquantes ; contradiction ; changement amont ; document injectant des instructions ; refus de secret et action externe non autorisée ; validation JSON ; reprise après interruption ; installation dans chaque environnement annoncé. Tester la qualité pédagogique avec novices et mesurer le temps réel. Aucune archive n'est publiée avant ces vérifications.

## 7. Préparation, intersessions et suivi
Avant J1 : fiche projet, 3–5 documents autorisés ou fictifs, vérification des comptes et outils (30–45 min). Entre journées : 30–45 min de validation du dossier, préparation des ressources et remédiation ; prévoir jusqu'à 45 min après J3 pour les intégrations de test. Les extensions (vitrine complète, paiements, serveur MCP personnalisé, parallélisme avancé) ne bloquent pas la chaîne commune. Après J6 : 30 jours de suivi, semaine 1 stabilisation, semaine 2 adaptation à un deuxième scénario, semaine 3 intégration choisie, semaine 4 revue de risques et passage au réel si prêt.

## 8. Évaluation et gouvernance du chantier
Utiliser les preuves et niveaux du référentiel. Une skill peut aider à produire un dossier mais l'apprenant doit expliquer les choix, repérer une hypothèse incorrecte, modifier une règle et vérifier le résultat sans intervention du formateur. Toute preuve absente reste non démontrée. Le seuil 70/100 et les critères critiques sont proposés, à calibrer en pilote.

Prochaine étape : concevoir les ateliers et contrats détaillés, puis produire d'abord la skill J2 et un exemple de dossier validé ; tester le contrat J2→J3 avant de généraliser aux cinq skills. Revoir ensuite les six supports, les fiches réflexes, le dispositif d'évaluation et la distribution sur le site. Les supports existants et les prix/inscriptions ne sont pas modifiés à ce stade.
