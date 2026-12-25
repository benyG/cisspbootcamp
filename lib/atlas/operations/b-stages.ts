import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 7, rooms cellule and entretien, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };

/** Twelve computers, in four columns: a ring of deployment is one column or two. */
const FLEET = Array.from({ length: 12 }, (_, i) => thing(`m${i}`, "laptop", 200 + Math.floor(i / 3) * 52, 95 + (i % 3) * 48, { size: 0.65 }));
const columns = (from: number, to: number, state: string | undefined): Record<string, Look> => Object.fromEntries(FLEET.slice(from * 3, to * 3).map((m) => [m.id, { state }]));

export const PICTURES: Record<string, Illustration> = {
  "signalement-incident": { kind: "widget", floor: "operations-b", name: "qui-prevenir", title: "Décrivez l’incident, voyez qui prévenir" },
  "ordre-volatilite": { kind: "widget", floor: "operations-b", name: "ordre", title: "Recueillez les traces avant qu’elles disparaissent" },
  "gestion-configuration": { kind: "widget", floor: "operations-b", name: "derive", title: "Laissez passer les semaines" },
  correctifs: { kind: "widget", floor: "operations-b", name: "delai-correctif", title: "Répondez à quatre questions, lisez le délai" },
  "separation-taches": { kind: "widget", floor: "operations-b", name: "conflits", title: "Confiez chaque tâche à quelqu’un" },

  "analyse-forensique": { kind: "stage", cases: [
    { name: "On allume pour voir", lesson: "Regarder sans précaution, c’est déjà modifier.",
      items: [person("oumar", "oumar", 45), thing("d", "desk", 145, FLOOR, { label: "Poste suspect" }), thing("pc", "laptop", 145, 163, { state: "off" }), thing("f1", "folder", 255, 120, { label: "Dates" }), thing("f2", "folder", 345, 120, { label: "Journaux" }), thing("s", "sheet", 300, FLOOR, { state: "4", label: "Fichiers supprimés" })],
      frames: [
        { title: "Le poste est éteint", text: "Sur son disque, tout est en place : les dates, les journaux, et des fichiers supprimés encore récupérables.", set: { oumar: { say: "Juste un coup d’œil" } } },
        { title: "Oumar le démarre", text: "Le système écrit aussitôt : fichiers temporaires, journaux, dates d’accès. Ces écritures se mêlent à celles de l’incident.", set: { oumar: { x: 80 }, pc: { state: undefined }, f1: { state: "bad" }, f2: { state: "bad" } }, wires: [{ from: "pc", to: "f1", tone: "bad" }, { from: "pc", to: "f2", tone: "bad" }] },
        { title: "Des restes disparaissent", text: "L’espace libre est réutilisé. Une partie des fichiers supprimés est recouverte, sans retour possible.", set: { s: { state: "1" }, oumar: { x: 45 } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
        { title: "Et l’on ne peut plus trancher", text: "Qui a ouvert ce fichier à 9 h 12, l’intrus ou l’enquêteur ? L’autre partie posera la question.", set: { oumar: { say: "Lui, ou moi ?" } } },
      ] },
    { name: "Avec un bloqueur", lesson: "L’original est lu une fois, puis il dort au coffre.",
      items: [person("oumar", "oumar", 35), thing("v", "vault", 100, FLOOR, { hidden: true, state: "open" }), thing("o", "disk", 100, FLOOR, { label: "Original" }), thing("b", "chip", 200, 185, { state: "ok", label: "Bloqueur" }), thing("c", "disk", 300, FLOOR, { label: "Copie", hidden: true }), thing("l", "lens", 200, 105, { hidden: true, state: "ok" }), thing("e", "bug", 300, 110, { hidden: true, size: 0.7 })],
      frames: [
        { title: "Le bloqueur se place devant le disque", text: "Le bloqueur permet à l’équipe de lire le disque sans que le poste d’analyse y écrive de nouvelles données. L’original reste ainsi dans l’état où il a été recueilli.", set: { oumar: { say: "D’abord le bloqueur" } }, wires: [{ from: "o", to: "b" }] },
        { title: "La copie se remplit", text: "L’outil copie le support bloc par bloc. L’équipe pourra ensuite examiner la copie tout en conservant l’original comme élément de référence.", set: { c: { hidden: false } }, wires: [{ from: "o", to: "b", tone: "ok" }, { from: "b", to: "c", tone: "ok" }] },
        { title: "Une écriture tente de passer", text: "Le système de la station veut mettre à jour une date. L’ordre s’arrête au bloqueur.", set: { e: { hidden: false, x: 250, y: 182 }, b: { say: "Lecture seule" } }, wires: [{ from: "e", to: "b", tone: "bad" }] },
        { title: "Les deux empreintes concordent", text: "Même calcul des deux côtés, même résultat. La copie vaut l’original pour l’analyse.", set: { e: gone, l: { hidden: false, say: "Identiques" }, c: { state: "ok" } }, wires: [{ from: "o", to: "l", tone: "ok" }, { from: "c", to: "l", tone: "ok" }] },
        { title: "L’original va au coffre", text: "Oumar travaille sur la copie. Une erreur de sa part ne coûte plus rien.", set: { v: { hidden: false }, b: gone, l: gone, oumar: { x: 245, say: "Au travail" } } },
      ] },
    { name: "Un téléphone allumé", lesson: "Allumé, coupé des ondes, alimenté.",
      items: [person("oumar", "oumar", 50), thing("w1", "fence", 143, FLOOR, { hidden: true, size: 0.8 }), thing("w2", "fence", 197, FLOOR, { hidden: true, size: 0.8 }), thing("p", "phone", 170, FLOOR, { label: "Téléphone saisi" }), thing("a", "antenna", 345, FLOOR, { label: "Réseau mobile" }), thing("m", "envelope", 310, 165, { hidden: true, state: "bad" }), thing("b", "battery", 170, 130, { hidden: true, state: "4", label: "Batterie" })],
      frames: [
        { title: "Il a déjà été déverrouillé", text: "Une grande partie de ses données est lisible en l’état. S’il s’éteint, il faudra le code pour y revenir.", set: { oumar: { say: "On ne l’éteint pas" } }, wires: [{ from: "p", to: "a", tone: "ok" }] },
        { title: "Un ordre peut arriver par les ondes", text: "Son propriétaire, ou un complice, demande l’effacement à distance. Le téléphone obéira s’il le reçoit.", set: { m: { hidden: false, x: 250, say: "Effacer tout" } }, wires: [{ from: "a", to: "m", tone: "bad" }] },
        { title: "La pochette coupe les ondes", text: "Une pochette de Faraday bloque le réseau mobile, le Wi-Fi et le Bluetooth. L’ordre n’arrive plus.", set: { w1: { hidden: false }, w2: { hidden: false }, p: { label: "Pochette de Faraday" }, m: { x: 248, say: "Rien ne passe" }, oumar: { x: 80 } }, wires: [{ from: "a", to: "m", tone: "bad" }] },
        { title: "Sans réseau, il s’épuise", text: "Il cherche une antenne en vain et vide sa batterie. On l’alimente dans la pochette, et l’on ne tarde pas.", set: { m: gone, b: { hidden: false, state: "1" }, oumar: { x: 50, say: "Au labo" } } },
      ] },
  ] },

  "supports-amovibles": { kind: "stage", cases: [
    { name: "La clé trouvée", lesson: "Une clé inconnue se remet, elle ne se branche pas.",
      items: [person("idriss", "idriss", 50), thing("d", "desk", 185, FLOOR, { label: "Son poste" }), thing("pc", "laptop", 185, 163), thing("k", "usb", 105, FLOOR, { label: "Clé USB" }), person("oumar", "oumar", 430, { flip: true }), thing("w", "screen", 305, FLOOR, { hidden: true, label: "Station blanche" })],
      frames: [
        { title: "Par terre, au parking", text: "Une clé sans étiquette, à l’entrée de l’immeuble. La curiosité fait le reste.", set: { idriss: { say: "À qui est-elle ?" } } },
        { title: "Il la branche", text: "Elle se présente comme un clavier et tape des commandes en une seconde. L’antivirus cherche un fichier : il n’y en a pas.", set: { idriss: { x: 98 }, k: { x: 139, y: 163, state: "bad", label: undefined }, pc: { state: "bad" } }, wires: [{ from: "k", to: "pc", tone: "bad" }] },
        { title: "La même scène, autrement", text: "Idriss ne la branche pas. Il la remet à Oumar, qui la note au registre.", set: { idriss: { x: 250, say: "Je l’ai trouvée" }, k: { x: 290, y: 175, state: undefined }, pc: { state: undefined }, oumar: { x: 330 } } },
        { title: "Un poste isolé, fait pour cela", text: "Une station blanche examine les supports qui doivent entrer. Celui-ci n’a pas de propriétaire connu : il n’ira pas plus loin.", set: { idriss: { x: 80 }, oumar: { x: 368, say: "Elle s’arrête ici" }, w: { hidden: false, state: "bad" }, k: { x: 250, y: 203, state: "bad" } } },
      ] },
    { name: "La bande voyage", lesson: "Perdre une bande chiffrée est un incident. Perdre une bande en clair est une fuite.",
      items: [person("fatou", "fatou", 45), thing("s", "sheet", 95, FLOOR, { state: "1", label: "Registre" }), thing("v", "building", 345, FLOOR, { label: "Site de secours" }), thing("tr", "truck", 238, FLOOR), person("c", "courier", 145, { state: "hold" }), thing("t", "tape", 170, 164, { state: "lock", size: 0.8 }), thing("k", "key", 60, 95, { hidden: true, state: "glow", label: "La clé, ici" }), person("x", "thief", 430, { flip: true })],
      frames: [
        { title: "Un numéro, un scellé, deux signatures", text: "La bande est chiffrée. Fatou note l’heure et le scellé, le transporteur signe.", set: { fatou: { say: "Signez ici" } } },
        { title: "Elle part", text: "Boîte fermée, trajet direct, heure d’arrivée attendue. Le registre dit qui en répond à cet instant.", set: { c: { x: -40 }, tr: { x: 262 }, t: gone, s: { state: "2" } } },
        { title: "Elle n’arrive pas", text: "La boîte a disparu à une étape. Le site de secours la réclame à l’heure prévue, et l’alerte part aussitôt.", set: { x: { x: 200, state: "hold" }, tr: { x: 268 }, t: { hidden: false, x: 168, y: 170 }, s: { state: "3" } } },
        { title: "Celui qui la trouve ne lit rien", text: "Sans la clé, restée au siège, la bande est une suite d’octets sans forme. L’incident est noté, les données n’ont pas fui.", set: { x: { x: 185, say: "Illisible…" }, t: { x: 153, y: 170 }, k: { hidden: false } } },
      ] },
    { name: "La vieille bande", lesson: "On recopie avant la mort du lecteur, pas après.",
      items: [person("fatou", "fatou", 45), thing("t", "tape", 130, FLOOR, { label: "Archives" }), thing("m", "server", 240, FLOOR, { label: "Lecteur" }), thing("ck", "clock", 240, 105, { state: "9", label: "2026" }), thing("n", "tape", 345, FLOOR, { hidden: true, state: "ok", label: "Nouvelle bande" })],
      frames: [
        { title: "Bien rangée, bien notée", text: "Température stable, faible humidité. La bande peut tenir des dizaines d’années.", set: { fatou: { say: "Tout est là" } } },
        { title: "Quinze ans plus tard", text: "La bande est intacte. Son lecteur, lui, n’est plus fabriqué, et le dernier vient de tomber en panne.", set: { ck: { state: "3", label: "2041" }, m: { state: "off" }, fatou: { say: "Avec quoi la lire ?" } } },
        { title: "La même histoire, préparée", text: "Pendant que l’ancien lecteur marche encore, on relit chaque bande et on la recopie sur la génération suivante.", set: { ck: { state: "9", label: "2031" }, m: { state: undefined }, t: { x: 150 }, n: { hidden: false } }, wires: [{ from: "t", to: "m", tone: "ok" }, { from: "m", to: "n", tone: "ok" }] },
        { title: "L’ancienne sort du registre", text: "La copie est vérifiée. L’ancienne bande est détruite, avec un certificat, et Fatou ferme sa ligne.", set: { t: { state: "bad", label: "Détruite" }, m: gone, ck: gone, n: { x: 240 }, fatou: { say: "Ligne close" } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "reponse-incident": {
    items: [person("oumar", "oumar", 40), person("paul", "admin", -40), person("nadege", "nadege", -40, { flip: true }), thing("d", "desk", 185, FLOOR, { label: "Comptabilité" }), thing("pc", "laptop", 185, 163, { state: "bad" }), thing("w", "wall", 250, FLOOR, { hidden: true, size: 0.9 }), thing("s", "server", 300, FLOOR, { label: "Factures", state: "bad" }), thing("t", "tape", 365, FLOOR, { label: "Copie" }), thing("a", "siren", 232, 95, { state: "on" }), thing("h", "shield", 206, 112, { hidden: true }), thing("b", "book", 245, FLOOR, { hidden: true, state: "ok", label: "Le plan" })],
    frames: [
      { set: { oumar: { say: "Ce n’est pas normal" } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
      { set: { a: gone, paul: { x: 95 }, oumar: { say: "Paul, avec moi" } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
      { set: { w: { hidden: false }, paul: { state: "point", say: "Isolé, laissé allumé" } } },
      { set: { paul: { x: -40, state: undefined }, nadege: { x: 105 }, oumar: { say: "Voici les faits" } } },
      { set: { nadege: { x: -40 }, oumar: { x: 90 }, s: { state: "ok" } }, wires: [{ from: "t", to: "s", tone: "ok" }] },
      { set: { oumar: { x: 40 }, paul: { x: 105, state: "point", say: "Macros bloquées" }, h: { hidden: false }, pc: { state: "open" }, w: gone }, wires: [{ from: "pc", to: "s", tone: "ok" }] },
      { set: { h: gone, d: gone, pc: gone, paul: { x: 195, state: "point" }, nadege: { x: 100 }, b: { hidden: false }, oumar: { say: "Et la prochaine fois ?" } } },
    ],
  },
  "collecte-preuves": {
    items: [person("oumar", "oumar", 45), thing("v", "vault", 210, FLOOR, { hidden: true, state: "open" }), thing("r", "sheet", 115, FLOOR, { hidden: true, state: "1", label: "Registre" }), thing("d", "disk", 115, FLOOR, { label: "Pièce P02" }), thing("w", "block", 200, FLOOR, { hidden: true, state: "ok", label: "Bloqueur" }), thing("l", "lens", 200, 130, { hidden: true, state: "ok" }), thing("c", "disk", 285, FLOOR, { hidden: true, label: "Copie" }), person("paul", "admin", 430, { flip: true }), person("fatou", "fatou", -40), person("juge", "auditor", 430, { flip: true }), thing("cam", "camera", 200, 100, { state: "on" })],
    frames: [
      { set: { oumar: { say: "Numéro, date, lieu" } }, wires: [{ from: "cam", to: "d" }] },
      { set: { cam: gone, c: { hidden: false }, w: { hidden: false }, l: { hidden: false, say: "Même empreinte" }, paul: { x: 350 } }, wires: [{ from: "d", to: "l", tone: "ok" }, { from: "c", to: "l", tone: "ok" }] },
      { set: { l: gone, w: gone, v: { hidden: false }, d: { x: 210, y: 198, label: undefined }, r: { hidden: false }, c: { x: 310 }, paul: { x: 365 }, oumar: { say: "Scellé 004418" } } },
      { set: { fatou: { x: 153 }, d: { x: 276, y: 203, label: "Pièce P02" }, r: { state: "3", x: 105 }, c: gone, paul: { x: 325 }, oumar: { say: "Qui, quand, pourquoi ?" } } },
      { set: { fatou: { x: -40 }, paul: { x: 430 }, v: gone, r: { state: "4" }, d: { x: 175 }, l: { hidden: false, x: 224, y: 130 }, c: { hidden: false, x: 285 }, juge: { x: 350, say: "Rien n’a changé" } }, wires: [{ from: "d", to: "l", tone: "ok" }, { from: "c", to: "l", tone: "ok" }] },
    ],
  },
  "retour-experience": {
    items: [person("oumar", "oumar", 45), person("idriss", "idriss", 110), thing("d", "desk", 200, FLOOR), person("paul", "admin", 430, { flip: true }), person("nadege", "nadege", 430, { flip: true }), thing("ck", "clock", 180, 92, { hidden: true, state: "2", label: "2 h 07" }), thing("m", "envelope", 180, 85, { hidden: true, state: "bad", label: "Courriel" }), thing("c", "code", 250, 88, { hidden: true, state: "bad", label: "Macro" }), thing("f", "folder", 320, 85, { hidden: true, state: "bad", label: "Droits" }), thing("s", "sheet", 200, 163, { hidden: true, state: "0", size: 0.7 }), thing("g", "gauge", 250, 85, { hidden: true, state: "8", label: "Actions ouvertes" }), thing("b", "book", 200, 163, { hidden: true, state: "ok" })],
    frames: [
      { set: { oumar: { say: "Racontez-nous" }, paul: { x: 285 } } },
      { set: { nadege: { x: 345 }, ck: { hidden: false }, s: { hidden: false, state: "2" }, paul: { say: "Isolé à 2 h 21" } } },
      { set: { ck: gone, m: { hidden: false }, c: { hidden: false }, f: { hidden: false }, oumar: { say: "Et pourquoi ?" } }, wires: [{ from: "m", to: "c", tone: "bad" }, { from: "c", to: "f", tone: "bad" }] },
      { set: { m: { state: "ok" }, c: { state: "ok" }, f: { state: undefined }, s: { state: "4" }, oumar: { say: "Qui, et quand ?" } } },
      { set: { m: gone, c: gone, f: gone, s: gone, g: { hidden: false }, b: { hidden: false }, idriss: { x: -40 }, paul: { x: 430 }, nadege: { x: 285 }, oumar: { x: 95, say: "Plan mis à jour" } } },
    ],
  },
  "gestion-changements": {
    items: [person("theo", "theo", 45), thing("t", "ticket", 45, 55, { label: "CHG-1204" }), thing("e", "wall", 165, FLOOR, { hidden: true, state: "open", size: 0.7, label: "Essai" }), thing("p", "wall", 255, FLOOR, { state: "open", label: "Pare-feu" }), thing("a", "building", 350, FLOOR, { label: "Agence nord" }), person("nadege", "nadege", -40, { flip: true }), person("samuel", "samuel", -40), thing("v", "disk", 185, FLOOR, { hidden: true, label: "Version 41" }), thing("ck", "clock", 185, 118, { hidden: true, state: "10", label: "Décision 22:40" }), thing("b", "book", 105, FLOOR, { hidden: true, state: "ok", label: "Version 42" })],
    frames: [
      { set: { theo: { state: "hold", say: "Fermer ce port" } } },
      { set: { theo: { state: undefined, say: "Qui s’en sert ?" } }, wires: [{ from: "a", to: "p" }] },
      { set: { e: { hidden: false, state: undefined }, theo: { x: 105, state: "point" } }, wires: [{ from: "theo", to: "e", tone: "ok" }] },
      { set: { e: gone, theo: { x: 45, state: undefined, say: "Retour en 15 min" }, v: { hidden: false }, ck: { hidden: false } } },
      { set: { v: gone, ck: gone, nadege: { x: 125, say: "Accordé" }, samuel: { x: 180 } } },
      { set: { nadege: { x: -40 }, samuel: { x: -40 }, v: { hidden: false }, ck: { hidden: false }, theo: { x: 110, state: "point", say: "Port fermé" }, p: { state: undefined } }, wires: [{ from: "theo", to: "p", tone: "ok" }] },
      { set: { v: gone, ck: gone, theo: { x: 45, state: undefined }, b: { hidden: false }, samuel: { x: 185, state: "point", say: "Flux vérifiés" } }, wires: [{ from: "a", to: "p", tone: "ok" }] },
    ],
  },
  correctifs: {
    items: [person("paul", "admin", 40), thing("s", "sheet", 105, FLOOR, { state: "4", label: "Inventaire" }), thing("c", "code", 105, FLOOR, { hidden: true, state: "ok", label: "Correctif" }), thing("l", "lens", 105, FLOOR, { hidden: true, state: "ok", label: "Contrôle" }), thing("f", "flame", 105, 200, { hidden: true, label: "Exploitée" }), ...FLEET],
    frames: [
      { set: { paul: { say: "Douze postes" } } },
      { set: { ...columns(0, 4, "bad"), s: gone, f: { hidden: false }, paul: { say: "Celle-ci d’abord" } } },
      { set: { f: gone, c: { hidden: false }, ...columns(0, 1, "open"), paul: { say: "Trois, pour voir" } }, wires: [{ from: "c", to: "m1", tone: "ok" }] },
      { set: { ...columns(1, 3, "open"), paul: { say: "On élargit" } }, wires: [{ from: "c", to: "m4", tone: "ok" }, { from: "c", to: "m7", tone: "ok" }] },
      { set: { c: gone, l: { hidden: false }, ...columns(3, 4, "open"), m11: { state: "off" }, paul: { say: "Il en manque un" } }, wires: [{ from: "l", to: "m11", tone: "bad" }] },
    ],
  },
};
