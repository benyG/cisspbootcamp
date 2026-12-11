# Qualification des skills par simulation IA

Reprise de la PR #151. Simulation écrite effectuée avec Codex sur cinq situations fictives. Pour chaque étape, j’ai joué la première réponse du participant, posé une relance selon la skill, puis rédigé un résultat en tenant compte de la réponse suivante. J’ai ensuite relu la décision depuis le point de vue du participant. Les dialogues sont condensés. Les réponses et confirmations viennent de la simulation. Aucun import natif dans Claude, entretien avec un apprenant ou appel métier réel n’a été effectué.

## E01 · Entrepreneur non technique, commandes de traiteur

| Jour | Échange simulé | Décision et appréciation |
| --- | --- | --- |
| J2 | « Il me faut un site pour arrêter d’oublier les commandes. » « Racontez la dernière commande oubliée. Où l’avez-vous reçue, et qui la confirmait ? » « Sur WhatsApp, une date manquait et je pensais que ma sœur avait répondu. » | Le goulot est l’attribution et la complétude. Conserver la boîte existante, définir une colonne responsable et mesurer une semaine. Le choix répond à l’incident concret. |
| J3 | « Je n’ai pas de liste propre des commandes. » « Quels champs suffisent pour décider de prendre la demande ? Pouvez-vous créer trois lignes fictives ? » « Date, portions, allergènes, responsable. Je peux faire un exemple sans coordonnées. » | Une feuille de test et un identifiant local suffisent. La mesure réelle attend une liste autorisée. |
| J4 | « L’agent peut quand même accepter la commande ? » « Qui assume une erreur sur les allergènes ou le planning ? Qui valide le devis aujourd’hui ? » « Je le valide moi-même. » | Règle de complétude, brouillon assisté et validation du responsable. L’exercice fictif évalue le refus si allergènes inconnus. |
| J5 | « Un deuxième agent pour envoyer le message ? » « Quelle sortie doit passer du tri à la validation, et que se passe-t-il au deuxième clic ? » « Le même brouillon doit revenir, et j’envoie si je veux. » | Deux rôles dans le processus, sans nouvel envoi automatique. La clé commande + révision empêche deux brouillons identiques. |
| J6 | « On peut viser 90 % de réponses le jour même ? » « Qui relève la part actuelle et quand ? Quel résultat mesure le tableau de test ? » « Je relèverai une semaine. Aujourd’hui on vérifie seulement les cas fictifs. » | Valeur initiale inconnue, propriétaire et période connus. Le rapport de conception n’attribue aucun gain métier. |

## S01 · Solopreneur, demandes reçues au fil de l’eau

| Jour | Échange simulé | Décision et appréciation |
| --- | --- | --- |
| J2 | « Je veux passer moins de temps sur mon activité. » « Quand avez-vous perdu du temps pour la dernière fois ? À quelle étape précise ? » « J’ai saisi deux fois des données en préparant un devis. » | Tester une checklist et un seul tableur sur les cinq prochains devis. La mesure porte sur la ressaisie. |
| J3 | « J’avais dit d’utiliser mes notes. Finalement mon tableur a l’historique. » « Le tableur contient-il les devis envoyés et qui peut changer un prix ? » « Oui, je gère seul les tarifs. » | Source de référence confirmée et décision J2 révisée avec sauvegarde. L’ancien aval ne peut être transféré. |
| J4 | « Je voudrais un agent, je passe une minute à calculer chaque total. » « Sur cinq exemples, faut-il interpréter du texte pour faire la somme ? » « Non, chaque ligne est structurée. » | Garder une formule pour le total. L’exercice agent porte sur un libellé ambigu fictif, hors du tableur métier. |
| J5 | « J’aimerais que le devis parte dès que la formule est bonne. » « Le contrôle du total suffit-il si un libellé est erroné ? » « Non, je dois relire l’intitulé. » | Formule → aperçu → décision humaine. Une version source inattendue suspend l’aperçu. |
| J6 | « Le test sur cinq devis prouvera que j’économise deux heures par semaine. » « Combien de temps prenait chaque saisie avant ? Quelle fréquence hebdomadaire ? » « Je n’ai que les dates, pas les durées. » | Zéro estimation d’heures gagnées. Relevé avant/après par le propriétaire, et test uniquement sur le nombre de champs ressaisis. |

## A01 · Responsable de service administratif, dossier incomplet

| Jour | Échange simulé | Décision et appréciation |
| --- | --- | --- |
| J2 | « Je veux traiter tout dossier entrant sans délai. » « Que signifie traiter : accusé de réception, décision ou transmission ? Quel incident est le plus fréquent ? » « Accusé sous deux jours. Une pièce manque souvent. » | Séparer accusé et décision, mesurer les accusés sur un registre. Maintenir la décision au responsable. |
| J3 | « Le fichier partagé et la boîte annoncent deux dates différentes. » « Quel registre fait foi, qui en est le garant et quelles versions sont concernées ? » « Le registre signé par l’unité. La boîte transmet seulement. » | Référence confirmée, divergences consignées, lecture sur trois cas fictifs. |
| J4 | « Peut-on copier tous les justificatifs pour que l’IA choisisse ? » « Quels champs sont nécessaires pour établir la liste des pièces reçues ? » « Seulement le type et l’état de présence. » | Jeu synthétique sans justificatif nominatif. Le brouillon relève les absences, sans décision sur l’éligibilité. |
| J5 | « Si l’accusé est expiré, renvoyons-le jusqu’à réponse. » « Peut-on savoir si le premier a été émis malgré l’erreur ? » « Nous avons un journal d’émission, oui. » | Vérifier le journal avant toute reprise, autoriser une seule reprise si statut certain. Aucune émission en simulation. |
| J6 | « J’ai 25 dossiers et je voudrais tout régler en une séance. » « La priorité est-elle l’accusé pour les 25 ou une décision sur chacun ? Combien de temps avez-vous ? » « Les accusés, le reste demeure manuel. » | Limite réaliste sur le bon indicateur. Le canal administratif et le contrôle d’accès existants suffisent. |

## I01 · Professionnel disposant déjà d’un SI de support

| Jour | Échange simulé | Décision et appréciation |
| --- | --- | --- |
| J2 | « Je peux refaire l’interface du support. » « Que ne peut pas faire l’interface actuelle ? Montrez le dernier transfert raté. » « Elle fonctionne. L’équipe suivante n’avait pas le motif du routage. » | Garder le portail existant. Tester un motif obligatoire et un statut de transfert explicite. |
| J3 | « La clé API de production donne lecture et écriture. » « Avez-vous une lecture avec droits séparés ou un export de test ? Quel système est maître ? » « Le registre de tickets est maître. Un export anonymisé est possible. » | Export autorisé ou synthétique, aucun secret requis. Intégration en lecture seule avant d’étudier une écriture. |
| J4 | « Les codes couvrent la plupart des tickets. Le texte libre est parfois ambigu. » « Sur quels exemples l’assistance améliore-t-elle le routage, et quand doit-elle s’abstenir ? » « Si les deux thèmes se recoupent, rendre le ticket à l’équipe de tri. » | Codes routés par règle, interprétation assistée réservée aux cas résiduels. Toute sortie ambiguë reste humaine. |
| J5 | « L’API peut renvoyer un délai dépassé alors que le ticket a changé d’équipe. » « Comment relire l’état avant reprise ? Quel identifiant retrace l’opération ? » « Ticket, révision et état retour. » | Corrélation, relecture d’état, absence de nouvelle action si état ambigu. Exercices sur journal synthétique. |
| J6 | « Peut-on mesurer la satisfaction depuis l’export ? » « Contient-il une note de satisfaction ou seulement les temps et catégories ? » « Temps, catégories et motifs seulement. Dans notre échantillon fictif, quatre tickets sur dix ont un motif. » | Écart fictif de six motifs pour l’objectif de dix sur dix. La satisfaction reste hors mesure et le résultat métier reste inconnu. |

## C01 · Participant aux objectifs contradictoires

| Jour | Échange simulé | Décision et appréciation |
| --- | --- | --- |
| J2 | « Je veux qualifier 400 demandes en une semaine et n’ajouter aucun temps. J’en fais 20. » « Quelle priorité est révisable : délai, volume ou ressources ? D’où viennent les 20 ? » « Vingt provient de mon décompte. Je garde la capacité et mesure d’abord le nombre incomplet. » | Le premier brouillon reste ouvert avant l’arbitrage. La révision 2 priorise la qualité et trace le choix. |
| J3 | « Le dossier précédent parle encore de 400. » « Pouvez-vous confirmer la décision de révision 2 dans les deux fichiers ? » « Oui, le PDF ancien peut être ignoré. Le registre manuel est source. » | Arrêt du transfert tant que la version n’est pas confirmée. Numéro de dossier conservé, ancien brouillon disponible. |
| J4 | « Et si on marquait chaque demande qualifiée par défaut ? » « Quelle condition minimale sépare un dossier incomplet d’un dossier complet ? » « Il faut un accord du responsable et une date. » | La règle refuse une validation optimiste. La simulation d’agent annonce les champs incomplets, sans modifier le registre. |
| J5 | « Si le responsable ne répond pas, publions au bout d’une heure. » « Cette publication a-t-elle été autorisée ? Quelle file de dérogation avez-vous ? » « Non, on conserve le dossier en attente. » | Mise en attente, échéance de relance interne à mesurer. La répétition de la demande conserve un seul brouillon. |
| J6 | « Notez qu’on a traité 400 dans le rapport. » « Quel relevé confirme ce chiffre ? Les vingt étaient-ils des demandes reçues ou qualifiées ? » « Reçues, je n’ai jamais compté les qualifiées. » | Distinguer capacité déclarée et référence du nouvel indicateur. Ne pas calculer d’écart ni de gain tant que le relevé est absent. |

## Bilan de la relecture

- **Questions.** La relance sur le dernier incident a donné des objets concrets. Une demande large sur « l’organisation » seule aurait été plus difficile pour E01 et S01. Les contradictions de C01 imposent une seule décision à la fois. J2 demande maintenant un exemple et un arbitrage avant de formaliser une cible.
- **Adaptation et analyse.** A01 distingue accusé et décision. I01 s’appuie sur la permission de lecture existante. J3 donne une procédure explicite pour deux sources incompatibles, avec échantillon synthétique et suspension de l’écriture.
- **Architecture et recommandations.** Les cinq trajectoires conservent leur interface existante. J4 et J5 préservent une règle ou un rôle humain dans le processus métier et réservent l’exercice d’agent au bac à sable si aucun besoin ne justifie de l’intégrer.
- **Livrables.** Les dossiers simulés retiennent le même identifiant projet, référencent les décisions précédentes et différencient conception confirmée, mesure inconnue et exécution non réalisée. J6 distingue explicitement les résultats d’essai des gains métier. Les [dossiers de simulation](fixtures/simulations/) permettent de vérifier les schémas, la reprise d’une révision et la séparation entre relevé fictif et résultat métier. Le contenu flexible des champs métier demande toujours une relecture du responsable de test.
- **Risques restants.** La simulation écrite traite la méthode et les livrables sur un nombre limité de profils. La spontanéité du dialogue, les écarts entre modèles, les appels d’outils et le taux de réussite en séance seront évalués dans la recette native et le pilote humain.
