# Agents de Formations (CISSP Bootcamp et Bâtisseur IA)

## 1. Objet et périmètre

Ce document décrit les agents IA de la plateforme Formations (marques `cissp` et `ia`), tels qu'ils existent dans le code au 17/12/2026, pour l'étude qu'ExamBoot lance afin de se doter d'agents sur ce modèle (coordinateur, analyste, rédacteur, SEO) et d'ouvrir des stratégies croisées.

- Il décrit l'existant. Ce n'est ni une spécification ni une promesse.
- Chaque affirmation renvoie à un fichier du dépôt. Les numéros de ligne correspondent à la branche `main` au commit `bab497f` (16/12/2026).
- Aucun chiffre de production n'y figure. Les seuls nombres sont des constantes du code, cités avec leur source. Ce qui n'est pas mesuré est marqué « non mesuré ».
- Sources principales : `skills/agents/*/SKILL.md`, `skills/agents/_shared/regles-communes.md`, `lib/agents/`, `lib/pilot/`, `lib/mcp/delegation.ts`, `lib/mcp/delegation-server.ts`, `lib/mcp/requests.ts`, `lib/mcp/validator.ts`, `lib/guardrails.ts`, `lib/studio/`, `lib/production/`, `docs/MCP.md`, `docs/VALIDATION-CONVERSATION.md`, `docs/PILOTAGE.md`, `docs/enterprise-integration/`.

Ce fichier est nouveau. Il ne modifie aucun des fichiers de `docs/enterprise-integration/` épinglés par EBOS.

## 2. Les agents

L'équipe compte cinq agents, définis comme des données pures dans `lib/agents/registry.ts:16` (`AGENT_IDS`). Chaque agent a un nom système fixe, un rôle, un moteur, ses outils MCP, ses lignes de coût IA et ses limites. Le prénom qu'on peut leur donner reste dans l'administration : aucun prospect ne doit croire qu'il échange avec une personne (`lib/agents/registry.ts:9-13`, `skills/agents/_shared/regles-communes.md:26`).

| Agent | Rôle | Moteur | Déclencheur interne | Il confie à… | Source |
|---|---|---|---|---|---|
| Dispatcher | Coordination (pilote automatique) | Claude | Un passage par jour à partir de 07 h UTC | Copywriter, SEO blogger, Videographer | `registry.ts:42-53`, `lib/pilot/rules.ts:21` |
| Strategist | Analyse stratégique | Claude | Agent interne à son heure (09 h UTC par défaut), plus les automatismes du cycle, de l'analyste, de la veille et des sujets | Dispatcher (le plan) | `registry.ts:54-65` |
| Copywriter | Posts et relances | ChatGPT | Agent interne à son heure | Videographer | `registry.ts:66-77` |
| SEO blogger | Blog et SEO | Agent connecté (Claude), avec le contrôle de l'application | Agent interne à son heure | Videographer | `registry.ts:78-89` |
| Videographer | Vidéo et images | ChatGPT pour le scénario, MiniMax pour les plans et la voix | Agent interne à son heure | aucun | `registry.ts:90-101` |

Répartition « qui écrit, qui analyse » : les textes de communication s'écrivent avec ChatGPT par les outils de l'application, et l'analyse stratégique se fait avec Claude (`regles-communes.md:28-31`, `registry.ts:27`).

### 2.1 Fonctionnement commun

- **Trois façons de travailler.**
  1. *Pilote automatique* : c'est le Dispatcher, dans la plateforme (`lib/pilot/agent.ts:21-30`).
  2. *Agents internes* : Videographer, Copywriter, Strategist et SEO blogger peuvent aussi tourner dans la plateforme (`lib/agents/team.ts:15`). Chacun a un mode `off`, `trial` (lecture seule) ou `on`, et le mode `off` est le défaut (`team.ts:19`, `team.ts:41-43`).
  3. *Client MCP externe* : Claude ou ChatGPT, connectés par la prise MCP, avec le skill téléchargé du rôle (`lib/agents/skill-download.ts`, `docs/MCP.md`).
- **Une seule boucle d'exécution.** Les agents internes utilisent la boucle du pilote. Chacun y apporte son skill, ses outils, son garde et son plafond d'appels (`lib/agents/team-server.ts:73-100`, `lib/pilot/agent.ts:46-54`). Les outils sont appelés dans le processus, avec le même code, la même validation et le même journal que pour un client MCP (`lib/pilot/agent.ts:14-19`).
- **Ce qu'un agent interne peut appeler.** Il a accès aux outils de lecture et à ses propres outils, sauf ceux de `PILOT_EXCLUDED_TOOLS` (`lib/agents/team.ts:54-57`). Il fait au plus 12 appels d'outil par passage (`TEAM_MAX_TOOL_CALLS`, `team.ts:24`). Son passage est réglé par une heure UTC, 9 par défaut, et un jour de la semaine facultatif (`team.ts:32-34`).
- **Outils jamais appelés en interne.** Il s'agit de `approve_request`, `refuse_request`, `send_test_email`, `record_call_outcome`, `mark_followup_done`, `consulting_session_outcome`, `record_invite_to_book` et `mark_question_answered` (`lib/pilot/rules.ts:48-59`). Le code de Ben ne se donne jamais à un agent interne (`rules.ts:49`).
- **Arrêts.** L'arrêt général et l'interrupteur de chaque automatisme (`pilot`, `team`) suspendent les passages (`lib/pilot/server.ts:61`, `lib/agents/team-server.ts:58`). Le budget IA mensuel est vérifié avant chaque appel au modèle (`aiBudgetGate`, `lib/pilot/agent.ts:82`).
- **Traces.** Chaque passage est journalisé : `pilot_runs` pour le pilote et `actions_log` de type `agent_run` pour les autres, avec le rapport et l'empreinte du skill utilisé (`team-server.ts:95-100`).
- **Comptabilité par agent.** Chaque agent possède des outils et des lignes de coût IA. L'activité de l'équipe (appels, échecs, dépense) se calcule à partir du journal (`registry.ts:104-138`).
- **Rapport.** Chaque passage se termine par un rapport à Ben en trois parties : « Fait », « En attente de vous », « Pour demain » (`team.ts:161`, `skills/agents/dispatcher/SKILL.md:27`).

### 2.2 Dispatcher (coordinateur)

- **Rôle.** Il lit le cycle de la semaine, fait avancer le plan du jour en confiant chaque tâche au bon agent, puis rend compte (`registry.ts:46`). Son skill est aussi la consigne du pilote automatique (`lib/pilot/agent.ts:23-30`).
- **Déclencheurs.**
  - L'ordonnanceur Cloudflare appelle `/api/cron/reminders` toutes les 15 minutes (`scheduler/cloudflare-worker.js:2-14`).
  - Ce cron relance `/api/cron/pilot` à partir de 07 h UTC (`app/api/cron/reminders/route.ts:92`, `PILOT_HOUR_UTC`, `lib/pilot/rules.ts:21`).
  - Vercel ajoute un cron quotidien sur `/api/cron/reminders` (`vercel.json`). Le workflow GitHub `reminders.yml` sert de déclencheur manuel de secours.
  - Ben peut aussi cliquer sur « Lancer maintenant » dans l'admin (`pilotPlan`, `force`, `rules.ts:85-86`).
- **Fréquence et plafonds.**
  - Un passage par jour. Un passage qui a échoué est repris une seule fois, avec seulement les appels qui restent dans la journée (`rules.ts:76-95`).
  - Au plus 24 appels d'outil et 14 tours par passage (`rules.ts:23`, `rules.ts:25`).
  - Un bail empêche deux passages de se chevaucher (`lib/pilot/server.ts:34-35`).
- **Modes.** En `trial`, il n'a que la lecture. En `on`, il a la lecture, les actions réversibles et les demandes (`rules.ts:61-65`).
- **Outils.** `pilot_overview`, `action_queue`, `pilot_runs`, `weekly_cycle`, `cycle_plan`, `list_requests`, `delegation_settings`, `set_playbook_mode`, `request_catch_up`, `communication_calendar`, `health_check`, `journal`, `weekly_missions`, `weekly_mission_deliver` (`registry.ts:48`). En mode `on`, il appelle aussi les autres outils permis par son mode, par exemple `animations`, `draft_followup`, `request_email` et `request_linkedin_publish` (`dispatcher/SKILL.md:9-15`).
- **Ce qu'il prépare.** Des brouillons, une action réversible ou une demande `request_*`. Ce qui écrit à quelqu'un, encaisse, publie ou supprime passe par une demande, et la délégation décide (`dispatcher/SKILL.md:18`).
- **Lignes de coût.** `pilot` et `validator` : l'agent validateur est facturé sur sa ligne (`registry.ts:49`).
- **Ce qu'il ne fait jamais.**
  - Il ne décide rien en dehors de la délégation.
  - Il n'écrit pas les textes lui-même.
  - Il ne paie pas, ne supprime pas et ne change aucun prix (`registry.ts:50`).
  - Il ne réécrit pas un texte produit par ChatGPT (`dispatcher/SKILL.md:12`).

### 2.3 Strategist (analyste)

- **Rôle.** Il mesure le tunnel et les ventes, écrit la stratégie de la semaine et le rapport du lundi, et propose des ajustements (`registry.ts:58`). Il formule au plus trois recommandations. Chacune comprend le constat chiffré, l'action, l'agent qui l'exécute et la façon de vérifier le résultat (`skills/agents/strategist/SKILL.md:15`).
- **Déclencheurs.**
  - Comme agent interne, il tourne à son heure (`team.ts:32`).
  - Son travail passe aussi par des automatismes facturés sur ses lignes `cycle`, `analyst`, `news`, `watch` et `agent_strategist` (`registry.ts:61`) :
    - le cycle de la semaine, écrit par Claude le lundi à partir de 06 h UTC puis mesuré chaque jour (`lib/cycle/rules.ts:3-11`, `rules.ts:52`, `app/api/cron/reminders/route.ts:102`) ;
    - l'analyste, le dimanche (`lib/analyst/rules.ts:28-29`) ;
    - la veille du marché, le dimanche (`reminders/route.ts:88`) ;
    - la collecte de la banque de sujets, le lundi (`reminders/route.ts:90`, `app/api/cron/topics/route.ts`).
- **Outils.** `analyst`, `analyst_report`, `funnel_report`, `marketing_overview`, `payments_overview`, `ads_and_promos`, `list_cohorts`, `topics` (`registry.ts:60`).
- **Métriques.** Les objectifs du cycle ne portent que sur des métriques comptées par le code : `analyses`, `diagnostics`, `calls`, `paid`, `visitors`, `posts`, `cohort_paid` (`lib/cycle/rules.ts:66-74`). Un objectif n'est jamais estimé.
- **Banque de sujets.** Il lit les sujets, les retient ou les écarte, peut relancer une collecte et proposer des flux RSS. Un sujet sans suite est archivé au bout de 90 jours (`strategist/SKILL.md:18-19`, `ARCHIVE_AFTER_DAYS`, `lib/topics/topics.ts:25`).
- **Ce qu'il ne fait jamais.**
  - Il n'exécute pas : le plan passe par le Dispatcher et Ben (`strategist/SKILL.md:22`).
  - Il ne cite aucun chiffre qui ne vienne pas d'un outil (`registry.ts:62`).
  - En mode interne, l'outil `analyst` lui est refusé, parce que retenir ou écarter une orientation reste la décision de Ben (`team.ts:107-110`). Son skill mentionne pourtant `analyst` pour « lancer ou relire » l'analyse (`strategist/SKILL.md:16`). Cet écart est reporté au §7.

### 2.4 Copywriter (rédacteur)

- **Rôle.** Il fait écrire par ChatGPT les posts, les idées de sujets, les relances et les brouillons de témoignage, dans la ligne éditoriale (`registry.ts:70`).
- **Outils.** `suggest_post_topics`, `generate_posts`, `edit_post`, `marketing_posts`, `editorial_line`, `schedule_post`, `draft_followup`, `request_email`, `request_linkedin_publish`, `catch_up_drafts`, `testimonial_draft` (`registry.ts:72`).
- **Garde en mode interne** (`team.ts:81-101`).
  - Il ne programme pas de post (`schedule_post`).
  - Il ne réécrit pas un post (`edit_post`).
  - Il ne touche ni à la ligne éditoriale ni aux témoignages.
  - `marketing_posts` ne lui sert qu'en lecture.
  - Chaque passage a des quotas : `suggest_post_topics` 2, `generate_posts` 2, `catch_up_drafts` 1, `draft_followup` 6, `request_email` 6, `request_linkedin_publish` 2 (`COPYWRITER_QUOTAS`, `team.ts:79`).
- **Niveaux d'approbation.** Une relance (`email`) et un post LinkedIn (`linkedin`) montent au plus jusqu'au niveau `ben_chat` (`lib/mcp/delegation.ts:68`, `delegation.ts:70`).
- **Ce qu'il ne fait jamais.**
  - Il n'envoie et ne publie rien sans validation ou délégation de Ben.
  - Il n'écrit qu'aux personnes qui ont donné leur accord.
  - Il n'utilise aucun chiffre, prix, date ou témoignage inventé (`skills/agents/copywriter/SKILL.md:18-21`).

### 2.5 SEO blogger

- **Rôle.** Il choisit les sujets d'après le référencement. Il rédige, illustre, contrôle et publie les articles des blogs `cissp` et `ia`, dans les permissions que Ben lui accorde (`registry.ts:82`).
- **Outils.** `blog_guide`, `blog_posts`, `blog_check`, `blog_draft`, `blog_image`, `blog_publish`, `blog_update`, `blog_unpublish`, `blog_performance`, `seo_overview`, `seo_audit` (`registry.ts:84`).
- **Méthode.** `blog_guide` d'abord, puis `blog_draft`, toujours une image, et `blog_check` jusqu'à zéro erreur. Il publie seulement s'il en a la permission (`skills/agents/seo-blogger/SKILL.md:12-18`).
- **Garde en mode interne** (`team.ts:113-128`).
  - `blog_unpublish` reste la décision de Ben.
  - L'image est payante (MiniMax) et demande l'interrupteur « images payantes » de Ben, éteint par défaut (`team.ts:36`).
  - Chaque passage a des quotas : `blog_draft` 2, `blog_update` 3, `blog_image` 1, `blog_publish` 1 (`team.ts:113`).
- **Ce qu'il ne fait jamais.** Il n'écrit aucun prix, date ou témoignage absent du guide. Le blog `ia` ne nomme jamais Ben (`seo-blogger/SKILL.md:20-23`).

### 2.6 Videographer

- **Rôle.** Il réalise les vidéos animées, les plans, la voix off, les carrousels et les visuels. Il travaille pour nos marques et pour les missions EBOS d'autres marques (`registry.ts:94`).
- **Outils.** `studio_produce`, `animations`, `long_videos`, `produce_and_schedule`, `brands` (`registry.ts:96`). Le chemin par défaut est `studio_produce`, qui enchaîne seul la recherche, le scénario, les plans, la voix, les contrôles, le rendu, les textes de publication et la demande de validation (`skills/agents/videographer/SKILL.md:12-13`).
- **Budget par marque.**
  - Par défaut : 2 $ par vidéo courte, 5 $ par vidéo longue, 25 $ par mois, sauf réglage dans la charte de la marque (`DEFAULT_BUDGET`, `lib/brands/charter.ts:21`).
  - Dans ce budget, l'agent dépense sans demander. Au-delà, l'outil refuse et l'agent doit dire à Ben ce que coûterait l'étape (`lib/studio/budget.ts:4-24`).
  - Les actions de Ben sont enregistrées mais jamais plafonnées (`budget.ts:7-8`).
- **Garde en mode interne.**
  - `produce_and_schedule` lui est refusé, puisqu'il programmerait une publication.
  - En `trial`, il n'a que les actions de lecture (`team.ts:69-76`).
- **Ce qu'il ne fait jamais.**
  - Il ne publie rien lui-même (`videographer/SKILL.md:50`).
  - Il ne modifie pas les chartes de `cissp` et `ia` (`videographer/SKILL.md:35`).
  - Pour une mission EBOS, il n'utilise ni plans MiniMax, ni images, ni voix off (`videographer/SKILL.md:49`).

## 3. Délégation et garde-fous

### 3.1 Les quatre niveaux

Pour chaque type de demande, Ben choisit qui décide (`lib/mcp/delegation.ts:21-37`) :

| Niveau | Libellé admin | Effet |
|---|---|---|
| `ben` | Moi seul | L'agent prépare, Ben valide d'un clic dans Demandes. C'est le défaut partout (`delegation.ts:144-148`, `delegation.ts:151-152`). |
| `ben_chat` | Avec mon oui | L'agent lit la demande à Ben dans la conversation. Ben donne son code à 6 chiffres, l'agent appelle `approve_request` (`delegation.ts:7-10`). |
| `checked` | Agent avec contrôle | L'agent validateur relit. S'il approuve, la demande s'exécute. Sinon, elle attend Ben avec sa remarque. |
| `agent` | Agent seul | Exécutée dès qu'elle est préparée, et journalisée. |

Au niveau `ben_chat` :

- 5 codes faux en 15 minutes verrouillent la validation par code pendant 30 minutes (`lib/mcp/approval.ts:18-20`).
- Si la validation par code est verrouillée ou n'est pas activée, la demande retombe au niveau `ben` (`delegation.ts:172-175`).

La PR #202, ouverte et non fusionnée, change ce niveau : Ben validerait par un lien sur sa page d'admin, et non plus par un code TOTP relayé par l'agent. Le présent document décrit `main`.

### 3.2 Plafonds par famille de types

`KIND_POLICY` fixe pour chaque type un niveau maximal que Ben ne peut pas dépasser. Un type absent de la table reste au niveau `ben` (`delegation.ts:62-125`).

| Famille | Plafond | Exemples (source) |
|---|---|---|
| Argent reçu | `ben` | `payment`, `registration`, `offers_deposit_confirm` (`delegation.ts:65-66`, `:99`) |
| Garde-fous, purge de masse | `ben` | `ops_guardrails`, `ops_retention_purge` (`:113`, `:116`) |
| Publication d'une vidéo du studio | `ben` | `content_video_publish` (`:111`) |
| Contact avec des personnes | `ben_chat` | `email`, `diagnosis`, `catch_up`, `cohort_send`, envois de séances et d'évaluations (`:67-84`) |
| Prix et remises | `ben_chat` | `price`, `offers_service_update`, `offers_promo_code`, `ops_tier_update`, `ops_program_price_update` (`:72`, `:96-97`, `:117-118`) |
| Post LinkedIn | `ben_chat` | `linkedin` (`:70`) |
| Livraison à une autre marque | `ben_chat` | `content_brand_delivery` (`:110`) |
| Irréversible, public | `checked` | suppressions, sections du site, catalogue, gabarits (`:85-107`) |
| Sans plafond | `agent` | `content_document_activate`, `ops_deadline_delete`, `ops_availability_add` (`:109`, `:115`, `:119`) |

Certaines demandes reçoivent un plafond plus strict au cas par cas. Par exemple, une date IA déjà réservée dont l'heure change ou qui ferme demande au moins `ben_chat` (`lib/mcp/delegation-server.ts:32-48`).

### 3.3 Plafond quotidien et arrêt d'urgence

- **Plafond quotidien.** Au plus 20 demandes par jour UTC s'exécutent sans Ben, par défaut (`DEFAULT_DAILY_CAP = 20`, réglable jusqu'à `MAX_DAILY_CAP = 200`, `delegation.ts:132-134`). Seules les décisions `agent` et `validator` sont comptées (`delegation-server.ts:27-30`). Au-delà, la demande attend Ben (`delegation.ts:178`).
- **Arrêt général des garde-fous.** Il suspend les niveaux `checked` et `agent`, mais pas `ben_chat` (`delegation.ts:177`). Il arrête aussi chaque automatisme marqué `global`, dont `pilot`, `team`, `cycle`, `autoPublish` et `blogAgents` (`lib/guardrails.ts:21-44`, `guardrails.ts:78-80`).
- **Interrupteurs.** Chaque automatisme a aussi le sien (`guardrails.ts:21-44`).
- **Budget IA mensuel.** Il vaut 30 USD par défaut (`DEFAULT_AI_BUDGET_USD`, `guardrails.ts:50`).
- **Pression commerciale.** Au plus 2 messages automatiques par semaine et par personne, par défaut (`DEFAULT_PRESSURE_PER_WEEK`, `guardrails.ts:51`).

### 3.4 Agent validateur

Un second modèle (Claude) relit le résumé que Ben lirait et les données exactes de la demande (`lib/mcp/validator.ts:7-12`). Il approuve seulement si tout est vrai :

- le résumé et les données concordent ;
- la demande est proportionnée ;
- le texte est honnête, sans chiffre ni témoignage inventé ;
- côté Bâtisseur IA, Ben n'est pas nommé ;
- il n'y a pas d'envoi non sollicité.

Dans le doute, il laisse la demande à Ben (`validator.ts:14-27`). Il ne modifie ni ne refuse jamais lui-même. Seule la version qu'il a lue peut s'exécuter (`delegation-server.ts:106-112`).

### 3.5 Circuit des demandes

1. **Préparation.** Un outil `request_*` crée une ligne `mcp_requests` (`createRequest`, `lib/mcp/requests.ts:192`). Une demande expire au bout de 7 jours (`REQUEST_TTL_DAYS`, `requests.ts:22`). Une demande identique n'est pas créée deux fois (`requests.ts:147`).
2. **Délégation.** `applyDelegation` choisit qui décide (`delegation-server.ts:90-116`).
3. **Décision.** Ben (clic ou code), le validateur ou l'agent passent tous par `decideRequest`, le même chemin que le clic de Ben.
   - La demande est réclamée une seule fois.
   - Si elle a été modifiée depuis la lecture, elle ne s'exécute pas.
   - Le résultat est journalisé (`mcp_request_decided`, `requests.ts:382-406`).
4. **Correction et refus.**
   - L'auteur peut corriger une demande en attente avec `replaces` (`reviseRequest`, `requests.ts:266`).
   - Un agent peut refuser sa propre demande. Il peut refuser celle d'un autre seulement si Ben lui a accordé la supervision des demandes. Le refus doit être motivé (`requests.ts:408-439`).
   - Une demande corrigée par un superviseur ne s'exécute plus que sur le clic de Ben (`requests.ts:261-264`).

### 3.6 File d'actions et e-mail du matin

- **File d'actions.** Ben ouvre `/admin` et y trouve, par priorité, ce qu'il doit faire (`lib/action-queue.ts:22-25`) : demandes de Claude à valider, appels, paiements, relances, actions du cycle, ajustements à décider, publications prêtes, demandes d'entreprises, etc. (`action-queue.ts:28-42`). L'outil MCP `action_queue` la lit.
- **E-mail du matin.** À partir de 06 h UTC (`MORNING_HOUR_UTC`, `lib/morning.ts:93`), Ben reçoit les tâches du jour et le bilan d'hier. Les jours sans rien à signaler, aucun e-mail ne part (`lib/morning-server.ts:14-17`). Chaque type d'élément de la file a son libellé, imposé par le typage (`morning.ts:9-37`).
- **Rapport du lundi.** Il est envoyé à Ben seul et continue pendant l'arrêt général (`guardrails.ts:36`).

### 3.7 Journal

Les traces sont écrites dans les tables suivantes :

- `actions_log`, avec les types `mcp_call` (chaque appel d'outil), `mcp_request_decided`, `mcp_request_refused_by_agent`, `agent_run`, `agent_run_settings_saved`, `ai_usage`, `mcp_production_grant` et `production_mission_*` ;
- `pilot_runs`, pour les passages du pilote.

Sources : `requests.ts:404`, `requests.ts:437`, `team-server.ts:31`, `team-server.ts:95`, `lib/production/permission.ts:44`, `lib/production/server.ts`, `docs/enterprise-integration/capabilities.v1.json` (`known_limits` des capacités MCP).

## 4. Production et publication séparées

Dans tous les canaux, produire et publier sont deux étapes distinctes. La publication suit toujours une permission explicite ou la validation de Ben.

- **Blog.**
  - Sans permission explicite, un client MCP a seulement les droits `blog:read`, `blog:write` (brouillons), `seo:read` et `analytics:read` (`lib/blog-permissions.ts:32`).
  - `blog:publish`, `blog:schedule`, `blog:update_published` et `blog:unpublish` doivent être accordés par Ben, client par client et site par site. Ils sont vérifiés à chaque appel (`blog-permissions.ts:4-25`).
  - Supprimer un article n'est pas une permission : cela se fait dans l'admin (`blog-permissions.ts:14-15`).
  - Les agents publient au plus 2 articles par jour et par site, avec au moins 120 minutes entre deux publications, par défaut (`blog-permissions.ts:39-40`).
  - La publication est refusée si le contrôle qualité trouve une erreur (`lib/blog-agent-server.ts:167`). L'interrupteur `blogAgents` ramène tous les agents aux seuls brouillons (`blog-agent-server.ts:51`).
- **Posts.**
  - Le Copywriter et le Dispatcher produisent des brouillons.
  - Un post LinkedIn immédiat passe par une demande `linkedin`, plafonnée à `ben_chat` (`delegation.ts:70`). Elle publie sur le profil de Ben par l'API LinkedIn (`lib/linkedin.ts`).
  - `schedule_post` programme un post. Le cron des publications le publie le jour prévu : LinkedIn sur le profil de Ben, Facebook sur la Page, Instagram sur le compte lié, par la Graph API (`lib/mcp/tools-write.ts:228-231`, `lib/meta.ts`, `app/api/cron/posts`). Ce n'est pas une demande, et c'est pour cela que le Copywriter interne n'a pas le droit de l'appeler (`team.ts:93`).
- **Publication autonome du cycle.**
  - Elle est arrêtée par défaut (`lib/cycle/publish.ts:20-23`).
  - Active, elle ne programme sur LinkedIn que les posts du plan qui passent les contrôles fixes et la relecture du validateur. Ils sont programmés au moins un jour à l'avance, pour que Ben puisse les retirer.
  - Elle est limitée à 3 posts par semaine par défaut (`publish.ts:5-13`, `publish.ts:27`). WhatsApp n'a pas d'API de publication : le post attend dans la file de Ben.
- **Studio vidéo.**
  - La production est autonome dans le budget de la marque (§2.6).
  - Une vidéo prête crée une demande `content_video_publish` (`lib/studio/publication-server.ts:108`). Son plafond est `ben` : la validation de Ben est la publication (`delegation.ts:111`, `lib/studio/publish-server.ts:11-17`).
  - La vidéo part sur les comptes YouTube, TikTok ou Instagram propres à la marque, connectés par OAuth dans Admin › Marques (`lib/social/networks.ts:3-8`). Les réseaux utilisés sont ceux du profil de la marque, ou les trois par défaut (`charter.ts:143-145`).
  - Chaque réseau garde son résultat. Un réseau en échec est retenté seul, au plus 3 fois (`publish-server.ts:22`). Une issue incertaine n'est jamais renvoyée automatiquement (`lib/studio/publication.ts:16`).
  - Une vidéo de mission EBOS est refusée à la publication (`publication-server.ts:63-68`, `:80`).

## 5. Cycle d'une mission EBOS reçue

1. **Permission « production pour une autre marque ».**
   - Ben l'accorde client par client dans Admin › Prise MCP › Applications connectées (`lib/production/permission.ts:4-15`, `:35-46`).
   - Elle est refusée à un client en lecture seule et à toute identité « Agrégats seulement » d'EBOS, au moment de l'accord et de nouveau à chaque appel (`permission.ts:27-32`, `:54-62`).
   - Si la vérification échoue, l'appel est refusé (`permission.ts:59-60`).
   - Elle est vérifiée par l'outil `animations` (`lib/mcp/tools-write.ts:44-53`, `:478`, `:713`).
2. **Contrôles à la réception, avant tout appel payant** (`checkMission`, `lib/production/server.ts:193-212` ; `missionProblems`, `lib/production/mission.ts:114-145`).
   - La charte respecte le schéma `brand-kit.v1` et la mission respecte `production-mission.v1`.
   - La marque est au catalogue EBOS et `formations/animations` la sert, en état `pilot` ou `available` (`mission.ts:124-129`).
   - La version et l'empreinte sha256 canonique de la charte sont celles que nomme la mission (`mission.ts:134-136`).
   - Les faits viennent du produit propriétaire de la marque (`mission.ts:142`) et ne sont pas datés après la mission.
   - Les fichiers de la charte sont joignables.
   - Une marque de cette plateforme (`cissp`, `ia`) est refusée en mission (`mission.ts:137`). C'est l'équivalent local de la garde `mission_intra_product` d'EBOS.
   - Le catalogue lu est la copie épinglée `contracts/ebos/capability-catalog.v1.json`, importée statiquement (`mission.ts:3`, `mission.ts:45-51`), au commit EBOS `2fe5d3cb` avec son empreinte (`contracts/ebos/PIN.json`). Aujourd'hui, `serves` ne contient que `ctffactory`.
   - Une même `mission_id` n'est produite qu'une fois. La même `mission_id` avec un autre contenu est refusée (`server.ts:28-32`, `:284-287`).
3. **Écriture.** Le scénario est écrit avec la charte et les seuls faits de la marque. Rien n'est rendu à la réception (`server.ts:20-30`, `:253`).
4. **Coût annoncé, puis accepté.**
   - `mission_render` sans `accept_cost` donne seulement l'estimation, sans rien lancer. Le coût est déclaré « inconnu » en partie (minutes de rendu, stockage), jamais nul (`server.ts:346-347`, `:96-101`).
   - Avec `accept_cost: true`, l'acceptation est tracée et le rendu est lancé une fois (`server.ts:328-335`). Le skill demande l'accord de Ben avant ce second appel (`videographer/SKILL.md:43`).
5. **Validation de la livraison.**
   - Quand le MP4 est prêt, une demande `content_brand_delivery` est créée (`server.ts:413-431`). Son plafond est `ben_chat` (`delegation.ts:110`).
   - La mission passe à l'état `awaiting_validation`.
6. **Livraison.**
   - Après validation, la mission passe à `delivered` avec une référence opaque `formations:animation/<id>`, qui n'est ni une URL, ni un chemin, ni un jeton (`server.ts:66`, `:438-453`).
   - Si la vidéo a changé depuis la demande, rien n'est livré (`server.ts:448`).
   - La vidéo n'est jamais programmée ni publiée sur nos canaux (`server.ts:28-29`, `lib/studio/publication-server.ts:80`).
7. **Lecture agrégée séparée.**
   - Les 5 outils `ebos_revenue`, `ebos_leads`, `ebos_cohorts`, `ebos_operations` et `ebos_costs` sont en lecture seule (`readOnlyHint`). Ils ne sont servis qu'à l'identité « Agrégats seulement », qui ne voit rien d'autre (`docs/enterprise-integration/aggregate-contract.md:19-22`, `lib/mcp/aggregate-access.ts:3-14`).
   - Ces outils ne déclenchent rien, et cette identité ne peut pas produire (`permission.ts:30`).

## 6. Contributions possibles aux stratégies croisées

### 6.1 Signaux que Formations peut fournir

**Déjà exposés à EBOS.** Le contrat `cisspbootcamp.aggregate.v1` est encore à l'état `proposed` (`docs/enterprise-integration/aggregate-contract.v1.json:3`). Il couvre exactement 5 outils (`aggregate-contract.v1.json`, `identity.tools`) :

| Outil | Signal (agrégé, sans donnée individuelle) |
|---|---|
| `ebos_cohorts` | Cohortes non terminées par programme (`cissp`, `cc`, `ia`) : capacité, places payées, gardées et restantes ; pour celles en campagne, objectif, attendu du jour et état codé (`late`, `on_track`, `ahead`…) |
| `ebos_leads` | Prospects créés, consentements, désinscriptions ; répartition par statut, chaleur, source, pays et palier (groupes de moins de 3 fondus dans `other`) |
| `ebos_revenue` | Encaissements par programme et par moyen de paiement, soldes dus, conseil, acomptes Entreprises (centimes USD) |
| `ebos_operations` | Arrêt général, automatismes coupés, ordonnanceur, cycle de la semaine, passages du pilote, demandes par type et par issue |
| `ebos_costs` | Dépense IA du mois et budget, dépense par fonctionnalité, campagnes payantes |

Règles du contrat : aucun nom, e-mail, texte libre ni identifiant de personne, et une réponse validée par un schéma strict (`aggregate-contract.v1.json`, `rules`).

**Présents dans l'application mais pas exposés.** Le tableau suivant liste des pistes pour l'étude, et non des engagements. Toute extension passerait par une nouvelle version du contrat, décidée par la direction. Elle ne passerait jamais par un sixième outil sur l'identité agrégée.

| Donnée | Source |
|---|---|
| Préparation des candidats à l'analyse de profil (`ready`, `conditional`, `not_yet`) | `prisma/schema.prisma:23-27`, `ScannerResponse.readiness` |
| Demandes de devis d'entreprises par certification (`cissp`, `cc`, `both`), effectif et échéance | `prisma/schema.prisma:1064-1076` |
| Métriques du cycle comptées par le code | `lib/cycle/rules.ts:66-74` |
| Banque de sujets par marque | `lib/topics/` |
| Performances des blogs et SEO | outils `blog_performance`, `seo_overview` |

### 6.2 Signaux que Formations voudrait recevoir (souhaits, sans chiffre)

- La demande par certification sur ExamBoot, en agrégat et par période (CISSP, CC, et toute autre certification préparée sur ExamBoot). Elle aiderait à décider d'ouvrir une cohorte ou de la promouvoir.
- La tendance des scores d'entraînement par domaine CISSP, en agrégat, pour orienter les contenus du Copywriter, du SEO blogger et du Videographer.
- Le nombre de candidats ExamBoot qui ont consenti à une orientation vers CISSP Bootcamp (voir §6.4), une fois ce circuit défini.
- Les périodes d'examen ou de forte activité observées par ExamBoot, pour caler le calendrier de communication.

Aucun de ces signaux n'existe aujourd'hui dans cette application. Les volumes sont non mesurés.

### 6.3 Ce que Formations commande déjà à ExamBoot

**`cissp.evaluations.examboot`** (`docs/enterprise-integration/capabilities.v1.json:1161-1216`) :

- Statut `tested`, transport `mcp`, outil `request_evaluation`, espaces de noms `cissp` et `cc`.
- Effets : une proposition (créer ou renvoyer une évaluation de cohorte). À l'exécution, le test est créé par l'API ExamBoot v1, avec la clé de plateforme et de serveur à serveur, puis un e-mail d'invitation part vers les participants.
- Types de demande : `cohorts_evaluation_create` et `cohorts_evaluation_resend`, plafonnés à `ben_chat`. Validation obligatoire (`approval_required: true`).
- Limites déclarées :
  - ExamBoot n'est appelé que par son API documentée, jamais par sa base ;
  - une seule identité de service, sans identité par participant ;
  - chaque appel est journalisé.

Capacités liées, dans le même fichier :

- `cissp.evaluations.examboot_webhook` (`:3445`) : retour signé des scores (HMAC, `POST /api/webhooks/examboot`).
- `cissp.examboot.practice_test` (`:3838`) : tests d'entraînement ExamBoot pour les prospects (`POST /api/examboot/test`).
- `cissp.examboot.client` (`:4172`) : le client de l'API.
- Voir aussi `docs/enterprise-integration/README.md:165-172`.

### 6.4 Orientation consentie de candidats ExamBoot vers CISSP Bootcamp

L'identifiant **`examboot.proposed.cissp_cc_orientation` est introuvable dans ce dépôt**. Il n'apparaît ni dans `docs/enterprise-integration/`, ni dans `contracts/ebos/`, ni dans le code. Il vient sans doute d'un fichier d'ExamBoot ou d'EBOS.

Ce dépôt ne décrit ni le consentement ni le statut `proposed` de cette capacité. Les seuls cadres existants sont les suivants :

- Le consentement est explicite, non pré-coché et horodaté (`consent_at`). Il n'y a ni import de contacts ni envoi non sollicité (`CLAUDE.md`, « Données personnelles » ; `docs/CADRAGE.md` §6).
- Les agents n'écrivent qu'aux personnes qui ont donné leur accord (`regles-communes.md:38`).
- Les missions transversales ne portent aucun identifiant personnel, seulement des références locales opaques (`docs/enterprise-integration/COMMON.md:28`).

Une orientation devrait respecter ces règles. Elle est à décrire à partir de la source ExamBoot.

## 7. Limites connues et points à confirmer

- **Skill du Strategist.** Il cite `analyst` pour « lancer ou relire » l'analyse (`strategist/SKILL.md:16`), alors que la garde interne refuse tout appel à `analyst` (`team.ts:107-110`). En mode interne, il ne peut donc pas relire par cet outil. Point à confirmer avec Ben.
- **Agents internes.** Ils sont arrêtés par défaut (`team.ts:41-43`). Les modes réellement réglés en production sont non mesurés ici.
- **Niveau `ben_chat`.** Il est en cours de refonte dans la PR #202 (lien de validation sur la page d'admin à la place du code TOTP). §3.1 décrit `main`.
- **Statut du contrat agrégé.** Il est `proposed` (`aggregate-contract.v1.json:3`).
- **Fichier épinglé.** La copie de `capabilities.v1.json` de ce dépôt diffère de la version épinglée par EBOS (dérive signalée le 16/12, hors de ce document).
- **Nouvelle marque servie.** Le catalogue EBOS est une copie épinglée. Pour qu'EBOS fasse servir une nouvelle marque (par exemple `examboot`), il faudra recopier le catalogue, changer le commit et les empreintes de `contracts/ebos/PIN.json`, puis relancer les tests (`PIN.json`, champ `note`). Il faudra aussi que la charte de la marque soit importée et validée par Ben, ou jointe à la mission (`server.ts:270-273`).
- **Coût d'une mission.** Il reste en partie inconnu (minutes de rendu, stockage) et n'est jamais présenté comme nul (`server.ts:96-101`).
- **Une seule identité de service chez ExamBoot**, sans identité par participant (`capabilities.v1.json:1213`).
- **Ordonnanceur.** Les commentaires de `vercel.json`, de `reminders.yml` et de certaines `known_limits` de `capabilities.v1.json` ne citent pas tous la même source du réveil de 15 minutes : Cloudflare Worker, ou GitHub. Le code actuel désigne le Worker Cloudflare (`scheduler/cloudflare-worker.js:2-14`, `.github/workflows/reminders.yml:1-6`).
