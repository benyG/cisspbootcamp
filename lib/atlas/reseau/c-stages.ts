import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 4, rooms equipements and liaisons, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "reseau-c", name, title });

export const PICTURES: Record<string, Illustration> = {
  "commutateur-routeur": widget("domaines", "Changez l’appareil, comptez les domaines"),
  "pare-feu": widget("premiere-regle", "Déplacez une règle, suivez le paquet"),
  "supports-transmission": widget("support", "Donnez la distance et le milieu, lisez le choix"),
  tls: widget("allers-retours", "Comparez les versions, comptez les allers-retours"),
  ipsec: widget("paquet", "Ouvrez le paquet, champ par champ"),
  "courriel-authentifie": widget("verdict", "Changez l’expéditeur, lisez le verdict"),

  nac: { kind: "stage", cases: [
    { name: "Le visiteur", lesson: "Un inconnu n’est pas un ennemi : il a son réseau à lui.",
      items: [person("v", "visitor", 40), thing("pc", "laptop", 105, FLOOR, { label: "Son poste" }), thing("sw", "switch", 195, FLOOR, { label: "Commutateur" }), thing("r", "server", 195, 92, { label: "RADIUS" }), thing("f", "server", 345, FLOOR, { label: "Dossiers" }), thing("net", "cloud", 345, 85, { label: "Internet" })],
      frames: [
        { title: "Une prise libre", text: "Il branche son ordinateur en salle de réunion. Le lien s’allume, le port reste fermé.", set: { v: { say: "Une prise !" } }, wires: [{ from: "pc", to: "sw" }] },
        { title: "Personne ne le connaît", text: "Le commutateur demande qui se branche. Ce poste n’a pas de certificat de la maison.", set: { sw: { say: "Qui êtes-vous ?" } }, wires: [{ from: "pc", to: "sw", tone: "bad" }, { from: "sw", to: "r", tone: "bad" }] },
        { title: "Internet, et rien d’autre", text: "Il est rangé dans le réseau des visiteurs. Il lit ses courriels, et les dossiers ne sont pas joignables depuis là.", set: { v: { say: "Ça marche" } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "net", tone: "ok" }] },
      ] },
    { name: "Le poste en retard", lesson: "Bonne identité, mauvais état : on répare d’abord.",
      items: [person("awa", "awa", 40), thing("pc", "laptop", 105, FLOOR, { label: "Poste d’Awa" }), thing("sw", "switch", 195, FLOOR, { label: "Commutateur" }), thing("r", "server", 195, 105, { label: "RADIUS" }), thing("m", "server", 290, FLOOR, { label: "Mises à jour" }), thing("f", "server", 352, 96, { label: "Dossiers" })],
      frames: [
        { title: "Retour de trois mois d’absence", text: "Le certificat est vérifié et le serveur reconnaît le poste d’Awa. L’autorisation réseau dépend encore des mesures qui décrivent son état.", set: { r: { say: "Identité : bonne" } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "r", tone: "ok" }] },
        { title: "Et l’état du poste ?", text: "Le poste est bien connu, mais il manque les correctifs attendus. Le contrôle de posture permet d’adapter l’accès avant d’ouvrir le réseau normal.", set: { pc: { state: "bad" }, r: { say: "Pas à jour" } }, wires: [{ from: "pc", to: "sw" }, { from: "sw", to: "r", tone: "bad" }] },
        { title: "La quarantaine", text: "Un réseau étroit, avec un seul serveur utile : celui des mises à jour.", set: { awa: { say: "Vingt minutes ?" } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "m", tone: "ok" }] },
        { title: "De nouveau conforme", text: "Le poste est vérifié encore une fois, puis il retrouve son réseau habituel.", set: { pc: { state: undefined }, awa: { say: "Au travail" } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "f", tone: "ok" }] },
      ] },
    { name: "La caméra imitée", lesson: "Une adresse MAC se copie : ce qu’elle ouvre doit être étroit.",
      items: [thing("p", "camera", 105, 130, { label: "Caméra du parking", size: 1.3 }), person("x", "thief", -40), thing("pc", "laptop", 100, FLOOR, { hidden: true, state: "bad", label: "Même adresse" }), thing("sw", "switch", 200, FLOOR, { label: "Commutateur" }), thing("r", "server", 200, 105, { label: "RADIUS" }), thing("i", "server", 280, FLOOR, { label: "Vidéo" }), thing("f", "server", 355, FLOOR, { label: "Dossiers" })],
      frames: [
        { title: "Elle ne sait pas répondre", text: "Cette vieille caméra ne connaît pas 802.1X. Après une attente, le commutateur envoie son adresse MAC à la place : c’est le MAB.", set: { sw: { say: "Silence…" } }, wires: [{ from: "p", to: "sw" }, { from: "sw", to: "r" }] },
        { title: "Un accès à sa mesure", text: "L’adresse est dans la liste. La caméra parle au serveur vidéo, et à lui seul.", wires: [{ from: "p", to: "sw", tone: "ok" }, { from: "sw", to: "i", tone: "ok" }] },
        { title: "L’adresse est écrite dessus", text: "Un intrus la recopie sur son ordinateur et prend le câble. Pour le réseau, la caméra est toujours là.", set: { p: gone, x: { x: 40, say: "Je suis la caméra" }, pc: { hidden: false } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "i", tone: "ok" }] },
        { title: "Elle se met à chercher des dossiers", text: "Son réseau ne l’y mène pas, et une caméra ne fait jamais cela. Le port se ferme et l’alerte part.", set: { x: { say: "Plus rien…" }, r: { say: "Port fermé" }, sw: { state: "bad" } }, wires: [{ from: "pc", to: "sw", tone: "bad" }] },
      ] },
    { name: "Après l’entrée", lesson: "L’admission n’est pas acquise pour la journée.",
      items: [person("idriss", "idriss", 40), thing("pc", "laptop", 105, FLOOR, { label: "Son poste" }), thing("sw", "switch", 195, FLOOR, { label: "Commutateur" }), thing("r", "server", 195, 105, { label: "RADIUS" }), thing("e", "screen", 325, 115, { label: "Alertes EDR" }), thing("f", "server", 325, FLOOR, { label: "Dossiers" })],
      frames: [
        { title: "À 9 h, tout va bien", text: "Poste conforme, port ouvert. Idriss travaille.", set: { idriss: { say: "Bonjour" } }, wires: [{ from: "pc", to: "sw", tone: "ok" }, { from: "sw", to: "f", tone: "ok" }] },
        { title: "À 11 h, un programme se comporte mal", text: "L’EDR repère un programme malveillant. Sans contrôle après admission, le port resterait ouvert.", set: { pc: { state: "bad" }, e: { state: "bad" } }, wires: [{ from: "pc", to: "sw", tone: "bad" }, { from: "sw", to: "f", tone: "bad" }] },
        { title: "Le serveur change d’avis", text: "L’alerte arrive au contrôle d’accès. Il envoie au commutateur un ordre de changement (CoA).", set: { r: { say: "Isolez ce port" } }, wires: [{ from: "e", to: "r", tone: "ok" }, { from: "r", to: "sw", tone: "ok" }] },
        { title: "Isolé en quelques secondes", text: "Le poste reste allumé pour l’enquête, mais ne joint plus les dossiers. Idriss reçoit une machine de prêt.", set: { idriss: { say: "On m’en prête un" } }, wires: [{ from: "pc", to: "sw" }] },
      ] },
  ] },

  "acces-distant": { kind: "stage", cases: [
    { name: "Complet ou partagé", lesson: "Le tunnel partagé allège le siège et déplace la surveillance vers le poste.",
      items: [person("awa", "awa", 40), thing("pc", "laptop", 105, FLOOR, { label: "Chez Awa" }), thing("s", "building", 330, FLOOR, { label: "Le siège" }), thing("net", "cloud", 200, 75, { label: "Internet" }), thing("g", "gauge", 230, FLOOR, { state: "90", label: "Lien du siège" })],
      frames: [
        { title: "Tunnel complet", text: "Les dossiers comme la visioconférence passent par le siège. Tout est filtré et noté, et le lien du siège se remplit.", set: { awa: { say: "Ça coupe…" } }, wires: [{ from: "pc", to: "s", tone: "ok" }, { from: "s", to: "net", tone: "ok" }] },
        { title: "Tunnel partagé", text: "Seul le travail interne prend le tunnel. La visioconférence sort en direct, et le lien respire.", set: { g: { state: "30" }, awa: { say: "C’est fluide" } }, wires: [{ from: "pc", to: "s", tone: "ok" }, { from: "pc", to: "net", tone: "ok" }] },
        { title: "Ce que le siège ne voit plus", text: "Une page piégée atteint le poste sans croiser le filtre du siège. Et le poste a toujours un pied dans la maison.", set: { pc: { state: "bad" } }, wires: [{ from: "net", to: "pc", tone: "bad" }, { from: "pc", to: "s", tone: "bad" }] },
        { title: "Le compromis courant", text: "Tout passe par le tunnel, sauf une courte liste de services connus. Et le poste porte ses propres protections.", set: { pc: { state: undefined }, g: { state: "50" }, awa: { say: "Liste courte" } }, wires: [{ from: "pc", to: "s", tone: "ok" }, { from: "pc", to: "net", tone: "ok" }] },
      ] },
    { name: "VPN, puis ZTNA", lesson: "Le VPN ouvre un réseau, le ZTNA ouvre une application.",
      items: [...seat("awa", "awa", "left"), terminal("e", "left", "$ VPN"), thing("g", "server", 196, FLOOR, { label: "Passerelle VPN" }), thing("z", "app", 196, FLOOR, { hidden: true, label: "Service ZTNA" }), thing("a", "server", 340, 64, { size: 0.7, label: "Dossiers" }), thing("b", "server", 340, 134, { size: 0.7, label: "Paie" }), thing("c", "server", 340, FLOOR, { size: 0.7, label: "Sauvegardes" }), thing("bug", "bug", 112, 148, { hidden: true, size: 0.7 })],
      frames: [
        { title: "Awa veut un dossier", text: "Le VPN l’authentifie et la pose dans le réseau interne. Elle utilise une application, trois serveurs sont à portée.", set: { e: { state: "$ VPN|Awa : oui|3 serveurs vus" } }, wires: [{ from: "awa-o", to: "g", tone: "ok" }, { from: "g", to: "a", tone: "ok" }, { from: "g", to: "b" }, { from: "g", to: "c" }] },
        { title: "Son poste est infecté", text: "Le programme malveillant emprunte le même chemin. Il essaie tout ce que le réseau lui montre.", set: { bug: { hidden: false }, "awa-o": { state: "bad" }, e: { state: "$ balayage|!3 serveurs vus" } }, wires: [{ from: "awa-o", to: "g", tone: "bad" }, { from: "g", to: "a", tone: "bad" }, { from: "g", to: "b", tone: "bad" }, { from: "g", to: "c", tone: "bad" }] },
        { title: "La même scène avec le ZTNA", text: "Un service vérifie Awa et l’état du poste, puis la relie à l’application des dossiers. Le reste ne lui répond pas.", set: { bug: gone, "awa-o": { state: undefined }, g: gone, z: { hidden: false }, e: { state: "$ ZTNA|Awa : oui|poste : sain" } }, wires: [{ from: "awa-o", to: "z", tone: "ok" }], then: [{ set: { z: { state: "open" }, e: { state: "$ ZTNA|dossiers : oui|le reste : rien" } }, wires: [{ from: "awa-o", to: "z", tone: "ok" }, { from: "z", to: "a", tone: "ok" }] }] },
        { title: "Le poste cesse d’être conforme", text: "L’accès se ferme en cours de session. Le dégât possible se limitait à une application.", set: { bug: { hidden: false }, "awa-o": { state: "bad" }, z: { state: undefined }, e: { state: "$ ZTNA|!poste : infecté|accès fermé" } }, wires: [{ from: "awa-o", to: "z", tone: "bad" }] },
      ] },
    { name: "Le bastion", lesson: "Un seul passage, un compte par personne, une trace.",
      items: [...seat("p", "courier", "left"), terminal("e", "left", "$ demande", { y: 116 }), thing("m", "phone", 144, FLOOR, { hidden: true, state: "ring", size: 0.7 }), thing("b", "server", 190, FLOOR, { label: "Bastion" }), thing("s", "server", 270, FLOOR, { label: "Serveur 12" }), thing("n", "server", 346, FLOOR, { label: "Serveur 13" }), terminal("j", "right", "$ journal", { x: 216, y: 116, label: "Enregistré par le bastion" })],
      frames: [
        { title: "Le prestataire arrive à l’heure dite", text: "Son accès est ouvert pour deux heures, à la suite d’une demande approuvée.", set: { e: { state: "$ demande|14 h à 16 h|approuvée" } } },
        { title: "Il prouve deux choses", text: "Son compte personnel, puis un second facteur. Le mot de passe de l’équipe ne sort jamais.", set: { e: { state: "$ ssh bastion|son compte : ok" } }, wires: [{ from: "p-o", to: "b" }], then: [
          { set: { m: { hidden: false }, e: { state: "$ ssh bastion|son compte : ok|2e facteur ?" } }, wires: [{ from: "p-o", to: "b" }] },
          { set: { m: gone, e: { state: "$ ssh bastion|entré" }, j: { state: "$ journal|14:02 entrée" } }, wires: [{ from: "p-o", to: "b", tone: "ok" }] },
        ] },
        { title: "Il travaille, et cela s’écrit", text: "Le bastion ouvre la session vers le serveur 12, et vers lui seul. Les commandes sont enregistrées.", set: { e: { state: "$ serveur 12|relance l’appli" }, j: { state: "$ journal|14:02 entrée|14:05 relancer" } }, wires: [{ from: "p-o", to: "b", tone: "ok" }, { from: "b", to: "s", tone: "ok" }], then: [
          { set: { e: { state: "$ serveur 13|!hors demande" }, j: { state: "$ journal|14:05 relancer|!14:09 srv 13" } }, wires: [{ from: "p-o", to: "b", tone: "bad" }] },
        ] },
        { title: "Deux heures plus tard", text: "La session se ferme toute seule. En cas de doute, on relit qui a fait quoi.", set: { e: { state: "$ ssh bastion|session fermée" }, j: { state: "$ journal|!14:09 srv 13|16:00 fermé" } } },
      ] },
    { name: "Le bureau virtuel", lesson: "La donnée ne voyage pas, tant que le presse-papiers reste fermé.",
      items: [person("idriss", "idriss", 40), thing("pc", "laptop", 110, FLOOR, { label: "Chez Idriss" }), thing("v", "screen", 260, 130, { label: "Bureau, au siège" }), thing("f", "folder", 350, FLOOR, { state: "open", label: "Paie" }), person("x", "thief", 440, { flip: true })],
      frames: [
        { title: "Il voit l’écran, pas le fichier", text: "Le fichier de paie s’ouvre au siège. Seules les images traversent, et ses frappes au clavier repartent.", set: { idriss: { say: "Comme au bureau" } }, wires: [{ from: "f", to: "v", tone: "ok" }, { from: "v", to: "pc", tone: "ok" }] },
        { title: "Le portable est volé", text: "Rien n’y est rangé. Idriss le signale et sa session est fermée depuis le siège.", set: { x: { x: 156, say: "Il est vide…" }, idriss: { x: 40 } } },
        { title: "Un réglage oublié", text: "Le presse-papiers est partagé. Un copier-coller, et la paie se trouve sur le poste.", set: { x: { x: 440 }, f: { x: 172, state: "bad", label: "Copie" }, idriss: { say: "Juste une copie" } }, wires: [{ from: "v", to: "f", tone: "bad" }, { from: "f", to: "pc", tone: "bad" }] },
      ] },
  ] },

  "voix-visio": { kind: "stage", cases: [
    { name: "La nuit au standard", lesson: "Un plafond et une alerte coûtent moins cher qu’une facture.",
      items: [thing("ck", "clock", 275, 95, { state: "11", label: "Samedi, 23 h" }), thing("pbx", "server", 140, FLOOR, { label: "Standard" }), person("x", "thief", -40), thing("a", "antenna", 275, FLOOR, { label: "Numéro surtaxé" }), thing("c", "coins", 345, FLOOR, { hidden: true }), thing("c2", "coins", 382, FLOOR, { hidden: true }), thing("c3", "coins", 364, 176, { hidden: true }), thing("s", "siren", 160, 105, { hidden: true, state: "on" })],
      frames: [
        { title: "Une boîte vocale au code 0000", text: "Elle date de l’installation. L’intrus l’essaie en premier.", set: { x: { x: 50, say: "0000, bien sûr" } }, wires: [{ from: "x", to: "pbx", tone: "bad" }] },
        { title: "Le standard appelle pour lui", text: "Il active un renvoi vers un numéro surtaxé à l’étranger, qui lui reverse une part. Les lignes s’occupent toute la nuit.", set: { pbx: { state: "bad" }, c: { hidden: false } }, wires: [{ from: "pbx", to: "a", tone: "bad" }, { from: "a", to: "c", tone: "bad" }] },
        { title: "Lundi, la facture", text: "Deux nuits, des milliers de minutes. L’opérateur facture un trafic bien parti de la mutuelle.", set: { x: { x: -40 }, ck: { state: "8", label: "Lundi, 8 h" }, c2: { hidden: false }, c3: { hidden: false }, pbx: { say: "4 000 minutes" } } },
        { title: "La même nuit, avec trois réglages", text: "Pas de code d’usine, pas d’international hors des heures, un plafond. Le premier essai déclenche une alerte.", set: { x: { x: 50, say: "Rien ne part" }, ck: { state: "11", label: "Samedi, 23 h" }, pbx: { state: "ok" }, c: gone, c2: gone, c3: gone, s: { hidden: false } }, wires: [{ from: "x", to: "pbx", tone: "bad" }] },
      ] },
    { name: "La voix connue", lesson: "On vérifie par un canal que l’on a choisi soi-même.",
      items: [person("idriss", "idriss", 60), thing("ph", "phone", 125, FLOOR, { state: "ring", label: "Nadège, 101" }), person("x", "thief", 345, { flip: true }), person("n", "nadege", 440, { flip: true }), thing("b", "book", 220, FLOOR, { hidden: true, state: "ok", label: "Annuaire" })],
      frames: [
        { title: "Le bon numéro s’affiche", text: "L’appelant l’a choisi. L’écran montre ce qu’on lui a dit de montrer.", set: { idriss: { say: "C’est Nadège" } }, wires: [{ from: "x", to: "ph", tone: "bad" }] },
        { title: "Et la bonne voix", text: "Quelques enregistrements publics suffisent pour l’imiter. La demande est urgente, et surtout secrète.", set: { x: { say: "Un virement, vite" } }, wires: [{ from: "x", to: "ph", tone: "bad" }] },
        { title: "Il raccroche et cherche le numéro", text: "Pas celui de l’appel : celui de l’annuaire. C’est la procédure, pour tout le monde.", set: { ph: { state: undefined, label: "Téléphone" }, idriss: { say: "Je vous rappelle" }, b: { hidden: false } } },
        { title: "La vraie Nadège répond", text: "Elle n’a rien demandé. L’appel est signalé, et personne ne reproche à Idriss d’avoir vérifié.", set: { x: { x: 440 }, b: gone, n: { x: 345, say: "Ce n’était pas moi" } }, wires: [{ from: "ph", to: "n", tone: "ok" }] },
      ] },
    { name: "La réunion", lesson: "On sait qui est là, ce qui s’enregistre, et où cela part.",
      items: [person("awa", "awa", 40), person("koffi", "koffi", 85), thing("s", "screen", 250, 160, { label: "Réunion" }), person("x", "thief", 440, { flip: true }), thing("d", "door", 317, FLOOR, { hidden: true, label: "Salle d’attente" }), thing("r", "camera", 250, 75, { hidden: true, state: "on", label: "Enregistrement" })],
      frames: [
        { title: "Un lien toujours identique", text: "Il a servi à vingt réunions et circule dans dix courriels. Quelqu’un l’a gardé.", set: { x: { x: 365, say: "J’écoute" } }, wires: [{ from: "x", to: "s", tone: "bad" }] },
        { title: "Un participant sans nom", text: "Personne ne pose la question. On vient de citer un adhérent et sa maladie.", set: { s: { state: "bad" }, koffi: { say: "Qui est « Invité 3 » ?" } }, wires: [{ from: "x", to: "s", tone: "bad" }] },
        { title: "Un lien par réunion, une salle d’attente", text: "Awa fait entrer ceux qu’elle attend, un par un. Les autres restent à la porte.", set: { s: { state: "ok" }, d: { hidden: false }, awa: { say: "Je vous fais entrer" } }, wires: [{ from: "koffi", to: "s", tone: "ok" }] },
        { title: "Avant d’enregistrer", text: "On le dit, on dit pourquoi, où le fichier va et quand il sera effacé. Le robot de transcription suit la même règle.", set: { x: { x: 440 }, d: gone, r: { hidden: false }, awa: { say: "J’enregistre ?" } } },
      ] },
  ] },

  sase: { kind: "stage", cases: [
    { name: "Le détour par le siège", lesson: "Le contrôle vient à l’utilisateur, au lieu de l’inverse.",
      items: [person("awa", "awa", 40), thing("pc", "laptop", 105, FLOOR, { label: "Chez Awa" }), thing("h", "building", 340, FLOOR, { label: "Siège" }), thing("a", "app", 188, 75, { state: "open", label: "Suite en ligne" }), thing("p", "shield", 215, 170, { hidden: true, label: "Point de présence" })],
      frames: [
        { title: "Le chemin d’avant", text: "Le trafic va au siège, y est filtré, puis repart vers Internet. Deux fois le voyage, pour une page.", wires: [{ from: "pc", to: "h", tone: "ok" }, { from: "h", to: "a", tone: "ok" }] },
        { title: "Lundi, 9 h", text: "Trois cents personnes font le même détour. Le siège sature, et tout le monde attend.", set: { h: { state: "bad" }, awa: { say: "C’est long…" } }, wires: [{ from: "pc", to: "h", tone: "bad" }, { from: "h", to: "a", tone: "bad" }] },
        { title: "Un contrôle près de chez elle", text: "Le même filtrage tourne au point de présence le plus proche. Le siège n’est plus sur le chemin.", set: { h: { state: undefined }, p: { hidden: false }, awa: { say: "Bien mieux" } }, wires: [{ from: "pc", to: "p", tone: "ok" }, { from: "p", to: "a", tone: "ok" }] },
        { title: "Le siège y entre aussi", text: "Les agences rejoignent le même service par leur SD-WAN. Une liste de règles pour tout le monde : voilà le SASE.", wires: [{ from: "pc", to: "p", tone: "ok" }, { from: "h", to: "p", tone: "ok" }, { from: "p", to: "a", tone: "ok" }] },
      ] },
    { name: "La même règle partout", lesson: "La décision suit la personne, l’appareil et la donnée, pas le lieu.",
      items: [person("idriss", "idriss", 40), thing("pc", "laptop", 105, FLOOR, { label: "Au bureau" }), thing("p", "shield", 215, 180, { label: "SSE" }), thing("a", "app", 340, 95, { state: "open", label: "Partage en ligne" }), thing("f", "folder", 340, FLOOR, { label: "Salaires" })],
      frames: [
        { title: "Il ouvre le partage en ligne", text: "Personne connue, poste conforme, service permis. Trois vérifications, en une fraction de seconde.", set: { idriss: { say: "Mes tableaux" } }, wires: [{ from: "pc", to: "p", tone: "ok" }, { from: "p", to: "a", tone: "ok" }] },
        { title: "Il partage un fichier avec tous", text: "Le CASB lit l’action, pas seulement l’adresse du site. Des salaires avec un lien public : l’envoi s’arrête.", set: { p: { say: "Pas en public" }, f: { state: "bad" } }, wires: [{ from: "pc", to: "p", tone: "bad" }] },
        { title: "Le soir, à l’hôtel", text: "Autre réseau, même réponse. La règle n’est pas attachée au bureau.", set: { pc: { label: "À l’hôtel" }, p: { say: "Toujours pas" } }, wires: [{ from: "pc", to: "p", tone: "bad" }] },
        { title: "La demande qui passe", text: "Le même fichier, partagé avec Nadège seulement. L’action est prévue, elle aboutit.", set: { f: { state: "open" }, idriss: { say: "Pour Nadège" } }, wires: [{ from: "pc", to: "p", tone: "ok" }, { from: "p", to: "f", tone: "ok" }] },
      ] },
    { name: "Le jour de la panne", lesson: "Un seul fournisseur, un seul point à prévoir.",
      items: [person("theo", "theo", 40), thing("pc", "laptop", 110, FLOOR, { label: "Les postes" }), thing("p", "shield", 215, 112, { label: "SSE" }), thing("a", "app", 340, 95, { state: "open", label: "Applications" }), thing("s", "server", 340, FLOOR, { label: "Administration" }), thing("d", "door", 225, FLOOR, { hidden: true, size: 0.55, state: "open", label: "Accès de secours" })],
      frames: [
        { title: "Tout passe par lui", text: "Web, services en ligne, applications internes. C’est la force du modèle.", wires: [{ from: "pc", to: "p", tone: "ok" }, { from: "p", to: "a", tone: "ok" }] },
        { title: "Le service tombe", text: "Tout s’arrête à la fois, y compris l’accès de Théo aux réglages.", set: { p: { state: "off" }, a: { state: "off" }, theo: { say: "J’entre comment ?" } }, wires: [{ from: "pc", to: "p", tone: "bad" }] },
        { title: "Le chemin prévu", text: "Un accès de secours, indépendant du fournisseur, essayé deux fois par an. Théo peut agir.", set: { d: { hidden: false }, theo: { say: "Par ici" } }, wires: [{ from: "pc", to: "d", tone: "ok" }, { from: "d", to: "s", tone: "ok" }] },
        { title: "Une décision déjà prise", text: "La navigation courante attend. L’application des urgences médicales a une voie directe, limitée et notée.", set: { a: { state: "open", label: "Urgences" }, theo: { say: "C’est écrit" } }, wires: [{ from: "pc", to: "d", tone: "ok" }, { from: "d", to: "a", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "protection-postes": {
    items: [person("oumar", "oumar", 40), person("awa", "awa", -40), thing("d", "desk", 190, FLOOR), thing("pc", "laptop", 190, 163), thing("o1", "parcel", 285, FLOOR, { state: "bad", label: "Jeux" }), thing("o2", "parcel", 350, FLOOR, { state: "bad", label: "Vieux outils" }), thing("tpm", "chip", 135, 110, { hidden: true, state: "ok", label: "TPM" }), thing("lock", "padlock", 190, 112, { hidden: true }), thing("w", "wall", 260, FLOOR, { hidden: true }), thing("bug", "bug", 330, FLOOR, { hidden: true }), thing("e", "screen", 330, 110, { hidden: true, label: "EDR" }), thing("m", "server", 330, FLOOR, { hidden: true, label: "MDM" }), thing("l", "sheet", 272, FLOOR, { hidden: true, state: "3", label: "Réglages" }), person("x", "thief", 440, { flip: true })],
    frames: [
      { set: { oumar: { x: 105, say: "Dehors, l’inutile" } }, wires: [] },
      { set: { o1: gone, o2: gone, oumar: { x: 40 }, tpm: { hidden: false }, lock: { hidden: false } }, wires: [{ from: "tpm", to: "pc", tone: "ok" }] },
      { set: { w: { hidden: false }, bug: { hidden: false }, tpm: gone, oumar: { x: -40 }, awa: { x: 95, say: "Même au café" } }, wires: [{ from: "bug", to: "w", tone: "bad" }] },
      { set: { w: gone, e: { hidden: false, state: "bad" }, bug: { x: 265 } }, wires: [{ from: "pc", to: "e", tone: "ok" }] },
      { set: { e: gone, bug: gone, m: { hidden: false }, l: { hidden: false } }, wires: [{ from: "m", to: "pc", tone: "ok" }] },
      { set: { l: gone, d: gone, awa: { x: 40, say: "On me l’a volé !" }, x: { x: 190 }, pc: { x: 235, y: FLOOR, state: "off" }, lock: { x: 235, y: 160 } }, wires: [{ from: "m", to: "pc", tone: "ok" }] },
    ],
  },
  "courriel-authentifie": {
    items: [thing("s", "server", 45, FLOOR, { label: "La mutuelle" }), thing("m", "envelope", 125, FLOOR), thing("c", "seal", 125, 172, { state: "ok", size: 0.8 }), thing("dns", "book", 98, 80, { label: "DNS de Tamarin" }), thing("r", "server", 255, FLOOR, { label: "Destinataire" }), thing("k", "key", 245, 95, { hidden: true, state: "glow", label: "Clé publique" }), thing("l", "lens", 340, FLOOR, { hidden: true, state: "ok" }), person("awa", "member", 440, { flip: true }), person("x", "thief", -40), thing("q", "envelope", 125, 130, { hidden: true, state: "bad" }), thing("bin", "vault", 300, 110, { hidden: true, label: "Mis à part" })],
    frames: [
      { set: { s: { say: "Signé, envoyé" } }, wires: [{ from: "s", to: "m" }] },
      { set: { m: { x: 180 }, c: { x: 180 }, r: { say: "Serveur permis ?" } }, wires: [{ from: "r", to: "dns", tone: "ok" }] },
      { set: { k: { hidden: false }, r: { say: undefined } }, wires: [{ from: "dns", to: "k", tone: "ok" }, { from: "k", to: "r", tone: "ok" }] },
      { set: { k: gone, l: { hidden: false, say: "Même domaine" } }, wires: [{ from: "r", to: "l", tone: "ok" }] },
      { set: { l: gone, dns: gone, m: { x: 318 }, c: gone, awa: { x: 372 }, s: gone, x: { x: 45, say: "De : tamarin.example" }, q: { hidden: false, x: 125, y: FLOOR }, bin: { hidden: false } }, wires: [{ from: "q", to: "r", tone: "bad" }, { from: "r", to: "bin", tone: "bad" }, { from: "r", to: "m", tone: "ok" }] },
    ],
  },
  "connexion-tiers": {
    items: [...seat("theo", "theo", "left"), terminal("e", "left", "$ besoin"), person("p", "visitor", 430, { flip: true }), thing("b", "building", 335, FLOOR, { label: "Laboratoire" }), thing("n", "sheet", 162, FLOOR, { state: "1", label: "Besoin" }), thing("lens", "lens", 262, FLOOR, { hidden: true, state: "ok" }), thing("isa", "sheet", 220, FLOOR, { hidden: true, state: "4", label: "ISA" }), thing("d", "wall", 240, FLOOR, { hidden: true, size: 0.8, label: "Filtre" }), thing("a", "server", 172, FLOOR, { hidden: true, label: "Extranet" }), thing("k", "clock", 330, 92, { hidden: true, state: "12", label: "Chaque année" })],
    frames: [
      { set: { e: { state: "$ besoin|résultats|jusqu’en 2028" }, n: { state: "3" } } },
      { set: { lens: { hidden: false }, e: { state: "$ questionnaire|sauvegardes ?" } }, wires: [{ from: "lens", to: "b" }], then: [{ set: { e: { state: "$ questionnaire|sauvegardes ?|sous-traitant ?" } }, wires: [{ from: "lens", to: "b" }] }] },
      { set: { lens: gone, n: { state: "4", label: "MOU" }, isa: { hidden: false }, b: { x: 355 }, p: { x: 280, say: "Je signe" }, e: { state: "$ accords|MOU, ISA" } } },
      { set: { n: gone, isa: gone, p: { x: 430 }, b: { x: 335 }, a: { hidden: false }, e: { state: "$ extranet|1 application" } }, then: [
        { set: { d: { hidden: false }, e: { state: "$ filtre|labo, port 443|reste : fermé" } } },
        { set: { e: { state: "$ lien chiffré|4 comptes|à leur nom" }, d: { state: "ok" } }, wires: [{ from: "b", to: "d", tone: "ok" }, { from: "d", to: "a", tone: "ok" }] },
      ] },
      { set: { e: { state: "$ accès du mois|212 lus" } }, wires: [{ from: "b", to: "d", tone: "ok" }, { from: "d", to: "a", tone: "ok" }], then: [
        { set: { e: { state: "$ accès du mois|212 lus|!1 à minuit" } }, wires: [{ from: "b", to: "d", tone: "ok" }, { from: "d", to: "a", tone: "ok" }] },
        { set: { k: { hidden: false }, e: { state: "$ revue|encore utile ?" } }, wires: [{ from: "b", to: "d", tone: "ok" }, { from: "d", to: "a", tone: "ok" }] },
      ] },
      { set: { k: gone, d: { state: undefined }, e: { state: "$ couper|lien : fermé" } }, then: [
        { set: { d: gone, e: { state: "$ couper|règles : ôtées|comptes : clos" } } },
        { set: { a: { state: "off" }, e: { state: "$ couper|matériel rendu|tout est parti" } } },
      ] },
    ],
  },
};
