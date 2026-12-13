# Audit SEO — CISSP Bootcamp et Bâtisseur IA

11/12/2026. Deux sites, une seule application : `www.cisspbootcamp.online` et `batisseur-ia.com`.

Méthode : `robots.txt`, `sitemap.xml` et redirections lus **en production** ; HTML rendu de chaque page publique lu sur un serveur local (même code que la production) ; métadonnées vérifiées dans le code. Non mesuré ici : la vitesse réelle (Core Web Vitals) et les données de Google Search Console, auxquelles cette session n'a pas accès.

## Synthèse

| | CISSP Bootcamp | Bâtisseur IA |
|---|---|---|
| Bases techniques (robots, sitemap, HTTPS, `lang="fr"`, un H1 par page, textes alternatifs) | Présentes | Présentes |
| Domaine annoncé à Google | **Faux** : sans `www`, qui redirige | Correct |
| Adresse canonique | Absente sur presque toutes les pages | Présente sur les pages clés |
| Données structurées (JSON-LD) | **Aucune** | **Aucune** |
| Pages d'acquisition dans le sitemap | Scanner et test manquants | Guide en trop |
| Image de partage | Identique partout, titre de partage identique partout | Absente sur Diagnostic et Entreprises |
| Contenu pour se positionner | Faible : 5 pages utiles, pas d'articles | Faible : 3 pages utiles, pas d'articles |

Le site est propre techniquement, mais il est **invisible sur les recherches** : peu de pages, peu de texte, et des signaux contradictoires sur le domaine CISSP. Les correctifs techniques (P1, P2) prennent une demi-journée ; ce qui fera venir du trafic, c'est le contenu (P3).

## P1 — À corriger en premier (bloquant ou contradictoire)

### 1. CISSP : Google reçoit le mauvais domaine
`cisspbootcamp.online` redirige (308) vers `www.cisspbootcamp.online`, mais `NEXT_PUBLIC_APP_URL` vaut `https://cisspbootcamp.online`. Conséquences en production :
- les 12 adresses du `sitemap.xml` sont toutes des redirections ;
- `robots.txt` annonce `Sitemap: https://cisspbootcamp.online/sitemap.xml` ;
- la canonique de `/entreprises` pointe vers une redirection ;
- les images de partage (`og:image`) et liens des e-mails passent par une redirection.

Correctif : choisir **un** domaine. Le plus simple : mettre `NEXT_PUBLIC_APP_URL=https://www.cisspbootcamp.online` sur Vercel (production), puis redéployer. Vérifier ensuite les URI de redirection Google OAuth et LinkedIn, qui sont construites avec cette variable (`.env.example`, lignes 28 et 37). Alternative : faire de l'adresse sans `www` le domaine principal dans Vercel.

### 2. CISSP : pas d'adresse canonique
Seule `/entreprises` en déclare une. Les liens partagés avec `?utm_…` ou `?ref=` créent des doublons. Correctif : `alternates: { canonical: "/" }` dans `app/layout.tsx` (relatif, avec `metadataBase`) et une canonique par page publique (`/demarrer`, `/conseil`, `/conseil/[code]`, `/scanner`, `/test`, `/rdv`).

### 3. Sitemaps incohérents avec les pages
- CISSP : manquent `/scanner` (l'analyse de profil, porte d'entrée principale) et `/test` (5 questions d'entraînement). Ce sont les pages qui répondent aux recherches « test CISSP », « suis-je prêt pour le CISSP ».
- Bâtisseur IA : `/guide` est dans le sitemap mais en `noindex` ; le retirer (ou le rendre indexable).
- CISSP : `/inscription` est indexable avec 26 mots et la description de l'accueil : la passer en `noindex, follow`. Idem `/scanner/merci`, `/inscription/merci`, `/rdv/confirme`, `/conseil/merci`, qui n'ont pas de métadonnées propres.

### 4. Bâtisseur IA affiche l'icône du CISSP
Sur `batisseur-ia.com`, le HTML déclare `/favicon.ico` et `/apple-icon.png`, qui sont ceux du CISSP, avant l'icône SVG du Bâtisseur IA. Google peut afficher l'icône CISSP à côté des résultats Bâtisseur IA. Correctif : un `favicon.ico` et un `apple-icon.png` propres au Bâtisseur IA, servis sur son domaine. À vérifier aussi : que `/ia/icon-….svg` répond bien sur `batisseur-ia.com`.

## P2 — Gains rapides (une demi-journée)

### 5. Données structurées (JSON-LD), absentes partout
C'est ce qui permet les résultats enrichis et une bonne lecture par les moteurs IA (ChatGPT, Perplexity, Google AI Overviews).
- **CISSP, accueil** : `Organization` (nom, logo, réseaux), `Course` (Bootcamp CISSP, langue fr, prestataire) avec `CourseInstance` pour chaque cohorte ouverte (dates, en ligne, prix) — les dates viennent déjà de la base.
- **CISSP, `/demarrer`** : `Course` pour le CC d'ISC².
- **CISSP, `/conseil/[code]`** : `Service` avec prix.
- **CISSP, FAQ de l'accueil** : `FAQPage` (Google n'affiche plus ces résultats enrichis pour la plupart des sites, mais les moteurs IA les lisent).
- **Bâtisseur IA, accueil** : `Organization` (ExamBoot) et `Course` (6 journées) avec `CourseInstance`.
- **Bâtisseur IA, `/entreprises`** : `Service` (automatisation des processus) et `FAQPage`.
- Fil d'Ariane (`BreadcrumbList`) sur les sous-pages.

### 6. Titres et descriptions de partage
- CISSP : toutes les pages partagent le même `og:title` (« Bootcamp CISSP en français, avec un coach ») et la même image. Un lien `/conseil` partagé sur LinkedIn ou WhatsApp affiche donc l'accueil. Donner à chaque page son `openGraph.title`, sa `description` et son `url`.
- Bâtisseur IA : `/diagnostic` et `/entreprises` n'ont **pas d'image de partage** (leur bloc `openGraph` remplace celui du parent sans image). Ajouter une image, idéalement une par page (une carte « Diagnostic 3 min », une carte « Entreprises »).
- Aucune page ne déclare `og:url`.

### 7. Titres et descriptions de recherche
- Séparateurs mélangés (« — », « · », « | ») : en choisir un.
- Titres trop longs ou sans mot-clé :
  - `/demarrer` : 71 caractères, tronqué dans Google. Proposition : « Certification CC d'ISC² en français, en 15 jours | CISSP Bootcamp ».
  - `/rdv` : pas de description.
  - Bâtisseur IA, accueil : le mot « formation », le plus recherché, n'y figure pas. Proposition : « Formation IA en français : construisez votre système IA en 6 jours | Bâtisseur IA ».
- Descriptions de plus de 160 caractères, coupées : accueil CISSP (176), `/conseil` (188), accueil Bâtisseur IA (226), Entreprises Bâtisseur IA (175).
- Le titre d'accueil CISSP est bon (« Bootcamp CISSP en français | Préparation intensive CISSP »).

### 8. Liens entre les deux sites
Les deux domaines se renforcent s'ils se citent : un lien du pied de page CISSP vers « Formation IA » (batisseur-ia.com) et l'inverse, avec un texte de lien descriptif plutôt que le nom seul.

## P3 — Ce qui fera venir du trafic : le contenu

Aujourd'hui, Google a **5 pages utiles** à classer pour le CISSP et **3** pour le Bâtisseur IA, avec 300 à 500 mots chacune. Sur ces sujets, la concurrence (organismes de formation, ISC², blogs) a des dizaines de pages. Le blog est prévu en V2 (B-blog) : c'est le levier principal, à lancer dès que la V1 tourne.

Recherches à viser en priorité (francophones, intention forte, peu de concurrence en français) :

**CISSP Bootcamp**
- « formation CISSP en ligne en français », « bootcamp CISSP »
- « prix examen CISSP » / « combien coûte le CISSP » (en FCFA et en euros)
- « CISSP sans 5 ans d'expérience » / « Associate of ISC² » (la page existe presque : c'est le scanner)
- « CC ISC2 gratuit », « Certified in Cybersecurity en français »
- « questions CISSP corrigées » (le `/test` y répond déjà, à enrichir)
- « devenir RSSI », « reconversion cybersécurité Afrique » (relié à `/conseil`)
- un guide par domaine du CBK (8 pages durables)

**Bâtisseur IA**
- « formation IA en français », « formation agents IA »
- « automatiser son entreprise avec l'IA », « automatisation WhatsApp IA »
- « IA souveraine / IA dans ses locaux » (peu de concurrence en français, sujet fort pour les directions)
- « loi données personnelles IA Côte d'Ivoire / Sénégal » (ARTCI, CDP, APDP : votre FAQ y répond déjà)
- une page par cas d'usage du catalogue Entreprises (service client, relances, factures, paiements, reporting)

Règles pour ces pages : une question = une page, la réponse dans les deux premières phrases, un appel à l'action vers le scanner ou le diagnostic, et un `Article` en JSON-LD.

**Autorité (liens entrants)** : fiches Google Business Profile pour les deux marques ; profils et posts LinkedIn renvoyant vers les pages (pas seulement l'accueil) ; témoignages d'anciens avec lien depuis leur profil ; annuaires de formation francophones.

## P4 — À vérifier par Ben (hors de portée de cette session)

1. **Google Search Console** : aucune balise de vérification dans le code. Si les deux domaines n'y sont pas encore, les ajouter (vérification DNS chez Hostinger), soumettre les deux sitemaps, et surveiller « Pages » et « Signaux Web essentiels ».
2. **Bing Webmaster Tools** : import en un clic depuis Search Console ; utile pour ChatGPT et Copilot, qui s'appuient sur Bing.
3. **Vitesse réelle** : lancer PageSpeed Insights sur l'accueil CISSP, `/scanner` et l'accueil Bâtisseur IA, en mobile. L'objectif du CLAUDE.md est Lighthouse mobile ≥ 85.
4. **Indexation de `batisseur-ia.com/ia/...`** : les anciennes adresses `/ia/...` du domaine CISSP redirigent bien en 308 vers `batisseur-ia.com` (vérifié). Rien à faire, sauf garder ces redirections.

## Ce qui est déjà bien

- HTTPS partout, redirections permanentes (308) de `www.batisseur-ia.com` et de `cisspbootcamp.online/ia` vers `batisseur-ia.com`.
- `robots.txt` propre aux deux domaines, pages personnelles (jetons, reçus, désinscription) exclues.
- Pages à jeton en `noindex`.
- `lang="fr"`, un seul H1 par page, H1 explicites, images avec texte alternatif.
- Rendu côté serveur : tout le texte est dans le HTML, lisible par les robots sans JavaScript.
- Canoniques présentes sur les pages clés du Bâtisseur IA.
- Polices auto-hébergées, pas d'appel à Google Fonts.

## Plan proposé

1. **Lot 1, technique (P1 + P2), une demi-journée de code** : domaine CISSP unique, canoniques, sitemaps, `noindex` des pages de confirmation, icônes Bâtisseur IA, JSON-LD, métadonnées de partage, titres et descriptions. Plus un test qui vérifie que chaque URL des sitemaps est indexable et sans redirection.
2. **Lot 2, Search Console et vitesse (P4)** : action de Ben, 30 minutes.
3. **Lot 3, contenu (P3)** : à ouvrir avec la brique blog de la V2, en commençant par 3 pages CISSP et 2 pages Bâtisseur IA.

## Suivi

**11/12/2026 — lot 1 (technique) fait**, branche `claude/admin-menu-categories` :
- domaine CISSP unique en `www` : `NEXT_PUBLIC_APP_URL=https://www.cisspbootcamp.online` sur Vercel (production et aperçus), `.env.example` et le workflow des rappels alignés ;
- canonique, titre et image de partage propres à chaque page publique (`lib/seo.ts`) ;
- `noindex` sur `/inscription` et les pages de confirmation ;
- sitemap CISSP : `/scanner` ajouté, `/test` quand ExamBoot est branché ; sitemap Bâtisseur IA : `/guide` retiré ;
- Bâtisseur IA : favicon et icône Apple à lui sur son domaine, carte de partage sur Diagnostic et Entreprises ;
- JSON-LD : `Organization`, `Course` (avec prochaine session et prix), `Service`, `FAQPage` ;
- titres et descriptions raccourcis sous les limites de Google ;
- `tests/seo.test.ts` : chaque adresse des sitemaps existe, n'est ni bloquée ni en `noindex`.

Les retours OAuth de Google Agenda et LinkedIn gardent l'adresse sans `www` déjà enregistrée (`lib/oauth-origin.ts`) : rien à changer dans les consoles. Reste à faire par Ben : vérifier le secret GitHub `APP_URL` s'il existe ; puis P4.

**11/12/2026 — blog, étape 1** : `/blog` sur les deux domaines (liste, articles, `BlogPosting` et fil d'Ariane en JSON-LD, sitemaps), admin Marketing › Blog, calendrier de communication, outils de l'agent. Suite dans `docs/BACKLOG.md`.

**12/12/2026 — agents éditoriaux autonomes** (`docs/MCP.md`, « Blog et SEO pour les agents ») : un agent autorisé étudie le SEO des deux sites (`seo_overview`, `seo_audit`), écrit, contrôle (`blog_check`), publie et mesure (`blog_performance`) sans validation humaine, dans les permissions, le rythme et les garde-fous réglés par Ben.

### Contrôle qualité (`lib/blog-check.ts`)

Déterministe, même rapport pour le même article. Bloquant : titre vide ou > 120 caractères, description hors 50–160, adresse invalide ou déjà prise, H1 dans le texte, intertitre vide, moins de 300 mots, lien interne vers une page absente du sitemap, lien `javascript:`, titre identique à un autre article, nom de Ben sur le blog IA, passage à compléter, formule d'assistant IA, consigne pour IA, image absente (toujours une image : `blog_image`), sans texte alternatif ou hors https, adresse bloquée par robots.txt. Avertissements : titre > 65, mot-clé ou question absents, mot-clé hors du titre, intention qui ne colle pas au titre, structure (moins de deux H2, saut de niveau), moins de 700 mots, aucun lien interne, lien http, titre très proche d'un autre, même mot-clé qu'un article en ligne (cannibalisation), montant en dollars absent des prix de l'application, pourcentage sans source. Pas de règle de densité de mot-clé. Les canoniques, Open Graph, `BlogPosting` et l'appel à l'action viennent du gabarit et sont rendus comme faits.

### Attribution des articles (`lib/blog-attribution.ts`)

- **Vues et visiteurs** : événements `blog_article_view` (libellé = adresse de l'article), visiteurs distincts par cookie first-party de 90 jours.
- **Direct** : après un clic sur l'appel à l'action de l'article (lien `utm_source=blog&utm_content=<adresse>`, mémorisé pour la session) : diagnostics commencés et terminés (`scanner_*`, `ia_diagnostic_*`), prospects créés avec cette origine, inscriptions payées et chiffre d'affaires.
- **Assisté** : prospect d'une autre origine dont le navigateur avait lu l'article avant de devenir prospect (même visiteur). Compté à part, jamais ajouté au direct.
- **Limites** : autre appareil, cookies effacés ou bloqueur de publicité ; le libellé est l'adresse, commune si les deux blogs avaient la même (rare, à surveiller).

### Search Console et Bing

Lecture de la Search Console (impressions, clics, taux de clic, position, requêtes, par page) dès que Ben ajoute l'accès dans Réglages et automatisation › Connexions › Agenda Google › « Ajouter l’accès Search Console » (et l’API « Google Search Console API » activée dans le projet Google Cloud), avec le compte qui gère les propriétés des deux domaines (propriété de domaine recommandée). Sans cela, les outils répondent `available: false` et la raison, jamais des zéros. Bing Webmaster Tools : non branché (backlog).
