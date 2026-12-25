import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Cryptography and its attacks on the little theatre: 400 by 230, floor at 203. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const floor = "architecture-c";

/** Koffi writes to Awa while someone records the line. */
const LINE = [
  person("k", "koffi", 40), person("a", "awa", 360, { flip: true }), person("i", "thief", 200, { hidden: true }),
  thing("e", "envelope", 90, 150, { hidden: true, state: "lock" }), thing("t", "tape", 262, FLOOR, { hidden: true, label: "Copie" }),
];

export const PICTURES: Record<string, Illustration> = {
  "chiffrement-symetrique": { kind: "widget", floor, name: "nombre-cles", title: "Comptez les clés" },
  "modes-chiffrement": { kind: "widget", floor, name: "modes", title: "Chiffrez le plan, regardez ce qui reste visible" },
  "chiffrement-asymetrique": { kind: "widget", floor, name: "quelle-cle", title: "Choisissez la bonne clé" },
  hachage: { kind: "widget", floor, name: "empreinte", title: "Changez un caractère" },
  "attaques-chiffre": { kind: "widget", floor, name: "cesar", title: "Cassez un chiffre en comptant les lettres" },
  "canaux-auxiliaires": { kind: "widget", floor, name: "chronometre", title: "Ouvrez un coffre au chronomètre" },

  "echange-cles": { kind: "stage", cases: [
    { name: "Une clé fixe", lesson: "Une seule clé volée ouvre des années de messages enregistrés.",
      items: [...LINE, thing("key", "key", 95, 85, { label: "Clé fixe" }), thing("ka", "key", 335, 85, { label: "Clé fixe" })],
      frames: [
        { title: "La même clé, chaque jour", text: "Koffi et Awa ont la même clé, et la gardent des années. Chaque message part chiffré avec elle.", set: { e: { hidden: false }, k: { state: "hold" } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
        { title: "Quelqu’un enregistre", text: "L’intrus ne sait pas lire. Il garde tout et attend.", set: { e: { x: 310, y: 150 }, i: { hidden: false, say: "Je garde tout" }, t: { hidden: false, state: "lock" } }, wires: [{ from: "e", to: "t", tone: "bad" }] },
        { title: "Un jour, la clé est volée", text: "Deux ans plus tard, un ordinateur est piraté. La clé change de mains.", set: { e: gone, key: { x: 110, y: 110, state: "bad", label: "Clé volée" }, k: { say: "Ma clé !", state: "stand" } } },
        { title: "Tout le passé s’ouvre", text: "Les messages enregistrés utilisaient cette clé. L’intrus relit deux ans d’échanges.", set: { t: { state: "bad" }, key: { x: 262, y: 148 }, i: { say: "Enfin lisible" } }, wires: [{ from: "i", to: "t", tone: "bad" }] },
      ] },
    { name: "Des clés jetables", lesson: "C’est la confidentialité persistante : le vol d’aujourd’hui n’ouvre pas les messages d’hier.",
      items: [...LINE, thing("key", "key", 95, 85, { hidden: true, label: "Clé du jour" }), thing("ka", "key", 335, 85, { hidden: true, label: "Clé du jour" }), thing("s", "shredder", 110, FLOOR, { hidden: true }), thing("id", "key", 95, 85, { hidden: true, label: "Clé d’identité" })],
      frames: [
        { title: "Une clé neuve à chaque fois", text: "Koffi et Awa fabriquent ensemble une clé pour cette conversation seulement.", set: { key: { hidden: false, state: "glow" }, ka: { hidden: false, state: "glow" }, e: { hidden: false } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
        { title: "L’intrus enregistre aussi", text: "Il a la même patience et la même bande.", set: { e: { x: 310 }, i: { hidden: false, say: "Je garde tout" }, t: { hidden: false, state: "lock" } }, wires: [{ from: "e", to: "t", tone: "bad" }] },
        { title: "La clé est détruite", text: "La conversation finie, Koffi et Awa effacent la clé et les nombres secrets. Il n’en reste rien à voler.", set: { e: gone, s: { hidden: false, state: "on" }, key: { x: 110, y: 140, label: "" }, ka: gone } },
        { title: "Le vol n’ouvre plus le passé", text: "L’intrus vole la clé qui sert à signer. Il pourra se faire passer pour Koffi, pas relire les anciens messages.", set: { key: gone, s: { state: "" }, id: { hidden: false, state: "bad", x: 262, y: 148 }, i: { say: "Toujours fermé" } } },
      ] },
  ] },

  "signature-numerique": { kind: "stage", cases: [
    { name: "Le plan est modifié en route", lesson: "La signature n’empêche pas la retouche. Elle la rend visible.",
      items: [person("k", "koffi", 35), person("i", "thief", 200, { hidden: true }), person("a", "awa", 365, { flip: true }), thing("p", "sheet", 90, FLOOR, { state: "4", label: "Plan" }), thing("s", "seal", 90, 125, { label: "Signature" })],
      frames: [
        { title: "Un plan signé", text: "Koffi transmet le plan avec sa signature. Celle-ci donne un moyen de vérifier le document reçu. La confidentialité du plan demande une protection distincte.", set: { k: { say: "Signé" } }, wires: [{ from: "k", to: "p", tone: "ok" }] },
        { title: "Une retouche discrète", text: "L’intrus déplace un mur porteur. Il n’a pas la clé privée : il laisse la signature d’origine.", set: { p: { x: 145, state: "3" }, s: { x: 145 }, i: { hidden: false, state: "point" } }, wires: [{ from: "i", to: "p", tone: "bad" }] },
        { title: "Awa vérifie", text: "Awa vérifie la signature sur le plan reçu avec la clé publique attendue. Le résultat est invalide pour ce contenu, donc elle suspend l’utilisation de ce plan.", set: { p: { x: 252 }, s: { x: 252, state: "bad" }, i: { x: 150, state: "stand" }, a: { say: "Ça ne va pas" } } },
        { title: "Le plan est écarté", text: "Awa redemande l’original à Koffi. Aucun mur n’est construit au mauvais endroit.", set: { i: { x: 440 }, p: { x: 90, state: "4" }, s: { x: 90, state: "" }, a: { say: "Renvoyez-le-moi" } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
      ] },
    { name: "HMAC : lequel des deux l’a écrit ?", lesson: "Une clé partagée prouve que cela vient du groupe. Une signature désigne une personne.",
      items: [person("k", "koffi", 45), person("a", "awa", 150, { flip: true }), thing("k1", "key", 98, 65, { label: "Même clé" }), thing("p", "sheet", 250, FLOOR, { hidden: true, state: "3", label: "Ordre" }), thing("s", "seal", 250, 125, { hidden: true, label: "HMAC" }), person("j", "auditor", 345, { flip: true })],
      frames: [
        { title: "Une clé pour deux", text: "Koffi et Awa partagent une clé. Elle sert à calculer un code HMAC sur chaque ordre.", wires: [{ from: "k", to: "a", tone: "ok" }] },
        { title: "L’ordre est intact", text: "Le code correspond : personne d’extérieur n’a touché à ce document.", set: { p: { hidden: false }, s: { hidden: false }, j: { say: "Code bon" } }, wires: [{ from: "j", to: "s", tone: "ok" }] },
        { title: "Mais chacun désigne l’autre", text: "Les deux ont la clé, donc les deux pouvaient calculer ce code. L’auditeur ne peut pas trancher.", set: { k: { say: "C’est elle", state: "point" }, a: { say: "C’est lui", state: "point", x: 165 }, j: { say: "Lequel ?" } } },
        { title: "Avec une signature", text: "Koffi signe avec une clé privée qu’il est seul à avoir. L’auditeur vérifie avec la clé publique.", set: { k1: { x: 80, y: 90, label: "Clé privée", state: "glow" }, s: { label: "Signature" }, k: { state: "hold" }, a: { state: "stand" }, j: { say: "C’est Koffi" } }, wires: [{ from: "j", to: "s", tone: "ok" }] },
      ] },
  ] },

  pki: { kind: "stage", cases: [
    { name: "La chaîne de confiance", lesson: "Le navigateur ne connaît pas le site. Il connaît la racine, et suit les signatures.",
      items: [thing("r", "vault", 60, FLOOR, { label: "Racine" }), thing("m", "chip", 165, FLOOR, { label: "Intermédiaire" }), thing("s", "server", 255, FLOOR, { label: "Site" }), person("a", "awa", 360, { flip: true }), thing("c", "card", 165, 120, { hidden: true, label: "Certificat" }), thing("b", "book", 310, 62, { hidden: true, label: "Racines" })],
      frames: [
        { title: "La racine signe une fois", text: "Elle vit hors ligne, dans un coffre. Elle signe l’autorité intermédiaire, pas les sites.", set: { r: { state: "open" }, m: { state: "ok" } }, wires: [{ from: "r", to: "m", tone: "ok" }] },
        { title: "L’intermédiaire signe le site", text: "Le coffre est refermé. C’est l’intermédiaire qui travaille tous les jours.", set: { r: { state: "" }, c: { hidden: false } }, wires: [{ from: "m", to: "s", tone: "ok" }] },
        { title: "Le site montre ses papiers", text: "À la visite d’Awa, il présente son certificat et celui de l’intermédiaire.", set: { c: { x: 212, y: 100 }, s: { state: "ok" }, a: { say: "Qui êtes-vous ?" } }, wires: [{ from: "s", to: "a" }] },
        { title: "La racine est dans la liste", text: "Le navigateur remonte les signatures jusqu’à une racine livrée avec le système. Le cadenas s’affiche.", set: { b: { hidden: false, state: "ok" }, a: { say: "C’est bien vous" } }, wires: [{ from: "c", to: "b", tone: "ok" }] },
      ] },
    { name: "La clé du site est volée", lesson: "Le certificat était valable jusqu’en mai. La révocation est là pour ne pas attendre.",
      items: [thing("s", "server", 60, FLOOR, { label: "Site" }), thing("key", "key", 60, 62, { label: "Clé privée" }), person("i", "thief", 440, { flip: true }), person("k", "koffi", 120, { hidden: true }), thing("ca", "building", 205, FLOOR, { label: "Autorité", size: 0.8 }), thing("l", "book", 285, 65, { hidden: true, label: "Révoqués" }), person("a", "awa", 360, { flip: true })],
      frames: [
        { title: "La clé s’en va", text: "Un intrus copie la clé privée du site. Avec le certificat, qui est public, il peut se faire passer pour lui.", set: { i: { x: 120, say: "Copiée" }, key: { state: "bad" }, a: gone }, wires: [{ from: "i", to: "s", tone: "bad" }] },
        { title: "Koffi prévient l’autorité", text: "Il n’attend pas d’en savoir plus. Pour une clé compromise, l’autorité a 24 heures pour révoquer.", set: { i: { x: 440 }, k: { hidden: false, say: "Révoquez, vite" } }, wires: [{ from: "k", to: "ca" }] },
        { title: "L’autorité publie", text: "Le numéro du certificat rejoint la liste des révoqués, signée et datée.", set: { l: { hidden: false, state: "bad" }, a: { hidden: false } }, wires: [{ from: "ca", to: "a", tone: "ok" }] },
        { title: "Clé neuve, certificat neuf", text: "Koffi change la paire entière. Redemander un certificat pour la clé volée ne servirait à rien.", set: { key: { state: "glow", label: "Clé neuve" }, k: { state: "hold" }, s: { state: "ok" }, a: { say: "Tout est à jour" } }, wires: [{ from: "ca", to: "k", tone: "ok" }] },
      ] },
  ] },

  "cryptographie-quantique": { kind: "stage", cases: [
    { name: "Récolter maintenant, déchiffrer plus tard", lesson: "Un secret qui doit durer quinze ans est déjà concerné aujourd’hui.",
      items: [thing("h", "server", 50, FLOOR, { label: "Clinique" }), thing("w", "server", 350, FLOOR, { label: "Archives" }), thing("e", "envelope", 90, 110, { state: "lock", label: "Dossiers" }), person("i", "thief", 170), thing("t", "tape", 235, FLOOR, { hidden: true, label: "Copie" }), thing("c", "clock", 60, 80, { hidden: true, state: "2" }), thing("q", "quantum", 285, FLOOR, { hidden: true, label: "Quantique" })],
      frames: [
        { title: "Un trafic bien protégé", text: "Les dossiers partent avec un échange de clés classique. Personne ne sait l’ouvrir aujourd’hui.", set: { e: { x: 235 } }, wires: [{ from: "h", to: "w", tone: "ok" }] },
        { title: "Il enregistre quand même", text: "L’intrus stocke le trafic. Cela ne coûte presque rien, et il a le temps.", set: { e: { x: 310 }, t: { hidden: false, state: "lock" }, i: { say: "On verra plus tard" } }, wires: [{ from: "e", to: "t", tone: "bad" }] },
        { title: "Les années passent", text: "Une machine quantique assez grande finit peut-être par exister. Personne n’en connaît la date.", set: { e: gone, w: gone, c: { hidden: false, state: "9" }, q: { hidden: false, x: 330 } } },
        { title: "Le passé devient lisible", text: "L’échange de clés enregistré tombe, puis tout ce qu’il protégeait. Changer d’algorithme à ce moment-là n’y peut rien.", set: { t: { state: "bad" }, q: { state: "on" }, i: { say: "Enfin ouvert" } }, wires: [{ from: "q", to: "t", tone: "bad" }] },
      ] },
    { name: "L’échange hybride", lesson: "Deux protections différentes : pour lire, il faut casser les deux.",
      items: [person("k", "koffi", 45), person("a", "awa", 355, { flip: true }), thing("p1", "padlock", 160, 84, { label: "X25519" }), thing("p2", "padlock", 240, 84, { hidden: true, label: "ML-KEM" }), thing("t", "tape", 200, FLOOR, { state: "lock", label: "Copie" }), thing("q", "quantum", 290, FLOOR, { hidden: true, state: "on", label: "Quantique" })],
      frames: [
        { title: "Le cadenas d’hier", text: "X25519 est rapide et bien connu. Une machine quantique l’ouvrirait.", wires: [{ from: "k", to: "a" }] },
        { title: "On en ajoute un autre", text: "ML-KEM repose sur un problème différent, que l’on ne sait pas accélérer ainsi. La clé finale vient des deux.", set: { p2: { hidden: false }, k: { state: "point", say: "Les deux" } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
        { title: "Le premier s’ouvre un jour", text: "La machine arrive. La copie enregistrée reste fermée : il manque la moitié ML-KEM.", set: { q: { hidden: false }, p1: { state: "open" }, k: { state: "stand" }, a: { say: "Et l’autre ?" } }, wires: [{ from: "q", to: "p1", tone: "bad" }] },
        { title: "Et si le nouveau était fragile ?", text: "ML-KEM est jeune. Si une faiblesse y était trouvée, X25519 tiendrait face aux ordinateurs d’aujourd’hui.", set: { q: gone, p1: { state: "" }, p2: { state: "open" }, k: { say: "L’ancien tient" } }, wires: [{ from: "k", to: "a", tone: "ok" }] },
      ] },
  ] },

  "homme-milieu": { kind: "stage", cases: [
    { name: "Le rejeu", lesson: "Un message authentique peut être renvoyé. Il lui faut aussi un numéro ou une heure.",
      items: [person("a", "awa", 40), thing("e", "envelope", 146, 130, { state: "ok", label: "Virement" }), person("i", "thief", 190), thing("e2", "envelope", 190, 100, { hidden: true, state: "ok", label: "Copie" }), thing("s", "server", 345, FLOOR, { label: "Banque" }), thing("c", "coins", 290, FLOOR, { hidden: true }), thing("g", "gauge", 345, 90, { hidden: true, state: "50", label: "Compteur" })],
      frames: [
        { title: "Un ordre bien signé", text: "Awa envoie un virement de 100 dollars. Il est chiffré et authentifié.", set: { a: { say: "100 dollars" } }, wires: [{ from: "a", to: "s", tone: "ok" }] },
        { title: "L’intrus en garde une copie", text: "Il ne peut ni le lire ni le modifier. Il n’en a pas besoin.", set: { e: { x: 280 }, e2: { hidden: false }, i: { state: "hold" } }, wires: [{ from: "e", to: "e2", tone: "bad" }] },
        { title: "Il renvoie le même", text: "La banque voit un ordre authentique et paie une deuxième fois.", set: { e: gone, e2: { x: 265 }, c: { hidden: false }, s: { state: "bad" }, a: { say: "Deux fois ?" } }, wires: [{ from: "i", to: "s", tone: "bad" }] },
        { title: "Chaque ordre a son numéro", text: "Le numéro est couvert par le contrôle d’intégrité. Une copie porte un numéro déjà vu : elle est ignorée.", set: { e2: { state: "off" }, c: gone, g: { hidden: false, label: "Numéro déjà vu" }, s: { state: "ok" } }, wires: [{ from: "i", to: "s", tone: "bad" }] },
      ] },
    { name: "La rétrogradation", lesson: "On retire les vieilles versions, et l’on signe la négociation.",
      items: [person("a", "awa", 40), person("i", "thief", 195), thing("s", "server", 350, FLOOR, { label: "Site" }), thing("l", "sheet", 105, FLOOR, { state: "4", label: "Versions" }), thing("p", "padlock", 288, 110, { hidden: true, label: "Ancienne" }), thing("z", "seal", 270, 112, { hidden: true, label: "Signature" })],
      frames: [
        { title: "Awa propose le meilleur", text: "Son navigateur annonce les versions qu’il connaît, de la plus récente à la plus vieille.", set: { a: { say: "TLS 1.3, sinon 1.0" } }, wires: [{ from: "a", to: "i" }] },
        { title: "L’intrus raye les bonnes", text: "Il ne casse rien. Il ne laisse qu’une vieille version sur la liste, puis la transmet.", set: { l: { x: 265, state: "1" }, i: { state: "point" } }, wires: [{ from: "i", to: "l", tone: "bad" }] },
        { title: "Le site accepte l’ancienne", text: "Chacun croit que l’autre est vieux. La connexion s’ouvre avec une protection que l’on sait casser.", set: { l: gone, p: { hidden: false, state: "bad" }, i: { say: "Celle-là me va" }, s: { state: "bad" } }, wires: [{ from: "a", to: "s", tone: "bad" }] },
        { title: "La négociation est signée", text: "Le site signe tout ce qui a été dit. Awa compare avec ce qu’elle avait proposé et coupe la connexion.", set: { p: gone, z: { hidden: false, state: "bad" }, a: { say: "J’avais dit 1.3" }, s: { state: "ok" }, i: { state: "stand" } }, wires: [{ from: "s", to: "z" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "signature-numerique": {
    items: [person("k", "koffi", 35), thing("p", "sheet", 90, FLOOR, { state: "4", label: "Plan" }), thing("h", "code", 90, 145, { hidden: true, label: "Empreinte" }), thing("priv", "key", 165, 72, { hidden: true, label: "Clé privée" }), thing("s", "seal", 165, 145, { hidden: true, label: "Signature" }), person("a", "awa", 365, { flip: true }), thing("h2", "code", 300, FLOOR, { hidden: true, label: "Recalculée" }), thing("pub", "key", 235, 65, { hidden: true, label: "Clé publique" })],
    frames: [
      { set: { h: { hidden: false, x: 165 }, k: { state: "point" } }, wires: [{ from: "p", to: "h" }] },
      { set: { h: gone, priv: { hidden: false, state: "glow" }, s: { hidden: false }, k: { state: "hold", say: "Moi seul" } }, wires: [{ from: "k", to: "s", tone: "ok" }] },
      { set: { priv: gone, p: { x: 235 }, s: { x: 235, y: 130 }, k: { state: "stand", say: "Pour Awa" } }, wires: [{ from: "k", to: "p" }] },
      { set: { h2: { hidden: false }, a: { state: "point" } }, wires: [{ from: "p", to: "h2" }] },
      { set: { pub: { hidden: false, state: "glow" } }, wires: [{ from: "s", to: "h2" }] },
      { set: { pub: gone, h2: { state: "ok" }, a: { state: "hold", say: "C’est Koffi" } }, wires: [{ from: "s", to: "h2", tone: "ok" }] },
    ],
  },
  "cycle-cles": {
    items: [person("k", "koffi", 35), thing("m", "chip", 105, FLOOR, { label: "HSM" }), thing("key", "key", 105, 137, { hidden: true, label: "Clé" }), thing("e", "envelope", 105, 130, { hidden: true, state: "lock", label: "Clé chiffrée" }), thing("v", "vault", 205, FLOOR, { label: "Coffre" }), thing("s", "server", 310, FLOOR, { label: "Dossiers" }), thing("k2", "key", 105, 137, { hidden: true, state: "glow", label: "Clé suivante" }), thing("d", "shredder", 365, FLOOR, { hidden: true }), thing("c", "clock", 310, 85, { hidden: true, state: "3" })],
    frames: [
      { set: { m: { state: "ok" }, key: { hidden: false, state: "glow" }, k: { state: "hold" } } },
      { set: { key: gone, e: { hidden: false, x: 165, y: 95 }, k: { state: "point" } }, wires: [{ from: "m", to: "v" }] },
      { set: { e: gone, v: { state: "open" }, key: { hidden: false, x: 205, y: 105, state: "" }, k: { state: "stand", say: "Et une copie à part" } } },
      { set: { v: { state: "" }, s: { state: "ok" } }, wires: [{ from: "v", to: "s", tone: "ok" }] },
      { set: { c: { hidden: false, state: "12" }, k2: { hidden: false }, k: { say: "C’est la date" } }, wires: [{ from: "m", to: "v", tone: "ok" }] },
      { set: { c: gone, key: { state: "bad", label: "Révoquée" }, k: { say: "Ne plus s’en servir", state: "point" } } },
      { set: { d: { hidden: false, state: "on" }, key: { x: 365, y: 130, label: "" }, k2: { x: 205, y: 105, label: "En service" }, k: { state: "stand", say: "Copies comprises" } }, wires: [{ from: "v", to: "s", tone: "ok" }] },
    ],
  },
  rancongiciel: {
    items: [person("i", "thief", -30), thing("l", "laptop", 95, FLOOR, { label: "Accueil" }), thing("e", "envelope", 60, 120, { state: "bad" }), thing("s", "server", 180, FLOOR, { label: "Fichiers" }), thing("d", "disk", 262, FLOOR, { label: "Secours" }), thing("t", "tape", 350, FLOOR, { state: "lock", label: "Hors ligne" }), thing("b", "bug", 95, 150, { hidden: true }), thing("f", "folder", 180, 105, { hidden: true, label: "Dossiers" }), thing("p", "padlock", 180, 105, { hidden: true, state: "bad" }), person("o", "oumar", 440, { flip: true }), person("n", "nadege", 440, { flip: true })],
    frames: [
      { set: { e: { x: 95, y: 145 }, i: { x: 28 }, l: { state: "bad" } }, wires: [{ from: "i", to: "l", tone: "bad" }] },
      { set: { e: gone, b: { hidden: false, x: 180, y: 115 }, i: { say: "Où est l’admin ?" } }, wires: [{ from: "l", to: "s", tone: "bad" }] },
      { set: { f: { hidden: false, x: 85, y: 130 }, i: { state: "hold" } }, wires: [{ from: "s", to: "f", tone: "bad" }] },
      { set: { f: gone, b: { x: 262, y: 135 }, d: { state: "bad" }, i: { state: "stand" } }, wires: [{ from: "s", to: "d", tone: "bad" }] },
      { set: { b: gone, s: { state: "bad" }, p: { hidden: false }, i: { state: "point" } } },
      { set: { i: { say: "Payez deux fois" }, n: { x: 305, say: "Non. On coupe." } } },
      { set: { i: { x: -40 }, n: { x: 440 }, l: { state: "off" }, p: gone, d: gone, t: { state: "ok", x: 262, label: "Copie saine" }, s: { state: "ok" }, o: { x: 340, state: "hold", say: "Copie intacte" } }, wires: [{ from: "t", to: "s", tone: "ok" }] },
    ],
  },
  "zero-day": {
    items: [person("s", "samuel", 40), thing("g", "server", 190, FLOOR, { label: "Passerelle VPN" }), thing("b", "bug", 190, 115, { state: "off", label: "Faille" }), person("i", "thief", 440, { flip: true }), thing("l", "lens", 246, 140, { hidden: true }), thing("ed", "building", 75, 95, { hidden: true, size: 0.7, label: "Éditeur" }), thing("al", "envelope", 100, 178, { hidden: true, label: "Alerte" }), thing("w", "wall", 270, FLOOR, { hidden: true }), person("i2", "visitor", 440, { flip: true }), thing("cam", "camera", 270, 70, { hidden: true, state: "on" }), thing("p", "parcel", 105, FLOOR, { hidden: true, label: "Correctif", state: "ok" })],
    frames: [
      { set: { s: { say: "Rien à signaler" } } },
      { set: { i: { x: 330, state: "hold", say: "Tiens, tiens" }, l: { hidden: false } } },
      { set: { l: gone, b: { state: "" }, g: { state: "bad" }, i: { x: 265, state: "point" } }, wires: [{ from: "i", to: "g", tone: "bad" }] },
      { set: { ed: { hidden: false }, al: { hidden: false }, i2: { x: 350, say: "Moi aussi !" }, i: { x: 285, state: "stand" } } },
      { set: { ed: gone, al: gone, w: { hidden: false }, cam: { hidden: false }, i: { x: 325 }, i2: { x: 375 }, g: { state: "off" }, s: { state: "point", say: "On ferme d’abord" } } },
      { set: { p: { hidden: false }, b: gone, g: { state: "ok" }, i: { x: 440 }, i2: { x: 440 }, w: gone, cam: gone, l: { hidden: false, x: 235, y: 118 }, s: { state: "hold", say: "Qui est déjà venu ?" } }, wires: [{ from: "p", to: "g", tone: "ok" }] },
    ],
  },
};
