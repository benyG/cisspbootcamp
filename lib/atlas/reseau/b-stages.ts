import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 4, rooms cloisons and brouillage, on the little theatre: 400 by 230, floor at 203, bubbles under 24 signs. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const back: Look = { hidden: false };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "reseau-b", name, title });

/** Four servers of one subnet, two by two. */
const FOUR = [thing("web", "server", 130, 98, { label: "Site web" }), thing("api", "server", 190, 200, { label: "Paie" }), thing("sav", "server", 280, 98, { label: "Fichiers" }), thing("db", "server", 340, 200, { label: "Base de paie" })];

export const PICTURES: Record<string, Illustration> = {
  segmentation: widget("cloisons", "Infectez une machine, puis montez les cloisons"),
  "zone-demilitarisee": widget("regles", "Remettez les règles du pare-feu en ordre"),
  "plans-reseau": widget("plans", "Touchez un plan, regardez ce qui tient"),
  "reseau-cloud": widget("aller-retour", "Ouvrez l’aller, puis pensez au retour"),
  "deni-service": widget("saturation", "Remplissez le lien, puis la table"),
  "ecoute-reseau": widget("ecoute", "Chiffrez, puis lisez par-dessus l’épaule"),

  "micro-segmentation": { kind: "stage", cases: [
    { name: "Un seul sous-réseau", lesson: "Entre voisins, rien ne filtre. Une machine perdue, et toutes le sont.",
      items: [person("t", "thief", 40), thing("fw", "wall", 92), ...FOUR],
      frames: [
        { title: "Une porte bien gardée", text: "Le pare-feu surveille Internet. Un seul port est ouvert, vers le site web.", set: { fw: { state: "open" } }, wires: [{ from: "t", to: "fw" }, { from: "fw", to: "web" }] },
        { title: "Le site a une faille", text: "L’intrus passe par le port autorisé et prend le serveur web.", set: { web: { state: "bad" }, t: { say: "J’y suis" } }, wires: [{ from: "t", to: "web", tone: "bad" }] },
        { title: "Puis les voisins, un à un", text: "Il essaie les autres serveurs. Aucun ne filtre un voisin, et le pare-feu ne voit rien de tout cela.", set: { sav: { state: "bad" }, api: { state: "bad" } }, wires: [{ from: "web", to: "sav", tone: "bad" }, { from: "web", to: "api", tone: "bad" }] },
        { title: "Jusqu’à la paie", text: "C’est le mouvement latéral. Quatre serveurs perdus pour une seule faille.", set: { db: { state: "bad" } }, wires: [{ from: "api", to: "db", tone: "bad" }, { from: "sav", to: "db", tone: "bad" }] },
      ] },
    { name: "Deux VLAN", lesson: "Moins de dégâts. Mais on voyage encore librement à l’intérieur d’un VLAN.",
      items: [person("t", "thief", 40), thing("fw", "wall", 256, 200, { label: "Filtrage" }), ...FOUR.map((i) => (i.id === "api" ? { ...i, x: 170, label: "Messagerie" } : i.id === "web" ? i : { ...i, x: 345 }))],
      frames: [
        { title: "Deux zones, un filtre entre elles", text: "Repérez la frontière. Les services exposés sont à gauche, les ressources internes à droite. Le filtre contrôle ce que la première zone peut demander à la seconde.", set: { fw: { state: "open" } }, wires: [{ from: "web", to: "fw" }, { from: "fw", to: "sav" }] },
        { title: "Le site tombe", text: "La messagerie est dans le même VLAN. Elle tombe aussitôt : personne n’est placé entre les deux.", set: { web: { state: "bad" }, api: { state: "bad" } }, wires: [{ from: "t", to: "web", tone: "bad" }, { from: "web", to: "api", tone: "bad" }] },
        { title: "Le filtre retient le reste", text: "Vers la droite, seul un échange prévu passe. L’intrus est ralenti, et ses essais sont notés.", set: { fw: { state: undefined }, t: { say: "Bloqué" } }, wires: [{ from: "api", to: "fw", tone: "bad" }] },
      ] },
    { name: "Une règle par serveur", lesson: "Le site est perdu. La paie n’a rien vu.",
      items: [person("t", "thief", 40), ...FOUR, thing("s1", "shield", 168, 82, { size: 0.6 }), thing("s2", "shield", 228, 184, { size: 0.6 }), thing("s3", "shield", 318, 82, { size: 0.6 }), thing("s4", "shield", 378, 184, { size: 0.6 })],
      frames: [
        { title: "Chacun sa liste", text: "Chaque serveur sait qui a une raison de lui parler. La base de paie n’écoute que le service de paie.", wires: [{ from: "api", to: "db", tone: "ok" }] },
        { title: "Le site tombe quand même", text: "La micro-segmentation ne répare pas la faille. L’intrus tient le serveur web.", set: { web: { state: "bad" }, s1: { state: "bad" }, t: { say: "J’y suis" } }, wires: [{ from: "t", to: "web", tone: "bad" }] },
        { title: "Il frappe aux autres portes", text: "Le site n’a rien à demander à la paie ni aux fichiers. Les règles restent fermées.", set: { t: { say: "Fermé" } }, wires: [{ from: "web", to: "sav", tone: "bad" }, { from: "web", to: "api", tone: "bad" }] },
        { title: "Et cela se voit", text: "Ici, un serveur web n’a aucune raison de chercher la paie. L’alerte part, on isole la machine.", set: { web: { state: "off" }, s1: gone, t: { x: -40 } }, wires: [{ from: "api", to: "db", tone: "ok" }] },
      ] },
  ] },

  "diffusion-contenu": { kind: "stage", cases: [
    { name: "Une page commune", lesson: "La première demande fait le voyage. Les suivantes s’arrêtent au coin de la rue.",
      items: [person("m", "member", 40), person("a", "visitor", 84), thing("e", "server", 190, FLOOR, { label: "Nœud à Dakar" }), thing("o", "server", 345, FLOOR, { label: "Origine" }), thing("b", "sheet", 345, 96, { hidden: true, state: "4", size: 0.8 })],
      frames: [
        { title: "« Vos horaires ? »", text: "Le nœud le plus proche reçoit la demande. Il n’a pas encore cette page.", set: { m: { say: "Vos horaires ?" } }, wires: [{ from: "m", to: "e" }] },
        { title: "Il demande à l’origine", text: "L’origine répond, avec une consigne : à garder une heure, pour tout le monde.", set: { b: { hidden: false }, o: { say: "Gardez-la une heure" } }, wires: [{ from: "e", to: "o" }] },
        { title: "La page reste sur place", text: "Le nœud sert l’adhérent et garde une copie.", set: { b: { x: 190 } }, wires: [{ from: "e", to: "m", tone: "ok" }] },
        { title: "Au suivant", text: "Le visiteur d’après reçoit la copie. L’origine n’a rien vu, elle peut même être en panne quelques minutes.", set: { a: { say: "Déjà là !" }, o: { state: "off" } }, wires: [{ from: "e", to: "a", tone: "ok" }] },
      ] },
    { name: "Une page personnelle", lesson: "Ce qui appartient à une personne ne dort jamais dans un cache partagé.",
      items: [person("m", "member", 40), person("a", "visitor", 100), thing("e", "server", 200, FLOOR, { label: "Nœud" }), thing("o", "server", 345, FLOOR, { label: "Origine" }), thing("b", "envelope", 345, 98, { hidden: true })],
      frames: [
        { title: "Un adhérent ouvre son relevé", text: "Il est bien connecté. L’origine prépare sa page, à lui seul.", set: { m: { say: "Mon relevé" }, b: { hidden: false } }, wires: [{ from: "m", to: "e" }, { from: "e", to: "o" }] },
        { title: "Personne n’a dit « privé »", text: "Le nœud a été réglé pour tout garder. Il range le relevé comme une page ordinaire.", set: { b: { x: 200, state: "bad" } }, wires: [{ from: "e", to: "m", tone: "ok" }] },
        { title: "Le suivant reçoit le relevé d’un autre", text: "Même adresse, même copie. C’est une fuite de données, sans aucun intrus.", set: { a: { say: "Ce n’est pas moi" }, e: { state: "bad" } }, wires: [{ from: "e", to: "a", tone: "bad" }] },
        { title: "On purge, puis on écrit la consigne", text: "La copie est retirée tout de suite. L’origine marque désormais ces pages « private, no-store ».", set: { b: { x: 345, state: "lock" }, e: { state: "ok" }, o: { say: "Privé : ne rien garder" } }, wires: [{ from: "o", to: "e", tone: "ok" }] },
      ] },
    { name: "L’origine découverte", lesson: "Le CDN ne protège l’origine que si elle ne répond à personne d’autre.",
      items: [person("t", "thief", 40), thing("e", "server", 190, 104, { label: "CDN" }), thing("w", "shield", 236, 90, { size: 0.8 }), thing("o", "server", 345, FLOOR, { label: "Origine" }), thing("g", "wall", 285, FLOOR, { hidden: true })],
      frames: [
        { title: "Par la grande porte, rien à faire", text: "Le CDN filtre et absorbe. L’attaque s’épuise sur lui.", set: { e: { say: "Bien essayé" } }, wires: [{ from: "t", to: "e", tone: "bad" }] },
        { title: "Il cherche l’adresse du siège", text: "Un ancien enregistrement DNS la donne encore. Personne ne l’avait changée.", set: { t: { say: "192.0.2.10, tiens" } } },
        { title: "Il passe à côté", text: "L’origine répond à tout le monde. Le CDN et son filtrage n’ont rien vu.", set: { o: { state: "bad" } }, wires: [{ from: "t", to: "o", tone: "bad" }] },
        { title: "Une seule porte d’entrée", text: "Nouvelle adresse, et un pare-feu qui n’admet que le CDN, avec un certificat à présenter. Le détour n’existe plus.", set: { o: { state: "ok" }, g: { hidden: false }, t: { say: "Fermé" } }, wires: [{ from: "t", to: "g", tone: "bad" }, { from: "e", to: "o", tone: "ok" }] },
      ] },
  ] },

  "usurpation-arp": { kind: "stage", cases: [
    { name: "Fausse annonce ARP", lesson: "ARP croit le dernier qui parle. Le commutateur, lui, peut vérifier.",
      items: [person("awa", "awa", 36), thing("l", "laptop", 92), thing("sw", "switch", 200, FLOOR, { label: "Commutateur" }), person("t", "thief", 200, { y: 108, hidden: true }), thing("g", "server", 345, FLOOR, { label: "Passerelle" }), thing("e", "envelope", 92, 150, { hidden: true })],
      frames: [
        { title: "La route normale", text: "Le poste d’Awa connaît l’adresse MAC de la passerelle. Ses messages vont droit vers elle.", set: { e: { hidden: false, x: 275, y: 188 } }, wires: [{ from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "g", tone: "ok" }] },
        { title: "Quelqu’un s’annonce", text: "« La passerelle, c’est moi. » Personne ne l’avait demandé. Le poste met sa table à jour sans poser de question.", set: { t: { hidden: false, say: "La passerelle ? Moi" }, e: gone, l: { state: "bad" } }, wires: [{ from: "t", to: "sw", tone: "bad" }, { from: "sw", to: "l", tone: "bad" }] },
        { title: "Le courrier fait un détour", text: "Tout passe par l’intrus, qui lit et fait suivre. Awa ne remarque rien.", set: { e: { hidden: false, x: 250, y: 100, state: "bad" } }, wires: [{ from: "l", to: "sw", tone: "bad" }, { from: "sw", to: "t", tone: "bad" }, { from: "sw", to: "g", tone: "bad" }] },
        { title: "Le commutateur compare", text: "Il sait qui a reçu quelle adresse par DHCP. L’annonce ne correspond pas : il l’écarte et note le port.", set: { sw: { state: "on", say: "Ce n’est pas la vôtre" }, l: { state: "open" }, e: { x: 275, y: 188, state: undefined } }, wires: [{ from: "t", to: "sw", tone: "bad" }, { from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "g", tone: "ok" }] },
      ] },
    { name: "Table saturée", lesson: "Quand la table déborde, le commutateur parle à tout le monde. On limite les adresses par port.",
      items: [thing("l", "laptop", 60, FLOOR, { label: "Awa" }), thing("sw", "switch", 195, FLOOR, { label: "Commutateur" }), thing("s", "sheet", 195, 98, { state: "2", label: "Table CAM" }), thing("g", "server", 340, FLOOR, { label: "Serveur" }), person("t", "thief", 280, { y: 100, flip: true })],
      frames: [
        { title: "À chaque adresse, son port", text: "Le commutateur note derrière quel port se trouve chaque machine. Il n’envoie la trame qu’au bon endroit.", wires: [{ from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "g", tone: "ok" }] },
        { title: "Des milliers d’inconnus", text: "L’intrus envoie des trames sous des adresses inventées. La table se remplit de machines qui n’existent pas.", set: { t: { say: "Moi, moi, moi…" }, s: { state: "4" } }, wires: [{ from: "t", to: "sw", tone: "bad" }] },
        { title: "Alors il crie", text: "Le serveur n’est plus dans la table. La trame part vers tous les ports du VLAN, donc aussi chez l’intrus.", set: { sw: { state: "bad", say: "C’est pour qui ?" } }, wires: [{ from: "l", to: "sw" }, { from: "sw", to: "g" }, { from: "sw", to: "t", tone: "bad" }] },
        { title: "Deux adresses par prise", text: "Un poste de bureau en a rarement plus. Au-delà, le port se ferme (port security), et la table se vide.", set: { sw: { state: "on", say: "Port 7 : coupé" }, s: { state: "2" }, t: { state: "stand" } }, wires: [{ from: "l", to: "sw", tone: "ok" }, { from: "sw", to: "g", tone: "ok" }] },
      ] },
    { name: "Faux serveur DHCP", lesson: "Les réglages réseau ne viennent que d’un port connu.",
      items: [person("awa", "awa", 40), thing("l", "laptop", 98, FLOOR, { state: "off" }), thing("d", "server", 340, FLOOR, { label: "DHCP" }), person("t", "thief", 215, { y: 110 }), thing("sw", "switch", 215, FLOOR, { label: "Commutateur" }), thing("c", "card", 215, 150, { hidden: true })],
      frames: [
        { title: "Un poste s’allume", text: "Il demande à tout le réseau : « Quelle adresse ? Quelle sortie ? Quel DNS ? »", set: { l: { state: undefined }, awa: { say: "Des réglages ?" } }, wires: [{ from: "l", to: "sw" }, { from: "sw", to: "d" }, { from: "sw", to: "t" }] },
        { title: "Le plus rapide gagne", text: "L’intrus répond avant le vrai serveur : « Voici, et la sortie, c’est ma machine. »", set: { c: { hidden: false, state: "bad", x: 150, y: 130 }, t: { say: "Passez par moi" } }, wires: [{ from: "t", to: "sw", tone: "bad" }, { from: "sw", to: "l", tone: "bad" }] },
        { title: "Awa travaille chez lui", text: "Tout semble marcher. Son trafic et ses recherches DNS passent par l’intrus.", set: { l: { state: "bad" }, awa: { say: "C’est lent, non ?" }, c: { x: 98, y: 155 } }, wires: [{ from: "l", to: "sw", tone: "bad" }, { from: "sw", to: "t", tone: "bad" }] },
        { title: "Une seule prise a le droit de répondre", text: "Avec DHCP snooping, une réponse DHCP venue d’un port de bureau est jetée. Seul le port du vrai serveur compte.", set: { sw: { state: "on", say: "Pas depuis ce port" }, c: { state: undefined, x: 98, y: 155 }, l: { state: "open" } }, wires: [{ from: "t", to: "sw", tone: "bad" }, { from: "d", to: "sw", tone: "ok" }, { from: "sw", to: "l", tone: "ok" }] },
      ] },
    { name: "Saut de VLAN", lesson: "Une étiquette ne vaut que si personne d’autre que le commutateur ne peut l’écrire.",
      items: [person("t", "thief", 40), thing("s1", "switch", 140, FLOOR, { label: "Commutateur 1" }), thing("s2", "switch", 255, FLOOR, { label: "Commutateur 2" }), thing("v", "server", 355, FLOOR, { label: "VLAN 50" }), thing("e1", "envelope", 50, 92, { hidden: true }), thing("a", "ticket", 98, 92, { hidden: true, label: "VLAN 50" }), thing("b", "ticket", 150, 92, { hidden: true, label: "VLAN 1" })],
      frames: [
        { title: "Deux étiquettes au lieu d’une", text: "L’intrus est sur le VLAN 1, le VLAN natif du lien. Il marque sa trame deux fois : 1 d’abord, 50 ensuite.", set: { e1: { hidden: false }, a: { hidden: false }, b: { hidden: false } } },
        { title: "Le premier en retire une", text: "Le VLAN natif voyage sans étiquette. Le commutateur 1 retire donc le « 1 » et fait suivre.", set: { e1: { x: 140 }, a: { x: 188 }, b: gone }, wires: [{ from: "t", to: "s1", tone: "bad" }] },
        { title: "Le second lit l’autre", text: "Il voit « 50 » et range la trame dans le VLAN des serveurs. La réponse, elle, ne reviendra pas : le saut est à sens unique.", set: { e1: { x: 295 }, a: { x: 343 }, v: { state: "bad" } }, wires: [{ from: "s1", to: "s2", tone: "bad" }, { from: "s2", to: "v", tone: "bad" }] },
        { title: "Un VLAN natif où il n’y a personne", text: "On lui donne un numéro sans aucun poste. Le « 1 » reste alors sur la trame, et le commutateur 2 la laisse dans le VLAN 1.", set: { v: { state: "ok" }, e1: { x: 165 }, a: { x: 213 }, b: { hidden: false, x: 269 }, s1: { state: "on", say: "Natif : 999" } }, wires: [{ from: "t", to: "s1", tone: "bad" }, { from: "s1", to: "s2", tone: "bad" }] },
      ] },
  ] },

  "attaques-dns": { kind: "stage", cases: [
    { name: "Détournement", lesson: "Le serveur de noms est sain. C’est le compte qui le règle qu’on a volé.",
      items: [person("t", "thief", 40), thing("r", "server", 150, FLOOR, { label: "Compte du nom" }), thing("k", "key", 95, 165), thing("p", "building", 260, FLOOR, { label: "Mutuelle", size: 0.9 }), thing("f", "building", 355, FLOOR, { label: "Copie", size: 0.9, state: "off" }), person("m", "member", 205, { y: 100 })],
      frames: [
        { title: "Un compte oublié", text: "Le nom tamarin.example se règle chez un bureau d’enregistrement, avec un mot de passe seul. Il a fui.", set: { t: { say: "Mot de passe : bon" }, r: { state: "bad" } }, wires: [{ from: "t", to: "r", tone: "bad" }] },
        { title: "Une ligne change", text: "L’intrus remplace l’adresse du site par la sienne. La réponse reste officielle, partout dans le monde.", set: { f: { state: "bad" }, r: { say: "Nouvelle adresse" }, t: { say: undefined } }, wires: [{ from: "r", to: "f", tone: "bad" }] },
        { title: "Les adhérents suivent le nom", text: "Ils ont tapé la bonne adresse. Ils arrivent sur la copie, parfois avec un certificat valable, puisque l’intrus tient le nom.", set: { m: { say: "J’ai bien tapé" } }, wires: [{ from: "m", to: "f", tone: "bad" }] },
        { title: "Garder le nom comme un coffre", text: "Second facteur, verrou de registre qui demande une confirmation humaine, alerte à chaque changement.", set: { r: { state: "ok", say: "Verrou posé" }, k: { state: "bad" }, f: { state: "off" }, m: { state: "stand" } }, wires: [{ from: "m", to: "p", tone: "ok" }] },
      ] },
    { name: "Tunnel", lesson: "Une question DNS peut transporter autre chose qu’une question.",
      items: [thing("l", "laptop", 55, FLOOR, { state: "bad", label: "Poste infecté" }), thing("fw", "wall", 135, FLOOR), thing("r", "book", 215, FLOOR, { label: "Résolveur" }), thing("x", "server", 345, FLOOR, { label: "DNS de l’intrus" }), thing("d", "folder", 55, 145, { size: 0.9 }), thing("e", "block", 215, 130, { hidden: true, state: "bad" }), thing("e2", "block", 280, 130, { hidden: true, state: "bad" })],
      frames: [
        { title: "La sortie est fermée", text: "Un programme a trouvé un fichier. Le pare-feu ne laisse aucune connexion inconnue sortir.", set: { fw: { say: "Pas de sortie" } }, wires: [{ from: "l", to: "fw", tone: "bad" }] },
        { title: "Sauf l’annuaire", text: "Le DNS passe, comme presque partout. Le programme découpe le fichier et glisse chaque morceau dans un nom à chercher.", set: { fw: { state: "open" }, d: { state: "bad" }, e: { hidden: false } }, wires: [{ from: "l", to: "r", tone: "bad" }] },
        { title: "Le résolveur fait le facteur", text: "Il transmet chaque question au serveur qui gère ce domaine : celui de l’intrus. Morceau par morceau, le fichier sort.", set: { e: { x: 330 }, e2: { hidden: false }, x: { state: "bad" } }, wires: [{ from: "r", to: "x", tone: "bad" }] },
        { title: "Ce qui le trahit", text: "Des milliers de noms longs et différents, sous un domaine inconnu, depuis un seul poste. Le résolveur filtrant ne répond plus et signale.", set: { r: { state: "ok", say: "Trop de noms" }, e: gone, e2: gone, l: { state: "off" } }, wires: [{ from: "r", to: "l", tone: "bad" }] },
      ] },
    { name: "Nom voisin", lesson: "Rien n’est piraté. Le nom ressemble, et les gens vont vite.",
      items: [person("m", "member", 45), thing("l", "laptop", 110), thing("v", "app", 335, 70, { label: "tamarin.example" }), thing("f", "app", 335, 180, { label: "tamarim.example", hidden: true }), person("t", "thief", 205, { hidden: true })],
      frames: [
        { title: "Un nom presque pareil", text: "Pour quelques dollars, quelqu’un enregistre « tamarim », avec un m. À l’achat, en général, personne ne vérifie la ressemblance.", set: { f: { hidden: false }, t: { hidden: false, say: "tamarim : libre !" } } },
        { title: "Une faute de frappe", text: "Ou un lien dans un courriel, lu trop vite. L’adhérent arrive sur la copie.", set: { f: { state: "bad" }, m: { say: "Tout est normal" }, l: { state: "bad" } }, wires: [{ from: "l", to: "f", tone: "bad" }] },
        { title: "Le cadenas ne prévient pas", text: "Le faux site a un vrai certificat, à son propre nom. Il prouve que l’on parle à tamarim, pas à la mutuelle.", set: { f: { say: "Certificat valable" }, m: { say: undefined } }, wires: [{ from: "l", to: "f", tone: "bad" }] },
        { title: "Prendre les devants", text: "Enregistrer les fautes les plus probables, surveiller les nouveaux noms, demander le retrait. Une clé d’accès, elle, ne répond pas au faux nom.", set: { t: gone, f: { state: "off" }, l: { state: "open" }, v: { state: "open" } }, wires: [{ from: "l", to: "v", tone: "ok" }] },
      ] },
  ] },

  "vol-session": { kind: "stage", cases: [
    { name: "La fausse adresse", lesson: "Le meilleur endroit pour arrêter une fausse adresse, c’est la sortie de chez celui qui l’envoie.",
      items: [person("t", "thief", 36), thing("o", "router", 128, FLOOR, { label: "Son opérateur" }), thing("d", "server", 215, 90, { label: "Serveur DNS" }), thing("v", "building", 345, FLOOR, { label: "Mutuelle" }), thing("e", "envelope", 80, 150, { hidden: true }), thing("p", "parcel", 285, 95, { hidden: true, state: "bad", size: 1.1 })],
      frames: [
        { title: "Une lettre, une fausse adresse au dos", text: "L’intrus pose une petite question. Comme expéditeur, il écrit l’adresse de la mutuelle.", set: { e: { hidden: false }, t: { say: "De : la mutuelle" } } },
        { title: "Personne ne vérifie", text: "Son opérateur la fait suivre sans regarder. Le serveur répond de bonne foi.", set: { e: { x: 150, y: 80 } }, wires: [{ from: "t", to: "o" }, { from: "o", to: "d" }] },
        { title: "La réponse va chez l’autre", text: "Elle est bien plus lourde que la question. Avec des milliers de serveurs, la mutuelle est noyée. L’intrus, lui, ne reçoit rien.", set: { p: { hidden: false, x: 285, y: 152 }, v: { state: "bad", say: "Pas pour moi !" }, e: gone }, wires: [{ from: "d", to: "v", tone: "bad" }] },
        { title: "BCP 38 : le timbre est contrôlé", text: "L’opérateur connaît les adresses de son client. Celle-ci n’en fait pas partie : la lettre s’arrête là.", set: { o: { state: "on", say: "Pas d’ici" }, e: { hidden: false, x: 70, y: 110, state: "bad" }, p: gone, v: { state: "ok" }, t: { say: undefined } }, wires: [{ from: "t", to: "o", tone: "bad" }] },
      ] },
    { name: "Le message rejoué", lesson: "Chiffré, signé, intact : et pourtant, il a déjà servi.",
      items: [person("i", "idriss", 45), thing("b", "server", 340, FLOOR, { label: "Banque" }), thing("e", "envelope", 90, 140, { state: "lock", hidden: true }), thing("e2", "envelope", 190, 168, { state: "lock", hidden: true }), person("t", "thief", 190), thing("c", "coins", 285, FLOOR, { hidden: true }), thing("c2", "coins", 285, 178, { hidden: true })],
      frames: [
        { title: "Un ordre de paiement", text: "Idriss envoie un ordre chiffré et signé. L’intrus ne peut ni le lire ni le changer.", set: { e: { hidden: false, x: 160, y: 100 }, i: { say: "Payez 500 $" } }, wires: [{ from: "i", to: "b", tone: "ok" }] },
        { title: "Il en garde une copie", text: "La banque paie une première fois. Sur la ligne, l’intrus a recopié le message, sans l’ouvrir.", set: { e: { x: 300, y: 125 }, c: { hidden: false }, e2: { hidden: false, x: 225, y: 160 } } },
        { title: "Une heure plus tard", text: "Il renvoie la copie. La signature est bonne, puisque c’est la vraie. La banque paie encore.", set: { e: gone, e2: { x: 285, y: 125 }, c2: { hidden: false }, b: { state: "bad" }, t: { say: "Je répète" } }, wires: [{ from: "t", to: "b", tone: "bad" }] },
        { title: "Un numéro, une seule fois", text: "Chaque ordre porte un numéro unique, inclus dans la signature. La banque retient ceux qu’elle a traités.", set: { b: { state: "ok", say: "Ordre 17 : déjà payé" }, c2: gone, e2: { x: 235, y: 160, state: "bad" } }, wires: [{ from: "t", to: "b", tone: "bad" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "micro-segmentation": {
    items: [person("th", "theo", 45), thing("j", "sheet", 105, 200, { hidden: true, state: "0" }), thing("web", "server", 180, FLOOR, { label: "Site web" }), thing("api", "server", 262, FLOOR, { label: "Paie" }), thing("db", "server", 350, FLOOR, { label: "Base de paie" }), thing("s", "shield", 306, 172, { hidden: true, state: "off", size: 0.8 }), thing("g", "lens", 105, 110, { hidden: true })],
    frames: [
      { set: { th: { state: "point", say: "On commence par la paie" }, db: { state: "ok" } } },
      { set: { th: { state: "hold" }, g: { hidden: false }, j: { hidden: false, state: "2" }, api: { say: "Chaque nuit, 2 h" } }, wires: [{ from: "api", to: "db" }, { from: "web", to: "api" }] },
      { set: { g: gone, j: { state: "4" }, s: { hidden: false }, db: { say: "Paie, port 5432" } } },
      { set: { web: { state: "bad" }, s: { state: "off" }, th: { say: "Cela aurait bloqué" } }, wires: [{ from: "web", to: "db", tone: "bad" }, { from: "api", to: "db", tone: "ok" }] },
      { set: { s: { state: "ok" }, web: { state: "bad", say: "Plus de réponse" }, th: { state: "stand" } }, wires: [{ from: "api", to: "db", tone: "ok" }] },
    ],
  },
  "vol-session": {
    items: [person("awa", "awa", 40), thing("l", "laptop", 98), thing("s", "server", 345, FLOOR, { label: "Serveur" }), person("t", "thief", 215, { hidden: true }), thing("e", "envelope", 98, 140, { hidden: true, label: "n° 41" }), thing("k", "padlock", 156, 150, { hidden: true })],
    frames: [
      { set: { awa: { say: "C’est moi, Awa" }, l: { state: "open" }, e: { hidden: false, x: 270, y: 145 } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
      { set: { t: { hidden: false, say: "41… donc 42" }, e: { x: 140, y: 150 } }, wires: [{ from: "l", to: "s" }] },
      { set: { e: { x: 278, y: 165, state: "bad", label: "n° 42" }, s: { state: "bad", say: "Bien reçu, Awa" } }, wires: [{ from: "t", to: "s", tone: "bad" }] },
      { set: { l: { state: "bad" }, awa: { say: "Encore une panne" }, e: gone }, wires: [{ from: "l", to: "s", tone: "bad" }] },
      { set: { k: { hidden: false }, l: { state: "open" }, s: { state: "ok", say: "Pas de sceau" }, e: { hidden: false, x: 268, y: 165 } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
    ],
  },
  "securite-logicielle-definie": {
    items: [...seat("k", "koffi", "left"), person("l2", "lina", 32, { state: "sit", hidden: true }), terminal("e", "left", "$ règle"), person("l", "lina", 430, { flip: true }), thing("c", "code", 160, FLOOR, { label: "La règle" }), thing("o", "block", 198, 112, { hidden: true, state: "ok", label: "Doit passer" }), thing("n", "block", 280, 112, { hidden: true, state: "bad", label: "Doit s’arrêter" }), thing("m", "server", 236, FLOOR, { hidden: true, label: "Livraison" }), thing("d", "cloud", 335, 72, { label: "Production" }), thing("f", "folder", 335, FLOOR, { label: "Stockage" }), thing("p", "padlock", 372, FLOOR, { size: 0.7 }), thing("z", "siren", 236, 120, { hidden: true, state: "on" }), thing("q", "parcel", 204, 106, { hidden: true, state: "bad", label: "Changement" })],
    frames: [
      { set: { e: { state: "$ règle|stockage public|jamais" } }, wires: [{ from: "k-o", to: "c", tone: "ok" }] },
      { set: { l: { x: 226, say: "Et l’exception ?" }, e: { state: "$ fusion|à relire : Lina" } }, wires: [{ from: "l", to: "c" }], then: [{ set: { l: { say: "Validé" }, e: { state: "$ fusion|Lina : oui" } }, wires: [{ from: "l", to: "c", tone: "ok" }] }] },
      { set: { l: { x: 430, say: undefined }, o: back, e: { state: "$ essai|privé : passe" } }, then: [{ set: { n: back, c: { state: "ok" }, e: { state: "$ essai|privé : passe|public : arrêté" } } }] },
      { set: { o: gone, n: gone, m: back, q: back, e: { state: "$ livrer" } }, then: [
        { set: { q: { x: 236, y: 116 }, e: { state: "$ livrer|vérification" } }, wires: [{ from: "c", to: "m" }] },
        { set: { m: { state: "bad" }, e: { state: "$ livrer|!stockage public|arrêté" } }, wires: [{ from: "c", to: "m", tone: "bad" }] },
      ] },
      { set: { q: gone, m: gone, f: { state: "bad" }, p: { state: "open" }, e: { state: "$ comparer" } }, then: [{ set: { z: back, e: { state: "$ comparer|!écart trouvé|!fait à la main" } }, wires: [{ from: "c", to: "f", tone: "bad" }] }] },
      { set: { z: gone, f: { state: undefined }, p: { state: undefined }, e: { state: "$ remettre|stockage privé" } }, wires: [{ from: "c", to: "f", tone: "ok" }], then: [{ set: { k: gone, l2: back, e: { state: "$ règle|exception datée|+ 1 essai" } }, wires: [{ from: "k-o", to: "c", tone: "ok" }] }] },
    ],
  },
};
