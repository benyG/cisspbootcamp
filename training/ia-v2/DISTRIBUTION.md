# Distribution — dispositif pilote
Le workflow GitHub Actions valide les exemples, les références et le paquet reproductible. Depuis la racine, lancer `node training/ia-v2/package-skills.mjs` puis `python training/ia-v2/package-skills.py`. Le répertoire local `dist/` contient les cinq ZIP et leur manifeste SHA-256.

## Recette d'import
Pour chaque ZIP : importer dans l'environnement IA ciblé selon sa procédure officielle ; vérifier détection du nom, déclenchement par demande naturelle et lecture des références ; mener un entretien sur un projet fictif, exporter les deux livrables, les relire et valider les schémas. Tester un refus, une contradiction, un document hostile et la reprise sur brouillon. Noter environnement/version, attendu, observé, preuve et décision. Les tests automatisés du workflow ne valident pas ces comportements.
## Publication ultérieure
Réserver les ressources aux participants autorisés. Ne pas utiliser un lien non indexé comme contrôle d'accès. Les ZIP versionnés sont servis depuis l’administration formateur ou le calendrier de la cohorte lorsque le pilote est ouvert. Ne jamais envoyer les dossiers métiers des apprenants au serveur de distribution. Les archives candidates ne sont pas des versions de production.

## Accès pilote dans le calendrier Bâtisseur IA

La version candidate 1.0.0-rc.4 est construite depuis les dossiers sources. La CI vérifie les ZIP reconstruits et les compare au manifeste d’empreintes. La compilation génère les archives dans un répertoire de sortie ignoré par Git et privé côté serveur. Depuis son lien de calendrier, le participant peut télécharger les cinq archives par journée, consulter leur version et vérifier leur SHA-256. La route exige un jeton valide et une inscription payée pour le même participant et la même cohorte. Chaque réponse est privée et sans cache.

Activer `IA_SKILLS_PILOT=1` dans l’environnement de recette. Garder la distribution désactivée en production jusqu’à validation du pilote. L’interface fournit les étapes pour un import natif lorsque l’environnement le permet, ainsi qu’un mode Markdown manuel. Les guides internes et les présentations restent dans la bibliothèque formateur.

La bibliothèque formateur propose les cinq téléchargements indépendamment du pilote participant. Voir la [procédure de mise en service et de fermeture](PROTECTION-ET-MISE-EN-SERVICE.md).
