import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** The stage is 400 by 230, the floor is at 203. Bubbles stay under 24 signs. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };

const DOORS = [thing("p1", "door", 190), thing("p2", "door", 246), thing("p3", "door", 302), thing("p4", "door", 358)];
const doors = (state?: string): Record<string, Look> => ({ p1: { state }, p2: { state }, p3: { state }, p4: { state } });

export const PICTURES: Record<string, Illustration> = {
  sauvegardes: { kind: "widget", floor: "operations-c", name: "semaine", title: "Choisissez le jour de la panne" },
  "sites-secours": { kind: "widget", floor: "operations-c", name: "sites", title: "Trouvez le site qui tient le délai" },
  "haute-disponibilite": { kind: "widget", floor: "operations-c", name: "raid", title: "Débranchez des disques" },
  "mesures-panne": { kind: "widget", floor: "operations-c", name: "disponibilite", title: "Réglez les pannes et les réparations" },
  "tests-reprise": { kind: "widget", floor: "operations-c", name: "essais", title: "Reconnaissez chaque essai" },
  "perimetre-physique": { kind: "widget", floor: "operations-c", name: "secondes", title: "Arrivez avant l’intrus" },

  "sauvegardes-immuables": { kind: "stage", cases: [
    { name: "Hors ligne", lesson: "Un support débranché ne reçoit aucun ordre, même donné par un administrateur.",
      items: [person("paul", "admin", 235), person("thief", "thief", -40), thing("srv", "server", 120, FLOOR, { label: "Production" }), thing("v", "vault", 335, FLOOR, { state: "open", label: "Coffre" }), thing("b", "tape", 175)],
      frames: [
        { title: "La copie du soir", text: "La bande est branchée le temps de la copie. C’est le seul moment où l’on peut l’atteindre par le réseau.", set: { paul: { say: "Copie en cours" } }, wires: [{ from: "srv", to: "b", tone: "ok" }] },
        { title: "Débranchée, puis rangée", text: "Paul valide la sauvegarde puis retire la bande. Le support rangé hors ligne reste disponible pour une restauration sans être accessible par le réseau.", set: { paul: { x: 285, state: "point" }, b: { x: 335, y: 190 } } },
        { title: "Tout est chiffré", text: "Dans la nuit, l’intrus tient le serveur. Il cherche les sauvegardes et ne trouve rien de branché.", set: { v: { state: undefined }, b: gone, paul: { x: 440 }, thief: { x: 50, say: "Où sont les copies ?" }, srv: { state: "bad" } }, wires: [{ from: "thief", to: "srv", tone: "bad" }] },
        { title: "On repart de la bande", text: "Après la réinstallation, Paul restaure la copie conservée au coffre. L’équipe doit réconcilier le travail fait entre cette sauvegarde et la panne.", set: { thief: { x: -40 }, v: { state: "open" }, b: { hidden: false, x: 175, y: FLOOR }, srv: { state: undefined }, paul: { x: 235, state: undefined, say: "Tout y est" } }, wires: [{ from: "b", to: "srv", tone: "ok" }] },
      ] },
    { name: "Verrou sur l’objet", lesson: "Le stockage lui-même applique la date. Le droit de fermer le compte entier se protège à part.",
      items: [person("paul", "admin", 55), person("thief", "thief", -40), thing("k", "key", 100, 150, { hidden: true }), thing("c", "account", 280, 90, { label: "Compte du cloud", state: "ok" }), thing("t1", "tape", 215, FLOOR, { label: "Lundi" }), thing("t2", "tape", 280, FLOOR, { label: "Mardi" }), thing("t3", "tape", 345, FLOOR, { label: "Mercredi" })],
      frames: [
        { title: "Trois copies, trois dates", text: "Chaque copie est verrouillée 35 jours dès son arrivée, dans le mode le plus strict : personne ne peut raccourcir ce délai.", set: { paul: { say: "35 jours chacune" }, t1: { state: "lock" }, t2: { state: "lock" }, t3: { state: "lock" } } },
        { title: "L’intrus a la clé de Paul", text: "Il se connecte comme administrateur et demande l’effacement des trois copies.", set: { paul: { x: -40 }, thief: { x: 55, say: "Effacer tout" }, k: { hidden: false } }, wires: [{ from: "thief", to: "t1", tone: "bad" }, { from: "thief", to: "t2", tone: "bad" }, { from: "thief", to: "t3", tone: "bad" }] },
        { title: "La date n’est pas passée", text: "Le stockage vérifie la date, pas le grade. Les copies restent, et la demande déclenche une alerte.", set: { t2: { say: "Pas avant 35 jours" } } },
        { title: "La porte à surveiller", text: "Reste un geste qui emporte tout : fermer le compte du cloud. On le réserve à deux personnes, avec une alerte.", set: { thief: { say: "Fermer le compte ?" }, c: { state: "try" } }, wires: [{ from: "thief", to: "c", tone: "bad" }] },
      ] },
    { name: "Comptes séparés", lesson: "Deux annuaires, deux équipes de comptes : tomber d’un côté ne fait pas tomber l’autre.",
      items: [person("thief", "thief", -40), thing("d1", "book", 130, FLOOR, { label: "Annuaire de production" }), thing("s1", "server", 130, 125), thing("w", "wall", 222), thing("d2", "book", 310, FLOOR, { label: "Annuaire des copies" }), thing("s2", "tape", 310, 125), thing("k", "key", 76, 120, { hidden: true })],
      frames: [
        { title: "Deux trousseaux", text: "L’annuaire de production ouvre les serveurs. Un autre annuaire, plus petit, ouvre les sauvegardes.", wires: [{ from: "d1", to: "s1", tone: "ok" }, { from: "d2", to: "s2", tone: "ok" }] },
        { title: "La production tombe", text: "L’intrus devient administrateur du domaine. Tout ce qui dépend de cet annuaire est à lui.", set: { thief: { x: 45, say: "À moi" }, d1: { state: "bad" }, s1: { state: "bad" } }, wires: [{ from: "d1", to: "s1", tone: "bad" }] },
        { title: "Son compte s’arrête là", text: "De l’autre côté, ce compte n’existe pas. Les copies ne lui répondent pas.", set: { s2: { state: "ok", say: "Compte inconnu" } }, wires: [{ from: "s1", to: "w", tone: "bad" }] },
        { title: "Sauf mot de passe réutilisé", text: "Si Paul a mis le même mot de passe des deux côtés, la séparation ne tient plus. D’où un second facteur, propre aux sauvegardes.", set: { k: { hidden: false, x: 310, y: 60, state: "bad" }, d2: { state: "bad" }, s2: { state: "bad" }, w: { state: "open" } }, wires: [{ from: "d2", to: "s2", tone: "bad" }] },
      ] },
    { name: "Une copie déjà infectée", lesson: "Immuable ne veut pas dire sain. On garde assez d’historique pour remonter avant l’intrusion.",
      items: [person("oumar", "oumar", 45), thing("t1", "tape", 130, FLOOR, { label: "Semaine 1" }), thing("t2", "tape", 205, FLOOR, { label: "Semaine 2" }), thing("t3", "tape", 280, FLOOR, { label: "Semaine 3" }), thing("t4", "tape", 355, FLOOR, { label: "Semaine 4" }), thing("b", "bug", 205, 120, { hidden: true }), thing("l", "lens", 355, 160, { hidden: true })],
      frames: [
        { title: "Quatre copies verrouillées", text: "Une par semaine. Personne n’a rien remarqué.", set: { t1: { state: "lock" }, t2: { state: "lock" }, t3: { state: "lock" }, t4: { state: "lock" }, oumar: { say: "Tout va bien" } } },
        { title: "L’intrus était là avant", text: "Il a posé sa porte dérobée en semaine 2. Les copies suivantes l’ont gardée, intacte elle aussi.", set: { b: { hidden: false }, oumar: { say: "Depuis quand ?" } }, wires: [{ from: "b", to: "t2", tone: "bad" }, { from: "b", to: "t3", tone: "bad" }, { from: "b", to: "t4", tone: "bad" }] },
        { title: "On cherche en remontant", text: "Chaque copie est ouverte sur un réseau isolé, puis examinée, de la plus récente à la plus ancienne.", set: { b: gone, l: { hidden: false, x: 280, state: "bad" }, t4: { state: "bad" }, t3: { state: "bad" } } },
        { title: "La semaine 1 est saine", text: "On restaure le système depuis celle-ci, puis on reprend les données récentes après contrôle.", set: { l: { x: 130, state: "ok" }, t2: { state: "bad" }, t1: { state: "ok" } } },
      ] },
  ] },

  "controles-interieurs": { kind: "stage", cases: [
    { name: "Un visiteur", lesson: "Annoncé, inscrit, reconnaissable, accompagné. Et le registre se referme à la sortie.",
      items: [person("sena", "sena", 150), thing("d", "desk", 150), thing("r", "book", 178, 163, { size: 0.55 }), person("v", "visitor", -40, { state: "walk" }), thing("c", "card", 125, 161, { hidden: true, size: 0.8 }), person("paul", "admin", 250), thing("p", "door", 325, FLOOR, { label: "Ascenseur" })],
      frames: [
        { title: "Il se présente", text: "Sena ne le connaît pas. Elle regarde si la visite est annoncée.", set: { v: { x: 60, state: undefined, say: "Pour l’ascenseur" } } },
        { title: "Son nom entre au registre", text: "Identité vérifiée, société, heure, personne visitée. Puis un badge daté, d’une couleur que chacun reconnaît.", set: { r: { state: "ok" }, c: { hidden: false }, sena: { say: "Votre carte, svp" } }, wires: [{ from: "v", to: "r", tone: "ok" }] },
        { title: "Paul reste avec lui", text: "Il l’accompagne jusqu’à l’ascenseur et y reste. Le badge ne remplace pas l’accompagnateur.", set: { v: { x: 220, state: "walk" }, c: { x: 243, y: 160 }, paul: { x: 272, state: "point", say: "Par ici" }, p: { state: "open" } } },
        { title: "Le badge revient", text: "Sena note l’heure de sortie et désactive le badge. S’il manque un badge le soir, on cherche.", set: { v: { x: 60, state: undefined }, paul: { x: 250, state: undefined }, c: { x: 125, y: 161, state: "off" }, p: { state: undefined }, r: { state: undefined }, sena: { say: "Merci, bonne route" } } },
      ] },
    { name: "Le passe perdu", lesson: "On ne peut pas désactiver une clé en métal. On change ce qu’elle ouvre.",
      items: [person("paul", "admin", 55), person("thief", "thief", -40), thing("k", "key", 100, 140, { state: "glow" }), ...DOORS],
      frames: [
        { title: "Une clé, tout l’étage", text: "Le passe du ménage ouvre chaque bureau. Il devrait dormir dans une armoire, contre signature.", set: { paul: { say: "Elle ouvre tout" }, ...doors("open") }, wires: [{ from: "k", to: "p1", tone: "ok" }] },
        { title: "Il manque au registre", text: "Pris à 8 h, jamais rendu. Paul prévient tout de suite.", set: { k: gone, paul: { say: "Où est le passe ?" }, ...doors() } },
        { title: "Quelqu’un l’a ramassé", text: "La serrure ne sait pas qui tourne la clé. Aucune trace, aucune alarme.", set: { paul: { x: -40 }, thief: { x: 55, say: "Bonne pioche" }, k: { hidden: false, state: "bad" }, ...doors("open") }, wires: [{ from: "thief", to: "p1", tone: "bad" }] },
        { title: "Les cylindres sont changés", text: "Toutes les serrures que ce passe ouvrait. C’est cher, donc on compte les passes et on en fait peu.", set: { ...doors("no"), thief: { say: "Elle bloque" } } },
      ] },
    { name: "Deux détecteurs", lesson: "Chaque détecteur a ses erreurs. Exiger l’accord des deux réduit les alarmes inutiles.",
      items: [person("g", "guard", 50), thing("si", "siren", 50, 66), person("fatou", "fatou", -40, { state: "walk" }), thing("w", "door", 165), thing("ir", "camera", 240, 78, { label: "Infrarouge" }), thing("hf", "camera", 348, 78, { label: "Hyperfréquences" }), thing("f", "aircon", 228, 192, { state: "off", label: "Chauffage" }), person("thief", "thief", 440, { state: "walk" })],
      frames: [
        { title: "La nuit, salle vide", text: "À droite de la porte, l’un regarde la chaleur, l’autre écoute l’écho de ses propres ondes. La sirène attend leur accord." },
        { title: "Le chauffage se met en route", text: "L’air chaud trompe l’infrarouge : il croit voir quelqu’un. L’autre détecteur ne sent rien bouger, donc pas d’alarme.", set: { f: { state: "on" }, ir: { state: "on", say: "Du chaud !" } }, wires: [{ from: "ir", to: "f", tone: "ok" }] },
        { title: "Fatou passe derrière la porte", text: "Les ondes traversent une porte ou une cloison légère. L’infrarouge, lui, ne voit pas sa chaleur : toujours pas d’alarme.", set: { f: { state: "off" }, ir: { state: undefined }, hf: { state: "on", say: "Ça bouge !" }, fatou: { x: 108 } }, wires: [{ from: "hf", to: "fatou", tone: "ok" }] },
        { title: "Cette fois, les deux", text: "Une chaleur qui bouge, et un écho qui change. La sirène sonne au poste de garde.", set: { fatou: { x: 440, hidden: true }, thief: { x: 300, state: undefined }, ir: { state: "on", say: "Du chaud !" }, hf: { state: "on", say: "Ça bouge !" }, si: { state: "on" }, g: { say: "J’y vais" } }, wires: [{ from: "ir", to: "thief", tone: "bad" }, { from: "hf", to: "thief", tone: "bad" }] },
      ] },
  ] },

  "securite-personnes": { kind: "stage", cases: [
    { name: "Évacuer", lesson: "Un guide devant, un serre-file derrière, un appel dehors. Personne ne remonte.",
      items: [thing("s", "siren", 60, 70), person("idriss", "idriss", 40), person("awa", "awa", 90), thing("l", "laptop", 136), person("nadege", "nadege", 184), thing("p", "door", 226), thing("f", "sheet", 345, 182, { hidden: true, size: 0.7 })],
      frames: [
        { title: "L’alarme sonne", text: "Exercice ou vrai feu ? On ne cherche pas à savoir. On laisse tout.", set: { s: { state: "on" }, awa: { say: "Mon ordinateur !" } } },
        { title: "Le guide ouvre la marche", text: "Nadège connaît la sortie la plus proche, et la seconde si la première est bloquée. L’ordinateur reste là.", set: { nadege: { x: 300, state: "walk" }, awa: { x: 184, state: "walk" }, p: { state: "open" } } },
        { title: "Le serre-file ferme", text: "Idriss regarde dans les bureaux et les toilettes en passant, ferme les portes, et sort le dernier.", set: { awa: { x: 372, state: undefined }, nadege: { x: 315, state: undefined }, idriss: { x: 184, state: "walk", say: "Plus personne ici" } } },
        { title: "On compte les noms", text: "Il manque quelqu’un. On le dit aux secours, avec l’endroit probable. On ne retourne pas le chercher.", set: { idriss: { x: 272, state: undefined }, p: { state: undefined }, f: { hidden: false, state: "3" }, nadege: { say: "Il manque Théo" } } },
      ] },
    { name: "En voyage", lesson: "Moins on emporte, moins on perd. Et la personne passe avant l’appareil.",
      items: [person("paul", "admin", 40), person("koffi", "koffi", 130), thing("l", "laptop", 85, FLOOR), thing("srv", "server", 350, FLOOR, { label: "Dossiers" }), thing("h", "building", 300, FLOOR, { hidden: true, label: "Hôtel" }), thing("w", "antenna", 365, FLOOR, { hidden: true, label: "Wi-Fi" }), thing("t", "phone", 220, 150, { hidden: true }), person("thief", "thief", 440)],
      frames: [
        { title: "Avant : un appareil prêté", text: "Presque vide, chiffré, à jour. Les dossiers restent à la mutuelle.", set: { paul: { say: "Celui-ci suffit" } }, wires: [{ from: "paul", to: "l", tone: "ok" }] },
        { title: "Sur place : sa propre connexion", text: "Le Wi-Fi de l’hôtel est à tout le monde. Koffi partage celle de son téléphone.", set: { paul: { x: -40 }, srv: gone, h: { hidden: false }, w: { hidden: false, state: "bad" }, l: { x: 170 }, t: { hidden: false } }, wires: [{ from: "l", to: "t", tone: "ok" }] },
        { title: "On le menace dans la rue", text: "Il donne l’appareil sans discuter. Il est chiffré, et il ne contient presque rien.", set: { w: gone, h: gone, t: gone, thief: { x: 250, say: "L’ordinateur !" }, l: { x: 200 }, koffi: { state: "hold" } } },
        { title: "Il appelle aussitôt", text: "D’abord : est-il en sécurité ? Ensuite seulement, on efface l’appareil à distance et on change les accès.", set: { thief: { x: 440 }, l: gone, koffi: { state: undefined }, t: { hidden: false, x: 160, y: 160 }, paul: { x: 330, say: "Vous allez bien ?" } }, wires: [{ from: "koffi", to: "paul", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "mesures-panne": {
    items: [thing("h", "clock", 50, 75, { state: "9" }), thing("g", "aircon", 160, 85, { state: "on", size: 1.3 }), thing("s", "siren", 262, 76), thing("srv", "server", 200), person("oumar", "oumar", 330), thing("n", "book", 372, 165, { size: 0.6 }), person("paul", "admin", -40), thing("p", "parcel", 145, FLOOR, { hidden: true })],
    frames: [
      { set: { oumar: { say: "Cent jours sans arrêt" } } },
      { set: { g: { state: "bad" }, h: { state: "2" }, oumar: { x: 440 }, n: gone } },
      { set: { s: { state: "on" }, h: { state: "5" }, srv: { state: "bad" }, oumar: { x: 330, say: "Depuis quand ?" }, n: { hidden: false } }, wires: [{ from: "s", to: "oumar", tone: "bad" }] },
      { set: { s: { state: undefined }, h: { state: "8" }, paul: { x: 105, state: "point", say: "J’ai la pièce" }, p: { hidden: false } } },
      { set: { g: { state: "on" }, h: { state: "9" }, srv: { state: "ok" }, paul: { x: -40 }, p: gone, n: { state: "ok" }, oumar: { say: "Sept heures d’arrêt" } } },
    ],
  },

  "plan-reprise": {
    items: [thing("b1", "building", 80, FLOOR, { label: "Site d’origine" }), thing("b2", "building", 325, FLOOR, { label: "Site de secours", state: "off" }), thing("v", "block", 50, 66, { label: "Vital", state: "ok" }), thing("u", "block", 112, 66, { label: "Utile", state: "ok" }), person("awa", "awa", 105, { hidden: true }), person("oumar", "oumar", 215), person("nadege", "nadege", 165, { hidden: true }), thing("s", "siren", 215, 72, { hidden: true }), person("paul", "admin", 440), thing("l", "lens", 150, 170, { hidden: true }), thing("t", "phone", 250, 160, { hidden: true }), thing("r", "book", 250, 160, { hidden: true, size: 0.7 })],
    frames: [
      { set: { b1: { state: "bad" }, s: { hidden: false, state: "on" }, awa: { hidden: false, x: 160, state: "walk" }, oumar: { say: "Sortez tous" }, v: { state: "off" }, u: { state: "off" } } },
      { set: { awa: gone, s: gone, l: { hidden: false, state: "bad" }, oumar: { say: "Une semaine d’arrêt" } }, wires: [{ from: "l", to: "b1", tone: "bad" }] },
      { set: { l: gone, r: { hidden: false }, nadege: { hidden: false, say: "Je déclenche le plan" }, oumar: { state: "hold" } } },
      { set: { r: gone, nadege: gone, t: { hidden: false, state: "ring" } }, wires: [{ from: "t", to: "b2" }] },
      { set: { t: gone, b2: { state: undefined }, v: { x: 295, state: "ok" }, u: { x: 357, state: "warm" }, oumar: { x: 250, state: "point", say: "Le vital d’abord" } } },
      { set: { u: { state: "ok" }, paul: { x: 145, state: "hold", say: "On sèche, on répare" }, b1: { state: "off" }, oumar: { state: undefined } } },
      { set: { b1: { state: undefined }, paul: { x: 440 }, u: { x: 112, state: "ok" }, oumar: { x: 205, say: "L’utile rentre d’abord" } }, wires: [{ from: "b2", to: "b1", tone: "ok" }] },
    ],
  },

  "tests-reprise": {
    items: [thing("m", "building", 62, FLOOR, { label: "Site principal" }), thing("s", "building", 338, FLOOR, { label: "Site de secours", state: "off" }), thing("j", "block", 62, 100, { state: "ok" }), thing("k", "block", 338, 100, { state: "ok", hidden: true }), person("awa", "awa", 145, { state: "hold" }), person("oumar", "oumar", 200, { state: "hold" }), person("idriss", "idriss", 255, { state: "hold" }), thing("f1", "book", 145, 115, { size: 0.65 }), thing("f2", "book", 200, 115, { size: 0.65 }), thing("f3", "book", 255, 115, { size: 0.65 }), thing("d", "desk", 200, FLOOR, { hidden: true }), thing("p", "phone", 112, 165, { hidden: true, size: 0.8 }), thing("x", "extinguisher", 283, FLOOR, { hidden: true, size: 0.8 })],
    frames: [
      {},
      { set: { f1: gone, f3: gone, f2: { x: 228, y: 163 }, d: { hidden: false }, awa: { state: undefined }, idriss: { state: undefined }, oumar: { state: undefined, say: "La salle brûle. Et là ?" } } },
      { set: { d: gone, f2: gone, awa: { state: "point", x: 140 }, p: { hidden: false, state: "ring", x: 168, y: 165 }, x: { hidden: false }, idriss: { state: "hold" }, oumar: { say: "On joue, sans couper" } } },
      { set: { p: gone, x: gone, awa: { state: undefined }, idriss: { x: 285, state: "walk" }, s: { state: undefined }, k: { hidden: false }, oumar: { say: "Les deux tournent" } } },
      { set: { m: { state: "off" }, j: { state: "off" }, idriss: { state: undefined }, oumar: { say: "Le principal est coupé" } } },
    ],
  },

  "perimetre-physique": {
    items: [thing("l", "lamp", 18, FLOOR, { state: "on", size: 1.45 }), person("t", "thief", 72), thing("w", "fence", 142, FLOOR, { size: 1.4 }), thing("s", "siren", 142, 108, { hidden: true }), thing("c", "camera", 218, 75), thing("d", "door", 268), thing("v", "vault", 352), person("g", "guard", 440)],
    frames: [
      { set: { c: { state: "on" }, t: { say: "Trop éclairé" } } },
      { set: { t: { x: 88, state: "point" }, s: { hidden: false, state: "on" } }, wires: [{ from: "t", to: "w", tone: "bad" }] },
      { set: { t: { x: 200, state: "walk" }, w: { state: "bad" }, c: { say: "C’est une personne" } }, wires: [{ from: "c", to: "t" }] },
      { set: { t: { x: 230, state: "point", say: "Encore une serrure" }, s: gone, d: { state: "no" } } },
      { set: { g: { x: 306, say: "Restez où vous êtes" }, t: { x: 205, state: undefined }, d: { state: "open" } } },
    ],
  },
};
