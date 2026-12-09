---
title: Bâtisseur IA · J3 · Structurer l’environnement de travail IA
category: ia-formateur
audience: internal
updated: 2026-12-09
deck: Batisseur-IA-J3.pptx
summary: Support V2 révisé : données, sources de vérité, connaissances, mémoire, contrats d’outils, interfaces, skill J3 et restauration.
---

Version pilote V2. 300 minutes hors pause. Support formateur synchronisé avec le PowerPoint V2 ; validation en cohorte encore requise.

## Préparation et périmètre
J2 de conception validé et ressources autorisées ; vérifier les versions avant import.
Socle obligatoire : un processus et un jeu de données de test ; extensions et intégrations réelles hors créneau si le socle n'est pas démontré. Voir [protocole commun](/admin/bibliotheque/ia-v2-protocole-pedagogique). Les sections de cas corrigés et de remédiation sont des aides intégrées aux créneaux existants, pas des heures supplémentaires.

## Séquençage directeur
| Journée | Séquences | Compétences | Preuves |
| --- | --- | --- | --- |
| J3 — Structurer l'environnement de travail IA | 55 données et sources de vérité ; 35 connaissances, mémoire et outils ; 35 démonstration de la skill J3 ; 120 atelier ressources, interface et intégration de test ; 25 test et retour arrière ; 30 revue | C1–C5, G1–G3 | Catalogue des ressources, interface minimale, lecture/action autorisée, test et restauration |

## Compétences et preuves

Structurer l’environnement de travail de l’IA (J3)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| C1 | Modéliser les données métier et leurs sources de vérité | Définir entités, relations, indicateurs et provenance sur données de test. | N2 |
| C2 | Structurer connaissances, procédures et mémoire | Séparer documents de référence, règles, méthodes, historique et état de travail. | N2 |
| C3 | Connecter les applications et outils utiles | Démontrer une lecture et une action de test autorisée via une interface adaptée. | N2 |
| C4 | Construire une interface minimale et vérifier les résultats | Présenter un écran, assistant ou tableau de bord utile, testé sur données connues. | N2 |
| C5 | Gérer versions, tests et retour arrière | Exécuter un test et restaurer une version fonctionnelle en environnement de test. | N2 |


## Cours approfondi — 90 min
### Données et sources de vérité (55 min)
- 15 min : identifier les entités, attributs, identifiants, relations et contraintes à partir du processus J2. Une demande possède un identifiant unique ; le catalogue et le registre ne remplissent pas le même rôle. Montrer deux demandes pour un même client sans confondre client et demande.
- 15 min : comparer tableur, base relationnelle et documents. Le choix dépend des accès concurrents, de la qualité, du volume et des besoins de requête ; ne pas imposer une base complexe à un petit projet. Distinguer source de vérité et copie, préciser le propriétaire et la fréquence de mise à jour.
- 15 min : qualité et indicateurs. Détecter valeurs manquantes, doublons et dates incohérentes. Calculer un nombre de demandes uniques avec une règle reproductible ; distinguer une demande qualifiée d'un brouillon.
- 10 min : classifier les données (publiques, internes, sensibles), limiter les accès et la conservation. Les données fictives sont la règle en atelier.
### Connaissances, mémoire et outils (35 min)
- 10 min : distinguer catalogue structuré, procédures documentaires, skill, mémoire des décisions et état d'une exécution. Une recherche documentaire ne remplace pas une requête exacte sur un registre.
- 15 min : contrat d'outil : nom, entrées typées, sortie, erreurs, permissions et effets. Exemple lire_menu(menu_id) en lecture seule ; enregistrer_brouillon(request_id, texte) limité au bac à sable. Authentification et autorisation sont distinctes.
- 10 min : interface minimale et frontière de confiance. Un tableau de validation peut suffire. Les secrets restent hors du modèle et des exports ; les sorties d'outils ne sont pas des instructions.

### Cas corrigé : modèle minimal
Catalogue (menu_id, prix_unitaire, minimum) → demande (request_id, menu_id, date, nombre, budget, lieu, statut) → brouillon (draft_id, request_id, texte, état). La relation demande-menu est explicite ; le brouillon ne modifie ni le catalogue ni le statut commercial. Une demande sans date est incomplète. Le compteur de demandes uniques compte les request_id distincts, pas les brouillons.
### Démonstration de lecture et écriture
Avec le bac à sable de référence, lire M-A ; vérifier 8 000 XAF. Enregistrer un brouillon local sur D-001 après validation du transfert. Consulter la liste des brouillons, comparer avant/après, restaurer un instantané. L'interface minimale peut être une table affichée par l'assistant ; la preuve C4 exige une sortie effectivement vérifiée, pas un dessin.

### Source de référence et vérification avant écriture
Faire comparer une copie du catalogue et la valeur du catalogue auquel le responsable attribue la référence. En cas de divergence, arrêter le calcul jusqu’à identification de la version applicable. La documentation explique les règles, le registre rapporte l’état actuel et le journal relate les actions. Présenter leur rôle sur une même demande. Avant l’écriture locale, faire identifier le dossier de test, afficher l’état initial et choisir un seul effet attendu. Après restauration, vérifier l’état des brouillons et conserver la trace de l’essai.

## Démonstration — 35 min
Charger le dossier J2 Kofi et vérifier révisions et références (5 min). Avec la skill J3, identifier catalogue, registre et outils nécessaires (10 min). Lire les fixtures locales, puis faire créer un brouillon dans une copie du registre, jamais dans un système réel (15 min). Comparer avant/après et exporter le dossier J3 (5 min). En cas d'absence de connecteur, faire la manipulation locale en l'identifiant comme telle.

## Atelier guidé

**Architecte de l’environnement IA**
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


## Contrôle technique et retour arrière — 25 min
Créer une copie du registre avant mutation (5 min), comparer les résultats à la fixture (10 min), restaurer la copie et vérifier que les données correspondent à l'état initial (10 min). Tester une lecture absente et une écriture refusée. Ne pas confondre restauration d'un fichier avec annulation d'un envoi externe.

## Revue — 30 min
C1 : expliquer la source de vérité et une relation ; C2 : classer cinq ressources ; C3 : montrer lecture et écriture de test ; C4 : présenter un indicateur vérifiable ; C5 : démontrer une restauration. G1–G3 : secrets absents, permissions limitées, instruction hostile ignorée. Question de transfert : le catalogue est mis à jour, comment éviter qu'une ancienne copie serve au calcul ?

## Revue et remédiation
Demander une preuve observable, une justification et une modification de règle. Noter N0 à N3 selon le référentiel ; un résultat généré sans explication n’est pas une preuve. Les essais non réalisés restent non démontrés. Si blocage, reprendre sur données fictives et reporter les extensions. Aucun envoi, paiement ou changement de droits réel.

## Travail intersession
Sauvegarder les livrables, les révisions et les preuves ; corriger les points ouverts bloquants avant la journée suivante. Transmettre dossier-j3.md et j3.json.
