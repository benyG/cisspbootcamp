# Studio vidéo : missions pour Claude Code (terminé)

> **Statut : terminé.** Les deux missions ont été faites et fusionnées sur main le 16 décembre 2026 (pull request #196). Ce fichier est gardé comme trace : ne l'exécute pas à nouveau.

Ce fichier contient deux missions, à exécuter dans l'ordre, dans une même session. Elles s'appuient sur le rapport docs/STUDIO-VIDEO-RAPPORT.md, qui est sur cette même branche.

Point de départ : la branche claude/studio-missions. C'est main, plus ce fichier et le rapport. Si main a avancé depuis, rebase d'abord cette branche sur main à jour. Crée ensuite ta branche d'intégration à partir d'elle, pour que le rapport et ce fichier restent dans la pull request.

Le but de fond : que Ben puisse dire en quelques mots « une vidéo de 10 minutes sur la Révolution française », et que l'outil fasse lui-même la recherche, le récit, l'illustration, la voix, la musique et la durée, avec des récits vraiment bien illustrés au bout de la chaîne. Le cas d'usage principal reste le short de storytelling qui accompagne chaque article de blog et invite à cliquer sur le lien.

## Règles valables pour les deux missions

- Les pistes sont des orientations, pas des consignes figées : le modèle garde la main sur la mise en scène tant que le scénario reste valide.
- Le moteur de #193 (brand-kit.v1, production-mission.v1, coût annoncé avant rendu, relais d'assets) fait foi : construis dessus, ne le double pas.
- Un commit par piste, avec ses tests, et pnpm typecheck, pnpm lint et pnpm test au vert.
- Les tests de non-régression par hash (tests/motion-brand-regression.test.ts) restent verts, sauf là où une piste change volontairement le rendu : dans ce cas, dis-le et explique pourquoi avant de mettre à jour les hash.
- Une seule pull request en brouillon pour tout le travail, avec un résumé par piste.
- Aucun appel payant (plans et voix MiniMax, rendus) sans l'accord de Ben, coût annoncé d'abord.
- Ne fusionne rien sur main, ne touche pas au déploiement, et ne supprime aucune branche sans l'accord de Ben.

## Mission 1 : ramener les pistes 1, 2, 3, 4, 5, 7 et 8 sur main

Contexte : les pistes 1, 2, 3, 4, 5, 7 et 8 du rapport ont été faites sur des branches empilées, de claude/studio-p1-staging à claude/studio-p8-image-review. Elles sont parties de la branche claude/ctffactory-brand-studio, pas de main. Depuis, main a reçu #193 (le moteur vidéo pour n'importe quelle marque, avec brand-kit.v1 et production-mission.v1) et #194 (l'équipe IA et l'agent Videographer). La pile entre en conflit avec main dans 9 fichiers, dont draw.ts, ai.ts, server.ts, style.ts, tools-write.ts, lib/ai/writer.ts et prisma/schema.prisma.

But : ramener ces 7 pistes sur main, proprement, sans rien perdre de ce que #193 et #194 ont apporté.

1. Lis d'abord docs/production/README.md et le code de #193 (lib/brand-kit, lib/marketing/motion/kit.ts, lib/production), puis les 7 commits des pistes.
2. Laisse de côté le commit 9571d0b (« Add CTF Factory as an opt-in brand of the motion studio ») : #193 le remplace.
3. Refais les pistes une par une, dans l'ordre 1, 2, 3, 4, 5, 7, 8. Quand un conflit oppose une piste au moteur de #193, c'est le moteur de #193 qui fait foi : adapte la piste à lui, pas l'inverse.
4. Vérifie que chaque piste marche aussi pour une marque passée par une mission (CTF Factory), et pas seulement pour CISSP et IA : voix plan par plan, sous-titres, formats, phrase « ce qu'on doit voir », relecture des images. Fusionne proprement les deux migrations Prisma.
5. Mets à jour la compétence et les outils de l'agent Videographer (#194) pour qu'il connaisse les nouvelles possibilités : short depuis un article de blog, formats, sous-titres, traitements, audit.
6. Pousse la branche d'intégration et ouvre la pull request en brouillon.
7. Propose à Ben un test réel : une vidéo par format (vertical, 16:9, carré, portrait), dont un short tiré d'un article de blog publié et une vidéo CTF Factory. Annonce d'abord ce que ça coûte, et attends son accord.

## Mission 2 : les pistes 6, 11, 9 et 10

Une fois la mission 1 terminée et verte, continue sur la même branche d'intégration, dans l'ordre 6, 11, 9 puis 10. La 10 vient en dernier parce qu'elle s'appuie sur les trois autres.

**Piste 6, plus de sources d'images.** Aujourd'hui presque toutes les scènes sont des cartes, les clips sont rares, bouclés et voilés, et l'image fixe générée ne sert pas dans les vidéos. Va vers : l'image fixe générée utilisée comme plan avec mouvement de caméra ; une image de départ donnée aux clips pour garder le même personnage ou le même lieu d'une scène à l'autre ; un voile plus léger quand le plan porte la scène ; et une ouverture vers les banques d'images libres de droits et les archives du domaine public. Chaque image garde sa source et sa licence, visibles dans l'admin. Regarde server.ts, lib/minimax.ts, draw.ts (drawClip), brand.ts et le relais d'assets de #193.

**Piste 11, une musique qui suit l'histoire.** Aujourd'hui une seule ambiance par vidéo et une baisse sous la voix toujours identique. Va vers : une ambiance qui change avec le ton ou le chapitre, une musique qui respire dans les silences de la voix, et qui monte vers l'appel à l'action. Regarde music.ts et soundtrack.ts.

**Piste 9, partir d'une simple demande, avec recherche.** Aujourd'hui la matière vient d'un post ou d'une cohorte. Va vers : une étape de recherche qui produit des notes sourcées (faits, dates, citations, avec leurs liens), gardées avec la vidéo, sur lesquelles le récit s'appuie sans inventer. Ben doit pouvoir relire et corriger ces notes dans l'admin avant le rendu. Le point d'entrée doit exister dans l'admin et dans le MCP (une phrase libre, une durée, un format, une marque éventuelle). Regarde createAnimation dans server.ts, ai.ts et lib/mcp/tools-write.ts.

**Piste 10, les vidéos longues** (5 à 15 minutes, YouTube 16:9 surtout). Une vidéo de 10 minutes n'est pas un short en plus long. Va vers :

- un plan de chapitres d'abord (idée et durée de chacun), puis un scénario par chapitre écrit et relu séparément ;
- du rythme, avec des moments rapides et lents et un retour régulier à la question de départ ;
- de la variété visuelle sur la durée : cartes, frises, schémas animés, images fixes en mouvement, clips, archives, un personnage ou un lieu qui revient ;
- un rendu chapitre par chapitre puis un assemblage sans réencodage, parce que le rendu actuel ne tiendra pas 18 000 images d'un coup dans le délai du workflow (export.ts, render-animation.yml) ;
- des chapitres YouTube générés pour la description ;
- une estimation chiffrée avant tout lancement (nombre de clips, minutes de voix, temps de rendu).

Relève les limites de storyboard.ts seulement pour ce mode, sans changer les shorts.

**Pour les quatre pistes** : mets à jour la compétence et les outils de l'agent Videographer pour qu'il sache s'en servir, et ajoute tout à la même pull request en brouillon.

**Essais à proposer ensuite**, en plus de ceux de la mission 1 : une vidéo d'environ 2 minutes à partir d'une simple phrase avec recherche, puis, si elle convient à Ben, une vidéo de 10 minutes sur la Révolution française. Annonce le coût de chacune avant, et attends son accord avant tout appel payant.

## Le résultat attendu

- **Une vidéo longue** : Ben donne une phrase, relit les notes sourcées, valide le plan de chapitres et son coût, puis reçoit un MP4 16:9 avec voix off, images calées sur la voix, musique qui suit les chapitres, sous-titres, chapitres YouTube et liste des sources d'images.
- **Un short de blog** : un bouton « Créer le short » sur un article publié donne 30 à 60 secondes de récit vertical sous-titré, qui finit sur l'invitation à lire l'article, déclinable en carré et en 16:9.
- **Une autre marque** (CTF Factory) : la même chose, avec ses couleurs, son logo et sa signature.
- Rien n'est publié automatiquement.
