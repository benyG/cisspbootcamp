# Le programme CISSP en schéma : mode d'emploi

La page `/programme-cissp` montre le CISSP comme le siège d'une entreprise inventée, la Mutuelle Tamarin. Un bureau par domaine, des pièces dans chaque bureau, une fiche par notion.

## Corriger une notion

1. Ouvrir `lib/atlas/access-a.ts` ou `lib/atlas/access-b.ts`.
2. Chercher la notion par son nom, puis modifier le texte.
3. Lancer `pnpm vitest run tests/atlas.test.ts`. Le test dit ce qui manque : un lien, une option, une référence.

Pour la partie « Allons dans les détails », le fichier est `lib/atlas/access-details-a.ts` ou `access-details-b.ts`. Pour ce qui bouge sur la fiche, c'est `lib/atlas/access-stages.ts`.

Les espaces insécables se posent tout seuls (`lib/atlas/typography.ts`).

## Écrire « Allons dans les détails »

Chaque notion a cette partie, juste avant « À vous de décider » :

1. `points` : au moins quatre explications techniques, une idée chacune.
2. `specimen` : un objet réel lu ligne par ligne (une commande, un jeton, une ligne de journal). Un `code` s'affiche tel quel. Noms et adresses inventés : `tamarin.example`.
3. `further` : deux ou trois lectures, avec la raison d'y aller. Ouvrir chaque adresse avant de publier.

## Animer une notion

Chaque notion a une illustration qui bouge, même quand elle a un tableau de comparaison.

1. Notion avec un tableau : ajouter une entrée dans `ACCESS_ILLUSTRATIONS`, une situation par onglet.
2. Notion avec un déroulement : ajouter une entrée dans `ACCESS_FLOW_STAGES`, une image par étape.
3. Placer les objets sur la scène (400 sur 230, le sol à 203), puis écrire les images. Une image dit seulement ce qui change depuis la précédente.
4. Garder les bulles sous 24 signes, et vérifier qu'elles ne cachent rien.

Les personnages, les objets et leurs états sont dans `components/atlas/stage.tsx`.

## Régler le test et l'examen d'un domaine

« Démarrer un test » et « Simuler un examen » créent cinq questions sur ExamBoot, sans compte pour le visiteur. Le score revient sur la page du domaine.

1. Nombre de questions et durée de l'examen : `lib/examboot/programme-shared.ts`.
2. Les boutons apparaissent dès que `EXAMBOOT_API_KEY` existe sur Vercel. Sans clé, ils ne s'affichent pas.
3. Les clics se lisent dans le tunnel (les scores des visiteurs anonymes n'y sont pas comptés), sous le nom `programme-<domaine>-test` ou `programme-<domaine>-exam`.

## Écrire un nouveau bureau

1. Créer un fichier de contenu dans `lib/atlas/`, sur le modèle de `access-a.ts` : les pièces, puis les notions. Ajouter les détails et les scènes dans deux fichiers à part.
2. Dessiner une scène par pièce dans `components/atlas/art.tsx`, liste `ROOMS`. L'identifiant est celui de la pièce.
3. Déclarer le bureau dans `FLOORS` (`lib/atlas/index.ts`).
4. Passer `open` à `true` pour ce domaine dans `lib/atlas/office.ts`.
5. Lancer les tests, puis faire relire le contenu par Ben.

Règles d'écriture : textes originaux, jamais de phrase tirée d'un livre ni de question d'examen. Une norme publique en source. Quatre options plausibles, la bonne à une place variable.

## Ajouter une histoire

Ajouter une entrée dans `lib/atlas/journeys.ts`. Chaque étape nomme un bureau, une décision et un réflexe. Les notions citées doivent exister.

## Mettre la page en ligne pour le public

Elle est cachée des moteurs de recherche et aucun lien n'y mène. Pour l'ouvrir, après l'accord de Ben :

1. Retirer `robots: NOINDEX` des pages de `app/(public)/programme-cissp/`.
2. Ajouter les adresses dans `app/sitemap.ts`.
3. Ajouter un lien depuis la page d'accueil.

## Suivre un changement du plan d'examen

Les poids, les noms et les mentions ajoutées sont dans `lib/atlas/office.ts`. Vérifier sur le site d'ISC2, puis changer la date de comparaison affichée sur la page d'accueil du programme.
