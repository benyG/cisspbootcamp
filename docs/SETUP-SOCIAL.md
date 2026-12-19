# Publication directe : YouTube, TikTok, Instagram

Mission 2, piste 14. Quand Ben valide une vidéo du studio (Admin › Prise MCP › Demandes, demande « Publier une vidéo du studio »), elle part telle quelle sur chaque réseau que la charte de la marque nomme, **sur les comptes de cette marque**. Rien n'est publié sans cette validation.

**CISSP Bootcamp et Bâtisseur IA seulement.** Une vidéo faite pour ExamBoot, CTFFactory ou une autre marque n'est jamais publiée d'ici : elle est déclarée à EBOS, qui publie (voir [SPG-CONSOMMATEUR-FORMATIONS.md](SPG-CONSOMMATEUR-FORMATIONS.md)).

Chacune de ces deux marques connecte ses comptes une fois dans **Admin › Marques › Comptes de publication**. Les jetons sont chiffrés (même clé que Google Agenda, `GOOGLE_TOKEN_ENCRYPTION_KEY`) et renouvelés seuls quand le réseau le permet.

Ce document liste ce qu'il faut configurer côté serveur. La configuration détaillée de chaque application (création, revue des réseaux) sera faite avec Ben.

## YouTube

1. Google Cloud, projet de l'admin : activer **YouTube Data API v3**.
2. Client OAuth existant (`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`) : ajouter l'URI de redirection `https://www.cisspbootcamp.online/api/social/youtube/callback`.
3. Écran de consentement : ajouter les portées `youtube.upload` et `youtube.readonly`. Tant que l'application n'est pas vérifiée par Google, les vidéos envoyées par l'API restent **privées** : demander la vérification (audit) avant la première vraie publication.
4. Quota : un envoi coûte environ 1 600 unités sur 10 000 par jour, soit 6 vidéos par jour au plus.

## TikTok

1. developers.tiktok.com : créer une application, produit **Login Kit** et **Content Posting API** (Direct Post).
2. URI de redirection : `https://www.cisspbootcamp.online/api/social/tiktok/callback`.
3. **Préfixe d'URL vérifié** : `https://www.cisspbootcamp.online/api/media/` (TikTok va chercher le MP4 sur notre lien signé, valable peu de temps).
4. Variables Vercel : `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`.
5. Tant que TikTok n'a pas audité l'application, les publications ne sont visibles que par leur auteur (`SELF_ONLY`) : l'application choisit toujours la confidentialité la plus publique que le compte autorise.

## Instagram

1. Même application Meta que la page Facebook (`META_APP_ID` / `META_APP_SECRET`, voir `SETUP-META.md`).
2. Ajouter l'URI de redirection `https://www.cisspbootcamp.online/api/social/instagram/callback`.
3. Le compte Instagram de la marque doit être **professionnel** et lié à une Page Facebook dont Ben est administrateur.
4. CISSP Bootcamp publie par défaut avec la Page déjà connectée dans Paramètres › Meta ; Bâtisseur IA peut connecter son propre compte.

## Ce qui se passe à la validation

- La vidéo passe à « validée », puis « publication en cours ».
- Chaque réseau reçoit la vidéo et son texte (titre et description YouTube, légende Instagram, légende TikTok, crédits des images, chapitres d'une vidéo longue).
- Résultat par réseau, visible sur la page de la vidéo : publiée (avec le lien quand le réseau le donne), ou l'erreur.
- Vidéo faite pour un autre produit (ExamBoot, CTFFactory) : elle est aussi déclarée à EBOS (voir `docs/SPG-CONSOMMATEUR-FORMATIONS.md`).
- État final : publiée, publiée en partie, ou échec. Le cron de rappels retente seulement les réseaux en échec, trois passages au plus, et une alerte part à Ben en cas d'échec.

## Registre des comptes locaux (16/12, aligné sur la SPG le 17/12)

Admin › Marques › Registre des comptes de publication liste les **comptes locaux** de cette application (ses connexions historiques), avec leur marque propriétaire ou « Plateforme », leur mode (local pour tous) et les autres marques autorisées à y publier en local.

- **Comptes délégués** : ils sont gérés dans la passerelle centrale d'EBOS (SPG), avec leurs autorisations, Buffer et les quotas. Cette application les lit depuis la SPG, sans en garder de copie qui fasse autorité. La décision de publier se prend dans EBOS (voir `docs/SPG-CONSOMMATEUR-FORMATIONS.md`).
- **Connecteur arrêté** : si ce déploiement n'a pas la clé d'application d'un réseau (par exemple Meta ou TikTok), rien ne part en local sur ce réseau.
- **Registre obligatoire** : chaque publication est décidée par le registre. Un compte nouvellement connecté y est inscrit automatiquement à la première publication, avec ses usages d'avant le registre en « à confirmer ». Si la base ne répond pas, rien ne part : la publication passe en échec, avec la raison, et vous êtes prévenu.

- **Comptes de la plateforme** (LinkedIn, Page Facebook et son Instagram) : CISSP et Bâtisseur IA, qui les utilisent déjà, sont « à confirmer ». Autorisez ou refusez chaque marque.
- **Effet de vos choix** : ils sont enregistrés et journalisés. Ils s'appliquent avant chaque publication (étape 2) : un partage que vous refusez, ou un compte coupé, n'envoie rien et la publication est notée en échec certain, avec la raison (voir `docs/EBOS-PUBLICATION-AUDIT-FORMATIONS.md` §9).
