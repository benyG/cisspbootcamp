# Le programme CISSP en schéma : mode d'emploi

La page `/programme-cissp` montre le CISSP comme le siège d'une entreprise inventée, la Mutuelle Tamarin. Un bureau par domaine, des pièces dans chaque bureau, une fiche par notion.

## Corriger une notion

1. Ouvrir `lib/atlas/access-a.ts` ou `lib/atlas/access-b.ts`.
2. Chercher la notion par son nom, puis modifier le texte.
3. Lancer `pnpm vitest run tests/atlas.test.ts`. Le test dit ce qui manque : un lien, une option, une source.

Les espaces insécables se posent tout seuls (`lib/atlas/typography.ts`).

## Écrire un nouveau bureau

1. Créer un fichier de contenu dans `lib/atlas/`, sur le modèle de `access-a.ts` : les pièces, puis les notions.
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
