# Studio vidéo : rapport d'amélioration

15 décembre 2026, pour Ben.

## Verdict

Le studio fait déjà le plus difficile. Il tient une charte quoi que le modèle écrive, il donne à chaque vidéo un style différent, il pose une voix off et une musique qui s'efface sous la voix, et il sort un MP4 en un seul appel, sans personne devant l'écran. La base est solide, et ce rapport part d'elle.

Ce qui manque pour que les récits soient vraiment bien illustrés en bout de chaîne tient en trois points :

- **L'image ne suit pas encore le sens.** Le fond, les entrées et la variante de chaque scène viennent de la graine de la vidéo, pas de ce que la phrase raconte à ce moment-là.
- **La voix arrive après coup.** Elle est lue à partir des textes affichés, d'un seul bloc, puis le temps des scènes est ajusté dessus. Le récit n'est donc pas le fil sur lequel les images se calent.
- **Le cadre est étroit.** 40 secondes au plus, trois formats (9:16, 1:1, 4:5), un point de départ qui est un post marketing ou une consigne courte. Pas d'article de blog, pas de format YouTube horizontal, pas de vidéo longue.

L'idée directrice, dans les mots de Ben : qu'à partir de quelques paroles, comme « une vidéo de 10 minutes qui raconte comment s'est déroulée la Révolution française » ou « le short qui accompagne l'article d'hier », l'outil fasse lui-même tout le travail, et le fasse bien. Chercher et ordonner le contenu, construire le récit, choisir pour chaque moment l'image qui le sert, poser la voix et la musique, tenir la durée demandée, puis relire le résultat.

Les propositions qui suivent sont des pistes, pas des spécifications. Elles visent à donner plus de liberté créative à l'outil, pas à l'enfermer dans des consignes plus précises. Claude Code lira le code et choisira la meilleure façon de les mettre en œuvre.

## Ce que l'outil fait déjà bien

- **Une charte qui ne se négocie pas.** Tout est dessiné par l'application sur un canvas (lib/marketing/motion/draw.ts) : couleurs, polices, ligne de signature. Le modèle écrit des mots, il ne peut pas sortir de la marque.
- **Deux vidéos ne se ressemblent pas.** La graine de style (style.ts) tire le fond animé, les transitions, l'apparition des textes et la variante de chaque scène. Restyle et versions en profitent.
- **Une mise en scène déjà pensée.** Le rédacteur de « traitements » (ai.ts, STAGING\_RULES) sait raisonner en action, révélation, voix, silence, coupe et transition, et garde un personnage cohérent d'un plan à l'autre.
- **Un son soigné.** Musique libre de droits composée par l'application (trois ambiances), bruitages calés sur le dessin, musique qui baisse sous la voix.
- **Une relecture.** L'audit (audit.ts) juge le scénario sur dix critères et peut le corriger avant le rendu.
- **De la production sans personne.** « Produire la vidéo finale » enchaîne plans MiniMax, voix off et rendu MP4 dans un Chrome sans écran, et le carrousel LinkedIn sort du même scénario.
- **Un MCP qui fait presque tout ce que fait l'admin.** Un agent peut créer, corriger, rendre et publier sans ouvrir l'interface.

## Comment le pipeline fonctionne aujourd'hui

1. **Le point de départ** est un post marketing (postId) ou une consigne courte rattachée à une cohorte. La destination du lien est prise dans une liste fixe (scanner, test, pages de l'offre).
2. **Le scénario** est écrit par l'un de deux rédacteurs. Le plus simple, writeStoryboard, sert à « Produire la vidéo finale » et au MCP ; ses règles disent encore « pas de personnes, pas de voix off » (ai.ts, ligne 19). Le plus riche, writeTreatments, n'est accessible que depuis l'admin.
3. **Les scènes** sont choisies parmi une vingtaine de types, dont 18 sont des cartes de texte ou de schéma. Un plan filmé peut remplacer une scène.
4. **Les visuels** viennent du dessin de l'application et d'au plus trois clips MiniMax de 6 secondes, bouclés sous un voile de 58 à 92 %. Aucune image de départ n'est donnée au clip (server.ts, ligne 269), et la génération d'image fixe n'est pas utilisée dans les vidéos. Un plan raté devient une phrase à l'écran.
5. **La voix off** est lue à partir des textes affichés (voice.ts, spoken()), d'un seul bloc, accélérée de 15 % au plus pour tenir. Les scènes sont ensuite allongées pour coller à sa durée (fitPlansToVoice, lengthenLastPlan).
6. **Le rythme** est fixé par un calendrier d'apparition (timeline.ts, paceFor), le même quel que soit le ton. Le ton du concept (concept.tone) n'est pas lu.
7. **La musique** a une seule ambiance par vidéo et baisse toujours de la même quantité sous la voix.
8. **L'audit** relit les mots, pas les images.

## L'ambition : de quelques paroles à la vidéo finie

Pour le short CTF Factory, le travail a suivi un chemin simple, que l'outil pourrait suivre lui-même pour n'importe quel sujet :

1. **Comprendre la demande** : pour qui, pour quoi faire, combien de temps, sur quelle plateforme.
2. **Rassembler la matière** : le site, le dépôt, les chiffres publiables, la charte. Pour la Révolution française, ce seraient des sources historiques fiables.
3. **Choisir l'angle et construire le récit** : une accroche, quelques moments forts, une chute ou un appel à l'action.
4. **Mettre chaque moment en images** : se demander ce qu'on doit voir à cet instant pour comprendre ou ressentir, puis choisir le moyen (schéma, chiffre, plan filmé, image d'archive, texte seul).
5. **Poser la voix et la musique** sur ce récit, et caler les images sur la voix.
6. **Relire le résultat** en regardant les images, pas seulement les mots, et corriger.

Le studio sait déjà faire les étapes 3, 5 et une partie de 4 et 6. Les pistes plus bas visent surtout à lui donner les étapes 1, 2 et 4 complètes, et à faire du récit le fil de tout le reste.

## Du blog au short storytelling

C'est le premier cas d'usage : chaque article publié est accompagné d'un short qui raconte ses grandes lignes comme une histoire et finit en invitant à cliquer sur le lien pour en savoir plus.

Aujourd'hui, ce chemin n'existe pas tel quel. Les vidéos se rattachent à un post marketing, pas à un article de blog, et la destination du lien est prise dans une liste fixe qui ne contient pas l'adresse d'un article. Les outils du blog (blog\_draft, blog\_publish, blog\_posts) et ceux de la vidéo (animations, produce\_and\_schedule) ne se parlent pas.

Ce qu'il faudrait, dans l'esprit :

- partir de l'article lui-même, son titre, ses intertitres et son image, pour en tirer une accroche et trois à cinq moments ;
- raconter plutôt que résumer : une situation, une tension, ce que l'article apporte ;
- mettre l'adresse de l'article dans l'appel à l'action, avec son suivi ;
- pouvoir lancer le short au moment de la publication de l'article, ou juste après, depuis l'admin du blog comme depuis le MCP.

## Formats : TikTok, YouTube et les autres

Le studio connaît le vertical 9:16, le carré et le portrait 4:5 (storyboard.ts, MOTION\_FORMATS). Il manque le format horizontal 16:9 de YouTube, et surtout l'idée que chaque plateforme a ses propres règles du jeu :

- **Short vertical (TikTok, Shorts, Reels, statuts)** : l'accroche se joue dans les deux premières secondes, le rythme est rapide, beaucoup regardent sans le son. Les sous-titres incrustés, calés sur la voix, comptent autant que la voix. Les bords bas et droit sont couverts par l'interface de l'application : les textes importants doivent rester dans la zone sûre.
- **Vidéo longue horizontale (YouTube)** : un rythme plus posé, des chapitres, des plans qui respirent, une miniature, un titre et une description avec les chapitres horodatés.
- **LinkedIn et Facebook** : le 4:5 et le carrousel, que le studio fait déjà bien.

Les durées maximales et les recommandations changent souvent d'une plateforme à l'autre et d'une année à l'autre. Mieux vaut les garder dans un seul fichier de réglages par format, que l'outil lit, plutôt que de les inscrire en dur.

## Les vidéos longues

Une vidéo de 10 minutes n'est pas un short de 40 secondes en plus long. Ce qu'elle demande :

- **Des chapitres.** Un plan d'ensemble d'abord (5 à 10 chapitres avec leur idée et leur durée), puis un scénario par chapitre, écrit et relu séparément. Le modèle garde ainsi une vue d'ensemble sans avoir à tout tenir d'un coup.
- **Du rythme.** Des moments rapides et des moments lents, des respirations, un retour régulier à la question de départ pour garder l'attention.
- **De la variété visuelle.** Sur dix minutes, des cartes de texte répétées lassent. Il faut des cartes, des frises et des schémas animés, des images fixes avec mouvement de caméra, des plans filmés, des documents d'archives, et un personnage ou un lieu qui revient.
- **Des sources d'images.** Images générées (MiniMax sait déjà en faire), clips, banques d'images libres de droits, archives du domaine public pour les sujets historiques. Chaque image garde sa source et sa licence.
- **Un rendu par morceaux.** Le rendu actuel tourne dans un navigateur, avec un délai de 12 minutes dans le workflow GitHub. Dix minutes de vidéo, c'est 18 000 images : il faut rendre chapitre par chapitre, puis assembler (ffmpeg sait coller des MP4 sans réencoder).
- **Un coût annoncé.** Les clips et la voix sont facturés par MiniMax. Avant de lancer une longue vidéo, l'outil devrait donner une estimation (nombre de clips, minutes de voix, temps de rendu) et attendre l'accord de Ben.

## Améliorations, par priorité

Chaque piste dit pourquoi, où regarder, et dans quelle direction aller. Ce sont des orientations : Claude Code est libre de la mise en œuvre.

### 1. Le meilleur rédacteur partout

- **Pourquoi** : « Produire la vidéo finale » et le MCP passent par le rédacteur le plus simple, dont les règles interdisent encore personnes et voix off, alors qu'ils ajoutent ensuite une voix. Le rédacteur de mise en scène, bien meilleur, reste dans l'admin.
- **Où** : lib/marketing/motion/ai.ts (RULES l. 18 à 32, STAGING\_RULES l. 163 à 183), server.ts (produceFinalVideo, vers l. 544 à 583), lib/mcp/tools-write.ts.
- **Piste** : faire passer toutes les productions par la mise en scène, retirer les interdits devenus faux, et laisser au modèle le choix du traitement tant que le schéma du scénario est valide.

### 2. Le récit d'abord, la voix comme fil

- **Pourquoi** : la voix est déduite des textes affichés, d'un seul bloc, et les scènes sont ajustées après. Un bon récit dit plus que ce qui est écrit à l'écran, et chaque image doit tomber au moment où la voix en parle.
- **Où** : voice.ts (spoken(), fitPlansToVoice), soundtrack.ts (l. 65), server.ts (ensureVoice), storyboard.ts.
- **Piste** : laisser le rédacteur écrire, pour chaque moment, ce qui est dit, à côté de ce qui est affiché (souvent plus court). Lire la voix moment par moment pour connaître la durée de chacun, et caler les scènes dessus. Garder l'ajustement actuel comme filet de sécurité.

### 3. Choisir l'image d'après le sens

- **Pourquoi** : la graine choisit la variante de chaque scène au hasard, le rythme d'apparition est le même pour tous les tons, et le ton du concept n'est lu nulle part.
- **Où** : style.ts (l. 129 à 151), timeline.ts (paceFor), storyboard.ts (concept), draw.ts.
- **Piste** : garder la graine pour la variété de surface (fond, entrées), mais laisser le rédacteur dire, pour chaque moment, ce qu'on doit voir et pourquoi, en une phrase libre. Brancher le ton sur le tempo, les transitions et la musique.

### 4. Du blog au short, en un geste

- **Pourquoi** : c'est le cas d'usage principal, et le chemin n'existe pas encore (voir plus haut).
- **Où** : lib/mcp/tools-blog.ts, lib/mcp/tools-write.ts, server.ts (createAnimation), lib/marketing/plan.ts (ALL\_DESTINATIONS), prisma/schema.prisma (lien entre une animation et un article).
- **Piste** : accepter un article comme point de départ, mettre son adresse dans l'appel à l'action, et proposer le short au moment de la publication. L'histoire se construit à partir de l'article, pas d'un gabarit.

### 5. Sous-titres et formats par plateforme

- **Pourquoi** : beaucoup regardent les shorts sans le son, et YouTube horizontal manque.
- **Où** : storyboard.ts (MOTION\_FORMATS, MAX\_TOTAL\_SECONDS, MAX\_SCENES), draw.ts (zones de texte), export.ts.
- **Piste** : des sous-titres incrustés calés sur la voix, dans la charte, désactivables ; un format 16:9 ; des durées et des zones sûres lues dans un réglage par format.

### 6. Plus de sources d'images

- **Pourquoi** : 18 types de scènes sur 20 sont des cartes, les clips sont rares, bouclés et voilés, et l'image fixe générée n'est pas utilisée dans les vidéos.
- **Où** : server.ts (l. 269), lib/minimax.ts, draw.ts (drawClip), brand.ts.
- **Piste** : utiliser l'image fixe générée comme plan avec mouvement de caméra, donner une image de départ aux clips pour garder un même personnage, alléger le voile quand le plan porte la scène, et ouvrir la porte aux banques d'images et aux archives, avec leur licence.

### 7. Le MCP au niveau de l'admin

- **Pourquoi** : le MCP n'a ni la mise en scène, ni l'audit, ni noVoice, ni le concept, ni les images fixes ; il limite à 8 scènes au lieu de 10 ; sa description dit encore « sans personnes » ; et le rédacteur par défaut est à vérifier dans les réglages. La perte des champs à l'édition est corrigée dans la branche CTF Factory.
- **Où** : lib/mcp/tools-write.ts (outil animations, l. 398 à 503).
- **Piste** : exposer ce que l'admin sait faire, avec des descriptions à jour.

### 8. Relire les images, pas seulement les mots

- **Pourquoi** : l'audit ne voit pas si une scène est lisible, si elle illustre bien ce que dit la voix, ou si trois cartes identiques se suivent.
- **Où** : audit.ts, still.ts (drawSceneStill existe déjà).
- **Piste** : rendre une image par scène et la faire juger par un modèle qui voit les images, puis corriger, comme l'audit le fait déjà pour les mots.

### 9. Partir d'une simple demande, avec recherche

- **Pourquoi** : aujourd'hui, la matière vient du post ou de la cohorte. Pour « la Révolution française en 10 minutes », il faut d'abord chercher et vérifier.
- **Où** : server.ts (createAnimation), ai.ts, le MCP.
- **Piste** : une étape de recherche qui produit des notes sourcées, gardées avec la vidéo, sur lesquelles le récit s'appuie. Ben peut les relire avant le rendu.

### 10. Les vidéos longues

- **Pourquoi** : voir la section plus haut.
- **Où** : storyboard.ts (limites), export.ts et render-animation.yml (rendu), server.ts.
- **Piste** : un plan de chapitres, un scénario par chapitre, un rendu par chapitre puis l'assemblage, et une estimation du coût avant de lancer.

### 11. Une musique qui suit l'histoire

- **Pourquoi** : une seule ambiance par vidéo, et une baisse sous la voix toujours identique.
- **Où** : music.ts, soundtrack.ts.
- **Piste** : laisser l'ambiance changer avec les chapitres ou le ton, faire respirer la musique dans les silences, et la faire monter vers l'appel à l'action.

## La branche CTF Factory

Branche claude/ctffactory-brand-studio du dépôt CISSP Bootcamp, un commit, non fusionnée, sans pull request pour l'instant : [voir la branche](https://github.com/benyG/cisspbootcamp/tree/claude/ctffactory-brand-studio).

**Ce qu'elle ajoute.** Un scénario peut porter brand: "ctffactory". La vidéo est alors signée « CTF Factory · ctffactory.com », tous les gabarits prennent la palette du dépôt CTF Factory (scène vert profond, vert néon pour l'accent, blanc cassé pour le texte), et les clips MiniMax lancés ensuite reçoivent ces couleurs dans leur consigne. Sans ce champ, rien ne change : les couleurs du site sont rendues à l'identique.

**Ce qu'elle corrige au passage.** L'édition par le MCP gardait seulement les scènes, la musique, la graine et les bruitages, et perdait le concept, la voix et noVoice. Elle garde maintenant tout ce qu'elle ne change pas.

**Fichiers touchés** : lib/marketing/brand.ts, lib/marketing/motion/draw.ts, server.ts, storyboard.ts, lib/minimax.ts, lib/mcp/tools-write.ts, les deux pages qui affichent une animation, et un test (tests/studio-brand.test.ts).

**Vérifié** : vérification des types sans erreur, et les 1 222 tests passent. Je n'ai pas pu regarder le rendu à l'œil, faute de canvas dans mon environnement.

**Ce qu'elle ne fait pas encore** :

- le logo et le robot de CTF Factory ne sont pas dessinés dans la vidéo, il faudrait charger des images dans le canvas ;
- le texte reste écrit pour l'audience de la cohorte choisie, et l'appel à l'action pointe vers ses destinations : pour une vidéo CTF Factory, il faut décrire le produit dans la consigne et corriger l'adresse de l'appel à l'action ;
- à terme, une vraie liste de marques et de produits (nom, audience, palette, logo, adresses) remplacerait ce champ, et servirait aussi à d'autres produits.

**Pour tester** :

1. Créer une animation depuis l'admin ou le MCP, sans clips (footage à false).
2. Avec le MCP : action edit, brand ctffactory. L'aperçu de l'éditeur passe aux couleurs de CTF Factory.
3. Lancer ensuite les clips (action shots), pour qu'ils prennent les bonnes couleurs, puis le rendu.
4. brand none revient à la marque de la cohorte.
