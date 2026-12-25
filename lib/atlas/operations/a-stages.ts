import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 7, rooms ecrans and pieges, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "operations-a", name, title });

/** Six computers in two rows, for what spreads by itself. */
const PARK = Array.from({ length: 6 }, (_, i) => thing(`m${i}`, "laptop", [105, 175, 330][i % 3], i < 3 ? 118 : FLOOR, { size: 0.85 }));
const park = (ids: number[], state: string | undefined): Record<string, Look> => Object.fromEntries(ids.map((i) => [`m${i}`, { state }]));

export const PICTURES: Record<string, Illustration> = {
  "journaux-centralises": widget("horloge", "Déréglez une seule horloge"),
  siem: widget("correlation", "Réglez une règle, trouvez les trois attaques"),
  "filtrage-sortant": widget("sorties", "Posez des contrôles, comptez les sorties ouvertes"),
  "renseignement-menaces": widget("pyramide", "Choisissez quoi surveiller, laissez-le revenir"),
  "comportement-ueba": widget("reference", "Apprenez une habitude, puis trompez-la"),
  "ids-ips": widget("taux-de-base", "Comptez les vraies et les fausses alertes"),

  "edr-xdr": { kind: "stage", cases: [
    { name: "Un poste, vu de l’intérieur", lesson: "EDR : on coupe le réseau du poste, pas son courant.",
      items: [person("idriss", "idriss", 40), thing("d", "desk", 125, FLOOR, { label: "Poste d’Idriss" }), thing("pc", "laptop", 125, 163), thing("m", "envelope", 125, 66, { label: "Facture" }), thing("c", "code", 215, 62, { hidden: true, state: "bad", label: "Script" }), thing("w", "wall", 192, FLOOR, { hidden: true }), thing("x", "server", 350, FLOOR, { label: "Inconnu" }), thing("s", "screen", 345, 85, { label: "Console" }), person("oumar", "oumar", 430, { flip: true })],
      frames: [
        { title: "Un document s’ouvre", text: "Idriss ouvre une facture reçue par courriel. L’agent installé sur le poste note le programme, l’heure et l’utilisateur.", set: { idriss: { say: "Encore une facture" } }, wires: [{ from: "pc", to: "s" }] },
        { title: "Le document lance un programme", text: "Un traitement de texte qui ouvre un interpréteur de commandes : ce lien de parenté est étrange, même si chacun est connu.", set: { m: { state: "bad" }, c: { hidden: false } }, wires: [{ from: "pc", to: "c", tone: "bad" }] },
        { title: "Il appelle dehors", text: "Le programme contacte une adresse que personne ne connaît dans la maison. La console relie les trois faits et sonne.", set: { pc: { state: "bad" }, s: { state: "bad" }, x: { state: "bad" } }, wires: [{ from: "c", to: "x", tone: "bad" }, { from: "pc", to: "s" }] },
        { title: "Oumar isole le poste", text: "Oumar limite les connexions du poste et maintient le canal de gestion. Il garde le poste allumé pour permettre la collecte d’éléments encore présents en mémoire.", set: { w: { hidden: false }, c: gone, x: { state: undefined }, oumar: { x: 290, say: "Isolé" } }, wires: [{ from: "s", to: "pc", tone: "ok" }] },
      ] },
    { name: "La machine sans agent", lesson: "NDR : ce qui ne peut pas porter d’agent se surveille par le réseau.",
      items: [thing("cam", "camera", 80, 95, { state: "on", label: "Caméra" }), thing("pc", "laptop", 80, FLOOR, { label: "Poste" }), thing("a", "shield", 80, 158, { size: 0.6 }), thing("b", "bug", 128, 100, { hidden: true, size: 0.8 }), thing("n", "screen", 246, 64, { label: "Sonde réseau" }), thing("s", "server", 290, FLOOR, { label: "Dossiers" }), thing("w", "wall", 150, 160, { hidden: true, size: 0.8 }), person("oumar", "oumar", 362, { flip: true })],
      frames: [
        { title: "Un agent ici, rien là", text: "Le poste porte un agent. La caméra n’en accepte pas : c’est un petit appareil fermé.", set: { oumar: { say: "Et la caméra ?" } }, wires: [{ from: "pc", to: "n" }] },
        { title: "L’intrus choisit la caméra", text: "Son mot de passe d’usine n’avait pas changé. L’EDR ne dit rien : il n’est pas installé dessus.", set: { b: { hidden: false } } },
        { title: "Elle parle au serveur de dossiers", text: "Une caméra n’a aucune raison de lire des dossiers. La sonde connaît les conversations habituelles et voit celle-ci.", set: { n: { state: "bad" }, s: { state: "bad" }, oumar: { say: "Depuis quand ?" } }, wires: [{ from: "cam", to: "s", tone: "bad" }] },
        { title: "Le réseau la met à part", text: "Faute d’agent, on agit ailleurs : le commutateur coupe son accès. Elle ira ensuite dans un réseau réservé aux objets.", set: { w: { hidden: false }, s: { state: undefined }, n: { state: "ok" } } },
      ] },
    { name: "Trois indices, un incident", lesson: "XDR : relier d’abord, puis agir partout à la fois.",
      items: [thing("m", "envelope", 70, 62, { label: "Courriel" }), thing("pc", "laptop", 70, 128, { label: "Poste" }), thing("c", "account", 70, 196, { state: "try", label: "Compte" }), thing("f", "folder", 215, 150, { hidden: true, label: "Un seul incident" }), person("oumar", "oumar", 335, { flip: true }), thing("j", "sheet", 215, 92, { hidden: true, state: "3", size: 0.8 })],
      frames: [
        { title: "Trois alertes, trois écrans", text: "Un lien douteux dans un courriel, un programme rare sur un poste, une connexion à une heure étrange. Chacune semble mineure.", set: { oumar: { say: "Rien de bien grave" } } },
        { title: "C’est la même personne", text: "Le courriel, le poste et le compte appartiennent à Idriss. L’outil rapproche les trois et ouvre un seul dossier.", set: { m: { state: "bad" }, pc: { state: "bad" }, c: { state: "bad" }, f: { hidden: false } }, wires: [{ from: "m", to: "f", tone: "bad" }, { from: "pc", to: "f", tone: "bad" }, { from: "c", to: "f", tone: "bad" }] },
        { title: "L’histoire se lit d’un trait", text: "9 h 02, le lien. 9 h 05, le programme. 23 h 40, le compte servi par quelqu’un d’autre. Oumar comprend en une minute.", set: { j: { hidden: false }, oumar: { x: 302, say: "Tout se tient" } } },
        { title: "Trois gestes, une décision", text: "Le scénario coordonne trois protections après la décision. L’équipe retire le message, limite les connexions du poste et suspend le compte concerné. Elle doit encore vérifier les résultats.", set: { m: { state: "off" }, pc: { state: "off" }, c: { state: "off" }, f: { state: "open" }, oumar: { state: "point" } }, wires: [{ from: "f", to: "m", tone: "ok" }, { from: "f", to: "pc", tone: "ok" }, { from: "f", to: "c", tone: "ok" }] },
      ] },
  ] },

  "pots-de-miel": { kind: "stage", cases: [
    { name: "Le leurre attend", lesson: "Personne n’a de raison d’y aller : une seule visite suffit à alerter.",
      items: [person("awa", "awa", 45), thing("r", "server", 140, FLOOR, { label: "Dossiers" }), thing("f", "server", 255, FLOOR, { hidden: true, label: "Leurre" }), person("thief", "thief", -40), person("oumar", "oumar", 340, { flip: true }), thing("a", "siren", 226, 82, { hidden: true, state: "on" }), thing("k", "clock", 100, 62, { hidden: true, state: "3", label: "La nuit" })],
      frames: [
        { title: "Oumar pose un faux serveur", text: "Il ressemble aux autres et ne contient rien de vrai. Personne ne reçoit son adresse.", set: { f: { hidden: false }, oumar: { x: 310, say: "Ici, rien de vrai" } } },
        { title: "La journée passe", text: "Awa travaille avec le vrai serveur. Le leurre reste silencieux, et c’est normal.", set: { oumar: { x: 355 }, awa: { say: "Bonjour, dossiers" } }, wires: [{ from: "awa", to: "r", tone: "ok" }] },
        { title: "Quelqu’un essaie les portes", text: "La nuit, un intrus déjà entré cherche ce qui répond. Le leurre répond avec plaisir.", set: { awa: { x: -40 }, k: { hidden: false }, thief: { x: 198, say: "Et celui-là ?" } }, wires: [{ from: "thief", to: "f", tone: "bad" }] },
        { title: "Une visite, une alerte", text: "Aucun employé ne passe par là. Oumar n’a pas à trier : il sait que quelqu’un fouille, et d’où il vient.", set: { a: { hidden: false }, f: { state: "bad" }, oumar: { x: 320, say: "Il est déjà ici" } }, wires: [{ from: "f", to: "oumar", tone: "ok" }] },
      ] },
    { name: "On pousse quelqu’un", lesson: "Sans nous, il n’aurait rien fait : c’est de la provocation (entrapment).",
      items: [person("oumar", "oumar", 50), person("idriss", "idriss", 170), thing("s", "server", 285, FLOOR, { label: "Dossiers" }), thing("f", "folder", 285, 108, { label: "Protégé" }), person("juge", "auditor", 430, { flip: true })],
      frames: [
        { title: "Idriss fait ses comptes", text: "Il n’a jamais ouvert ce dossier. Il ne sait même pas qu’il existe.", set: { idriss: { say: "Clôture du mois" } } },
        { title: "On vient le presser", text: "Pour le tester, on lui demande de copier le dossier, vite, en disant que tout le monde le fait.", set: { oumar: { x: 110, state: "point", say: "Copie-le, vite !" } }, wires: [{ from: "oumar", to: "idriss", tone: "bad" }] },
        { title: "Il finit par céder", text: "Idriss copie le dossier. L’idée, l’urgence et l’occasion sont venues de nous.", set: { oumar: { state: undefined }, idriss: { x: 225 }, f: { x: 225, y: 98, state: "bad" }, s: { state: "bad" } }, wires: [{ from: "s", to: "f", tone: "bad" }] },
        { title: "Une seule question suffit", text: "La personne aurait-elle agi sans vous ? Non. La preuve peut tomber, et la confiance est perdue.", set: { juge: { x: 355, say: "Sans vous ?" }, idriss: { x: 190 }, f: { x: 256, y: 108, state: undefined }, s: { state: undefined } } },
      ] },
    { name: "Le leurre est pris", lesson: "Un leurre se tient à part, avec des sorties limitées.",
      items: [person("thief", "thief", 45), thing("f", "server", 140, FLOOR, { label: "Leurre" }), thing("w", "wall", 215, FLOOR, { hidden: true }), thing("r", "server", 300, FLOOR, { label: "Dossiers" }), thing("k", "key", 140, 115, { state: "glow", label: "Mot de passe" }), person("oumar", "oumar", 365, { flip: true })],
      frames: [
        { title: "Un leurre mal installé", text: "Il partage le réseau des vrais serveurs, et le même mot de passe d’administration.", set: { thief: { say: "Tiens ?" } }, wires: [{ from: "thief", to: "f", tone: "bad" }] },
        { title: "Il devient un tremplin", text: "L’intrus lit le mot de passe dans le leurre, et l’essaie à côté. Il marche.", set: { f: { state: "bad" }, k: { x: 235, y: 125, state: "bad" }, r: { state: "bad" } }, wires: [{ from: "f", to: "r", tone: "bad" }] },
        { title: "On recommence, mieux", text: "Réseau séparé, sorties limitées, aucun secret partagé, une surveillance placée en dehors.", set: { k: gone, f: { state: undefined }, r: { state: undefined }, w: { hidden: false }, thief: { x: -40 }, oumar: { say: "Chacun chez soi" } } },
        { title: "Pris, il ne mène nulle part", text: "L’intrus s’y installe. Il montre ses outils et ne peut pas aller plus loin.", set: { thief: { x: 70, say: "Et après ?" }, f: { state: "bad" } }, wires: [{ from: "thief", to: "f", tone: "bad" }, { from: "f", to: "w", tone: "bad" }] },
      ] },
  ] },

  "bac-a-sable": { kind: "stage", cases: [
    { name: "Le fichier se dévoile", lesson: "On juge sur ce qu’il fait, dans un lieu qui ne craint rien.",
      items: [thing("e", "envelope", 107, 180), thing("m", "server", 50, FLOOR, { label: "Messagerie" }), thing("r", "mantrap", 190, FLOOR, { label: "Bac à sable" }), thing("pc", "laptop", 190, FLOOR), thing("b", "bug", 168, 160, { hidden: true, size: 0.8 }), thing("s", "sheet", 275, FLOOR, { hidden: true, state: "4", label: "Ses gestes" }), person("awa", "awa", 350, { flip: true })],
      frames: [
        { title: "Un fichier que personne ne connaît", text: "La messagerie n’a aucune signature pour lui. Elle le retient au lieu de deviner.", set: { m: { say: "Jamais vu" } } },
        { title: "On l’ouvre derrière la vitre", text: "Une machine virtuelle jetable, coupée du réseau de la maison. Le fichier s’ouvre comme chez Awa.", set: { e: { x: 143, y: 150 }, r: { state: "in" } }, wires: [{ from: "m", to: "pc" }] },
        { title: "Il montre ce qu’il sait faire", text: "Il lance un programme, s’inscrit au démarrage, appelle une adresse. Tout est noté.", set: { e: gone, r: { state: undefined }, pc: { state: "bad" }, b: { hidden: false }, s: { hidden: false } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
        { title: "Awa reçoit le message seul", text: "La pièce jointe est retirée. La machine virtuelle est détruite et repart d’une image propre.", set: { e: { hidden: false, x: 318, y: 150, state: "ok" }, b: gone, pc: { state: undefined }, awa: { state: "hold", say: "Et la facture ?" } } },
      ] },
    { name: "Le fichier se tait", lesson: "« Rien vu » n’est pas « rien à voir ».",
      items: [thing("r", "mantrap", 95, FLOOR, { label: "Bac à sable" }), thing("pc", "laptop", 95, FLOOR), thing("b", "bug", 95, 160, { state: "off" }), thing("k", "clock", 210, 64, { state: "3", label: "3 minutes" }), person("oumar", "oumar", 215, { flip: true }), thing("d", "desk", 320, FLOOR, { label: "Poste d’Awa" }), thing("p2", "laptop", 320, 163), person("awa", "awa", 430, { flip: true })],
      frames: [
        { title: "Il regarde autour de lui", text: "La souris ne bouge pas. Aucun document récent. Peu de mémoire. Ce n’est pas un vrai bureau.", set: { b: { say: "Un laboratoire ?" } } },
        { title: "Il attend", text: "Dix minutes de sommeil, alors que l’analyse en dure trois. Le rapport reste vide.", set: { k: { state: "6" }, oumar: { say: "Rien à signaler" } } },
        { title: "Le fichier est livré", text: "Verdict : aucun comportement suspect. Awa l’ouvre sur son poste.", set: { b: { x: 262, y: 175 }, awa: { x: 382 }, oumar: { x: 175 } } },
        { title: "Il se réveille", text: "Une souris qui bouge, des documents partout : cette fois, il agit. Il reste à l’EDR du poste à le voir.", set: { b: { state: undefined }, p2: { state: "bad" }, awa: { say: "Mes dossiers !" } }, wires: [{ from: "b", to: "p2", tone: "bad" }] },
      ] },
    { name: "Un décor plus crédible", lesson: "On ne bat pas l’évasion une fois pour toutes, on la rend chère.",
      items: [thing("r", "mantrap", 200, FLOOR, { label: "Bac à sable" }), thing("pc", "laptop", 200, FLOOR), thing("b", "bug", 200, 160, { state: "off" }), thing("h", "robot", 295, FLOOR, { hidden: true, label: "Faux utilisateur" }), thing("k", "clock", 315, 96, { state: "3", label: "Horloge" }), person("oumar", "oumar", 60), thing("s", "sheet", 365, 150, { hidden: true, state: "4" })],
      frames: [
        { title: "Oumar change le décor", text: "Des documents récents, un historique, assez de mémoire : la machine ressemble enfin à un bureau.", set: { oumar: { say: "Meublons un peu" }, pc: { state: "open" } } },
        { title: "Un faux utilisateur s’assied", text: "Il bouge la souris, ouvre une page, fait défiler le document.", set: { h: { hidden: false } }, wires: [{ from: "h", to: "pc" }] },
        { title: "On avance l’horloge", text: "Le programme demande dix minutes de sommeil. Le bac à sable les fait passer d’un coup.", set: { k: { state: "10" }, oumar: { say: "Dix minutes, déjà" } }, wires: [{ from: "k", to: "pc" }] },
        { title: "Il se croit chez Awa", text: "Il se dévoile, et le rapport se remplit. Le prochain cherchera un autre indice : la course continue.", set: { b: { state: undefined }, pc: { state: "bad" }, s: { hidden: false } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
      ] },
  ] },

  antimaliciel: { kind: "stage", cases: [
    { name: "Virus", lesson: "Un virus voyage dans un fichier, et attend qu’on l’ouvre.",
      items: [person("idriss", "idriss", 45), thing("f", "folder", 100, 160, { label: "Budget" }), thing("b", "bug", 100, 108, { size: 0.8 }), thing("p1", "laptop", 190, FLOOR, { label: "Idriss" }), person("awa", "awa", 360, { flip: true }), thing("p2", "laptop", 295, FLOOR, { label: "Awa" }), thing("f2", "folder", 230, 90, { hidden: true, state: "bad", size: 0.8 })],
      frames: [
        { title: "Il est accroché au fichier", text: "Le fichier Budget contient du code en plus. Tant que personne ne l’ouvre, rien ne se passe.", set: { b: { x: 118, y: 126 } } },
        { title: "Idriss l’ouvre", text: "Le code s’exécute avec les droits d’Idriss, et se recopie dans ses autres fichiers.", set: { idriss: { say: "Voyons ce budget" }, f: { x: 190, y: 155, state: "bad", label: undefined }, b: { x: 236, y: 195 }, p1: { state: "bad" } }, wires: [{ from: "f", to: "p1", tone: "bad" }] },
        { title: "Un fichier part, le virus aussi", text: "Idriss envoie un document à Awa. Le virus est du voyage, mais il a encore besoin d’elle.", set: { f2: { hidden: false, x: 272, y: 112 } }, wires: [{ from: "p1", to: "f2", tone: "bad" }] },
        { title: "On coupe la chaîne", text: "La messagerie analyse les pièces jointes et bloque les macros venues d’Internet. Le fichier n’atteint pas le poste d’Awa.", set: { f2: { state: undefined, x: 230, y: 74 }, awa: { say: "Bloqué, merci" } } },
      ] },
    { name: "Ver", lesson: "Un ver n’attend personne : on l’arrête par les correctifs et les cloisons.",
      items: [...PARK, thing("b", "bug", 40, 160), thing("w", "wall", 255, FLOOR, { hidden: true }), thing("w2", "wall", 255, 118, { hidden: true }), thing("s", "shield", 330, 165, { hidden: true, size: 0.5 })],
      frames: [
        { title: "Une machine a une faille ouverte", text: "Le ver l’atteint par le réseau. Personne n’a cliqué sur quoi que ce soit.", set: { b: { x: 62, y: 203 }, ...park([3], "bad") }, wires: [{ from: "b", to: "m3", tone: "bad" }] },
        { title: "Il cherche les voisines", text: "Il parcourt les adresses et entre partout où la même faille existe. En quelques minutes, un étage est pris.", set: park([0, 1, 4], "bad"), wires: [{ from: "m3", to: "m0", tone: "bad" }, { from: "m3", to: "m1", tone: "bad" }, { from: "m3", to: "m4", tone: "bad" }] },
        { title: "Une cloison le retient", text: "Le réseau est découpé. Le ver frappe au mur et ne trouve pas de passage.", set: { w: { hidden: false }, w2: { hidden: false } }, wires: [{ from: "m1", to: "w2", tone: "bad" }, { from: "m4", to: "w", tone: "bad" }] },
        { title: "De l’autre côté, on corrige", text: "Le correctif ferme la faille. On nettoie ensuite les postes pris, sans se presser de rouvrir le passage.", set: { s: { hidden: false }, ...park([2, 5], "open") } },
      ] },
    { name: "Cheval de Troie", lesson: "Il ne force pas la porte : on la lui ouvre.",
      items: [person("sena", "sena", 50), thing("g", "parcel", 330, 110, { label: "Utilitaire gratuit" }), thing("pc", "laptop", 140, FLOOR, { label: "Planning" }), thing("ok", "app", 150, 158, { hidden: true, state: "open", size: 0.8 }), thing("b", "bug", 200, FLOOR, { hidden: true }), person("thief", "thief", 430, { flip: true })],
      frames: [
        { title: "Un outil qui rend service", text: "Sena cherche à convertir un planning. Un site inconnu offre exactement cela.", set: { sena: { say: "Juste ce qu’il faut" } } },
        { title: "Elle l’installe elle-même", text: "Le programme convertit vraiment le planning. Rien n’éveille le soupçon.", set: { g: { x: 215, y: 135, label: undefined }, ok: { hidden: false }, pc: { state: "open" }, sena: { say: "Ça marche !" } }, wires: [{ from: "g", to: "pc" }] },
        { title: "Il ouvre aussi une autre porte", text: "En arrière-plan, il donne la main à quelqu’un d’autre. Il ne se recopie pas : il attend des ordres.", set: { g: { state: "bad" }, b: { hidden: false }, pc: { state: "bad" }, thief: { x: 340, say: "Merci, Sena" } }, wires: [{ from: "thief", to: "pc", tone: "bad" }] },
        { title: "La parade", text: "Les logiciels viennent d’un catalogue interne, et Sena n’a pas les droits d’installer le reste.", set: { g: { state: "ok" }, b: gone, pc: { state: undefined }, ok: { state: "open" }, thief: { x: 430 }, sena: { say: "Dans le catalogue ?" } } },
      ] },
    { name: "La liste d’invités", lesson: "La liste d’autorisation n’a pas besoin de connaître l’ennemi.",
      items: [thing("pc", "screen", 100, FLOOR, { state: "ok", label: "Borne d’accueil" }), thing("l", "book", 185, FLOOR, { state: "ok", label: "La liste" }), thing("a1", "app", 60, 85, { state: "open", size: 0.8 }), thing("a2", "app", 110, 85, { state: "open", size: 0.8 }), thing("a3", "app", 160, 85, { state: "open", size: 0.8 }), thing("x", "bug", 350, 150), thing("u", "parcel", 350, FLOOR, { hidden: true, label: "Mise à jour" }), person("oumar", "oumar", 275)],
      frames: [
        { title: "Trois logiciels, pas un de plus", text: "La borne n’a besoin de rien d’autre. Oumar écrit leurs noms sur la liste.", set: { oumar: { say: "Trois, c’est tout" } }, wires: [{ from: "l", to: "pc", tone: "ok" }] },
        { title: "Un programme inconnu arrive", text: "Aucun antivirus ne l’a jamais vu. Une liste de blocage le laisserait passer.", set: { x: { x: 235, y: 110 }, oumar: { x: 320 } } },
        { title: "Il n’est pas invité", text: "Son nom n’est pas sur la liste : il ne démarre pas. Personne n’a eu besoin de savoir ce qu’il était.", set: { x: { state: "off" }, l: { say: "Pas invité" } }, wires: [{ from: "x", to: "l", tone: "bad" }] },
        { title: "Le prix à payer", text: "Une mise à jour change un logiciel : il faut mettre la liste à jour aussi, sinon la borne s’arrête.", set: { x: gone, a3: { state: "off" }, u: { hidden: false, x: 250 }, oumar: { say: "J’ajoute sa signature" } } },
      ] },
  ] },

  "services-surveillance": { kind: "stage", cases: [
    { name: "Rien n’est prévu", lesson: "Voir sans avoir le droit d’agir, c’est regarder brûler.",
      items: [thing("s", "screen", 150, 64), person("p", "visitor", 60, { label: "Prestataire" }), thing("k", "clock", 260, 62, { state: "3", label: "2 h 40" }), thing("t", "phone", 185, FLOOR, { label: "N° de jour" }), thing("d", "server", 275, FLOOR, { label: "Dossiers" }), thing("b", "bug", 327, FLOOR, { size: 0.9 }), person("nadege", "nadege", 430, { flip: true })],
      frames: [
        { title: "Le prestataire voit l’intrus", text: "À 2 h 40, un compte d’administration s’ouvre depuis un endroit inattendu. L’alerte est juste, et vite lue.", set: { s: { state: "bad" }, p: { say: "C’est une attaque" } }, wires: [{ from: "d", to: "s", tone: "bad" }] },
        { title: "Il appelle dans le vide", text: "Le contrat donne un numéro de bureau. Personne ne répond avant huit heures.", set: { t: { state: "ring" }, p: { x: 105, say: "Répondez…" } } },
        { title: "Il n’a pas le droit de couper", text: "Isoler le serveur ? Rien ne le permet. Il regarde donc, et il note.", set: { b: { x: 315, y: 150 }, d: { state: "bad" }, k: { state: "6", label: "5 h 50" }, t: { state: undefined } } },
        { title: "Au matin, Nadège répond de tout", text: "Les adhérents et l’autorité s’adressent à la mutuelle. Le prestataire a respecté son contrat : il avait prévenu.", set: { k: { state: "8", label: "8 h 00" }, nadege: { x: 372, say: "Pourquoi si tard ?" } } },
      ] },
    { name: "Tout est écrit d’avance", lesson: "On délègue des gestes précis, avec leurs limites. Le reste remonte.",
      items: [thing("s", "screen", 150, 64), person("p", "visitor", 75, { label: "Prestataire" }), thing("k", "clock", 260, 62, { state: "3", label: "2 h 40" }), thing("c", "seal", 155, FLOOR, { state: "ok", label: "Contrat" }), thing("d", "server", 335, FLOOR, { label: "Dossiers" }), thing("b", "bug", 285, FLOOR, { size: 0.9 }), thing("w", "wall", 288, FLOOR, { hidden: true, size: 0.9 }), person("oumar", "oumar", -40), person("nadege", "nadege", 430, { flip: true })],
      frames: [
        { title: "La même alerte", text: "Même heure, même intrus. Mais le contrat dit qui appeler, et ce qui peut être fait sans demander.", set: { s: { state: "bad" }, p: { say: "Alerte critique" } }, wires: [{ from: "d", to: "s", tone: "bad" }] },
        { title: "Oumar décroche", text: "Un numéro d’astreinte, une réponse en quelques minutes. Les faits, la gravité, une proposition.", set: { oumar: { x: 215, say: "Isolez-le" }, k: { state: "3", label: "2 h 52" } }, wires: [{ from: "p", to: "oumar", tone: "ok" }] },
        { title: "Le serveur est isolé", text: "Le prestataire agit avec un compte à son nom, par la porte que la maison a ouverte. Tout est noté chez nous.", set: { b: { x: 335, y: 134 }, w: { hidden: false }, p: { say: "C’est fait" } }, wires: [{ from: "s", to: "w", tone: "ok" }] },
        { title: "Nadège décide de la suite", text: "Prévenir l’autorité, informer les adhérents, rouvrir : aucune ligne du contrat ne confie cela à un tiers.", set: { nadege: { x: 380 }, d: { x: 325 }, b: { x: 325 }, w: { x: 270 }, oumar: { x: 200, say: "À vous de décider" }, k: { state: "4", label: "3 h 30" } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "journaux-centralises": {
    items: [person("oumar", "oumar", 35), thing("v", "router", 125, 75, { label: "VPN" }), thing("a", "app", 125, 140, { label: "Paie", state: "open" }), thing("p", "laptop", 125, FLOOR, { label: "Poste" }), thing("q", "sheet", 242, FLOOR, { hidden: true, state: "2", label: "À noter" }), thing("k", "clock", 268, 150, { hidden: true, state: "10", label: "Même heure" }), thing("c", "disk", 330, FLOOR, { label: "Collecteur" }), person("thief", "thief", -40),
      thing("e1", "envelope", 165, 70, { hidden: true, state: "lock", size: 0.7 }), thing("e2", "envelope", 165, 135, { hidden: true, state: "lock", size: 0.7 }), thing("e3", "envelope", 165, 195, { hidden: true, state: "lock", size: 0.7 }), thing("b1", "block", 235, 110, { hidden: true, state: "ok", label: "Qui" }), thing("b2", "block", 235, 156, { hidden: true, state: "ok", label: "Quoi" }), thing("b3", "block", 235, FLOOR, { hidden: true, state: "ok", label: "Quand" }), thing("l", "padlock", 330, 143, { hidden: true }), person("paul", "admin", 430, { flip: true }), thing("t", "tape", 255, FLOOR, { hidden: true, label: "Archive" }), thing("x", "shredder", 330, FLOOR, { hidden: true, state: "on", label: "Après un an" })],
    frames: [
      { set: { q: { hidden: false, say: "Quelles questions ?" } } },
      { set: { q: gone, k: { hidden: false } }, wires: [{ from: "k", to: "v", tone: "ok" }, { from: "k", to: "a", tone: "ok" }, { from: "k", to: "p", tone: "ok" }] },
      { set: { k: gone, e1: { hidden: false, x: 235 }, e2: { hidden: false, x: 255 }, e3: { hidden: false, x: 235 }, p: { state: "bad" }, oumar: { x: -40 }, thief: { x: 45, say: "J’efface" } }, wires: [{ from: "v", to: "c", tone: "ok" }, { from: "a", to: "c", tone: "ok" }, { from: "p", to: "c", tone: "ok" }] },
      { set: { thief: { x: -40 }, oumar: { x: 35 }, p: { state: undefined }, e1: gone, e2: gone, e3: gone, b1: { hidden: false }, b2: { hidden: false }, b3: { hidden: false }, c: { state: "ok" } }, wires: [{ from: "b1", to: "c", tone: "ok" }, { from: "b2", to: "c", tone: "ok" }, { from: "b3", to: "c", tone: "ok" }] },
      { set: { b1: gone, b2: gone, b3: gone, l: { hidden: false, x: 270 }, c: { x: 270 }, paul: { x: 365, say: "J’ajoute" } } },
      { set: { l: gone, paul: { x: 430 }, c: { x: 200 }, x: { hidden: false }, t: { hidden: false, x: 262, say: "Six mois à un an" } }, wires: [{ from: "c", to: "t", tone: "ok" }, { from: "t", to: "x" }] },
    ],
  },

  soar: {
    items: [thing("a", "siren", 55, 105, { state: "on" }), thing("e1", "envelope", 105, 62, { state: "bad", size: 0.8 }), thing("e2", "envelope", 145, 62, { state: "bad", size: 0.8 }), thing("e3", "envelope", 185, 62, { state: "bad", size: 0.8 }), thing("r", "robot", 60, FLOOR), thing("f", "folder", 150, FLOOR, { label: "Dossier" }), thing("i", "book", 130, 125, { hidden: true, label: "Inventaire" }), thing("l", "lens", 322, 125, { hidden: true, label: "Réputation" }), thing("w", "wall", 290, FLOOR, { hidden: true }), thing("pc", "laptop", 350, FLOOR, { state: "bad", label: "Poste" }), person("oumar", "oumar", -40), thing("j", "sheet", 150, 142, { hidden: true, state: "4", label: "Compte rendu" })],
    frames: [
      { wires: [{ from: "a", to: "f", tone: "bad" }] },
      { set: { a: gone, r: { x: 225 }, i: { hidden: false }, l: { hidden: false } }, wires: [{ from: "r", to: "i" }, { from: "r", to: "l" }, { from: "r", to: "pc" }] },
      { set: { i: gone, l: gone, e1: { x: 135, y: 140 }, e2: { x: 160, y: 118 }, e3: { x: 135, y: 96 }, r: { x: 215, say: "Un seul cas" } } },
      { set: { e1: gone, e2: gone, e3: gone, oumar: { x: 60 }, r: { x: 235, say: "Je coupe ce poste ?" } } },
      { set: { oumar: { say: "Oui" }, w: { hidden: false }, pc: { label: "Poste isolé" } }, wires: [{ from: "r", to: "w", tone: "ok" }] },
      { set: { j: { hidden: false }, f: { state: "open" }, r: { x: 215 } }, wires: [{ from: "r", to: "f", tone: "ok" }] },
    ],
  },

  "renseignement-menaces": {
    items: [person("thief", "thief", 40), thing("l", "lens", 95, 176, { hidden: true }), thing("e", "envelope", 140, 165, { hidden: true, label: "Facture" }), thing("b", "bug", 140, 115, { hidden: true, size: 0.8 }), person("idriss", "idriss", 210), thing("d", "desk", 285, FLOOR), thing("pc", "laptop", 285, 163), thing("s", "server", 365, FLOOR, { label: "Dossiers" }), thing("c", "server", 110, FLOOR, { hidden: true, label: "Commande", size: 0.9 }), thing("f", "folder", 365, 114, { label: "Santé", size: 0.9 })],
    frames: [
      { set: { l: { hidden: false }, thief: { say: "Qui travaille là ?" } }, wires: [{ from: "l", to: "idriss" }] },
      { set: { l: gone, e: { hidden: false }, b: { hidden: false, y: 78 }, thief: { say: "Sur mesure" } }, wires: [{ from: "b", to: "e", tone: "bad" }] },
      { set: { b: gone, e: { x: 165, y: 150, label: undefined } }, wires: [{ from: "thief", to: "e", tone: "bad" }] },
      { set: { idriss: { say: "Une facture ?" }, e: { x: 247, y: 146, state: "bad" }, pc: { state: "bad" } }, wires: [{ from: "e", to: "pc", tone: "bad" }] },
      { set: { e: gone, b: { hidden: false, x: 285, y: 122, say: "Je reste ici" } } },
      { set: { idriss: { x: -40 }, c: { hidden: false, state: "bad" } }, wires: [{ from: "pc", to: "c", tone: "bad" }] },
      { set: { s: { state: "bad" }, f: { x: 190, y: 118, state: "bad" }, thief: { say: "Tout est là" } }, wires: [{ from: "s", to: "pc", tone: "bad" }, { from: "pc", to: "c", tone: "bad" }] },
    ],
  },

  "ids-ips": {
    items: [thing("n", "cloud", 52, 120, { label: "Internet", size: 0.8 }), thing("sw", "router", 190, FLOOR, { label: "Commutateur" }), thing("ids", "screen", 190, 95, { label: "IDS" }), thing("c", "block", 190, 150, { size: 0.6, state: "ok" }), thing("g", "block", 100, FLOOR, { state: "ok" }), thing("b", "bug", 100, FLOOR, { hidden: true, size: 0.9 }), thing("a", "siren", 262, 90, { hidden: true, state: "on" }), thing("w", "wall", 200, FLOOR, { hidden: true, state: "open", label: "IPS" }), thing("e", "envelope", 105, FLOOR, { hidden: true, label: "Vrai dossier" }), thing("s", "server", 350, FLOOR, { label: "Serveur" }), person("awa", "awa", -40)],
    frames: [
      { set: { g: { x: 280 } }, wires: [{ from: "sw", to: "ids" }, { from: "sw", to: "s", tone: "ok" }] },
      { set: { g: gone, b: { hidden: false, x: 295 }, c: { state: "bad" }, a: { hidden: false }, s: { state: "bad" }, ids: { state: "bad", say: "Attaque !" } }, wires: [{ from: "sw", to: "ids", tone: "bad" }] },
      { set: { b: gone, c: gone, a: gone, s: { state: undefined }, ids: { state: "off", label: "IDS en panne" }, g: { hidden: false, x: 280 } }, wires: [{ from: "sw", to: "s", tone: "ok" }] },
      { set: { ids: gone, sw: gone, w: { hidden: false, say: "Un instant" }, g: { x: 130 } }, wires: [{ from: "g", to: "w" }] },
      { set: { g: { x: 285 }, b: { hidden: false, x: 135 }, w: { state: undefined, say: "Celui-là, non" } }, wires: [{ from: "b", to: "w", tone: "bad" }] },
      { set: { g: gone, b: gone, awa: { x: 45, say: "Mon envoi !" }, n: gone, e: { hidden: false, x: 135 } }, wires: [{ from: "e", to: "w", tone: "bad" }] },
      { set: { awa: { x: -40 }, n: { hidden: false }, b: { hidden: false, x: 60 }, e: { x: 120 }, w: { state: "off", label: "En panne", say: "Ouvert ou fermé ?" } } },
    ],
  },
};
