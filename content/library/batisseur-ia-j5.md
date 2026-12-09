---
title: Bâtisseur IA · J5 · Orchestration et automatisation
category: ia-formateur
audience: internal
updated: 2026-12-09
deck: Batisseur-IA-J5.pptx
summary: Support V2 révisé : spécialisation, contrats de transfert, modèles d’orchestration, reprise, idempotence et diagnostic avec la skill J5.
---

Version pilote V2. 300 minutes hors pause. Support formateur synchronisé avec le PowerPoint V2 ; validation en cohorte encore requise.

## Préparation et périmètre
J2–J4 de conception validés et preuve de l'appel d'outil J4 ; si preuve manquante, reprendre sur la référence sans attribuer la compétence.
Socle obligatoire : un processus et un jeu de données de test ; extensions et intégrations réelles hors créneau si le socle n'est pas démontré. Voir [protocole commun](/admin/bibliotheque/ia-v2-protocole-pedagogique). Les sections de cas corrigés et de remédiation sont des aides intégrées aux créneaux existants, pas des heures supplémentaires.

## Séquençage directeur
| Journée | Séquences | Compétences | Preuves |
| --- | --- | --- | --- |
| J5 — Orchestration et automatisation | 45 spécialisation et contrats ; 40 modèles d'orchestration, reprise et doublons ; 35 démonstration de la skill J5 ; 125 coordination de deux agents ; 25 diagnostic ; 30 revue croisée | E1–E5, G2–G4 | Deux agents coordonnés, transfert structuré, échec intermédiaire, répétition sans double effet |

## Compétences et preuves

Orchestrer les agents et les processus (J5)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| E1 | Spécialiser les agents selon les responsabilités métier | Définir deux missions, ressources, contrats d’entrée/sortie et limites complémentaires. | N2 |
| E2 | Choisir un modèle d’orchestration | Comparer séquentiel, parallèle, conditionnel et superviseur ; justifier le modèle retenu. | N1 |
| E3 | Coordonner deux agents via un état ou un contrat partagé | Démontrer un transfert structuré et la validation de la sortie avant la prochaine action. | N2 |
| E4 | Gérer dépendances, erreurs, doublons et reprise | Tester un échec intermédiaire et une répétition sans double effet sur un outil de test. | N2 |
| E5 | Diagnostiquer et maintenir une automatisation | Identifier la cause d’une panne à partir de traces, corriger et rejouer le test. | N2 |


## Cours approfondi — 85 min
### Spécialisation et contrats (45 min)
- 15 min : découper par responsabilité, non par quantité d'agents. Kofi : qualification puis rédaction ; support : tri puis réponse sourcée. Identifier les ressources communes et les droits différents.
- 15 min : définir le contrat de transfert : identifiant de demande, version, qualification, provenance et état. Le destinataire vérifie les champs et refuse une sortie incomplète.
- 15 min : état partagé et responsabilités. Un seul propriétaire par transition ; distinguer données métier et journal d'exécution. Montrer une file d'attente et une étape de validation humaine.
### Orchestration, reprise et doublons (40 min)
- 15 min : comparer séquentiel (dépendances), parallèle (indépendance puis agrégation), conditionnel (branches), superviseur (délégation adaptative). Faire justifier le modèle le plus simple sur deux scénarios.
- 15 min : échec, délai, reprise bornée, identifiant d'exécution et clé d'idempotence. Une clé seule ne garantit pas l'idempotence : l'outil doit contrôler et enregistrer l'effet. Ne jamais réessayer aveuglément une action externe incertaine.
- 10 min : journaliser transition, entrée/sortie, état, résultat et erreur ; minimiser les données sensibles. Escalader après la limite.

### Cas corrigé : contrat de transfert
A-001 produit request_id, statut qualified, menu_id, montant et provenance. A-002 ne reçoit la mission de rédaction que si le contrôleur valide ce contrat. La clé request_id empêche la création d'un second brouillon dans le bac à sable mono-utilisateur. Dans un service concurrent, une contrainte d'unicité transactionnelle serait nécessaire. Un échec de qualification n'est pas une autorisation de rédiger.
### Lecture d'une trace
received → qualified → handoff_validated → draft_created → awaiting_approval. Si handoff_invalid, aucune écriture. Si la même demande revient, retrouver le brouillon existant sans double effet. Un rôle simulé n'est pas un agent déployé : E3 exige un transfert réel entre deux rôles IA ou agents exécutés et observés.

### Reprendre après un délai sans répéter l’effet
Après une expiration, l’enregistrement peut avoir réussi. Faire rechercher D-001 dans le registre de brouillons avec son identifiant de demande. Si B-D-001 existe, reprendre après l’écriture. Si l’état est incertain, suspendre et escalader. Le registre métier informe la reprise et le journal situe l’échec. Comparer un transfert nominal et un transfert sans identifiant. Vérifier qu’un rejeu du nominal conserve un seul brouillon. La preuve de transfert E3 exige la trace de deux rôles IA exécutés.

## Démonstration — 35 min
Relire les contrats et sélectionner deux rôles (5 min). Utiliser la skill J5 pour définir le transfert et le graphe (10 min). Exécuter une chaîne locale avec une sortie validée (10 min), puis injecter une sortie incomplète et répéter la même demande (10 min). Comparer les traces ; un brouillon ne constitue pas un message envoyé.

## Atelier guidé

**Architecte d’orchestration**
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


## Diagnostic — 25 min
Donner au participant une trace fictive : qualification valide, transfert sans identifiant, écriture refusée. Identifier le premier échec (5 min), corriger le contrat ou la validation (10 min), rejouer le scénario et vérifier l'absence de doublon (10 min). Si les outils manquent, analyser la trace sans revendiquer de test réel.

## Revue croisée — 30 min
E1 : responsabilités distinctes ; E2 : modèle justifié ; E3 : transfert validé observé ; E4 : échec et répétition sans double effet ; E5 : correction et rejeu ; G2–G4 : limites, journal et refus. Un binôme modifie un champ requis ; l'autre doit diagnostiquer et expliquer la correction.

## Revue et remédiation
Demander une preuve observable, une justification et une modification de règle. Noter N0 à N3 selon le référentiel ; un résultat généré sans explication n’est pas une preuve. Les essais non réalisés restent non démontrés. Si blocage, reprendre sur données fictives et reporter les extensions. Aucun envoi, paiement ou changement de droits réel.

## Travail intersession
Sauvegarder les livrables, les révisions et les preuves ; corriger les points ouverts bloquants avant la journée suivante. Transmettre dossier-j5.md et j5.json.
