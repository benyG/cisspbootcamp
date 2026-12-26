import { it, who } from "./scene";
import type { Share } from "./types";

/** Domain 7, the incident room and the maintenance workshop. */
export const SHARES: Record<string, Share> = {
  "reponse-incident": {
    hook: ["2 h du matin.", "Un poste chiffre vos fichiers."], ask: "Que faites-vous en premier ?", cta: "Voir les 7 étapes en animation",
    scene: { items: [who("oumar", 75, "Ce n’est pas normal"), it("desk", 200, "Comptabilité"), it("laptop", 200, undefined, { y: 163, state: "bad" }), it("server", 320, "Factures", { state: "bad" }), it("siren", 265, undefined, { y: 95, state: "on" })], wires: [{ from: "laptop", to: "server", tone: "bad" }] },
    linkedin: `2 h du matin. Un poste de la comptabilité chiffre vos fichiers.

Le réflexe le plus tentant : tout réinstaller, vite.
Le résultat : les preuves disparaissent et la cause reste en place.

Une bonne réponse suit un ordre :
1. Détection
2. Réponse
3. Atténuation
4. Rapport
5. Reprise
6. Remédiation
7. Leçons

À ne plus confondre : atténuer, c’est contenir. Remédier, c’est supprimer la cause.

Cette scène animée montre qui fait quoi, du premier signal jusqu’au bilan. C’est gratuit et sans compte.

👉 Suivez l’incident, puis testez votre décision : {lien}

Et chez vous, qui répond au téléphone à 2 h du matin ?

#CISSP #Cybersécurité #GestionDesIncidents`,
    facebook: `Il est 2 h du matin et un ordinateur du bureau se met à chiffrer tous les fichiers. 😱

Vous faites quoi en premier ?
A. Je réinstalle tout
B. Je débranche le poste du réseau
C. J’appelle le patron

Répondez en commentaire, puis regardez la petite animation pour vérifier. Pas besoin d’être informaticien : c’est gratuit et sans compte.

👉 Voir la réponse : {lien}`,
    x: `2 h du matin. Un poste chiffre vos fichiers.

Tout réinstaller ? Vous effacez les preuves et la cause reste.

Isolez d’abord. Gardez les traces. Réparez ensuite.

Les 7 étapes, en animation 👇
{lien}
#CISSP`,
    whatsapp: `Petite question 🙂 Il est 2 h du matin, un ordinateur du bureau chiffre tous les fichiers. Tu fais quoi en premier ?

La réponse en animation, gratuite et sans compte :
{lien}

Dis-moi si tu avais bon !`,
  },
  "signalement-incident": {
    hook: ["Des données ont fui.", "Un journaliste appelle."], ask: "Qui doit parler, et quand ?", cta: "Trouver qui prévenir",
    scene: { items: [who("idriss", 85, "Euh… allô ?"), it("phone", 145, undefined, { state: "ring" }), it("clock", 225, "Le délai court", { y: 95, state: "2" }), who("nadege", 250), it("folder", 325, "Adhérents", { state: "bad" })] },
    linkedin: `Un fichier de clients vient d’être copié vers l’extérieur. Un journaliste appelle déjà l’analyste.

Que doit-il répondre ? Rien sur le fond. Il prévient la cellule de crise, et une seule voix parle dehors.

Deux erreurs coûtent cher :
• attendre d’avoir tout compris. Avec HIPAA, le délai part de la découverte, pas de la fin de l’enquête ;
• prévenir par courriel, alors que la messagerie est peut-être lue par l’intrus.

D’où des numéros imprimés et un canal qui ne dépend pas du réseau touché.

👉 Décrivez l’incident et voyez qui prévenir, et dans quel délai : {lien}

Vos numéros d’urgence sont-ils encore lisibles si le réseau tombe ?

#CISSP #Cybersécurité #GestionDeCrise`,
    facebook: `Des données de clients viennent de fuiter. Le téléphone sonne : c’est un journaliste. 📞

Vous êtes l’employé qui a découvert la fuite. Vous faites quoi ?
A. Je raconte ce que je sais
B. Je préviens la cellule de crise
C. Je raccroche et j’attends

Votre réponse en commentaire, puis essayez l’outil : il montre qui prévenir et quand. Gratuit et sans compte.

👉 {lien}`,
    x: `Fuite de données. Un journaliste appelle déjà.

« On attend d’avoir tout compris » : mauvaise idée. Le délai peut courir dès la découverte.

Décrivez l’incident, voyez qui prévenir 👇
{lien}
#CISSP`,
    whatsapp: `Imagine : tu découvres une fuite de données au bureau et un journaliste t’appelle. Tu réponds quoi ? 😅

Cet outil te dit qui prévenir et dans quel ordre :
{lien}

Tu aurais pensé à tout le monde ?`,
  },
  "collecte-preuves": {
    hook: ["Une nuit sur un bureau,", "sans scellé."], ask: "Cette preuve vaut-elle encore ?", cta: "Suivre la preuve pas à pas",
    scene: { items: [who("auditor", 75, "Qui l’a eu ?"), it("desk", 195, "Toute la nuit"), it("disk", 195, undefined, { y: 163 }), it("clock", 265, undefined, { y: 95, state: "3" }), it("sheet", 325, "Registre", { state: "1" })] },
    linkedin: `Un disque saisi passe une nuit sur un bureau, sans note ni scellé.
Le lendemain, on le copie. Les deux empreintes sont identiques.

Tout va bien ? Non.

L’empreinte prouve que la copie est fidèle à l’original de ce matin. Elle ne dit rien de la nuit.

C’est le rôle de la chaîne de possession : à chaque passage, on note qui remet, qui reçoit, quand, et pourquoi. Un trou dans ce registre affaiblit la preuve, et peut la faire écarter.

👉 Suivez une preuve, de la saisie à la présentation : {lien}

Votre équipe a-t-elle déjà rempli un tel registre, même pour s’exercer ?

#CISSP #Cybersécurité #Forensique`,
    facebook: `Dans les séries policières, la preuve est toujours dans un sachet avec une étiquette. Vous savez pourquoi ? 🔎

Parce qu’il faut pouvoir dire qui l’a touchée, à chaque minute. Une seule nuit oubliée sur un bureau, et tout peut tomber !

C’est la même chose avec un disque dur. L’animation le montre en cinq étapes, gratuitement et sans compte.

👉 {lien}`,
    x: `Un disque saisi passe la nuit sur un bureau. Au matin, les empreintes concordent.

Preuve solide ? Non : l’empreinte ne dit rien de la nuit.

La chaîne de possession, en 5 étapes animées 👇
{lien}
#CISSP #Forensics`,
    whatsapp: `Un disque dur saisi reste une nuit sur un bureau sans surveillance. À ton avis, il peut encore servir de preuve ? 🔎

La réponse en cinq petites étapes animées :
{lien}

Dis-moi ce que tu aurais répondu au juge !`,
  },
  "ordre-volatilite": {
    hook: ["Il est encore allumé.", "N’éteignez rien."], ask: "Quelle trace va disparaître en premier ?", cta: "Sauver les traces à temps",
    scene: { items: [who("visitor", 80, "J’éteins ?"), who("oumar", 165, undefined), it("server", 240, "Encore allumé", { state: "bad" }), it("chip", 325, "Mémoire", { state: "bad" }), it("clock", 325, undefined, { y: 115, state: "1" })] },
    linkedin: `Un serveur est compromis. Il tourne encore. Quelqu’un tend la main vers le bouton d’arrêt.

Stop. Éteindre détruit la mémoire : les programmes en cours, les connexions, parfois les clés de déchiffrement.

On recueille du plus fragile au plus durable :
1. la mémoire et les connexions
2. les fichiers temporaires
3. le disque
4. les journaux distants
5. les sauvegardes archivées

On isole du réseau et on laisse allumé, sauf si la machine est en train de tout détruire.

👉 Essayez de tout recueillir avant que les traces disparaissent : {lien}

Dans votre procédure, est-il écrit « ne pas éteindre » ?

#CISSP #Cybersécurité #Forensique`,
    facebook: `Votre ordinateur a été piraté. Premier réflexe : l’éteindre ? 🔌

Attention ! Une partie des indices disparaît pour toujours dès qu’on coupe le courant.

Dans ce petit jeu, vous avez quelques heures pour sauver les traces dans le bon ordre. C’est gratuit et sans compte.

👉 {lien}

Combien en avez-vous sauvé ? Dites-le en commentaire.`,
    x: `Serveur compromis, encore allumé.

Éteindre = perdre la mémoire, les connexions, parfois les clés.

Du plus fragile au plus durable : saurez-vous tout sauver à temps ? 👇
{lien}
#CISSP #Forensics`,
    whatsapp: `Si un ordinateur est piraté, tu l’éteins tout de suite ou pas ? 🔌

Attention, il y a un piège. Le petit jeu est ici :
{lien}

Dis-moi combien de traces tu as réussi à sauver !`,
  },
  "analyse-forensique": {
    hook: ["« Juste un coup d’œil. »", "L’enquête est abîmée."], ask: "Qu’a-t-il fait de mal ?", cta: "Voir l’erreur en animation",
    scene: { items: [who("visitor", 85, "Juste un coup d’œil"), it("desk", 200, "Poste suspect"), it("laptop", 200, undefined, { y: 163, state: "bad" }), it("folder", 325, "Dates", { state: "bad" }), it("sheet", 325, undefined, { y: 145, state: "1" })], wires: [{ from: "laptop", to: "folder", tone: "bad" }] },
    linkedin: `« Je l’allume juste pour jeter un coup d’œil. »

En démarrant, le poste suspect modifie de nombreux fichiers. Des dates changent. Des restes de fichiers supprimés disparaissent. Et l’on ne peut plus trancher.

Une analyse solide tient en quatre habitudes :
• un bloqueur d’écriture entre l’enquêteur et le disque ;
• une copie de tout le support, espace libre compris ;
• deux empreintes qui concordent ;
• un rapport qui sépare les faits, les hypothèses et ce que l’on n’a pas pu voir.

L’original, lui, dort au coffre.

👉 Comparez la mauvaise méthode et la bonne, en animation : {lien}

Qui, chez vous, aurait le réflexe de ne pas allumer ?

#CISSP #Cybersécurité #Forensique`,
    facebook: `Vous soupçonnez qu’un ordinateur a servi à voler des données. Vous l’allumez juste pour jeter un coup d’œil ? 👀

Mauvaise idée : rien qu’en démarrant, il efface une partie des indices !

L’animation montre l’erreur, puis la bonne méthode. C’est gratuit et sans compte.

👉 {lien}

Vous auriez cliqué sur le bouton ? Soyez honnêtes en commentaire !`,
    x: `« Je l’allume juste pour voir. »

Des dates changent. Des fichiers supprimés disparaissent. L’enquête est abîmée.

La bonne méthode, face à la mauvaise 👇
{lien}
#CISSP #Forensics`,
    whatsapp: `Tu trouves un ordinateur suspect. Tu l’allumes pour regarder ? 👀

Regarde ce que ça provoque avant de répondre :
{lien}

Je parie que tu l’aurais allumé !`,
  },
  "retour-experience": {
    hook: ["« C’est la faute", "à celui qui a cliqué. »"], ask: "Vraiment ?", cta: "Trouver la vraie cause",
    scene: { items: [who("samuel", 75, "Pourquoi lui ?"), it("desk", 195), it("envelope", 195, undefined, { y: 163, state: "bad" }), who("idriss", 285, undefined, { flip: true }), who("oumar", 335, undefined, { flip: true })] },
    linkedin: `« Erreur d’un employé, rappel à l’ordre effectué. »

Si votre bilan d’incident se termine ainsi, la cause n’est pas trouvée.

L’erreur humaine ouvre l’enquête, elle ne la ferme pas. Les bonnes questions :
• comment cette pièce jointe est-elle arrivée jusqu’à cette personne ?
• pourquoi un seul clic a-t-il suffi à tout faire tomber ?

Deux règles pour un bilan utile :
• pas de recherche de coupable, sinon les gens se taisent ;
• chaque action a un responsable, une date et une preuve attendue. « Faire plus attention » n’est pas une action.

👉 Suivez une réunion de bilan, étape par étape : {lien}

Quelle est la dernière leçon que votre équipe a vraiment appliquée ?

#CISSP #Cybersécurité #RetourDExpérience`,
    facebook: `Un collègue clique sur une pièce jointe piégée et tout s’arrête. C’est sa faute ? 🤷

Avant de répondre : comment ce message est-il arrivé jusqu’à lui ? Et pourquoi un seul clic a-t-il suffi ?

L’animation montre comment une bonne équipe apprend de ses erreurs, sans chercher de coupable. C’est gratuit et sans compte.

👉 {lien}

Et chez vous, on cherche la cause ou le coupable ?`,
    x: `« Erreur d’un employé, rappel à l’ordre. »

Bilan bâclé. L’erreur humaine ouvre l’enquête, elle ne la ferme pas.

Et « faire plus attention » n’est pas une action.

Un vrai bilan, en 5 étapes 👇
{lien}
#CISSP`,
    whatsapp: `Quand quelqu’un clique sur un lien piégé au travail, c’est sa faute ou celle de l’entreprise ? 🤔

Cette animation donne une réponse que j’ai trouvée très juste :
{lien}

Tu es d’accord, toi ?`,
  },
  "gestion-configuration": {
    hook: ["Installés identiques.", "12 semaines plus tard…"], ask: "Qui a changé quoi ?", cta: "Laisser passer les semaines",
    scene: { items: [who("admin", 70, "C’était pareil !"), it("server", 155, "Nº 1", { state: "ok" }), it("server2", 215, "Nº 2", { state: "bad" }), it("server3", 275, "Nº 3", { state: "ok" }), it("server4", 335, "Nº 4", { state: "bad" })] },
    linkedin: `Vingt serveurs, tous installés à partir de la même image. Quelques mois plus tard, l’audit trouve vingt réglages différents.

Personne n’a rien fait de mal. Un dépannage un soir, un essai jamais défait, une mise à jour… et l’écart grandit en silence.

C’est la dérive de configuration. Le remède tient en trois points :
• une référence approuvée et numérotée ;
• une comparaison régulière avec la réalité ;
• un choix clair à chaque écart : le corriger, ou l’inscrire dans la référence.

👉 Laissez passer les semaines et regardez douze serveurs dériver : {lien}

Quand avez-vous comparé vos serveurs à leur référence pour la dernière fois ?

#CISSP #Cybersécurité #GestionDesConfigurations`,
    facebook: `Vous rangez parfaitement la maison le dimanche. Dans quel état est-elle le vendredi ? 😅

Les serveurs, c’est pareil : installés à l’identique, ils finissent tous différents, sans que personne s’en rende compte.

Faites défiler les semaines et regardez le désordre s’installer. C’est gratuit et sans compte.

👉 {lien}`,
    x: `Même image, même jour, mêmes réglages.

Quelques semaines plus tard, plus deux serveurs pareils. Et aucune alarme.

Laissez passer les semaines et regardez-les dériver 👇
{lien}
#CISSP`,
    whatsapp: `Tu installes 12 serveurs exactement pareils. Trois mois après, combien le sont encore ? 😬

Tu peux faire défiler les semaines ici :
{lien}

Donne-moi ton pronostic avant de regarder !`,
  },
  "gestion-changements": {
    hook: ["« Je ferme juste", "un petit port. »"], ask: "Et si tout s’arrête ?", cta: "Voir les 7 étapes en animation",
    scene: { items: [who("theo", 80, "Je ferme ce port"), it("wall", 185, "Pare-feu", { state: "bad" }), it("building", 300, "Agence", { state: "bad" }), it("siren", 235, undefined, { y: 90, state: "on" })], wires: [{ from: "wall", to: "building", tone: "bad" }] },
    linkedin: `« C’est un tout petit changement, je le fais vite. »

Combien de pannes ont commencé par cette phrase ?

Avant de toucher à un système, quatre réponses doivent être écrites :
• pourquoi ce changement ;
• ce qu’il peut casser ;
• comment on vérifie qu’il a réussi ;
• comment on revient en arrière, et à quelle heure on décide d’arrêter.

Et si l’heure limite arrive à mi-chemin ? On revient en arrière. Improviser serait un nouveau changement, sans essai ni accord.

L’urgence raccourcit le chemin. Elle n’efface pas la trace.

👉 Suivez une demande en sept étapes animées : {lien}

Vos retours arrière sont-ils testés, ou seulement écrits ?

#CISSP #Cybersécurité #GestionDesChangements`,
    facebook: `« T’inquiète, je change juste un petit réglage. » Dix minutes plus tard, plus personne ne peut travailler. 🙈

Ça vous rappelle quelque chose ?

L’animation montre comment changer sans casser : prévoir, essayer, et surtout savoir revenir en arrière. C’est gratuit et sans compte.

👉 {lien}

Racontez votre pire « petit changement » en commentaire !`,
    x: `« Un tout petit changement, je le fais vite. »

Avant : pourquoi, quel risque, comment vérifier, comment revenir en arrière.

Les 7 étapes, en animation 👇
{lien}
#CISSP #ITIL`,
    whatsapp: `« Je change juste un petit truc »… et tout s’arrête 🙈 Ça t’est déjà arrivé ?

Voilà comment éviter ça, en sept étapes animées :
{lien}

Raconte-moi ta pire histoire !`,
  },
  correctifs: {
    hook: ["Faille A : 9,8.", "Faille B : 7,5."], ask: "Une seule équipe ce soir. Laquelle ?", cta: "Calculer le délai",
    scene: { items: [it("server", 80, "A : isolé"), it("gauge", 80, undefined, { y: 110, state: "98" }), who("admin", 195, "Laquelle ?"), it("app", 310, "B : public", { state: "bad" }), it("bug", 262, undefined), it("gauge2", 310, undefined, { y: 110, state: "75" })] },
    linkedin: `Une seule équipe disponible ce soir, et deux failles :
• A : score 9,8, serveur interne isolé, aucune attaque connue
• B : score 7,5, portail public, attaques en cours

Laquelle corrigez-vous ?

La B. Le score dit la gravité en théorie. L’exposition et l’exploitation constatée disent l’urgence.

Trois repères à combiner :
• CVSS : la gravité
• EPSS : la probabilité d’exploitation
• KEV : ce qui est déjà exploité

La A reste à corriger, dans un délai plus long.

👉 Répondez à quatre questions et lisez le délai conseillé : {lien}

Chez vous, qui décide de l’ordre des correctifs, et sur quel critère ?

#CISSP #Cybersécurité #GestionDesVulnérabilités`,
    facebook: `Deux portes à réparer, un seul serrurier ce soir. 🚪

Porte A : très abîmée, mais au fond d’une cour fermée à clé.
Porte B : un peu abîmée, sur la rue, et quelqu’un est déjà en train de la forcer.

Vous commencez par laquelle ? Répondez en commentaire !

C’est exactement la question que se posent les équipes informatiques. Quatre questions suffisent pour décider : gratuit et sans compte.

👉 {lien}`,
    x: `Faille A : 9,8, serveur isolé.
Faille B : 7,5, portail public, déjà attaqué.

Une équipe ce soir. C’est la B.

Le score dit la gravité, pas l’urgence. 4 questions pour décider 👇
{lien}
#CISSP`,
    whatsapp: `Tu as deux failles à corriger et une seule équipe ce soir. La plus grave sur le papier, ou celle qu’on attaque déjà ? 🔧

Quatre questions donnent la réponse :
{lien}

Tu aurais choisi laquelle ?`,
  },
  "separation-taches": {
    hook: ["Il crée le fournisseur.", "Et il le paie."], ask: "Où est le problème ?", cta: "Répartir les tâches",
    scene: { items: [it("sheet", 90, "Facture", { state: "4" }), who("idriss", 185, "Je m’occupe de tout"), it("coins", 280, "Paiement"), it("coins2", 325, undefined)], wires: [{ from: "sheet", to: "coins", tone: "bad" }] },
    linkedin: `La même personne crée le fournisseur, puis le paie.

Elle est peut-être parfaitement honnête. Mais rien n’empêche de régler un fournisseur inventé.

La règle est simple : celui qui demande n’est pas celui qui approuve, ni celui qui contrôle.

Cela vaut aussi pour l’informatique. Un administrateur qui relit seul les journaux de ses propres actions se contrôle lui-même.

La fraude ne devient pas impossible : elle demande désormais un complice. D’où la rotation des postes et les congés obligatoires, qui aident à la découvrir.

👉 Confiez chaque tâche à quelqu’un et repérez les conflits : {lien}

Quelle personne, chez vous, cumule deux étapes sans que personne l’ait décidé ?

#CISSP #Cybersécurité #ContrôleInterne`,
    facebook: `Au jeu, on ne laisse pas celui qui distribue les cartes compter aussi les points. 🃏

En entreprise, c’est pareil : celui qui crée un fournisseur ne devrait pas être celui qui le paie.

À vous de répartir les tâches entre trois collègues, sans créer de conflit. C’est gratuit et sans compte.

👉 {lien}

Vous y êtes arrivé du premier coup ?`,
    x: `Il crée le fournisseur. Il le paie. Il vérifie la banque.

Honnête ou pas, rien ne l’arrête.

Répartissez 5 tâches entre 3 personnes, sans conflit 👇
{lien}
#CISSP #Audit`,
    whatsapp: `Petit casse-tête 🧩 Tu as cinq tâches et trois collègues. Personne ne doit pouvoir frauder tout seul.

À toi de jouer :
{lien}

Dis-moi si tu trouves une répartition sans conflit !`,
  },
  "supports-amovibles": {
    hook: ["Une clé USB par terre,", "au parking."], ask: "Vous la branchez ?", cta: "Voir ce qui se passe",
    scene: { items: [who("idriss", 85, "À qui est-elle ?"), it("usb", 170, "Clé trouvée", { size: 1.6 }), it("desk", 300, "Son poste"), it("laptop", 300, undefined, { y: 163 }), it("bug", 232, undefined, { y: 130 })], wires: [{ from: "usb", to: "laptop", tone: "bad" }] },
    linkedin: `Une clé USB sans étiquette, par terre, à l’entrée du parking. La curiosité fait le reste.

La bonne réaction tient en une phrase : une clé inconnue se remet, elle ne se branche pas.

L’inverse est vrai aussi. Vos propres supports voyagent, et parfois se perdent :
• perdre une bande chiffrée est un incident ;
• perdre une bande en clair est une fuite.

Le chiffrement se décide donc avant le départ, avec une clé gardée ailleurs que le support.

Et non, un formatage rapide ne suffit pas avant de donner une clé.

👉 Trois petites histoires de clés et de bandes, en animation : {lien}

Où vos collègues remettent-ils une clé trouvée ?

#CISSP #Cybersécurité #Sensibilisation`,
    facebook: `Vous trouvez une clé USB par terre, sur le parking du bureau. Vous faites quoi ? 🔑

A. Je la branche pour retrouver son propriétaire
B. Je la remets au service informatique
C. Je la garde, elle peut servir

Votre réponse en commentaire ! Puis regardez ce qui arrive à celui qui la branche : gratuit et sans compte.

👉 {lien}`,
    x: `Une clé USB par terre, au parking.

La brancher « pour retrouver son propriétaire » ? C’est peut-être exactement ce qu’on attend de vous.

La suite en animation 👇
{lien}
#CISSP #Cybersécurité`,
    whatsapp: `Tu trouves une clé USB par terre devant le bureau. Tu la branches pour voir ? 🔑

Regarde d’abord ce qui arrive à celui qui l’a fait :
{lien}

Et fais passer aux collègues curieux 😉`,
  },
};
