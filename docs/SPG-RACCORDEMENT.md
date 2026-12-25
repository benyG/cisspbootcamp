# Tester le raccordement à la SPG (SPG-R01)

Mandat du 19/12/2026. Code : `lib/publishing/spg-diagnostic.ts`. Écran : **Admin › Connexions › Passerelle de publication (SPG d’EBOS)**.

## « Tester le raccordement »

Le test lit la SPG depuis l'application en production. Il ne publie rien et ne lève aucun arrêt. Il vérifie :

1. `SPG_URL` (l'adresse API des produits, pas la console) et la présence de `SPG_TOKEN`, sans jamais afficher le jeton ;
2. pour **cissp** et pour **ia**, la règle en vigueur et la campagne ouverte, lues dans EBOS ;
3. la présence de `SPG_MEDIA_TOKEN_SHA256` ;
4. l'appel authentifié `GET /v1/accounts`, avec une réponse conforme au contrat épinglé (sinon « hors contrat ») ;
5. pour **cissp** et pour **ia** séparément, les comptes qui les autorisent, avec leur réseau, leur mode et leurs formats ;
6. l'isolation : aucune autre marque ne doit être listée pour ce produit ;
7. la route des médias `/api/spg/media`, qui doit répondre 401 ou 403 sans jeton (elle est déployée et fermée).

Le résultat est daté, gardé avec la date du **premier contact réussi**, et noté au journal (`spg_diagnostic`).

## « Déposer un brouillon de test par marque »

Le bouton n'apparaît qu'une fois la SPG raccordée. Pour chaque marque :

- un **vrai brouillon** (`draft_only`), au texte « à ne pas publier », est déposé sur un compte qui autorise le texte. Il n'est jamais validé ici ;
- ce même brouillon est envoyé une deuxième fois : la SPG doit garder une seule mission (**idempotence**) ;
- la même marque est essayée sur le compte de l'autre marque : la SPG doit **refuser**. Si elle acceptait, la mission serait annulée aussitôt et le test le dirait.

Le brouillon s'appelle `pub-formations-raccordement-<marque>-<AAAAMMJJ>`. Un nouveau test le même jour retrouve le même brouillon.

## Ce que cela ne prouve pas

**Raccordé ≠ prêt à publier ≠ publication attestée.** Publier exige encore la validation de Ben, la politique de la SPG et l'absence d'arrêt général. Le mode LIVE reste une décision de la direction.

## Ce que Ben fait

Mettre dans Vercel les valeurs remises par EBOS : `SPG_URL`, `SPG_TOKEN` (par le gestionnaire de secrets) et `SPG_MEDIA_TOKEN_SHA256`. La règle et les campagnes se règlent dans la console d'EBOS : rien à recopier. Si une marque a plusieurs campagnes ouvertes, en fermer une dans la console, ou nommer la bonne dans `SPG_CAMPAIGNS`. Ensuite, cliquer **Tester le raccordement**, puis **Déposer un brouillon de test par marque**.

## Tests

`tests/spg-diagnostic.test.ts`, avec la SPG simulée, couvre :

- l'absence de configuration et le jeton jamais montré ;
- un raccordement réussi : comptes par marque, isolation, route des médias, date du premier contact ;
- une marque étrangère listée pour ce produit ;
- une SPG injoignable ;
- les brouillons : un par marque, idempotents, refusés sur le compte de l'autre marque, jamais validés.
