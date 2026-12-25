import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** The drawing table and the room of models, on the little theatre: 400 by 230, floor at 203. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "architecture-a", name, title });

export const PICTURES: Record<string, Illustration> = {
  "cadre-architecture": widget("piliers", "Cochez une décision, voyez qui gagne et qui paie"),
  "echec-sur": widget("panne", "Coupez le courant"),
  "double-controle": widget("parts", "Partagez une clé"),
  "responsabilite-partagee": widget("couches", "Choisissez le service, trouvez le responsable"),
  "bell-lapadula": widget("secret", "Essayez de lire et d’écrire"),
  biba: widget("fiabilite", "Retournez les flèches"),
  "muraille-chine": widget("muraille", "Dressez le mur"),

  "confiance-zero": { kind: "stage", cases: [
    { name: "Le château fort", lesson: "Une seule enceinte : une fois franchie, plus rien ne pose de question.",
      items: [person("t", "thief", 40), thing("w", "wall", 130, FLOOR, { label: "Entrée" }), thing("a1", "server", 220, FLOOR, { state: "ok", label: "Agenda" }), thing("a2", "server", 290, FLOOR, { state: "ok", label: "Dossiers" }), thing("a3", "server", 360, FLOOR, { state: "ok", label: "Paie" }), thing("k", "key", 75, 150, { hidden: true })],
      frames: [
        { title: "Un bon mur, bien gardé", text: "Le pare-feu surveille l’entrée du réseau. Dehors, l’intrus n’obtient rien.", set: { t: { say: "Trop solide" } }, wires: [{ from: "t", to: "w", tone: "bad" }] },
        { title: "Il trouve une clé", text: "Un mot de passe d’accès distant a fui. Pour le mur, c’est donc un employé.", set: { k: { hidden: false, state: "glow" }, t: { say: "Bonjour, collègue" }, w: { state: "open" } } },
        { title: "Il est à l’intérieur", text: "Personne ne lui demande plus rien. Il commence par l’agenda.", set: { t: { x: 172 }, k: gone, w: { state: undefined }, a1: { state: "bad" } }, wires: [{ from: "t", to: "a1", tone: "bad" }] },
        { title: "Il passe d’un serveur à l’autre", text: "Les serveurs se font confiance entre eux. C’est le mouvement latéral.", set: { a2: { state: "bad" }, a3: { state: "bad" } }, wires: [{ from: "a1", to: "a2", tone: "bad" }, { from: "a2", to: "a3", tone: "bad" }] },
      ] },
    { name: "Confiance zéro", lesson: "L’intrus existe encore. Il n’a plus un immeuble devant lui, seulement une porte à la fois.",
      items: [person("t", "thief", 40), person("s", "sena", 95), thing("l", "laptop", 150, FLOOR), thing("g1", "shield", 275, 62, { size: 0.8 }), thing("g2", "shield", 275, 126, { size: 0.8 }), thing("g3", "shield", 275, 190, { size: 0.8 }), thing("a1", "app", 345, 62, { size: 0.85, label: "Agenda" }), thing("a2", "app", 345, 126, { size: 0.85, label: "Dossiers" }), thing("a3", "app", 345, 190, { size: 0.85, label: "Paie" })],
      frames: [
        { title: "Sena ouvre l’agenda", text: "L’agenda contrôle l’identité de Sena, l’état de son appareil et le droit d’ouvrir ce service. La décision ne vaut que pour cette demande.", set: { t: { x: -40 }, a1: { state: "open" }, s: { say: "Mon agenda" } }, wires: [{ from: "l", to: "g1", tone: "ok" }] },
        { title: "Elle essaie la paie", text: "Même personne, même appareil, autre porte. Son travail ne demande pas la paie : elle reste fermée.", set: { s: { say: "Et la paie ?" } }, wires: [{ from: "l", to: "g3", tone: "bad" }] },
        { title: "L’intrus a son mot de passe", text: "Il est sur le réseau interne, avec un appareil inconnu. L’emplacement ne lui donne rien.", set: { s: { x: -40 }, t: { x: 95, say: "Je suis Sena" }, l: { state: "bad" }, a1: { state: undefined } }, wires: [{ from: "l", to: "g1", tone: "bad" }] },
        { title: "Même avec l’appareil de Sena", text: "Il atteindrait l’agenda, pas le reste. Une alerte sur le poste retire l’accès en cours de route.", set: { t: { say: "Rien d’autre ?" }, a1: { state: "bad" } }, wires: [{ from: "l", to: "g2", tone: "bad" }, { from: "l", to: "g3", tone: "bad" }] },
      ] },
    { name: "Trust but verify", lesson: "Vérifier après, c’est utile. Vérifier avant, c’est ce que change la confiance zéro.",
      items: [person("a", "admin", 50), thing("s", "server", 185, FLOOR, { state: "ok", label: "Dossiers" }), thing("j", "sheet", 275, FLOOR, { state: "0", label: "Journal" }), person("m", "samuel", 350, { flip: true, hidden: true }), thing("h", "clock", 185, 100, { state: "9" })],
      frames: [
        { title: "Paul est connu, il entre", text: "On lui fait confiance au départ. Aucune question avant d’ouvrir.", set: { a: { say: "Comme d’habitude" } }, wires: [{ from: "a", to: "s", tone: "ok" }] },
        { title: "Tout s’écrit", text: "Le journal garde chaque geste, même celui qui n’était pas prévu.", set: { j: { state: "4" }, h: { state: "3" } }, wires: [{ from: "s", to: "j", tone: "ok" }] },
        { title: "Samuel relit plus tard", text: "Il repère une lecture à trois heures du matin. L’information est bonne, mais elle arrive après.", set: { m: { hidden: false, say: "C’était lundi..." }, s: { state: "bad" }, h: { state: "10" } }, wires: [{ from: "m", to: "j" }] },
      ] },
  ] },

  "noyau-confiance": { kind: "stage", cases: [
    { name: "DEP : lire n’est pas exécuter", lesson: "Une zone est soit modifiable, soit exécutable. Rarement les deux.",
      items: [person("t", "thief", 40), thing("code", "block", 200, 80, { label: "Code", size: 1.4 }), thing("data", "block", 200, 165, { label: "Données", size: 1.4 }), thing("b", "bug", 88, 165, { hidden: true, size: 0.8 }), thing("cpu", "chip", 335, 125, { label: "Processeur", size: 1.3 })],
      frames: [
        { title: "Deux zones, deux usages", text: "Le processeur exécute la zone de code. La zone de données ne contient que des valeurs.", set: { code: { state: "ok" }, cpu: { state: "ok" } }, wires: [{ from: "cpu", to: "code", tone: "ok" }] },
        { title: "Une saisie trop longue", text: "L’intrus profite d’une erreur du programme pour écrire ses instructions parmi les données.", set: { t: { say: "Voici mon nom..." }, b: { hidden: false, x: 145 }, data: { state: "bad" } }, wires: [{ from: "t", to: "data", tone: "bad" }] },
        { title: "Il essaie de les lancer", text: "Le processeur est envoyé vers la zone de données.", wires: [{ from: "cpu", to: "data", tone: "bad" }] },
        { title: "Le processeur s’y oppose", text: "Cette page porte la marque « ne pas exécuter ». Le programme est interrompu, l’attaque aussi.", set: { cpu: { say: "Pas exécutable" }, b: { state: "off" }, data: { state: "off" }, t: { say: "Raté" } } },
      ] },
    { name: "ASLR : les adresses bougent", lesson: "L’attaquant doit deviner. Une fuite d’adresse lui rend la réponse.",
      items: [person("t", "thief", 40), thing("s1", "block", 150, 60, { state: "off", label: "1000" }), thing("s2", "block", 210, 60, { state: "off", label: "2000" }), thing("s3", "block", 270, 60, { state: "off", label: "3000" }), thing("s4", "block", 330, 60, { state: "off", label: "4000" }), thing("f", "key", 210, 112, { label: "Fonction utile" }), thing("l", "laptop", 240, FLOOR)],
      frames: [
        { title: "Sans tirage au sort", text: "La fonction qui intéresse l’intrus est toujours à la même adresse. Il la note chez lui, sur sa propre copie.", set: { t: { say: "2000, comme hier" }, s2: { state: "bad" } }, wires: [{ from: "t", to: "s2", tone: "bad" }] },
        { title: "Avec ASLR, tout se déplace", text: "À chaque lancement, le système tire de nouvelles adresses. La fonction est ailleurs.", set: { s2: { state: "off" }, f: { x: 330 }, s4: { state: "ok" }, l: { state: "open" } } },
        { title: "Il vise l’ancienne place", text: "Il n’y a plus rien d’utile. Le programme s’arrête au lieu d’obéir.", set: { t: { say: "2000 ?" }, l: { state: "off" } }, wires: [{ from: "t", to: "s2", tone: "bad" }] },
        { title: "Au lancement suivant", text: "Encore une autre adresse. Des arrêts répétés finissent par se voir dans les journaux.", set: { s4: { state: "off" }, f: { x: 150 }, s1: { state: "ok" }, l: { state: "open" } } },
      ] },
  ] },

  "tpm-hsm": { kind: "stage", cases: [
    { name: "TPM : un démarrage connu", lesson: "La machine n’a pas dit « je suis saine ». Elle a retrouvé exactement l’état prévu.",
      items: [person("a", "awa", 40), thing("b1", "block", 115, 66, { state: "off", label: "Micrologiciel" }), thing("b2", "block", 205, 66, { state: "off", label: "Chargeur" }), thing("b3", "block", 295, 66, { state: "off", label: "Noyau" }), thing("tpm", "chip", 160, FLOOR, { label: "TPM" }), thing("k", "key", 160, 145, { hidden: true }), thing("d", "disk", 310, FLOOR, { label: "Disque chiffré" })],
      frames: [
        { title: "Awa allume son poste", text: "Le disque est chiffré. La clé dort dans le TPM, scellée.", set: { a: { say: "Bonjour" }, b1: { state: "warm" } } },
        { title: "Chaque étape mesure la suivante", text: "Avant de lancer un programme, on en calcule l’empreinte et on l’envoie au TPM, qui l’ajoute à son registre.", set: { b1: { state: "ok" }, b2: { state: "ok" }, b3: { state: "ok" } }, wires: [{ from: "b1", to: "tpm", tone: "ok" }, { from: "b2", to: "tpm", tone: "ok" }, { from: "b3", to: "tpm", tone: "ok" }] },
        { title: "Le registre a la bonne valeur", text: "C’est l’état prévu au moment du scellement. Le TPM libère la clé.", set: { tpm: { state: "ok", say: "État attendu" }, k: { hidden: false, x: 248, state: "glow" } } },
        { title: "Le disque s’ouvre", text: "La clé passe en mémoire, le système démarre.", set: { k: { x: 268 }, d: { state: "ok" }, a: { say: "C’est parti" } }, wires: [{ from: "tpm", to: "d", tone: "ok" }] },
      ] },
    { name: "TPM : le chargeur a changé", lesson: "Le démarrage mesuré n’empêche rien. C’est la clé absente qui protège.",
      items: [person("t", "thief", 40), thing("b1", "block", 115, 66, { state: "ok", label: "Micrologiciel" }), thing("b2", "block", 205, 66, { state: "ok", label: "Chargeur" }), thing("b3", "block", 295, 66, { state: "ok", label: "Noyau" }), thing("bug", "bug", 75, 180, { size: 0.8 }), thing("tpm", "chip", 160, FLOOR, { label: "TPM" }), thing("d", "disk", 310, FLOOR, { label: "Disque chiffré" }), thing("r", "key", 235, 160, { hidden: true, label: "Secours" })],
      frames: [
        { title: "Un portable oublié à l’hôtel", text: "L’intrus remplace le chargeur de démarrage par le sien, puis repose le portable.", set: { bug: { x: 205, y: 36 }, b2: { state: "bad" }, t: { say: "Discret" } } },
        { title: "Le registre raconte autre chose", text: "Une seule pièce diffère, et toute la valeur finale change.", set: { tpm: { state: "bad" } }, wires: [{ from: "b1", to: "tpm", tone: "ok" }, { from: "b2", to: "tpm", tone: "bad" }, { from: "b3", to: "tpm", tone: "ok" }] },
        { title: "La clé reste à l’intérieur", text: "Ce n’est pas l’état prévu. Le disque reste illisible, même pour qui tient la machine.", set: { tpm: { say: "État inconnu" }, d: { state: "off" }, t: { say: "Mince" } }, wires: [{ from: "tpm", to: "d", tone: "bad" }] },
        { title: "Et après une mise à jour légitime ?", text: "Le même blocage peut arriver à Awa. D’où la clé de récupération, rangée ailleurs que dans le portable.", set: { t: { x: -40 }, bug: gone, b2: { state: "warm" }, r: { hidden: false, state: "glow" }, d: { state: "ok" }, tpm: { state: undefined } } },
      ] },
    { name: "HSM : signer sans montrer", lesson: "La clé ne sort pas. Le droit de s’en servir, lui, se vole : on surveille les demandes.",
      items: [person("i", "idriss", 40), thing("s", "server", 120, FLOOR, { state: "ok", label: "Paiements" }), thing("h", "vault", 285, FLOOR, { label: "HSM" }), thing("k", "key", 285, 112, { label: "Clé privée" }), thing("f", "sheet", 170, 130, { hidden: true, state: "2" }), thing("j", "screen", 112, 60, { state: "ok", label: "Alertes", size: 0.7 }), person("o", "oumar", 370, { hidden: true, flip: true })],
      frames: [
        { title: "Un virement à signer", text: "Le serveur de paiement n’a pas la clé. Il envoie le document au HSM.", set: { f: { hidden: false, x: 228 }, i: { say: "Un virement" } }, wires: [{ from: "s", to: "h" }] },
        { title: "La signature revient seule", text: "Le calcul se fait dans le boîtier. La clé n’a pas bougé.", set: { f: { x: 150, state: "4" }, i: { say: "Signé" } }, wires: [{ from: "h", to: "s", tone: "ok" }] },
        { title: "Le serveur est compromis", text: "L’intrus ne peut pas copier la clé. Il peut demander des signatures, beaucoup de signatures.", set: { s: { state: "bad" }, i: { x: -40 }, f: { x: 228, state: "2" } }, wires: [{ from: "s", to: "h", tone: "bad" }] },
        { title: "Un plafond, et quelqu’un qui regarde", text: "Le nombre de demandes sort de l’habitude. Oumar coupe l’accès du serveur. La clé, elle, reste bonne.", set: { j: { state: "bad" }, o: { hidden: false, say: "On coupe" }, f: gone, s: { state: "off" } }, wires: [{ from: "h", to: "j", tone: "bad" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "defense-profondeur": {
    items: [person("t", "thief", 34), thing("m", "envelope", 34, 105, { hidden: true }), thing("f", "shield", 102, FLOOR, { label: "Filtre" }), thing("l", "laptop", 188, FLOOR, { label: "Poste" }), thing("w", "wall", 255, FLOOR, { label: "Cloison" }), thing("d", "disk", 325, FLOOR, { state: "ok", label: "Dossiers" }), thing("b", "bug", 188, 160, { hidden: true, size: 0.8 }), thing("s", "siren", 292, 142, { hidden: true }), person("o", "oumar", 142, { hidden: true }), thing("c", "tape", 345, 50, { state: "lock", label: "Copie hors ligne" })],
    frames: [
      { set: { m: { hidden: false, x: 70, y: 175 }, t: { say: "Votre facture" } } },
      { set: { m: { x: 146, y: 190 }, f: { state: "bad", say: "Rien trouvé" } }, wires: [{ from: "t", to: "f", tone: "bad" }] },
      { set: { m: gone, l: { state: "bad" }, b: { hidden: false } } },
      { set: { b: { x: 220, y: 160 }, w: { say: "Par ici, non" } }, wires: [{ from: "l", to: "w", tone: "bad" }] },
      { set: { b: gone, s: { hidden: false, state: "on" }, o: { hidden: false, say: "On isole" }, l: { state: "off" }, t: { x: -40 }, c: { state: "ok" } } },
    ],
  },
  "vie-privee-conception": {
    items: [person("l", "lina", 45), thing("s", "sheet", 110, FLOOR, { state: "0", label: "Analyse" }), thing("p", "phone", 215, FLOOR, { label: "Téléphone", size: 1.3 }), thing("a", "block", 160, 58, { label: "Pas" }), thing("g", "block", 225, 58, { label: "Position" }), thing("c", "block", 290, 58, { label: "Contacts" }), thing("r", "gauge", 312, FLOOR, { hidden: true, state: "20", label: "Risque" }), person("m", "member", 365, { flip: true }), person("n", "nadege", 160, { hidden: true }), thing("k", "padlock", 254, 203, { hidden: true, size: 0.8 })],
    frames: [
      { set: { s: { state: "1" }, l: { say: "Trois données" } }, wires: [{ from: "a", to: "p" }, { from: "g", to: "p" }, { from: "c", to: "p" }] },
      { set: { s: { state: "2" }, g: { state: "off" }, c: { state: "off" }, a: { state: "ok" }, m: { say: "Pour quoi faire ?" } }, wires: [{ from: "a", to: "p", tone: "ok" }] },
      { set: { s: { state: "3" }, g: gone, c: gone, r: { hidden: false, state: "78" }, m: { say: "Et si ça fuit ?" } } },
      { set: { r: { state: "22" }, k: { hidden: false }, a: { x: 215, y: 58 }, l: { say: "Calcul sur place" } } },
      { set: { s: { state: "4" }, n: { hidden: false, say: "D’accord ainsi" }, k: { state: "ok" } } },
    ],
  },
  "cycle-systeme": {
    items: [person("a", "awa", 40), person("k", "koffi", 100), thing("s", "sheet", 165, FLOOR, { state: "0", hidden: true, label: "Exigences" }), thing("p", "screen", 235, FLOOR, { hidden: true, label: "Plan" }), thing("c1", "code", 235, 100, { hidden: true }), thing("c2", "code", 385, 100, { hidden: true }), thing("sv", "server", 325, FLOOR, { hidden: true, label: "Service" }), person("l", "lina", 380, { hidden: true, flip: true }), thing("z", "lens", 325, 118, { hidden: true }), person("o", "oumar", 260, { hidden: true }), thing("sh", "shredder", 165, FLOOR, { hidden: true, label: "Effacement" }), thing("d", "disk", 325, 118, { hidden: true, size: 0.8 })],
    frames: [
      { set: { a: { say: "Suivre mes demandes" } } },
      { set: { s: { hidden: false, state: "4" }, k: { say: "Session : 15 min max" } } },
      { set: { p: { hidden: false }, k: { state: "point", say: "Le contrôle, ici" } } },
      { set: { k: { state: "stand" }, p: gone, l: { hidden: false }, c1: { hidden: false, x: 300 }, c2: { hidden: false, x: 350 }, sv: { hidden: false } }, wires: [{ from: "c1", to: "sv" }, { from: "c2", to: "sv" }] },
      { set: { c1: gone, c2: gone, z: { hidden: false, state: "ok" }, a: { say: "Oui, c’est ça" }, l: { say: "Vu" } } },
      { set: { z: gone, l: gone, s: gone, k: { x: -40 }, sv: { state: "ok" }, o: { hidden: false, say: "Je surveille" } }, wires: [{ from: "a", to: "sv", tone: "ok" }] },
      { set: { sv: { state: "off" }, sh: { hidden: false, state: "on" }, d: { hidden: false, x: 165, y: 130 }, o: { x: 262, say: "Effacé, prouvé" } } },
    ],
  },
  "bell-lapadula": {
    items: [person("f", "fatou", 45, { label: "Secret" }), thing("l", "laptop", 120, FLOOR), thing("s", "folder", 335, 56, { label: "Dossier Secret" }), thing("i", "folder", 335, FLOOR, { label: "Dossier Interne" }), thing("r", "bug", 120, 140, { hidden: true, size: 0.8, label: "Programme piégé" }), thing("c", "block", 335, 56, { hidden: true, state: "bad" }), person("n", "sena", 232, { hidden: true, label: "Interne" }), person("m", "samuel", 195, { hidden: true, label: "De confiance" }), thing("p", "sheet", 195, 105, { hidden: true, state: "4", size: 0.7 })],
    frames: [
      { set: { s: { state: "open" }, f: { say: "J’ai le niveau" } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
      { set: { r: { hidden: false }, c: { hidden: false, x: 195, y: 145 } }, wires: [{ from: "s", to: "r", tone: "bad" }] },
      { set: { n: { hidden: false, say: "Je lis l’Interne" }, c: { x: 190, y: 172 } }, wires: [{ from: "r", to: "i", tone: "bad" }] },
      { set: { i: { say: "Pas vers le bas" }, c: { state: "off", x: 195, y: 145 } } },
      { set: { r: gone, c: gone, n: gone, m: { hidden: false, say: "Relu, déclassé" }, p: { hidden: false, x: 285, y: 170 }, i: { state: "open" } }, wires: [{ from: "m", to: "i", tone: "ok" }] },
    ],
  },
  "muraille-chine": {
    items: [person("s", "samuel", 45), thing("a", "building", 215, 80, { size: 0.75, label: "Palmiers" }), thing("b", "building", 340, 80, { size: 0.75, label: "Port" }), thing("c", "building", 215, FLOOR, { size: 0.75, label: "Labo Nord" }), thing("d", "building", 340, FLOOR, { size: 0.75, label: "Labo Sud" }), thing("w1", "wall", 277, 80, { size: 0.8, hidden: true }), thing("w2", "wall", 277, FLOOR, { size: 0.8, hidden: true }), thing("n", "sheet", 88, 203, { hidden: true, size: 0.7, state: "4" }), person("l", "lina", 120, { hidden: true })],
    frames: [
      { set: { s: { say: "Par où commencer ?" } }, wires: [{ from: "s", to: "a" }, { from: "s", to: "b" }, { from: "s", to: "c" }, { from: "s", to: "d" }] },
      { set: { n: { hidden: false }, s: { say: "Les Palmiers" } }, wires: [{ from: "s", to: "a", tone: "ok" }] },
      { set: { w1: { hidden: false }, b: { state: "off" } }, wires: [{ from: "s", to: "b", tone: "bad" }] },
      { set: { w2: { hidden: false }, d: { state: "off" }, s: { say: "Un labo, oui" } }, wires: [{ from: "s", to: "c", tone: "ok" }] },
      { set: { n: { x: 150, y: 165, state: "4" }, l: { hidden: false, say: "Je suis au Port" }, c: { state: undefined } }, wires: [{ from: "s", to: "c", tone: "bad" }] },
    ],
  },
  "criteres-communs": {
    items: [person("k", "koffi", 40), thing("pp", "book", 95, FLOOR, { hidden: true, label: "PP" }), person("v", "visitor", 230, { hidden: true, flip: true, label: "Vendeur" }), thing("toe", "router", 165, FLOOR, { hidden: true, label: "TOE" }), thing("st", "sheet", 285, FLOOR, { hidden: true, state: "3", label: "ST" }), person("e", "auditor", 230, { hidden: true, label: "Laboratoire" }), thing("z", "lens", 180, 145, { hidden: true }), thing("g", "gauge", 350, FLOOR, { hidden: true, state: "10", label: "EAL" }), thing("c", "seal", 165, 98, { hidden: true, label: "Certificat" }), thing("q", "building", 350, FLOOR, { hidden: true, label: "NIAP" }), person("n", "nadege", 300, { hidden: true, flip: true, label: "Direction" })],
    frames: [
      { set: { pp: { hidden: false }, k: { say: "Voilà mon besoin" } } },
      { set: { v: { hidden: false, say: "Il fait tout cela" }, toe: { hidden: false }, st: { hidden: false } } },
      { set: { v: gone, e: { hidden: false, say: "Vérifions" }, z: { hidden: false }, g: { hidden: false, state: "55" } }, wires: [{ from: "e", to: "toe" }] },
      { set: { z: gone, g: gone, e: gone, q: { hidden: false }, st: { state: "4" }, c: { hidden: false, state: "ok" } }, wires: [{ from: "q", to: "c", tone: "ok" }] },
      { set: { q: gone, st: gone, pp: gone, n: { hidden: false, say: "J’accepte ce risque" }, toe: { state: "on" }, k: { say: "On l’installe" } }, wires: [{ from: "n", to: "toe", tone: "ok" }] },
    ],
  },
};
