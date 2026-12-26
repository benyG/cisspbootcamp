import { it, who } from "./scene";
import type { Share } from "./types";

/** Domain 7, the wall of screens and the trap cupboard. */
export const SHARES: Record<string, Share> = {
  "journaux-centralises": {
    hook: ["Il a effacé", "ses propres traces."], ask: "Comment le prouver quand même ?", cta: "Suivre la trace",
    scene: { items: [who("thief", 75, "Rien vu, rien fait"), it("server", 170, "Serveur", { state: "bad" }), it("screen", 300, "Collecteur", { state: "bad" })], wires: [{ from: "server", to: "screen", tone: "ok" }] },
    linkedin: `Un administrateur efface les journaux du serveur qu’il gère. L’enquête est-elle terminée ?

Pas si chaque ligne était déjà partie ailleurs.

Trois conditions pour que des journaux servent vraiment de preuve :
• une copie envoyée en direct vers un collecteur administré par quelqu’un d’autre ;
• une heure commune à toutes les machines, sinon impossible de remettre les faits dans l’ordre ;
• une durée de conservation décidée d’avance.

Et un journal que personne n’exploite ne détecte rien.

👉 Déréglez une seule horloge et voyez l’enquête accuser la mauvaise personne : {lien}

Chez vous, qui peut modifier les journaux de l’administrateur ?

#CISSP #Cybersécurité #Journalisation`,
    facebook: `Quelqu’un fait une bêtise sur un ordinateur, puis efface l’historique. Peut-on encore savoir ce qui s’est passé ? 🕵️

Oui, si une copie était déjà partie ailleurs, comme une caméra qui enregistre dans un autre bâtiment.

Essayez vous-même : il suffit de dérégler une horloge pour accuser la mauvaise personne ! C’est gratuit et sans compte.

👉 Mener l’enquête : {lien}`,
    x: `Un administrateur efface ses journaux. Fin de l’enquête ?

Non, si une copie part en direct vers un collecteur qu’il ne gère pas.

Déréglez une horloge et regardez l’enquête se tromper de coupable 👇
{lien}
#CISSP`,
    whatsapp: `Si quelqu’un efface toutes ses traces sur un serveur, on fait comment pour le retrouver ? 🤔

J’ai trouvé une page qui le montre très bien, on peut même dérégler l’horloge pour fausser l’enquête :
{lien}

Tu me diras qui tu aurais accusé !`,
  },
  siem: {
    hook: ["9 h 02 au siège.", "9 h 20 à l’étranger."], ask: "Même compte. Où est l’erreur ?", cta: "Régler l’alerte vous-même",
    scene: { items: [it("building", 80, "Siège"), it("clock", 80, undefined, { y: 100, state: "9" }), it("account", 200, "Même compte", { y: 100, state: "bad" }), it("building2", 320, "Très loin", { state: "bad" }), it("clock2", 320, undefined, { y: 100, state: "9" }), who("oumar", 200)], wires: [{ from: "building", to: "account", tone: "bad" }, { from: "building2", to: "account", tone: "bad" }] },
    linkedin: `9 h 02 : un compte ouvre une session au siège.
9 h 20 : le même compte se connecte depuis un pays lointain.

Pris séparément, chaque journal est normal. C’est l’écart entre les deux qui raconte l’incident.

Voilà le vrai travail d’un SIEM : rapprocher des événements qui partagent un compte, une machine ou une adresse.

Mais tout est dans le réglage. Trop sensible, la règle épuise l’équipe. Trop sourde, elle rate l’attaque.

👉 Réglez la règle et essayez de trouver les trois attaques : {lien}

Combien d’alertes votre équipe ignore-t-elle chaque semaine ?

#CISSP #Cybersécurité #SIEM`,
    facebook: `À 9 h 02, une personne se connecte au bureau. À 9 h 20, la même personne se connecte depuis l’autre bout du monde. ✈️

Bizarre, non ? Pourtant, chaque connexion prise seule paraît normale.

À vous de jouer : réglez l’alarme pour attraper les trois attaques, sans réveiller tout le monde pour rien.

👉 Jouer, c’est gratuit et sans compte : {lien}

Dites-nous en commentaire combien vous en avez trouvé !`,
    x: `9 h 02 : connexion au siège.
9 h 20 : même compte, autre bout du monde.

Chaque journal, seul, est normal. Les deux ensemble, non.

Trouvez les 3 attaques en réglant la règle 👇
{lien}
#CISSP #SIEM`,
    whatsapp: `Petit défi 😄 Tu dois régler une alarme pour attraper trois pirates sans déclencher de fausse alerte.

C’est ici, gratuit et sans compte :
{lien}

Envoie-moi ton score !`,
  },
  soar: {
    hook: ["Le robot est prêt", "à couper le serveur."], ask: "Vous dites oui ?", cta: "Voir où l’humain décide",
    scene: { items: [it("robot", 85, undefined, { size: 1.3 }), it("server", 200, "Service vital"), who("oumar", 310, "Attends !", { flip: true }), it("siren", 200, undefined, { y: 100, state: "on" })], wires: [{ from: "robot", to: "server", tone: "bad" }] },
    linkedin: `Faut-il laisser un robot couper un serveur tout seul, à 3 h du matin ?

Automatiser la réponse fait gagner un temps précieux. Mais un scénario lancé sur une fausse alerte coupe un vrai service, à la vitesse de la machine.

La bonne question n’est pas « que peut-on automatiser ? », mais « que se passe-t-il si l’alerte est fausse ? »

• Lire, réunir des faits, ranger : la machine peut enchaîner.
• Arrêter un service vital : une personne donne son accord.

On commence par ce qui est fréquent, sûr et réversible.

👉 Suivez une alerte de bout en bout et repérez le moment où l’humain décide : {lien}

Quelle action ne laisseriez-vous jamais à un robot ?

#CISSP #Cybersécurité #SOAR`,
    facebook: `Un robot surveille les ordinateurs de l’entreprise. Il croit voir une attaque et propose de tout couper. 🤖

Vous faites quoi ?
A. Je le laisse faire, il est rapide
B. Je veux qu’il me demande d’abord
C. Je débranche le robot

Votre réponse en commentaire, puis regardez l’animation : c’est gratuit et sans compte.

👉 {lien}`,
    x: `Un robot peut répondre à une attaque en une minute.

Il peut aussi couper un vrai service sur une fausse alerte. En une minute.

Où placer l’accord humain ? La réponse en animation 👇
{lien}
#CISSP #SOAR`,
    whatsapp: `Question du jour : tu laisserais un robot couper les serveurs de ta boîte sans te demander ? 🤖

L’animation montre où il doit s’arrêter et attendre :
{lien}

Tu l’aurais arrêté au même endroit ?`,
  },
  "filtrage-sortant": {
    hook: ["La porte est gardée.", "Pour entrer."], ask: "Et pour sortir, qui regarde ?", cta: "Fermer les cinq sorties",
    scene: { items: [it("server", 80, "Dossiers", { state: "bad" }), it("envelope", 150, undefined, { y: 110, state: "bad" }), it("wall", 215, "Pare-feu"), it("envelope2", 260, undefined, { y: 110, state: "bad" }), who("thief", 325, "Merci !", { flip: true })], wires: [{ from: "server", to: "envelope", tone: "bad" }, { from: "envelope", to: "envelope2", tone: "bad" }] },
    linkedin: `« Le pare-feu bloque les entrées, donc rien ne peut être volé. »

C’est oublier que le programme malveillant est déjà à l’intérieur. C’est lui qui ouvre la connexion, de l’intérieur vers l’extérieur. Un pare-feu qui laisse tout sortir le laisse passer.

Trois habitudes utiles :
• fermer les sorties par défaut et n’ouvrir que ce qui sert ;
• faire passer toutes les questions DNS par le résolveur de la maison ;
• surveiller la destination, le volume et l’heure, pas seulement le contenu.

👉 Posez des contrôles et comptez les sorties encore ouvertes : {lien}

Savez-vous ce qui sort de votre réseau la nuit ?

#CISSP #Cybersécurité #SécuritéRéseau`,
    facebook: `On met de bonnes serrures pour empêcher les voleurs d’entrer. Mais qui regarde ce qui sort ? 📦

En informatique, c’est pareil : une fois à l’intérieur, un programme malveillant peut envoyer vos fichiers dehors, petit à petit.

Il y a cinq sorties à fermer. Saurez-vous les trouver toutes ? C’est gratuit et sans compte.

👉 Relever le défi : {lien}`,
    x: `Votre pare-feu bloque ce qui entre.

Le voleur, lui, est déjà dedans. Et il sort par la grande porte.

5 chemins de sortie. Combien en fermez-vous ? 👇
{lien}
#CISSP #Cybersécurité`,
    whatsapp: `Tout le monde surveille ce qui entre dans un réseau. Presque personne ne regarde ce qui en sort 👀

Il y a un petit exercice où tu dois fermer les cinq sorties :
{lien}

Tu en as fermé combien ?`,
  },
  "renseignement-menaces": {
    hook: ["Vous bloquez.", "Il revient demain."], ask: "Que surveiller pour le gêner vraiment ?", cta: "Laisser revenir l’attaquant",
    scene: { items: [who("oumar", 70, "Bloqué !"), it("shield", 135), it("bug", 205, "Hier", { state: "off" }), it("bug2", 270, "Ce matin"), who("thief", 335, "Me revoilà", { flip: true })] },
    linkedin: `Lundi, vous bloquez l’empreinte d’un programme malveillant.
Mardi, le même groupe revient avec un fichier recompilé.

Une empreinte ou une adresse se change en quelques minutes. Une façon de travailler, beaucoup moins vite : il faut apprendre, tester, se réorganiser.

C’est l’idée de la pyramide de la douleur : plus vous surveillez haut, plus l’attaquant doit faire d’efforts pour revenir.

Le renseignement utile n’est pas la plus longue liste. C’est celui qui change une décision chez vous.

👉 Choisissez quoi surveiller, puis laissez-le revenir six fois : {lien}

Vos flux d’indicateurs ont-ils déjà changé une décision ?

#CISSP #Cybersécurité #ThreatIntelligence`,
    facebook: `Imaginez un cambrioleur dont vous connaissez la plaque de voiture. Le lendemain, il change de voiture. 🚗

Alors, que faut-il retenir de lui ?
A. Sa voiture
B. Son adresse
C. Sa façon de travailler

Votre réponse en commentaire ! Puis vérifiez avec ce petit jeu, gratuit et sans compte.

👉 {lien}`,
    x: `Bloquer une empreinte : il la change en quelques minutes.

Repérer sa méthode : il doit tout réapprendre.

Choisissez quoi surveiller et laissez-le revenir 6 fois 👇
{lien}
#CISSP #ThreatIntel`,
    whatsapp: `Tu bloques un pirate, et il revient le lendemain avec un autre fichier. Tu surveilles quoi pour l’embêter vraiment ? 😏

Le jeu est ici, gratuit et sans compte :
{lien}

Moi, je veux savoir combien de fois tu l’as repéré sur six !`,
  },
  "comportement-ueba": {
    hook: ["40 dossiers par jour.", "Ce mardi, 600."], ask: "Elle en a le droit. Faut-il enquêter ?", cta: "Tromper le détecteur",
    scene: { items: [who("awa", 75), it("folder", 130, "Hier"), it("folder2", 220, undefined, { y: 100, state: "bad" }), it("folder3", 272, undefined, { y: 100, state: "bad" }), it("folder4", 220, undefined, { y: 150, state: "bad" }), it("folder5", 272, undefined, { y: 150, state: "bad" }), it("folder6", 246, "Mardi", { state: "bad" }), who("oumar", 335, undefined, { flip: true })] },
    linkedin: `Elle ouvre une quarantaine de dossiers par jour. Un mardi, son compte en ouvre six cents.

Elle en a le droit. Aucune règle ne sonne. Et pourtant, quelque chose a changé.

L’analyse comportementale compare chacun à ses propres habitudes. Deux pièges à connaître :
• une anomalie n’est pas une attaque : une clôture comptable en produit aussi ;
• une référence qui réapprend chaque nuit peut finir par apprendre l’attaque.

Un voleur patient, qui en prend un peu plus chaque jour, peut ne jamais être vu.

👉 Apprenez une habitude au détecteur, puis essayez de le tromper : {lien}

Accepteriez-vous d’être alerté sur un comportement permis ?

#CISSP #Cybersécurité #UEBA`,
    facebook: `Votre banque vous appelle quand un achat ne vous ressemble pas. En entreprise, on peut faire la même chose avec les fichiers. 📁

Une personne ouvre 40 dossiers par jour. Un mardi, 600. Vol ou simple grosse journée ?

Dites-nous ce que vous en pensez, puis essayez de tromper le détecteur : c’est gratuit et sans compte.

👉 {lien}`,
    x: `40 dossiers par jour. Un mardi, 600.

Elle en a le droit, aucune règle ne sonne. Faut-il enquêter ?

Et si le voleur en prend un peu plus chaque jour ? Trompez le détecteur 👇
{lien}
#CISSP`,
    whatsapp: `Une collègue ouvre 40 dossiers par jour, et d’un coup 600. Tu t’inquiètes ou pas ? 🤨

Le plus drôle : on peut essayer de tromper le détecteur sans se faire prendre.
{lien}

Dis-moi si tu y arrives !`,
  },
  "ids-ips": {
    hook: ["Détecteur fiable à 99 %.", "Alertes fausses à 99 %."], ask: "Comment est-ce possible ?", cta: "Refaire le calcul",
    scene: { items: [who("oumar", 80, "Encore une ?"), it("screen", 185, "99 % fiable", { state: "bad" }), it("siren", 270, undefined, { y: 95, state: "on" }), it("siren2", 325, undefined, { y: 95, state: "on" }), it("siren3", 270, undefined, { y: 145, state: "on" }), it("siren4", 325, undefined, { y: 145, state: "on" }), it("bug", 298, "La vraie")] },
    linkedin: `Votre détecteur reconnaît 99 % des attaques et ne se trompe que sur 1 % du trafic normal. Excellent ?

Faisons le calcul sur une journée : 100 attaques, 1 000 000 d’événements normaux.
• Vraies alertes : 99
• Fausses alertes : 10 000

Résultat : environ une alerte sur cent est vraie.

Le problème n’est pas le détecteur. Les attaques sont rares, et le trafic normal est immense.

C’est aussi pour cela qu’on réfléchit avant de bloquer automatiquement : une fausse alerte devient alors une vraie coupure.

👉 Refaites le calcul avec vos propres chiffres : {lien}

Combien d’alertes par jour votre équipe peut-elle vraiment lire ?

#CISSP #Cybersécurité #IDS`,
    facebook: `Une alarme fiable à 99 %, ça vous paraît bien ? 🚨

Attention : si les vrais voleurs sont très rares, presque toutes ses alertes peuvent être fausses !

Ça semble impossible, et pourtant le calcul est tout simple. Bougez les curseurs et voyez par vous-même : c’est gratuit et sans compte.

👉 {lien}

Vous aviez deviné ? Dites-le en commentaire.`,
    x: `Détecteur : 99 % des attaques reconnues, 1 % d’erreur.

100 attaques, 1 million d’événements normaux.
→ 99 vraies alertes
→ 10 000 fausses

Refaites le calcul 👇
{lien}
#CISSP #IDS`,
    whatsapp: `Devinette 🧠 Une alarme fiable à 99 % sonne. Quelle est la chance que ce soit un vrai voleur ?

La réponse va te surprendre, avec le calcul à refaire toi-même :
{lien}

Donne-moi ta réponse AVANT de cliquer !`,
  },
  "edr-xdr": {
    hook: ["Un seul poste touché.", "Minuit passé."], ask: "Éteindre, réinstaller ou isoler ?", cta: "Voir l’enquête en animation",
    scene: { items: [who("oumar", 75, "Je l’isole d’ici"), it("screen", 165, "Console"), it("shield", 255, undefined, { y: 130 }), it("desk", 305, "Poste touché", { size: 0.9 }), it("laptop", 305, undefined, { y: 163, state: "bad" })], wires: [{ from: "screen", to: "laptop", tone: "ok" }] },
    linkedin: `Un document ouvert, un programme inconnu qui se lance, une adresse étrangère contactée. Un seul poste est touché.

Quelle est la première action ?
• Réinstaller efface les preuves.
• Attendre laisse le programme travailler.
• Isoler contient au plus près, sans perdre la mémoire du poste.

C’est ce que permet un EDR : la machine perd le réseau, mais garde le lien avec sa console. Le XDR étend la même idée au courriel, au réseau, au cloud et aux identités.

Un rappel utile : un parc couvert à 90 % laisse à l’intrus les 10 % restants.

👉 Suivez l’enquête en animation, y compris sur la machine oubliée : {lien}

Connaissez-vous les machines sans agent chez vous ?

#CISSP #Cybersécurité #EDR`,
    facebook: `Votre ordinateur de bureau se comporte bizarrement après l’ouverture d’une pièce jointe. 📎

Le bon réflexe du service informatique ?
A. Tout effacer et réinstaller
B. Le couper du réseau, mais le laisser allumé
C. Attendre de voir

Répondez en commentaire, puis regardez la petite animation : c’est gratuit et sans compte.

👉 {lien}`,
    x: `Un poste contacte une adresse inconnue.

Réinstaller ? Les preuves disparaissent.
Attendre ? Le programme travaille.
Isoler ? Contenu, et la mémoire reste.

L’enquête en animation 👇
{lien}
#CISSP #EDR`,
    whatsapp: `Un ordinateur du bureau vient d’attraper quelque chose. Tu l’éteins, tu le réinstalles ou tu l’isoles ? 💻

La réponse en animation, gratuite et sans compte :
{lien}

Dis-moi ce que tu aurais fait !`,
  },
  "pots-de-miel": {
    hook: ["« Salaires de la direction »", "Ce dossier est un piège."], ask: "Qui va l’ouvrir ?", cta: "Voir le piège se refermer",
    scene: { items: [who("thief", 85, "Intéressant…"), it("folder", 175, "Salaires", { size: 1.4 }), it("siren", 260, undefined, { y: 105, state: "on" }), who("oumar", 320, undefined, { flip: true })], wires: [{ from: "folder", to: "siren", tone: "bad" }] },
    linkedin: `Dans un coin du réseau dort un dossier « Salaires de la direction ».

Il est faux. Personne n’en a besoin. La nuit où quelqu’un l’ouvre, une alerte part.

C’est toute la force d’un leurre : comme personne n’a de raison d’y toucher, ses fausses alertes sont rares.

Trois règles avant de poser le vôtre :
• il est isolé et ne contient aucune vraie donnée ;
• il attend en silence : pousser quelqu’un à agir, c’est de la provocation ;
• le juriste valide avant la pose, pas après.

👉 Regardez le leurre à l’œuvre, et la limite à ne pas franchir : {lien}

Quel faux fichier attirerait le plus de curieux chez vous ?

#CISSP #Cybersécurité #Honeypot`,
    facebook: `Vous trouvez au bureau un dossier nommé « Salaires de la direction ». Vous l’ouvrez ? 😏

Attention, c’est peut-être un piège ! Certaines entreprises laissent traîner de faux fichiers pour repérer les curieux et les pirates.

L’animation montre comment ça marche, et où se trouve la limite à ne pas franchir. C’est gratuit et sans compte.

👉 {lien}

Soyez honnêtes en commentaire : vous l’auriez ouvert ?`,
    x: `Un dossier « Salaires de la direction » traîne sur le réseau.

Il est faux. Celui qui l’ouvre déclenche l’alerte.

Leurre malin ou provocation ? La limite, en animation 👇
{lien}
#CISSP #Honeypot`,
    whatsapp: `Tu tombes sur un dossier « Salaires de la direction » au bureau. Tu l’ouvres ? 😇

Regarde ce qui se passe quand on clique :
{lien}

Allez, avoue !`,
  },
  "bac-a-sable": {
    hook: ["Trois minutes de test.", "Rien d’anormal."], ask: "Le fichier est-il sain pour autant ?", cta: "Entrer dans la chambre d’essai",
    scene: { items: [who("mariam", 80, "Trop sage…"), it("mantrap", 215, "Bac à sable"), it("bug", 215, undefined, { state: "off" }), it("clock", 315, "3 minutes", { y: 120, state: "3" })] },
    linkedin: `Un fichier inconnu passe trois minutes dans un bac à sable. Il ne fait rien d’anormal.
Le lendemain, il chiffre des dossiers sur un poste.

Que s’est-il passé ? L’analyse a observé un comportement, ce jour-là, dans cette machine-là, pendant ce temps-là. Rien de plus.

Certains programmes attendent. D’autres reconnaissent le laboratoire et restent sages : pas de souris qui bouge, des traces de virtualisation.

« Rien vu » ne veut pas dire « sain ». Le poste garde donc ses propres défenses.

👉 Entrez dans la chambre d’essai et voyez le fichier se dévoiler, ou se taire : {lien}

Votre procédure fait-elle la différence entre les deux ?

#CISSP #Cybersécurité #Sandbox`,
    facebook: `Un colis suspect arrive. On l’ouvre dans une pièce blindée, derrière une vitre. Rien ne se passe. Vous le rapportez chez vous ? 📦

Avec les fichiers, c’est pareil : certains virus savent qu’on les observe et font semblant d’être gentils !

Regardez l’animation pour voir comment on les démasque. C’est gratuit et sans compte.

👉 {lien}`,
    x: `Testé 3 minutes en bac à sable : rien.
Le lendemain, il chiffre vos dossiers.

Certains programmes savent qu’on les observe. Et ils attendent.

Voyez-le se taire, puis se trahir 👇
{lien}
#CISSP`,
    whatsapp: `Tu savais que certains virus font semblant d’être gentils quand on les observe ? 🐛

L’animation montre comment on finit par les démasquer :
{lien}

Dis-moi si tu te serais fait avoir !`,
  },
  antimaliciel: {
    hook: ["Antivirus à jour.", "Et pourtant, il passe."], ask: "Quelle protection arrête l’inconnu ?", cta: "Comparer les gardiens",
    scene: { items: [it("bug", 80, "Tout neuf", { size: 1.2 }), who("guard", 175, "Pas sur la liste"), it("sheet", 245, "Autorisés", { state: "3" }), it("laptop", 325, "Borne", { state: "open" })], wires: [{ from: "bug", to: "guard", tone: "bad" }] },
    linkedin: `« Notre antivirus est à jour, nous sommes protégés. »

Il connaît ce qui a déjà été vu, et devine une partie du reste. Un programme tout neuf, ou un outil du système détourné, peut passer.

Il y a trois façons de garder une porte :
• une liste de visages recherchés : la signature ;
• un gardien qui repère les gestes louches : le comportement ;
• une liste d’invités : seuls les programmes autorisés démarrent.

Sur une borne qui ne fait tourner que trois logiciels, la liste d’invités est redoutable : ce qui n’y figure pas ne démarre pas, connu ou non.

👉 Voyez un virus, un ver et un cheval de Troie face à ces gardiens : {lien}

Où pourriez-vous appliquer une liste d’autorisation dès ce mois-ci ?

#CISSP #Cybersécurité #Antimalware`,
    facebook: `Virus, ver, cheval de Troie : vous connaissez la différence ? 🐴

L’un attend qu’on ouvre un fichier, l’autre se déplace tout seul, et le dernier se fait passer pour un ami.

Trois petites animations pour ne plus jamais les confondre. C’est gratuit et sans compte.

👉 {lien}

Lequel vous fait le plus peur ? Dites-le en commentaire.`,
    x: `Antivirus à jour ≠ protégé.

Il connaît ce qui a déjà été vu. Un programme tout neuf peut passer.

La liste d’invités, elle, bloque aussi l’inconnu. Voyez pourquoi 👇
{lien}
#CISSP`,
    whatsapp: `Tu saurais expliquer la différence entre un virus, un ver et un cheval de Troie ? 🐴

Moi, je l’ai enfin comprise avec ces petites animations :
{lien}

Regarde et explique-la-moi en une phrase !`,
  },
  "services-surveillance": {
    hook: ["2 h 40.", "Le prestataire voit l’intrus."], ask: "A-t-il le droit de l’arrêter ?", cta: "Voir ce que dit le contrat",
    scene: { items: [who("visitor", 75, "C’est une attaque"), it("clock", 170, "2 h 40", { y: 85, state: "2.7" }), it("phone", 180, "N° de jour"), it("server", 265, "Dossiers", { state: "bad" }), it("bug", 325)], wires: [{ from: "visitor", to: "server", tone: "bad" }] },
    linkedin: `2 h 40. Votre prestataire de surveillance voit un intrus dans vos dossiers. L’alerte est juste, et vite lue.

Il appelle le numéro prévu au contrat. C’est un numéro de jour.

On délègue la tâche, pas l’obligation de rendre compte. Le prestataire répond de son contrat devant vous. Vous répondez de vos données devant vos clients et devant l’autorité.

Avant de signer, écrivez noir sur blanc :
• qui peut agir, sur quoi, en combien de temps ;
• qui répond la nuit ;
• ce que deviennent les journaux.

👉 Comparez les deux nuits, avec et sans règles écrites : {lien}

Avez-vous déjà appelé votre propre numéro d’urgence, la nuit ?

#CISSP #Cybersécurité #MSSP`,
    facebook: `Il est 2 h 40. La société de surveillance voit un voleur dans vos locaux. Elle appelle le bureau… qui est fermé jusqu’à 8 h. 😬

Payer quelqu’un pour surveiller, c’est bien. Lui dire quoi faire et qui appeler, c’est mieux !

L’animation compare les deux nuits. C’est gratuit et sans compte.

👉 {lien}`,
    x: `2 h 40. Votre prestataire voit l’intrus.
Il appelle le numéro du contrat.
C’est un numéro de jour.

On délègue la tâche, pas la responsabilité.

Les deux nuits, en animation 👇
{lien}
#CISSP`,
    whatsapp: `Imagine : ta société de surveillance voit un pirate à 2 h 40 du matin, et le seul numéro qu’elle a, c’est celui du bureau 🤦

Regarde la différence quand tout est écrit d’avance :
{lien}

Tu sais qui décroche la nuit chez toi ?`,
  },
};
