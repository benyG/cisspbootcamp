# Google Analytics 4 : brancher, vérifier, arrêter

Une propriété par marque, CISSP Bootcamp et Bâtisseur IA. Sans identifiant, le site ne charge rien et ne demande rien.

## Poser la question, ou non

Dans Vercel, `GA4_ASK_CONSENT`, portée **Production**, puis redéployer :

| Valeur | Effet |
|---|---|
| vide ou absente | la question s'affiche ; rien n'est mesuré avant « Accepter » |
| `0` | tout le monde est mesuré sans question ; la page Confidentialité le dit et garde le bouton de refus |

Dans les deux cas, un refus et le signal « Global Privacy Control » du navigateur sont respectés. **Remettre la question** :
supprimer la variable et redéployer. Au Québec (Loi 25) et en Europe (RGPD), un accord préalable est en principe attendu.

Les noms des événements sont communs aux marques : `benyG/ctffactory`, `docs/enterprise-integration/ga4.md`.

## Brancher une marque

Environ 15 minutes par marque, gratuit. Ne jamais coller un code secret dans une conversation.

1. **Faire valider le texte** de la question et de la page Confidentialité par la direction.
2. **Propriété.** <https://analytics.google.com> › *Administration* › *Créer* › *Propriété*. Fuseau : Canada, heure de
   l'Est. Devise : dollar américain.
3. **Flux.** *Flux de données* › *Web* : `https://www.cisspbootcamp.online`, ou le domaine de Bâtisseur IA.
   Dans *Mesures améliorées* (roue dentée) :
   - *Pages vues* : garder, mais ouvrir *Paramètres avancés* et **décocher l'option qui compte les pages d'après
     l'historique du navigateur**. Le site compte lui-même ses changements de page ; sinon chaque page
     compte deux fois.
   - *Défilements* : garder.
   - *Clics sortants*, *Recherche sur le site*, *Interactions avec les formulaires* : **décocher**.
4. **Masquage.** Dans le flux, *Masquer les données* : activer l'e-mail, et les paramètres d'URL `t`, `d`, `ref`, `erreur`,
   `code`. Le site les retire déjà ; c'est une seconde barrière.
   Puis *Configurer les paramètres de la balise* › *Paramètres* › *Autoriser les fonctionnalités de données fournies par
   l'utilisateur* : **désactiver**, enregistrer, puis *Envoyer* › *Publier*. Google cherche sinon les e-mails, téléphones et
   noms affichés dans les pages.
5. **Code secret.** Même écran, *Codes secrets de l'API Measurement Protocol* › *Créer*, nom `serveur`.
6. **Vercel.** Projet `cisspbootcamp` › *Settings* › *Environment Variables*, portée **Production** seulement :

   | Variable | CISSP Bootcamp | Bâtisseur IA |
   |---|---|---|
   | Identifiant `G-…` | `NEXT_PUBLIC_GA4_ID_CISSP` | `NEXT_PUBLIC_GA4_ID_IA` |
   | Code secret | `GA4_API_SECRET_CISSP` | `GA4_API_SECRET_IA` |

   Puis *Deployments* › ⋯ › *Redeploy*.
7. **Réglages de la propriété.** Conservation des données : 14 mois. Signaux Google : désactivé. Dimensions
   personnalisées, portée *Événement* : `brand`, `lead_type`, `cta_target`, `page_lang`. Événements clés :
   `generate_lead`, `book_meeting`, `purchase`.
8. **EBOS.** Donner au compte de service d'EBOS le rôle *Lecteur* sur la propriété, et à EBOS son numéro. Ce site
   n'appelle jamais l'API de lecture de Google.

## Vérifier

1. Fenêtre privée, page d'accueil : la question apparaît, et l'onglet *Réseau* ne montre aucun appel à Google.
   Avec `GA4_ASK_CONSENT` à `0` : pas de question, et la page est comptée tout de suite.
2. « Refuser » : toujours aucun appel, sur aucune page.
3. Page Confidentialité › « Changer mon choix » › « Accepter » : un appel à `googletagmanager.com`, puis à
   `google-analytics.com`.
4. Ouvrir `/rdv?t=essai` : dans l'appel à `google-analytics.com`, l'adresse (`dl`) s'arrête à `/rdv`.
5. `/admin` : ni question, ni appel.
6. Analytics › *Temps réel* : la visite apparaît. Envoyer une analyse de profil d'essai : `generate_lead` apparaît.

## Arrêter

Vider l'identifiant de la marque dans Vercel et redéployer : la question, la balise, les envois et le paragraphe de la page
Confidentialité disparaissent.

## Lire les chiffres

| Événement | Compté quand | Détail |
|---|---|---|
| `page_view` | une page publique est vue | `content_group`, `brand`, `page_lang` |
| `cta_click` | un bouton suivi est cliqué | `cta_target` : la page visée |
| `generate_lead` | l'analyse, le diagnostic, le devis ou la demande est enregistré | `lead_type` : `diagnostic` ou `enterprise` |
| `book_meeting` | l'appel ou la séance est réservé | `lead_type` : `discovery` ou `consulting` |
| `purchase` | le paiement est confirmé | montant en USD, référence chiffrée ; un paiement en deux fois compte deux achats |

- **Les ventes de l'admin font foi.** Google ne voit pas les personnes qui refusent ou bloquent la mesure : ses totaux sont plus bas.
- Ne sont pas envoyés : l'appel de cadrage et l'acompte Bâtisseur IA Entreprises, les inscriptions saisies par Ben.
- Une visite qui passe par un lien personnel (`/rdv?t=…`, un résultat, un reçu) n'est plus comptée jusqu'au prochain
  chargement de page. Ses conversions le restent.
- `/rdv/confirme` et les fiches des participants ne sont pas mesurées.

## Ajouter une page ou une conversion

- **Page publique** : ajouter son chemin et son groupe dans `PAGES` (`lib/ga4/shared.ts`). Une page oubliée n'est pas
  mesurée, et `tests/ga4.test.ts` la signale.
- **Nouveau paramètre d'adresse** : il est tenu pour privé. S'il ne dit rien d'une personne, l'ajouter à `HARMLESS`, même fichier.
- **Conversion** : l'ajouter à `CONVERSIONS` (`lib/ga4/server.ts`) ; elle part quand `recordEvent` l'enregistre.
- **Autre usage de ces données, ou autre outil de mesure** : changer d'abord la page Confidentialité, avec l'accord de la direction.
