# EBOS 2D — Contrat de lecture agrégée

Statut : proposé (#188). Document public : aucune donnée, configuration ni preuve de production. Le schéma lisible par machine est dans [`aggregate-contract.v1.json`](aggregate-contract.v1.json), les exemples synthétiques dans [`fixtures/`](fixtures/). Le code les régénère (`pnpm ebos:contract`) et un test échoue s'ils divergent.

## 1. Pourquoi

Une identité OAuth « Lecture seule » limite les mutations, mais elle voit toutes les données lues par l'admin. Par exemple, `payments_overview` renvoie les noms des prospects, `pilot_runs` les rapports et les actions, `weekly_cycle` le plan, et `company_requests` les dossiers d'entreprise. EBOS ne doit accéder à aucune fiche individuelle.

D'où une **identité à outils agrégés**. Elle réutilise l'OAuth et les calculs existants, mais ne voit que cinq outils `ebos_*`. Ces outils ne renvoient que des comptes, des montants, des taux, des états codés et des dates.

## 2. L'identité « Agrégats seulement »

| Élément | Règle |
|---|---|
| Obtention | La même procédure OAuth 2.1 + PKCE que la prise MCP (`/api/mcp/register`, `/admin/mcp/autoriser`, `/api/mcp/token`). Le propriétaire clique « Agrégats seulement » sur l'écran de consentement. |
| Décision | Côté serveur, à **chaque appel** : une ligne `site_settings` `mcp-aggregate:<client_id>` (une par client, donc sans perte en cas de consentements simultanés). Aucune migration. |
| Ordre d'écriture | La ligne est écrite **avant** l'émission du code. En cas d'échec, le client reste plus restreint, jamais moins. Un nouveau consentement « Lecture seule » ou « Lecture et actions » ne la retire qu'**après** l'émission du nouveau code. |
| Portée du jeton | `scope: "aggregate"` (sinon `admin`). Elle n'est qu'informative : seul le serveur décide. |
| Outils visibles | `ebos_revenue`, `ebos_leads`, `ebos_cohorts`, `ebos_operations`, `ebos_costs`, tous `level: read`, `readOnlyHint: true`. |
| Autre outil | Erreur JSON-RPC `-32602` « Outil inconnu : <nom> » : l'outil est absent de `tools/list` et ne s'exécute pas. |
| Identité indéterminable | Si la liste d'autorisation est illisible : HTTP 503, JSON-RPC `-32603`, `Retry-After: 30`. Le client n'est jamais traité comme un client ordinaire par défaut. |
| Révocation | « Déconnecter » supprime le client, ses jetons et sa ligne agrégée. Les autres clients gardent leurs jetons et leur mode. |
| Autres clients | Inchangés : un client « Lecture seule » voit les outils `read` sans `ebos_*`, un client « Lecture et actions » voit les 116 outils. |
| Journal | Chaque appel est journalisé comme avant (`actions_log` `mcp_call` : outil, succès, identifiant du client). |

## 3. Enveloppe réelle

Requête :

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ebos_leads","arguments":{"days":30}}}
```

Succès pour un outil `ebos_*` : l'objet arrive dans `structuredContent` (MCP 2025-06-18), et son `outputSchema` est publié dans `tools/list`. Le même objet est aussi sérialisé en JSON dans `content[0].text`, pour les clients plus anciens.

```json
{"jsonrpc":"2.0","id":1,"result":{"structuredContent":{"contract":"cisspbootcamp.aggregate.v1","tool":"ebos_leads","…":"…"},"content":[{"type":"text","text":"{\n \"contract\": \"cisspbootcamp.aggregate.v1\", …}"}]}}
```

Les autres outils de la prise, hors de cette identité, ne renvoient que `content[0].text`.

Erreur d'outil : `result.isError: true`, avec un message en français dans `content[0].text`. Erreur de protocole : `error.code` (-32600, -32601, -32602, -32603).

Les cinq outils `ebos_*` renvoient toujours **un objet** au premier niveau, avec les mêmes champs communs :

- `contract` ;
- `tool` ;
- `generatedAt` ;
- `window` = `{ days, from, to }`, en UTC ISO 8601.

## 4. Outils, paramètres, fenêtres, métriques

| Outil | Paramètres | Fenêtre | Contenu |
|---|---|---|---|
| `ebos_revenue` | `days` 1–365 (défaut 30) | `[to − days, to]` sur `paidAt`, `balancePaidAt` et `depositPaidAt` | Centimes USD. Places payées : nombre, premiers versements (montant moins le solde restant dû, comme l'« encaissé » de `payments_overview`), soldes réglés, remises ; ventilation par programme et par moyen de paiement. Paiements manuels à confirmer, soldes dus, conseil payé, acomptes Entreprises, total encaissé. |
| `ebos_leads` | `days` (défaut 30) | `createdAt` | Prospects créés, consentements, désinscriptions ; répartition par statut, chaleur (seuils de `lib/scoring.ts`), source, pays et palier ; état de toute la base (total, joignables, statuts). |
| `ebos_cohorts` | aucun | aucune (`days = 0`) | Cohortes non terminées. Identifiant, programme, statut, dates, capacité, payées, gardées, pré-engagées, restantes. Pour celles en campagne : objectif, attendu du jour, état codé (`not_open`, `late`, `on_track`, `ahead`, `reached`, `closed`), rythme hebdomadaire, inscriptions commencées. |
| `ebos_operations` | `days` (défaut 7) | passages du pilote, échecs du cycle, demandes décidées | Arrêt général et automatisations coupées ; derniers réveils de l'ordonnanceur (GitHub, Vercel, autre) et verdict. Cycle de la semaine : mode, automatisation, présent ou non, nombre d'objectifs et d'actions par état, bail d'écriture ou délai après échec, échecs. Pilote : passages par statut (`done`, `incomplete`, `stopped`, `failed`, `running`) et par déclenchement, dernier passage (dates, statut, nombre d'actions). Demandes en attente par type et décidées par issue. |
| `ebos_costs` | `days` (défaut 30) | `actions_log ai_usage` | Dépense IA du mois et budget, dépense IA sur la fenêtre par fonctionnalité (USD décimal, 4 décimales). Campagnes payantes actives et dépense enregistrée (centimes). |

Règles de confidentialité :

- **Ce qui n'est jamais renvoyé** : nom, e-mail, téléphone, texte libre (rapport, plan, note, message, erreur), identifiant de personne ou d'organisation, référence de paiement.
- **Catégories** : seuls des codes `^[a-z0-9_:-]{1,40}$` sont renvoyés ; toute autre valeur devient `other`.
- **Petits groupes** : les sources et les pays de moins de 3 personnes sont fondus dans `other`.
- **Comptes exclus** : les comptes de test (`@example.com`, `@example.test`) et celui de l'administrateur sont exclus des prospects et des revenus. Le filtre est appliqué dans la requête ; l'adresse n'est jamais renvoyée.
- **Validation** : chaque réponse est validée par un schéma strict (`additionalProperties: false`). Un champ imprévu fait échouer l'appel au lieu de sortir.

## 5. Les outils de lecture existants (hors de cette identité)

Leur forme réelle, pour qui les utilise avec un client « Lecture seule ». Légende des colonnes :

- **Forme** : type du premier niveau du JSON dans `content[0].text`.
- **PII / texte** : présence de données personnelles ou de texte libre.
- **Effet externe** : appel à un service tiers pendant la lecture.

| Outil | Forme | Paramètres | PII / texte | Effet externe |
|---|---|---|---|---|
| `pilot_overview` | **tableau** | aucun | origine des payés | non |
| `pilot_runs` | **tableau** | `limit` 1–10 | rapport, actions, erreur | non |
| `list_cohorts` | **tableau** | `upcomingOnly` | nom de cohorte | non |
| `search_leads`, `upcoming_calls`, `site_questions`, `list_testimonials` | **tableau** | divers | oui | non |
| `company_requests` | objet (`catalog`, détail) **ou tableau** (liste) | `type`, `id`, `status`, `limit` | dossiers, contacts | non |
| `payments_overview` | objet | `days` 1–365 | noms des prospects, références | non |
| `weekly_cycle` | objet | `weekKey` | plan, stratégie, mémoire | non |
| `get_lead`, `get_pending_email`, `journal`, `action_queue` | objet | divers | oui | non |
| `funnel_report`, `marketing_overview`, `ads_and_promos`, `analyst_report`, `settings_overview`, `delegation_settings`, `training_delivery`, `site_content`, `consulting_services`, `communication_calendar`, `list_requests`, `blog_*` | objet | divers | textes, parfois des personnes | non |
| `health_check` | objet | aucun | non | **oui** : sonde chaque service tiers |
| `free_slots` | objet | `limit` | non | **oui** : Google Agenda |
| `seo_audit` | objet | `site`, `limit` | non | **oui** : relit les pages en ligne |
| `seo_overview`, `blog_performance` | objet | `site`… | non | **oui** si la Search Console est connectée |

Tout appel MCP, même en lecture, écrit une ligne `mcp_call` au journal et peut mettre à jour `lastUsedAt` du client.

## 6. Niveau réel des capacités mixtes

Les capacités du manifeste dont les outils n'ont pas tous le même niveau. Chaque niveau ci-dessous a été vérifié dans le catalogue (`lib/mcp/catalog.ts`). **Aucune n'entre dans l'identité agrégée**, ni les sondes à effet externe.

| Capacité | Niveau déclaré | Outils et niveau réel |
|---|---|---|
| `cisspbootcamp.analyst` | write | `analyst_report` read, `analyst` write |
| `cisspbootcamp.ops.health` | write | `health_check` read (sonde externe), `send_test_email` write |
| `cisspbootcamp.site_questions` | write | `site_questions` read, `mark_question_answered` write |
| `cisspbootcamp.guardrails` | request | `settings_overview` read, `guardrails_safer` write, `request_guardrails_change` request |
| `cisspbootcamp.content.site` | request | `site_content` read, `request_site_copy_change` et `request_template_update` request |
| `cisspbootcamp.offers.consulting` | request | `consulting_services` read, `consulting_session_outcome` write, `request_service_update` request |
| `cisspbootcamp.testimonials` | request | `list_testimonials` read, `testimonial_draft` write, `request_testimonial_publish` request |
| `cisspbootcamp.calls.availability` | request | `availability` write, `request_availability` request |
| `cisspbootcamp.cohorts.sessions` | request | `personal_calendar_limits` write, `request_session_invitation` et `request_personal_calendar` request |
| `cisspbootcamp.cohorts.bulk_send` | request | `catch_up_drafts` write, `request_cohort_send` et `request_catch_up` request |
| `batisseur_formation.ia_days` | request | `ia_dates` write, `request_ia_day` request |
| `cisspbootcamp.replays` | request | `replay_library` write, `request_replay` request |
| `cisspbootcamp.email.prospect` | request | `draft_followup` write, `request_email` request |
| `cisspbootcamp.ops.admin_records` | request | `admin_records` write, `request_admin_records` request |
| `cisspbootcamp.content.documents` | request | `participant_documents` write, `request_document_activation` request |

## 7. Recette

Tests automatisés, sans base réelle, sans identifiant ni appel externe :

- `tests/ebos-aggregate.test.ts`
  - projections sur données synthétiques (revenus, prospects, états, coûts) ;
  - aucune chaîne hors codes, dates et littéraux du contrat ;
  - clés personnelles interdites ;
  - schéma strict ;
  - contrat et exemples publiés à jour ;
  - chaque exemple valide son schéma.
- `tests/ebos-aggregate-access.test.ts`, en passant par la vraie route `/api/mcp` :
  - `tools/list` de l'identité agrégée réduit aux 5 outils ;
  - refus des outils individuels, de mutation, de demande et des sondes externes ;
  - aucun nom ni texte libre dans les colonnes lues ;
  - autres clients inchangés ;
  - 503 si l'identité est indéterminable ;
  - révocation limitée au client visé ;
  - portée `aggregate` ;
  - ordre d'écriture au consentement.

Recette manuelle (par le propriétaire, aucun identifiant ne transite ailleurs) :

1. Enregistrer un client EBOS, puis cliquer « Agrégats seulement » dans `/admin/mcp/autoriser`. Admin › Prise MCP affiche « Agrégats seulement (EBOS) ».
2. Appeler `tools/list` : cinq outils `ebos_*`.
3. Appeler `payments_overview` : « Outil inconnu ».
4. Appeler `ebos_operations` et lire `cycle` et `scheduler` (voir §8).
5. Cliquer « Déconnecter » : l'appel suivant répond 401.

## 8. Ordonnanceur et cycle de la semaine

Constat, à partir des journaux publics GitHub Actions et sans déclencher de cycle :

- **Workflow `reminders`** : il est réglé sur `*/15 * * * *`, mais GitHub ne l'a exécuté qu'environ deux fois par jour la semaine dernière. Le lundi de la semaine du 14/12, avant le ticket, ont tourné le cron quotidien Vercel de 07:05 UTC et une exécution GitHub vers 10:00 UTC.
- **Conditions d'écriture du cycle** : il s'écrit le lundi à partir de 06:00 UTC, au premier réveil de chaque heure (bail de 55 minutes), si l'automatisation `cycle` est active et que le mode n'est pas `off`. Chacun de ces deux réveils aurait donc dû l'écrire.
- **Causes possibles du `cycle: null`** :
  - l'automatisation `cycle` est coupée (arrêt général ou interrupteur) ;
  - le mode du cycle est `off` ;
  - un échec d'écriture a mis le bail en délai d'une heure.
- **Ce qui manquait** : ni l'une ni l'autre cause ne se voyait de l'extérieur. `ebos_operations` les expose maintenant : `cycle.mode`, `cycle.automation`, `cycle.writeLease`, `cycle.retryAfter`, `cycle.failuresInWindow`, et `scheduler.last*At` avec `verdict`.

Solution minimale, sans souscription faite :

| Option | Coût indicatif | Effet | Limite |
|---|---|---|---|
| Vercel Pro, puis remettre `/api/cron/reminders` toutes les 15 min dans `vercel.json` et supprimer le workflow GitHub | environ 20 USD par membre et par mois, selon la grille publique de Vercel à vérifier au moment de souscrire | Cadence tenue par la plateforme qui héberge déjà le site. Ce passage est de toute façon requis avant les premiers encaissements (usage commercial, voir CLAUDE.md). | Abonnement à décider par le propriétaire. |
| Ordonnanceur externe gratuit (déclencheur cron d'un Worker Cloudflare, ou service de cron) qui appelle `/api/cron/reminders` avec `Authorization: Bearer <CRON_SECRET>` | 0 USD dans les offres gratuites | Cadence réelle de 15 minutes sans changer d'offre. Le réveil est compté « other » (fréquent) par la carte Santé. | Le secret est stocké chez un tiers ; un compte de plus à surveiller. |
| Garder GitHub Actions seul | 0 USD | Aucun changement. | Cadence non garantie, observée à environ deux exécutions par jour. |

Décision du propriétaire (14/12) : ordonnanceur externe gratuit, un Worker Cloudflare (`scheduler/cloudflare-worker.js`, planification `*/15 * * * *`). Il détient son propre jeton ; le site n'en garde que l'empreinte SHA-256 (`CRON_EXTERNAL_SHA256`) et ne lui ouvre que `/api/cron/reminders` et `/api/cron/netticket`. Ses passages apparaissent dans `ebos_operations` sous `scheduler.lastOtherAt`. La planification GitHub est retirée (le workflow reste lançable à la main) pour qu'aucun rappel ne parte deux fois ; le cron quotidien Vercel reste en secours. Vercel Pro reste à prévoir avant le passage en usage commercial.

## 9. Transmission

Le contrat (ce document, `aggregate-contract.v1.json`, `fixtures/`) et la recette (§7) sont transmis à `services_examboot-ops#4`.
