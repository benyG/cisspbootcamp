# Travailler avec EBOS pour les réseaux sociaux : mode d'emploi

La SPG est le service d'EBOS qui publie sur les réseaux sociaux. Trois règles :

- **Formations prépare et envoie, la direction décide.** Pour un compte confié à EBOS, il n'y a aucun accord à donner ici : la direction autorise dans EBOS, « À autoriser », ou coche « Publier sans mon accord » et les publications partent seules.
- **Les vidéos restent au studio.** Une vidéo faite pour ExamBoot ou CTFFactory n'est ni envoyée ni copiée. Le studio la déclare à EBOS, la marque la cite dans sa publication, et EBOS vient lire le fichier ici au moment de publier.
- **Le studio ne publie que pour CISSP Bootcamp et Bâtisseur IA.** Pour ExamBoot, CTFFactory ou toute autre marque, il fabrique la vidéo et la déclare. Il ne l'envoie sur aucun réseau, même si un compte de la marque est encore relié ici.
- **Les blogs ne passent pas par EBOS.** Un article se valide et se publie dans cette application.

## Livrer une vidéo à un autre produit

1. Ouvrez Admin › Prise MCP › Demandes. La vidéo rendue y attend, sous « Livraison d'une vidéo à une autre marque ».
2. Regardez la vidéo, puis cliquez « Valider ».
3. La mission passe à « Livrée » et la vidéo est déclarée à EBOS dans la foulée.
4. Pour le vérifier, ouvrez la page de la vidéo (Marketing › Animation, puis la vidéo). Le cadre « La vidéo » indique « Déclarée à EBOS le … ».

Une vidéo faite pour une marque enregistrée, sans mission, suit le même chemin : elle est déclarée quand vous la validez dans Demandes. Son état devient « confiée à EBOS ».

Une vidéo **longue** faite pour une autre marque ne peut pas encore être lue par EBOS. Téléchargez son MP4 depuis sa page.

## Retirer les comptes d'une autre marque

1. Ouvrez Admin › Marques, puis la marque.
2. Sous « Comptes de publication », cliquez « Déconnecter » pour chaque compte.
3. Reliez ces comptes dans EBOS, « Social Gateway ».

## Déclarer une vidéo à la main, ou de nouveau

À faire si la page de la vidéo indique « Pas encore déclarée à EBOS », ou si la vidéo a été rendue de nouveau.

1. Ouvrez la page de la vidéo.
2. Dans le cadre « La vidéo », cliquez « Déclarer à EBOS », ou « Déclarer de nouveau ».
3. Si la déclaration n'aboutit pas, la raison s'affiche. Corrigez-la avec le tableau ci-dessous, puis cliquez de nouveau.

Vous pouvez déclarer la même vidéo plusieurs fois : EBOS garde une seule fiche, à jour.

Sans action de votre part, l'application déclare aussi les vidéos déjà validées qu'EBOS ne connaît pas, y compris les plus anciennes, sauf celles que le studio a déjà envoyées lui-même sur un réseau : pour celles-là, la page vous prévient et vous décidez. Elle en traite trois par passage, et une nouvelle tentative par jour pour celles qui n'ont pas abouti. Cette reprise suit l'automatisation « Publications programmées » (Garde-fous) : en pause, seul le bouton déclare.

| Message affiché | Quoi faire |
|---|---|
| Liaison avec EBOS non configurée | Suivez « Relier Formations à EBOS » ci-dessous |
| Révision 12 ou plus attendue | Installez la dernière version d'EBOS, puis déclarez de nouveau |
| `view_url` : page du site déclaré dans `media_sources` | Dans EBOS, l'adresse des médias de Formations doit avoir exactement le même hôte que `NEXT_PUBLIC_APP_URL` (avec ou sans `www.`) |
| `brand_id` : marque inconnue | Ajoutez d'abord le produit et sa marque dans EBOS |
| Le MP4 est introuvable dans le stockage | Relancez le rendu de la vidéo, puis déclarez-la de nouveau |
| SPG injoignable | Attendez quelques minutes et cliquez de nouveau |

## Voir la vidéo avant de l'autoriser

1. Dans EBOS, « À autoriser », cliquez « Voir la vidéo ».
2. La page de la vidéo s'ouvre dans le studio. Si besoin, connectez-vous avec votre compte Google habituel.
3. Lisez la vidéo, puis revenez dans EBOS pour autoriser la publication.

## Confier un post de CISSP Bootcamp ou de Bâtisseur IA à EBOS

1. Programmez le post comme d'habitude (Marketing, choix du jour).
2. Le jour venu, si le compte du réseau est confié à EBOS, l'application lui envoie le post. Elle ne publie rien elle-même.
3. La direction l'autorise dans EBOS, « À autoriser ». Si « Publier sans mon accord » est coché pour Formations, il part seul.
4. Le post passe à « publié » quand EBOS confirme. S'il n'est pas parti, la raison est notée sur le post.

Un compte resté en mode « Local » (Admin › Marques › Registre des comptes de publication) continue de publier depuis cette application.

Les vidéos de ces deux marques publiées directement par le studio (YouTube, TikTok) ne partent pas sur un compte confié à EBOS : passez par un post programmé.

## Relier Formations à EBOS

1. Dans EBOS, créez l'accès de Formations (rôle `product`, produit `formations`) et copiez son jeton.
2. Dans Vercel, variables du projet, saisissez-le directement. Ne le collez jamais dans une conversation ni dans le dépôt.
   - `SPG_URL` : l'adresse de la SPG, en https ;
   - `SPG_TOKEN` : le jeton.
3. Dans EBOS, déclarez l'adresse des médias de Formations : `<NEXT_PUBLIC_APP_URL>/api/spg/media`, adressage `ref_query`, types `video/mp4`, `image/png` et `application/pdf`.
4. Créez un jeton de lecture pour la SPG. Donnez le jeton à EBOS et mettez son empreinte sha256 dans Vercel, `SPG_MEDIA_TOKEN_SHA256`.
5. Pour les posts de CISSP Bootcamp et de Bâtisseur IA, ajoutez les valeurs lues dans EBOS : `SPG_POLICY_ID`, `SPG_POLICY_VERSION` et `SPG_CAMPAIGNS` (une campagne par marque).
6. Redéployez, puis déclarez une vidéo livrée pour vérifier la liaison.

## Repères pour le développement

| Sujet | Où |
|---|---|
| Client de la SPG (comptes, missions, résultats, déclaration) | `lib/publishing/spg.ts` |
| Envoi d'un post programmé | `lib/publishing/spg-post.ts`, `lib/marketing/schedule.ts` |
| Choix entre connecteur local et SPG | `lib/publishing/port.ts`, `lib/publishing/gate.ts` |
| Déclaration d'une vidéo et reprise | `lib/production/declare.ts`, `app/api/cron/posts/route.ts` |
| Lecture d'un média par la SPG | `app/api/spg/media/route.ts` |
| Contrats d'EBOS épinglés | `contracts/ebos/publication/` (`PIN.json`) |
| Journal | `actions_log` : `spg_production_declared`, `spg_production_declare_failed` (avec la raison) |

- Une déclaration demande à la SPG la révision 12 du contrat, ou une plus récente. Les autres appels n'ont pas cette exigence.
- Un compte confié à EBOS ne repasse jamais par le connecteur local, même si la SPG ne répond pas.
- Pour mettre à jour les contrats : copiez `contracts/publication/` d'EBOS dans `contracts/ebos/publication/`, notez le commit dans `PIN.json`, puis lancez `tests/publishing-spg.test.ts`, qui vérifie chaque empreinte.
