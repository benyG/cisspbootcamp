# Prospection B2B encadrée — CISSP Bootcamp et Bâtisseur IA

Mandat du 19/12/2026 (COM-R01), exception écrite dans `CLAUDE.md` (décision de Ben du 19/12). Code : `lib/prospects/` (règles pures et serveur), outils MCP `prospects` et `request_prospect_email`, demande `prospect_email`, écran Admin › Prospection B2B, désinscription `/desinscription/prospect`, webhook `/api/webhooks/resend`.

## Le circuit

1. **Recherche (Strategist, outil `prospects` save)** : une organisation à la fois, pour une marque. Sont notés :
   - la source publique et sa date ;
   - le besoin et son statut : **hypothèse** tant qu'aucune source ne le confirme ;
   - le décideur et son rôle ;
   - l'adresse professionnelle et **la page publique qui la montre** ;
   - l'offre du catalogue de la marque : CISSP `cissp_team`, `cc_team` ; IA : les forfaits Bâtisseur IA Entreprises.
2. **Vérification** (`verify_contact`) : la page publique est lue et doit montrer l'adresse. Sinon l'adresse reste non vérifiée : on ne la devine jamais.
3. **Contrôle** (`check`), qui donne le score et ses raisons, ou bien la liste de ce qui bloque :
   - adresse personnelle, hors domaine ou non vérifiée ;
   - pays sans base légale établie ;
   - liste d'opposition ;
   - personne déjà en relation (prospect entrant, participant) ;
   - offre hors catalogue ;
   - courriel non écrit ;
   - pièce non approuvée ;
   - score inférieur à 50.

   Un dossier bloqué le reste avec son motif.
4. **Pièces jointes** (`attach`) : seulement des documents de la **bibliothèque commerciale** approuvés par Ben, de la même marque. Leur empreinte et leur version sont figées.
5. **Demande** (Copywriter, `request_prospect_email`) : Ben lit tout dans Admin › Prise MCP › Demandes :
   - destinataire et page de vérification ;
   - besoin et statut ;
   - objet et texte complet avec la désinscription ;
   - lien de rendez-vous de la marque, avec UTM ;
   - pièces, avec leur version et leur empreinte.

   L'empreinte couvre le destinataire, l'objet, le texte et les pièces.
6. **Envoi** : seulement à la validation de Ben (niveau « avec votre oui »). Avant d'envoyer, l'application vérifie :
   - que rien n'a changé depuis la demande (sinon l'accord ne vaut plus) ;
   - que l'adresse n'est pas entrée en opposition ;
   - que le plafond de 10 envois par 24 h n'est pas atteint ;
   - que chaque pièce a encore l'empreinte approuvée.

   L'envoi passe par Resend avec une clé d'idempotence (aucun double envoi) et les en-têtes `List-Unsubscribe` en un clic. Les réponses vont à l'adresse de Ben.
7. **Suivi** :
   - Resend signale « délivré », « rebond » ou « plainte » ; un rebond ou une plainte met l'adresse en opposition ;
   - la désinscription en un clic la met en opposition définitive, valable pour les deux marques ;
   - Ben note « A répondu » ou « A décliné » dans l'écran.

## Corriger un courriel avant l'envoi (23/12/2026)

Tant que la demande attend, son objet et son texte se corrigent :

- **par Ben**, dans Admin › Prise MCP › Demandes › « Modifier avant de valider » ;
- **par une IA, à la demande de Ben dans la conversation** : `get_request` lit la demande, ses textes et les règles d'écriture, puis `edit_request` les corrige. L'agent auteur corrige les siennes ; une autre application a besoin de la supervision des demandes (Admin › Prise MCP › Applications connectées).

Le texte du dossier et l'empreinte sont recalculés des deux côtés, dans la même opération. La validation de Ben porte donc sur la version corrigée. Une correction faite par Ben, ou par une autre IA que l'auteur, impose le clic de Ben (ni code ni délégation). Les règles d'écriture (`PROSPECT_WRITING`, `lib/prospects/rules.ts`) sont données à l'agent qui écrit le dossier et à celui qui le corrige : un fait daté du prospect d'abord, l'enjeu pour lui, l'apport précis, une seule demande.

## Écrire un courriel qu'on lit (23/12/2026)

Ben a jugé les deux premiers courriels (Kéoni Consulting, essenscia) illisibles pour leur destinataire : ils parlaient de nous, offraient une vente à une fédération, ressemblaient à un envoi en masse et signaient comme un particulier. Ce qui manquait, et ce que le code impose désormais :

1. **Le profil du destinataire, décidé avant d'écrire** (`recipientKind`) : `buyer` (forme ses équipes), `relay` (fédération, association, réseau : sert ses membres), `school` (école, organisme de formation), `event` (organisateur d'événement), `recruiter` (recrute et évalue des candidats). L'angle et l'offre se choisissent d'après ce profil.
2. **Ce que le destinataire y gagne, dans ses mots** (`recipientInterest`), et pour un relais **ce qu'on proposerait à ses membres** (`relayProposal`). Ben lit cette proposition dans la demande : sa validation l'engage à la tenir.
3. **La relecture à la place du destinataire** (`selfReview`) : le lirais-je, y répondrais-je ? Sans elle, le dossier reste bloqué.
4. **Un plancher vérifié par le code** (`writingProblems`, sur le dossier et sur toute correction par une IA) : pas de signature écrite à la main, pas de titre ISO 27001 (Ben est certifié CISSP, rien d'autre), pas de durée chiffrée (« 20 minutes » : elle diffère selon les pages), pas d'ouverture sur la marque, 160 mots au plus, pas de formules creuses.
5. **Entreprise à entreprise** : l'application ajoute « Bien cordialement, Services ExamBoot — CISSP Bootcamp » (ou « — Bâtisseur IA »), l'expéditeur « Services ExamBoot · CISSP Bootcamp », et envoie une lettre simple, sans le gabarit graphique des courriels marketing. La ligne de désinscription est plus sobre.

La demande signale aussi une boîte générique (info@, contact@), souvent peu lue. Les demandes déjà en attente avant ce changement ne correspondent plus à leur empreinte : l'envoi les refuse sans rien envoyer, il faut les préparer de nouveau.

## Base légale

L'envoi est permis, au titre de l'intérêt légitime B2B, à une adresse professionnelle, au sujet du métier de la personne et avec opposition, dans ces pays : FR, BE, LU, CH, CA, US, GB, IE, DE, NL, ES, IT, PT. La liste est la constante `B2B_EMAIL_COUNTRIES`, à revoir avec un juriste. Ailleurs (Afrique de l'Ouest et centrale comprise), le dossier reste **bloqué** tant que Ben n'a pas vérifié la règle locale ; les autres canaux (appel, LinkedIn par Ben) restent possibles.

## Ce que Ben fait

1. Resend › Webhooks : ajouter `https://www.cisspbootcamp.online/api/webhooks/resend` avec les événements `email.delivered`, `email.bounced` et `email.complained`. Copier le secret de signature (`whsec_…`) dans Vercel : `RESEND_WEBHOOK_SECRET`.
2. Admin › Prospection B2B › Bibliothèque commerciale : déposer les plaquettes et les programmes (jamais un document de participant), puis cliquer **Approuver**.
3. Valider ou refuser chaque demande « Courriel de prospection B2B ».

## Recette manuelle (une par marque, sans envoi externe)

1. Déposer et approuver une plaquette de test de la marque.
2. Faire créer un dossier par Strategist sur une organisation réelle, sans envoyer, puis appeler `verify_contact` et `check`. Attendu : dossier **prêt** avec ses raisons, ou **bloqué** avec ses motifs.
3. Lancer `request_prospect_email`. Attendu : la demande apparaît avec l'aperçu complet.
4. Refuser la demande. Attendu : le dossier redevient modifiable après « Revoir ». Pendant la recette, rien n'est envoyé à l'extérieur.
5. Pour un essai d'envoi réel, et seulement avec l'accord de Ben : utiliser comme contact une boîte interne contrôlée publiée sur une page à nous.

## Lacunes connues

- Les réponses entrantes ne sont pas lues par l'application : elles arrivent dans la boîte de Ben, qui les note dans l'écran.
- Aucun outil de recherche de décideurs payant n'est branché : l'agent cherche sur des pages publiques. DataForSEO (Maps et Business) passe par EBOS, dans son budget.

## Retour arrière

Désactiver les outils (permissions de la Prise MCP) ou refuser les demandes. Pour la table : `DROP TABLE prospects; DROP TABLE prospect_suppressions;` et retirer les colonnes de `documents` (migration `20261219150000_b2b_prospects`, ajout seul).

## Tests

- `tests/prospects.test.ts` (règles) couvre :
  - adresse jamais devinée ni personnelle ;
  - chaque motif de blocage ;
  - score ;
  - offres par marque ;
  - dédoublonnage ;
  - empreinte ;
  - désinscription ;
  - signature du webhook.
- `tests/prospects.db.test.ts` (MySQL réel en CI, faux transport et fausse page) couvre :
  - le dossier CISSP complet jusqu'à l'envoi ;
  - le refus si le dossier a changé ;
  - l'absence de double envoi ;
  - le rebond qui met en opposition ;
  - une pièce de l'autre marque refusée ;
  - le dossier IA distinct ;
  - une adresse non vue sur la page, refusée ;
  - l'opposition avant l'envoi ;
  - la désinscription.
