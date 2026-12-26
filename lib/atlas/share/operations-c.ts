import { it, who } from "./scene";
import type { Share } from "./types";

/** Domain 7, the recovery room and the patrol. */
export const SHARES: Record<string, Share> = {
  sauvegardes: {
    hook: ["Jeudi, 10 h.", "Le serveur tombe."], ask: "Quelles copies faut-il restaurer ?", cta: "Choisir le jour de la panne",
    scene: { items: [who("admin", 70, "Laquelle ?"), it("tape", 145, "Dim."), it("tape2", 197, "Lun."), it("tape3", 249, "Mar."), it("tape4", 301, "Mer."), it("flame", 345, "Jeudi", { size: 1.2 }), it("clock", 249, undefined, { y: 110, state: "10" })] },
    linkedin: `Copie complète le dimanche. Copie différentielle chaque autre soir. Le serveur tombe jeudi à 10 h.

Que restaurez-vous, et dans quel ordre ?

Dimanche, puis mercredi. Deux jeux, jamais plus : la dernière différentielle contient tout ce qui a changé depuis dimanche.

Avec des incrémentales, il aurait fallu toute la chaîne : dimanche, lundi, mardi, mercredi. Et si la copie de mardi est illisible, tout s’arrête là.

Deux rappels :
• une copie par nuit, c’est jusqu’à 24 heures de travail perdu ;
• on n’est sûr d’une copie qu’après l’avoir restaurée.

👉 Choisissez le jour de la panne et voyez les copies à sortir : {lien}

À quand remonte votre dernier essai de restauration ?

#CISSP #Cybersécurité #Sauvegarde`,
    facebook: `Vous sauvegardez vos photos ? Très bien. Mais avez-vous déjà essayé de les récupérer ? 📸

Une sauvegarde qu’on n’a jamais testée, c’est un parachute qu’on n’a jamais ouvert.

Choisissez le jour de la panne et voyez quelles copies il faut ressortir. C’est gratuit et sans compte.

👉 {lien}

Et vous, dernière sauvegarde : hier, l’an dernier ou jamais ?`,
    x: `Complète dimanche, différentielle chaque soir. Panne jeudi à 10 h.

Que restaurer ? Dimanche, puis mercredi. C’est tout.

Et en incrémentale ? Changez le jour de la panne et voyez 👇
{lien}
#CISSP #Backup`,
    whatsapp: `Question piège 💾 Tu fais une sauvegarde chaque soir et ton ordinateur meurt jeudi matin. Tu ressors combien de copies ?

Ça dépend de la méthode, tu peux essayer ici :
{lien}

Au fait, ta dernière sauvegarde date de quand ?`,
  },
  "sauvegardes-immuables": {
    hook: ["Il a votre compte", "administrateur."], ask: "Quelle copie lui résiste ?", cta: "Voir le coffre à minuterie",
    scene: { items: [who("thief", 80, "J’efface tout"), it("tape", 165, "En ligne", { state: "bad" }), it("vault", 275, "30 jours", { size: 1.2 }), it("padlock", 345, undefined)], wires: [{ from: "thief", to: "tape", tone: "bad" }] },
    linkedin: `Le rançongiciel a volé un compte administrateur. Avant de chiffrer quoi que ce soit, il efface vos sauvegardes.

Plus fréquentes ? Effacées aussi. Mieux chiffrées ? Effacées aussi.

Ce qui lui résiste : une copie que même vous ne pouvez pas effacer avant trente jours.

La règle à retenir est 3-2-1-1-0 :
• 3 exemplaires, sur 2 supports, dont 1 ailleurs ;
• 1 copie hors ligne ou immuable ;
• 0 erreur au test de restauration.

Attention toutefois : immuable ne veut pas dire saine. Si l’intrus était là depuis trois semaines, la copie a aussi figé sa porte dérobée.

👉 Quatre situations en animation, dont celle de la copie déjà infectée : {lien}

Qui, chez vous, peut effacer toutes les sauvegardes ?

#CISSP #Cybersécurité #Rançongiciel`,
    facebook: `Les pirates ont une habitude : avant de bloquer vos fichiers, ils effacent vos sauvegardes. 😰

La parade ? Un coffre à minuterie. Même le directeur, même le pirate, personne ne peut l’ouvrir pour effacer avant la fin du compte à rebours.

L’animation montre comment ça marche. C’est gratuit et sans compte.

👉 {lien}

Vos sauvegardes sont-elles branchées en permanence ?`,
    x: `Le pirate a votre compte administrateur. Il commence par effacer vos sauvegardes.

Sauf celle que personne ne peut effacer avant 30 jours.

Le coffre à minuterie, en animation 👇
{lien}
#CISSP #Ransomware`,
    whatsapp: `Tu savais que les pirates effacent d’abord les sauvegardes avant de bloquer les fichiers ? 😳

Il existe une copie qu’ils ne peuvent pas toucher, regarde :
{lien}

Tu as ça, dans ta boîte ?`,
  },
  "sites-secours": {
    hook: ["L’immeuble brûle", "cette nuit."], ask: "Où travaillez-vous demain ?", cta: "Trouver le bon site",
    scene: { items: [it("building", 90, "Le siège", { state: "bad" }), it("flame", 140, undefined, { size: 1.3 }), who("nadege", 205, "Et demain ?"), it("building2", 310, "Secours")], wires: [{ from: "nadege", to: "building2", tone: "ok" }] },
    linkedin: `Votre immeuble brûle cette nuit. Où travaillez-vous demain matin ?

• Site froid : un local vide. La reprise se compte plutôt en semaines.
• Site tiède : à moitié équipé. En heures ou en jours.
• Site chaud : prêt à servir. Il coûte plus cher.

Le meilleur choix n’est pas le plus rapide. C’est le moins coûteux qui tient le délai fixé par les métiers.

Deux erreurs fréquentes :
• croire que de bonnes sauvegardes suffisent : sans serveurs, elles ne se restaurent nulle part ;
• installer le secours dans la même vallée, ou sur le même réseau électrique.

👉 Réglez l’arrêt toléré et trouvez le site qui tient le délai : {lien}

Votre direction connaît-elle ce délai ?

#CISSP #Cybersécurité #ContinuitéDActivité`,
    facebook: `Votre bureau brûle cette nuit (personne n’est blessé, ouf). Demain matin, vous travaillez où ? 🏢🔥

A. Dans un local vide qu’il faudra équiper
B. Dans une salle à moitié prête
C. Dans une copie du bureau, prête à servir

La C est la plus confortable… et la plus chère. Trouvez le bon compromis avec ce petit outil, gratuit et sans compte.

👉 {lien}`,
    x: `Votre immeuble brûle cette nuit.

Site froid : des semaines.
Tiède : des heures ou des jours.
Chaud : presque tout de suite, mais plus cher.

Trouvez celui qui tient votre délai 👇
{lien}
#CISSP #PCA`,
    whatsapp: `Si ton bureau brûle cette nuit, tu travailles où demain ? 🔥

Sérieusement, il y a un petit outil pour trouver la bonne solution selon le délai :
{lien}

Pose la question à ton patron, juste pour voir 😄`,
  },
  "haute-disponibilite": {
    hook: ["Deux serveurs identiques.", "Une seule prise."], ask: "Où est l’erreur ?", cta: "Débrancher des disques",
    scene: { items: [it("server", 90, "Serveur 1", { state: "off" }), it("server2", 165, "Serveur 2", { state: "off" }), it("battery", 250, "Même prise", { state: "bad" }), who("admin", 325, "Les deux ?!", { flip: true })], wires: [{ from: "server", to: "battery", tone: "bad" }, { from: "server2", to: "battery", tone: "bad" }] },
    linkedin: `Deux serveurs identiques. « Si l’un tombe, l’autre prend le relais. »

Sauf s’ils partagent la même prise, le même commutateur, la même baie de disques… ou le même bogue.

Pour trouver un point unique de défaillance, on suit toute la chaîne.

Même logique pour les disques :
• RAID 0 va plus vite, mais un disque perdu et tout est perdu ;
• RAID 5 supporte une panne ;
• RAID 6 en supporte deux, quels que soient les disques.

Et aucun RAID ne remplace une sauvegarde : un fichier effacé l’est sur tous les disques à la fois.

👉 Débranchez des disques et voyez jusqu’où le service tient : {lien}

Quelle dépendance partagée avez-vous découverte trop tard ?

#CISSP #Cybersécurité #HauteDisponibilité`,
    facebook: `Vous avez deux lampes de poche au cas où. Super ! Mais les deux utilisent les mêmes piles… vides. 🔦

En informatique, on fait souvent la même erreur : deux serveurs « de secours » branchés sur la même prise.

Amusez-vous à débrancher des disques pour voir à quel moment tout s’arrête. C’est gratuit et sans compte.

👉 {lien}`,
    x: `Deux serveurs redondants. Une seule prise.

Ce n’est pas de la redondance, c’est de l’optimisme.

RAID 0, 1, 5, 6 ou 10 : débranchez des disques et voyez qui tient 👇
{lien}
#CISSP #RAID`,
    whatsapp: `Deux serveurs de secours branchés sur la même multiprise 😂 Tu vois le problème ?

Ici, tu peux débrancher des disques pour voir quand tout s’écroule :
{lien}

Dis-moi combien tu en as retiré avant la catastrophe !`,
  },
  "mesures-panne": {
    hook: ["Un million d’heures.", "Soit 114 ans ?"], ask: "Ce disque vivra-t-il si longtemps ?", cta: "Régler les pannes",
    scene: { items: [it("disk", 85, "Tout neuf"), who("admin", 165, "114 ans ?"), it("disk2", 250, "An 1", { state: "bad" }), it("disk3", 325, "An 2", { state: "bad" }), it("chart", 300, undefined, { y: 125, state: "4" })] },
    linkedin: `« MTBF : 1 000 000 heures. » Ce disque vivra donc 114 ans ?

Non. C’est une moyenne sur un grand parc, pendant sa vie normale. Avec 1 000 disques allumés jour et nuit, attendez environ 9 pannes par an.

Trois sigles à ne plus mélanger :
• MTBF : le temps moyen entre deux pannes ;
• MTTR : le temps moyen pour réparer ;
• MTTF : la durée de vie moyenne de ce que l’on remplace au lieu de le réparer.

Le conseil qui fait gagner de l’argent : réduire le MTTR de moitié donne la même disponibilité que doubler le MTBF. Et c’est souvent moins cher.

👉 Réglez les pannes et les réparations, et lisez la disponibilité obtenue : {lien}

Connaissez-vous votre vrai temps de réparation, détection comprise ?

#CISSP #Cybersécurité #Disponibilité`,
    facebook: `Sur la boîte d’un disque dur, on lit : « 1 million d’heures sans panne ». Ça fait 114 ans ! Vous y croyez ? 😄

Le chiffre n’est pas faux, mais il ne veut pas dire ce qu’on pense.

Bougez deux curseurs et vous comprendrez en une minute. C’est gratuit et sans compte.

👉 {lien}

Le plus vieux disque dur chez vous, il a quel âge ?`,
    x: `« MTBF : 1 million d’heures. » 114 ans de vie ?

Non. Avec 1 000 disques, comptez environ 9 pannes par an.

Et réparer 2 fois plus vite vaut autant que tomber en panne 2 fois moins 👇
{lien}
#CISSP`,
    whatsapp: `Un disque dur annoncé pour un million d’heures, ça fait 114 ans. Tu y crois ? 😏

L’explication tient en deux curseurs :
{lien}

Je t’ai eu ou pas ?`,
  },
  "plan-reprise": {
    hook: ["L’eau monte", "dans la salle serveurs."], ask: "Quel service redémarre en premier ?", cta: "Ouvrir le plan de reprise",
    scene: { items: [who("oumar", 80, "Sortez tous !"), it("book", 145, "Le plan"), it("server", 220, "Vital", { state: "bad" }), it("server2", 275, "Utile", { state: "bad" }), it("siren", 220, undefined, { y: 95, state: "on" }), it("building", 330, "Secours", { size: 0.9 })] },
    linkedin: `L’eau monte dans la salle des serveurs. Qui appelle-t-on ? Qui décide ? Que redémarre-t-on d’abord ?

Si la réponse se cherche ce jour-là, il est trop tard.

Un détail que beaucoup découvrent en préparant le CISSP :
• à l’aller, vers le site de secours : le plus critique d’abord ;
• au retour, vers le site réparé : le moins critique d’abord.

Pourquoi ? Le site réparé n’a pas encore fait ses preuves. On l’essaie avec ce dont l’arrêt coûte le moins.

Et avant tout cela : les personnes. Les machines attendront.

👉 Suivez une reprise en sept étapes, de l’alarme au retour : {lien}

Votre plan existe-t-il aussi sur papier ?

#CISSP #Cybersécurité #PlanDeReprise`,
    facebook: `La salle informatique est inondée. 🌊 On fait quoi, dans quel ordre ?

A. On sauve les serveurs
B. On met les gens à l’abri
C. On appelle les clients

Répondez en commentaire, puis suivez la reprise en sept étapes animées. Il y a une surprise au moment de revenir ! C’est gratuit et sans compte.

👉 {lien}`,
    x: `Vers le site de secours : le plus critique d’abord.
Au retour : le moins critique d’abord.

Pourquoi l’inverse ? Le site réparé n’a pas encore fait ses preuves.

La reprise en 7 étapes 👇
{lien}
#CISSP #DRP`,
    whatsapp: `Si la salle des serveurs est inondée, tu redémarres quoi en premier ailleurs ? Et au retour ? 🌊

Le piège est dans le retour, regarde :
{lien}

Tu l’avais vu venir ?`,
  },
  "tests-reprise": {
    hook: ["Votre plan est parfait.", "Sur le papier."], ask: "L’avez-vous déjà essayé ?", cta: "Reconnaître les 5 essais",
    scene: { items: [who("oumar", 80, "On l’essaie ?"), it("book", 155, "Le plan", { state: "ok" }), it("server", 235, "Principal", { state: "ok" }), it("server2", 320, "Secours", { state: "off" })], wires: [{ from: "book", to: "server" }, { from: "server", to: "server2" }] },
    linkedin: `Un plan de reprise jamais essayé est une hypothèse.

Il existe cinq façons de l’éprouver, de la plus douce à la plus risquée :
1. le lire ensemble
2. le dérouler autour d’une table
3. simuler un scénario
4. démarrer le secours en parallèle
5. arrêter vraiment le site principal

Pour savoir si les systèmes démarrent au secours sans arrêter la production, choisissez l’essai en parallèle.

Et un essai où quelque chose échoue n’est pas raté : le défaut est apparu un jour choisi. L’essai raté est celui dont personne ne corrige les constats.

👉 Sept situations : saurez-vous reconnaître chaque essai ? {lien}

Jusqu’à quel niveau êtes-vous allé cette année ?

#CISSP #Cybersécurité #PlanDeReprise`,
    facebook: `Tout le monde a fait un exercice incendie à l’école. Mais votre entreprise a-t-elle déjà fait un exercice « panne générale » ? 🧯

Il y a cinq façons de s’entraîner, de la simple lecture jusqu’à tout couper pour de vrai !

Testez-vous : sept situations, à vous de reconnaître l’exercice. C’est gratuit et sans compte.

👉 {lien}

Votre score en commentaire ?`,
    x: `Lecture, sur table, simulation, parallèle, interruption complète.

5 façons d’essayer un plan de reprise. Une seule arrête vraiment la production.

7 situations : les reconnaissez-vous toutes ? 👇
{lien}
#CISSP #DRP`,
    whatsapp: `Mini quiz 🎯 Sept situations, cinq types d’exercices. Il faut reconnaître chacun d’eux.

C’est rapide, gratuit et sans compte :
{lien}

Envoie-moi ton score, je t’attends au tournant !`,
  },
  "exercices-continuite": {
    hook: ["Mardi, 9 h.", "« Ceci est un exercice. »"], ask: "Qui sait encore quoi faire ?", cta: "Dérouler l’exercice",
    scene: { items: [who("nadege", 75, "Qui décide ?"), it("clock", 195, "9 h 00", { y: 90, state: "9" }), who("idriss", 195), it("laptop", 260, "Bloqué", { state: "bad" }), who("samuel", 335, undefined, { flip: true }), it("sheet", 298, undefined, { y: 125, state: "2", size: 0.7 })] },
    linkedin: `Mardi, 9 h. « EXERCICE : les remboursements sont bloqués. »

Autour de la table, le métier, la direction et le prestataire. Première surprise : le suppléant de la directrice n’a pas les numéros d’urgence.

C’est exactement pour cela que l’on s’exerce.

La continuité n’est pas l’affaire de l’informatique seule. Il faut aussi des gens, des locaux, des fournisseurs, et une façon de travailler sans écran.

Pour qu’un exercice serve :
• des objectifs écrits avant, vérifiables après ;
• un bilan à chaud avec les joueurs, puis un bilan à froid ;
• un responsable et une date pour chaque constat.

👉 Déroulez l’exercice, message par message : {lien}

Votre dernier exercice a-t-il réuni les métiers ?

#CISSP #Cybersécurité #ContinuitéDActivité`,
    facebook: `Imaginez : ce matin, plus aucun ordinateur ne marche au travail. Vous savez quoi faire ? 🖥️❌

Qui prévenir, comment servir les clients, où trouver les numéros de téléphone…

Cette page déroule un vrai exercice, message par message. C’est gratuit et sans compte.

👉 {lien}

Vous tiendriez combien de temps sans ordinateur ? Dites-le en commentaire.`,
    x: `« EXERCICE : les remboursements sont bloqués. »

Et là, surprise : le suppléant n’a pas les numéros d’urgence.

Mieux vaut le découvrir un mardi choisi. L’exercice, message par message 👇
{lien}
#CISSP #PCA`,
    whatsapp: `Si tous les ordinateurs s’arrêtent demain au boulot, tu sais qui appeler ? Et tu as son numéro ailleurs que dans l’ordi ? 📵

Regarde comment on s’entraîne à ça :
{lien}

Alors, prêt ou pas prêt ?`,
  },
  "perimetre-physique": {
    hook: ["2,4 m de clôture.", "Et toute la nuit."], ask: "Le garde arrivera-t-il à temps ?", cta: "Arriver avant l’intrus",
    scene: { items: [who("thief", 75, "J’ai le temps"), it("fence", 160, "2,4 m", { size: 1.2 }), it("lamp", 220, undefined, { state: "off" }), it("vault", 325, "Entrepôt"), it("clock", 325, "Cinq minutes", { y: 95, state: "5" })] },
    linkedin: `Un entrepôt, une clôture de 2,4 m, une équipe de garde à cinq minutes. Bien protégé ?

Non : rien ne prévient les gardes. L’intrus a toute la nuit.

Une barrière n’arrête pas, elle retarde. Et ce retard ne compte qu’à partir du moment où quelqu’un est alerté.

La première amélioration n’est donc pas une clôture plus haute. C’est un capteur.

La formule à garder en tête : détecter tôt, retarder assez, arriver à temps.

👉 Placez le capteur, réglez le trajet du garde et essayez d’arriver avant l’intrus : {lien}

Une caméra que personne ne regarde enregistre. Combien en avez-vous ?

#CISSP #Cybersécurité #SécuritéPhysique`,
    facebook: `Une très haute clôture autour de l’entrepôt. Le voleur est-il arrêté ? 🧗

Non, il est seulement ralenti ! Si personne n’est prévenu, il a toute la nuit devant lui.

Dans ce petit jeu, placez l’alarme au bon endroit pour que le garde arrive à temps. À quelques secondes près !

👉 Jouer, c’est gratuit et sans compte : {lien}

Le garde est-il arrivé avant le voleur ?`,
    x: `Clôture de 2,4 m. Garde à 5 minutes. Aucun capteur.

L’intrus a toute la nuit.

Une barrière n’arrête pas, elle retarde. Encore faut-il être prévenu. Arrivez avant lui 👇
{lien}
#CISSP`,
    whatsapp: `Petit jeu 🏃 Tu places l’alarme, tu règles le trajet du garde, et tu essaies d’arriver avant le voleur.

Au premier essai, il manque dix secondes !
{lien}

Dis-moi comment tu l’as attrapé !`,
  },
  "controles-interieurs": {
    hook: ["« Bonjour, je viens", "pour l’ascenseur. »"], ask: "Vous le laissez monter seul ?", cta: "Voir la visite en animation",
    scene: { items: [who("visitor", 80, "L’ascenseur ?"), it("desk", 205, "Accueil"), who("sena", 205, undefined, { y: 168 }), it("card", 265, undefined, { y: 130, state: "bad" }), it("door", 320, "Ascenseur")] },
    linkedin: `« Bonjour, je viens réparer l’ascenseur. »

Une caisse à outils, un sourire, et la moitié des immeubles s’ouvrent.

Un badge visiteur dit qui est la personne. Il ne dit pas ce qu’elle fait. Une visite bien tenue, c’est :
• une identité vérifiée et une visite annoncée ;
• un nom au registre, un badge visible et daté ;
• quelqu’un de la maison qui l’accompagne jusqu’à la sortie ;
• un badge rendu.

Autre piège : le passe qui ouvre tout l’étage a disparu. On ne désactive pas une clé en métal, on change les serrures qu’elle ouvre.

👉 La visite, le passe perdu et les deux détecteurs, en animation : {lien}

Chez vous, qui oserait demander « vous cherchez quelqu’un ? »

#CISSP #Cybersécurité #SécuritéPhysique`,
    facebook: `« Bonjour, je viens réparer l’ascenseur. » Il a une caisse à outils et un grand sourire. 🧰

Vous le laissez monter seul ?
A. Oui, il a l’air sérieux
B. Non, je vérifie et quelqu’un l’accompagne
C. Je lui prête mon badge, je suis pressé

Votre réponse en commentaire ! Puis regardez la bonne méthode en animation : gratuit et sans compte.

👉 {lien}`,
    x: `« Je viens pour l’ascenseur. »

Un sourire, une caisse à outils, et la porte s’ouvre.

Un badge dit qui il est, pas ce qu’il fait. La visite bien tenue, en animation 👇
{lien}
#CISSP`,
    whatsapp: `Un inconnu arrive à l’accueil : « je viens pour l’ascenseur ». Tu le laisses monter seul ? 🛗

La bonne méthode en animation :
{lien}

Avoue, tu lui aurais tenu la porte 😄`,
  },
  "securite-personnes": {
    hook: ["L’alarme sonne.", "Plus que dix minutes."], ask: "Finir la restauration ou sortir ?", cta: "Voir l’évacuation",
    scene: { items: [it("siren", 95, undefined, { y: 90, state: "on" }), who("admin", 90, undefined), it("server", 160, "Restauration"), it("flame", 215, undefined, { size: 1.2 }), who("guard", 270, "On sort !", { flip: true }), it("door", 335, "Sortie", { state: "open" })] },
    linkedin: `L’alarme incendie sonne. Il reste dix minutes pour finir la restauration d’un serveur critique.

On fait quoi ? On sort. Tout de suite.

Pas « dans deux minutes ». Pas « après avoir vérifié si c’est un exercice ». La vie passe avant la disponibilité, même celle d’un serveur critique.

C’est aussi un réflexe d’examen : dès qu’une personne risque un dommage, la réponse qui la protège passe en premier.

Une bonne évacuation : un guide devant, un serre-file derrière, un point de rassemblement, un appel. Et personne ne remonte.

👉 Suivez l’évacuation, puis un voyage qui tourne mal, en animation : {lien}

Savez-vous qui est le serre-file de votre étage ?

#CISSP #Cybersécurité #SécuritéDesPersonnes`,
    facebook: `L’alarme incendie sonne au bureau. Vous faites quoi en premier ? 🚨

A. Je prends mon ordinateur
B. Je termine mon courriel
C. Je sors tout de suite

La réponse semble évidente… mais dans la vraie vie, beaucoup de gens hésitent !

Regardez l’animation et partagez-la avec vos collègues : c’est gratuit et sans compte.

👉 {lien}`,
    x: `L’alarme sonne. Il reste 10 minutes pour finir de restaurer un serveur critique.

On sort. Maintenant.

La vie avant la disponibilité : le réflexe à garder, à l’examen comme au bureau 👇
{lien}
#CISSP`,
    whatsapp: `L’alarme incendie sonne et tu n’as pas fini un truc important. Tu restes deux minutes de plus ou tu sors ? 🚨

Regarde la petite animation :
{lien}

Et fais-la suivre à tes collègues, ça peut servir pour de vrai.`,
  },
};

/** The page of the whole floor. */
export const FLOOR_SHARE: Share = {
  hook: ["Une alerte sonne.", "Qui fait quoi ?"], ask: "La salle de veille, en animations.", cta: "Visiter le domaine 7",
  scene: { items: [who("oumar", 75, "On a quelque chose"), it("screen", 165, undefined, { state: "bad" }), it("screen2", 245), it("siren", 250, undefined, { y: 90, state: "on" }), who("nadege", 315, undefined, { flip: true })] },
  linkedin: `Une alerte sonne dans la salle de veille. Est-ce une vraie attaque ? Qui appelle-t-on ? Que faut-il garder comme preuve ?

Le domaine 7 du CISSP, les opérations de sécurité, raconte ce qui se passe après la théorie :
• surveiller sans se noyer dans les alertes ;
• répondre à un incident sans effacer les preuves ;
• changer un système sans le casser ;
• repartir après un sinistre.

Chaque notion est une petite scène à regarder ou à manipuler, avec un piège classique et une question pour s’entraîner. C’est gratuit et sans compte.

👉 Entrez dans la salle de veille : {lien}

Quelle notion vous a donné le plus de mal ?

#CISSP #Cybersécurité #SOC`,
  facebook: `Vous êtes-vous déjà demandé ce qui se passe dans une entreprise quand elle est attaquée par des pirates ? 🖥️

Entrez dans la salle de veille : on y surveille, on enquête, on répare. Tout est expliqué avec des petites scènes animées, sans jargon inutile.

C’est gratuit et sans compte.

👉 Commencer la visite : {lien}

Dites-nous en commentaire la scène que vous avez préférée !`,
  x: `Surveiller, enquêter, répondre, réparer, repartir.

Tout le domaine 7 du CISSP, en petites scènes à regarder ou à manipuler. Gratuit, sans compte 👇
{lien}
#CISSP #SOC #Cybersécurité`,
  whatsapp: `Tu prépares le CISSP, ou tu es juste curieux de savoir ce qui se passe quand une entreprise est attaquée ? 🕵️

Tout est en petites scènes animées, gratuites et sans compte :
{lien}

Commence par « Répondre à un incident » et dis-moi ce que tu en penses !`,
};
