import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 4, rooms "lignes" and "ondes", on the little theatre. Stage of 400 by 230, floor at 203. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const later = { hidden: true } as const;
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "reseau-a", name, title });

export const PICTURES: Record<string, Illustration> = {
  "modele-osi": widget("couches", "Emballez le message, puis choisissez qui l’ouvre"),
  "adressage-ip": widget("masque", "Déplacez le masque"),
  routage: widget("chemins", "Coupez un lien, regardez le détour"),
  "qualite-service": widget("file", "Remplissez le lien"),
  "wifi-chiffrement": widget("wifi", "Choisissez la protection, puis l’intrus"),
  "ondes-courtes": widget("portee", "Éloignez-vous de l’objet"),

  "poignee-tcp": { kind: "stage", cases: [
    { name: "TCP : rien ne manque", lesson: "TCP préfère arriver complet plutôt qu’à l’heure.",
      items: [person("sena", "sena", 40), thing("l", "laptop", 100), thing("s", "server", 350, FLOOR, { label: "Serveur" }), thing("b1", "block", 160, 156, { label: "1" }), thing("b2", "block", 210, 156, { label: "2" }), thing("b3", "block", 260, 156, { label: "3" })],
      frames: [
        { title: "Le fichier part en morceaux", text: "Chaque morceau porte un numéro. Le serveur sait donc ce qu’il doit recevoir.", set: { sena: { say: "Voici le planning" } }, wires: [{ from: "l", to: "s" }] },
        { title: "Le deuxième se perd", text: "Le serveur reçoit les morceaux 1 et 3. La numérotation lui permet de constater que le morceau 2 manque encore.", set: { b1: { x: 245, state: "ok" }, b3: { x: 300, state: "ok" }, b2: { y: FLOOR, x: 180, state: "bad" }, s: { say: "Il me manque le 2" } } },
        { title: "Il est renvoyé", text: "Le poste n’a pas reçu l’accusé de réception du 2. Il envoie ce morceau une nouvelle fois.", set: { b2: { x: 165, y: 156, state: "warm" } }, wires: [{ from: "s", to: "l" }, { from: "l", to: "b2", tone: "ok" }] },
        { title: "Tout est là, dans l’ordre", text: "Après le renvoi, le serveur reconstitue le fichier complet. La retransmission apporte la fiabilité attendue au prix d’un aller-retour supplémentaire.", set: { b1: { x: 200 }, b2: { x: 250, state: "ok" }, s: { say: "Merci, complet" } }, wires: [{ from: "s", to: "l", tone: "ok" }] },
      ] },
    { name: "UDP : le rythme d’abord", lesson: "Pour la voix, un mot perdu vaut mieux qu’un mot en retard.",
      items: [person("sena", "sena", 45), person("m", "member", 355, { flip: true }), thing("b1", "block", 110, 165), thing("b2", "block", 155, 165, later), thing("b3", "block", 110, 165, later), thing("b4", "block", 110, 165, later)],
      frames: [
        { title: "Aucun rendez-vous", text: "Sena parle, les paquets partent. Personne n’a demandé si l’autre était prêt.", set: { sena: { say: "Bonjour, ici l’accueil" } }, wires: [{ from: "sena", to: "m" }] },
        { title: "Un paquet tombe", text: "Il contenait vingt millisecondes de voix. UDP ne le remarque même pas.", set: { b1: { x: 300, state: "ok" }, b2: { hidden: false, x: 215, y: FLOOR, state: "bad" }, b3: { hidden: false, x: 160 } } },
        { title: "La conversation continue", text: "L’adhérent entend à peine le trou. Renvoyer ce paquet l’aurait fait arriver trop tard.", set: { b1: gone, b3: { x: 300, state: "ok" }, b4: { hidden: false, x: 160 }, m: { say: "Je vous entends" } }, wires: [{ from: "m", to: "sena", tone: "ok" }] },
      ] },
    { name: "Fermée ou muette ?", lesson: "RST : la machine est là. Silence : quelque chose arrête le message en route, ou il n’y a personne.",
      items: [...seat("theo", "theo", "left"), terminal("c", "left", "$ port 8080 ?"), thing("e", "envelope", 220, 176, { label: "SYN" }), thing("w", "wall", 232, FLOOR, later), thing("s", "server", 340, FLOOR, { label: "Serveur" })],
      frames: [
        { title: "Théo frappe à un port", text: "Il envoie un SYN vers le port 8080 d’un serveur dont il a la charge.", set: { c: { state: "$ port 8080 ?|SYN envoyé" } }, wires: [{ from: "theo-o", to: "s" }] },
        { title: "Réponse immédiate : RST", text: "La machine existe et répond. Mais aucun programme n’écoute à ce port.", set: { e: { x: 290, state: "bad", label: "RST" } }, wires: [{ from: "s", to: "theo-o", tone: "bad" }], then: [{ set: { e: { x: 158 }, c: { state: "$ port 8080 ?|RST reçu|fermé" } }, wires: [{ from: "s", to: "theo-o", tone: "bad" }] }] },
        { title: "Même essai, derrière un filtre", text: "Le pare-feu jette le SYN sans prévenir. Théo attend, puis son poste abandonne.", set: { w: { hidden: false }, e: { state: undefined, label: "SYN" }, c: { state: "$ port 8080 ?|SYN envoyé" } }, wires: [{ from: "theo-o", to: "w", tone: "bad" }], then: [
          { set: { e: { x: 190, state: "bad" } }, wires: [{ from: "theo-o", to: "w", tone: "bad" }] },
          { set: { e: { x: 190, hidden: true }, c: { state: "$ port 8080 ?|aucune réponse|filtré" } } },
        ] },
      ] },
  ] },

  dns: { kind: "stage", cases: [
    { name: "Sans protection", lesson: "Une réponse que rien ne prouve, une question que tout le monde lit.",
      items: [person("awa", "awa", 36), thing("l", "laptop", 95), person("thief", "thief", 205), thing("r", "server", 345, FLOOR, { label: "Résolveur" }), thing("q", "envelope", 150, 165), thing("f", "envelope", 180, 165, later)],
      frames: [
        { title: "La question passe en clair", text: "Awa cherche un site. Sur ce Wi-Fi, le nom demandé se lit comme une carte postale.", set: { thief: { say: "Tiens, sa banque" } }, wires: [{ from: "l", to: "r" }] },
        { title: "Une fausse réponse arrive avant", text: "Le DNS d’origine accepte la première réponse qui paraît correcte. Rien n’y dit de qui elle vient.", set: { q: { x: 285 }, f: { hidden: false, x: 150, state: "bad" } }, wires: [{ from: "thief", to: "l", tone: "bad" }] },
        { title: "Awa est au mauvais endroit", text: "Son navigateur va vers l’adresse de l’intrus. Un certificat TLS vérifié est alors sa dernière protection.", set: { q: gone, f: gone, l: { state: "bad" }, awa: { say: "Drôle de page…" } }, wires: [{ from: "l", to: "thief", tone: "bad" }] },
      ] },
    { name: "Avec DNSSEC", lesson: "DNSSEC répond à « est-ce vrai ? ». Il ne répond pas à « qui regarde ? ».",
      items: [person("awa", "awa", 36), thing("r", "server", 155, FLOOR, { label: "Résolveur" }), person("thief", "thief", 250), thing("b", "book", 350, FLOOR, { label: "tamarin.example" }), thing("a", "seal", 350, 130, later), thing("f", "envelope", 222, 170, later)],
      frames: [
        { title: "La réponse part signée", text: "Le serveur du domaine joint une signature à la fiche. Sa clé est confirmée par la zone du dessus.", set: { a: { hidden: false, x: 298, y: 165 }, b: { state: "ok" } }, wires: [{ from: "b", to: "r", tone: "ok" }] },
        { title: "La fausse n’a pas la bonne signature", text: "L’intrus glisse sa réponse. Le résolveur vérifie, la signature manque : la réponse est écartée.", set: { f: { hidden: false, x: 206, state: "bad" }, r: { say: "Signature absente" } }, wires: [{ from: "thief", to: "r", tone: "bad" }] },
        { title: "La vraie passe", text: "La chaîne remonte jusqu’à la racine, sans trou. Awa reçoit la bonne adresse.", set: { f: gone, a: { x: 94, y: 158 }, r: { state: "ok" }, awa: { say: "J’y suis" } }, wires: [{ from: "r", to: "awa", tone: "ok" }] },
        { title: "Mais tout reste lisible", text: "La signature n’est pas une enveloppe. L’intrus ne peut plus mentir, il peut encore lire.", set: { thief: { say: "Je lis quand même" } }, wires: [{ from: "b", to: "r" }] },
      ] },
    { name: "Avec DoT ou DoH", lesson: "Le canal est secret jusqu’au résolveur. Choisissez donc un résolveur de confiance.",
      items: [person("awa", "awa", 36), thing("l", "laptop", 95), person("thief", "thief", 205), thing("r", "server", 345, FLOOR, { label: "Résolveur" }), thing("q", "envelope", 150, 165, { state: "lock" }), thing("j", "sheet", 345, 120, { hidden: true, size: 0.8 })],
      frames: [
        { title: "La question est sous enveloppe", text: "Le poste ouvre un canal TLS avec le résolveur, puis pose sa question à l’intérieur.", set: { thief: { say: "Illisible" } }, wires: [{ from: "l", to: "r", tone: "ok" }] },
        { title: "Le résolveur, lui, l’ouvre", text: "Il doit lire pour répondre. Il sait donc tout ce qu’Awa cherche, et il le note peut-être.", set: { q: { x: 290, y: 120, state: undefined }, j: { hidden: false, state: "3" } } },
        { title: "Les deux se complètent", text: "Le résolveur de la mutuelle vérifie DNSSEC, puis répond dans le canal chiffré. Vrai et discret.", set: { q: { x: 150, y: 165, state: "lock" }, r: { state: "ok" }, l: { state: "open" } }, wires: [{ from: "r", to: "l", tone: "ok" }] },
      ] },
  ] },

  "protocoles-convergents": { kind: "stage", cases: [
    { name: "Un seul câble", lesson: "On gagne de la place et de l’argent. On partage aussi la panne.",
      items: [thing("p", "phone", 45, FLOOR, { label: "Voix" }), thing("l", "laptop", 115, FLOOR, { label: "Postes" }), thing("d", "disk", 190, FLOOR, { label: "Disques" }), thing("r1", "switch", 335, 78), thing("r2", "switch", 335, 140), thing("r3", "switch", 335, FLOOR)],
      frames: [
        { title: "Avant : trois réseaux", text: "La voix, les postes et les disques ont chacun leur câblage, leur matériel et leur équipe.", wires: [{ from: "p", to: "r1", tone: "ok" }, { from: "l", to: "r2", tone: "ok" }, { from: "d", to: "r3", tone: "ok" }] },
        { title: "On réunit tout", text: "Un seul réseau Ethernet porte les trois. Deux équipements de moins à acheter et à entretenir.", set: { r1: gone, r3: gone, r2: { state: "ok" } }, wires: [{ from: "p", to: "r2", tone: "ok" }, { from: "l", to: "r2", tone: "ok" }, { from: "d", to: "r2", tone: "ok" }] },
        { title: "Il tombe, tout tombe", text: "Une mise à jour ratée coupe les postes, les disques et le téléphone qui servait à appeler les secours.", set: { r2: { state: "bad", say: "Plus rien" }, p: { state: "bad" }, l: { state: "off" }, d: { state: "off" } } },
        { title: "Ce qu’il fallait prévoir", text: "Deux chemins séparés, et un téléphone hors de ce réseau. La convergence s’accompagne d’un secours.", set: { r1: { hidden: false, state: "ok" }, p: { state: undefined }, l: { state: "open" }, d: { state: "ok" } }, wires: [{ from: "p", to: "r1", tone: "ok" }, { from: "l", to: "r1", tone: "ok" }, { from: "d", to: "r1", tone: "ok" }] },
      ] },
    { name: "Le disque dans le couloir", lesson: "Un disque sur le réseau se protège comme un serveur : on l’isole, puis il demande une preuve.",
      items: [person("thief", "thief", 40), thing("l", "laptop", 100), thing("w", "wall", 155, FLOOR, later), thing("d", "disk", 245, FLOOR, { label: "Volume iSCSI" }), thing("s", "server", 345, FLOOR, { label: "Application" })],
      frames: [
        { title: "L’application lit son disque", text: "Le disque est dans la baie. iSCSI envoie les ordres de lecture sur le réseau, comme si le disque était à l’intérieur.", wires: [{ from: "s", to: "d", tone: "ok" }] },
        { title: "Un poste piégé le voit aussi", text: "Il est sur le même réseau. Il demande le volume et le reçoit : aucun droit de l’application n’est vérifié.", set: { l: { state: "bad" }, d: { state: "bad" }, thief: { say: "Et toute la base !" } }, wires: [{ from: "l", to: "d", tone: "bad" }] },
        { title: "On isole", text: "Le stockage passe sur un réseau à part. Le poste n’a plus de chemin jusqu’au disque.", set: { w: { hidden: false }, d: { state: undefined } }, wires: [{ from: "l", to: "w", tone: "bad" }] },
        { title: "On demande une preuve", text: "Avec CHAP mutuel, le serveur et la baie s’authentifient tous les deux. La baie ne lui montre que son volume.", set: { d: { state: "ok", say: "Votre preuve ?" }, s: { state: "ok" } }, wires: [{ from: "s", to: "d", tone: "ok" }, { from: "d", to: "s", tone: "ok" }] },
      ] },
    { name: "La mémoire partagée (CXL)", lesson: "Une ressource qui change de mains se vide avant de repartir.",
      items: [thing("a", "server", 70, FLOOR, { label: "Paie" }), thing("b", "server", 330, FLOOR, { label: "Site web" }), thing("c", "chip", 200, 100), thing("m", "block", 200, 168, { label: "Mémoire" })],
      frames: [
        { title: "La mémoire est au milieu", text: "Dans la baie, un module offre de la mémoire à plusieurs serveurs. Chacun en prend selon ses besoins.", set: { c: { state: "ok" } }, wires: [{ from: "a", to: "c" }, { from: "b", to: "c" }] },
        { title: "La paie en emprunte", text: "Fin de mois : le serveur de paie prend un bloc et y range les salaires.", set: { m: { x: 130, y: 178, state: "warm" }, a: { say: "J’en ai besoin" } }, wires: [{ from: "c", to: "a", tone: "ok" }] },
        { title: "Il le rend, sans le vider", text: "Le bloc retourne au milieu avec son contenu. Le prochain client pourrait lire les salaires.", set: { m: { x: 200, y: 168, state: "bad" }, c: { state: "bad" } }, wires: [{ from: "a", to: "c", tone: "bad" }] },
        { title: "Effacer, puis redonner", text: "Le répartiteur efface le bloc avant de l’attribuer. Il devient un composant à protéger comme un hyperviseur.", set: { m: { x: 268, y: 178, state: "ok" }, c: { state: "ok", say: "Effacé" } }, wires: [{ from: "c", to: "b", tone: "ok" }] },
      ] },
  ] },

  "faux-point-acces": { kind: "stage", cases: [
    { name: "La borne du collègue", lesson: "Une bonne intention, branchée au mauvais endroit : la borne sauvage est chez vous.",
      items: [thing("s", "server", 40, FLOOR, { label: "Serveurs" }), person("theo", "theo", 92, later), person("i", "idriss", 138), thing("ap", "router", 195, FLOOR, { hidden: true, label: "bureau214" }), thing("w", "wall", 265), person("thief", "thief", 340, { hidden: true, flip: true })],
      frames: [
        { title: "Le Wi-Fi passe mal au bureau 214", text: "Idriss n’attend pas le service informatique. Il apporte une petite borne de chez lui.", set: { i: { say: "Ça rame, ici" } } },
        { title: "Il la branche à la prise", text: "Elle prolonge le réseau interne, avec la phrase d’usine. Personne n’est au courant.", set: { ap: { hidden: false, state: "on" }, i: { say: "Beaucoup mieux" } }, wires: [{ from: "ap", to: "s", tone: "ok" }] },
        { title: "L’onde traverse le mur", text: "Dehors, un inconnu trouve la phrase d’usine. Le voilà à l’intérieur, sans passer par le pare-feu.", set: { thief: { hidden: false, say: "Merci bien" }, ap: { state: "bad" }, s: { state: "bad" } }, wires: [{ from: "thief", to: "ap", tone: "bad" }, { from: "ap", to: "s", tone: "bad" }] },
        { title: "La prise se ferme", text: "La sonde l’a vue dans l’air et sur le câble. Avec 802.1X, la prise n’aurait rien ouvert dès le premier jour.", set: { theo: { hidden: false, say: "Prise 17 fermée" }, ap: gone, thief: { x: 430 }, s: { state: "ok" } } },
      ] },
    { name: "La fausse déconnexion", lesson: "Un ordre que l’on peut imiter n’est pas un ordre. PMF le signe.",
      items: [person("awa", "awa", 40), thing("l", "laptop", 105), person("thief", "thief", 225), thing("ap", "router", 345, FLOOR, { label: "Borne", state: "on" }), thing("o", "envelope", 200, 120, later), thing("sh", "shield", 105, 135, { hidden: true, size: 0.8 })],
      frames: [
        { title: "Awa travaille", text: "Son poste est relié à la borne. Les données sont chiffrées, mais pas certains ordres de service.", wires: [{ from: "l", to: "ap", tone: "ok" }] },
        { title: "Un ordre imité", text: "Quelqu’un envoie « déconnecte-toi » au nom de la borne. Sans signature, le poste obéit.", set: { o: { hidden: false, x: 165, y: 165, state: "bad" }, l: { state: "bad" }, awa: { say: "Encore coupé !" } }, wires: [{ from: "thief", to: "l", tone: "bad" }] },
        { title: "Avec PMF", text: "L’ordre doit porter un code que seule la vraie borne sait calculer. Le faux est ignoré, Awa reste connectée.", set: { sh: { hidden: false }, o: { x: 188 }, l: { state: "open" }, thief: { say: "Aucun effet" } }, wires: [{ from: "l", to: "ap", tone: "ok" }] },
      ] },
  ] },

  "reseaux-mobiles": { kind: "stage", cases: [
    { name: "En 2G", lesson: "Le réseau n’a rien à prouver : la plus forte voix gagne.",
      items: [person("n", "nadege", 40), thing("p", "phone", 90), thing("fa", "antenna", 205, FLOOR, { hidden: true, state: "bad", label: "?" }), person("thief", "thief", 258, later), thing("i", "envelope", 142, 145, { hidden: true, state: "bad", label: "IMSI en clair" }), thing("a", "antenna", 355, FLOOR, { label: "Opérateur" })],
      frames: [
        { title: "Un téléphone cherche une antenne", text: "Nadège est en déplacement. Son téléphone se relie à l’antenne de l’opérateur.", wires: [{ from: "p", to: "a", tone: "ok" }] },
        { title: "Une antenne plus proche apparaît", text: "Elle imite l’opérateur, en plus fort. En 2G, le téléphone ne lui demande aucune preuve.", set: { fa: { hidden: false }, thief: { hidden: false, say: "Qui êtes-vous ?" } }, wires: [{ from: "p", to: "fa", tone: "bad" }] },
        { title: "Il dit son nom", text: "L’IMSI, l’identité permanente, part en clair. L’intrus sait qui est là, et peut suivre ses passages.", set: { p: { state: "bad" }, i: { hidden: false } }, wires: [{ from: "p", to: "fa", tone: "bad" }] },
      ] },
    { name: "En 5G autonome", lesson: "L’identité est masquée et le réseau doit se prouver. À condition de rester en 5G.",
      items: [person("n", "nadege", 40), thing("p", "phone", 90), thing("e", "envelope", 148, 150, { state: "lock", label: "SUCI" }), thing("fa", "antenna", 205, FLOOR, { state: "bad", label: "?" }), person("thief", "thief", 258), thing("a", "antenna", 355, FLOOR, { label: "Opérateur" })],
      frames: [
        { title: "Le nom part sous enveloppe", text: "Le téléphone chiffre son identité avec la clé de l’opérateur. La fausse antenne la reçoit et n’y lit rien.", set: { thief: { say: "Illisible" } }, wires: [{ from: "p", to: "fa", tone: "bad" }] },
        { title: "« Prouvez-le »", text: "Le réseau doit répondre avec une preuve que seul l’opérateur sait fabriquer. L’inconnu ne l’a pas.", set: { n: { say: "Votre preuve ?" }, fa: { state: "off" } } },
        { title: "Le vrai opérateur sait le faire", text: "Il ouvre l’enveloppe, retrouve l’abonnée et prouve qui il est. Un nom provisoire sert ensuite.", set: { e: { x: 300, y: 120, state: "ok", label: "Ouvert" }, a: { state: "ok" } }, wires: [{ from: "p", to: "a", tone: "ok" }] },
        { title: "Le vieux piège reste possible", text: "L’inconnu brouille la 5G pour ramener le téléphone en 2G. Si la 2G est coupée dans les réglages, le piège échoue.", set: { e: gone, fa: { state: "bad" }, thief: { say: "Essayons la 2G" }, n: { say: "Ma 2G est coupée" } }, wires: [{ from: "p", to: "fa", tone: "bad" }] },
      ] },
    { name: "Des tranches", lesson: "Chaque usage a son couloir. Le bâtiment, lui, est commun.",
      items: [thing("a", "antenna", 50, FLOOR, { label: "Antenne", state: "ok" }), thing("t1", "block", 185, 70, { label: "Secours", state: "ok" }), thing("t2", "block", 185, 130, { label: "Capteurs", state: "ok" }), thing("t3", "block", 185, 188, { label: "Grand public", state: "ok" }), thing("g", "gauge", 320, 75, { state: "30", label: "Charge" }), thing("s", "server", 350, FLOOR, { label: "Opérateur" })],
      frames: [
        { title: "Trois réseaux dans un", text: "La même antenne porte trois tranches. Chacune a son débit, son délai et ses règles.", wires: [{ from: "a", to: "t1", tone: "ok" }, { from: "a", to: "t2", tone: "ok" }, { from: "a", to: "t3", tone: "ok" }, { from: "t1", to: "s", tone: "ok" }, { from: "t2", to: "s", tone: "ok" }, { from: "t3", to: "s", tone: "ok" }] },
        { title: "Un soir de match", text: "Le grand public sature sa tranche. Les secours, à côté, gardent leur débit réservé.", set: { t3: { state: "bad" }, g: { state: "96" } }, wires: [{ from: "a", to: "t1", tone: "ok" }, { from: "a", to: "t2", tone: "ok" }, { from: "a", to: "t3", tone: "bad" }, { from: "t1", to: "s", tone: "ok" }, { from: "t2", to: "s", tone: "ok" }, { from: "t3", to: "s", tone: "bad" }] },
        { title: "Le cœur commun tombe", text: "Les tranches partagent des machines. Si elles s’arrêtent, les trois s’arrêtent. C’est la question à poser à l’opérateur.", set: { s: { state: "off" }, t1: { state: "off" }, t2: { state: "off" }, t3: { state: "off" }, g: { state: "0" }, a: { state: "off" } } },
      ] },
    { name: "Par satellite", lesson: "Loin veut dire lent, et large veut dire écoutable.",
      items: [thing("b", "building", 60, FLOOR, { label: "Agence" }), thing("sat", "satellite", 205, 62, { label: "35 786 km" }), thing("st", "antenna", 345, FLOOR, { label: "Station au sol", state: "ok" }), thing("e", "envelope", 128, 128), person("thief", "thief", 215, later)],
      frames: [
        { title: "La question monte", text: "Un satellite géostationnaire paraît immobile. Il est à 35 786 km : la lumière met 119 ms pour y monter.", wires: [{ from: "b", to: "sat" }] },
        { title: "Quatre traversées plus tard", text: "Monter, descendre, et la même chose pour la réponse. Environ 600 ms : un appel devient pénible.", set: { e: { x: 285, y: 130 }, b: { say: "Allô ?… Allô ?" } }, wires: [{ from: "sat", to: "st" }] },
        { title: "Plus bas, plus vite", text: "En orbite basse, vers 550 km, l’aller-retour tombe à quelques dizaines de millisecondes. Mais le satellite défile : il en faut des centaines, ou des milliers.", set: { sat: { y: 118, x: 200, label: "550 km" }, e: { x: 128, y: 158 } }, wires: [{ from: "b", to: "sat", tone: "ok" }, { from: "sat", to: "st", tone: "ok" }] },
        { title: "Le faisceau arrose large", text: "D’autres reçoivent la même onde. L’agence chiffre donc avant d’envoyer, avec un VPN ou TLS.", set: { thief: { hidden: false, say: "Illisible" }, sat: { x: 300, y: 80 }, e: { state: "lock", x: 145, y: 145 } }, wires: [{ from: "sat", to: "thief", tone: "bad" }, { from: "b", to: "sat", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "modele-osi": {
    items: [person("awa", "awa", 34), thing("l", "laptop", 90), thing("m", "envelope", 90, 140, { label: "Donnée" }), thing("m1", "block", 156, 85, { hidden: true, label: "Segment 1" }), thing("m2", "block", 230, 85, { hidden: true, label: "Segment 2" }), thing("sw", "switch", 162, FLOOR, { hidden: true, label: "Commutateur" }), thing("r", "router", 248, FLOOR, { hidden: true, label: "Routeur" }), thing("s", "server", 352, FLOOR, { label: "Serveur" })],
    frames: [
      { set: { awa: { say: "J’envoie le planning" } } },
      { set: { m: { state: "lock", label: "Chiffrée" } } },
      { set: { m: { x: 150, y: 140 }, s: { say: "Je vous écoute" } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
      { set: { m: gone, m1: { hidden: false }, m2: { hidden: false }, awa: { say: "Port 443, svp" } } },
      { set: { m1: { label: "Paquet 1", state: "warm", x: 185 }, m2: { label: "Paquet 2", state: "warm", x: 255 }, r: { hidden: false, say: "Vers 203.0.113.80" } }, wires: [{ from: "l", to: "r" }] },
      { set: { m1: { label: "Trame 1", state: "ok", x: 145, y: 95 }, m2: { label: "Trame 2", state: "ok", x: 215, y: 95 }, sw: { hidden: false, say: "Au prochain saut" } }, wires: [{ from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "r", tone: "ok" }] },
      { set: { m1: { label: "0110", x: 205, y: 125 }, m2: { label: "1001", x: 272, y: 100 }, s: { state: "ok", say: "Je déballe" } }, wires: [{ from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "r", tone: "ok" }, { from: "r", to: "s", tone: "ok" }] },
    ],
  },
  routage: {
    items: [person("m", "member", 34), thing("rb", "router", 118, FLOOR, { label: "Opérateur B" }), thing("ra", "router", 235, FLOOR, { label: "Opérateur A" }), thing("b", "building", 348, FLOOR, { label: "Mutuelle" }), thing("rx", "router", 178, 90, { hidden: true, label: "Réseau X" }), thing("p", "block", 70, 130, later), thing("roa", "seal", 290, 120, { hidden: true, label: "ROA" })],
    frames: [
      { set: { b: { say: "203.0.113.0/24 : ici" } }, wires: [{ from: "b", to: "ra", tone: "ok" }] },
      { set: { ra: { state: "on", say: "Je répète" }, rb: { state: "on" } }, wires: [{ from: "ra", to: "rb", tone: "ok" }] },
      { set: { p: { hidden: false, x: 290, y: 150, state: "ok" }, m: { say: "Mon dossier, svp" } }, wires: [{ from: "m", to: "rb", tone: "ok" }, { from: "rb", to: "ra", tone: "ok" }, { from: "ra", to: "b", tone: "ok" }] },
      { set: { rx: { hidden: false, state: "bad", say: "Non, c’est chez moi" }, p: { x: 232, y: 90, state: "bad" } }, wires: [{ from: "rx", to: "rb", tone: "bad" }, { from: "m", to: "rb" }] },
      { set: { roa: { hidden: false, state: "ok" }, rb: { say: "J’écarte X" }, p: { x: 177, y: 198, state: "ok" } }, wires: [{ from: "m", to: "rb", tone: "ok" }, { from: "rb", to: "ra", tone: "ok" }, { from: "ra", to: "b", tone: "ok" }] },
    ],
  },
  "faux-point-acces": {
    items: [person("awa", "awa", 40), thing("p", "phone", 92), person("thief", "thief", 185, later), thing("ap2", "router", 240, FLOOR, { hidden: true, label: "Tamarin" }), thing("ap", "router", 345, 95, { label: "Tamarin", state: "on" }), thing("e", "envelope", 125, 130, later), thing("so", "antenna", 345, FLOOR, { hidden: true, label: "Sonde" }), thing("c", "seal", 142, 170, later)],
    frames: [
      { set: { ap2: { hidden: false, state: "on" }, thief: { hidden: false } } },
      { set: { awa: { say: "Lequel est le bon ?" }, p: { state: "ring" } }, wires: [{ from: "p", to: "ap2" }, { from: "p", to: "ap" }] },
      { set: { p: { state: "bad" }, e: { hidden: false, x: 138, y: 165, state: "bad" }, thief: { say: "Tout passe par moi" } }, wires: [{ from: "p", to: "ap2", tone: "bad" }] },
      { set: { so: { hidden: false, state: "ok", say: "Borne inconnue" }, ap2: { state: "bad" }, e: gone } , wires: [{ from: "so", to: "ap2", tone: "bad" }] },
      { set: { c: { hidden: false, state: "ok" }, p: { state: undefined }, awa: { say: "Certificat vérifié" }, thief: { x: 430 }, ap2: { label: "Inconnue" } }, wires: [{ from: "p", to: "ap", tone: "ok" }] },
    ],
  },
};
