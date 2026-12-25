import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 2, first half, on the little theatre: 400 by 230, the floor at 203. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "actifs-a", name, title });

export const PICTURES: Record<string, Illustration> = {
  "politique-actifs": { kind: "widget", floor: "actifs-a", name: "retrait", title: "Sortez un actif, sans rien laisser derrière" },
  "informatique-fantome": widget("ombre", "Allumez les sources, trouvez l’ombre"),
  "classification-donnees": widget("classer", "Classez les papiers de Fatou"),
  "classification-actifs": widget("niveau", "Faites monter le niveau de la machine"),
  "roles-donnees": widget("qui", "Trouvez qui doit agir"),
  "collecte-minimale": widget("formulaire", "Allégez le formulaire"),
  "localisation-donnees": widget("carte", "Placez les copies sur la carte"),

  "manipulation-donnees": { kind: "stage", cases: [
    { name: "La bande qui voyage", lesson: "Marquée dedans, muette dehors, chiffrée, comptée : le vol coûte un support, pas des dossiers.",
      items: [person("f", "fatou", 40), thing("t", "tape", 100), thing("p", "parcel", 100, FLOOR, { hidden: true }), person("c", "courier", 440, { flip: true }), thing("r", "sheet", 238, 120, { hidden: true, state: "1", label: "Reçu", size: 0.85 }), thing("tr", "truck", 175, FLOOR, { hidden: true }), person("th", "thief", 440, { flip: true }), thing("k", "key", 90, 120, { hidden: true, label: "Clé" }), thing("v", "vault", 352, FLOOR, { label: "Secours" })],
      frames: [
        { title: "Marquer et chiffrer", text: "Regardez les deux protections que Fatou applique. L’étiquette indique comment traiter la bande. Le chiffrement protège les dossiers si le support est perdu en route.", set: { t: { state: "lock", label: "Confidentiel" }, f: { state: "point" } } },
        { title: "Un carton qui ne dit rien", text: "Le carton porte les informations utiles au transport. La signature du coursier établit qui a pris la bande et à quel moment.", set: { f: { state: "hold" }, t: gone, p: { hidden: false, label: "N° 0417" }, c: { x: 160, say: "Je signe" }, r: { hidden: false, state: "2" } } },
        { title: "Le camion est forcé", text: "Le carton est volé en route. Rien ne disait au voleur ce qu’il valait.", set: { c: { x: -40 }, r: gone, tr: { hidden: false, state: "bad" }, p: { x: 285 }, th: { x: 243, flip: false, say: "Lequel prendre ?" } } },
        { title: "Il a une bande, pas les dossiers", text: "La clé n’a pas voyagé avec elle. Il ne lit rien.", set: { p: gone, t: { hidden: false, x: 285, label: undefined }, k: { hidden: false, state: "glow" }, th: { say: "Illisible" } } },
        { title: "L’absence se voit tout de suite", text: "Le site de secours n’a pas signé l’arrivée. Fatou alerte le jour même, au lieu de le découvrir à l’inventaire.", set: { th: { x: 440 }, t: gone, tr: gone, k: gone, r: { hidden: false, state: "0", label: "Non signé" }, f: { say: "Il en manque une" } }, wires: [{ from: "v", to: "f", tone: "bad" }] },
      ] },
    { name: "Le courriel étiqueté", lesson: "L’étiquette informe, le filtre agit, et la bonne voie existe : il faut les trois.",
      items: [person("i", "idriss", 40), thing("l", "laptop", 100), thing("e", "envelope", 140, 130), thing("w", "wall", 215, FLOOR, { label: "Filtre" }), person("x", "visitor", 340, { flip: true }), thing("cl", "building", 345, FLOOR, { hidden: true, label: "Clinique" })],
      frames: [
        { title: "Sans étiquette", text: "Idriss envoie un dossier à la mauvaise adresse. Rien n’indique ce que c’est, le filtre laisse passer.", set: { e: { x: 288, y: 165, state: "bad" }, w: { state: "open" }, x: { say: "C’est pour moi ?" } }, wires: [{ from: "l", to: "x", tone: "bad" }] },
        { title: "On recommence, avec une étiquette", text: "Le fichier porte maintenant son niveau, dans la page et dans ses propriétés.", set: { e: { x: 140, y: 115, state: undefined, label: "Confidentiel" }, w: { state: undefined } } },
        { title: "Le filtre sait lire", text: "Niveau élevé, adresse privée : l’envoi s’arrête là. Idriss voit pourquoi, et quoi faire.", set: { e: { x: 159, y: 152 }, w: { say: "Adresse à vérifier" } }, wires: [{ from: "l", to: "w", tone: "bad" }] },
        { title: "La bonne voie", text: "Le dossier part chiffré, vers la clinique qui l’attend. Le travail est fait, au même rythme.", set: { x: { x: 440 }, cl: { hidden: false }, e: { x: 282, y: 165, state: "lock", label: "Chiffré" }, w: { state: "open" }, i: { say: "C’est parti" } }, wires: [{ from: "l", to: "cl", tone: "ok" }] },
      ] },
    { name: "La photo bavarde", lesson: "On publie un fichier, pas une image : ce qu’il contient part avec lui.",
      items: [person("s", "sena", 40), thing("ph", "phone", 90), thing("a", "app", 172, 178, { label: "Site public", state: "off" }), thing("g", "block", 240, 60, { hidden: true, label: "GPS", state: "warm" }), thing("d", "block", 240, 150, { hidden: true, label: "Date", state: "warm" }), person("t", "thief", 440, { flip: true }), thing("b", "building", 355, FLOOR, { hidden: true, label: "Dépôt discret" })],
      frames: [
        { title: "Une photo d’équipe", text: "Sena publie une image prise au dépôt des archives. À l’écran, on ne voit que des sourires.", set: { s: { say: "Belle équipe !" }, a: { state: "open" } }, wires: [{ from: "ph", to: "a", tone: "ok" }] },
        { title: "Ce que le fichier contient", text: "Le téléphone y a écrit le lieu et l’heure. Certains sites retirent ces données, d’autres non.", set: { g: { hidden: false }, d: { hidden: false } } },
        { title: "Quelqu’un sait les lire", text: "L’adresse du dépôt n’était écrite nulle part. Elle l’est maintenant.", set: { t: { x: 298, flip: false, say: "C’est donc là" }, b: { hidden: false, state: "bad" }, g: { state: "bad" } }, wires: [{ from: "g", to: "b", tone: "bad" }] },
        { title: "Nettoyer, vérifier, publier", text: "On retire les métadonnées, puis on relit le fichier final. L’image reste la même.", set: { g: gone, d: gone, b: gone, a: { state: "open" }, t: { say: "Rien d’utile" }, s: { state: "hold" } }, wires: [{ from: "ph", to: "a", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "inventaire-actifs": {
    items: [person("f", "fatou", 38), thing("r", "sheet", 92, FLOOR, { state: "2", label: "Registre" }), thing("s", "server", 172, FLOOR, { label: "N° 040" }), thing("l", "laptop", 240, FLOOR, { label: "N° 041" }), thing("d", "disk", 352, FLOOR, { hidden: true }), thing("z", "lens", 172, 110), person("i", "idriss", 440, { flip: true })],
    frames: [
      { set: { z: { x: 352, y: 130 }, d: { hidden: false, label: "Inconnu", state: "bad" }, f: { state: "point", say: "Et celui-là ?" } } },
      { set: { z: gone, d: { label: "N° 042", state: undefined }, r: { state: "3" }, f: { state: "hold" } }, wires: [{ from: "d", to: "r", tone: "ok" }] },
      { set: { i: { x: 302, flip: false, say: "J’en réponds" }, d: { state: "ok" }, r: { state: "4" } } },
      { set: { l: { x: 240, y: 105, label: "3e étage" }, i: { x: 440 } }, wires: [{ from: "l", to: "r", tone: "ok" }] },
      { set: { s: { state: "off", label: "Purgé, sorti" }, r: { state: "3" }, z: { hidden: false, x: 300, y: 130 }, f: { say: "Fiche close" } } },
    ],
  },

  "cycle-donnee": {
    items: [...seat("m", "member", "left"), person("a", "awa", 32, { state: "sit", hidden: true }), person("f", "fatou", 32, { state: "sit", hidden: true }), terminal("e", "left", "$ formulaire"),
      thing("b", "disk", 178, FLOOR, { hidden: true, label: "Base" }), thing("p", "padlock", 178, 146, { hidden: true, size: 0.7 }), thing("t", "tape", 238, FLOOR, { hidden: true, label: "Sauvegarde" }), thing("ar", "disk", 310, FLOOR, { hidden: true, state: "off", label: "Archive" }), thing("q", "padlock", 310, 146, { hidden: true, size: 0.7 }),
      thing("c", "building", 362, FLOOR, { hidden: true, size: 0.8, label: "Clinique" }), thing("v", "envelope", 210, 110, { hidden: true, state: "lock" }), thing("d", "sheet", 178, 96, { hidden: true, size: 0.6, state: "3" }), thing("pr", "seal", 238, 120, { hidden: true, label: "Preuve gardée" })],
    frames: [
      { set: { e: { state: "$ formulaire|nom, soin, date|Confidentiel" } } },
      { set: { b: { hidden: false }, d: { hidden: false, y: 150 }, e: { state: "$ enregistrer" } }, wires: [{ from: "m-o", to: "b", tone: "ok" }], then: [
        { set: { d: gone, p: { hidden: false }, e: { state: "$ enregistrer|chiffrée" } } },
        { set: { t: { hidden: false }, e: { state: "$ enregistrer|chiffrée|copie faite" } }, wires: [{ from: "b", to: "t", tone: "ok" }] },
      ] },
      { set: { m: gone, a: { hidden: false }, e: { state: "$ dossier 114|adresse : ?" } }, wires: [{ from: "b", to: "m-o", tone: "ok" }], then: [
        { set: { e: { state: "$ dossier 114|adresse : juste" } }, wires: [{ from: "m-o", to: "b", tone: "ok" }] },
      ] },
      { set: { c: { hidden: false }, v: { hidden: false }, e: { state: "$ envoi chiffré|à la clinique" } }, then: [
        { set: { v: { x: 356, y: 118 }, e: { state: "$ envoi chiffré|à la clinique|reçu" } } },
      ] },
      { set: { v: gone, c: gone, ar: { hidden: false, state: undefined }, e: { state: "$ archiver|dossier clos" } }, wires: [{ from: "b", to: "ar", tone: "ok" }], then: [
        { set: { q: { hidden: false }, e: { state: "$ archiver|accès : 2 noms|fin : 2036" } } },
      ] },
      { set: { a: gone, f: { hidden: false }, p: gone, b: { state: "off" }, e: { state: "$ détruire|base : fait" } }, then: [
        { set: { t: gone, e: { state: "$ détruire|base : fait|copie : fait" } } },
        { set: { q: gone, ar: { state: "off" }, pr: { hidden: false }, e: { state: "$ détruire|archive : fait|3 sur 3" } } },
      ] },
    ],
  },

  "collecte-minimale": {
    items: [person("f", "fatou", 38), person("l", "lina", 108, { flip: true }),
      thing("b1", "block", 212, 62, { label: "Nom" }), thing("b2", "block", 273, 62, { label: "Naissance" }), thing("b3", "block", 341, 62, { label: "Adresse" }),
      thing("b4", "block", 212, 128, { label: "Compte" }), thing("b5", "block", 273, 128, { label: "Métier" }), thing("b6", "block", 334, 128, { label: "Permis" }),
      person("m", "member", 440, { flip: true })],
    frames: [
      { set: { l: { say: "Gérer le contrat" } } },
      { set: { f: { state: "point", say: "Et ces deux-là ?" }, b1: { state: "ok" }, b3: { state: "ok" }, b4: { state: "ok" }, b5: { state: "bad" }, b6: { state: "bad" } } },
      { set: { f: { state: "stand" }, b5: gone, b6: gone, b2: { state: "ok", label: "Année" }, l: { say: "L’année suffit" } } },
      { set: { m: { x: 372, say: "Je sais pourquoi" } }, wires: [{ from: "l", to: "m", tone: "ok" }] },
      { set: { m: { say: "J’ai déménagé" }, b3: { state: "warm", label: "À jour" } }, wires: [{ from: "m", to: "b3", tone: "ok" }] },
    ],
  },
};
