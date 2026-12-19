# Google Analytics 4 — CISSP Bootcamp et Bâtisseur IA

Complément au mandat du 19/12/2026. Code : `lib/analytics/ga4.ts` (règles, pur), `components/analytics/Ga4.tsx` (bandeau et chargement), `lib/analytics/ga4-data.ts` (lecture agrégée), outil MCP `ga4_report`.

## Principe

- **Une propriété GA4 par marque** : CISSP Bootcamp (`www.cisspbootcamp.online`, hors `/ia`) et Bâtisseur IA (`batisseur-ia.com` et `/ia/...`). Aucune page n'envoie à la propriété de l'autre marque.
- **Pas de deuxième collecte** : les événements sont ceux de notre traceur existant (`lib/tracking/client.ts`, `/api/track`), envoyés aussi à GA4 quand le visiteur l'a accepté. Notre mesure interne (sans tiers) et Vercel Analytics (sans cookie) restent la source des prospects et ventes réels.
- **Consentement** : rien n'est chargé avant un clic. « Accepter » et « Refuser » ont la même apparence ; le refus est gardé 6 mois (`cb_consent`). Mode de consentement Google : mesure seulement (`analytics_storage` accordé ; `ad_storage`, `ad_user_data`, `ad_personalization` refusés). Le choix se modifie depuis la page Confidentialité.
- **Jamais envoyé à Google** : nom, e-mail, téléphone, contenu des formulaires, adresses privées. L'adresse de page envoyée ne garde que les paramètres `utm_*` (un lien de rendez-vous ou de document ne part pas).
- **Pages non mesurées** : `/admin`, `/api`, `/documents`, `/rendu`, `/desinscription`, `/replays`, `/test-cissp`.

## Événements

| Événement GA4 | Quand | Source |
|---|---|---|
| `page_view` | chaque page publique | GA4 (adresse sans paramètres privés) |
| `cta_click`, `book_click`, `faq_open`, `diagnostic_start` | clics et débuts de parcours | traceur existant |
| `generate_lead` (`lead_type` : diagnostic, quote, enterprise) | analyse envoyée, demande de devis, demande Entreprises IA | page de confirmation ou formulaire, après enregistrement serveur |
| `book_appointment` | rendez-vous confirmé | page de confirmation |
| `purchase` (`transaction_id`, `value` en USD, `currency`) | inscription payée | page de remerciement, **seulement si la base dit « payé »** (webhook) ; jamais du retour navigateur |
| Campagnes | `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` | lus par GA4 sur la page d'arrivée ; les liens suivis de l'application les portent déjà |

Clés à marquer dans chaque propriété : `generate_lead`, `book_appointment`, `purchase`.

## Ce que Ben fait dans Google Analytics (une fois par marque)

1. analytics.google.com › Admin › **Créer › Propriété** : nom « CISSP Bootcamp » (puis « Bâtisseur IA »), fuseau horaire et devise **USD**.
2. Dans la propriété : **Flux de données › Ajouter un flux › Web** : URL `https://www.cisspbootcamp.online` (pour Bâtisseur IA : `https://batisseur-ia.com`). Laisser « Mesure améliorée » activée. Copier l'**ID de mesure** (`G-…`).
3. **Admin › Paramètres des données › Conservation des données** : 14 mois.
4. **Admin › Événements clés** : ajouter `generate_lead`, `book_appointment`, `purchase` (ils apparaissent aussi après les premiers envois).
5. **Admin › Détails de la propriété** : copier le **numéro de propriété** (chiffres).
6. **Admin › Gestion des accès à la propriété** : rôle **Lecteur** pour le compte Google connecté à l'application (celui de l'agenda), et pour le compte de service d'EBOS (voir plus bas).
7. Vercel › Projet › Settings › Environment Variables (Production) — ce ne sont pas des secrets :
   - `NEXT_PUBLIC_GA4_ID_CISSP` = `G-…` de CISSP Bootcamp ; `NEXT_PUBLIC_GA4_ID_IA` = `G-…` de Bâtisseur IA ;
   - `GA4_PROPERTY_CISSP` et `GA4_PROPERTY_IA` = les numéros de propriété.
   Redéployer (les `NEXT_PUBLIC_` sont lus à la construction).
8. Google Cloud (projet de l'application) › API et services › Bibliothèque › **Google Analytics Data API** › Activer.
9. Admin de l'application › Réglages et automatisation › Connexions › Agenda Google › **« Ajouter l'accès Search Console et Google Analytics »** (une nouvelle autorisation Google, lecture seule).

Vérification : ouvrir le site en navigation privée, accepter le bandeau, puis GA4 › Rapports › Temps réel. L'outil `ga4_report` (site `cissp` ou `ia`) doit répondre avec des chiffres ou dire précisément ce qui manque.

## Pour EBOS

EBOS lit lui-même les agrégats avec l'API Google Analytics Data (gratuite) : donner le rôle **Lecteur** au compte de service d'EBOS sur chaque propriété (étape 6), et lui transmettre les numéros de propriété (non secrets). Aucune donnée brute ne transite par l'application.

## Pour les agents

`ga4_report` (lecture, propriétaire : Strategist ; tous les agents peuvent lire) : `view` = `sources`, `campaigns`, `landing_pages`, `events`, `days` ; `days` 1 à 90. Les chiffres GA4 ne couvrent que les visiteurs qui ont accepté : ils servent aux tendances et aux comparaisons de campagnes ; les prospects, rendez-vous et ventes réels restent ceux de `funnel_report`.

## CTFFactory

CTFFactory est dans un autre dépôt, hors de cette session. À lui transmettre : la même règle (une propriété, bandeau de consentement avant tout chargement, mesure seulement, événements `generate_lead` / `book_appointment` / `purchase` après confirmation serveur, adresses sans paramètres privés, lecture EBOS par compte de service Lecteur).

## Retour arrière

Vider `NEXT_PUBLIC_GA4_ID_CISSP` et `NEXT_PUBLIC_GA4_ID_IA` puis redéployer : plus de bandeau ni de chargement. Le code peut rester.

## Tests

`tests/ga4.test.ts` : marque par domaine et chemin, pages non mesurées, consentement, correspondance des événements (aucune donnée personnelle), achat, lecture agrégée avec un faux service (propriété absente, bonne propriété, refus de Google expliqués). Vérification navigateur (360 px) faite en développement : aucun chargement avant le choix, propriété CISSP sur `/confidentialite`, propriété IA sur `/ia/entreprises`, refus gardé, pas de bandeau sur l'admin.
