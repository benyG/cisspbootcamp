# Backlog

Idées et demandes notées pour plus tard (CLAUDE.md : « Si une idée V2 surgit, la noter dans `docs/BACKLOG.md` et continuer »). Les plus récentes en haut.


## Charte des e-mails et rendez-vous Bâtisseur IA (Ben, 13/12/2026)

Fait : tous les e-mails de la plateforme sont habillés à la charte de leur marque (`lib/messaging/branded.ts`, à partir du texte : bandeau, bouton d'action, pied avec désinscription) ; échange Bâtisseur IA de 10 minutes sur `batisseur-ia.com/rdv` (motif entreprise ou formation, question facultative, mêmes plages que les appels CISSP), proposé dans l'e-mail et la page du diagnostic ; signature « Services ExamBoot ». Reste : afficher le motif de l'échange dans la fiche prospect (aujourd'hui dans le journal, l'agenda et l'e-mail à Ben) ; un aperçu des e-mails dans l'admin (Gabarits).
## Blog et moteur de contenu SEO (Ben, 11/12/2026)

Étape 1 faite : deux blogs sur leur propre domaine (`/blog`), admin Marketing › Blog, articles dans le calendrier de communication.

Fait le 12/12 : agents éditoriaux autonomes (`docs/MCP.md`, « Blog et SEO pour les agents ») : guide, contrôle qualité, publication par permission, versions, audit SEO, attribution, Search Console. Reste :

- **Bing Webmaster Tools** : clé d'API à créer par Ben, puis lecture comme la Search Console ; IndexNow à la publication.
- **Rapport de contrôle dans l'éditeur admin** : afficher erreurs et avertissements et l'historique des versions à côté du formulaire (aujourd'hui, un refus s'affiche en message).
- **Événement de vue par blog** : préfixer le libellé de `blog_article_view` par le blog pour lever l'ambiguïté si deux articles partagent une adresse.
- **Images d'illustration hébergées** : route publique pour servir une image générée (le guide n'accepte pour l'instant que des adresses https existantes).

Suite décidée par Ben :

- **Étape 2, rédaction** : les articles sont rédigés par l'API ChatGPT, via `lib/ai/writer.ts` (nouvelle fonctionnalité `blog` dans `AI_FEATURES`, comptée dans le budget IA). Du sujet au brouillon « à relire » : question, plan, texte Markdown d'au moins 800 mots, description, mot-clé ; jamais publié sans Ben.
- **Étape 2, sujets** : Google Search Console (requêtes réelles, pages à renforcer) une fois les deux domaines ajoutés ; plus tard, une API de volumes (DataForSEO) si Ben ouvre un compte.
- **Étape 2, images** : illustration générée (clé OpenAI en place), servie par une route publique `/blog/image/…` (le stockage Blob est privé), avec texte alternatif.
- **Étape 2, planification automatique** : le cycle (`lib/cycle`) propose chaque semaine un ou deux sujets par blog et les place au calendrier en brouillon daté ; l'agent déclenche la rédaction.
- **Étape 3, diffusion** : post LinkedIn préparé à la mise en ligne, e-mail aux inscrits consentants, IndexNow pour Bing, mesure par article (visites, scanners, inscriptions via `utm_content`).

## Audit d'intégration de l'admin (10/12/2026)

Rapport : 12 pistes classées. Ordre décidé par Ben :

- **Lot A** (livré le 10/12) : pistes 4, 6, 8, 9 et 10. Chaleur des leads dans l'instantané et seuil unique ; une seule mesure des posts ; une seule source d'alertes de santé ; bulletin du matin complet ; navigation (fiche cohorte carrefour, liens « Voir aussi », Connexions, Documents et bibliothèque en onglets, Diagnostics IA au menu).
- **Lot B** (livré le 10/12) : pistes 1 et 2. Objectif « places en retard sur la courbe » par cohorte dans le Cycle ; Analyste fusionné dans le Cycle, un seul rapport le lundi.
- **Lot C** (livré le 10/12) : pistes 3 et 5. Un seul tableau d'autonomie (Tour de contrôle) ; un seul générateur de contenu.
- **Lot D** (livré le 10/12) : pistes 11 et 12 seulement. Devis et Entreprises IA regroupés en une boîte « Demandes entreprises » (les deux fiches et leurs offres restent distinctes : formation d’équipe CISSP / CC d’un côté, proposition avec acompte du Bâtisseur IA de l’autre) ; un seul budget pub, déduit des campagnes de cohorte.
- **Piste 7** (témoignages et résultats aux tests dans les contenus) : hors des lots, écartée par Ben le 10/12.

## Cap fixé par Ben (28/11/2026) : une plateforme pilotée par son agent IA

> « Tout ce que ce moteur ou autre chose que tu vas mettre en place pourra faire, il faut absolument que via le MCP, on puisse demander à un agent de le faire. »

**Règle permanente** : chaque nouvelle fonction de l'admin arrive avec son outil MCP (`lib/mcp/`), qui appelle le même code que le bouton. Une fonction sans outil MCP n'est pas terminée.

Chantiers à enchaîner après le moteur d'animation, dans cet ordre :

1. ~~**Parité MCP de l'existant.**~~ Livrée le 28/11 : 85 outils, voir docs/MCP.md, lot 4.
2. ~~**Zone « Délégation »**~~ (livrée le 28/11, Admin › Prise MCP › Délégation) (Admin › Réglages) : pour chaque action aujourd'hui validée par Ben (demandes `request_*` du lot 3 : confirmation de paiement, inscription directe, envoi d'e-mail, publication LinkedIn, changement de prix, suppression, envoi aux cohortes…), un niveau choisi par Ben :
   - **Moi seul** : l'agent propose, Ben valide (comportement actuel) ;
   - **Agent avec contrôle** : l'agent agit, après le feu vert de l'agent validateur ;
   - **Agent seul** : l'agent agit directement, journalisé.
   Garde-fous à conserver quel que soit le niveau : montants plafonnés, journal de chaque action, retour arrière quand il existe, aucune action hors des règles de CLAUDE.md (consentement, pas d'envoi non sollicité, `paid` seulement depuis un webhook vérifié ou une confirmation de Ben).
3. ~~**Agent validateur (assurance qualité)**~~ (livré le 28/11 avec la délégation, `lib/mcp/validator.ts`) : un second agent relit ce que le premier s'apprête à faire (texte d'un e-mail ou d'un post, montant, destinataire, conformité à la charte et aux règles d'honnêteté) et approuve, corrige ou renvoie à Ben. Utilisé par le niveau « Agent avec contrôle ».
4. ~~**Campagnes automatiques**~~ pilotées par l'agent : livré le 28/11 (Admin › Pilote automatique, docs/MCP.md).

## Moteur vidéo animée (étapes suivantes)

- ~~Étape 2 : option « Les deux »~~ : livrée le 28/11 (clips MiniMax en fond de 1 à 3 scènes).
- Clips MiniMax au format de la vidéo : les plans sont recadrés au centre pour remplir l'image ; si le cadrage gêne en vertical, partir d'une image verticale (first frame) pour un cadrage natif.
- Étape 3 : si Anthropic ouvre une API pour Claude Design, l'ajouter comme troisième moteur.
- ~~Musique libre de droits en option~~ : livrée le 28/11 (trois ambiances composées par l'application, AAC). Piste suivante possible : une bibliothèque de morceaux choisis par Ben (téléversés).
