import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Workshop of scenarios, staff office and crisis room, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const here: Look = { hidden: false };

const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "gouvernance-b", name, title });

export const PICTURES: Record<string, Illustration> = {
  "niveaux-service": { kind: "widget", floor: "gouvernance-b", name: "neufs", title: "Ajoutez des neufs, comptez les minutes" },
  stride: widget("stride", "Touchez le plan, cherchez la menace"),
  "priorite-menaces": widget("arbre", "Fermez des branches de l’arbre"),
  sensibilisation: widget("campagne", "Réglez une campagne d’essai"),
  "ingenierie-sociale": widget("indices", "Repérez les indices"),
  "delais-reprise": widget("frise", "Réglez les délais, tenez la limite"),
  "dependances-externes": widget("dependances", "Coupez un fournisseur"),

  "materiel-piege": { kind: "stage", cases: [
    { name: "La contrefaçon", lesson: "Une bonne copie échappe souvent au contrôle : mieux vaut ne pas l’acheter.",
      items: [person("k", "koffi", 45), person("c", "courier", 330, { flip: true }), thing("p", "parcel", 280), thing("l", "lens", 160, 190, { hidden: true }), thing("ch", "chip", 200, 203, { hidden: true }), thing("s", "seal", 320, 195, { hidden: true, label: "Circuit autorisé" })],
      frames: [
        { title: "Une très bonne affaire", text: "Un revendeur inconnu propose le même matériel, moitié prix. Le carton a l’air parfait.", set: { c: { say: "Moitié prix !" } } },
        { title: "Dedans, une copie", text: "La puce porte la bonne marque. Elle n’a jamais vu l’usine du constructeur.", set: { p: { x: 130 }, ch: { hidden: false, state: "bad" }, l: { hidden: false, x: 245, y: 190 }, k: { say: "Ce n’est pas la vraie" } } },
        { title: "Retour à la source", text: "L’équipe compare le numéro du produit aux informations du constructeur et vérifie la provenance par le circuit d’achat autorisé.", set: { c: { x: 440 }, l: gone, p: { state: "ok" }, ch: { state: "ok" }, s: { hidden: false, state: "ok" }, k: { say: "Numéro reconnu" } }, wires: [{ from: "s", to: "ch", tone: "ok" }] },
      ] },
    { name: "L’ajout en route", lesson: "Le trajet fait partie du produit : on le suit, et l’on vérifie à l’arrivée.",
      items: [thing("u", "building", 50, FLOOR, { label: "Usine" }), thing("t", "truck", 135), thing("p", "parcel", 210, 203, { hidden: true }), person("x", "thief", 440, { flip: true }), thing("b", "bug", 285, 150, { hidden: true }), person("k", "koffi", 350, { flip: true, hidden: true }), thing("sh", "sheet", 295, 200, { hidden: true, state: "0" })],
      frames: [
        { title: "Le vrai produit part", text: "Le circuit vérifié relie la commande au fabricant attendu. À la réception, l’équipe devra encore confirmer l’identifiant du produit et contrôler son état.", set: { t: { x: 150 } } },
        { title: "Un arrêt imprévu", text: "Dans un entrepôt, quelqu’un ouvre le carton et ajoute un petit composant.", set: { t: { x: 130 }, p: { hidden: false }, x: { x: 290, say: "Juste une minute" }, b: { hidden: false, x: 245, y: 160 } }, wires: [{ from: "x", to: "p", tone: "bad" }] },
        { title: "Le carton est refermé", text: "Le scellé est imité. À l’œil, rien ne se voit.", set: { x: { x: 440 }, b: { hidden: true, x: 210, y: 190 } } },
        { title: "La liste signée sert de repère", text: "Koffi compare les pièces à la liste signée par l’usine : il y en a une de trop. Un ajout mieux caché demanderait un examen plus poussé.", set: { k: { hidden: false, say: "Une pièce de trop" }, sh: { hidden: false, state: "3" }, p: { state: "bad" } }, wires: [{ from: "sh", to: "p", tone: "bad" }] },
      ] },
    { name: "La racine de confiance", lesson: "Chaque maillon vérifie le suivant. Tout repose sur le premier, que l’on ne peut pas réécrire.",
      items: [thing("ch", "chip", 55, FLOOR, { label: "Puce", size: 1.2 }), thing("f", "code", 155, FLOOR, { label: "Micrologiciel" }), thing("o", "code", 250, FLOOR, { label: "Système" }), thing("l", "laptop", 345, FLOOR, { state: "off" }), thing("b", "bug", 158, 146, { hidden: true }), thing("d", "disk", 60, 72, { hidden: true, size: 0.8, label: "Copie" })],
      frames: [
        { title: "Le premier maillon", text: "Au démarrage, la puce lit un code gravé à l’usine, qui n’est pas prévu pour être réécrit.", set: { ch: { state: "ok", say: "Je commence" } } },
        { title: "Chacun vérifie le suivant", text: "La puce contrôle le micrologiciel, qui contrôle le système. L’ordinateur s’ouvre.", set: { f: { state: "ok" }, o: { state: "ok" }, l: { state: "open" } }, wires: [{ from: "ch", to: "f", tone: "ok" }, { from: "f", to: "o", tone: "ok" }, { from: "o", to: "l", tone: "ok" }] },
        { title: "Un maillon a changé", text: "Le micrologiciel a été modifié. Sa signature ne correspond plus : le démarrage s’arrête là.", set: { b: { hidden: false }, f: { state: "bad" }, o: { state: undefined }, l: { state: "off" }, ch: { say: "Je m’arrête" } }, wires: [{ from: "ch", to: "f", tone: "bad" }] },
        { title: "Revenir à une version saine", text: "La machine recharge une copie protégée, puis reprend la chaîne depuis le début.", set: { b: gone, d: { hidden: false, state: "ok" }, f: { state: "ok" }, o: { state: "ok" }, l: { state: "open" } }, wires: [{ from: "d", to: "f", tone: "ok" }] },
      ] },
  ] },

  recrutement: { kind: "stage", cases: [
    { name: "Ce que le poste demande", lesson: "Le poste justifie le contrôle. Le candidat sait ce que l’on vérifie.",
      items: [person("n", "nadege", 60), thing("d", "desk", 135), thing("f", "sheet", 135, 162, { state: "0", size: 0.8 }), person("i", "idriss", 210, { flip: true }), thing("c", "coins", 335, 95, { label: "Virements" }), thing("s", "seal", 335, 64, { hidden: true, label: "Diplôme" }), thing("p", "phone", 275, 126, { hidden: true, label: "Références" })],
      frames: [
        { title: "D’abord, le poste", text: "Il s’agit de valider des virements. C’est un poste sensible, et cela se dit dès l’annonce.", set: { n: { say: "Un poste sensible" } }, wires: [{ from: "n", to: "c" }] },
        { title: "On prévient le candidat", text: "Nadège explique ce qu’elle va vérifier, et auprès de qui. Idriss donne les noms.", set: { i: { say: "Voici deux contacts" }, f: { state: "2" } } },
        { title: "On vérifie à la source", text: "L’école confirme le diplôme. Deux anciens responsables parlent du travail.", set: { c: gone, s: { hidden: false, state: "ok" }, p: { hidden: false, state: "ring" }, f: { state: "4" } }, wires: [{ from: "n", to: "s", tone: "ok" }, { from: "n", to: "p", tone: "ok" }] },
      ] },
    { name: "La question de trop", lesson: "Une donnée que l’on n’a pas ne peut ni fuir, ni peser sur le choix.",
      items: [person("n", "nadege", 60), thing("l", "laptop", 130), person("i", "idriss", 350, { flip: true }), thing("a", "folder", 215, 62, { hidden: true, label: "Vacances" }), thing("b", "folder", 290, 62, { hidden: true, label: "Santé" }), thing("sh", "shredder", 235, FLOOR, { hidden: true })],
      frames: [
        { title: "Une recherche rapide", text: "Un recruteur pressé tape le nom du candidat sur un réseau social personnel.", set: { n: { say: "Juste un coup d’œil" }, l: { state: "open" } } },
        { title: "On apprend ce qu’il ne faut pas", text: "Santé, famille, opinions : rien de tout cela ne concerne le poste. Et l’on ne peut plus l’oublier.", set: { a: { hidden: false, state: "bad" }, b: { hidden: false, state: "bad" }, l: { state: "bad" }, i: { say: "C’est ma vie privée" } }, wires: [{ from: "l", to: "a", tone: "bad" }, { from: "l", to: "b", tone: "bad" }] },
        { title: "On s’en tient au travail", text: "La règle écrite limite les sources. Ce qui n’a pas de lien avec le poste ne se collecte pas.", set: { a: { hidden: true, x: 235, y: 150 }, b: { hidden: true, x: 235, y: 150 }, sh: { hidden: false, state: "on" }, l: { state: undefined }, n: { say: "Parlons du poste" } } },
      ] },
    { name: "Le premier matin", lesson: "Les engagements d’abord, les accès ensuite.",
      items: [person("i", "idriss", 45), thing("f1", "sheet", 115, 195, { state: "0", label: "NDA" }), thing("f2", "sheet", 180, 195, { state: "0", label: "Charte" }), thing("c", "account", 250, 66, { state: "off", label: "Compte" }), person("m", "mariam", 345, { flip: true }), thing("b", "card", 310, 160, { hidden: true })],
      frames: [
        { title: "Le compte attend", text: "Tout est prêt, mais rien n’est ouvert. Mariam attend deux signatures.", set: { m: { say: "D’abord, signez" } } },
        { title: "Idriss lit, puis signe", text: "L’accord de confidentialité tient même après son départ. La charte dit comment utiliser les outils.", set: { f1: { state: "4" }, f2: { state: "4" }, i: { state: "hold", say: "Lu et compris" } } },
        { title: "La porte s’ouvre", text: "Le compte s’active et le badge est remis. On sait quelle version de la charte il a signée.", set: { c: { state: "ok" }, b: { hidden: false, x: 88, y: 136 }, m: { state: "point" } }, wires: [{ from: "m", to: "c", tone: "ok" }] },
      ] },
  ] },

  "fin-contrat": { kind: "stage", cases: [
    { name: "Elle a choisi de partir", lesson: "Le temps du préavis sert à transmettre, et à réduire les accès peu à peu.",
      items: [person("l", "lina", 60), person("k", "koffi", 330, { flip: true }), thing("d", "folder", 105, 195, { state: "open", label: "Dossiers" }), thing("c", "account", 200, 62, { state: "ok", label: "Compte de Lina", size: 1.2 }), thing("h", "clock", 295, 78, { state: "3" }), thing("p", "laptop", 160, 203, { hidden: true })],
      frames: [
        { title: "Un préavis, un plan", text: "Lina part dans un mois. On liste ce qu’elle sait, ce qu’elle détient et qui prend la suite.", set: { l: { say: "Je pars dans un mois" } } },
        { title: "Le relais", text: "Koffi reprend les dossiers un par un. Lina perd les accès dont elle n’a plus besoin.", set: { d: { x: 270 }, h: { state: "7" }, c: { state: "try" }, k: { say: "J’ai tout repris" } }, wires: [{ from: "l", to: "k", tone: "ok" }] },
        { title: "Le dernier jour", text: "Elle rend son ordinateur contre un reçu. Le compte se ferme à l’heure prévue.", set: { p: { hidden: false, x: 175 }, h: { state: "12" }, c: { state: "off" }, l: { x: 110, say: "Merci à tous" } } },
      ] },
    { name: "On lui annonce", lesson: "L’annonce et la coupure ont lieu à la même minute. Ni la veille, ni le lendemain.",
      items: [person("m", "mariam", 45), thing("c", "account", 105, 150, { state: "ok", label: "Compte" }), thing("h", "clock", 170, 85, { state: "9" }), thing("w", "wall", 170), person("n", "nadege", 235), person("s", "samuel", 285), person("p", "visitor", 350, { flip: true }), person("q", "visitor", 350, { hidden: true }), thing("b", "card", 320, 158, { hidden: true })],
      frames: [
        { title: "La veille, en confidence", text: "Dans l’équipe des accès, seule Mariam connaît l’heure. Prévenir tout le monde créerait une rumeur.", set: { m: { say: "Dix heures, compris" }, p: { hidden: true } } },
        { title: "Dix heures", text: "L’entretien commence, en privé, avec un témoin. De l’autre côté du mur, le compte se ferme.", set: { p: here, h: { state: "10" }, n: { say: "Asseyez-vous" }, c: { state: "off" } }, wires: [{ from: "m", to: "c", tone: "bad" }] },
        { title: "Ce qui se rend", text: "Badge, ordinateur, clés : la liste vient de l’inventaire. On rappelle la confidentialité signée à l’embauche.", set: { b: { hidden: false, state: "off" }, s: { state: "hold" } } },
        { title: "Une sortie digne", text: "Samuel l’accompagne, sans mise en scène. Les secrets partagés changent dans l’heure.", set: { p: gone, q: { hidden: false, x: 372, state: "walk" }, s: { x: 320, state: "walk" }, b: gone, m: { say: "Secrets changés" } } },
      ] },
    { name: "Il change de poste", lesson: "Une mutation, c’est un départ et une arrivée. On fait les deux.",
      items: [person("t", "theo", 60), thing("d1", "folder", 130, 62, { state: "open", label: "Réseau" }), thing("d2", "folder", 330, 62, { label: "Contrôle" }), thing("k1", "key", 90, 150, { state: "glow" }), thing("k2", "key", 330, 140, { hidden: true }), person("m", "mariam", 220)],
      frames: [
        { title: "Théo part au contrôle", text: "Il va vérifier le travail de son ancienne équipe. Ses anciens droits deviennent un problème.", set: { t: { say: "Nouveau poste lundi" } } },
        { title: "D’abord, retirer", text: "L’ancienne clé revient à Mariam. Sinon, Théo pourrait se contrôler lui-même.", set: { k1: { x: 262, y: 162, state: undefined }, d1: { state: undefined }, m: { say: "Je reprends celle-ci" } }, wires: [{ from: "t", to: "m", tone: "ok" }] },
        { title: "Puis donner", text: "Il reçoit les accès du nouveau poste, et la formation qui va avec.", set: { k1: gone, k2: { hidden: false, x: 338, y: 162, state: "glow" }, d2: { state: "open" }, t: { x: 295, say: "Bonjour, l’équipe" } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "modelisation-menaces": {
    items: [person("l", "lina", 45), person("k", "koffi", 350, { flip: true }), thing("a", "account", 115, 64, { label: "Adhérent", size: 1.2 }), thing("w", "wall", 180, 66, { hidden: true, size: 0.62, label: "Frontière" }), thing("p", "app", 254, 64, { label: "Application" }), thing("d", "disk", 335, 64, { label: "Dossiers", size: 0.9 }), thing("b", "bug", 180, 180, { hidden: true, size: 1.2 }), thing("s", "shield", 250, 180, { hidden: true }), thing("v", "sheet", 190, 200, { hidden: true, state: "4" })],
    frames: [
      { set: { l: { say: "Qui envoie quoi ?" } }, wires: [{ from: "a", to: "p" }, { from: "p", to: "d" }] },
      { set: { w: { hidden: false, state: "bad" }, b: { hidden: false }, p: { state: "bad" }, k: { state: "point", say: "Et si l’on trichait ?" } } },
      { set: { w: { state: "open" }, b: { state: "off", x: 140 }, s: { hidden: false }, p: { state: "open" }, l: { say: "Je m’en charge" }, k: { state: "stand" } } },
      { set: { b: gone, v: { hidden: false }, k: { say: "Testé. Et demain ?" } }, wires: [{ from: "v", to: "s", tone: "ok" }] },
    ],
  },
  "priorite-menaces": {
    items: [...seat("s", "samuel", "left"), terminal("e", "left", "$ étape 1"), person("n", "nadege", 368, { flip: true }), thing("o", "sheet", 334, 172, { state: "1", size: 0.8 }), thing("c", "coins", 250, 172, { hidden: true, label: "Coût d’un arrêt" }),
      person("t", "thief", 150, { hidden: true }), thing("a", "app", 202, FLOOR, { hidden: true, label: "Site", size: 0.9 }), thing("v", "server", 258, FLOOR, { hidden: true, label: "Service", size: 0.9 }), thing("b", "disk", 318, FLOOR, { hidden: true, label: "Dossiers", size: 0.9 }),
      thing("f1", "border", 230, FLOOR, { hidden: true }), thing("f2", "border", 288, FLOOR, { hidden: true }), thing("b1", "bug", 202, 158, { hidden: true, size: 0.7 }), thing("b2", "bug", 258, 140, { hidden: true, size: 0.7 }), thing("g", "gauge", 206, 66, { hidden: true, state: "10", label: "Risque" })],
    frames: [
      { set: { c: here, n: { state: "hold", say: "Un arrêt : 40 000 $" }, e: { state: "$ étape 1|objectifs" } } },
      { set: { c: gone, o: gone, n: { state: undefined }, a: here, e: { state: "$ étape 2|site" } }, then: [
        { set: { v: here, e: { state: "$ étape 2|site|service" } } },
        { set: { b: here, e: { state: "$ étape 2|site, service|base" } } },
      ] },
      { set: { e: { state: "$ étape 3|flux du dossier" } }, wires: [{ from: "a", to: "v" }, { from: "v", to: "b" }], then: [
        { set: { f1: here, f2: here, e: { state: "$ étape 3|flux du dossier|2 frontières" } }, wires: [{ from: "a", to: "v" }, { from: "v", to: "b" }] },
      ] },
      { set: { e: { state: "$ étape 4|lire le journal" } }, then: [
        { set: { t: here, e: { state: "$ étape 4|!sondes du site|!vol de dossiers" } }, wires: [{ from: "t", to: "a", tone: "bad" }] },
      ] },
      { set: { t: gone, e: { state: "$ étape 5|scan du site" } }, wires: [{ from: "s-o", to: "a" }], then: [
        { set: { b1: here, a: { state: "bad" }, e: { state: "$ étape 5|!champ ouvert" } } },
        { set: { b2: here, v: { state: "bad" }, e: { state: "$ étape 5|!champ ouvert|!droits larges" } } },
      ] },
      { set: { t: here, e: { state: "$ étape 6|chemin A" } }, wires: [{ from: "t", to: "a", tone: "bad" }], then: [
        { set: {}, wires: [{ from: "t", to: "a", tone: "bad" }, { from: "a", to: "v", tone: "bad" }] },
        { set: { b: { state: "bad" }, e: { state: "$ étape 6|!chemin A : oui|chemin B : non" } }, wires: [{ from: "t", to: "a", tone: "bad" }, { from: "a", to: "v", tone: "bad" }, { from: "v", to: "b", tone: "bad" }] },
      ] },
      { set: { t: gone, g: { hidden: false, state: "85" }, e: { state: "$ étape 7|!chemin A : fort" } }, then: [
        { set: { b1: gone, a: { state: "open" }, v: { state: "ok" }, b2: gone, b: { state: undefined }, g: { state: "30" }, e: { state: "$ étape 7|parade : 2000 $|reste : faible" }, n: { state: "point", say: "On commence là" } } },
      ] },
    ],
  },
  "risque-fournisseur": {
    items: [person("n", "nadege", 45), thing("t", "truck", 215, FLOOR, { label: "Traiteur" }), thing("h", "building", 325, FLOOR, { label: "Hébergeur" }), thing("g1", "gauge", 215, 130, { state: "10", size: 0.8 }), thing("g2", "gauge", 325, 95, { state: "90", size: 0.8 }), thing("se", "seal", 325, 92, { hidden: true }), thing("f", "sheet", 115, 200, { hidden: true, state: "0", label: "Contrat" }), thing("v", "server", 165, FLOOR, { hidden: true, size: 0.9 }), thing("p", "padlock", 245, 160, { hidden: true }), thing("ch", "chart", 105, 80, { hidden: true, state: "4" }), thing("d", "disk", 325, 95, { hidden: true, size: 0.7 }), thing("x", "building", 245, 203, { hidden: true, size: 0.6, label: "Rang 2" })],
    frames: [
      { set: { n: { say: "Lequel nous arrête ?" } } },
      { set: { t: gone, g1: gone, g2: gone, se: { hidden: false, state: "ok" }, n: { say: "Montrez vos preuves" } }, wires: [{ from: "n", to: "se", tone: "ok" }] },
      { set: { se: gone, f: { hidden: false, state: "4" }, h: { say: "Audit : d’accord" } }, wires: [{ from: "f", to: "h", tone: "ok" }] },
      { set: { v: here, p: here }, wires: [{ from: "v", to: "h", tone: "ok" }] },
      { set: { p: gone, x: { hidden: false, state: "bad" }, ch: here, n: { say: "Qui est ce nouveau ?" } }, wires: [{ from: "h", to: "x", tone: "bad" }] },
      { set: { x: gone, ch: gone, h: { state: "off" }, d: { hidden: false, x: 178, y: 130, state: "ok" }, n: { say: "Données rendues" } } },
    ],
  },
  prestataires: {
    items: [person("c", "auditor", 60), person("k", "koffi", 350, { flip: true }), thing("f", "sheet", 125, 198, { state: "1", label: "Mission" }), thing("a", "account", 195, 66, { hidden: true, label: "Fin : 31 janvier", size: 1.2 }), thing("b", "card", 200, 170, { hidden: true }), thing("s", "server", 285, FLOOR, { hidden: true }), thing("o", "camera", 225, 75, { hidden: true, state: "on" })],
    frames: [
      { set: { k: { say: "Trois semaines, pas plus" } } },
      { set: { f: { state: "4" }, c: { state: "hold", say: "Je signe les deux" } } },
      { set: { a: { hidden: false, state: "ok" }, b: { hidden: false, x: 100, y: 142 }, c: { state: "stand" } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
      { set: { s: here, f: gone, a: { x: 80 }, b: { x: 200, y: 150 }, c: { x: 235 }, k: { x: 345, say: "Je reste avec vous" }, o: { hidden: false, x: 215, y: 62 } }, wires: [{ from: "c", to: "s", tone: "ok" }] },
      { set: { s: gone, o: gone, a: { x: 200, state: "off", label: "Expiré" }, b: { x: 300, y: 160, state: "off" }, f: { hidden: false, x: 255, state: "4", label: "Livré" }, c: { x: -40, state: "walk" }, k: { say: "Badge rendu" } } },
    ],
  },
  "analyse-impact": {
    items: [person("n", "nadege", 40), thing("h", "clock", 95, 66, { state: "12" }), person("a", "awa", 170), person("i", "idriss", 260), person("l", "lina", 350), thing("g1", "gauge", 170, 62, { state: "5", label: "Soins" }), thing("g2", "gauge", 260, 62, { state: "5", label: "Paiements" }), thing("g3", "gauge", 350, 62, { state: "5", label: "Site web" }), thing("s", "server", 215, FLOOR, { hidden: true, size: 0.8 }), thing("r", "antenna", 305, FLOOR, { hidden: true, size: 0.8 }), thing("f", "sheet", 100, 200, { hidden: true, state: "4" })],
    frames: [
      { set: { n: { say: "Que faites-vous ?" } } },
      { set: { h: { state: "16" }, g1: { state: "92" }, g2: { state: "45" }, g3: { state: "12" }, a: { say: "À 16 h, cela presse" } } },
      { set: { g1: { label: "8 heures" }, g2: { label: "1 jour" }, g3: { label: "3 jours" }, i: { say: "Je tiens une journée" } } },
      { set: { s: here, r: { hidden: false, state: "on" }, i: { say: "Même serveur qu’Awa" } }, wires: [{ from: "a", to: "s" }, { from: "i", to: "s" }, { from: "i", to: "r" }, { from: "l", to: "r" }] },
      { set: { g1: { label: "1er" }, g2: { label: "2e" }, g3: { label: "3e" }, f: here, n: { state: "hold", say: "Je signe cet ordre" } } },
    ],
  },
  "plan-continuite": {
    items: [person("n", "nadege", 40), person("o", "oumar", 100), thing("s", "building", 215, FLOOR, { label: "Siège" }), thing("r", "building", 345, FLOOR, { hidden: true, size: 0.7, label: "Site de repli" }), thing("c", "coins", 45, 150, { hidden: true }), thing("g", "gauge", 215, 95, { hidden: true, state: "85" }), thing("f", "sheet", 150, 200, { hidden: true, state: "1", size: 0.9 }), thing("fl", "flame", 215, 112, { hidden: true }), person("a", "awa", 270, { hidden: true }), thing("k", "clock", 280, 85, { hidden: true, state: "3" })],
    frames: [
      { set: { c: { hidden: false, x: 145, y: 200 }, n: { say: "Oumar, à vous de jouer" } } },
      { set: { c: gone, g: here, o: { say: "Quoi d’abord ?" } } },
      { set: { r: here }, wires: [{ from: "s", to: "r", tone: "ok" }] },
      { set: { f: { hidden: false, state: "4" }, o: { state: "hold", say: "Une page par cas" } } },
      { set: { g: gone, s: { state: "off" }, fl: here, a: { hidden: false, x: 300, state: "walk" }, o: { state: "point", say: "C’est un exercice !" } }, wires: [{ from: "s", to: "r", tone: "ok" }] },
      { set: { fl: gone, s: { state: undefined }, a: { hidden: true, x: 270 }, k: { hidden: false, state: "9" }, f: { state: "2" }, o: { state: "stand" }, n: { say: "On corrige la fiche 3" } } },
    ],
  },
};
