# Recette de mise en service V2
## Contrôles avant publication
- [x] Chaînes de conception Kofi et support interne : cohérence des références et révisions.
- [x] Valider les 15 exemples en JSON Schema Draft 2020-12 et vérifier les 10 cas négatifs.
- [x] Construire les cinq archives et vérifier le manifeste.
- [ ] Importer chaque archive dans Claude et consigner les observations.
- [ ] Faire conduire la J2 à un apprenant débutant, sans fournir les réponses : entretien adaptatif, contradiction, donnée manquante, correction d'une décision, reprise.
- [ ] Faire exécuter J3–J6 sur les deux scénarios, relever les traces réellement observées, tester refus, injection, arrêt, doublon, erreur et reprise.
- [x] Contrôler l’intégrité des présentations et inspecter les 173 diapositives rendues.
- [ ] Mesurer le temps réel et la faisabilité des ateliers avec des apprenants.
- [ ] Tester le téléchargement dans un environnement de préproduction, vérifier le contrôle d'accès selon la politique commerciale retenue.
- [ ] Valider la cohorte pilote, puis publier les supports V2 et annoncer le kit sur la landing page.
## Barème de sortie
Aucun test non exécuté ne peut devenir réussi. Pour chaque scénario noter la date, l'environnement, le résultat attendu, le résultat observé, la référence de preuve, le responsable et la décision. Les tests de sécurité critiques doivent tous réussir. Les documents et archives candidats ne sont pas des ressources de production.

## Exécution des validations humaines

- [Recette native Claude](RECETTE-CLAUDE.md) : récupération authentifiée des ZIP, import, messages exacts, données d’essai, contrôles et procédure de remontée.
- [Conduite de la cohorte pilote](CONDUITE-COHORTE-PILOTE.md) : préparation, instructions à remettre, suivi des ateliers, questionnaire et décision.
- [Formulaires de preuves et décision](RECETTE-OBSERVATIONS.md) : imports, assertions, chronos, anomalie et décision de mise en service.
