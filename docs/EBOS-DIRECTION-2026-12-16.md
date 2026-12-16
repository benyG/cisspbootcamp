# Directive de direction EBOS — 16 décembre 2026

## Décisions communes (font foi pour cette mission)
EBOS reste le chantier principal : objectifs → analyse → arbitrage → plan → missions autorisées → exécution → mesure → ajustements. La publication sociale est un chantier transversal parallèle, au même titre que le SEO et la production, et ne doit pas bloquer le socle.
- Buffer Free exclusivement, trois canaux physiques maximum selon l'offre actuelle ; aucun abonnement payant ni dépassement volontaire. ExamBoot_TikTok suspendue.
- Conserver toutes les capacités natives locales. Elles ne sont PAS présumées mutualisées ou accessibles aux autres produits : la fédération reste à concevoir, implémenter et recetter.
- Passerelle fédérée : fournisseur Buffer, adaptateur natif mutualisé ou connecteur produit exposé par interface sécurisée. Aucun client Buffer indépendant par produit.
- Interrupteur local / delegated / hybrid / disabled, configurable par compte et réseau. Séparer autorité de contrôle et moteur d'exécution ; une délégation peut utiliser un connecteur du produit sans lui rendre l'autorité.
- Le produit choisit explicitement les comptes destinataires et conserve la responsabilité éditoriale. Plusieurs marques peuvent partager un compte physique si chacune est explicitement autorisée ; le registre distingue marque émettrice, propriétaire, compte, campagne et fournisseur. Un compte partagé ne consomme qu'un canal Buffer.
- Prévoir couverture LinkedIn, X, Facebook, Instagram, TikTok, YouTube Shorts et long selon capacités et autorisations attestées. Vérifier les limites réelles des API ; privilégier les connecteurs natifs existants et réserver Buffer aux besoins non couverts. YouTube long : prévoir adaptateur natif, sous réserve de recette.
- Séparer production, validation, autorisation, distribution et mesure. Modes draft_only, human_review, autonomous selon politiques et conditions des plateformes. Aucune autonomie réelle sans autorisation.
- Registre des comptes, quotas, calendrier, file durable, idempotence inter-fournisseurs, rapprochement des résultats incertains avant toute relance, journal local et délégué, bascule réversible, droits minimaux, secrets hors contrats, attribution de campagne. Pas d'accès direct aux bases d'autres produits.
- Préserver brand-kit.v1, production-mission.v1, capability-catalog.v1, mission-journal.v1 et l'ADR-004 SEO ; pas de duplication ni rupture silencieuse.
- Distinguer envisagé, spécifié, codé, recetté et réellement opérationnel. Une recette synthétique ne prouve pas un déploiement ou une publication réelle.

## Méthode commune
Ce fichier est une directive de travail, pas une preuve d'implémentation. Lire main à jour, les branches actives, issues, PR, contrats et instructions existantes ; ne pas repartir de cette branche documentaire si une branche de travail plus récente existe. Réconcilier les travaux déjà autorisés, conserver les dépendances et signaler les conflits. Séparer les PR du socle EBOS et celles de la publication. Aucun merge, déploiement, appel payant ou publication réelle non autorisé ; aucune suppression de connecteur. Fournir chemins, SHA, liens PR, tests, état de déploiement, blocages et prochaines actions exactes. Les contrats canoniques de publication sont définis dans EBOS avant implémentation inter-produits. Les audits préparatoires peuvent avancer en parallèle.

## Mission de la session Formations (CISSP Bootcamp et Bâtisseur IA)
1. Continuer les travaux autorisés du studio multimarque, shorts et vidéos longues, Videographer, agents IA, missions et alignement SEO/pilotage. Auditer branches et PR, ne pas réinitialiser les travaux.
2. Examiner docs/SETUP-SOCIAL.md, lib/social, lib/studio/publish-server.ts, connexions par marque, migrations Prisma, MCP, files et tests. Inventorier YouTube, Instagram, Facebook, LinkedIn et autres capacités réellement présentes, droits, formats et preuves en production. Ne pas présumer qu'elles sont fédérées.
3. Préserver la règle missionBound : un livrable de mission EBOS est livré au commanditaire, jamais publié automatiquement par le studio. Conserver le moteur de rendu, les métadonnées par canal et l'adaptateur YouTube long. Suspendre les démarches ExamBoot_TikTok.
4. Préparer interface sécurisée d'exécution des connecteurs existants, interrupteur de routage, déclaration des comptes par marque et partage explicite, remontée des résultats et idempotence. Pas d'export de jetons ni d'accès DB externe. Préserver le mode local.
5. Livrer rapport d'état, inventaire des connecteurs, proposition d'interface, impacts code/skills/docs, plan de migration et tests prévus. Attendre les contrats canoniques EBOS avant implémentation inter-produits ; continuer en parallèle les travaux déjà autorisés.
