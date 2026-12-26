# Prise MCP — piloter l'application depuis Claude

Ben, 09/11 : « tout ce que l'application sait faire, je veux pouvoir le demander depuis Claude ou un autre outil ».

L'application expose une prise MCP (Model Context Protocol) à l'adresse :

```
https://www.cisspbootcamp.online/api/mcp
```

On l'ajoute dans Claude comme **connecteur personnalisé** (Paramètres → Connecteurs → Ajouter un connecteur personnalisé), ou dans Claude Code (`claude mcp add --transport http cisspbootcamp https://www.cisspbootcamp.online/api/mcp`).

## Sécurité

- **Même porte que l'admin.** La première connexion ouvre la page de connexion Google de l'admin : seule l'adresse `ADMIN_EMAIL` passe. Ben voit ensuite quel outil demande l'accès (son nom, son adresse de retour) et clique « Autoriser ».
- **Jetons.** Jeton d'accès valable 1 h, renouvelé automatiquement (jeton de renouvellement 30 jours, changé à chaque usage). Seule leur empreinte est stockée. PKCE obligatoire (OAuth 2.1).
- **Lecture seule (par défaut).** À l'autorisation, Ben choisit « Autoriser en lecture seule » (bouton principal) ou « Lecture et actions ». Un outil en lecture seule ne voit et n'appelle que les outils de lecture ; `/admin/mcp` affiche le mode de chaque application.
- **Missions EBOS seulement** (portée `ebos_missions`, `lib/mcp/missions-access.ts`). Réservé à EBOS : ce client n'ouvre que les trois routes `/api/ebos/v1/*` et aucun outil. « Agrégats seulement » et les autres modes ne les ouvrent pas. EBOS tient donc deux applications séparées, une par portée.
- **Déconnexion.** `/admin/mcp` liste les outils connectés ; « Déconnecter » coupe l'accès immédiatement.
- **Journal.** Chaque appel d'outil est noté (outil, application, date) et visible sur `/admin/mcp`.
- **Trois niveaux d'outils :**
  - **Lecture** — libre.
  - **Actions réversibles** — directes, journalisées.
  - **Actions sensibles** — Claude les *prépare* ; elles n'ont lieu qu'après un clic de Ben dans l'admin (« Demandes de Claude à valider »). Le statut `paid` ne vient jamais de la prise sans ce clic.
- **Jamais exposé :** import de contacts, envoi en masse ou non sollicité (CADRAGE §6), clés API, connexions Google/LinkedIn (elles se font dans le navigateur).

Les outils appellent les mêmes fonctions que l'admin, avec la même validation Zod.

## Catalogue

### Lot 1 — Lecture (en ligne)

| Outil | Ce qu'il donne |
|---|---|
| `communication_calendar` | Ce que la campagne planifie, jour par jour (jour, semaine ou mois) : posts programmés, publiés ou refusés, articles du blog, étapes du plan de campagne | Marketing › Calendrier de communication |
| `blog_posts` | Les articles des deux blogs : état, en ligne, mot-clé, qui l'a publié ; avec `id`, le texte, le rapport de contrôle, l'historique des versions et (`verify`) la vérification page + sitemap | Marketing › Blog |
| `blog_guide`, `blog_check`, `blog_performance`, `seo_overview`, `seo_audit` | Voir « Blog et SEO pour les agents » ci-dessous | Prise MCP › Blog et SEO |
| `pilot_overview` | Cohortes en campagne : places payées / objectif, état sur la courbe, prévision, inscriptions en cours, origine des payés |
| `action_queue` | La file d'actions du jour (analyses à valider, appels, relances, paiements à confirmer, soldes…) et les indicateurs de la semaine |
| `search_leads` | Chercher des prospects : nom, e-mail, statut, programme, chaleur minimale |
| `get_lead` | Fiche d'un prospect : analyse, appels, inscriptions et paiements, notes, derniers échanges |
| `list_cohorts` | Toutes les cohortes et leur jauge (payés, pré-engagés, places restantes, clôture des admissions) |
| `upcoming_calls` | Rendez-vous des prochains jours (appels découverte et séances de conseil), avec le lien Meet |
| `free_slots` | Créneaux libres de l'agenda Google pour un appel découverte |
| `payments_overview` | Paiements des 30 derniers jours, paiements à confirmer, soldes dus |
| `funnel_report` | Tunnel de la semaine : étapes, sources, pays, question qui fait perdre, boutons, FAQ |
| `marketing_overview` | Publications récentes et programmées, visites qu'elles ont amenées, brouillons à valider |
| `ads_and_promos` | Pub payante (dépense, coût par prospect et par inscrit, verdict) et codes promo |
| `analyst_report` | Le rapport de l'analyste de la semaine : diagnostic, orientations, décisions |
| `health_check` | Santé des intégrations, avec quoi faire pour corriger |

### Lot 2 — Actions réversibles (en ligne, directes, journalisées)

| Outil | Ce qu'il fait | Action de l'admin |
|---|---|---|
| `update_lead` | Ajouter une note datée, notes, étiquettes, statut, prochaine relance, reporter, marquer perdu | Fiche prospect, « Reporter », « Perdu » |
| `record_call_outcome` | Résultat d'un appel ; « veut s'inscrire » et « à relancer » envoient l'e-mail d'après-appel, comme le bouton | File d'actions |
| `mark_followup_done` | Relance envoyée à la main, inscription inachevée traitée | « Envoyé », « Traité » |
| `seat_hold` | Garder une place 48 h, la libérer | Fiche prospect |
| `draft_followup` | Rédiger une relance personnelle (IA), sans l'envoyer | Studio › Relances |
| `writer_settings` | Lit ou change le modèle ChatGPT qui écrit les posts, idées et relances (les vidéos sont écrites et dessinées par Claude) | Studio › Rédiger avec |
| `suggest_post_topics` | Dix fiches de sujet (IA) : public, scène d’ouverture, idée à retenir, offre, appel à l’action, canal, format, lien ; actualité en option | Studio |
| `generate_posts` | Trois variantes (IA) écrites d’après la fiche du sujet (champ `sheet`), rangées en brouillons à valider | Studio |
| `edit_post` | Modifier un post non publié (le lien suivi reste ; le lire d'abord avec `post_details`) | Studio |
| `schedule_post` | Programmer ou déprogrammer un post (LinkedIn, Facebook ou Instagram, selon son canal) avec son visuel : `imageId` (photo), `animationId` (vidéo) ou `carousel` (le PDF de la vidéo, LinkedIn). Le texte exact du post est relu par un autre agent d'abord ; s'il manque quelque chose, rien n'est programmé et la raison est donnée | Studio › Programmer |
| `produce_and_schedule` | Le circuit complet d'un post, comme l'agent interne du cycle : contrôles, relecture par un autre agent, visuel choisi et fabriqué (photo, vidéo avec voix off et musique, carrousel), programmation. Programme seul seulement dans l'autonomie réglée dans la Tour de contrôle ; sinon le post est rendu complet et attend Ben. Vidéo : rappeler l'outil quand le rendu est prêt | Cycle › Publication autonome |
| `promo_codes` | Désactiver un code (créer ou activer un code passe par `request_promo_code`, 16/12) | Codes promo |
| `ad_campaigns` | Créer une campagne suivie, dépense, terminer / réactiver | Pub payante |
| `cohorts` | Créer, modifier, cocher une étape de campagne | Cohortes |
| `set_playbook_mode` | Actif, essai ou arrêté | Playbooks |
| `analyst` | Retenir, écarter, effacer, marquer fait, relancer l'analyse | Analyste |
| `send_test_email` | E-mail de test à Ben uniquement | Santé des intégrations |
| `animations` | Vidéos animées, écrites et dessinées par Claude depuis un post, un article ou une consigne, plans filmés MiniMax si le récit en a besoin, modification des scènes, voix off (`voice`), rendu MP4 sans personne (avec le carrousel PDF), statut et liens. `create` avec `postId` et `render: true` = « Produire la vidéo finale » : plans MiniMax, voix off et montage enchaînés par l'application, MP4 prêt en 5 à 10 minutes (suivre avec `get`). Rien n'est publié ici : `schedule_post` ou `produce_and_schedule` | Marketing › Animation |
| `brands` | Marques et chartes du studio : liste, charte en service (fichier `studio-charter.v1` : `brand_kit` et `studio_profile`), import d'une nouvelle version (toujours en attente de Ben), faits publiables d'une marque. Une mission peut ne joindre que l'empreinte de sa charte enregistrée ; `animations create` avec `brand` produit pour une marque enregistrée hors mission | Marques |
| `topics` | Banque de sujets de chaque marque : chaque idée collectée gardée avec ses sources, sa note, son orientation produit (aucune, légère, appuyée) et son statut. Collecte du lundi (Search Console, tendances Google, flux RSS de la marque, Google News, veille) par Claude, ou à la demande (`collect`). Flux RSS par marque (`feeds`, `feed_add`, `feed_remove`). Les idées de `suggest_post_topics` y sont gardées aussi | Sujets |
| `long_videos` | Vidéos longues 16:9 (5 à 15 min) pour YouTube : recherche sourcée et plan des chapitres avec devis (`plan`), correction du plan (`plan_edit`), un scénario par chapitre (`write`), rendu chapitre par chapitre après acceptation du coût puis assemblage sans réencodage (`render`), chapitres YouTube dans la description (`get`) | Studio vidéo |
| `studio_produce` | Une instruction, une vidéo prête à publier : recherche, scénario, scènes libres, plans filmés et voix dans le budget de la marque, contrôles gratuits, rendu, textes de publication par réseau, puis une seule demande de validation (la validation publie). Avec `minutes`, une vidéo longue enchaînée seule. Avec `order` (cissp, ia), une commande au studio, qui attend son tour dans les plafonds de la marque | Studio vidéo |

Les outils et les boutons de l'admin appellent le même code (`lib/admin-ops/`, `lib/marketing/studio.ts`, `lib/marketing/schedule.ts`).

### Lot 3 — Actions sensibles (en ligne : préparées par Claude, validées par Ben)

Chaque outil vérifie ce qu'il peut, écrit en clair ce qui va se passer et crée une **demande** (`McpRequest`). Elle apparaît en tête de la file d'actions et dans Admin › Prise MCP › Demandes. « Valider » l'exécute une seule fois (réservation atomique), avec le même code que le bouton de l'admin, et vérifie tout à nouveau. « Refuser » ne fait rien. Une demande non traitée expire au bout de 7 jours.

| Outil | Ce que fait la validation | Action de l'admin |
|---|---|---|
| `request_payment_confirmation` | Confirme un paiement reçu hors application : inscription, solde, séance de conseil | « Confirmer » (file, fiche, Conseil) |
| `request_direct_registration` | Inscrit un prospect dans une cohorte, place payée ; e-mail « place réservée » et documents en option | Fiche › Inscription directe |
| `request_diagnosis_send` | Envoie l'analyse du scanner (message tel quel ou réécrit), ou la met de côté | Analyses › Valider et envoyer |
| `request_email` | Envoie une relance à un prospect consentant, ou le rappel de réserver une séance payée | Studio › Envoyer, Conseil › Renvoyer le lien |
| `request_catch_up` | Envoie les e-mails de rattrapage d'une cohorte en retard | Pilotage › Rattrapage |
| `request_linkedin_publish` | Publie un post sur LinkedIn tout de suite | Studio › Publier |
| `request_cohort_send` | Documents de préparation ou invitations aux séances, aux inscrits payés | Cohorte › Documents, Sessions |
| `request_price_change` | Change le montant d'un programme pour un palier | Paramètres › Prix |
| `request_deletion` | Supprime un prospect (RGPD) ou une cohorte vide ou dont les inscrits sont déplacés | Fiche › Supprimer, Cohorte › Supprimer |
| `list_requests` | (lecture) Les demandes en attente et le résultat des dernières ; pour les vôtres encore en attente, l'outil qui les a préparées et leurs arguments actuels (`status: pending` pour ne voir qu'elles) | — |
| `request_approval` | (17/12) Pour 1 à 5 demandes « Avec mon oui » : fige leur version et renvoie un lien vers une page de l'admin où Ben confirme avec son code | — |
| `approval_status` | (17/12) Où en est la validation ; une fois confirmée par Ben, remet une seule fois un reçu | — |
| `approve_request` | (17/12) Avec ce reçu, exécute une seule fois les demandes validées, chacune dans la version que Ben a lue | Demandes › Valider |

**Modifier une demande en attente (13/12).** Quand Ben n'est pas d'accord sur un point, l'agent rappelle l'outil qui a préparé la demande avec tous ses arguments corrigés et `replaces: <numéro>`. Les vérifications sont refaites, la demande garde son numéro et sa délégation, son délai repart, et l'admin affiche « modifiée par l'agent ». Seul l'agent qui l'a préparée peut la modifier (ou un superviseur des demandes, voir plus bas), et seulement tant qu'elle attend Ben ; `replaces` est refusé sur un outil qui ne prépare pas de demande.

Le statut `paid` ne vient donc jamais de Claude : il vient du clic de Ben sur la demande, qui est sa confirmation manuelle (CLAUDE.md, Paiement).

### Lot 4 — Parité avec l'admin (28/11)

Règle de Ben : tout ce que l'admin fait, un agent peut le demander. Chaque outil appelle le même code que le bouton (`lib/admin-ops/`). Mêmes niveaux qu'aux lots 1 à 3 : lecture ; action directe si elle est interne et réversible ; sinon demande préparée, que Ben valide (`request_*`, types déclarés dans `lib/mcp/request-kinds/`). Ce qui resserre agit directement (fermer, réduire, éteindre, baisser) ; ce qui ouvre ou desserre passe par une demande. Une demande qui remplace un réglage entier garde ce que Ben a lu : si le réglage a changé avant sa validation, elle est refusée au lieu d'annuler ce changement.

**Cohortes et formation** (`lib/mcp/tools-cohorts.ts`)

| Outil | Ce qu'il fait | Action de l'admin |
|---|---|---|
| `training_delivery` | (lecture) Séances d'une cohorte, calendriers personnels, évaluations ExamBoot et domaines, dates Bâtisseur IA, vidéothèque, demandes de réouverture, vidéos du Drive | Sessions, Calendriers, Évaluations, Bâtisseur IA, Replays |
| `ia_dates` | Fermer une date Bâtisseur IA ou réduire ses places, tout de suite | Bâtisseur IA › Enregistrer |
| `replay_library` | Créer ou modifier un enregistrement, importer sa vidéo depuis Google Drive, suivre la copie, vérifier si la vidéo est prête | Replays |
| `personal_calendar_limits` | Heure de fin au plus tard des calendriers personnels (semaine, week-end) | Cohorte › Calendriers personnels |
| `cohort_campaign` | Lire ou régler la campagne d'une cohorte (canaux, budget pub, codes partenaires, parrainage), sans toucher au prix | Cohorte › Campagne |
| `request_session_invitation` | Envoi, déplacement, renvoi ou réémission de l'invitation Meet d'une séance | Cohorte › Sessions |
| `request_personal_calendar` | Lien de calendrier personnel, confirmation (invitations Google) ou refus avec message | Cohorte › Calendriers personnels |
| `request_evaluation` | Évaluation ExamBoot (liens par e-mail) ou renvoi d'un lien | Évaluations |
| `request_ia_day` | Ouvrir des dates IA (mises en vente), rouvrir, déplacer, plus de places, changer de journée, inviter (Google), supprimer | Bâtisseur IA |
| `request_replay` | Publication d'un replay (e-mails), suppression d'un enregistrement, d'une vidéo ou d'un lab, réouverture ou refus d'un accès | Replays |
| `request_cohort_launch_price` | Tarif de lancement d'une cohorte (remise par carte) ou son retrait | Cohorte › Campagne |

**Offres, devis et prospects** (`lib/mcp/tools-offers.ts`)

| Outil | Ce qu'il fait | Action de l'admin |
|---|---|---|
| `consulting_services` | (lecture) Services de conseil (actif, prix et code Netticket par palier) et commandes | Conseil |
| `company_requests` | (lecture) Demandes de devis formation et Bâtisseur IA Entreprises, détail, offre ou proposition, acompte ; catalogue entreprises | Devis, Entreprises IA |
| `site_questions` | (lecture) Questions des visiteurs à l'assistant | File d'actions › Questions |
| `list_testimonials` | (lecture) Témoignages publiés et brouillons | Témoignages |
| `quotes` | Statut et note d'une demande de devis ; enregistrer l'offre (numéro DEV) sans rien envoyer | Devis |
| `enterprise_requests` | Statut et note, proposition (numéro DEV), acompte et lien de paiement, sans rien envoyer ; une fois l'acompte demandé, seul Ben change la proposition | Entreprises IA |
| `consulting_session_outcome` | Séance de conseil faite ou client absent | Fiche prospect, file d'actions |
| `mark_question_answered` | Retire une question de visiteur de la file | File d'actions › Répondu |
| `record_invite_to_book` | Invitation à réserver envoyée par Ben : prospect « contacté », relances relancées | File d'actions › Fait |
| `testimonial_draft` | Témoignage non publié, avec les mots réels d'un participant fournis par Ben | Témoignages |
| `request_service_update` | Activer ou désactiver un service de conseil, ses prix par palier | Conseil › Enregistrer |
| `request_promo_code` | Créer un code partenaire ou les codes de parrainage, activer un code (16/12) | Codes promo |
| `request_offers_deletion` | Supprimer une demande de devis, une demande entreprise (pas si acompte payé) ou un témoignage | Devis, Entreprises IA, Témoignages |
| `request_enterprise_deposit_confirmation` | Confirmer un acompte entreprise (demande signée, reçu, e-mail au client) | Entreprises IA › Confirmer l'acompte |
| `request_enterprise_catalog_update` | Catalogue public Bâtisseur IA Entreprises (prix, contenus, options) | Entreprises IA › Offre |
| `request_onboarding_send` | E-mail des documents de préparation à un inscrit payé | Fiche prospect › Envoyer les documents |
| `request_testimonial_publish` | Publier un témoignage, modifier ou retirer un témoignage publié | Témoignages |

**Contenu** (`lib/mcp/tools-content.ts`)

| Outil | Ce qu'il fait | Action de l'admin |
|---|---|---|
| `post_details` | (lecture) Texte complet d'un post ou des posts d'une cohorte, avec identifiant, statut, canal, date, lien suivi et visuel programmé : ce qu'il faut pour corriger un post avec `edit_post` | Marketing › Publications |
| `site_content` | (lecture) Visuels et clips d'un post, ligne éditoriale, seuil du test, textes de la page d'accueil, gabarits, documents | Marketing, Ligne éditoriale, Site, Gabarits, Documents |
| `marketing_posts` | Marquer un post publié ou non, seuil du « test réussi », visuel ou clip MiniMax (facturé), suivi des clips | Marketing |
| `blog_draft`, `blog_publish`, `blog_update`, `blog_unpublish` | Écrire, publier ou programmer, modifier, dépublier un article, selon les permissions de l'agent (voir ci-dessous) | Marketing › Blog |
| `editorial_line` | Modifier ou remettre par défaut la ligne éditoriale, avec retour à la version précédente | Ligne éditoriale |
| `participant_documents` | Désactiver un document de préparation | Documents |
| `request_document_activation` | Activer un document : il part avec chaque envoi aux participants | Documents |
| `request_post_deletion` | Supprimer un post (avec visuels et clips) | Marketing › Supprimer |
| `request_site_copy_change` | Textes de la page d'accueil (section, remise par défaut, tout remettre) | Paramètres › Site |
| `request_template_update` | Modifier un gabarit de message | Paramètres › Gabarits |
| `request_document_deletion` | Supprimer un document et son fichier | Documents |

**Opérations et réglages** (`lib/mcp/tools-ops.ts`)

| Outil | Ce qu'il fait | Action de l'admin |
|---|---|---|
| `settings_overview` | (lecture) Garde-fous et budget IA, plages de l'agenda, paliers et prix, administratif (identité, échéances, demandes RGPD, prospects à purger) | Garde-fous, Google, Prix, Administratif |
| `journal` | (lecture) Journal des actions, par catégorie, prospect ou type | Journal |
| `guardrails_safer` | Arrêt général, éteindre une automatisation, baisser le budget IA ou les messages par semaine ; refuse toute hausse | Garde-fous |
| `availability` | Fermer une plage de disponibilité | Paramètres › Google |
| `request_availability` | Ouvrir une plage réservable, changer l'agenda lu ou le fuseau | Paramètres › Google |
| `admin_records` | Ajouter ou terminer une échéance, noter ou terminer une demande sur les données | Administratif |
| `catch_up_drafts` | L'IA écrit les publications LinkedIn de rattrapage, en brouillon | Pilotage › Rattrapage |
| `request_guardrails_change` | Lever l'arrêt général, rallumer une automatisation, relever une limite | Garde-fous |
| `request_admin_records` | Identité des reçus, suppression d'une échéance, purge de conservation | Administratif |
| `request_price_settings` | Réglage complet d'un palier (pays, montant, Netticket, deux fois) ou d'un prix CC/IA | Paramètres › Prix |

### Blog et SEO pour les agents (11/12/2026)

Un agent connecté (ChatGPT, Claude, le pilote automatique) mène seul le travail éditorial des deux blogs (`cissp` : www.cisspbootcamp.online/blog ; `ia` : batisseur-ia.com/blog) : il étudie le SEO, choisit un sujet, écrit, contrôle, corrige, publie si Ben le lui a accordé, et rend l'adresse et le rapport. Ben peut toujours intervenir, mais n'est plus un passage obligé.

| Outil | Permission | Rôle |
|---|---|---|
| `blog_guide` | `blog:read` | Positionnement, publics, offres et prix vérifiés, prochaines cohortes, piliers et ton (ligne éditoriale), témoignages citables, pages internes et articles en ligne, appels à l'action, format Markdown, règles SEO et de publication, permissions de l'appelant |
| `blog_posts` | `blog:read` | Liste et recherche ; avec `id`, l'article complet, son rapport, ses versions, `verify` |
| `blog_check` | `blog:read` | Contrôle déterministe : `errors` (bloquent), `warnings`, `recommendations`, et les faits (mots, liens, canonique, données structurées) ; sur un article enregistré ou des champs libres |
| `blog_draft` | `blog:write` | Crée ou modifie un article hors ligne ; `idempotencyKey` évite les doublons ; renvoie le rapport |
| `blog_image` | `blog:write` (`blog:update_published` en ligne) | Génère l'image obligatoire de l'article : photo MiniMax dans les règles de la marque, mise en page dans un des trois modèles validés de la marque tiré au hasard (CISSP : panneau nuit, carte blanche, fond vert clair ; Bâtisseur IA : plan de nuit, fiche de plan, photo et ruban), 1200×630, servie par `/api/blog/image/<id>` sur le domaine du blog, avec son texte alternatif |
| `blog_publish` | `blog:publish` (maintenant) ou `blog:schedule` (`at` futur) | Contrôle, rythme, garde-fous, puis mise en ligne, invalidation du cache, vérification page + sitemap |
| `blog_update` | `blog:write` hors ligne, `blog:update_published` en ligne | Modifie (l'adresse d'un article en ligne ne change pas), `restoreRevision` remet une version |
| `blog_unpublish` | `blog:unpublish` | Retire de la publication (retour en brouillon, rien n'est supprimé) |
| `blog_performance` | `analytics:read` | Par article : vues, visiteurs, clics vers l'action, diagnostics, prospects, inscriptions, chiffre d'affaires (direct et assisté) ; Search Console si connectée |
| `seo_overview` | `seo:read` | Pages du sitemap, robots, articles, mots-clés en concurrence, Search Console, mesures du service SEO d'EBOS pour ce blog (`ebos`, voir `docs/SEO-MUTUALISE-CISSP-IA.md` §2), Bing, historique |
| `seo_audit` | `seo:read` | Relecture des pages en ligne : title, description, canonique, noindex, H1, JSON-LD, liens ; liens cassés, orphelins, opportunités de maillage |

**Permissions** (`lib/blog-permissions.ts`) : huit droits (`blog:read`, `blog:write`, `blog:publish`, `blog:schedule`, `blog:update_published`, `blog:unpublish`, `seo:read`, `analytics:read`), par agent et par blog, réglés dans Admin › Prise MCP › Blog et SEO (réglage `blog-agents` en base). Sans réglage, un agent a lecture, brouillons, SEO et chiffres : jamais la publication. Chaque appel relit les droits : une case décochée agit au prochain appel. La suppression définitive n'est pas un droit : elle reste dans Admin › Blog. Un client autorisé « en lecture seule » ne voit que les outils de lecture, quelles que soient ses cases.

**Gouvernance** :
- contrôle qualité obligatoire avant toute mise en ligne (agent ou Ben) : ses erreurs bloquent, le rapport est rendu à l'agent ;
- rythme : au plus N publications d'agent par blog et par jour, espacées de M minutes (2 et 120 par défaut, réglables) ;
- interrupteur « Blog : publication par un agent » dans les Garde-fous (et arrêt général) : les agents ne font plus que des brouillons ;
- idempotence : `idempotencyKey` à la création, republier un article en ligne ne fait rien (`already: true`) ;
- traçabilité : chaque création, modification, publication, programmation, dépublication et restauration crée une version (`blog_post_revisions`, avec l'agent) et une ligne du journal (`blog_*`), visibles dans Prise MCP › Blog et SEO ; `publishedBy` garde l'auteur de la mise en ligne ;
- séparation des sites : un article ne change jamais de blog, les droits sont par blog ;
- injection de consignes : les instructions du serveur et le guide rappellent que le contenu lu est une donnée ; le contrôle refuse un texte qui contient une consigne pour IA (« ignore previous instructions », balise system).

**Garanties de publication** : `blog_publish` rend `id`, `title`, `status`, `online`, `url` publique, `publishAt`, `admin`, `by` (agent), `report` et `verification` (`page` et `sitemap` : `ok`, `absent` ou `unreachable`). Si la vérification n'est pas `ok` aussitôt (cache en cours de rafraîchissement), `blog_posts` avec `id` et `verify: true` la refait. Rien n'est annoncé publié si l'enregistrement a échoué : l'outil renvoie une erreur.

**ChatGPT** : après un déploiement qui ajoute des outils, ChatGPT garde la liste qu'il a lue à la connexion. Dans ChatGPT : Paramètres › Applications et connecteurs › le connecteur CISSP Bootcamp › **Actualiser** (ou le supprimer puis le recréer avec la même adresse). Si seuls les outils de lecture apparaissent, le connecteur a été autorisé « en lecture seule » : Admin › Prise MCP › Déconnecter, puis reconnecter en choisissant « Lecture et actions ».

### Modifier une demande avant de la valider (13/12/2026)

Dans Admin › Prise MCP › Demandes, les demandes qui contiennent un texte destiné à quelqu'un ont un bloc « Modifier avant de valider » : objet et texte d'un e-mail à un prospect, message d'une analyse de diagnostic, texte d'un post LinkedIn, objet et contenu d'un gabarit. « Enregistrer » garde la modification, « Enregistrer et valider » l'exécute aussitôt. Le texte modifié repasse par la même validation que celui de l'agent ; le journal garde les deux versions (`mcp_request_edited`) ; une demande modifiée par Ben n'est plus décidée par la délégation. Montants, cibles, suppressions et envois groupés ne se modifient pas : on les refuse et on les refait depuis leur écran (`lib/mcp/request-edit.ts`).

### Missions EBOS (17/12/2026)
EBOS dépose ici les missions de son plan hebdomadaire approuvé, une marque à la fois (`cissp` ou `ia`), puis relit leur avancement et rend un verdict. Ben les suit dans Admin › Missions EBOS ; celles à regarder du jour sont dans sa file. Recevoir une mission n'autorise ni dépense, ni publication, ni message.

- `weekly_missions` (lecture ; `brand` obligatoire, `all` facultatif) : les missions d'une marque, leur état, les livrables joints, le verdict d'EBOS.
- `weekly_mission_deliver` (action ; `brand`, `mission`, `kind`, `ref` ou `note`) : joint ce qui a été produit. Une mission reçue devient « Commencée » ; seul Ben la déclare livrée, bloquée, close ou annulée.

### Délégation (28/11, quatre niveaux depuis le 16/12)

Admin › Prise MCP › Délégation : pour chaque type de demande, Ben choisit qui décide. Spécification et réponses de Ben : `docs/VALIDATION-CONVERSATION.md`.

- **Moi seul** (par défaut) : la demande attend son clic.
- **Avec mon oui** : l'agent appelle `request_approval` et donne à Ben un lien vers une page de l'admin ; Ben y lit les demandes telles qu'enregistrées et confirme avec le code à 6 chiffres de son téléphone, jamais dans la conversation. Ben peut aussi valider dans Demandes. Voir « Validation par code » ci-dessous.
- **Agent avec contrôle** : l'agent validateur (`lib/mcp/validator.ts`, un second appel à Claude) relit le résumé et les données exactes ; s'il approuve, la demande s'exécute ; dans le doute, elle attend Ben avec la remarque du validateur.
- **Agent seul** : la demande s'exécute dès qu'elle est préparée.

Toute exécution passe par le même chemin que le clic de Ben (`decideRequest`, une seule fois, journalisée avec `decidedBy` : `ben`, `ben_chat`, `validator` ou `agent`). Plafonds fixés par type dans `lib/mcp/delegation.ts` (réponses de Ben du 16/12) :

- **Moi seul, toujours** : l'argent reçu (paiements, inscriptions directes, acomptes entreprise), le desserrage des garde-fous, la purge de conservation.
- **Avec mon oui au plus** : ce qui touche des personnes ou de l'argent à venir (e-mails, diagnostics, rattrapages, envois de cohorte, renvois de liens de séance et d'évaluation, invitations, publication LinkedIn, prix, codes promo `offers_promo_code`, services, identité des reçus `ops_business`), et les suppressions de prospect ou de cohorte (`deletion`).
- **Avec contrôle au plus** : textes du site, catalogue entreprise, témoignages, gabarits, dates IA sans personne inscrite. Une date IA qui a des personnes (place sur la date, inscription ou place réservée sur sa cohorte d'entrée) et dont l'heure change ou qui ferme demande au moins « Avec mon oui » (`requestCeiling`).
- **Agent seul possible** : activer un document, supprimer une échéance, ajouter une disponibilité.

Au premier affichage de la page après le 16/12, les réglages enregistrés au-dessus de leur nouveau plafond sont abaissés (journal `mcp_delegation_saved`, avant et après), et la page liste les types passés à « Avec mon oui » jusqu'au prochain enregistrement. L'arrêt général des garde-fous suspend « Avec contrôle » et « Agent seul », pas « Avec mon oui » (c'est Ben qui dit oui). Le plafond quotidien (20 par défaut) ne compte que les décisions de l'agent et du validateur. L'agent lit sa délégation (`delegation_settings`) mais ne peut pas la changer.

### Validation par code (16/12, refaite le 17/12 après la revue de #198)

Le site ne voit que l'appel de l'agent : un « oui » relayé ne prouve rien, et un code relayé par l'agent n'est pas lié aux demandes que Ben a vraiment lues. Le code se tape donc sur une page de l'admin, jamais dans une conversation (`lib/mcp/approval-challenge.ts`).

- **Enrôlement** (Admin › Prise MCP › Délégation › Validation par code, session admin seulement) : « Activer » crée un secret TOTP (RFC 6238, `lib/totp.ts`), l'affiche une fois en QR code et en clair, puis demande un premier code. Secret chiffré au repos (`lib/crypto.ts`, `GOOGLE_TOKEN_ENCRYPTION_KEY`) dans `site_settings` (`mcp-approval-totp`). Réinitialiser ou désactiver annule toutes les validations en cours.
- **1. `request_approval { requests: [id…] }`** (1 à 5) : l'agent ne donne que des numéros. Le serveur vérifie chaque demande (en attente, non supervisée, au niveau « Avec mon oui » en ce moment), fige sa version et l'empreinte de son résumé dans une validation à usage unique (`mcp_approval_challenges`, identifiant aléatoire, 15 minutes, 5 ouvertes au plus par agent) et renvoie le lien `/admin/mcp/valider/<id>`.
- **2. La page de l'admin** (session Google de Ben) : les demandes, lues dans la base ; celles modifiées depuis sont signalées et bloquent la validation. Tout est vérifié avant que le code serve ; puis le code (pas courant ou précédent, jamais déjà servi) valide l'ensemble. « Refuser » révoque la validation. Les validations ouvertes sont aussi listées en tête de Demandes.
- **3. `approval_status { validation }`** : pour l'agent qui l'a demandée seulement. Une fois Ben d'accord, remet **une seule fois** un reçu opaque (`rcpt_…`, conservé en sha256, 10 minutes).
- **4. `approve_request { receipt }`** : consomme le reçu une fois (réservation atomique), puis chaque demande est revérifiée et passe par `decideRequest(id, true, now, "ben_chat", revisions)`. Un lot est vérifié en entier avant le code, mais s'exécute demande par demande : un e-mail envoyé reste envoyé si la suivante échoue ; le résultat de chacune est rendu.
- **Arrêt d'urgence** : l'arrêt général des garde-fous ramène « Avec mon oui » au clic de Ben et bloque chaque étape (demande, confirmation, exécution).
- **Jamais dans un journal** : ni le code ni le reçu ne sont journalisés (journaux `mcp_approval_requested`, `mcp_approval_confirmed`, `mcp_approval_revoked`, et par demande « validée par Ben avec son code »). Le journal d'appel MCP ne garde que l'outil et le client.
- **Verrou** : 5 codes faux en 15 minutes verrouillent la validation 30 minutes (journal, alerte en tête de la file d'actions).
- **Traçabilité** : `mcp_requests.approved_via` (`admin` ou `code`), `approval_client_id` (l'agent qui a demandé la validation), `approval_summary_sha` (le résumé approuvé). Admin › Demandes affiche « Validée par Ben avec son code dans l'admin, à la demande de <agent> ».
- Le pilote automatique, les agents internes et le validateur n'ont aucun de ces outils.

### Le Dispatcher et son équipe (28/11, revu le 26/12)

Admin › Équipe IA. Le Dispatcher (`lib/pilot/agent.ts`) coordonne l'équipe à partir des missions d'EBOS : il est réveillé par leur arrivée, les confie aux agents, lit ce qui est rendu et livre (`docs/DELEGATION-AGENTS.md`). Une fois par jour (après 7 h UTC), il fait aussi le service du jour et envoie son rapport à Ben (« Fait », « En attente de vous », « Pour demain »). Il appelle les outils de la prise MCP en interne, avec la même validation, le même code et le même journal que l'agent de Ben.

- **Arrêté** (par défaut), **Essai** (outils de lecture seulement : il écrit ce qu'il ferait), **Actif** (lecture, actions réversibles, et demandes, que la Délégation décide).
- 24 actions d'outil au plus par passage (réglable) ; budget IA du mois et du jour, arrêt général et interrupteur « Dispatcher » des garde-fous s'appliquent ; la pression par prospect et le consentement sont vérifiés par les outils eux-mêmes.
- Les consignes de Ben (priorités du mois) sont lues à chaque passage. Les passages et leurs rapports se lisent dans l'admin et par l'outil `pilot_runs`. Seul Ben règle le pilote.

### Restent dans l'admin seulement

- **Connexions Google et LinkedIn** : elles demandent un navigateur (OAuth).
- **Téléversements depuis l'ordinateur de Ben** : vidéos, labs, documents. L'import d'une vidéo depuis Google Drive, lui, passe par `replay_library`.
- **Accès des clients MCP et validation des demandes** : un agent ne gère jamais ses propres accès et ne valide jamais ses propres demandes. La délégation, réglée par Ben, décide qui valide (voir ci-dessus) ; au niveau « Avec mon oui », l'agent ne fait que transmettre le code de Ben.
- **Code de validation** : activer, réinitialiser ou désactiver le code TOTP.

### Supervision des relances en attente
Dans Admin › Prise MCP › Applications connectées, Ben peut accorder ou retirer la supervision des courriels à un client autorisé en lecture et actions. Aucune permission par défaut ; contrôle par identifiant OAuth, pas par le nom du client.
- `get_pending_email` : `requestId`, contenu complet d'une relance en attente, destinataire, auteur, version et statut. Permission de supervision requise.
- `edit_pending_email` : `requestId`, `expectedVersion` (renvoyée par la lecture), `subject`, `text`. Corrige sur place, ne change ni le destinataire, ni le type, ni l'auteur initial. Vérifie le consentement, le contenu et le lien de réservation ; refuse une version périmée, une demande expirée ou traitée.
- Une relance supervisée ne peut jamais être exécutée par la délégation automatique. Ben valide dans l'admin. L'identité du correcteur et la révision sont journalisées. Le mécanisme générique `replaces` reste limité aux demandes non supervisées de leur auteur.

### Supervision des demandes (16/12/2026)
Dans Admin › Prise MCP › Applications connectées, l'interrupteur « Supervision des demandes » accorde ce droit à un client autorisé en lecture et actions (SiteSetting `mcp_request_supervisors`, identifiant OAuth). Il est relu à chaque appel : il vaut dès l'appel suivant, sans reconnexion, sans nouveau client ; retiré, il cesse de même. Jamais pour le pilote interne ni une application « Agrégats seulement ».
- Avec ce droit, un agent modifie avec `replaces` une demande en attente préparée par un autre agent, de tout type. L'auteur reste enregistré, la note dit qui a modifié et quels arguments ont changé (destinataire ou cible en premier). La demande passe à `humanReviewRequired` : ni le code de Ben (`approve_request`) ni la délégation ne la valident, seulement son clic dans l'admin.
- `refuse_request` (`requestId`, `reason` obligatoire) : refuse une demande en attente, la sienne sans droit particulier, celle d'un autre agent avec ce droit. Rien n'est exécuté ; statut `rejected`, `decidedBy = agent_refusal`, la raison dans le résultat et au journal (`mcp_request_refused_by_agent`). Refus définitif : une demande corrigée se prépare à nouveau. Exclu du pilote interne.
- Si un client MCP conserve l'ancien catalogue, actualiser le connecteur dans ChatGPT et ouvrir une nouvelle conversation.
