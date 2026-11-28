# Backlog

Idées et demandes notées pour plus tard (CLAUDE.md : « Si une idée V2 surgit, la noter dans `docs/BACKLOG.md` et continuer »). Les plus récentes en haut.

## Cap fixé par Ben (28/11/2026) : une plateforme pilotée par son agent IA

> « Tout ce que ce moteur ou autre chose que tu vas mettre en place pourra faire, il faut absolument que via le MCP, on puisse demander à un agent de le faire. »

**Règle permanente** : chaque nouvelle fonction de l'admin arrive avec son outil MCP (`lib/mcp/`), qui appelle le même code que le bouton. Une fonction sans outil MCP n'est pas terminée.

Chantiers à enchaîner après le moteur d'animation, dans cet ordre :

1. **Parité MCP de l'existant.** Faire l'inventaire des actions de l'admin sans outil MCP et les combler. Déjà repéré : les visuels et les clips MiniMax du Studio (générer une image de marque, lancer un clip, suivre son statut) n'ont pas d'outil.
2. **Zone « Délégation »** (Admin › Réglages) : pour chaque action aujourd'hui validée par Ben (demandes `request_*` du lot 3 : confirmation de paiement, inscription directe, envoi d'e-mail, publication LinkedIn, changement de prix, suppression, envoi aux cohortes…), un niveau choisi par Ben :
   - **Moi seul** : l'agent propose, Ben valide (comportement actuel) ;
   - **Agent avec contrôle** : l'agent agit, après le feu vert de l'agent validateur ;
   - **Agent seul** : l'agent agit directement, journalisé.
   Garde-fous à conserver quel que soit le niveau : montants plafonnés, journal de chaque action, retour arrière quand il existe, aucune action hors des règles de CLAUDE.md (consentement, pas d'envoi non sollicité, `paid` seulement depuis un webhook vérifié ou une confirmation de Ben).
3. **Agent validateur (assurance qualité)** : un second agent relit ce que le premier s'apprête à faire (texte d'un e-mail ou d'un post, montant, destinataire, conformité à la charte et aux règles d'honnêteté) et approuve, corrige ou renvoie à Ben. Utilisé par le niveau « Agent avec contrôle ».
4. **Campagnes automatiques** pilotées par l'agent, dans les limites de la délégation.

## Moteur vidéo animée (étapes suivantes)

- ~~Étape 2 : option « Les deux »~~ : livrée le 28/11 (clips MiniMax en fond de 1 à 3 scènes).
- Clips MiniMax au format de la vidéo : les plans sont recadrés au centre pour remplir l'image ; si le cadrage gêne en vertical, partir d'une image verticale (first frame) pour un cadrage natif.
- Étape 3 : si Anthropic ouvre une API pour Claude Design, l'ajouter comme troisième moteur.
- Musique libre de droits en option (aujourd'hui : vidéo muette, musique ajoutée dans TikTok ou CapCut).
