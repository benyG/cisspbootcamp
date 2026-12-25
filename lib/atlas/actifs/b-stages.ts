import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/**
 * Domain 2, second half, played on the little theatre (components/atlas/stage.tsx).
 * The stage is 400 by 230, the floor is at 203. Bubbles stay under 24 signs.
 */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "actifs-b", name, title });

export const PICTURES: Record<string, Illustration> = {
  conservation: widget("conservation", "Faites vieillir un dossier"),
  "effacement-support": widget("effacement", "Choisissez le bon geste"),
  dlp: widget("dlp", "Réglez la DLP"),
  masquage: widget("masquage", "Transformez le fichier"),
  casb: widget("casb", "Placez le CASB"),
  cnapp: widget("cnapp", "Qui aurait vu ce défaut ?"),

  "fin-support": { kind: "stage", cases: [
    { name: "On ne le vend plus (EOL)", lesson: "Fin de vie : le modèle quitte le catalogue, les correctifs continuent. C’est le moment de préparer la suite.",
      items: [person("oumar", "oumar", 45), thing("srv", "server", 145, FLOOR, { label: "Serveur", state: "ok" }), thing("ed", "building", 345, FLOOR, { label: "Éditeur" }), thing("bug", "bug", 190, 120, gone), thing("fix", "parcel", 285, 150, { ...gone, label: "Correctif" }), thing("eur", "coins", 88, FLOOR, { ...gone, label: "Budget" })],
      frames: [
        { title: "Tout va bien", text: "Le serveur tourne. L’éditeur le vend encore et le répare.", set: { ed: { say: "Au catalogue" } }, wires: [{ from: "ed", to: "srv", tone: "ok" }] },
        { title: "Le modèle est retiré", text: "Oumar ne peut plus acheter ce modèle. Vérifiez la date suivante sur la frise. Les mises à jour continuent jusqu’à la fin de support annoncée.", set: { ed: { say: "Plus en vente" }, oumar: { state: "point" } } },
        { title: "Une faille apparaît", text: "Quelqu’un découvre un défaut. L’éditeur envoie encore un correctif.", set: { bug: { hidden: false }, srv: { state: "bad" }, fix: { hidden: false } }, wires: [{ from: "ed", to: "srv", tone: "ok" }] },
        { title: "Elle est corrigée, l’horloge tourne", text: "Le service est corrigé pour le moment. Oumar utilise la date du dernier support pour obtenir le budget et programmer un remplacement avant cette échéance.", set: { fix: { x: 200, y: FLOOR, state: "ok", label: "Posé" }, srv: { state: "ok" }, bug: gone, eur: { hidden: false }, oumar: { say: "Je prévois la suite", state: "stand" } } },
      ] },
    { name: "On ne le répare plus (EOS)", lesson: "Fin de support : la machine n’a pas changé, le risque si. Chaque faille nouvelle reste ouverte.",
      items: [person("oumar", "oumar", 45), thing("srv", "server", 145, FLOOR, { label: "Serveur", state: "ok" }), thing("ed", "building", 345, FLOOR, { label: "Éditeur" }), thing("bug", "bug", 200, 150, gone), thing("fix", "parcel", 265, FLOOR, { label: "Dernier" }), person("th", "thief", 430)],
      frames: [
        { title: "Le dernier correctif", text: "L’éditeur l’avait annoncé des années plus tôt. Celui-ci est le dernier.", set: { ed: { say: "C’est le dernier" }, fix: { x: 200, state: "ok" } }, wires: [{ from: "ed", to: "srv", tone: "ok" }] },
        { title: "Les lumières s’éteignent", text: "Plus de correctif, plus d’assistance. Le serveur, lui, continue de tourner comme hier.", set: { ed: { state: "off", label: "Support fermé" }, fix: gone, oumar: { say: "Il marche très bien" } } },
        { title: "Une faille est publiée", text: "Elle touche ce modèle. Personne n’enverra de réparation.", set: { bug: { hidden: false }, srv: { state: "bad" } } },
        { title: "Tout le monde peut la lire", text: "La description est publique. L’intrus n’a rien à découvrir : il l’applique.", set: { th: { x: 275, say: "Merci pour la notice" }, oumar: { state: "point" } }, wires: [{ from: "th", to: "srv", tone: "bad" }] },
      ] },
    { name: "On doit le garder", lesson: "Isoler, surveiller, faire accepter, remplacer. La compensation a une date de fin.",
      items: [person("awa", "awa", 35), thing("srv", "server", 100, FLOOR, { label: "Radiologie" }), thing("net", "router", 358, FLOOR, { label: "Réseau" }), thing("wall", "wall", 215, FLOOR, gone), thing("scr", "screen", 145, 96, gone), person("boss", "nadege", 430), thing("ok", "ticket", 275, 150, { ...gone, label: "18 mois" }), thing("neuf", "server", 270, FLOOR, { ...gone, label: "Remplaçant" })],
      frames: [
        { title: "Les soins d’abord", text: "L’appareil dépend d’un système sans correctifs. L’éteindre priverait des patients d’examen.", set: { awa: { say: "J’en ai besoin" }, srv: { state: "bad" } }, wires: [{ from: "net", to: "srv", tone: "bad" }] },
        { title: "On l’isole", text: "Un pare-feu le sépare du reste. Seul l’échange indispensable passe encore.", set: { wall: { hidden: false, state: "open" } }, wires: [{ from: "net", to: "wall", tone: "bad" }, { from: "wall", to: "srv", tone: "ok" }] },
        { title: "On le regarde de près", text: "Tout ce qui sort de l’ordinaire remonte aussitôt. La faille est toujours là.", set: { scr: { hidden: false, state: "bad" } }, wires: [{ from: "srv", to: "scr" }] },
        { title: "Quelqu’un accepte, avec une date", text: "La directrice lit le risque qui reste et le signe, pour dix-huit mois. Pas pour toujours.", set: { boss: { x: 285, say: "Pas un jour de plus" }, ok: { hidden: false, x: 322, y: 140 } } },
        { title: "Le remplaçant arrive", text: "L’ancien système s’éteint. L’exception se ferme avec lui.", set: { srv: { state: "off" }, wall: gone, scr: gone, ok: gone, boss: { x: 430 }, neuf: { hidden: false, x: 200, state: "ok" }, awa: { say: "On continue" } }, wires: [{ from: "neuf", to: "net", tone: "ok" }] },
      ] },
  ] },

  remanence: { kind: "stage", cases: [
    { name: "Le SSD et ses réserves", lesson: "Sur un SSD, réécrire un fichier crée une nouvelle copie. Il faut la commande interne du disque.",
      items: [person("paul", "admin", 45), thing("b1", "block", 150, 66, { state: "ok", label: "Salaires" }), thing("b2", "block", 218, 66, { state: "off", label: "Vide" }), thing("b3", "block", 286, 66, { state: "off", label: "Vide" }), thing("b4", "block", 354, 66, { state: "off", label: "Réserve" }), thing("chip", "chip", 250, FLOOR, { label: "Contrôleur" }), person("th", "thief", 430)],
      frames: [
        { title: "Un fichier dans la mémoire flash", text: "Le contrôleur choisit où ranger. Il garde aussi des blocs que l’ordinateur ne voit pas.", wires: [{ from: "chip", to: "b1", tone: "ok" }] },
        { title: "Paul écrit des zéros dessus", text: "Pour ménager les cellules, le contrôleur range les zéros ailleurs. L’ancien bloc est seulement mis de côté.", set: { paul: { say: "C’est effacé" }, b2: { state: "warm", label: "Zéros" }, b1: { label: "De côté" } }, wires: [{ from: "chip", to: "b2" }] },
        { title: "Quelqu’un lit les puces", text: "Avec du matériel, on lit la mémoire sans passer par le contrôleur. Jamais chiffrés, les salaires sont encore là.", set: { th: { x: 345, say: "Et voilà" }, b1: { state: "bad", label: "Salaires" } }, wires: [{ from: "th", to: "b1", tone: "bad" }] },
        { title: "La bonne commande", text: "Paul demande au disque de se nettoyer lui-même. Le contrôleur traite tous les blocs, réserve comprise.", set: { th: { x: 430 }, paul: { say: "Nettoie-toi", state: "point" }, chip: { state: "ok" }, b1: { state: "off", label: "Vide" }, b2: { state: "off", label: "Vide" } }, wires: [{ from: "paul", to: "chip", tone: "ok" }] },
      ] },
    { name: "La mémoire vive", lesson: "En veille, la clé du disque est encore en mémoire. Éteint, elle s’efface en peu de temps.",
      items: [person("awa", "awa", 45), thing("pc", "laptop", 150, FLOOR, { label: "En veille" }), thing("k", "key", 215, 130, { state: "glow", label: "Clé en mémoire" }), thing("d", "disk", 330, FLOOR, { label: "Disque chiffré" }), person("th", "thief", 430)],
      frames: [
        { title: "Awa ferme son écran", text: "Le portable passe en veille. Pour repartir vite, il garde la clé du disque en mémoire vive.", set: { awa: { say: "Je reviens" } }, wires: [{ from: "k", to: "d", tone: "ok" }] },
        { title: "Le portable disparaît", text: "L’intrus s’intéresse à la mémoire, pas au disque. Refroidie, elle garde son contenu plus longtemps.", set: { awa: { x: -40 }, th: { x: 90, say: "La clé est là" }, k: { state: "bad" } }, wires: [{ from: "th", to: "k", tone: "bad" }] },
        { title: "Le disque s’ouvre", text: "Avec la clé, le chiffrement ne protège plus rien.", set: { d: { state: "bad" }, k: { x: 265 } }, wires: [{ from: "k", to: "d", tone: "bad" }] },
        { title: "Même vol, portable éteint", text: "La mémoire s’est vidée après l’arrêt. Il ne reste qu’un disque chiffré, sans clé.", set: { pc: { state: "off", label: "Éteint" }, k: gone, d: { state: "ok" }, th: { say: "Rien à lire" } } },
      ] },
    { name: "Les copies oubliées", lesson: "Une donnée vit rarement à un seul endroit. On cherche ses copies avant de déclarer qu’elle a disparu.",
      items: [person("fatou", "fatou", 45), thing("f", "folder", 110, 150, { label: "Dossier" }), thing("sh", "shredder", 110, FLOOR), thing("tape", "tape", 200, FLOOR, { ...gone, label: "Sauvegarde" }), thing("snap", "disk", 280, FLOOR, { ...gone, label: "Instantané" }), thing("ph", "phone", 350, FLOOR, { ...gone, label: "Photo" })],
      frames: [
        { title: "L’original passe au broyeur", text: "Fatou détruit le dossier. Elle s’apprête à cocher la case.", set: { sh: { state: "on" }, f: { label: undefined, y: 160 }, fatou: { say: "Terminé" } } },
        { title: "Il en restait trois", text: "Une sauvegarde, un instantané du serveur, une photo prise pour aller plus vite. Personne ne les avait notés.", set: { f: gone, sh: { state: undefined }, tape: { hidden: false, state: "bad" }, snap: { hidden: false, state: "bad" }, ph: { hidden: false, state: "bad" }, fatou: { state: "point" } } },
        { title: "Elle les traite une par une", text: "La sauvegarde expirera à sa date, l’instantané est supprimé, la photo effacée du téléphone et de son nuage.", set: { tape: { state: "lock", label: "Expire J+30" }, snap: { state: "off" }, ph: { state: undefined, label: "Effacée" }, fatou: { say: "Là, c’est fini" } } },
      ] },
  ] },

  "etats-donnees": { kind: "stage", cases: [
    { name: "Au repos", lesson: "Le chiffrement du disque répond au vol d’un appareil éteint. Il ne répond pas à une session ouverte.",
      items: [person("awa", "awa", 45), thing("pc", "laptop", 130, FLOOR, { state: "off", label: "Éteint" }), thing("lock", "padlock", 130, 160, { size: 0.8 }), person("th", "thief", 430), thing("f", "folder", 210, 130, { ...gone, label: "Dossiers" }), thing("bug", "bug", 290, 130, gone)],
      frames: [
        { title: "Le disque dort, chiffré", text: "Le portable est éteint. Sans la phrase secrète, son disque n’est qu’une suite illisible." },
        { title: "On le vole", text: "L’intrus branche le disque sur sa propre machine. Il n’obtient rien.", set: { th: { x: 195, say: "Illisible" }, awa: { x: -40 } }, wires: [{ from: "th", to: "pc", tone: "bad" }] },
        { title: "Même portable, session ouverte", text: "Awa travaille. Le disque se déchiffre tout seul, au fil de ses lectures.", set: { th: { x: 430 }, awa: { x: 45, state: "hold" }, pc: { state: "open", label: "Ouvert" }, lock: { state: "open" }, f: { hidden: false, state: "open" } }, wires: [{ from: "pc", to: "f", tone: "ok" }] },
        { title: "Un logiciel espion lit aussi", text: "Il tourne sous le nom d’Awa, donc il a les mêmes droits qu’elle. Le chiffrement du disque ne le gêne pas.", set: { bug: { hidden: false }, f: { state: "bad" }, awa: { say: "Rien d’anormal…" } }, wires: [{ from: "bug", to: "f", tone: "bad" }] },
      ] },
    { name: "En transit", lesson: "TLS protège le trajet, pas les deux bouts. À l’arrivée, la donnée est de nouveau en clair.",
      items: [person("awa", "awa", 40), thing("env", "envelope", 90, 150), thing("net", "router", 200, FLOOR, { label: "Réseau" }), thing("srv", "server", 350, FLOOR, { label: "Mutuelle" }), person("th", "thief", 285), thing("f", "folder", 350, 115, { ...gone, label: "En clair" })],
      frames: [
        { title: "Sans protection", text: "Le dossier traverse le réseau en clair. Quelqu’un écoute sur le chemin et le lit.", set: { env: { x: 145, y: 150, state: "bad" }, th: { say: "Tiens, un dossier" } }, wires: [{ from: "th", to: "env", tone: "bad" }] },
        { title: "Avec TLS", text: "Awa vérifie à qui elle parle, puis les deux bouts conviennent d’une clé. L’espion ne voit qu’un pli fermé.", set: { env: { state: "lock" }, th: { say: "Un pli fermé" }, awa: { state: "point" } }, wires: [{ from: "awa", to: "env", tone: "ok" }, { from: "env", to: "srv", tone: "ok" }] },
        { title: "Il voit quand même quelque chose", text: "L’adresse, l’heure, la taille des échanges restent visibles. Le contenu, non.", set: { th: { say: "Vers la mutuelle" } } },
        { title: "Arrivée", text: "Le serveur ouvre le pli. La protection du trajet s’arrête ici : une autre doit prendre la suite.", set: { env: { x: 300, y: 150, state: "ok" }, th: { x: 430 }, f: { hidden: false, state: "open" } }, wires: [{ from: "env", to: "srv", tone: "ok" }] },
      ] },
    { name: "En usage", lesson: "Le calcul confidentiel protège la mémoire pendant le travail. L’attestation dit à qui l’on confie la clé.",
      items: [person("koffi", "koffi", 40), thing("chip", "chip", 215, FLOOR, { label: "Processeur" }), thing("f", "folder", 215, 128, { label: "Mémoire", state: "open" }), person("host", "visitor", 345, { label: "Exploitant" }), thing("k", "key", 85, 140, gone), thing("s", "seal", 135, 170, { ...gone, label: "Attestation" })],
      frames: [
        { title: "Pour calculer, il faut lire", text: "Chez l’hébergeur, le processeur travaille sur des dossiers en clair, en mémoire.", wires: [{ from: "chip", to: "f" }] },
        { title: "Qui contrôle la machine la voit", text: "L’exploitant peut copier la mémoire de la machine virtuelle. Disque et réseau chiffrés n’y changent rien.", set: { host: { say: "Je vois tout", state: "point" }, f: { state: "bad" } }, wires: [{ from: "host", to: "f", tone: "bad" }] },
        { title: "Une zone à part dans le processeur", text: "La mémoire est chiffrée, le processeur garde la clé. L’exploitant ne lit plus qu’une suite illisible.", set: { chip: { state: "ok", label: "Zone isolée" }, f: { state: undefined, label: "Chiffrée" }, host: { say: "Illisible", state: "stand" } }, wires: [{ from: "chip", to: "f", tone: "ok" }] },
        { title: "Prouver avant de confier", text: "La zone envoie un rapport signé : voici le code chargé. Koffi le vérifie avant de lui remettre la clé des dossiers.", set: { s: { hidden: false, state: "ok" }, k: { hidden: false, state: "glow" }, koffi: { say: "C’est le bon code" } }, wires: [{ from: "chip", to: "koffi", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  conservation: {
    items: [person("idriss", "idriss", 40), thing("srv", "server", 125, FLOOR, { label: "Service" }), person("fatou", "fatou", 180, gone), thing("v", "vault", 240, FLOOR, { label: "Archive" }), thing("tape", "tape", 305, FLOOR, { ...gone, label: "Copie" }), thing("sh", "shredder", 364, FLOOR, { label: "Broyeur" }), thing("f", "folder", 78, 165, { state: "open" }), thing("cl", "clock", 305, 100, { ...gone, label: "Échéance" }), thing("env", "envelope", 364, 120, { ...gone, state: "bad", label: "Litige" }), thing("lock", "padlock", 240, 152, { ...gone, size: 0.8 }), thing("s", "seal", 305, FLOOR, { ...gone, state: "ok", label: "Preuve" })],
    frames: [
      { set: { idriss: { say: "J’en ai besoin" } }, wires: [{ from: "idriss", to: "srv", tone: "ok" }] },
      { set: { f: { x: 240, y: 192, state: undefined }, fatou: { hidden: false, say: "Accès sur demande" }, tape: { hidden: false } }, wires: [{ from: "srv", to: "v", tone: "ok" }] },
      { set: { cl: { hidden: false }, idriss: { x: -40 }, fatou: { say: "Un litige en cours ?" } } },
      { set: { env: { hidden: false }, lock: { hidden: false }, tape: { state: "lock" }, fatou: { say: "On ne touche à rien" } }, wires: [{ from: "env", to: "v", tone: "bad" }] },
      { set: { env: gone, lock: gone, cl: gone, tape: gone, f: { x: 364, y: 158 }, sh: { state: "on" }, s: { hidden: false }, fatou: { say: "Je note la date" } }, wires: [{ from: "v", to: "f", tone: "ok" }] },
    ],
  },

  remanence: {
    items: [person("idriss", "idriss", 45), thing("i", "book", 125, FLOOR, { label: "Index", state: "ok" }), thing("b1", "block", 200, 95, { state: "ok", label: "Paie 1" }), thing("b2", "block", 265, 95, { state: "ok", label: "Paie 2" }), thing("b3", "block", 330, 95, { state: "ok", label: "Paie 3" }), thing("d", "disk", 265, FLOOR, { label: "Disque" }), thing("l", "lens", 200, 160, gone), person("th", "thief", -40), person("fatou", "fatou", -40)],
    frames: [
      { set: { idriss: { say: "Enregistré" } }, wires: [{ from: "i", to: "b1", tone: "ok" }, { from: "i", to: "b2", tone: "ok" }, { from: "i", to: "b3", tone: "ok" }] },
      { set: { idriss: { say: "Corbeille vidée" }, i: { state: "bad", label: "Entrée rayée" } } },
      { set: { b2: { state: "warm", label: "Photo" }, i: { state: "ok", label: "Index" } }, wires: [{ from: "i", to: "b2", tone: "ok" }] },
      { set: { idriss: { x: -40 }, th: { x: 45, say: "Tiens, des salaires" }, l: { hidden: false }, b1: { state: "bad" }, b3: { state: "bad" } }, wires: [{ from: "l", to: "b1", tone: "bad" }, { from: "l", to: "b3", tone: "bad" }] },
      { set: { th: { x: -40 }, fatou: { x: 45, say: "Tout le disque" }, l: gone, i: { state: undefined, label: "Index vide" }, b1: { state: "off", label: "Vide" }, b2: { state: "off", label: "Vide" }, b3: { state: "off", label: "Vide" }, d: { state: "ok" } }, wires: [{ from: "fatou", to: "d", tone: "ok" }] },
    ],
  },

  "adaptation-controles": {
    items: [person("koffi", "koffi", 40), thing("srv", "server", 115, FLOOR, { label: "Paie" }), thing("g", "gauge", 115, 66, { state: "10" }), thing("bk", "book", 200, FLOOR, { ...gone, label: "Référence" }), thing("c1", "block", 272, 90, { ...gone, label: "Sans-fil" }), thing("c2", "block", 350, 90, { ...gone, label: "Blocage" }), thing("c3", "block", 272, 165, { ...gone, label: "Séparation" }), thing("c4", "block", 350, 165, { ...gone, label: "Journaux" }), person("boss", "nadege", 430), thing("s", "seal", 200, FLOOR, { ...gone, state: "ok", label: "Approuvé" })],
    frames: [
      { set: { g: { state: "50", label: "Modéré" }, koffi: { say: "Des données de paie" } } },
      { set: { bk: { hidden: false }, c1: { hidden: false }, c2: { hidden: false }, c3: { hidden: false }, c4: { hidden: false } }, wires: [{ from: "bk", to: "c1" }, { from: "bk", to: "c3" }] },
      { set: { c1: { state: "off", label: "Hors périmètre" }, koffi: { say: "Pas de Wi-Fi ici", state: "point" } } },
      { set: { c2: { state: "ok", label: "5 essais" }, c3: { state: "warm", label: "Revue" }, c4: { state: "ok" }, koffi: { say: "Là, on compense" } } },
      { set: { bk: gone, s: { hidden: false }, boss: { x: 40, say: "Je lis, je signe" }, koffi: { x: -40 } }, wires: [{ from: "boss", to: "s", tone: "ok" }] },
    ],
  },

  dlp: {
    items: [...seat("f", "fatou", "left"), person("i", "idriss", 32, { state: "sit", hidden: true }), person("s", "sena", 32, { state: "sit", hidden: true }), terminal("e", "left", "$ règle DLP", { y: 116 }), thing("gw", "server", 206, FLOOR, { label: "Passerelle" }), terminal("j", "right", "$ DLP", { x: 212, y: 116, label: "Ce que voit la DLP" }), thing("out", "building", 346, FLOOR, { label: "Extérieur" }), thing("env", "envelope", 146, 196, { hidden: true, size: 0.9 })],
    frames: [
      { set: { e: { state: "$ règle DLP|SSN, 9 chiffres" } }, wires: [{ from: "f-o", to: "gw", tone: "ok" }] },
      { set: { f: gone, i: { hidden: false }, e: { state: "$ envoyer|facture.pdf" }, env: { hidden: false } }, then: [
        { set: { env: { x: 252 }, j: { state: "$ DLP|!9 chiffres vus|noté, il passe" } }, wires: [{ from: "gw", to: "j", tone: "bad" }] },
        { set: { env: { x: 294 }, e: { state: "$ envoyer|facture.pdf|parti" } } },
      ] },
      { set: { i: gone, env: { hidden: true, x: 146 }, f: { hidden: false }, e: { state: "$ règle DLP|SSN, 9 chiffres|+ mot « SSN »" } }, wires: [{ from: "f-o", to: "gw", tone: "ok" }], then: [
        { set: { j: { state: "$ DLP, relue|facture : ok" } } },
      ] },
      { set: { f: gone, s: { hidden: false }, env: { hidden: false }, e: { state: "$ envoyer|dossiers.xlsx" }, j: { state: "$ DLP" } }, then: [
        { set: { j: { state: "$ DLP|!SSN : 12" }, e: { state: "!SSN détectés|Envoyer|quand même ?" } }, wires: [{ from: "gw", to: "f-o", tone: "bad" }] },
        { set: { env: { hidden: true }, e: { state: "$ annuler|envoi arrêté|par Sena" } } },
      ] },
      { set: { e: { state: "$ envoyer|300 lignes" }, env: { hidden: false, state: "bad" }, j: { state: "$ DLP" } }, then: [
        { set: { gw: { state: "bad" }, j: { state: "$ DLP|!SSN : 300|envoi bloqué" } }, wires: [{ from: "gw", to: "env", tone: "bad" }] },
        { set: { s: gone, f: { hidden: false }, env: gone, gw: { state: undefined }, e: { state: "$ revue du mois|3 alertes lues|règle ajustée" } } },
      ] },
    ],
  },


  cnapp: {
    items: [person("lina", "lina", 35), person("oumar", "oumar", -40), thing("code", "code", 95, FLOOR, { label: "Code" }), thing("img", "parcel", 165, FLOOR, { ...gone, label: "Image" }), thing("srv", "server", 250, FLOOR, { ...gone, label: "Application" }), thing("v", "vault", 345, FLOOR, { ...gone, label: "Stockage" }), thing("lens", "lens", 95, 152), thing("k", "key", 250, 108, { ...gone, label: "Tous les droits" }), thing("sir", "siren", 190, 82, gone)],
    frames: [
      { set: { code: { state: "bad" }, lina: { say: "Ici !" } }, wires: [{ from: "lens", to: "code", tone: "bad" }] },
      { set: { code: { state: "ok" }, img: { hidden: false, state: "bad" }, lens: { x: 165, y: 150 } }, wires: [{ from: "code", to: "img", tone: "ok" }, { from: "lens", to: "img", tone: "bad" }] },
      { set: { img: { state: "ok" }, srv: { hidden: false }, v: { hidden: false, state: "open", label: "Public !" }, lens: { x: 345, y: 118 }, lina: { state: "point" } }, wires: [{ from: "lens", to: "v", tone: "bad" }] },
      { set: { v: { state: undefined, label: "Stockage" }, k: { hidden: false, state: "glow", label: "Lecture seule" }, lens: { x: 250, y: 70 }, lina: { say: "Lire lui suffit", state: "stand" } }, wires: [{ from: "k", to: "v", tone: "ok" }] },
      { set: { lina: { x: -40 }, oumar: { x: 40, say: "Qui a ouvert ça ?", state: "point" }, srv: { state: "bad" }, k: gone, sir: { hidden: false, state: "on" }, lens: { x: 250, y: 120 } }, wires: [{ from: "lens", to: "srv", tone: "bad" }, { from: "srv", to: "sir", tone: "bad" }] },
    ],
  },
};
