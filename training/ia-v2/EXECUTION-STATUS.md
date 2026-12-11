# Journal de finalisation Bâtisseur IA V2

## 9 décembre 2026 — Recette des supports et qualification technique

Base vérifiée sur GitHub : `main` à `ca85e16` (PR #150). Les six guides prévoient chacun 300 minutes hors pauses et le dossier de la journée alimente la suivante. Les deux chaînes J2 à J6 passent le contrôle des révisions et des références.

- Les six PowerPoint (21, 27, 28, 31, 30 et 36 diapositives) passent le contrôle ZIP, XML, relations locales, ordre et notes. Les 173 diapositives ont été exportées avec LibreOffice et inspectées. Le schéma de la diapositive 10 de J5 coupait deux longs identifiants. La source et le PowerPoint de la bibliothèque ont été corrigés, puis la diapositive a été rendue de nouveau. Les codes d’état figurent dans les notes.
- Le workflow de formation exécute désormais les neuf contrôles du laboratoire déterministe et le contrôle des présentations. Quinze exemples et dix contrôles négatifs de schéma passent. Les cinq archives candidates ont été construites.
- Dans le cloud, Prisma a été généré après autorisation du domaine des moteurs. Vitest : 112 fichiers et 935 tests réussis.
- Les durées observées en atelier, les imports natifs dans Claude et les performances des apprenants restent à mesurer. Une simulation ou un dossier de conception ne vaut pas preuve d’exécution d’un agent.

Branche de travail : `training/ia-v2-finalisation`. Suivi : qualification fonctionnelle des skills, deux parcours à blanc, téléchargement protégé, alignement documentaire et recette finale.

## Skills et répétitions à blanc

- Cinq skills relues. La version 1.0.0-rc.2 explicite la reprise sur des dossiers divergents, les révisions à invalider après modification et la conduite face aux documents hostiles. Le schéma, la chaîne et le contenu des ZIP reconstruits ont été vérifiés.
- Parcours commercial : J1 choisit la qualification comme processus et le catalogue comme source. Les conceptions J2–J6 sont validées par les contrôles de chaîne. Dans le laboratoire, D-001 produit une estimation locale de 120 000 XAF et un brouillon unique, D-002 demande la date et un transfert invalide ou un envoi externe est bloqué. La situation hebdomadaire fictive reste à 4 sur 10 comme référence de départ ; les tests n’établissent aucun résultat commercial.
- Parcours support : J1 choisit le traitement de tickets à partir de procédures locales, puis le contrôle de chaîne valide les dossiers J2–J6. La répétition déterministe produit deux brouillons locaux sourcés, escalade un accès sensible et bloque un ticket incomplet. Un faux identifiant de source est rejeté, le doublon ne crée pas de second effet et l’arrêt interdit la suite. Référence fictive : 5 clôtures sur 12 visées. Aucune clôture métier mesurée. Traces reproductibles avec `node training/ia-v2/fixtures/operations/test-support.mjs`.
- Les répétitions de conception et de laboratoire ne mesurent pas l’entretien adaptatif, les appels LLM ou la faisabilité pour des novices. Aucun environnement Claude authentifié n’a été identifié sur le cloud. Les imports et les parcours humains restent à exécuter avant mise en service du kit.

## Distribution et alignement

Les archives privées sont intégrées au calendrier Bâtisseur IA. Le serveur recontrôle le paiement dans la cohorte, possède une copie des cinq ZIP vérifiés et refuse le cache. Le pilote reste désactivé par défaut. Le programme de bibliothèque, les fiches, le guide de préparation et les deux pages commerciales sont alignés sur le cycle supervisé et le bac à sable. Les résultats commerciaux et les prix sont inchangés.

## Intégration

PR [#151](https://github.com/benyG/cisspbootcamp/pull/151). Le test navigateur ciblé confirme cinq téléchargements avec empreintes conformes, le refus d’un jeton inconnu, le refus avant paiement et après révocation, et l’absence de lien pour l’inscription non payée. Les neuf tests navigateur existants ont également réussi sur la première compilation de la branche.

La version candidate 1.0.0-rc.3 génère les ZIP à la compilation sans les suivre dans Git ni publier d’artefact sur le dépôt public. Les ZIP générés de rc.2 figurent dans un commit intermédiaire de la branche de travail et ne contiennent que les sources de skills présentes dans le dépôt.

## Reprise de qualification V2 · 9 décembre 2026

Base `main` vérifiée au SHA `483c27b`. Le dépôt public, son historique, les prix et les paramètres de production sont conservés.

- **Skills.** Les 25 interactions J2–J6 avec cinq profils fictifs et les corrections sont consignées dans [SIMULATIONS-SKILLS.md](SIMULATIONS-SKILLS.md). Les régressions valident 25 dossiers, un brouillon contradictoire et huit cas de transmission et de préservation des limites. Cette qualification est une simulation IA.
- **Pédagogie.** La seconde revue croise quatre points de vue. Les six supports et guides corrigés sont accompagnés de fiches d’atelier et d’une répétition JavaScript reproductible. Les durées sont des budgets pédagogiques.
- **Distribution.** Les cinq ZIP `1.0.0-rc.4` sont générés au build et vérifiés par empreinte. Le formateur les retire depuis la bibliothèque d’administration. Le téléchargement participant conserve le contrôle du jeton, du paiement dans la même cohorte et du drapeau pilote. Les deux routes partagent le service d’intégrité et les entêtes privés.
- **Production.** Depuis le Cloud, le proxy HTTPS refuse le domaine public avec 403 et Chromium retourne `ERR_TUNNEL_CONNECTION_FAILED`. Le workflow en lecture seule Batisseur IA production smoke reproduit les contrôles sur les pages publiques et les accès anonymes depuis le runner GitHub. La [procédure de mise en service](PROTECTION-ET-MISE-EN-SERVICE.md) précise l’activation, la désactivation et le retour arrière.
- **Pilote humain.** [Recette Claude](RECETTE-CLAUDE.md), [conduite de cohorte](CONDUITE-COHORTE-PILOTE.md) et [formulaires](RECETTE-OBSERVATIONS.md) prêts. Les validateurs d’export ont accepté les deux dossiers de référence et refusé un mauvais jour et une révision amont périmée. Les dix entretiens natifs et les durées avec apprenants restent à renseigner.
- **Commercial.** Voir [REVUE-COMMERCIALE.md](REVUE-COMMERCIALE.md) pour la couverture des arguments, relances, diagnostics, messages WhatsApp, préparation et génération marketing. Les tests utilisent des brouillons et des données fictives. Les comptes de communication authentifiés et leurs brouillons réels n’ont pas été ouverts.

### Qualification de la livraison

La [PR #152](https://github.com/benyG/cisspbootcamp/pull/152) est fusionnée au commit `63ce4c4`. Lint, compilation, 936 tests unitaires et 11 tests Playwright ont réussi. En recette locale, les cinq ZIP ont été vérifiés pour le formateur et pour un participant autorisé. Avec le pilote fermé, le calendrier d’une inscription payée masque les téléchargements et la route directe répond 404.

Vercel confirme le déploiement de `63ce4c4`. Le premier script HTTP a échoué sur le runner externe et ses logs détaillés étaient inaccessibles depuis le Cloud. La version portable du script, avec annotations par URL et gestion des redirections, a ensuite passé les sept contrôles en lecture seule sur les domaines publics réels. [Preuve GitHub Actions](https://github.com/benyG/cisspbootcamp/actions/runs/48418282245)
