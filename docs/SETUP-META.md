# Facebook et Instagram : le pas-à-pas pour Ben

Ce guide connecte votre **Page Facebook** et le **compte Instagram professionnel** qui lui est lié. Une fois connectés, l'application publie seule sur ces deux canaux, comme elle le fait sur LinkedIn. Comptez 30 à 45 minutes, en une seule fois.

**Ce que vous faites :** les comptes, l'application Meta, les deux clés sur Vercel et un clic sur « Connecter ».

**Ce que fait l'application :** le reste. Elle garde le jeton chiffré, fournit aux publications des liens temporaires vers les visuels, convertit les images en JPEG pour Instagram, attend le traitement des Reels, puis publie. Elle vous écrit en cas d'erreur.

> Les menus de Meta changent souvent de nom. Si un libellé ne correspond pas exactement, cherchez l'intitulé le plus proche. Si vous bloquez, faites une capture d'écran et envoyez-la-moi.

---

## Étape 1 : préparer les comptes (10 min)

1. **Page Facebook.** Vous devez être administrateur de la Page de CISSP Bootcamp, avec un accès complet à la Page.
2. **Instagram en compte professionnel.**
   1. Dans l'application Instagram, ouvrez **Profil › menu ☰ › Type de compte et outils**.
   2. Choisissez **Passer à un compte professionnel**, puis **Entreprise** (ou **Créateur**).
3. **Lier Instagram à la Page.**
   1. Sur Facebook, ouvrez la Page, puis **Paramètres › Comptes liés › Instagram › Connecter le compte**.
   2. Si ce menu n'apparaît pas, passez par **Meta Business Suite** (business.facebook.com) : **Paramètres › Comptes Instagram › Ajouter**.
4. **Portefeuille d'entreprise (recommandé).** Dans Meta Business Suite, vérifiez que la Page et le compte Instagram appartiennent à votre portefeuille d'entreprise (Business Manager). Cela évite des refus d'autorisation plus tard.

✅ **Contrôle.** Dans Meta Business Suite, la Page et le compte Instagram apparaissent côte à côte.

---

## Étape 2 : créer l'application Meta (15 min)

1. Allez sur **developers.facebook.com** et connectez-vous avec votre compte Facebook (celui qui administre la Page).
   - Lors d'une première visite, Meta demande de **devenir développeur** : vous acceptez les conditions et confirmez par SMS.
2. Ouvrez **Mes applications › Créer une application**.
   - **Nom** : « CISSP Bootcamp Publication ». **E-mail de contact** : le vôtre.
   - **Cas d'usage** : cochez celui qui permet de **gérer une Page** (publier du contenu sur la Page), puis celui qui permet de **publier sur Instagram via la connexion Facebook**. Selon la version de l'écran, l'intitulé ressemble à « Gérer tout sur votre Page » et « Gérer les messages et le contenu sur Instagram ».
   - Si l'écran demande un **type d'application**, choisissez **Entreprise**.
   - **Portefeuille d'entreprise** : rattachez l'application au vôtre.
3. **Autorisations.** Dans le tableau de bord de l'application, ouvrez chaque cas d'usage (**Personnaliser** ou **Autorisations et fonctionnalités**) et ajoutez ces autorisations :
   - `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `business_management` ;
   - `instagram_basic`, `instagram_content_publish`.
4. **Facebook Login › Paramètres**, ou **Facebook Login for Business › Paramètres** :
   - **URI de redirection OAuth valides** : `https://cisspbootcamp.online/api/meta/callback`
   - « Connexion OAuth client » et « Connexion OAuth Web » : **Oui**.
   - Enregistrez.
5. **Paramètres de l'application › Général** :
   - **Domaines de l'application** : `cisspbootcamp.online`.
   - **URL de la politique de confidentialité** : `https://cisspbootcamp.online/confidentialite`.
   - **Catégorie** : Éducation. Ajoutez une **icône** (le logo, 1024 × 1024).
   - Enregistrez, puis notez l'**ID de l'application** et la **Clé secrète** (bouton « Afficher »).

> **Mode Développement.** Laissez l'application en **mode Développement**. Vous en êtes l'administrateur : Meta vous laisse accorder ces autorisations sur **vos propres** Page et compte Instagram sans « examen de l'application ». Si, à l'étape 4, Meta refuse une autorisation en demandant un examen ou une vérification d'entreprise, envoyez-moi le message exact : je vous guiderai pour l'examen, qui demande une courte vidéo de démonstration que je vous préparerai.

---

## Étape 3 : les clés sur Vercel (5 min)

1. Ouvrez **Vercel › projet cisspbootcamp › Settings › Environment Variables**. Ajoutez, pour l'environnement **Production** :
   - `META_APP_ID` = l'ID de l'application ;
   - `META_APP_SECRET` = la clé secrète.
2. Ouvrez **Deployments**, puis sur le dernier déploiement : **… › Redeploy**.

Ces valeurs ne passent jamais par moi : copiez-les vous-même.

*(Seulement si vous administrez plusieurs Pages : ajoutez aussi `META_PAGE_ID` = l'identifiant de la Page de CISSP Bootcamp. Il figure dans **Page › À propos › Transparence de la Page**. Sans lui, l'application prend la première Page.)*

---

## Étape 4 : connecter (2 min)

1. Dans l'admin, ouvrez **Paramètres › Facebook et Instagram** et cliquez **Connecter Facebook et Instagram**.
2. Dans la fenêtre Meta :
   - choisissez **la Page de CISSP Bootcamp** et **son compte Instagram** ;
   - **acceptez toutes les autorisations** demandées.
3. De retour dans l'admin, la page affiche **« Page connectée : … »** et **« Instagram : @… »**.

✅ **C'est branché.** La page Santé affiche Facebook et Instagram en vert.

---

## Étape 5 : laisser le système publier

1. Dans **Cycle de la semaine › Publication autonome**, vérifiez que le mode est **Actif** et que les publics voulus sont cochés.
2. Dès le cycle suivant, Claude peut prévoir des posts **Facebook** et **Instagram** dans le plan.
   - ChatGPT écrit le texte, au format de chaque canal.
   - Le système produit le visuel : une photo, ou une vidéo avec voix off, publiée en **Reel** sur Instagram.
   - Les contrôles et la relecture de Claude passent avant chaque publication.
   - Le post part le jour prévu. Vous recevez un e-mail et pouvez le **déprogrammer** jusque-là.

**Bon à savoir**
- Instagram publie **toujours avec un visuel**, et les liens ne sont **pas cliquables** dans une légende. Le texte met donc le lien seul sur sa dernière ligne ; pensez à garder le lien du site **en bio**.
- Instagram limite à **50 publications par 24 h**, largement au-delà de notre rythme.
- Le jeton de Page ne s'arrête pas tout seul, mais un changement de mot de passe Facebook ou un retrait d'autorisation le coupe. L'alerte d'intégration vous prévient alors : il suffit de cliquer **Reconnecter**.
- Les carrousels (documents PDF) restent réservés à LinkedIn. Sur Facebook et Instagram, le système choisit une photo ou une vidéo.

---

## En cas de problème

| Ce que vous voyez | Ce qu'il faut faire |
|---|---|
| « META_APP_ID et META_APP_SECRET ne sont pas encore sur Vercel » | Étape 3, puis redéployer. |
| « URL bloquée » ou « redirect_uri » dans la fenêtre Meta | Recopier exactement l'URI de l'étape 2.4 (https, sans barre finale). |
| « Aucune Page Facebook trouvée » | Reconnecter en **cochant la Page** dans la fenêtre Meta. |
| « Aucun compte Instagram professionnel lié » | Étape 1.2 et 1.3, puis **Reconnecter**. |
| « permission manquante » | Étape 2.3 (ajouter l'autorisation citée), puis **Reconnecter** en acceptant tout. |
| « Meta a refusé le jeton » | Cliquer **Reconnecter**. |
