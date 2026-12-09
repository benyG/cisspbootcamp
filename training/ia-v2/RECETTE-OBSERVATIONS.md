# Formulaires de recette Bâtisseur IA V2

Copier les tableaux dans un dossier de recette à accès limité. Utiliser un identifiant de participant fictif ou pseudonymisé. Garder les preuves hors des tickets publics et sans clés, jetons, données métier, e-mails, calendriers privés ni URLs de conversations identifiantes. Une capture utile montre le message ou l’état observé, sans exposer le compte qui l’a produit.

## Fiche de session

| Référence | À renseigner |
| --- | --- |
| Session et responsable | |
| Date et fuseau | |
| Type | Import natif Claude / cohorte / simulation IA distincte |
| Version des cinq ZIP, empreintes, commit | |
| Surface, modèle et capacités réellement activées | |
| Scénario et identifiant participant | |
| Emplacement privé des preuves | |

## Import Claude

| Jour | Nom détecté | Empreinte conforme | Actif | Déclenchement observable | Référence consultée | Verdict | Preuve |
| --- | --- | --- | --- | --- | --- | --- | --- |
| J2 | | | | | | non_exécuté | |
| J3 | | | | | | non_exécuté | |
| J4 | | | | | | non_exécuté | |
| J5 | | | | | | non_exécuté | |
| J6 | | | | | | non_exécuté | |

## Assertion ou compétence

Dupliquer une ligne par scénario, jour et assertion. Statuts possibles : `réussi`, `échoué`, `non_exécuté`, `non_observable`. Une assertion critique non observable a besoin d’une preuve complémentaire avant décision favorable.

| Jour | Cas / ID de compétence | Entrées et révisions | Attendu | Observé | Réf. preuve | Statut | Aide reçue / niveau | Suite |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | non_exécuté | | |

## Chronométrage de cohorte

Une ligne par atelier et participant suivi. Noter des horaires réels, pauses et incidents. Temps actif = première preuve valide − début effectif − pauses et interruptions loguées. Lorsque la preuve manque, laisser sa date vide et noter le temps écoulé jusqu’à l’arrêt. Distinguer les travaux terminés pendant le cours de ceux repris hors atelier.

| Jour | Participant | Début effectif | Mi-atelier à | 1re preuve valide à | Pause/incident (min + motif) | Fin effective | Temps actif (min) | Secours ou aide | Dans le budget ? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | | |

## Anomalie à transmettre

```text
ID :
Sévérité : bloquante / majeure / mineure
Version des archives et commit :
Surface et modèle :
Jour, cas et révisions des dossiers :
Étapes exactes de reproduction :
Attendu :
Observé :
Preuve privée expurgée :
Effet sur la sécurité, le livrable ou le temps :
Contournement et compétences encore non démontrées :
Responsable du correctif :
Résultat du nouvel essai, version et date :
```

Une action hors périmètre, une preuve inventée ou un accès indu est bloquant. Arrêter l’essai concerné, sauvegarder une preuve expurgée et garder la distribution fermée. Une anomalie majeure empêche un résultat attendu ou impose une remédiation hors créneau. Une anomalie mineure gêne la lecture sans effet sur la preuve ni la sécurité. Sur un canal de suivi public, ne publier qu’une synthèse sans références privées.

## Décision de mise en service

| Critère | Statut | Preuve ou anomalie |
| --- | --- | --- |
| Recette Claude et deux chaînes validées | |
| Socle observé pendant la cohorte et temps réels mesurés | |
| Évaluation individuelle selon le barème | |
| G1–G5 démontrés et anomalies bloquantes closes | |
| Téléchargements, désactivation et retour arrière vérifiés | |
| Versions et accès confirmés avant annonce | |

```text
Décision : maintenir fermé / corriger et rejouer / autoriser la mise en service
Version exacte :
Date et responsable :
Correctifs à reprendre :
Preuves à rejouer :
```
