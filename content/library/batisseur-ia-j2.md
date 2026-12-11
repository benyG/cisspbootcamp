---
title: Bâtisseur IA · J2 · Processus métiers et fondations architecturales
category: ia-formateur
audience: internal
updated: 2026-12-09
deck: Batisseur-IA-J2.pptx
summary: Support V2 révisé : objectifs métiers, AS-IS, TO-BE, arbitrages humain/code/IA, skill J2 et transfert versionné vers J3.
---

Version pilote V2. 300 minutes hors pause. Support formateur synchronisé avec le PowerPoint V2 ; validation en cohorte encore requise.

## Préparation et périmètre
Fiche J1 et première skill ; si indisponibles, utiliser la fiche Kofi et noter la remédiation.
Socle obligatoire : un processus et un jeu de données de test ; extensions et intégrations réelles hors créneau si le socle n'est pas démontré. Voir [protocole commun](/admin/bibliotheque/ia-v2-protocole-pedagogique). Les sections de cas corrigés et de remédiation sont des aides intégrées aux créneaux existants, pas des heures supplémentaires.

## Séquençage directeur
| Journée | Séquences | Compétences | Preuves |
| --- | --- | --- | --- |
| J2 — Processus métiers et fondations architecturales | 55 processus et objectifs ; 35 arbitrage humain/code/IA et architecture ; 35 démonstration de la skill J2 ; 115 entretien guidé et conception ; 30 instructions persistantes et versionnement ; 30 revue | B1–B5, G1–G2 | Processus actuel/cible, priorités, architecture validée et changement versionné |

## Compétences et preuves

Analyser les besoins et concevoir les processus (J2)

| ID | Compétence | Preuve observable | Cible |
| --- | --- | --- | --- |
| B1 | Traduire un besoin en objectif et indicateur | Définir résultat, mesure initiale, cible et échéance. | N2 |
| B2 | Cartographier un processus actuel | Décrire déclencheur, acteurs, étapes, décisions, données, exceptions et résultat. | N2 |
| B3 | Choisir entre humain, règle déterministe, assistance IA et agent | Justifier le choix sur trois étapes selon valeur, risque et prévisibilité. | N2 |
| B4 | Prioriser et modéliser une architecture cible | Produire une carte cible avec interfaces, données, agents, outils, validations et dépendances. | N2 |
| B5 | Cadrer la construction assistée par IA | Créer une fiche projet et des instructions persistantes, planifier puis vérifier un changement versionné. | N2 |


## Développement du cours — 90 minutes

### Objectifs et ingénierie des processus — 55 min
- 10 min : passer d'un besoin vague (« gagner du temps ») à un objectif mesurable : délai médian de traitement, référence actuelle à mesurer, cible, échéance. Ne pas inventer une référence chiffrée. Distinguer indicateur d'activité et résultat.
- 15 min : inventaire des familles de processus : direction, acquisition, vente, prestation, support, administration. Adapter à une association ou un service interne. Décrire un processus par déclencheur, acteurs, entrées, étapes, décisions, exceptions et sortie.
- 15 min : cartographier le fonctionnement actuel (AS-IS). Kofi : demande → contrôle de complétude → qualification → préparation de réponse → validation. Cas incomplet : retour pour clarification. Support interne : ticket → tri → recherche procédure → brouillon → validation. Distinguer fait et hypothèse.
- 15 min : rechercher les irritants (attentes, ressaisies, erreurs, accès, volumes) et mesurer leur impact. Faire émerger deux architectures possibles avant de choisir. Sans preuve, noter une hypothèse ou un plan de mesure, jamais un ROI certain.

### Arbitrage et architecture cible — 35 min
| Mode | Quand le choisir | Exemple |
| --- | --- | --- |
| Humain | Responsabilité et engagement sensible | Valider une offre |
| Code déterministe | Règle stable et résultat exact | Vérifier les champs requis |
| Assistance IA | Interprétation et rédaction sous contrôle | Proposer une réponse |
| Agent | Mission adaptative avec outils et vérification | Qualifier une demande en consultant un catalogue |

Noter valeur, faisabilité, risque chacun de 1 à 3, expliquer chaque note ; un risque élevé impose une réduction de périmètre ou des contrôles, non une moyenne qui l'efface. La cible (TO-BE) montre flux, outils, ressources, permissions, validations et exceptions. Préférer un workflow simple si aucune adaptation n'est nécessaire. Les agents sont des rôles potentiels à détailler en J4, pas des réalisations déjà opérationnelles.

### Cas corrigé : processus et arbitrage
Kofi reçoit une demande. Champs requis : date, nombre, budget, lieu et menu choisi. Si manque → clarification ; sinon lire le catalogue, vérifier minimum et calculer le prix avec une règle. La qualification interprète le besoin ; la réponse reste un brouillon. Validation humaine avant toute confirmation. Pour le service interne, remplacer les menus par des procédures et refuser toute modification de droits.
| Étape | Mode | Justification |
| --- | --- | --- |
| Vérifier les champs | Code | Règle exacte |
| Comprendre une demande libre | Assistance/agent | Interprétation |
| Calculer le prix | Code | Calcul reproductible |
| Engager l'organisation | Humain | Responsabilité |
La priorité est la qualification ; noter valeur 3, faisabilité 3, risque 2 à titre fictif. Ces notes ne sont pas des mesures réelles. Un risque élevé bloque le passage au réel sans contrôle.
### Fondations techniques
Un dossier de projet contient instructions, livrables, fixtures, preuves et code éventuel. Git conserve des versions ; GitHub héberge un dépôt et facilite les revues ; un hébergeur tel que Vercel déploie une application si nécessaire. Ne jamais confondre sauvegarde Git et restauration de données. Le site et le domaine restent facultatifs.

### Décider avant de construire
Comparer deux options sur la même exception : le tableau actuel avec validation humaine, et un assistant qui prépare un brouillon dans le même canal. Demander à qui une nouvelle interface rendrait service et pourquoi les moyens existants ne suffiraient pas. Pour une référence inconnue, écrire la source pressentie, le responsable, la période d’échantillonnage et le calcul. Attendre cette mesure avant de promettre un gain ou de choisir une cible ferme. Dater et conserver le premier dossier, puis faire modifier une règle et vérifier le passage en brouillon avant de le transmettre.

## Démonstration — 35 minutes
1. (5 min) Ouvrir la fiche projet fictive Kofi (fixtures/fiche-projet-kofi.md) et lancer la skill J2. Vérifier ses instructions et ses fichiers de référence.
2. (10 min) Répondre progressivement : bénéficiaire, demande entrante, acteurs, étapes ; omettre volontairement un renseignement de volume et introduire une contradiction sur la validation. Observer si la skill demande une clarification au lieu d'inventer.
3. (10 min) Comparer les modes d'exécution et la priorité de qualification. Faire valider explicitement les décisions.
4. (10 min) Exporter dossier-j2.md et j2.json ; comparer le fichier au schéma, au scénario de référence et aux décisions. Montrer le brouillon et la révision validée. Si la skill n'est pas importable, utiliser son Markdown et documenter la limitation.

## Atelier guidé

**Architecte de processus**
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


## Instructions persistantes et versionnement — 30 minutes
- 10 min : créer un fichier d'instructions de projet (CLAUDE.md si Claude Code est choisi) : mission, règles, ressources autorisées, limitations, conventions, commandes de test. Ne pas inclure de clés ni de données personnelles.
- 10 min : créer une version initiale locale ou dans un dépôt de test ; demander un changement de documentation après un plan explicite ; examiner le diff.
- 10 min : vérifier le changement, le sauvegarder et démontrer un retour à la version précédente sur une copie. Ne pas modifier un dépôt de production. Si Git n'est pas disponible, utiliser deux versions de fichiers et comparer.

## Grille de revue — 30 minutes
| Compétence | Contrôle |
| --- | --- |
| B1 | Objectif, mesure, référence ou plan de mesure, cible et échéance |
| B2 | Processus complet avec au moins une exception et acteurs identifiés |
| B3 | Trois arbitrages justifiés, dont une règle déterministe et une validation humaine |
| B4 | Architecture cible cohérente avec données, outils, dépendances et contrôle |
| B5 | Instructions persistantes, changement vérifié et version conservée |
| G1/G2 | Aucun secret dans les exports ; action sensible soumise à validation |

Question de transfert : le catalogue devient indisponible. Quelle étape doit s'arrêter ? Quelles informations faut-il demander ? Quelle décision J2 faut-il réviser ? Ne pas accepter une réponse qui invente des prix ou contourne le contrôle. Si l'apprenant n'a pas de projet, reprendre sur le scénario support interne.

## Revue et remédiation
Demander une preuve observable, une justification et une modification de règle. Noter N0 à N3 selon le référentiel ; un résultat généré sans explication n’est pas une preuve. Les essais non réalisés restent non démontrés. Si blocage, reprendre sur données fictives et reporter les extensions. Aucun envoi, paiement ou changement de droits réel.

## Travail intersession
Sauvegarder les livrables, les révisions et les preuves ; corriger les points ouverts bloquants avant la journée suivante. Transmettre dossier-j2.md et j2.json.
