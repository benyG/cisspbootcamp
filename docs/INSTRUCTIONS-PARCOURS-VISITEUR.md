# Instructions pour Claude Code : alléger le parcours visiteur

Statut : **à faire**. Rédigé le 16/12/2026 à la demande de Ben, à partir du diagnostic du parcours visiteur (CISSP et Bâtisseur IA).

Ce fichier est la seule consigne de ce chantier. Quand tout est fini, supprime-le dans le dernier commit de la PR (voir étape 7), pour qu'il ne reste pas dans le contexte de Claude Code sur `main`.

## Pourquoi

Du 9 au 16 décembre 2026 : 128 visites, 1 analyse de profil commencée, 0 terminée, 0 appel, 0 paiement. Pour payer le bootcamp CISSP, et même pour réserver l'appel gratuit de 15 minutes, le visiteur doit répondre à 11 questions puis donner prénom, nom, e-mail et son accord. Or seules 4 questions décident du verdict (`assessReadiness` dans `lib/scoring.ts` : situation professionnelle, expérience, diplôme, certifications). Le parcours Bâtisseur IA est déjà court, mais ses boutons qui vendent n'apparaissent qu'après les coordonnées, et la mesure ne dit pas combien de visiteurs voient leur résultat.

Ces changements reviennent sur des choix validés plus tôt par Ben (ordre et nombre des questions du 19/09/2026, « réserver d'abord, profil ensuite » du 24/09/2026). Ben demande maintenant de les alléger : c'est la nouvelle consigne.

## Étape 0 : avant de coder

1. Lis `CLAUDE.md`, puis dans `docs/SPECS.md` les sections A2 (scanner) et A3 (booking), et `docs/CONVERSION.md`.
2. Propose à Ben un plan court, puis pose-lui la question de l'étape 5 avant de coder cette étape-là. Les étapes 1 à 4 (3 bis comprise) et 6 n'attendent pas sa réponse.

## Hors périmètre : ne pas toucher

- Les gabarits de messages aux prospects (`site_content email_templates`, `lib/scanner/message.ts` pour son texte), sauf la seule correction de durée de l'étape 3 bis, les prix et paliers (`lib/pricing.ts`, réglages de prix), le paiement (Stripe, Netticket, `app/(public)/inscription/actions.ts`, `app/(public)/ia/inscription`), les cohortes et leurs dates.
- La branche `spec/validation-conversation` et son fichier `docs/INSTRUCTIONS-CLAUDE-CODE.md` : un autre chantier en cours.
- Le site en production : tu ouvres une PR, tu ne fusionnes pas et tu ne déploies pas.
- La cohorte vendue sur l'accueil (janvier ou février) : c'est une décision de Ben dans l'admin, pas du code.

## Étape 1 : raccourcir l'analyse CISSP

Fichiers : `lib/scanner/questions.ts`, `components/scanner/ScannerWizard.tsx`, `lib/scoring.ts` (`answersSchema`, `computeHeatScore`), `lib/analysis.ts`, `lib/scanner/ai-message.ts`, `app/(public)/scanner/actions.ts`.

- Le questionnaire obligatoire garde 5 écrans, dans cet ordre : expérience, situation professionnelle, diplôme de 4 ans, certifications, pays (le pays reste nécessaire pour le palier de prix).
- Les 6 autres (domaines, anglais, examen déjà passé, date d'examen, budget, disponibilité pour la cohorte) deviennent facultatives et passent après le résultat, dans un bloc « Aidez Ben à préparer votre appel » qu'on peut ignorer.
- Dans `answersSchema`, ces 6 champs deviennent facultatifs. `computeHeatScore`, `analyseProfile` et le brouillon de message IA doivent fonctionner sans eux (pas d'erreur, pas de texte qui suppose une réponse absente).
- `assessReadiness` ne change pas : mêmes règles, mêmes verdicts.
- Le libellé du budget n'affiche plus deux prix à la fois : s'il reste posé, il l'est après le pays, avec le seul prix du palier du visiteur.

Critères d'acceptation : le compteur affiche « Question 1 sur 5 » ; une analyse avec seulement les 5 réponses obligatoires donne le même verdict qu'aujourd'hui pour les mêmes réponses ; les réponses facultatives, si elles sont données, sont enregistrées sur la réponse du scanner.

## Étape 2 : montrer le résultat avant les coordonnées

Fichiers : `components/scanner/ScannerWizard.tsx`, `app/(public)/scanner/actions.ts`, `app/(public)/scanner/resultat/[token]/page.tsx`.

- Après les 5 questions, le verdict s'affiche à l'écran tout de suite, calculé côté navigateur avec les règles pures de `lib/scoring.ts` (comme le diagnostic IA le fait avec `diagnose`).
- Sous le verdict : le formulaire de coordonnées (prénom, nom, e-mail, accord ; WhatsApp, poste, objectifs facultatifs), présenté comme ce qui permet de recevoir l'analyse, réserver l'appel ou s'inscrire.
- L'enregistrement du lead, la page résultat à jeton, l'e-mail et la relance ne changent pas : ils se déclenchent à l'envoi des coordonnées, comme aujourd'hui.
- Rien n'est écrit en base avant l'accord (règle de `CLAUDE.md`).

Critères : un visiteur voit son verdict sans avoir saisi de coordonnées ; l'accord reste non pré-coché et obligatoire pour envoyer.

## Étape 3 : ouvrir le rendez-vous gratuit sans l'analyse

Fichiers : `app/(public)/rdv/page.tsx`, `app/(public)/rdv/actions.ts` (`holdSlotThenProfile`, `bookDirect`), `app/(public)/rdv/confirme/page.tsx`.

- Sur `/rdv`, le rendez-vous gratuit se confirme avec : le créneau, prénom, nom, e-mail, pays, accord, et deux questions (expérience en sécurité, date d'examen visée). Réutilise `bookDirect` ou son schéma plutôt que de créer un nouveau chemin.
- Le bouton devient « Confirmer ce rendez-vous ». Le texte « Rien n'est confirmé avant votre analyse de profil » disparaît.
- La page de confirmation propose l'analyse de profil comme une option, pas comme une condition.
- Un visiteur qui a déjà fait l'analyse (jeton connu) garde la confirmation en un clic d'aujourd'hui.
- La consultation payante (`holdConsultingFormatSlot`) ne change pas.

Critères : un visiteur sans analyse réserve un appel gratuit sans passer par `/scanner` ; Ben reçoit le lead avec ses deux réponses.

## Étape 3 bis : l'appel gratuit dure 10 minutes, pas 15

Ben, 16/12/2026 : « on va plutôt en parler 10 minutes. Quinze minutes, c'est beaucoup. » L'échange Bâtisseur IA fait déjà 10 minutes (`IA_CALL_MINUTES` dans `lib/booking.ts`). L'appel gratuit CISSP/CC passe aussi à 10 minutes.

- Durée réservée : l'appel gratuit (`kind: "discovery"`) dure 10 minutes. Aujourd'hui `lengthOf` dans `lib/booking.ts` et `DISCOVERY_SHAPE` dans `lib/calendar/slots.ts` utilisent `SLOT_MINUTES = 15`. Garde la grille des créneaux et le tampon de 5 minutes tels quels sauf si un test montre un problème ; change seulement la durée de l'appel (événement Google, texte de l'invitation). Ne change pas la durée des consultations payantes ni des appels entreprise.
- Textes du site : remplace « 15 min » / « 15 minutes » par « 10 min » / « 10 minutes » partout où il s'agit de l'appel gratuit, notamment `components/landing/sections.tsx` (bouton du héros), `app/(public)/rdv/page.tsx` (description, badge, titre, encadrés), `app/(public)/conseil/page.tsx`, `app/(public)/scanner/resultat/[token]/page.tsx`, `lib/booking.ts` (confirmation, rappels, notification à Ben), `app/admin/page.tsx` (objet de l'e-mail d'invitation), `app/admin/parametres/google/page.tsx` (explication des plages).
- Textes de messages écrits dans le code : `lib/followups-auto.ts`, `lib/admin-ops/sensitive.ts`, `lib/marketing/studio.ts` et `lib/scanner/ai-message.ts` (consigne « réserver 15 minutes ») passent à 10 minutes. C'est une correction de durée, pas une réécriture : ne change rien d'autre dans ces textes.
- Gabarits enregistrés en base (`site_content email_templates`, valeur par défaut de `invite_to_book` dans `lib/action-queue.ts` incluse) : ne les modifie pas. Liste dans la PR chaque gabarit qui mentionne encore 15 minutes, pour que Ben les mette à jour lui-même par une demande validée.
- Ne touche pas aux « 15 minutes » qui parlent d'autre chose (crons, ordonnanceur, rappels toutes les 15 minutes).
- Mets à jour `tests/slots.test.ts` (il vérifie aujourd'hui `SLOT_MINUTES === 15`) et les tests de réservation pour la nouvelle durée.

Critères : aucun texte public ni message envoyé par le code ne promet plus 15 minutes pour l'appel gratuit ; l'événement créé dans l'agenda dure 10 minutes.

## Étape 4 : Bâtisseur IA, boutons sous le résultat et mesure

Fichiers : `components/ia/Diagnostic.tsx`, `lib/tracking/events.ts`, `lib/tracking/report.ts`, `lib/mcp/tools.ts` (sortie `diagnosticIa` du rapport de tunnel).

- Sous le résultat affiché à l'écran, avant le formulaire facultatif : « Réserver ma place » (vers l'inscription IA, comme sur la page résultat à jeton) et « Échanger 10 minutes » (vers `/rdv?motif=formation` côté IA). Le formulaire de coordonnées reste facultatif.
- Ajoute un événement `ia_diagnostic_result_view` quand le résultat s'affiche, et compte-le dans le rapport de tunnel (`diagnosticIa.resultatsVus`).
- Vérifie pourquoi le rapport compte 14 diagnostics commencés mais un seul visiteur à la question 1 : les étapes sont comptées par `visitor_id` distinct, les débuts par événement. Si des événements arrivent sans `visitor_id`, corrige le comptage (par exemple compter aussi ces événements), et explique la cause dans la PR.

Critères : les deux boutons sont visibles sans saisir de coordonnées ; le rapport donne les résultats vus ; débuts et étapes sont comptés de la même façon.

## Étape 5 : une vraie suite pour les profils « pas encore » (attend Ben)

Aujourd'hui, un profil de moins de 3 ans ou étudiant est envoyé vers `/demarrer` (CC), qui affiche « Prochaine session en préparation » sans prix ni bouton, et dont le bouton renvoie à l'analyse déjà faite. La FAQ de l'accueil dit pourtant qu'on peut passer le CISSP sans 5 ans et devenir Associate of ISC².

Demande à Ben laquelle de ces suites il veut, et code seulement celle-là :
- une liste « Prévenez-moi à l'ouverture de la prochaine session CC » qui enregistre réellement la demande et apparaît dans l'admin ;
- l'accès au bootcamp CISSP par le chemin Associate of ISC², avec une note claire sur la règle d'expérience ;
- autre chose qu'il décrit.

Dans tous les cas, `/demarrer` ne renvoie plus vers l'analyse quand le visiteur l'a déjà faite. Les règles du verdict ne changent pas sans son accord.

## Étape 6 : tests

- Mets à jour `tests/scoring.test.ts`, `tests/analysis.test.ts`, `tests/ai-message.test.ts`, `tests/tracking.test.ts`, `tests/ia-diagnostic.test.ts` et `tests/landing.test.ts` si besoin, et ajoute des tests pour les réponses facultatives absentes et pour `bookDirect` depuis `/rdv`.
- Adapte `tests/e2e/journey.spec.ts` : 5 questions, verdict visible avant les coordonnées, puis le reste du parcours (appel, offre, paiement) inchangé. Ajoute un test e2e « rendez-vous gratuit sans analyse ».
- Lance `pnpm lint`, `pnpm typecheck` et `pnpm test`. Lance `pnpm test:e2e` si une base MySQL est disponible, sinon dis-le dans la PR.
- Vérifie l'écran à 360 px de large (règle mobile-first de `CLAUDE.md`).

## Étape 7 : livraison

- Une branche à partir de `main`, des commits petits en anglais.
- Ouvre une PR vers `main` avec, en tête, « Avant : » et « Après : » en français simple, puis ce qui a été testé et ce qui ne l'a pas été.
- Ne fusionne pas et ne déploie pas : Ben relit.
- Dernier commit de la PR : supprime ce fichier (`docs/INSTRUCTIONS-PARCOURS-VISITEUR.md`). Si une étape reste ouverte (par exemple l'étape 5 sans réponse de Ben), garde le fichier, mets son statut à « en partie fait » et liste ce qui reste.
