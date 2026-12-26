# Le programme CISSP en schéma : mode d'emploi

La page `/programme-cissp` montre le CISSP comme le siège d'une entreprise inventée, la Mutuelle Tamarin. Un bureau par domaine, des pièces dans chaque bureau, une fiche par notion.

## Trouver le fichier d'une notion

Son adresse dit tout : `/programme-cissp/reseau/tls` est dans `lib/atlas/reseau/`. Chaque domaine est écrit en deux ou trois lots (`a`, `b`, `c`) :

| Pour changer | Fichier |
| --- | --- |
| Le texte, la question, les liens | `<lot>-texts.ts` |
| « Allons dans les détails » | `<lot>-details.ts` (la suite, s'il y en a une, est à côté) |
| Les scènes animées | `<lot>-stages.ts` |
| Les illustrations à manipuler | `components/atlas/widgets/<domaine>-<lot>.tsx` |
| Le dessin des pièces | `components/atlas/floors/<domaine>-<lot>.tsx` |

Le domaine 5 a été écrit en premier : ses fichiers sont `lib/atlas/access-*.ts`, et ses illustrations `components/atlas/illustration.tsx`.

## Corriger une notion

1. Ouvrir le fichier, chercher la notion par son nom, modifier le texte.
2. Lancer `pnpm vitest run tests/atlas.test.ts -t "reseau/tls"`. Le test dit ce qui manque : un lien, une option, une référence, deux objets qui se cachent.
3. Pour une scène ou une illustration, regarder le résultat : `pnpm tsx scripts/atlas-sheet.tsx reseau/tls sortie`.

Les espaces insécables se posent tout seuls (`lib/atlas/typography.ts`).

## Relier deux notions

Dans `links`, écrire `"tls"` pour une notion du même domaine, `"reseau/tls"` pour un autre domaine, et une raison d'y aller. Trois ou quatre liens par fiche, dont un vers un autre domaine.

## Écrire « Allons dans les détails »

Chaque notion a cette partie, juste avant « À retenir » : on voit les détails, puis on clôture avec ce qu'il faut retenir. Elle est repliée : le visiteur l'ouvre s'il veut le niveau technique.

1. `points` : au moins quatre explications techniques, une idée chacune.
2. `specimen` : un objet réel lu ligne par ligne (une commande, un jeton, une ligne de journal). Un `code` s'affiche tel quel. Noms et adresses inventés : `tamarin.example`.
3. `further` : deux ou trois lectures, avec la raison d'y aller. Ouvrir chaque adresse avant de publier.

## Relier une notion à un exercice CTF Factory

Les liens sont dans `lib/atlas/labs.ts`, une ligne par notion. Ben a validé les 60 premiers le 24 décembre 2026.

1. Choisir une leçon sur ctffactory.com/learn et l'ouvrir : le lab doit faire pratiquer la notion, pas seulement porter un nom proche.
2. Écrire la ligne : `free` si le lab s'ouvre avec un compte gratuit (web et investigation), `learner` s'il demande le forfait Apprenant, `read` si seule la leçon convient.
3. Changer le nombre attendu dans `tests/atlas.test.ts`, puis lancer `pnpm vitest run tests/atlas.test.ts -t "CTF Factory"`.

Le bouton se place tout seul en fin de page, sous « Pour aller techniquement plus loin ». Il dit « Générer un lab pratique sur CTFFactory », ou « Lire la leçon sur CTFFactory » quand il n'y a pas de lab.

Sans exercice adapté, ne rien écrire : la page n'affiche rien.

## Animer une notion

Chaque notion a une illustration qui bouge, même quand elle a un tableau de comparaison. Dans `<lot>-stages.ts` :

1. Notion avec un déroulement : une entrée dans `STAGES`, une image par étape.
2. Notion avec un tableau : une entrée dans `PICTURES`, une situation par onglet.
3. Placer les objets sur la scène (400 sur 230, le sol à 203), puis écrire les images. Une image dit seulement ce qui change depuis la précédente.
4. Garder les bulles sous 24 signes.
5. Montrer le métier tel qu'il se fait, pas une image détournée. Un test d'intrusion, c'est une personne à son ordinateur, un scan, trois machines compromises, des preuves et un rapport. Ce n'est pas une porte que l'on ouvre.

Pour enchaîner plusieurs gestes pendant une même étape, les mettre dans `then: [...]` : ils se jouent l'un après l'autre, toutes les 1,5 seconde. Pas de `then` dans la première image.

Pour montrer ce qu'une personne voit à l'écran, l'objet `console` affiche trois lignes de 15 signes, séparées par `|`. Une ligne qui commence par `$` est une commande, par `!` une alerte. `lib/atlas/seat.ts` pose une personne assise devant son poste (`seat`) et son écran (`terminal`) ; les fils partent de son ordinateur, `<id>-o`.

Les personnages, les objets et leurs états sont dans `components/atlas/stage.tsx` et `props.tsx`.

## Partager une page

Sous le titre, quatre boutons : LinkedIn, Facebook, X et WhatsApp. Chacun a son message et la page a sa miniature.

- X et WhatsApp s'ouvrent avec le message déjà écrit.
- LinkedIn et Facebook ne laissent pas un site écrire à votre place : le clic copie le message, il reste à le coller.

Pour changer un message ou une miniature :

1. Ouvrir `lib/atlas/share/<domaine>-<lot>.ts` et chercher la notion. `{lien}` marque la place de l'adresse.
2. `hook` est l'accroche (la première phrase est en jaune), `ask` la question, `cta` le bouton dessiné, `scene` le dessin. Seule la partie de 30 à 370 en largeur est visible.
3. Si l'image a changé, lancer `pnpm tsx scripts/programme-share-cards.tsx` : seules les images à refaire sont dessinées. Le script signale un texte trop long.
4. Lancer `pnpm vitest run tests/atlas-share.test.ts`.

Une page sans entrée garde la carte du site et n'a pas de boutons. Les clics se lisent dans le tunnel, sous le nom `programme-partage-<page>-<réseau>`.

Un réseau garde longtemps une miniature déjà vue. Pour la rafraîchir : l'outil Post Inspector de LinkedIn ou le débogueur de partage de Facebook.

## Créer une illustration à manipuler

1. L'écrire dans `components/atlas/widgets/<domaine>-<lot>.tsx`, avec les pièces de `kit.tsx` : cadre, curseur, choix, case à cocher, barres, cartes à trier, message.
2. La déclarer dans `PICTURES` : `{ kind: "widget", floor, name, title }`.
3. Calculer pour de vrai. Un chiffre inventé se dit, dans la note du bas.
4. Texte d'un dessin : 13 au moins pour une largeur de 330, sinon il devient illisible sur téléphone.
5. Essayer les deux bouts de chaque curseur : le message doit rester juste.

## Modifier la fenêtre « Ce qui change »

Le texte est dans `app/(public)/programme-cissp/page.tsx`, à l'intérieur de `PlanChange`. Un lien vers `/programme-cissp#plan-2027` ouvre la fenêtre directement.

## Régler le test et l'examen d'un domaine

« Démarrer un test » et « Simuler un examen » créent cinq questions sur ExamBoot, sans compte pour le visiteur. Le score revient sur la page du domaine.

1. Nombre de questions et durée de l'examen : `lib/examboot/programme-shared.ts`.
2. Les boutons apparaissent dès que `EXAMBOOT_API_KEY` existe sur Vercel. Sans clé, ils ne s'affichent pas.
3. Les clics se lisent dans le tunnel (les scores des visiteurs anonymes n'y sont pas comptés), sous le nom `programme-<domaine>-test` ou `programme-<domaine>-exam`.

## Ajouter une notion

1. Écrire ses textes, ses détails et sa scène dans les trois fichiers du lot. L'identifiant est unique dans tout le programme.
2. Choisir une pièce existante dans `rooms.ts`. Une pièce nouvelle se dessine dans `components/atlas/floors/`.
3. La citer depuis au moins une autre notion, sinon personne n'y arrive.
4. Lancer les tests, puis faire relire le contenu par Ben.

Règles d'écriture : textes originaux, jamais de phrase tirée d'un livre ni de question d'examen. Une source publique qui s'ouvre. Quatre options plausibles, la bonne à une place variable. Les mêmes personnages partout, avec le même métier.

## Parler de droit

Le CISSP s'appuie sur le droit américain. Dans une fiche :

1. Citer d'abord la règle des États-Unis. La Mutuelle Tamarin est un assureur santé américain : HIPAA s'applique à elle.
2. Ajouter l'équivalent canadien ou québécois quand il aide : LPRPDE, Loi 25, Code criminel.
   Trois fiches font l'inverse, à la demande de Ben : objets connectés, signature numérique et test d'intrusion partent du Canada et du Québec.
3. Laisser de côté les autres pays. Le GDPR est nommé une fois, dans la fiche sur la vie privée, car le programme d'ISC2 le cite.
4. Vérifier chaque article et chaque délai sur le texte officiel (law.cornell.edu, legisquebec.gouv.qc.ca), puis le mettre en référence.
5. Écrire les montants en dollars.

## Garder les choix de l'expert

Quand les manuels divergent, ces réponses font foi. Les garder dans toutes les notions qui en parlent.

| Sujet | Ce que la page dit | Notions |
| --- | --- | --- |
| Fail safe, monde physique | La porte s'ouvre, comme fail open : les personnes d'abord | `architecture/echec-sur`, `acces/acces-locaux` |
| Fail safe, monde numérique | Le système se ferme, comme fail secure et fail closed | `architecture/echec-sur`, `logiciel/regles-codage` |
| Application en PaaS | Au client : son code, ses accès, ses données. Au fournisseur : système, middleware, runtimes, réseau jusqu'à la plateforme | `architecture/responsabilite-partagee`, `architecture/modeles-cloud`, `logiciel/services-heberges` |
| Audit externe | L'organisation engage un cabinet indépendant | `evaluation/types-audits`, `evaluation/strategie-evaluation` |
| Audit de tiers | Une autre organisation lance l'audit, par contrat ou par la loi, et en fixe le périmètre | `evaluation/types-audits`, `evaluation/strategie-evaluation` |

## Ajouter une histoire

Ajouter une entrée dans `lib/atlas/journeys.ts`. Chaque étape nomme un bureau, une décision et un réflexe. Les notions citées doivent exister.

## Relire ce qui vieillit

Tous les six mois, et avant chaque ouverture au public :

1. Ouvrir toutes les références et les 60 leçons CTF Factory (`lib/atlas/labs.ts`), et vérifier que le compte requis n'a pas changé.
2. Revoir les textes de loi et les délais de déclaration : HIPAA, SEC, New York (NYDFS), CIRCIA aux États-Unis ; LPRPDE et Loi 25 au Canada.
3. Revoir les versions citées (ATT&CK, OWASP, CVSS, ASVS, CSF, guides du NIST) et les règles d'essai des hébergeurs cloud.

## Ce que Google voit

- Le programme, les domaines, les histoires et les notions sont ouverts à Google. Une notion ajoutée rejoint seule le plan du site (`app/sitemap.ts`).
- Les cartes de révision et les pense-bêtes répètent les notions : ils restent hors de Google (`robots: NOINDEX`).
- Le site mène au programme depuis l'accueil, sous « Les 8 domaines du CISSP », et depuis le pied de page (`components/landing/sections.tsx`).

Pour cacher à nouveau une page, lui remettre `robots: NOINDEX` et la retirer de `app/sitemap.ts`.

## Suivre le plan d'examen d'ISC2

La page suit le plan qui s'applique le 15 avril 2027. Les anciens poids restent dans un seul tableau, pour ceux qui passent l'examen avant.

| Pour changer | Fichier |
| --- | --- |
| Un poids, un nom de domaine, le titre d'un objectif | `lib/atlas/office.ts` |
| Une ligne du plan et les notions qui l'expliquent | `lib/atlas/outline.ts` |

Quand ISC2 publie un nouveau plan :

1. Le comparer ligne par ligne avec `lib/atlas/outline.ts`.
2. Retirer les marques `new` et `moved`, puis les remettre sur les seules lignes qui changent. Le tableau « Ce qui s'ajoute » se remplit tout seul.
3. Écrire les notions qui manquent. Les tests signalent une ligne sans notion, et une notion absente de son objectif.
4. Changer la date (`OUTLINE_DATE`) et la date de comparaison affichée sur la page.

Reformuler chaque ligne : le texte officiel appartient à ISC2.

L'IA n'est pas une nouveauté du plan de 2027. Le plan précédent la citait déjà (objectifs 1.12 et 7.7). Le nouveau nomme en plus son éthique (1.1) et les attaques par l'IA (3.7).
