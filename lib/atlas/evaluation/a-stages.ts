import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 6, rooms programme, essais and relecture, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };

export const PICTURES: Record<string, Illustration> = {
  "perimetre-test": { kind: "widget", floor: "evaluation-a", name: "perimetre", title: "Cochez les cibles, voyez qui doit dire oui" },
  "analyse-vulnerabilites": { kind: "widget", floor: "evaluation-a", name: "alarmes", title: "Réglez le scanner, comptez ses erreurs" },
  "revue-journaux": { kind: "widget", floor: "evaluation-a", name: "journal", title: "Remettez la nuit dans l’ordre" },
  "transactions-synthetiques": { kind: "widget", floor: "evaluation-a", name: "robot", title: "Choisissez une panne, voyez qui la remarque" },
  "couverture-tests": { kind: "widget", floor: "evaluation-a", name: "couverture", title: "Cochez des essais, colorez le programme" },
  "tests-interfaces": { kind: "widget", floor: "evaluation-a", name: "portes", title: "Placez les contrôles, essayez les quatre portes" },

  "strategie-evaluation": { kind: "stage", cases: [
    { name: "Le test", lesson: "Une question étroite, une réponse nette.",
      items: [person("samuel", "samuel", 105), thing("p", "door", 300, FLOOR, { label: "Salle des serveurs" }), thing("c", "card", 133, 166, { state: "bad" }), thing("s", "sheet", 40, FLOOR, { label: "Résultat", state: "0" })],
      frames: [
        { title: "Un résultat attendu, écrit d’abord", text: "« Un badge périmé n’ouvre pas cette porte. » Sans cette phrase, on ne saurait pas dire si le test est réussi.", set: { samuel: { say: "Badge périmé" } } },
        { title: "On essaie", text: "Samuel présente le badge périmé, prêté pour l’occasion. L’essai prend dix secondes.", set: { samuel: { x: 238 }, c: { x: 266, y: 166 }, p: { state: "no" } } },
        { title: "Réussi, et noté", text: "La porte reste fermée. Date, badge utilisé, résultat : le test pourra être refait à l’identique.", set: { samuel: { x: 90, flip: true, say: "Réussi" }, c: gone, p: { state: undefined }, s: { state: "3" } } },
      ] },
    { name: "L’évaluation", lesson: "On regarde l’ensemble, et l’on juge selon le risque.",
      items: [person("samuel", "samuel", 35), thing("p", "door", 110, FLOOR, { label: "Porte" }), thing("s", "server", 185, FLOOR, { label: "Serveur" }), thing("a", "account", 260, FLOOR, { label: "Ancien compte" }), thing("g", "gauge", 158, 106, { state: "80", label: "Risque", hidden: true }), person("nadege", "nadege", 430, { flip: true })],
      frames: [
        { title: "La porte est bonne. Et le reste ?", text: "Quelqu’un qui veut les dossiers ne passera pas forcément par la porte. Samuel élargit la question.", set: { samuel: { say: "Et derrière ?" } } },
        { title: "Il rapproche plusieurs faits", text: "Porte : bien. Serveur : à jour. Mais un compte d’un ancien salarié ouvre encore les dossiers depuis Internet.", set: { a: { state: "bad" } }, wires: [{ from: "a", to: "s", tone: "bad" }] },
        { title: "Il juge selon le risque", text: "Ce compte pèse plus lourd que toutes les portes. Une évaluation classe, elle ne fait pas que compter.", set: { g: { hidden: false } }, wires: [{ from: "a", to: "g", tone: "bad" }] },
        { title: "Il conseille celle qui décide", text: "Fermer ce compte aujourd’hui, revoir la procédure de départ ce mois-ci. Nadège choisit et donne les moyens.", set: { nadege: { x: 345, say: "On commence par là" }, g: { state: "25" }, a: { state: "off" } } },
      ] },
    { name: "L’audit", lesson: "Une règle, des preuves, un regard extérieur, un rapport.",
      items: [person("aud", "auditor", 45), thing("r", "book", 105, FLOOR, { label: "La règle" }), thing("f1", "folder", 192, FLOOR), thing("f2", "folder", 247, FLOOR), thing("f3", "folder", 302, FLOOR), thing("s", "sheet", 235, FLOOR, { hidden: true, state: "3", label: "Rapport" }), person("cli", "member", 430, { flip: true })],
      frames: [
        { title: "La règle vient en premier", text: "« Tout compte est fermé dans les 24 heures après un départ. » L’auditrice ne l’a pas écrite, et n’a jamais géré ces comptes.", set: { aud: { say: "Que dit la règle ?" } } },
        { title: "Des dossiers tirés au sort", text: "Elle choisit elle-même l’échantillon. Pas les dossiers que l’on aimerait lui montrer.", set: { aud: { x: 145 }, f1: { state: "open" }, f3: { state: "open" }, f2: { state: "open" } } },
        { title: "Un écart s’écrit tel quel", text: "Un compte est resté ouvert neuf jours. Elle note le fait et la preuve. Elle ne corrige pas : ce serait juger ensuite son propre travail.", set: { f1: { state: undefined }, f3: { state: undefined }, f2: { state: "bad" }, aud: { x: 145, say: "Neuf jours" } } },
        { title: "Quelqu’un d’autre peut s’y fier", text: "Le client n’a rien vérifié lui-même. Il s’appuie sur la méthode, les preuves et l’indépendance.", set: { f1: gone, f2: gone, f3: gone, s: { hidden: false }, cli: { x: 330, say: "Je peux m’y fier" } } },
      ] },
  ] },

  "equipes-couleurs": { kind: "stage", cases: [
    { name: "Chacun de son côté", lesson: "Un rapport tardif ne règle pas une alerte.",
      items: [person("r", "thief", 40, { label: "Rouge" }), thing("s", "server", 185, FLOOR, { label: "Dossier fictif" }), thing("e", "screen", 262, FLOOR, { label: "Alertes" }), person("b", "oumar", 345, { flip: true, label: "Bleu" }), thing("d", "sheet", 95, FLOOR, { hidden: true, state: "4", label: "Rapport" })],
      frames: [
        { title: "L’équipe rouge atteint son but", text: "Trois jours de patience, puis le dossier fictif s’ouvre. Elle a l’accord écrit et n’a rien abîmé.", set: { r: { x: 118 } }, wires: [{ from: "r", to: "s", tone: "bad" }] },
        { title: "La veille n’a rien vu", text: "Aucune ligne rouge sur l’écran. Pour Oumar, la semaine a été calme.", set: { e: { state: "ok" }, b: { say: "Semaine calme" } } },
        { title: "Le rapport arrive un mois plus tard", text: "Quarante pages, sans l’heure des gestes. Les journaux de ces jours-là ne sont déjà plus en ligne.", set: { r: { x: 40 }, d: { hidden: false }, b: { say: "C’était quand ?" } } },
        { title: "L’an prochain, le même passage", text: "Personne n’a pu régler la bonne alerte. L’exercice a coûté cher, et la défense est au même point.", set: { d: gone, r: { x: 118 } }, wires: [{ from: "r", to: "s", tone: "bad" }] },
      ] },
    { name: "Ensemble, en violet", lesson: "Rejouer, chercher, régler, rejouer.",
      items: [person("r", "thief", 40, { label: "Rouge" }), thing("s", "server", 118, FLOOR, { label: "Cible" }), thing("e", "screen", 205, FLOOR, { label: "Alertes" }), person("b", "oumar", 285, { flip: true, label: "Bleu" }), person("w", "samuel", 355, { flip: true, label: "Blanc" }), thing("a", "siren", 200, 118)],
      frames: [
        { title: "Un geste, une heure", text: "L’équipe rouge refait une seule étape, devant tout le monde. Samuel note l’heure exacte.", set: { r: { x: 78 }, w: { say: "14 h 05" } }, wires: [{ from: "r", to: "s", tone: "bad" }] },
        { title: "La trace existait", text: "Avec l’heure, Oumar la retrouve en deux minutes. Le journal l’avait notée, aucune règle ne la regardait.", set: { e: { state: "bad" }, b: { say: "La voilà" } }, wires: [{ from: "s", to: "e" }] },
        { title: "La règle est écrite sur place", text: "Trop large, elle sonnerait toute la journée. L’équipe rouge aide à trouver ce qui distingue le geste du travail normal.", set: { e: { state: undefined }, r: { x: 40 }, b: { say: "Comme ceci" } } },
        { title: "On rejoue : elle sonne", text: "Même geste, même outil. Cette fois, l’alerte part en une minute. Samuel garde la preuve et la liste de ce qui reste.", set: { r: { x: 78 }, e: { state: "bad" }, a: { state: "on" }, b: { say: "Elle sonne" } }, wires: [{ from: "r", to: "s", tone: "bad" }, { from: "e", to: "a", tone: "ok" }] },
      ] },
  ] },

  "cas-abus": { kind: "stage", cases: [
    { name: "La facture envoyée deux fois", lesson: "On compare ce que dit la facture, pas le fichier.",
      items: [person("m", "member", 35), thing("t1", "ticket", 105, FLOOR, { label: "Photo" }), thing("t2", "ticket", 105, 140, { hidden: true, label: "PDF" }), thing("s", "server", 205, FLOOR, { label: "Remboursements" }), thing("c1", "coins", 290, FLOOR, { hidden: true }), thing("c2", "coins", 290, 150, { hidden: true }), person("i", "idriss", 350, { flip: true })],
      frames: [
        { title: "Le cas d’usage marche", text: "Une facture, un remboursement. Le test de la fonction est réussi, et tout le monde est content.", set: { c1: { hidden: false } }, wires: [{ from: "t1", to: "s", tone: "ok" }, { from: "s", to: "c1", tone: "ok" }] },
        { title: "Le cas d’abus aussi", text: "La même facture, en PDF. Autre fichier, autre nom : le serveur la croit nouvelle et paie encore.", set: { t2: { hidden: false }, c2: { hidden: false }, m: { say: "Et une deuxième" } }, wires: [{ from: "t2", to: "s", tone: "bad" }, { from: "s", to: "c2", tone: "bad" }] },
        { title: "Le contrôle lit la facture", text: "Praticien, numéro, date : cette combinaison existe déjà. Le second envoi s’arrête, avec un message clair.", set: { t2: { state: "bad" }, c2: gone, s: { say: "Déjà traitée" } }, wires: [{ from: "t2", to: "s", tone: "bad" }] },
        { title: "Une trace pour un humain", text: "Une fois, c’est souvent une erreur. Au-delà de trois par mois, le dossier arrive sur le bureau d’Idriss.", set: { t2: gone, i: { say: "Une erreur, ici" } }, wires: [{ from: "s", to: "i" }] },
      ] },
    { name: "Le parrain de lui-même", lesson: "Chaque demande est valide. C’est la règle qui était trouée.",
      items: [person("m", "member", 35), thing("a1", "account", 105, FLOOR, { hidden: true, state: "ok" }), thing("a2", "account", 150, FLOOR, { hidden: true, state: "ok" }), thing("a3", "account", 195, FLOOR, { hidden: true, state: "ok" }), thing("c", "coins", 260, FLOOR, { hidden: true, label: "Primes" }), person("l", "lina", 350, { flip: true }), thing("k", "clock", 215, 120, { hidden: true, state: "3", label: "3 mois" })],
      frames: [
        { title: "Une offre généreuse", text: "Dix euros pour chaque personne parrainée. Lina imagine des familles et des collègues.", set: { l: { say: "10 € par filleul" } } },
        { title: "Il se parraine trois fois", text: "Trois adresses de courriel, trois comptes, une seule personne. Il n’a rien forcé.", set: { a1: { hidden: false }, a2: { hidden: false }, a3: { hidden: false }, m: { say: "Moi, moi et moi" } } },
        { title: "Rien à filtrer", text: "Les champs sont bien remplis, les adresses existent. Un contrôle de saisie n’a rien à signaler, et les primes partent.", set: { c: { hidden: false } }, wires: [{ from: "a3", to: "c", tone: "bad" }] },
        { title: "La réponse est une règle", text: "La prime part après trois mois de cotisation payée. Se parrainer soi-même ne rapporte plus rien. Aucune technique compliquée.", set: { c: gone, k: { hidden: false }, a1: { state: "off" }, a2: { state: "off" }, a3: { state: "off" }, l: { say: "Après trois mois" } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "analyse-vulnerabilites": {
    items: [person("samuel", "samuel", 32), thing("r", "robot", 85, FLOOR), thing("s1", "server", 170, FLOOR), thing("s2", "server", 232, FLOOR), thing("o", "laptop", 300, FLOOR, { size: 0.8, label: "Oublié" }), thing("inv", "sheet", 201, 68, { state: "2", label: "Inventaire" }), thing("k", "key", 116, 160, { hidden: true, state: "glow" }), thing("b1", "bug", 170, 134, { hidden: true }), thing("b2", "bug", 232, 134, { hidden: true }), person("paul", "admin", 430, { flip: true })],
    frames: [
      { set: { samuel: { say: "Ces deux-là" }, s1: { label: "Cible" }, s2: { label: "Cible" } } },
      { set: { r: { x: 105 }, k: { hidden: false, x: 122, y: 150 }, b1: { hidden: false }, b2: { hidden: false } }, wires: [{ from: "r", to: "s1", tone: "ok" }, { from: "r", to: "s2", tone: "ok" }] },
      { set: { r: { x: 80 }, k: gone, b2: { state: "off" }, samuel: { say: "Un faux, ici" } } },
      { set: { b2: gone, paul: { x: 118, flip: false }, r: { x: 74 } }, wires: [{ from: "paul", to: "s1", tone: "ok" }] },
      { set: { paul: { x: -40 }, r: { x: 105 }, samuel: { say: "Plus rien ici" }, b1: gone }, wires: [{ from: "r", to: "s1", tone: "ok" }] },
    ],
  },
  "test-intrusion": {
    items: [person("t", "visitor", 45, { label: "Testeur" }), thing("a", "sheet", 88, 168, { state: "4" }), person("n", "nadege", 132, { flip: true }), thing("p", "door", 205), thing("s", "server", 285), person("c", "samuel", 365, { flip: true, label: "Contact" }), thing("l", "lens", 160, 150, { hidden: true }), thing("f", "folder", 285, 80, { hidden: true, state: "open" }), thing("rap", "sheet", 318, FLOOR, { hidden: true, state: "3", label: "Rapport" })],
    frames: [
      { set: { n: { say: "Accord signé" } }, wires: [{ from: "n", to: "a", tone: "ok" }, { from: "a", to: "t", tone: "ok" }] },
      { set: { n: { x: -40 }, a: { x: 35, y: FLOOR, label: "Accord" }, t: { x: 118 }, l: { hidden: false, x: 150, y: 150 } } },
      { set: { t: { x: 122 }, l: { x: 163, y: 150, state: "bad" } }, wires: [{ from: "l", to: "p", tone: "bad" }] },
      { set: { t: { x: 242, say: "Je m’arrête ici" }, l: gone, p: { state: "open" }, f: { hidden: false } }, wires: [{ from: "t", to: "s", tone: "bad" }] },
      { set: { t: { x: 118 }, f: gone, rap: { hidden: false }, s: { x: 262 }, c: { say: "Tout est retiré ?" } } },
      { set: { t: { x: 155, say: "Plus d’accès" }, p: { state: "no" }, rap: { state: "4" } } },
    ],
  },
  "simulation-attaque": {
    items: [thing("r", "robot", 40), thing("g1", "envelope", 115, FLOOR, { label: "Pièce jointe" }), thing("g2", "account", 186, FLOOR, { label: "Compte créé" }), thing("g3", "folder", 283, FLOOR, { label: "Envoi dehors" }), person("oumar", "oumar", 360, { flip: true }), thing("v1", "shield", 115, 140, { hidden: true }), thing("v2", "siren", 186, 140, { hidden: true, state: "on" }), thing("v3", "lens", 283, 140, { hidden: true, state: "bad" }), thing("v4", "siren", 283, 140, { hidden: true, state: "on" })],
    frames: [
      { set: { oumar: { say: "Ces trois gestes" } } },
      { set: { r: { x: 64 } }, wires: [{ from: "r", to: "g1", tone: "bad" }, { from: "r", to: "g2", tone: "bad" }, { from: "r", to: "g3", tone: "bad" }] },
      { set: { r: { x: 40 }, g1: { label: "Bloqué" }, g2: { label: "Alerté" }, g3: { label: "Invisible" }, v1: { hidden: false }, v2: { hidden: false }, v3: { hidden: false } } },
      { set: { v3: gone, oumar: { say: "Journal ajouté" } } },
      { set: { r: { x: 233 }, g3: { label: "Alerté" }, v4: { hidden: false } } },
    ],
  },
  "revue-code": {
    items: [person("lina", "lina", 60), thing("d", "desk", 200), thing("c", "code", 200, 163), person("samuel", "samuel", 330, { flip: true }), person("koffi", "koffi", 430, { flip: true }), person("paul", "admin", 430, { flip: true }), thing("k1", "code", 110, FLOOR, { hidden: true, label: "Sa copie" }), thing("k2", "code", 330, FLOOR, { hidden: true, label: "Sa copie" }), thing("s", "sheet", 372, FLOOR, { hidden: true, state: "2", label: "Défauts" })],
    frames: [
      { set: { samuel: { say: "Le code est prêt ?" } } },
      { set: { lina: { x: 130, say: "Voici à quoi il sert" }, koffi: { x: 270 }, paul: { x: 305 }, samuel: { x: 345 } } },
      { set: { lina: { x: -40 }, samuel: { x: 430 }, koffi: { x: 70, flip: false }, k1: { hidden: false }, paul: { x: 290, flip: false }, k2: { hidden: false } } },
      { set: { k1: gone, k2: gone, lina: { x: 90 }, koffi: { x: 132, say: "Ce plafond est faux" }, c: { state: "bad" }, paul: { x: 270, flip: true }, samuel: { x: 330, flip: false }, s: { hidden: false } } },
      { set: { koffi: { x: 430 }, paul: { x: 430 }, samuel: { x: 430 }, lina: { x: 132, say: "Je reprends" } } },
      { set: { lina: { x: 90 }, samuel: { x: 275, flip: true, say: "Tout est corrigé" }, c: { state: "ok" }, s: { state: "4" } } },
    ],
  },
  "controles-conformite": {
    items: [person("samuel", "samuel", 32), thing("g", "book", 85, FLOOR, { label: "Le guide" }), thing("e", "sheet", 85, 128, { hidden: true, state: "1", label: "Nos retraits" }), thing("r", "robot", 145, FLOOR, { hidden: true }), thing("s1", "server", 204), thing("s2", "server", 286), thing("s3", "server", 359), person("paul", "admin", 430, { flip: true }), thing("f", "folder", 145, FLOOR, { hidden: true, label: "Preuves", state: "ok" }), thing("l", "lens", 359, 120, { hidden: true, state: "ok" })],
    frames: [
      { set: { samuel: { say: "Quelle version ?" } } },
      { set: { e: { hidden: false } } },
      { set: { r: { hidden: false }, s1: { label: "Conforme" }, s2: { label: "Écart", state: "bad" }, s3: { label: "Non vérifié" } }, wires: [{ from: "r", to: "s1", tone: "ok" }, { from: "r", to: "s2", tone: "bad" }] },
      { set: { r: gone, paul: { x: 245, flip: false, say: "Je corrige" }, s2: { state: undefined, label: "Corrigé" }, s3: { label: "Vu à la main" }, l: { hidden: false } } },
      { set: { paul: { x: 430 }, l: gone, e: gone, f: { hidden: false }, samuel: { say: "Daté, rangé" } }, wires: [{ from: "f", to: "s1" }, { from: "f", to: "s2" }, { from: "f", to: "s3" }] },
    ],
  },
};
