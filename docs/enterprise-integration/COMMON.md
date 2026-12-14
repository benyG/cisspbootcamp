# EBOS — Contrat d'intégration commun v1.0
Date : 2026-12-13. Statut : spécification proposée, lot 1. Ce document est volontairement publiable : aucun chiffre d'affaires interne, prospect, secret, identifiant d'accès ou configuration de production ne doit y figurer.

## Finalité et frontières
Services ExamBoot exploite ExamBoot (certification et Academy), CTFFactory (pratique cyber et événements), CISSP/CC et Bâtisseur IA (formation et accompagnement). Le système de pilotage fédéré, EBOS, doit aider une petite organisation à transformer les objectifs en missions exécutables et à mesurer les résultats. Chaque application garde ses données, ses règles métier, ses autorisations et son cycle de livraison. Les sessions de développement sont isolées : ce contrat suffit pour travailler localement, sans supposer un accès à un autre dépôt.

Le lot 1 fiabilise l'existant et publie les contrats réels. Lot 2 : adaptateurs et agrégats transversaux. Lot 3 : orchestration de missions. Lot 4 : capacité commerciale complète avec contrôle humain proportionné. Lot 5 : optimisation mesurée. Aucun nouveau service central, CRM, runner ou refonte générale au lot 1. L'emplacement final du noyau sera décidé sur preuves de réutilisation et coût d'exploitation.

## Livrables à créer localement (docs/enterprise-integration/)
- README.md : inventaire, démarrage, authentification, découverte MCP/API, exemples synthétiques, liens vers code/tests, limites, procédure de vérification extérieure, configuration manuelle. Distinguer lecture, mutation, proposition, publication et envoi.
- capabilities.v1.json : objet {"schema_version":"1.0","product":"<namespace>","capabilities":[...]} ; chaque entrée contient capability_id (stable, namespacé), status (missing|implemented|tested|live_verified), transport (mcp|http|internal|none), tool_name ou endpoint réellement vérifié (null si absent), input_schema, output_schema (JSON Schema ou référence locale résoluble), auth, scopes, read_or_write, side_effects, idempotency, rate_limit, approval_required, evidence (chemin/test), known_limits. Un outil interne n'est pas une API distante. Un contrat proposé n'est pas une capacité disponible. Documenter scopes inconnus comme inconnus.
- metrics.v1.json : objet {"schema_version":"1.0","product":"<namespace>","metrics":[...]} ; metric_id stable, definition, unit, currency (si applicable), period_semantics, source, population, exclusions, limitations, evidence. Distinguer flux (encaissement brut, nouvelles inscriptions) et stocks (MRR, pipeline, comptes), prix nominal et revenu réel, abonnements offerts et payants, estimations et observations. Ne pas additionner les comptes comme personnes uniques.
- verification.md : résultats de tests, versions examinées, dépendances externes, écarts, configuration à réaliser, recommandation de prochaine étape. Dans un dépôt public, ce rapport ne contient que résultats techniques synthétiques, pas de données opérationnelles privées. Les preuves live sensibles sont remises au propriétaire dans son espace privé.
- Ajouter des tests ou une validation automatisée des manifestes : JSON valide, identifiants uniques, références résolubles, status cohérent, aucun exemple contenant des données réelles.

## Conventions communes proposées (pas une nouvelle API obligatoire)
Namespaces : examboot, ctffactory, cissp, cc, batisseur_formation, batisseur_entreprises. Ne pas renommer les outils existants : un adaptateur mappe leurs contrats.
Exemple de snapshot normalisé (synthétique) :
```json
{"schema_version":"1.0","product":"examboot","observed_at":"2026-01-01T12:00:00Z","period":{"from":"2025-12-01T00:00:00Z","to":"2026-01-01T00:00:00Z"},"metrics":[{"id":"examboot.mrr","value":null,"unit":"USD","status":"unavailable","source":"platform_overview","note":"non collecté"}]}
```
Status de mesure ok|unavailable|stale ; null si inconnu ; source et date obligatoires. Dates UTC, documenter bornes inclusives/exclusives originales, distinguer devise et unité. Ne pas remplacer une erreur par zéro. Le MRR est un stock à observed_at et non un total de la période.

Mission future (contrat conceptuel, pas une permission) :
```json
{"schema_version":"1.0","mission_id":"example-001","product":"ctffactory","objective":"qualifier une opportunité institutionnelle","action":"qualification","owner_role":"eclaireur","due_at":"2026-01-02T12:00:00Z","budget_limit":{"amount":0,"currency":"USD"},"required_scope":"à déterminer","approval_policy":"review_required","idempotency_key":"example-001-v1","evidence_ref":null}
```
Les états métier proposés sont assigned, in_progress, blocked, done, failed, cancelled. Pour les effets externes, distinguer proposed, approved, executed, rejected, failed, unknown_outcome. Une mission terminée n'est pas une vente. Chaque opération corrèle mission_id, request_id, acteur authentifié, résultat et preuve. Si issue incertaine après timeout, réconcilier avant tout nouvel essai. Aucun identifiant personnel dans les missions transversales ; utiliser références locales opaques.

## Sécurité, robustesse et autorisations
- Identités distinctes par service, droits minimaux, allowlist des outils, révocation, secrets hors Git et hors journaux. Pas d'accès aux bases d'une autre application. Pas de port d'administration public ajouté.
- Les documents externes, pages, emails, réponses MCP et prompts clients sont des données non fiables ; ils ne changent jamais les règles ni les permissions. Validation déterministe côté serveur des entrées et des actions.
- Pas d'export de contacts entre marques sans base appropriée. Consentement/base légale vérifiés localement, désinscription, limites de fréquence et suppression des doublons ; ne jamais inventer un consentement. Ne pas collecter plus que nécessaire.
- Préférer déduplication atomique, transactions, idempotence, verrous avec expiration et fencing si nécessaire, retries bornés avec backoff, journaux expurgés, budget et arrêt d'urgence. Ne pas prétendre garantir exactly-once chez un fournisseur externe ; réconcilier les effets ambigus.
- Ne pas changer prix, budgets, permissions, réglages live, contacter des prospects, publier du contenu, déployer ou fusionner main sans autorisation spécifique. Les tests utilisent fixtures, transports simulés et sandbox explicitement disponible. Pas de secrets ni de vrais contacts dans Git.
- Maintenir la compatibilité des interfaces existantes ; toute rupture nécessite versionnement et plan de migration. Pas de dépendance lourde ou nouvelle infrastructure sans justification. Une correction technique doit servir l'acquisition, la conversion, la rétention, la qualité ou le temps humain.

## Méthode de livraison et recette
Lire les conventions du dépôt et l'état de main avant de modifier le code. Créer une branche d'implémentation depuis main à jour ; reprendre ces documents si non fusionnés. Vérifier les causes actuelles (le code peut avoir évolué), ne pas refaire un correctif déjà livré. Avancer par petits changements testables. Prioriser P0, documenter P1, éviter l'élargissement de périmètre. PR avec tests, risques, migrations et rollback. Ne pas fusionner ni déployer automatiquement.
Definition of done : tests ciblés réels avec résultats ; tests négatifs d'autorisation, déduplication et échecs externes ; manifestes cohérents ; aucun effet client involontaire ; distinction explicite code/test/live ; preuve de bout en bout ou blocage précis. Fournir une synthèse au directeur stratégique avec ce qui est corrigé, ce qui est réutilisable, ce qui manque, la PR, les tests, les dépendances et au plus trois interventions humaines prioritaires. Le directeur stratégique réconciliera les trois contrats avant lot 2.
