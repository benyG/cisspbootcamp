# Protection des contenus et mise en service du kit

## Situation et architecture recommandée

Le dépôt de l’application est public. Les versions historiques des skills, gabarits, notes et supports suivis par Git peuvent avoir été clonées ou réindexées. Le portail protégé limite la distribution par le site et ne retire aucun accès aux copies déjà publiques. Les éditions futures qui doivent rester confidentielles appellent un circuit de publication distinct.

| Élément | Aujourd’hui | Cible pour les futures éditions propriétaires |
| --- | --- | --- |
| Application, contrôle d’accès, tests | GitHub public | Conserver dans le dépôt public avec des fixtures fictives minimales. |
| Contenus formateur et méthodologie source | Sources historiquement publiques | Éditer les futures versions dans un dépôt privé dédié. Droits de lecture et de publication séparés. |
| Archives versionnées | Générées côté serveur à partir des sources publiques actuelles | Construire dans la CI privée et publier les ZIP immuables dans un stockage privé. Conserver version, jours, tailles et empreintes. |
| Distribution | Route formateur authentifiée et route participant conditionnée par sa cohorte | Conserver ces contrôles. Lire le stockage avec un droit serveur en lecture sur les seules archives publiées. Vérifier la taille et le SHA-256 avant l’envoi. |

Un dépôt privé seul ne protège pas les fichiers copiés ensuite dans un répertoire web public. Un stockage privé seul ne protège pas les sources versionnées publiquement. L’association des deux évite de donner au dépôt de l’application une clé de lecture générale du contenu. L’application possède seulement un accès de lecture aux versions publiées. Le générateur privé possède le droit de publier de nouvelles versions sans écraser les anciennes. Les journaux évitent jetons de calendrier et adresses personnelles.

La version actuelle réutilise une seule politique d’intégrité pour les deux routes, garde les fichiers générés hors des actifs web et permet au formateur de les retirer sans ouvrir l’accès participant. Le passage au dépôt et au stockage privés nécessitera de valider les propriétaires, les droits, le budget et l’hébergement. Aucun transfert de fichiers, changement de visibilité ou réécriture de l’historique n’est requis pour la recette actuelle.

## Avant le pilote

1. Confirmer le SHA de la branche `main` et l’état réussi du déploiement Vercel associé. Depuis **Actions → Batisseur IA production smoke**, lancer le contrôle en lecture seule sur `main`. Les pages publiques répondent et les téléchargements anonymes sont refusés.
2. Se connecter à l’administration avec le compte formateur existant. Ouvrir **Bibliothèque → Bâtisseur IA · Archives de recette Claude** et télécharger les cinq ZIP. Comparer les SHA-256 aux valeurs affichées. Réaliser la recette Claude et consigner les résultats selon le [registre pilote](RECETTE-PILOTE.md).
3. Pour tester avec la cohorte, dans **Vercel → Settings → Environment Variables**, définir `IA_SKILLS_PILOT=1` pour l’environnement de recette uniquement, puis redéployer le commit validé. Utiliser un lien calendrier de test pour la même cohorte que l’inscription payée de test. Vérifier les cinq téléchargements et leurs empreintes. Tester aussi un lien valide associé à une inscription en attente et un jeton inconnu. Les deux doivent recevoir 404 sur le ZIP.
4. Avant toute ouverture production, appliquer les critères bloquants de la recette humaine. Relever la version, le SHA, les preuves et la décision dans le journal de recette.

## Ouvrir et refermer en production

Après validation et décision explicite du responsable, définir `IA_SKILLS_PILOT=1` pour **Production**, puis redéployer le SHA validé. L’ouverture concerne toutes les inscriptions Bâtisseur IA éligibles du déploiement. Ouvrir le calendrier d’un participant autorisé et vérifier cinq téléchargements, les empreintes et `Cache-Control: private, no-store`. Relancer le contrôle public et vérifier que le ZIP d’un jeton inconnu est toujours refusé.

Pour fermer, supprimer la variable en production ou lui donner `0`, puis redéployer. Vérifier avec le même lien payé que la section disparaît et que l’URL directe renvoie 404. La bibliothèque formateur reste accessible à son compte. En cas de défaut applicatif plus large, promouvoir le dernier déploiement Vercel connu comme fonctionnel avec distribution fermée, puis refaire les mêmes contrôles. Reporter SHA, horaire et résultats. Les téléchargements déjà effectués restent sur les appareils qui les ont reçus.
