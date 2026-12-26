import { seat, seated, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 8, rooms quai, failles and regles, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const back: Look = { hidden: false };

/** A strip of memory: four cells for the name, the canary, the return address. */
const CELLS = [96, 134, 172, 210];
const cells = (state: string | undefined): Record<string, Look> => Object.fromEntries(CELLS.map((_, i) => [`c${i}`, { state }]));

export const PICTURES: Record<string, Illustration> = {
  "logiciel-libre": { kind: "widget", floor: "logiciel-b", name: "licences", title: "Choisissez une licence et un usage, lisez vos obligations" },
  "nomenclature-logicielle": { kind: "widget", floor: "logiciel-b", name: "faille", title: "Une faille tombe : trouvez qui est touché" },
  "injection-sql": { kind: "widget", floor: "logiciel-b", name: "requete", title: "Changez le code, regardez ce que la base comprend" },
  "debordement-tampon": { kind: "widget", floor: "logiciel-b", name: "pile", title: "Allongez le nom, activez les défenses" },
  "acces-objet": { kind: "widget", floor: "logiciel-b", name: "voisin", title: "Demandez le dossier d’un autre" },
  "validation-entrees": { kind: "widget", floor: "logiciel-b", name: "filtre", title: "Comparez trois façons de vérifier un champ" },
  "securite-api": { kind: "widget", floor: "logiciel-b", name: "api", title: "Nommez le défaut de chaque API" },

  "services-heberges": { kind: "stage", cases: [
    { name: "Un partage trop large", lesson: "Le fournisseur tient sa part. Le partage, c’est la vôtre.",
      items: [thing("c", "cloud", 200, 64, { label: "Le service de fichiers" }), thing("b", "shield", 290, 68, { state: undefined, size: 0.8 }), thing("f", "folder", 200, FLOOR, { label: "Contrats" }), thing("p", "padlock", 200, 165, { size: 0.8 }), person("i", "idriss", 60), person("x", "thief", 430, { flip: true }), person("l", "lina", -30)],
      frames: [
        { title: "Un service sérieux", text: "Le fournisseur présente une certification couvrant ses opérations. Lorsqu’Idriss dépose les contrats, la mutuelle doit encore choisir les droits de partage pour ce dossier.", set: { i: { say: "Tout est en règle" } }, wires: [{ from: "i", to: "f", tone: "ok" }] },
        { title: "Un lien pour aller vite", text: "Un partenaire n’arrive pas à ouvrir le dossier. Idriss choisit « toute personne qui a le lien ».", set: { p: { state: "open" }, i: { x: 120, say: "Voilà, c’est réglé" }, f: { state: "open" } } },
        { title: "Le lien voyage", text: "Il est transféré, copié, publié. Un inconnu ouvre les contrats sans rien forcer.", set: { x: { x: 345, say: "Merci" }, f: { state: "bad" }, i: { x: 60 } }, wires: [{ from: "x", to: "f", tone: "bad" }] },
        { title: "Lina reprend le réglage", text: "Lina limite le dossier aux personnes nommées, fixe une date de fin et retire les liens publics. Elle consulte ensuite le journal pour savoir quelles consultations ont déjà eu lieu.", set: { x: { x: 430 }, f: { state: undefined }, p: { state: undefined }, l: { x: 130, say: "C’était à nous" } }, wires: [{ from: "l", to: "p", tone: "ok" }] },
      ] },
    { name: "L’intégration oubliée", lesson: "Une intégration est un accès : on lui donne un propriétaire et une fin.",
      items: [person("s", "sena", 50), thing("m", "envelope", 200, FLOOR, { label: "Messagerie" }), thing("a", "app", 325, FLOOR, { label: "Outil d’agenda" }), thing("k", "key", 262, 150, { hidden: true, state: "glow", label: "Jeton" }), person("x", "thief", 430, { flip: true }), thing("h", "clock", 120, 95, { hidden: true, label: "Un an plus tard" })],
      frames: [
        { title: "Un clic sur « autoriser »", text: "Sena relie un outil d’agenda à sa messagerie. L’outil reçoit un jeton : il peut lire les courriels sans mot de passe.", set: { s: { say: "Pratique" }, k: back }, wires: [{ from: "a", to: "m" }] },
        { title: "On l’oublie", text: "Sena ne s’en sert plus et a changé son mot de passe. Chez ce fournisseur, le jeton ouvre toujours.", set: { h: back }, wires: [{ from: "a", to: "m" }] },
        { title: "L’éditeur de l’outil est attaqué", text: "L’intrus trouve les jetons des clients. Il lit la messagerie de Sena à travers l’outil.", set: { a: { state: "bad" }, k: { state: "bad" }, m: { state: "bad" }, x: { x: 378 } }, wires: [{ from: "a", to: "m", tone: "bad" }] },
        { title: "La revue l’aurait fermé", text: "Chaque trimestre, on relit la liste des applications reliées. Le jeton est révoqué, la porte n’existe plus.", set: { k: gone, x: { x: 430 }, m: { state: undefined }, a: { state: "off" }, s: { x: 120, say: "Révoqué" }, h: gone } },
      ] },
    { name: "Partir proprement", lesson: "La sortie se négocie à l’entrée.",
      items: [person("n", "nadege", 45), thing("o", "server", 175, FLOOR, { label: "Ancien service" }), thing("w", "server", 325, FLOOR, { label: "Nouveau service" }), thing("d", "disk", 175, 110, { label: "Nos données" }), thing("s", "sheet", 95, FLOOR, { state: "4", label: "Contrat" }), thing("t", "shredder", 238, FLOOR, { hidden: true, size: 0.8 })],
      frames: [
        { title: "Le contrat prévoit la fin", text: "Délai de préavis, format d’export, aide au transfert, effacement. Tout a été écrit avant la première connexion.", set: { n: { say: "Clause 14" } } },
        { title: "Les données partent", text: "Dans un format que le nouveau service sait lire. L’export a été essayé à l’avance, avec un petit échantillon.", set: { d: { x: 325 }, n: { say: undefined } }, wires: [{ from: "o", to: "w", tone: "ok" }] },
        { title: "On vérifie, puis on ferme", text: "Le compte est bon : même nombre de dossiers, mêmes pièces jointes. Les accès et les jetons de l’ancien service sont retirés.", set: { w: { state: "ok" }, o: { state: "off" }, n: { say: "Rien ne manque" } } },
        { title: "L’effacement est attesté", text: "Le fournisseur détruit ses copies, sauvegardes comprises, et le confirme par écrit. La date va au registre.", set: { t: { hidden: false, state: "on" }, n: { say: undefined } } },
      ] },
  ] },

  "injection-script": { kind: "stage", cases: [
    { name: "Stocké", lesson: "Déposé une fois, il s’exécute chez tous les lecteurs.",
      items: [person("x", "thief", 45), thing("a", "app", 200, 150, { label: "Livre d’or" }), thing("d", "disk", 200, FLOOR + 5, { size: 0.6 }), thing("e", "code", 112, 148, { hidden: true, state: "bad", size: 0.7 }), person("m", "awa", 430, { flip: true }), thing("k", "card", 312, 110, { hidden: true, label: "Sa session" })],
      frames: [
        { title: "Un message pas comme les autres", text: "À la place d’un commentaire, l’intrus dépose un petit programme. Le site l’enregistre comme un texte ordinaire.", set: { e: back, x: { say: "Très bon service" } }, wires: [{ from: "e", to: "a" }] },
        { title: "Il attend dans la base", text: "L’intrus peut partir. Le message est rangé avec les autres, sans que rien ne le signale.", set: { x: { x: -30 }, e: { x: 252, y: FLOOR }, d: { state: undefined } } },
        { title: "Awa ouvre la page", text: "Le site recopie le message sans l’encoder. Le navigateur y voit un script du site, et l’exécute.", set: { m: { x: 350 }, a: { state: "bad" }, k: back }, wires: [{ from: "a", to: "m", tone: "bad" }] },
        { title: "Il agit à sa place", text: "Le script lit la page et envoie des demandes avec la session d’Awa. Le lecteur suivant subira la même chose.", set: { k: { x: 212, y: 90, state: "bad", label: undefined }, m: { say: "Je n’ai rien fait" } }, wires: [{ from: "k", to: "a", tone: "bad" }] },
      ] },
    { name: "Réfléchi", lesson: "Le piège est dans le lien, et le site le renvoie.",
      items: [person("x", "thief", 45), person("m", "awa", 175), thing("a", "app", 325, 175, { label: "Le vrai portail" }), thing("l", "envelope", 108, 155, { hidden: true, state: "bad", label: "Un lien" })],
      frames: [
        { title: "Un lien vers le vrai site", text: "L’adresse est la bonne. Mais le texte à rechercher, dans le lien, contient un script.", set: { l: back, x: { say: "Regardez ceci" } } },
        { title: "Awa clique", text: "Son navigateur envoie la recherche au portail, avec le script dedans. C’est elle qui l’apporte, sans le savoir.", set: { l: { x: 250, y: 130, label: undefined } }, wires: [{ from: "m", to: "a", tone: "bad" }] },
        { title: "Le portail répète", text: "« Aucun résultat pour… », suivi du texte, tel quel. Il revient dans la page et s’exécute.", set: { l: { x: 282, y: 125 }, a: { state: "bad" }, m: { say: "Bizarre" }, x: { x: -30 } }, wires: [{ from: "a", to: "m", tone: "bad" }] },
        { title: "Rien n’est resté au serveur", text: "La base est propre : le texte n’a fait que passer. Il faut un lien par victime, d’où les courriels d’hameçonnage.", set: { l: gone, a: { state: undefined } } },
      ] },
    { name: "Par le DOM", lesson: "Ici, le serveur ne voit rien passer.",
      items: [person("m", "awa", 45), thing("n", "screen", 170, FLOOR, { label: "Le navigateur" }), thing("s", "server", 335, FLOOR, { label: "Le portail" }), thing("e", "code", 170, 105, { hidden: true, state: "bad", size: 0.75, label: "Après le signe #" }), thing("j", "code", 240, 165, { hidden: true, size: 0.7, label: "portail.js" })],
      frames: [
        { title: "La fin de l’adresse reste ici", text: "Dans une adresse, ce qui suit le signe # n’est pas envoyé au serveur. Le texte piégé est justement là.", set: { e: back }, wires: [{ from: "n", to: "s" }] },
        { title: "Le serveur répond normalement", text: "Il envoie la page et son script habituel. Son journal ne montre rien d’étrange.", set: { j: back, s: { state: "ok" } }, wires: [{ from: "s", to: "j", tone: "ok" }] },
        { title: "Le script du site se trompe", text: "Il prend la fin de l’adresse et l’écrit dans la page avec innerHTML. Le navigateur l’interprète.", set: { n: { state: "bad" }, j: { state: "bad" }, m: { say: "Étrange" } }, wires: [{ from: "j", to: "n", tone: "bad" }] },
        { title: "Une ligne à changer", text: "Avec textContent, le même texte s’affiche sans être interprété. La correction est dans le JavaScript de la page.", set: { n: { state: "ok" }, j: { state: "ok" }, e: gone, m: { say: undefined } } },
      ] },
    { name: "Affiché comme du texte", lesson: "Encoder d’abord. La CSP rattrape ce qui aurait échappé.",
      items: [person("l", "lina", 45), thing("e", "code", 105, FLOOR, { state: "bad", size: 0.8, label: "Le message" }), thing("f", "chip", 185, FLOOR, { label: "Encodage" }), thing("a", "app", 305, FLOOR, { label: "Livre d’or" }), person("m", "awa", 372, { flip: true }), thing("t", "sheet", 245, 165, { hidden: true, state: "2", size: 0.7 }), thing("w", "shield", 270, 130, { hidden: true, label: "CSP" })],
      frames: [
        { title: "Le même message arrive", text: "Il est enregistré tel quel. Le modifier à l’entrée ferait perdre des textes légitimes.", set: { l: { say: "Il peut entrer" } } },
        { title: "Il est encodé à la sortie", text: "Le signe < devient &lt;. Pour le navigateur, ce n’est plus une balise mais un caractère à dessiner.", set: { f: { state: "ok" }, e: gone, t: back, l: { x: 110 } }, wires: [{ from: "f", to: "a", tone: "ok" }] },
        { title: "Awa lit une ligne bizarre", text: "Elle voit le texte du script, à l’écran, sans effet. Le site modère le message, et l’on passe à autre chose.", set: { a: { state: undefined }, t: gone, m: { say: "Drôle de phrase" } } },
        { title: "Et si un endroit a été oublié ?", text: "La politique de sécurité du contenu (CSP) ne laisse tourner que les scripts marqués par le site. L’oubli reste à corriger, mais il fait moins de dégâts.", set: { w: back, m: { say: undefined }, e: { hidden: false, x: 214, y: 128, label: undefined }, l: { say: "Seconde barrière" } }, wires: [{ from: "e", to: "w", tone: "bad" }] },
      ] },
  ] },

  "falsification-requete": { kind: "stage", cases: [
    { name: "CSRF", lesson: "Le cookie dit qui, pas qui a voulu.",
      items: [person("i", "idriss", 40), thing("b", "app", 130, 105, { label: "Onglet : banque" }), thing("y", "app", 130, FLOOR, { label: "Onglet : un autre site" }), thing("s", "server", 345, FLOOR, { label: "La banque" }), thing("k", "card", 215, 78, { hidden: true, label: "Cookie" }), thing("e", "envelope", 185, 172, { hidden: true, state: "bad" })],
      frames: [
        { title: "Idriss est connecté", text: "La banque a déposé un cookie de session dans son navigateur. À chaque demande vers la banque, le navigateur le joint tout seul.", set: { k: back, i: { say: "Connecté" } }, wires: [{ from: "b", to: "s", tone: "ok" }] },
        { title: "Il ouvre un autre site", text: "La page contient un formulaire invisible, adressé à la banque. Il part sans qu’Idriss clique.", set: { y: { state: "bad" }, e: { hidden: false, x: 232, y: 195, say: "Virement" } } },
        { title: "Le cookie suit", text: "La demande vient du navigateur d’Idriss : le cookie est joint. Pour la banque, c’est une demande ordinaire.", set: { e: { x: 262, y: 185 }, k: { x: 262, y: 128 } }, wires: [{ from: "e", to: "s", tone: "bad" }] },
        { title: "Le virement est fait", text: "L’autre site n’a pas vu la réponse et n’a volé aucun mot de passe. Il n’en avait pas besoin.", set: { e: gone, s: { state: "bad" }, i: { say: "Quoi ?" } } },
      ] },
    { name: "Avec un jeton", lesson: "L’autre site peut envoyer. Il ne peut pas lire le jeton.",
      items: [person("i", "idriss", 40), thing("b", "app", 130, 105, { label: "Onglet : banque" }), thing("y", "app", 130, FLOOR, { state: "bad", label: "Onglet : un autre site" }), thing("s", "server", 345, FLOOR, { label: "La banque" }), thing("t", "ticket", 215, 78, { hidden: true, label: "Jeton" }), thing("e", "envelope", 185, 172, { hidden: true, state: "bad" })],
      frames: [
        { title: "La banque glisse un jeton", text: "Dans son formulaire, un nombre imprévisible, lié à la session d’Idriss.", set: { t: back }, wires: [{ from: "s", to: "b", tone: "ok" }] },
        { title: "L’autre site essaie", text: "Il sait imiter le formulaire, pas le jeton. Le navigateur ne le laisse pas lire la page de la banque.", set: { e: { hidden: false, x: 245, y: 190, say: "Sans jeton" } } },
        { title: "La porte reste fermée", text: "Le serveur ne trouve pas le jeton attendu. Il n’exécute rien et note l’essai au journal.", set: { e: { x: 285, say: undefined }, s: { say: "Jeton absent" } }, wires: [{ from: "e", to: "s", tone: "bad" }] },
        { title: "Le vrai virement passe", text: "Idriss remplit le formulaire de la banque. Le jeton part avec lui, et le virement est accepté.", set: { e: gone, s: { state: "ok" }, t: { x: 285, y: 108 }, i: { say: "Celui-ci" } }, wires: [{ from: "b", to: "s", tone: "ok" }] },
      ] },
    { name: "SSRF", lesson: "Votre serveur a des accès que l’inconnu n’a pas.",
      items: [...seat("x", "visitor", "left"), terminal("e", "left", "$ afficher"), thing("p", "server", 162, FLOOR, { label: "Portail" }), thing("w", "wall", 224, FLOOR, { size: 0.9, label: "Pare-feu" }), thing("k", "server", 310, FLOOR, { label: "Service interne" }), terminal("j", "right", "$ service", { x: 310, label: "Vu du service interne" , y: 112 })],
      frames: [
        { title: "Le portail rend service", text: "On lui donne l’adresse d’une image, il va la chercher et l’affiche. Le visiteur, lui, n’a pas accès à ce qu’il y a derrière le mur.", set: { e: { state: "$ afficher|une photo|affichée" } }, wires: [{ from: "p", to: "x-o", tone: "ok" }] },
        { title: "L’adresse désigne l’intérieur", text: "Ce n’est pas une image, mais une page interne. Le visiteur ne pourrait pas l’atteindre lui-même.", set: { e: { state: "$ afficher|!adresse interne" } }, wires: [{ from: "x-o", to: "p", tone: "bad" }] },
        { title: "Le portail y va", text: "Vu de l’intérieur, la demande vient d’un serveur de la maison. Le service interne répond.", set: { p: { state: "bad" }, j: { state: "$ service|qui ? portail" } }, wires: [{ from: "p", to: "k", tone: "bad" }], then: [{ set: { j: { state: "$ service|qui ? portail|je réponds" } }, wires: [{ from: "p", to: "k", tone: "bad" }] }] },
        { title: "Il rapporte la réponse", text: "Des identifiants cloud, par exemple. Le visiteur les reçoit à la place de l’image.", set: { e: { state: "$ afficher|!identifiants|!du cloud" } }, wires: [{ from: "p", to: "x-o", tone: "bad" }] },
      ] },
    { name: "Des destinations permises", lesson: "Une liste courte, vérifiée par le serveur, puis par le réseau.",
      items: [...seat("x", "visitor", "left"), terminal("e", "left", "$ afficher", { y: 104 }), thing("p", "server", 162, FLOOR, { label: "Portail" }), thing("f", "wall", 224, FLOOR, { hidden: true, size: 0.9, label: "Filtre" }), thing("k", "server", 310, FLOOR, { label: "Service interne" }), terminal("j", "right", "$ destination", { x: 212, y: 104, label: "Dans le portail" })],
      frames: [
        { title: "La même adresse arrive", text: "Le portail ne part pas tout de suite. Il cherche d’abord la destination dans sa liste.", set: { e: { state: "$ afficher|!adresse interne" }, j: { state: "$ destination|dans la liste ?" } }, wires: [{ from: "x-o", to: "p", tone: "bad" }] },
        { title: "Elle n’y est pas", text: "Le portail s’arrête là. Il vérifie aussi que le nom ne mène pas à une adresse interne, et ne suit pas les redirections.", set: { j: { state: "$ destination|!hors liste|rien ne part" } } },
        { title: "Et si le code se trompait ?", text: "Le réseau tient sa propre règle : ce serveur n’a rien à demander au service interne.", set: { f: back, j: { state: "$ règle réseau|sortie fermée", label: "Dans le réseau" } }, wires: [{ from: "p", to: "f", tone: "bad" }] },
        { title: "Le service interne se protège aussi", text: "Il demande une authentification, même aux machines de la maison. Trois couches, et une seule erreur ne suffit plus.", set: { j: { state: "$ service|jeton demandé|!jeton absent", label: "Dans le service", x: 310 }, k: { state: "ok" } } },
      ] },
  ] },

  concurrence: { kind: "stage", cases: [
    { name: "Le fichier échangé", lesson: "On contrôle ce que l’on a ouvert, pas un nom.",
      items: [thing("r", "robot", 60, FLOOR, { label: "Programme" }), thing("d", "desk", 200, FLOOR, { label: "releve.pdf" }), thing("f", "folder", 200, 163), thing("v", "vault", 335, FLOOR, { label: "Fichier secret" }), person("x", "thief", 430, { flip: true }), thing("k", "padlock", 172, 126, { hidden: true })],
      frames: [
        { title: "Le programme vérifie", text: "« releve.pdf appartient-il à ce visiteur ? » Oui. Il se prépare à l’ouvrir et à l’envoyer.", set: { r: { say: "C’est bien à lui" } }, wires: [{ from: "r", to: "f", tone: "ok" }] },
        { title: "Le visiteur change l’étiquette", text: "Dans l’intervalle, il remplace le fichier par un lien du même nom. Ce lien mène ailleurs.", set: { x: { x: 262, say: "Vite" }, f: { state: "bad" }, d: { label: "releve.pdf : un lien" } } },
        { title: "Le programme ouvre", text: "Il suit le nom, donc le lien. Le contrôle parlait d’un fichier, l’usage en ouvre un autre.", set: { v: { state: "open" }, r: { x: 88 }, x: { x: 430 } }, wires: [{ from: "r", to: "f", tone: "bad" }, { from: "f", to: "v", tone: "bad" }] },
        { title: "Dans l’autre ordre", text: "Le programme ouvre d’abord, sans suivre les liens, puis contrôle le fichier qu’il tient. Changer le nom n’a plus d’effet.", set: { v: { state: undefined }, d: { label: "releve.pdf" }, f: { state: "open", x: 172 }, k: back, r: { x: 60, say: "Je le tiens" } }, wires: [{ from: "r", to: "f", tone: "ok" }] },
      ] },
    { name: "Le droit retiré", lesson: "Un droit vérifié à la connexion peut être périmé à l’usage.",
      items: [...seat("t", "theo", "left"), terminal("e", "left", "$ connexion"), thing("k", "card", 168, 112, { hidden: true, label: "Session" }), thing("s", "server", 178, FLOOR, { label: "Dossiers" }), thing("h", "clock", 230, 84, { state: "9" }), thing("a", "account", 240, FLOOR, { state: "ok", label: "Compte" }), ...seat("m", "mariam", "right", { hidden: true }), terminal("j", "right", "$ droits", { hidden: true })],
      frames: [
        { title: "Théo se connecte à 9 heures", text: "Ses droits sont lus une fois, au début de la session. Il peut ouvrir les dossiers.", set: { e: { state: "$ connexion 9 h|droits : oui" }, k: back }, wires: [{ from: "s", to: "a" }, { from: "t-o", to: "s", tone: "ok" }] },
        { title: "Il change de service à 10 heures", text: "Mariam retire son accès. Le compte est à jour, la session ouverte ne le sait pas.", set: { h: { state: "10" }, ...seated("m", true), j: { hidden: false, state: "$ droits, Théo|dossiers : oui" } }, then: [
          { set: { a: { state: "off" }, j: { state: "$ droits, Théo|dossiers : non" } }, wires: [{ from: "m-o", to: "a", tone: "ok" }] },
        ] },
        { title: "À 15 heures, il lit encore", text: "La session garde les droits du matin. Entre le contrôle et l’usage, il s’est passé six heures.", set: { h: { state: "15" }, e: { state: "$ dossier 114|session de 9 h|!ouvert" } }, wires: [{ from: "t-o", to: "s", tone: "bad" }] },
        { title: "Contrôler plus près de l’usage", text: "Sessions plus courtes, droits relus avant une action sensible, ou session coupée dès le retrait.", set: { e: { state: "$ dossier 114|droits relus" } }, wires: [{ from: "s", to: "a", tone: "ok" }], then: [
          { set: { k: gone, e: { state: "$ dossier 114|droits relus|session fermée" } } },
        ] },
      ] },
  ] },

  "regles-codage": { kind: "stage", cases: [
    { name: "L’erreur bavarde", lesson: "Un numéro pour l’utilisateur, le détail pour le journal.",
      items: [person("x", "visitor", 45), thing("s", "screen", 160, FLOOR, { label: "La page d’erreur" }), thing("c", "code", 252, 168, { hidden: true, state: "bad", label: "Version, SQL" }), thing("j", "book", 330, FLOOR, { label: "Journal" }), person("l", "lina", 430, { flip: true }), thing("n", "ticket", 160, 108, { hidden: true, label: "Référence 7F3A" })],
      frames: [
        { title: "Quelque chose échoue", text: "Une donnée inattendue, une erreur. Cela arrive dans tous les logiciels.", set: { s: { state: "bad" }, x: { say: "Ah ?" } } },
        { title: "La page raconte tout", text: "Version du serveur, chemin des fichiers, requête en cause. Le visiteur sait maintenant où chercher.", set: { c: back, x: { say: "Très instructif" } }, wires: [{ from: "s", to: "c", tone: "bad" }] },
        { title: "Le détail change de place", text: "Lina l’envoie au journal, que seule l’équipe peut lire. Les mots de passe et les jetons n’y figurent pas.", set: { c: { state: undefined, x: 330, y: 130, label: undefined }, l: { x: 375 }, x: { say: undefined } }, wires: [{ from: "c", to: "j", tone: "ok" }] },
        { title: "La page reste simple", text: "Un message neutre et une référence. Le support retrouve la bonne ligne en quelques secondes.", set: { s: { state: "ok" }, n: back, c: gone, j: { state: "ok" }, l: { say: "7F3A, trouvé" } }, wires: [{ from: "s", to: "j", tone: "ok" }] },
      ] },
    { name: "Une clé dans le code", lesson: "Un secret publié est un secret à remplacer.",
      items: [person("k", "koffi", 45), thing("c", "code", 110, FLOOR, { label: "Son code" }), thing("y", "key", 110, 140, { state: "glow" }), thing("d", "app", 215, FLOOR, { label: "Dépôt public" }), thing("v", "vault", 215, FLOOR, { hidden: true, label: "Coffre à secrets" }), thing("r", "robot", 330, FLOOR, { hidden: true, state: "bad", label: "Robot inconnu" })],
      frames: [
        { title: "Juste pour un essai", text: "Koffi écrit la clé du cloud dans un fichier. Il la retirera plus tard, c’est promis.", set: { k: { say: "Je l’enlève ce soir" } } },
        { title: "Elle part avec le code", text: "Des robots parcourent les dépôts publics sans arrêt. La clé peut être lue dans la minute.", set: { y: { x: 215, y: 140, state: "bad" }, r: back }, wires: [{ from: "r", to: "y", tone: "bad" }] },
        { title: "L’effacer ne suffit pas", text: "Elle reste dans l’historique et chez ceux qui l’ont copiée. On la révoque d’abord, puis on cherche si elle a servi.", set: { y: { say: "Révoquée" }, k: { say: undefined }, r: gone } },
        { title: "Le code ne connaît plus que le nom", text: "Le programme demande la clé au coffre quand il démarre. Et un contrôle arrête tout secret avant l’envoi au dépôt.", set: { y: gone, v: back, d: { x: 335 }, c: { state: "ok" }, k: { say: "C’est mieux rangé" } }, wires: [{ from: "c", to: "v", tone: "ok" }] },
      ] },
    { name: "Le contrôle en panne", lesson: "Dans le doute, le programme garde fermé.",
      items: [...seat("x", "visitor", "left"), terminal("e", "left", "$ dossier 114"), thing("s", "server", 172, FLOOR, { label: "Portail" }), thing("r", "server", 238, FLOOR, { state: "ok", label: "Droits" }), thing("f", "app", 205, 108, { label: "Dossier 114" }), ...seat("l", "lina", "right", { hidden: true }), terminal("c", "right", "$ si erreur", { label: "Code du portail" })],
      frames: [
        { title: "D’habitude", text: "Le portail interroge le service des droits. Pas d’autorisation, pas de dossier.", set: { c: { state: "$ droits ?|oui : ouvrir|non : arrêter" }, e: { state: "$ dossier 114|droits : non" } }, wires: [{ from: "x-o", to: "s" }, { from: "r", to: "s", tone: "ok" }] },
        { title: "Le service ne répond plus", text: "Le programme reçoit une erreur. Quelqu’un avait écrit : « en cas d’erreur, continuer ».", set: { r: { state: "off" }, e: { state: "$ dossier 114|droits : ..." } }, wires: [{ from: "s", to: "r", tone: "bad" }], then: [
          { set: { c: { state: "$ si erreur|!continuer" } }, wires: [{ from: "s", to: "r", tone: "bad" }] },
        ] },
        { title: "Tout le monde entre", text: "C’est l’échec ouvert (fail open). Il suffit alors de provoquer la panne pour passer.", set: { f: { state: "bad" }, e: { state: "$ dossier 114|!ouvert" } }, wires: [{ from: "s", to: "x-o", tone: "bad" }] },
        { title: "La même panne, bien écrite", text: "Sans réponse claire, le dossier reste fermé et une alerte part. Exception à prévoir : une issue de secours, elle, doit s’ouvrir.", set: { f: { state: undefined }, c: { state: "$ si erreur|arrêter" }, e: { state: "$ dossier 114|réessayez" } }, then: [
          { set: { ...seated("l", true), c: { state: "$ si erreur|arrêter|alerter Lina", label: undefined } }, wires: [{ from: "s", to: "l-o", tone: "ok" }] },
        ] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "logiciel-commerce": {
    items: [person("i", "idriss", 45), person("l", "lina", 110), thing("s", "sheet", 175, FLOOR, { state: "1", label: "Besoin" }), thing("e", "building", 335, FLOOR, { hidden: true, label: "Éditeur" }), thing("o", "lens", 262, 172, { hidden: true }), thing("p", "parcel", 335, 100, { hidden: true, size: 0.7 }), thing("b", "screen", 235, FLOOR, { hidden: true, label: "Banc d’essai" }), person("n", "nadege", -30), thing("v", "vault", 235, FLOOR, { hidden: true, label: "Code en séquestre" }), thing("m", "server", 175, FLOOR, { hidden: true, label: "En service" }), thing("c", "envelope", 290, 130, { hidden: true, state: "ok", label: "Correctif" }), thing("d", "disk", 175, 110, { hidden: true, label: "Données" }), thing("w", "server", 252, FLOOR, { hidden: true, label: "Nouveau" })],
    frames: [
      { set: { i: { say: "Une vraie compta" }, s: { state: "2" } } },
      { set: { i: { say: undefined }, l: { x: 170, say: "Qui le corrige ?" }, s: { x: 110 }, e: back, o: back }, wires: [{ from: "o", to: "e" }] },
      { set: { o: gone, b: { hidden: false, state: "ok" }, p: { hidden: false, x: 287, y: FLOOR }, l: { x: 170, say: "Il appelle dehors ?" } }, wires: [{ from: "b", to: "e", tone: "bad" }] },
      { set: { b: gone, p: gone, v: back, s: { state: "4", label: "Contrat" }, l: { x: 170 }, i: { x: -30 }, n: { x: 45, say: "Support jusqu’en 2032" } }, wires: [{ from: "e", to: "v", tone: "ok" }] },
      { set: { v: gone, m: { hidden: false, state: "ok" }, c: { hidden: false, x: 235 }, l: { x: 60, say: "On suit les avis" }, n: { x: -30 }, s: { x: 110 } }, wires: [{ from: "e", to: "c" }, { from: "c", to: "m", tone: "ok" }] },
      { set: { c: gone, e: { state: "off", label: "Fin de support" }, m: { state: "off", label: "Arrêté" }, d: { hidden: false, x: 252 }, w: { hidden: false, state: "ok" }, l: { say: "Sans surprise" } }, wires: [{ from: "m", to: "w", tone: "ok" }] },
    ],
  },
  "logiciel-libre": {
    items: [person("l", "lina", 38), thing("a", "server", 110, FLOOR, { label: "Registre privé" }), thing("m", "machine", 212, FLOOR, { label: "Construction" }), thing("b", "server", 312, FLOOR, { label: "Registre public" }), thing("p", "parcel", 125, 115, { state: "ok", label: "Version 1.4" }), thing("n", "sheet", 110, 115, { hidden: true, state: "1", size: 0.6 }), thing("q", "parcel", 360, 115, { hidden: true, state: "bad", label: "Version 99.0" }), person("x", "thief", 430, { flip: true }), thing("w", "wall", 262, FLOOR, { hidden: true, size: 0.8 }), thing("k", "padlock", 212, 100, { hidden: true, label: "Origine fixée" })],
    frames: [
      { set: { l: { say: "À nous" } }, wires: [{ from: "a", to: "m", tone: "ok" }] },
      { set: { n: { hidden: false, x: 290, y: 105, label: "Le nom" }, x: { x: 368, say: "Libre !" }, l: { say: undefined } } },
      { set: { n: gone, q: { hidden: false, x: 312 }, x: { x: 372, say: "Voilà" } }, wires: [{ from: "x", to: "b", tone: "bad" }] },
      { set: { x: { x: 430 }, q: { x: 268, y: FLOOR, label: undefined }, m: { say: "99 bat 1.4" } }, wires: [{ from: "b", to: "m", tone: "bad" }] },
      { set: { q: { x: 312, y: 115, label: "Version 99.0" }, w: back, k: back, l: { say: "Chez nous" } }, wires: [{ from: "a", to: "m", tone: "ok" }] },
    ],
  },
  "debordement-tampon": {
    items: [person("x", "visitor", 40), ...CELLS.map((x, i) => thing(`c${i}`, "block", x, 165, i === 1 ? { label: "Le nom : 16 octets" } : {})), thing("t", "sheet", 40, 95, { hidden: true, state: "1", size: 0.6 }), thing("k", "seal", 252, 168, { hidden: true, size: 0.75, label: "Canari" }), thing("a", "block", 304, 165, { state: "ok", label: "Adresse" }), thing("r", "robot", 365, FLOOR, { label: "Programme" }), thing("g", "bug", 330, 85, { hidden: true, size: 0.8 }), person("l", "lina", -30)],
    frames: [
      { set: { x: { say: "Juste un prénom" }, c0: { state: "warm" }, c1: { state: "warm" } }, wires: [{ from: "a", to: "r", tone: "ok" }] },
      { set: { x: { say: "Un nom très, très long" }, ...cells("bad"), a: { state: "bad" } } },
      { set: { g: back, r: { state: "bad", say: "Où ?" }, x: { say: undefined } }, wires: [{ from: "a", to: "g", tone: "bad" }] },
      { set: { g: gone, k: { hidden: false, state: "bad" }, a: { state: "ok" }, r: { state: undefined, say: "Stop" } } },
      { set: { ...cells(undefined), k: { state: undefined }, x: { x: -30 }, l: { x: 40, say: "Quinze lettres au plus" }, r: { say: undefined } }, wires: [{ from: "a", to: "r", tone: "ok" }] },
    ],
  },
  concurrence: {
    items: [...seat("a", "awa", "left"), terminal("e", "left", "$ demande A"), thing("d", "disk", 200, FLOOR, { label: "Solde : 100 $" }), thing("p", "padlock", 200, 146, { hidden: true, size: 0.7 }), thing("c1", "coins", 170, 96, { hidden: true }), thing("c2", "coins", 230, 96, { hidden: true }), ...seat("b", "samuel", "right"), terminal("j", "right", "$ demande B")],
    frames: [
      { set: { e: { state: "$ demande A|retirer 100 $" }, j: { state: "$ demande B|retirer 100 $" } }, wires: [{ from: "a-o", to: "d" }, { from: "b-o", to: "d" }] },
      { set: { e: { state: "$ demande A|lit : 100 $" }, j: { state: "$ demande B|lit : 100 $" } }, wires: [{ from: "d", to: "a-o" }, { from: "d", to: "b-o" }] },
      { set: { e: { state: "$ demande A|lit : 100 $|retire 100 $" }, c1: back, d: { label: "Solde : 0 $" } }, wires: [{ from: "a-o", to: "d", tone: "ok" }], then: [
        { set: { j: { state: "$ demande B|lit : 100 $|!retire 100 $" }, c2: { hidden: false, state: "bad" }, d: { state: "bad", label: "Sortis : 200 $" } }, wires: [{ from: "b-o", to: "d", tone: "bad" }] },
      ] },
      { set: { c1: gone, c2: gone, p: back, d: { state: undefined, label: "Solde : 100 $" }, e: { state: "$ demande A|prend le verrou" }, j: { state: "$ demande B|attend" } }, wires: [{ from: "a-o", to: "d", tone: "ok" }], then: [
        { set: { e: { state: "$ demande A|lit : 100 $|retire 100 $" }, c1: back, d: { label: "Solde : 0 $" } }, wires: [{ from: "a-o", to: "d", tone: "ok" }] },
      ] },
      { set: { e: { state: "$ demande A|terminé" }, j: { state: "$ demande B|prend le verrou" } }, wires: [{ from: "b-o", to: "d", tone: "ok" }], then: [
        { set: { j: { state: "$ demande B|lit : 0 $|aucun retrait" }, p: gone }, wires: [{ from: "b-o", to: "d", tone: "ok" }] },
      ] },
    ],
  },
  "validation-entrees": {
    items: [...seat("x", "visitor", "left"), terminal("e", "left", "$ demande", { y: 116, label: "Ce qui arrive" }), thing("s", "server", 196, FLOOR, { label: "Serveur" }), terminal("j", "right", "$ reçu", { x: 214, y: 116, label: "Ce que fait le serveur" }), thing("b", "disk", 276, FLOOR, { label: "Base" }), thing("p", "app", 350, FLOOR, { label: "Page" })],
    frames: [
      { set: { e: { state: "$ demande|%2e%2e/config" }, j: { state: "$ reçu|%2e%2e/config" } }, wires: [{ from: "x-o", to: "s" }] },
      { set: { j: { state: "$ décoder|../config" } } },
      { set: { j: { state: "$ forme|A + 4 chiffres|!../config : non" } }, then: [
        { set: { e: { state: "$ demande|A1042" }, j: { state: "$ forme|A + 4 chiffres" } }, wires: [{ from: "x-o", to: "s" }] },
        { set: { j: { state: "$ forme|A + 4 chiffres|A1042 : oui" } } },
      ] },
      { set: { e: { state: "$ demande|né en 2090" }, j: { state: "$ sens|!2090 : à venir" } }, wires: [{ from: "x-o", to: "s" }], then: [
        { set: { e: { state: "$ demande|né en 1990" }, j: { state: "$ sens|1990 : possible" } }, wires: [{ from: "x-o", to: "s" }] },
      ] },
      { set: { e: { state: "$ demande|nom : D’Almeida" }, j: { state: "$ requête|nom = ?" } }, wires: [{ from: "x-o", to: "s" }], then: [
        { set: { j: { state: "$ requête|nom = ?|? : D’Almeida" } }, wires: [{ from: "s", to: "b", tone: "ok" }] },
      ] },
      { set: { j: { state: "$ afficher|< devient &lt;" } }, wires: [{ from: "b", to: "s", tone: "ok" }], then: [{ set: { p: { state: "open" } }, wires: [{ from: "s", to: "p", tone: "ok" }] }] },
    ],
  },
};
