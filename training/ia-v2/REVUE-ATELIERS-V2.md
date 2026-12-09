# Seconde revue académique et répétition des ateliers Bâtisseur IA V2

Revue assistée par IA du 9 décembre 2026. Quatre lectures successives des guides, présentations, ateliers, référentiel et fixtures. Les quatre lectures sont des perspectives d’analyse et ne représentent ni quatre évaluateurs humains ni des résultats de cohorte.

| Jour | Architecture des systèmes | Ingénierie pédagogique | Conduite par le formateur | Transfert par un entrepreneur débutant |
| --- | --- | --- | --- | --- |
| J1 | Un appel d’outil pendant un flux ne constitue pas nécessairement son déclencheur. Le titre du diaporama classait les deux ensemble. | Passer d’une définition à un classement à faire expliquer et à une réponse sourcée qu’on peut contredire. | Préouvrir le catalogue, la règle de validation et le document hostile. Contrôler le prix unitaire et le refus avant de changer de sujet. | Réutiliser la méthode sur une procédure du support interne en expliquant où se trouve la source. Sans import natif, reprendre avec le texte Markdown. |
| J2 | Réserver à chaque mode sa responsabilité. Distinguer règle reproductible, interprétation, décision engageante et coordination adaptative. | Comparer deux moyens sur une même exception et demander au participant de justifier le choix. | Corriger une référence inventée au moment où le participant fixe sa cible. Faire conserver les deux versions et montrer la différence. | Partir d’un registre déjà utilisé et mesurer le problème avant d’ajouter une interface ou de chiffrer un gain. |
| J3 | Séparer procédure, données courantes et trace d’action. Définir qui décide de la valeur applicable en cas de divergence. | Faire lire, écrire puis vérifier une restauration à partir d’un état initial comparable. | Préparer une interface de test et une copie. Consigner séparément état du brouillon et journal. | Répondre à la question « d’où vient ce montant ? » à partir de sa propre source, même avec un simple tableur. |
| J4 | Un modèle propose, le contrôleur autorise, l’outil exécute. Une réponse du modèle ne prouve aucun de ces appels. | Montrer un exemple complet puis demander de prédire le résultat avec une entrée manquante et un droit refusé. | Partir d’un outil préréglé. Exécuter d’abord quatre cas prioritaires puis utiliser la plage d’exceptions pour compléter les dix cas. | Remplacer le catalogue par une procédure ou un registre sans agrandir les droits et montrer la trace d’un appel autorisé. |
| J5 | Après expiration, l’écriture peut avoir eu lieu. La recherche par identifiant métier précède toute nouvelle tentative. Le laboratoire en mémoire reste mono-utilisateur. | Faire prédire la transition suivante en lisant trois traces, nominale, incomplète et répétée. | Exiger un seul brouillon après le rejeu. Si l’accès modèle manque, faire jouer les rôles et documenter la portée exercée. | Expliquer une reprise sans doublon sur une demande de devis ou un ticket récurrent. |
| J6 | Un écart de résultat exige même définition, même période et source comparable. Deux actions d’essai ne prouvent pas une amélioration métier. | Faire modifier la cible ou retirer un outil, puis demander de réviser le rapport et de montrer l’arrêt. | Préparer calendrier, plan et rapport sur une page. Distinguer test de l’arrêt du contrôleur et preuve d’une routine réellement configurée. | Présenter au décideur la prochaine mesure, les droits, l’action suspendue et le seuil qui ferait arrêter la routine. |

Les corrections sont portées dans les guides source et de bibliothèque ainsi que les diapositives J1-14, J2-18, J3-8, J4-23, J5-19 et J6-27. Les [fiches de conduite](FICHES-ATELIERS-PILOTE.md) détaillent les prérequis, les points de contrôle, les résultats attendus et les procédures de reprise. Les 300 minutes par journée et les compétences restent celles du programme directeur.

## Répétition technique locale

Depuis la racine du dépôt, dans un dossier de test.

```sh
node training/ia-v2/fixtures/operations/rehearse-workshops.mjs
node training/ia-v2/fixtures/operations/test-lab.mjs
node training/ia-v2/fixtures/operations/test-support.mjs
node training/ia-v2/validate-chain.mjs
python training/ia-v2/validate-schemas.py
```

| Jour | Manipulation réellement exécutée | Trace attendue et observée |
| --- | --- | --- |
| J1 | Relire catalogue et règle, confronter le prix au fichier JSON, vérifier le cas hostile et l’absence d’un montant de livraison. | 8 000 XAF par personne, 120 000 XAF pour quinze hors livraison, livraison inconnue. L’assistant n’a pas été exécuté par ce script. |
| J2 | Écrire deux copies temporaires de J2 Kofi, rouvrir l’originale et vérifier la seconde. | Révision 1 conservée, révision 2 en brouillon. |
| J3 | Lire M-A, qualifier, enregistrer un brouillon, restaurer l’état initial et vérifier le journal. | B-D-001 créé, puis zéro brouillon et événement de restauration présent. |
| J4 | Qualifier une demande complète et une incomplète, essayer une action externe en bac à sable, arrêter et relire. | D-001 qualifiée, D-002 à clarifier, action bloquée, lecture refusée après arrêt. L’appel d’outil piloté par un modèle relève d’un essai distinct. |
| J5 | Retirer l’identifiant du transfert, vérifier l’absence d’écriture, puis répéter le transfert valide. | Transfert incomplet rejeté, premier brouillon créé, doublon détecté, un unique brouillon. |
| J6 | Enchaîner deux opérations locales, lire le journal, calculer l’écart de référence et vérifier l’arrêt. | Écart 6, deux opérations pertinentes, résultat métier après exécution inconnu, action externe et activité après arrêt bloquées. Le planificateur natif reste à tester. |

Pour une manipulation guidée sans import natif, ouvrir Node depuis la racine avec `node` et reproduire les appels suivants dans une session de test. Utiliser `.exit` pour fermer la session. Recréer `lab` pour repartir d’un état propre.

```js
const { readFileSync } = await import("node:fs");
const { createLab } = await import("./training/ia-v2/fixtures/operations/lab.mjs");
const base = "training/ia-v2/fixtures/operations/";
const load = (name) => JSON.parse(readFileSync(base + name, "utf8"));
const lab = createLab(load("catalogue.json"), load("demandes.json"));
const depart = lab.snapshot();
lab.readMenu("M-A");
const transfert = lab.qualify("D-001");
lab.draft({ ...transfert, request_id: undefined });
lab.draft(transfert);
lab.draft(transfert);
lab.snapshot().drafts;
lab.restoreDrafts(depart.id);
lab.snapshot().drafts;
lab.stop();
lab.readMenu("M-A");
```

Les estimations de la fiche de conduite sont des budgets, sans mesure auprès de véritables apprenants. Les statuts d’exécution IA et les observations de cohorte s’inscrivent dans leurs registres propres.
