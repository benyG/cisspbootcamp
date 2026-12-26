# CISSP Bootcamp — guide d'exploitation

Application de vente et de pilotage des bootcamps CISSP de Ben.
Stratégie : `docs/CADRAGE.md`. Fonctionnel et modèle de données : `docs/SPECS.md`.
Charte graphique : `docs/DESIGN.md`. Cadre technique : `CLAUDE.md`.

Ce guide couvre le quotidien : déployer, configurer les services, faire tourner
une cohorte, réparer ce qui casse.

## 1. Comment ça tourne

| Brique | Où | Rôle |
|---|---|---|
| Site et admin | Vercel, projet `cisspbootcamp` | Next.js 15, déployé à chaque fusion dans `main` |
| Base MySQL | Hostinger, base dédiée `u729626061_cisspboot` | Prisma, migrations appliquées au déploiement |
| Domaine | `cisspbootcamp.online` (DNS chez Hostinger) | A/CNAME vers Vercel |
| E-mails | Resend | Résultats, confirmations, rappels, reçus |
| Agenda et Meet | Google Calendar (compte `cisspbootcamp08@gmail.com`) | Créneaux et appels de découverte |
| Carte bancaire | Stripe Checkout | Webhook `checkout.session.completed` |
| Mobile money | Netticket | API + webhook + page de secours |
| Message de relance | API Claude | Brouillon que Ben valide, jamais le verdict |
| Rappels et polling | GitHub Actions, toutes les 15 min | Appelle `/api/cron/reminders` et `/api/cron/netticket` |
| Taux de change | Vercel Cron, 1×/jour | `/api/cron/rates` |

Parcours prospect : landing → scanner (5 questions, verdict à l'écran avant les
coordonnées) ou `/rdv` direct, sans analyse → appel de 10 min → validation du message par Ben → `/inscription` →
paiement → reçu PDF → place en cohorte.

## 2. Déployer

Rien à taper. Une fusion dans `main` déclenche Vercel, qui exécute
`pnpm db:deploy && pnpm db:seed && pnpm build` (`vercel.json`) : migrations en
attente, jeu de données de départ (idempotent), puis build. Un build de
prévisualisation (pull request) saute migrations et seed : il ne touche jamais
la base de production (`scripts/db-guard.sh`), sauf si une base distincte lui
est déclarée (`DATABASE_URL` en portée Preview et `PREVIEW_DATABASE_ISOLATED=1`).

Vérifier après chaque déploiement :

1. Vercel → Deployments : le dernier est **Ready**.
2. `https://cisspbootcamp.online/` répond, le scanner s'ouvre sur la question
   d'expérience.
3. Vercel → Logs, filtre `error` : rien de nouveau.

Si le build échoue sur la base (« Can't reach database server ») : Hostinger →
Bases de données → Accès distant, l'adresse autorisée doit être `%`.

Revenir en arrière : Vercel → Deployments → déploiement précédent → **Promote
to Production**. Les migrations ne sont pas annulées ; elles sont toujours
additives, l'ancien code fonctionne dessus.

### Le domaine

Le domaine principal dans Vercel doit être `cisspbootcamp.online` (sans `www`),
avec `www` qui redirige vers lui. Les webhooks Stripe et Netticket ainsi que le
retour OAuth Google sont enregistrés sur l'adresse sans `www` ; si c'est
l'inverse, ils reçoivent une redirection 308 et échouent.

## 3. Configurer les services

Toutes les variables sont listées dans `.env.example`. Sur Vercel : Settings →
Environment Variables, cibles **Production** et **Preview**. Un changement de
variable prend effet au déploiement suivant (Deployments → ⋯ → Redeploy).

### Google (connexion admin + agenda)

Procédure complète, écran par écran : `docs/SETUP-GOOGLE.md`. En résumé :
projet Google Cloud, API Calendar activée, écran de consentement **publié**,
client OAuth avec les deux URI de redirection, puis `/admin/parametres/google`
→ **Connecter l'agenda**. Les disponibilités (jours, heures, fuseau) se règlent
sur la même page.

### Google Analytics (mesure d'audience, une propriété par marque)

Éteint tant que les identifiants sont vides. Brancher, vérifier, arrêter :
`docs/GOOGLE-ANALYTICS.md`.

### Stripe

1. Dashboard Stripe → Développeurs → Clés API : `STRIPE_SECRET_KEY` (`sk_live_…`)
   et `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_live_…`).
2. Développeurs → Webhooks → Ajouter un endpoint :
   - URL : `https://cisspbootcamp.online/api/webhooks/stripe`
   - Événements : `checkout.session.completed` et
     `checkout.session.async_payment_succeeded`
   - Copier la clé de signature dans `STRIPE_WEBHOOK_SECRET` (`whsec_…`).
3. Test réel à 1 USD : `/admin/parametres/prix`, mettre le palier Afrique à
   `1`, s'inscrire depuis un résultat de scanner validé, payer, vérifier dans
   la file d'actions que la place est `payée`, rembourser depuis Stripe, puis
   remettre `625`.

Une place n'est jamais marquée payée depuis le navigateur : uniquement par le
webhook signé, la vérification Netticket côté serveur, ou la confirmation
manuelle de Ben en mode de secours.

### Netticket (mobile money)

Détails, limites et décisions : `docs/NETTICKET.md`. En résumé :

1. `NETTICKET_API_KEY`, `NETTICKET_EVENT_REFERENCE`, `NETTICKET_WEBHOOK_SECRET`
   sur Vercel.
2. Profil développeur Netticket : `webhook_url =
   https://cisspbootcamp.online/api/webhooks/netticket`, `webhook_hash` = la
   valeur de `NETTICKET_WEBHOOK_SECRET`.
3. `/admin/parametres/prix` : un **code de ticket** par palier. Palier sans
   code = pas de bouton mobile money pour ses pays.
4. Mode de secours (API indisponible) : `NETTICKET_FALLBACK_URL` renseigné,
   `NETTICKET_API_KEY` vide. Le prospect paie sur la page Netticket avec notre
   référence, Ben confirme depuis la file d'actions.

### Resend (e-mails)

`RESEND_API_KEY` et `EMAIL_FROM` (`Ben — CISSP Bootcamp <bonjour@cisspbootcamp.online>`).
Le domaine `cisspbootcamp.online` doit être vérifié dans Resend (enregistrements
DNS SPF et DKIM chez Hostinger). Sans clé, les e-mails sont écrits dans les
logs Vercel au lieu d'être envoyés : rien ne bloque, mais rien ne part.

### Rappels automatiques (ordonnanceur Cloudflare)

Le plan Vercel Hobby n'autorise qu'un cron par jour, et la planification de
GitHub Actions ne tournait qu'environ deux fois par jour. Le réveil toutes les
15 min (rappels d'appel 24 h et 1 h avant, suivi des paiements mobile money,
cycle, pilote, contrôles de santé) vient donc d'un Worker Cloudflare gratuit,
`scheduler/cloudflare-worker.js`, déployé sous le nom `cisspbootcamp-scheduler`
avec la planification `*/15 * * * *`.

- Côté Cloudflare : variable `APP_URL` = `https://www.cisspbootcamp.online`,
  secret `CRON_TOKEN` (un jeton propre au Worker, distinct de `CRON_SECRET`).
- Côté Vercel : `CRON_EXTERNAL_SHA256` = l'empreinte SHA-256 (hex) de ce jeton.
  Le site ne stocke jamais le jeton ; il n'ouvre au Worker que
  `/api/cron/reminders` et `/api/cron/netticket`.
- Révoquer : supprimer le secret `CRON_TOKEN` du Worker (ou le Worker) et vider
  `CRON_EXTERNAL_SHA256`. `CRON_SECRET` n'est pas touché.
- Secours : le cron quotidien Vercel (07:05 UTC) et, à la main,
  Actions › reminders › Run workflow (secrets GitHub `APP_URL` et `CRON_SECRET`).
- La carte Santé compte ces passages comme « autre » ; sans passage depuis 2 h,
  le contrôle horaire envoie une alerte à Ben avec les étapes de vérification.

Sur Vercel Pro : remettre
`{ "path": "/api/cron/reminders", "schedule": "*/15 * * * *" }` dans
`vercel.json`, puis supprimer le Worker et `CRON_EXTERNAL_SHA256`.

### ExamBoot (test CISSP en 5 questions)

`EXAMBOOT_API_KEY` (clé remise par ExamBoot) et `EXAMBOOT_CISSP_ID` (`4`).
Sans clé, aucun bouton n'apparaît. Avec la clé : boutons « 5 vraies
questions » sur la page résultat, la confirmation d'appel, la section
« La méthode » et la FAQ ; lien dans l'e-mail de résultat, le rappel 24 h et
les gabarits (`{{lien_test}}`). Le score revient sur la page du prospect, dans
sa fiche lead et dans `/admin/tunnel`. Détail : `docs/CONVERSION.md` §8.

### Conseil carrière (`/conseil`, `/admin/conseil`)

Quatre services à l'heure, décidés le 24/09 (`docs/OFFRES.md` §2) : bilan de
carrière, pack reconversion (3 × 1 h), choix de certification, mentorat
mensuel (2 × 45 min). Paiement d'abord (Stripe, ou Netticket si un code de
ticket est renseigné pour le service et le palier), créneau ensuite, par un
lien personnel envoyé par e-mail. Les séances se posent uniquement dans les
**plages « conseil »** de `/admin/parametres/google` (par défaut : mercredi
18:00–20:00, à ajuster) ; les appels de découverte gardent les leurs. Une
heure de conseil payée est déduite du bootcamp si l'inscription suit dans les
90 jours (crédit affiché sur `/inscription`, tracé dans la commande). Sur
`/admin` : séances du jour à marquer faites, séances payées sans créneau
(bouton « Renvoyer le lien »). Le scanner aiguille les « pas encore » vers le
bilan ou la reconversion, sur la page résultat, dans l'e-mail de résultat et
dans le message de relance ; gabarit : `{{lien_conseil}}`.

### Formation CC d'ISC² (`/demarrer`)

La marche « Débuter » (`docs/OFFRES.md` §3) : « 15 jours pour votre première
certification », 10 h live, sans prérequis. Les cohortes ont un **programme**
(`cissp` ou `cc`) choisi à la création dans `/admin/cohortes` ; une session CC
de novembre 2026 est créée au premier déploiement (dates à ajuster). Prix CC
par palier et code Netticket dans `/admin/parametres/prix`, section CC.
Inscription sur `/demarrer/inscription` : coordonnées avec consentement (ou
profil connu par le jeton du scanner), carte ou mobile money, même webhooks,
même reçu (libellé CC). Le scanner envoie vers la CC les « pas encore » sans
expérience ou en reconversion, sur la page résultat, dans l'e-mail et le
message de relance ; les autres « pas encore » vont au conseil.

### Message de relance rédigé par l'IA

`ANTHROPIC_API_KEY` sur Vercel. Sans clé, un gabarit sans IA est utilisé. Le
verdict du scanner, lui, vient toujours des règles de `lib/scoring.ts`.

## 4. Faire tourner une cohorte

### Chaque jour : `/admin`

La file d'actions montre, dans l'ordre : appels du jour, messages de relance à
valider, relances à envoyer (bouton WhatsApp ou e-mail, puis **Envoyé**),
paiements à confirmer, places à inviter. Chaque ligne a son bouton ; rien
d'autre à ouvrir.

Un nouveau profil arrive par e-mail à `ADMIN_EMAIL` avec le lien de son
diagnostic. Sur `/admin/diagnostics/[id]` : lire l'analyse, corriger le message
de relance si besoin, **Valider**. Tant que le message n'est pas validé, le lien
d'inscription du prospect reste fermé.

### Ouvrir une cohorte : `/admin/cohortes`

Nom, dates, capacité (10), statut **ouverte**. La landing affiche
automatiquement la prochaine cohorte ouverte et sa jauge. Quand elle est
pleine, les inscriptions basculent sur la suivante ; s'il n'y en a pas, le
prospect est mis en liste d'attente et Ben prévenu.

Une cohorte supprimée ou renommée le reste : le jeu de données de départ ne
crée de cohortes que sur une base vide (`prisma/starting-data.ts`).

### Tarifs : `/admin/parametres/prix`

Deux paliers : Afrique francophone 625 USD, international 1 200 USD, plus
« entreprise » sur devis. Les montants locaux affichés (FCFA, EUR…) sont
indicatifs, convertis chaque nuit ; on encaisse en USD.

### Envoyer les documents de préparation : `/admin/documents`

1. Ajoutez vos fichiers (PDF, Word, PowerPoint, Excel, ZIP, image ; 30 Mo par fichier) avec le nom qui apparaîtra dans l'e-mail et la formation concernée (CISSP ou CC). Le fichier part directement de votre navigateur vers le stockage privé Vercel Blob, avec une barre de progression.
2. Ouvrez la fiche d'un inscrit dont la place est payée : une section « Documents de préparation » liste les fichiers actifs de sa formation, tous cochés.
3. Décochez ce que vous ne voulez pas joindre, puis « Envoyer l'e-mail d'onboarding ». L'envoi est immédiat et tracé dans l'historique du lead. Les documents partent en pièces jointes jusqu'à 15 Mo au total ; au-delà, chaque document restant figure dans le même e-mail avec un lien de téléchargement personnel. Ce lien ne fonctionne que tant que le document est actif et la place de l'inscrit payée.

Le texte de l'e-mail est le gabarit « Onboarding : documents de préparation » dans `/admin/parametres/gabarits` ; `{{liste_documents}}` y est remplacé par la liste des fichiers joints. Rien ne part sans votre clic. Un document désactivé reste stocké mais n'est plus proposé.

### Ajouter un témoignage : `/admin/temoignages`

Prénom, poste, pays, texte, URL de vidéo YouTube (facultatif), ordre, case
**Publié**. Le témoignage apparaît sur la landing dès l'enregistrement. L'URL de
la vidéo de présentation de Ben se règle dans `/admin/parametres/site`, avec
les textes de la page d'accueil.

### Données personnelles

- Consentement explicite et horodaté à chaque capture ; case jamais pré-cochée.
- Chaque e-mail contient un lien de désinscription en un clic.
- Sur la fiche d'un lead (`/admin/leads/[id]`) : **Supprimer ce lead et tout
  son historique** efface définitivement réponses, appels, inscriptions.
- Aucun import de contacts, aucun envoi non sollicité : ce n'est pas prévu et
  ne doit pas l'être (`docs/CADRAGE.md` §6).

## 5. Quand ça casse

| Symptôme | Cause probable | Action |
|---|---|---|
| Landing en erreur 500 | Base injoignable ou variable manquante | Vercel → Logs ; vérifier `DATABASE_URL` et l'accès distant Hostinger |
| « La réservation est momentanément fermée » | Agenda Google déconnecté ou aucune disponibilité | `/admin/parametres/google` → Reconnecter ; vérifier les créneaux |
| Réservation fermée chaque semaine | Écran de consentement Google resté en mode « Test » | Publier l'application (`docs/SETUP-GOOGLE.md`, étape 3 bis) |
| Paiement carte effectué mais place « en attente » | Webhook Stripe pas reçu | Stripe → Webhooks : erreurs ? URL avec `www` ? Renvoyer l'événement |
| Bouton mobile money absent | Palier sans code de ticket, ou pays hors zone XAF | `/admin/parametres/prix` ; `docs/NETTICKET.md` |
| Aucun e-mail ne part | `RESEND_API_KEY` absente ou domaine non vérifié | Resend → Domains ; Vercel → Logs, chercher `[email]` |
| Rappels d'appel jamais envoyés | Secrets GitHub manquants | Onglet Actions du dépôt, workflow `reminders` |
| Connexion admin refusée | Compte Google différent de `ADMIN_EMAIL` | Se connecter avec le bon compte |

## 6. Développer et tester

```bash
pnpm install
cp .env.example .env        # renseigner DATABASE_URL, ADMIN_EMAIL, AUTH_SECRET, NEXT_PUBLIC_APP_URL
pnpm db:deploy && pnpm db:seed
pnpm dev                    # http://localhost:3000
```

Le mot de passe MySQL doit être encodé dans l'URL : `@` → `%40`, `:` → `%3A`,
`/` → `%2F`.

| Commande | Effet |
|---|---|
| `pnpm test` | tests unitaires : scoring, analyse, tarifs, créneaux, webhooks, gabarits |
| `pnpm test:e2e` | parcours complet en navigateur mobile 360 px (voir ci-dessous) |
| `pnpm lint` / `pnpm typecheck` | qualité |
| `pnpm db:migrate` | crée une migration à partir du schéma (dev) |
| `pnpm db:studio` | explorateur de base |

**Intégration continue** (`.github/workflows/ci.yml`) : à chaque push, lint,
types, tests unitaires, puis le parcours Playwright `tests/e2e/journey.spec.ts`
contre une base MySQL jetable : scanner → résultat → réservation → offre →
paiement confirmé par un webhook Stripe signé. Google Calendar y est remplacé
par `lib/calendar/stub.ts` (`E2E_CALENDAR_STUB=1`, à ne jamais mettre sur
Vercel) ; Stripe n'est sollicité que par sa signature de webhook ; les e-mails
sont journalisés.

Pour le lancer en local, il faut une base MySQL de test et les mêmes variables
que dans le workflow (`DATABASE_URL`, `E2E_CALENDAR_STUB=1`,
`STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` fictifs).

## 7. Règles à ne pas oublier

- Interface, e-mails et messages en français ; code et commits en anglais.
- Montants en centimes, USD comme monnaie de référence.
- Créneaux recalculés à chaque affichage depuis Google Calendar, jamais mis en
  cache plus de 60 s.
- Aucun secret dans le dépôt : `.env` est ignoré par git, `.env.example` ne
  contient que des exemples.
- Une seule personne : pas de notion multi-formateurs.

## État d'avancement

- [x] Étape 1 — socle : Next.js, Prisma, schéma Partie C, auth admin
- [x] Étape 2 — scanner de profil, résultat immédiat, message de relance
- [x] Étape 3 — booking Google Calendar, rappels
- [x] Étape 4 — paiement Stripe et Netticket, reçu PDF, cohortes
- [x] Étape 5 — cohortes et jauge publique
- [x] Étape 6 — file d'actions admin, fiche lead, paramètres
- [x] Étape 7 — landing page (prototype validé le 21/09)
- [x] Étape 8 — parcours Playwright complet, intégration continue, ce guide
- [x] Conseil carrière : services à l'heure, mentorat, crédit sur le bootcamp, aiguillage du scanner (24/09)
- [x] Produit d'entrée : formation ISC² CC « 15 jours pour votre première certification », `/demarrer` (24/09)
