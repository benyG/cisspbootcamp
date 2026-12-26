# Pilotage automatique des cohortes

Plan validé par Ben le 06/11/2026, sur le prototype des écrans « Pilotage » et
« Lancer une cohorte ». Un seul système : un **objectif** par cohorte, une
**courbe cible**, des **playbooks** qui font avancer la courbe, une **mesure**
qui dit s'il faut accélérer, et une seule **file « à valider »** pour Ben.

## Un seul écran (16/12/2026)

Ben, 16/12 : « trop de menus ». Le menu n'a plus qu'une entrée **Pilotage**,
avec cinq onglets (`lib/admin-nav.ts` `PILOTAGE_TABS`) :

| Onglet | Adresse | Contenu |
|---|---|---|
| Aujourd'hui (par défaut) | `/admin/controle` | Santé de la boucle, ce qui attend Ben, ce qui s'est fait seul, coût de l'IA, autonomie |
| Cohortes | `/admin/pilotage` | Chaque cohorte face à son objectif, tunnel, rattrapage, pub |
| Semaine | `/admin/cycle` | Missions d’EBOS réparties sur les jours, mesures, bilan, publication, mémoire |
| Équipe IA | `/admin/equipe` | Le tableau (qui fait quoi, relectures), les réglages de l’équipe, les cinq agents ; le Dispatcher (`#pilote`) |
| Règles | `/admin/garde-fous` | Arrêt général, interrupteurs, limites, budget ; playbooks (`#playbooks`) |

`/admin/pilote` et `/admin/playbooks` redirigent vers leur section : les liens
des e-mails et du Journal continuent de marcher.

## Principes

- Un playbook = déclencheur, action, condition d'arrêt, mesure.
- Automatique : seulement les e-mails attendus par la personne (lien,
  rappel, échéance), à une personne qui a donné son accord.
- À valider par Ben : tout ce qui est public ou personnel (publications,
  relances WhatsApp, prix, promos).
- Garde-fous : consentement vérifié à chaque envoi ; plafond de messages
  automatiques par personne et par semaine (2 par défaut, réglable dans
  Garde-fous) ; aucun import de contacts ;
  aucun chiffre, témoignage ou urgence inventés ; jamais d'heure dans les
  e-mails ; `paid` uniquement par paiement vérifié ; interrupteur et mode
  essai par playbook ; chaque action tracée. Voix : Ben (CISSP, CC), l'équipe
  ExamBoot (Bâtisseur IA).

## Courbe cible

0 à J-60 (ouverture de la campagne), 20 % à J-45, 50 % à J-21, 100 % à la
fermeture des admissions : J-7 pour les certifications, J-1 pour le
Bâtisseur IA. Constantes dans `lib/pilotage.ts`. Objectif = `targetSeats`
de la cohorte, ou sa capacité.

Prévision : le rythme des 21 derniers jours prolongé jusqu'à la fermeture
des admissions (jamais sous les places déjà payées).

## Lots

| Lot | Contenu | État |
|---|---|---|
| 0 | Prérequis de Ben : agenda Google, prix 30 h, dates avec J6, validation Meta, clé images | En cours (Ben) |
| 1 | Prototype des deux écrans | Validé le 06/11 |
| 2 | Mesure : objectif par cohorte, courbe, prévision, page Pilotage, rapport du lundi | Livré |
| 3 | Moteur de playbooks et garde-fous ; Santé technique, Inscription non finalisée, En retard sur la courbe | Livré |
| 4 | Playbooks du cycle : Ouverture, Prospect chaud, Suivi d'appel, Dernier appel, Cohorte pleine, Fin de cohorte | Livré |
| 5 | Lancer une cohorte : assistant et plan de campagne J-60 → J0 | Livré |
| 6 | Promo : tarif de lancement, codes partenaires, parrainage | Livré |
| 7 | Communication automatisée : rythme de contenu, publication programmée, séquences e-mail, WhatsApp préparé | Livré |
| 8 | Ajustement et pub : rattrapage, suivi des campagnes payantes, coût par inscrit | Livré |

## Lot 2 (livré)

- `lib/pilotage.ts` (pur, testé) : courbe, état de la cohorte, prévision.
- `lib/pilotage-server.ts` : cohortes à venir, tunnel par programme,
  publications qui amènent des visites, envoi du rapport du lundi.
- `lib/pilotage-report.ts` (pur, testé) : le texte du rapport.
- `/admin/pilotage` : cartes des cohortes, courbe, prévision, tunnel,
  origine des inscrits, aperçu du rapport.
- Rapport du lundi : par la tâche quotidienne, le lundi, une fois par
  semaine, à `ADMIN_EMAIL`.

## Lot 3 (livré)

- `lib/playbooks/rules.ts` (pur, testé) : modes (Actif, Essai, Arrêté),
  plafond de pression, consentement, fenêtres et seuils de chaque playbook.
- `lib/playbooks/server.ts` : chaque playbook planifie ses étapes sans rien
  écrire ; la tâche quotidienne exécute celles des playbooks actifs et les
  trace dans `actions_log` (`playbook_<id>`), ce qui les empêche de se répéter.
- Santé technique : alerte par e-mail (agenda, envoi d'e-mails, LinkedIn),
  une fois par jour tant que le problème dure.
- Inscription non finalisée : e-mail « finalisez votre place » entre 24 h et
  7 jours après le paiement commencé ; à J+3 sans paiement, un appel dans la
  file d'actions. Par défaut en Essai : Ben lit l'e-mail, puis l'active.
- En retard sur la courbe : alerte avec pack de rattrapage, une fois par
  semaine par cohorte, ou plus tôt si le retard grandit.
- `/admin/playbooks` : mode de chaque playbook, ce qu'il ferait maintenant,
  les 7 derniers jours, le journal.

## Lot 4 (livré)

`lib/playbooks/cycle.ts`, même contrat que le lot 3 (planifier sans écrire,
exécuter et tracer). Les e-mails aux prospects : personnes consentantes
seulement, plafond de pression, une fois par personne et par cohorte, au plus
25 par playbook et 50 au total par passage.

- Ouverture (Essai) : à J-60, rappel à Ben si les inscriptions ne sont pas
  ouvertes ; sinon « les inscriptions sont ouvertes » aux prospects
  consentants du programme (6 derniers mois). Fenêtre J-60 à J-50.
- Prospect chaud, Bâtisseur IA (Essai) : diagnostic de 2 à 7 jours sans
  inscription, e-mail avec la première automatisation conseillée et la
  prochaine entrée. Côté CISSP, la relance après l'analyse de profil existe
  déjà (`result_reminder`).
- Suivi d'appel : déjà couvert par l'e-mail après appel et la file de
  relances (`nextFollowupAt`) ; pas de playbook en double.
- Dernier appel (Essai) : de 4 jours avant la fermeture des admissions à la
  veille, s'il reste des places, aux prospects engagés (3 derniers mois).
- Cohorte pleine (Actif) : Ben est prévenu une fois, avec la cohorte suivante ;
  les autres playbooks n'écrivent plus pour une cohorte sans place.
- Fin de cohorte (Actif) : 7 jours après le dernier jour, la liste des
  participants avec un message WhatsApp prêt (témoignage avec accord écrit,
  recommandation).

## Lot 5 (livré)

- `Cohort.campaign` (JSON) : canaux, budget pub, promo (tarif de lancement,
  codes partenaires, parrainage). Le tarif de lancement s'applique au paiement
  par carte (lot 6).
- `lib/campaign.ts` (pur, testé) : le plan daté de J-60 à une semaine après le
  dernier jour. Chaque action est automatique (un playbook, le rapport du
  lundi, les rappels de solde), à valider (avec l'endroit où la faire), une
  mesure ou un jalon.
- `/admin/cohortes/nouvelle` : l'assistant, avec le plan calculé pendant la
  saisie (CISSP et CC ; les entrées du Bâtisseur IA s'ouvrent depuis leur J1
  et règlent leur campagne sur leur fiche).
- Fiche de cohorte : le plan avec ce qui est fait, et le réglage de la campagne.
- File d'actions : les actions « à valider » arrivées à leur date, avec
  « Ouvrir » et « Fait » (`campaign_done`), pendant deux semaines.

## Lot 6 (livré)

Choix de Ben (06/11) : un **pourcentage** sur le prix du pays ; **par carte, en
une fois** seulement (Netticket vend des tickets à prix fixe : le mobile money
et le paiement en deux fois restent au prix plein) ; le **parrainage** donne
une remise à la personne recommandée, Ben remercie l'ancien lui-même.

- `lib/promo.ts` (pur, testé) : codes, validité, meilleure remise (jamais deux
  ensemble), arrondie au dollar, puis l'heure de conseil déduite.
- Tarif de lancement : `promo.early` de la campagne (`percent`, `until`),
  valable jusqu'à la fin de son dernier jour.
- `PromoCode` : codes partenaires (remise, programme, date de fin, nombre
  d'utilisations) et codes de parrainage (un par ancien participant).
- `Registration.promoCode` (`LANCEMENT` ou le code) et `discountUsd`.
- Pages d'inscription CISSP, CC, Bâtisseur IA : champ « Code promo » (ou
  `?code=`) et prix remisé affiché ; la caisse recalcule tout côté serveur.
- `/admin/promos` : codes, inscriptions payées par code, montants, qui a fait
  inscrire qui, lien WhatsApp pour envoyer son code à chaque ancien.

## Lot 7 (livré)

- Publication LinkedIn programmée : dans Marketing, Ben donne un jour (et un
  visuel) à une publication de la bibliothèque ; la tâche quotidienne la
  publie ce jour-là (`lib/marketing/schedule.ts`). Un refus reste affiché sur
  la publication et part une fois par e-mail ; rien n'est réessayé à l'aveugle.
- Rythme de contenu (playbook, Essai par défaut car il appelle l'IA) : pour une
  cohorte en campagne sur LinkedIn avec moins de 3 publications dans la
  semaine, le Studio écrit 3 propositions sur le pilier le moins traité depuis
  30 jours (`lib/marketing/rhythm.ts`), au plus une série par cohorte et par
  semaine, une cohorte par passage. Elles arrivent dans la bibliothèque
  « proposé automatiquement » et dans la file d'actions ; rien ne part sans
  un jour donné par Ben. L'appel IA tourne dans sa propre fonction
  (`/api/cron/content`), lancée après la tâche quotidienne.
- Séquences e-mail : la suite des e-mails automatiques existe déjà avec les
  playbooks (résultat, ouverture, prospect chaud, inscription non finalisée,
  dernier appel), sous le plafond de pression ; pas de séquence en plus.
- WhatsApp préparé : messages prêts dans la file (inscriptions non finalisées,
  relances, soldes) et dans l'e-mail de fin de cohorte.
- Facebook : en attente de la validation de l'application par Meta.

## Lot 8 (livré)

- Rattrapage en un clic (`lib/playbooks/catchup.ts`) : sur la page Pilotage,
  pour une cohorte en campagne qui n'a pas atteint son objectif (mise en
  avant quand elle est en retard). Ben lit l'e-mail puis l'envoie aux
  prospects consentants du programme (90 derniers jours) : places restantes,
  vraie date de fermeture, tarif de lancement s'il court. Une fois par
  personne et par cohorte, sous le plafond de pression (`catchup_email`
  compte parmi les messages automatiques), 25 par clic. Bloqué si les
  inscriptions sont fermées, la cohorte pleine ou les admissions closes.
  « Écrire 3 publications » lance le Studio tout de suite ; les paiements
  commencés et les anciens renvoient à la file d'actions et aux codes promo.
  L'alerte « En retard » pointe vers ce rattrapage.
- Pub payante (`lib/ads.ts`, `/admin/publicite`) : Ben déclare la campagne
  (où, vers quelle page, cohorte, budget) et reçoit son lien suivi
  (`utm_medium=paid`, `utm_campaign=pub-…`). Il la lance lui-même dans Meta,
  LinkedIn ou Google et saisit la dépense à ce jour. Visites, prospects
  (premier contact) et places payées viennent du lien ; coût par visite, par
  prospect, par inscrit, et ce que rapporte chaque dollar. Verdict comparé au
  prix réellement payé : rentable jusqu'à 15 %, à surveiller jusqu'à 35 %,
  trop cher au-delà ; pas de verdict sous 50 USD dépensés sans inscrit.
  Constantes en tête de `lib/ads.ts`.
- Le rapport du lundi ajoute une ligne par campagne payante active ; le plan
  de campagne (canal « pub ») renvoie vers Pub payante et ajoute la mesure
  à J-30.
- Pas de connexion aux API publicitaires (Meta n'a pas validé l'application) :
  la dépense est saisie à la main.

## Analyste de la semaine (livré, 08/11)

Prototype validé par Ben le 08/11.

- `lib/analyst/snapshot.ts` : la photo de la semaine, sans IA et sans personne
  (comptes, taux, libellés) : cohortes face à leur objectif, tunnel CISSP/CC et
  Bâtisseur IA (7 jours contre les 7 d'avant), sources, publications, pub
  payante, codes promo, envois automatiques, orientations retenues la semaine
  d'avant.
- `lib/analyst/server.ts` : Claude lit la photo et rend un diagnostic, 3
  orientations au plus (chiffres, confiance, action, indicateur à suivre) et le
  bilan des orientations retenues. `lib/analyst/rules.ts` retire tout chiffre
  absent de la photo, et toute orientation restée sans chiffre.
- **Fusionné dans le Cycle de la semaine le 10/12/2026** (audit d'intégration,
  lot B) : l'analyste du dimanche ne tourne plus ; le diagnostic de la semaine
  est celui du cycle (`lib/cycle/server.ts`, qui lit la même photo), et le
  rapport du lundi porte le bilan de la semaine passée et le nouveau cycle
  (`mondayCycleLines`) au lieu de deux e-mails. Le rapport attend le cycle
  du lundi jusqu'à midi UTC.
- **Depuis le 26/12/2026**, les objectifs et la stratégie viennent d’EBOS : le
  cycle n’appelle plus Claude, il range les missions et leurs parties sur les
  jours (`planFromParts`) ; l’analyse des résultats est la note du Strategist, le
  jeudi. Voir `docs/DELEGATION-AGENTS.md`.
- `/admin/analyste` reste une archive : les orientations déjà retenues restent
  dans la file d'actions jusqu'à « Fait ».
- Pas encore branché : impressions LinkedIn, Search Console, ouvertures des
  e-mails, dépense Meta en direct.

## Entreprise autonome (lots A à D, 15/11/2026)

L'application applique à elle-même ce que la formation Bâtisseur IA enseigne.

- **Garde-fous** (`/admin/garde-fous`) : arrêt général, un interrupteur par
  automatisation, plafond de pression, budget IA mensuel (30 USD par défaut,
  e-mail à 80 % et 100 %, chaque appel tracé). Paiements, reçus, places
  tenues et statuts de cohorte ne s'arrêtent jamais.
- **Administratif** (`/admin/administratif`) : reçus numérotés REC-000001
  sans trou, export CSV mensuel pour le comptable, identité de l'entreprise
  sur les reçus, échéances avec rappels J-15 et J-3, demandes sur les
  données (un mois), conservation (3 ans sans paiement ni activité),
  anonymisation au lieu de suppression quand quelque chose a été payé,
  registre des traitements. Mentions et durées à valider avec le comptable.
- **Assistant du site** : sous la FAQ des deux pages, il répond uniquement à
  partir du site, cite ses sources et transmet le reste à l'équipe (e-mail +
  consentement). 20 messages par conversation, conversations effacées après
  30 jours.
- **Interfaces et veille** : e-mail du matin (rien les jours calmes), veille
  du marché le dimanche dans le rapport du lundi (seuls les liens issus de la
  recherche sont gardés), prise MCP en lecture seule par défaut, devis
  numérotés DEV-000001, journal unique (`/admin/journal`).
