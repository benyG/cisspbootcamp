# Validation du contrat — 8 décembre 2026
Les cinq exemples Kofi sont fictifs et validés au sens de la conception uniquement. Aucun test fonctionnel d'agent n'est déclaré réussi.

Contrôles JavaScript exécutés sur les cinq fichiers relus depuis GitHub :
- OK : chaîne Kofi
- OK : révision J2 obsolète
- OK : référence inconnue
- OK : dossier non validé
- OK : identifiant dupliqué
- OK : preuve sans observation
- OK : projet différent
- OK : jour amont manquant

Reproduire localement depuis la racine : `node training/ia-v2/validate-chain.mjs`. Ce contrôle couvre les liens, versions, états, doublons et preuves ; ce n'est pas un validateur JSON Schema complet ni une recette Claude. Restent : validation JSON Schema complète, scénario non commercial, tests d'entretien adaptatif et injection, installation, exécution réelle en bac à sable et validation avec apprenants.

Deuxième scénario : support interne sans vente ni paiement. Contrôle de cohérence exécuté sur les cinq dossiers générés : OK. Les preuves d’exécution demeurent not_run. Le contrôle JSON Schema complet, les tests en plateforme IA et le pilote humain restent requis.
