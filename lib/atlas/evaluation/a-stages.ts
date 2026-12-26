import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 6, rooms programme, essais and relecture, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };

export const PICTURES: Record<string, Illustration> = {
  "perimetre-test": { kind: "widget", floor: "evaluation-a", name: "perimetre", title: "Cochez les cibles, voyez qui doit dire oui" },
  "analyse-vulnerabilites": { kind: "widget", floor: "evaluation-a", name: "alarmes", title: "Réglez le scanner, comptez ses erreurs" },
  "attack-red-team": { kind: "widget", floor: "evaluation-a", name: "attaque", title: "Suivez l’attaque, sur la carte et sur les machines" },
  "revue-journaux": { kind: "widget", floor: "evaluation-a", name: "journal", title: "Remettez la nuit dans l’ordre" },
  "transactions-synthetiques": { kind: "widget", floor: "evaluation-a", name: "robot", title: "Choisissez une panne, voyez qui la remarque" },
  "couverture-tests": { kind: "widget", floor: "evaluation-a", name: "couverture", title: "Cochez des essais, colorez le programme" },
  "tests-interfaces": { kind: "widget", floor: "evaluation-a", name: "portes", title: "Placez les contrôles, essayez les quatre portes" },

  "strategie-evaluation": { kind: "stage", cases: [
    { name: "Le test", lesson: "Une question étroite, une réponse nette.",
      items: [...seat("samuel", "samuel", "left"), terminal("e", "left", "$ test n° 3"), thing("c", "account", 170, FLOOR, { state: "off", label: "Compte fermé" }), thing("p", "app", 256, FLOOR, { label: "Dossiers" }), thing("s", "sheet", 345, FLOOR, { label: "Résultat", state: "0" })],
      frames: [
        { title: "Un résultat attendu, écrit d’abord", text: "« Un compte fermé n’ouvre pas cette application. » Sans cette phrase, on ne saurait pas dire si le test est réussi.", set: { e: { state: "$ test n° 3|attendu : non" }, s: { state: "1" } } },
        { title: "On essaie", text: "Samuel se connecte avec un compte fermé, préparé pour l’occasion. L’essai prend dix secondes.", set: { e: { state: "$ connexion|compte fermé" }, c: { state: "try" } }, wires: [{ from: "samuel-o", to: "p" }], then: [
          { set: { e: { state: "$ connexion|compte fermé|accès : non" }, c: { state: "off" } }, wires: [{ from: "p", to: "samuel-o", tone: "ok" }] },
        ] },
        { title: "Réussi, et noté", text: "L’accès est refusé comme prévu. Samuel note le compte, la date et le résultat pour qu’un collègue puisse comprendre le contrôle et répéter l’essai.", set: { e: { state: "$ test n° 3|attendu : non|obtenu : non" }, s: { state: "4", say: "Réussi" } } },
      ] },
    { name: "L’évaluation", lesson: "On regarde l’ensemble, et l’on juge selon le risque.",
      items: [person("samuel", "samuel", 35), thing("p", "app", 110, FLOOR, { label: "Connexion" }), thing("s", "server", 185, FLOOR, { label: "Serveur" }), thing("a", "account", 268, FLOOR, { label: "Ancien compte" }), thing("g", "gauge", 158, 106, { state: "80", label: "Risque", hidden: true }), person("nadege", "nadege", 430, { flip: true })],
      frames: [
        { title: "Ce test est bon. Et le reste ?", text: "Quelqu’un qui veut les dossiers ne passera pas forcément par cette page. Samuel élargit la question.", set: { samuel: { say: "Et derrière ?" }, p: { state: "open" } } },
        { title: "Il rapproche plusieurs faits", text: "Connexion : bien. Serveur : à jour. Mais un compte d’un ancien salarié ouvre encore les dossiers depuis Internet.", set: { a: { state: "bad" }, s: { state: "ok" } }, wires: [{ from: "a", to: "s", tone: "bad" }] },
        { title: "Il juge selon le risque", text: "Ce compte pèse plus lourd que tout le reste. Une évaluation classe, elle ne fait pas que compter.", set: { g: { hidden: false } }, wires: [{ from: "a", to: "g", tone: "bad" }] },
        { title: "Il conseille celle qui décide", text: "Samuel propose de fermer le compte immédiatement et de revoir la procédure de départ. Nadège approuve les moyens et attribue les deux tâches.", set: { nadege: { x: 345, say: "On commence par là" }, g: { state: "25" }, a: { state: "off" } } },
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
      items: [...seat("r", "thief", "left", { label: "Rouge" }), terminal("e", "left", "$ mission"), thing("m1", "laptop", 156, FLOOR, { size: 0.8, label: "Poste" }), thing("m2", "server", 212, FLOOR, { label: "Dossier" }), thing("b1", "bug", 156, 168, { hidden: true, size: 0.7 }), thing("b2", "bug", 212, 134, { hidden: true, size: 0.7 }), thing("d", "sheet", 254, FLOOR, { hidden: true, state: "4", size: 0.8 }), ...seat("b", "oumar", "right", { label: "Bleu" }), terminal("j", "right", "$ alertes")],
      frames: [
        { title: "L’équipe rouge atteint son but", text: "Trois jours de patience, puis le dossier fictif s’ouvre. Elle a l’accord écrit et n’a rien abîmé.", set: { b1: { hidden: false }, b2: { hidden: false }, m2: { state: "bad" }, e: { state: "$ jour 3|!dossier : lu|but atteint" } }, wires: [{ from: "r-o", to: "m1", tone: "bad" }, { from: "m1", to: "m2", tone: "bad" }] },
        { title: "La veille n’a rien vu", text: "Aucune ligne rouge sur l’écran. Pour Oumar, la semaine a été calme.", set: { j: { state: "$ alertes|0 cette semaine" } } },
        { title: "Le rapport arrive un mois plus tard", text: "Quarante pages, sans l’heure des gestes. Les journaux de ces jours-là ne sont déjà plus en ligne.", set: { b1: gone, b2: gone, m2: { state: undefined }, e: { state: "$ rapport|40 pages" }, d: { hidden: false } }, wires: [{ from: "d", to: "b-o" }], then: [
          { set: { j: { state: "$ journaux|il y a 1 mois|!plus en ligne" } } },
        ] },
        { title: "L’an prochain, le même passage", text: "Personne n’a pu régler la bonne alerte. L’exercice a coûté cher, et la défense est au même point.", set: { d: gone, e: { state: "$ an 2, jour 3|!dossier : lu" }, j: { state: "$ alertes|0 cette semaine" }, b1: { hidden: false }, b2: { hidden: false }, m2: { state: "bad" } }, wires: [{ from: "r-o", to: "m1", tone: "bad" }, { from: "m1", to: "m2", tone: "bad" }] },
      ] },
    { name: "Ensemble, en violet", lesson: "Rejouer, chercher, régler, rejouer.",
      items: [...seat("r", "thief", "left", { label: "Rouge" }), terminal("e", "left", "$ étape 1"), thing("s", "server", 160, FLOOR, { label: "Cible" }), person("w", "samuel", 214, { label: "Blanc" }), thing("a", "siren", 160, 128, { size: 0.8 }), ...seat("b", "oumar", "right", { label: "Bleu" }), terminal("j", "right", "$ alertes")],
      frames: [
        { title: "Un geste, une heure", text: "L’équipe rouge refait une seule étape, devant tout le monde. Samuel note l’heure exacte.", set: { e: { state: "$ étape 1|lancée" }, w: { state: "hold", say: "14 h 05" }, j: { state: "$ alertes|aucune" } }, wires: [{ from: "r-o", to: "s", tone: "bad" }] },
        { title: "La trace existait", text: "Avec l’heure, Oumar la retrouve en deux minutes. Le journal l’avait notée, aucune règle ne la regardait.", set: { w: { say: undefined }, j: { state: "$ cherche 14:05" } }, wires: [{ from: "b-o", to: "s" }], then: [{ set: { j: { state: "$ cherche 14:05|!1 ligne trouvée" } }, wires: [{ from: "s", to: "b-o", tone: "ok" }] }] },
        { title: "La règle est écrite sur place", text: "Trop large, elle sonnerait toute la journée. L’équipe rouge aide à trouver ce qui distingue le geste du travail normal.", set: { j: { state: "$ règle|!900 par jour" } }, then: [{ set: { e: { state: "$ indice|ce programme-là" }, j: { state: "$ règle affinée|0 par jour" } }, wires: [{ from: "r-o", to: "b-o", tone: "ok" }] }] },
        { title: "On rejoue : elle sonne", text: "Même geste, même outil. Cette fois, l’alerte part en une minute. Samuel garde la preuve et la liste de ce qui reste.", set: { e: { state: "$ étape 1|relancée" } }, wires: [{ from: "r-o", to: "s", tone: "bad" }], then: [{ set: { a: { state: "on" }, j: { state: "$ alertes|!14:32 étape 1" }, w: { say: "Noté" } }, wires: [{ from: "s", to: "b-o", tone: "ok" }] }] },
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
        { title: "Une offre généreuse", text: "Dix dollars pour chaque personne parrainée. Lina imagine des familles et des collègues.", set: { l: { say: "10 $ par filleul" } } },
        { title: "Il se parraine trois fois", text: "Trois adresses de courriel, trois comptes, une seule personne. Il n’a rien forcé.", set: { a1: { hidden: false }, a2: { hidden: false }, a3: { hidden: false }, m: { say: "Moi, moi et moi" } } },
        { title: "Rien à filtrer", text: "Les champs sont bien remplis, les adresses existent. Un contrôle de saisie n’a rien à signaler, et les primes partent.", set: { c: { hidden: false } }, wires: [{ from: "a3", to: "c", tone: "bad" }] },
        { title: "La réponse est une règle", text: "La prime part après trois mois de cotisation payée. Se parrainer soi-même ne rapporte plus rien. Aucune technique compliquée.", set: { c: gone, k: { hidden: false }, a1: { state: "off" }, a2: { state: "off" }, a3: { state: "off" }, l: { say: "Après trois mois" } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "analyse-vulnerabilites": {
    items: [...seat("samuel", "samuel", "left"), terminal("e", "left", "$ inventaire"), thing("s1", "server", 168, FLOOR, { label: "Serveur 1" }), thing("s2", "server", 238, FLOOR, { label: "Serveur 2" }), thing("o", "laptop", 300, FLOOR, { size: 0.8, label: "Oublié" }), thing("b1", "bug", 168, 134, { hidden: true, size: 0.8 }), thing("b2", "bug", 238, 134, { hidden: true, size: 0.8 }), person("paul", "admin", 430, { flip: true })],
    frames: [
      { set: { e: { state: "$ inventaire|serveur 1|serveur 2" } } },
      { set: { e: { state: "$ scan|sans compte" } }, wires: [{ from: "samuel-o", to: "s1" }, { from: "samuel-o", to: "s2" }], then: [
        { set: { e: { state: "$ scan|avec compte" } }, wires: [{ from: "samuel-o", to: "s1", tone: "ok" }, { from: "samuel-o", to: "s2", tone: "ok" }] },
        { set: { e: { state: "$ scan|avec compte|!2 constats" }, b1: { hidden: false }, b2: { hidden: false } } },
      ] },
      { set: { e: { state: "$ trier|!n° 1 : réel" }, s1: { state: "bad" } }, then: [{ set: { e: { state: "$ trier|!n° 1 : réel|n° 2 : faux" }, b2: { state: "off" } } }] },
      { set: { b2: gone, e: { state: "$ suivi|Paul, 15 déc." }, paul: { x: 360, say: "Je corrige" } }, wires: [{ from: "paul", to: "s1", tone: "ok" }] },
      { set: { paul: { x: 430 }, e: { state: "$ même scan" } }, wires: [{ from: "samuel-o", to: "s1", tone: "ok" }], then: [{ set: { b1: gone, s1: { state: "ok" }, e: { state: "$ même scan|0 constat" } } }] },
    ],
  },
  /** A tester at work: scan, one machine, then two, then three, evidence, report. */
  "test-intrusion": {
    items: [person("t", "visitor", 32, { label: "Testeur", state: "sit" }), thing("d", "desk", 84, FLOOR, { size: 0.76 }), thing("o", "laptop", 84, 172, { size: 0.8 }), thing("e", "console", 78, 122, { state: "$ mission|accord ?" }),
      thing("a", "sheet", 176, 172, { state: "3", size: 0.8 }), person("n", "nadege", 212, { flip: true, state: "hold" }), person("c", "samuel", 430, { flip: true, label: "Contact" }),
      thing("m1", "laptop", 186, FLOOR, { hidden: true, label: "Poste" }), thing("m2", "server", 250, FLOOR, { hidden: true, label: "Fichiers" }), thing("m3", "server", 310, FLOOR, { hidden: true, label: "Base" }),
      ...[186, 250, 310].map((x, i) => thing(`b${i + 1}`, "bug", x, i ? 134 : 164, { hidden: true, size: 0.8 })), ...[186, 250, 310].map((x, i) => thing(`p${i + 1}`, "screen", x, i ? 130 : 160, { hidden: true, state: "ok", size: 0.45 })),
      ...[186, 250, 310].map((x, i) => thing(`g${i + 1}`, "shield", x, i ? 128 : 158, { hidden: true, size: 0.7 })), thing("f", "folder", 132, FLOOR, { hidden: true, state: "open", size: 0.75, label: "Preuves" }), thing("r", "sheet", 132, FLOOR, { hidden: true, state: "4", size: 0.75, label: "Rapport" })],
    frames: [
      { set: { n: { say: "Accord signé" }, a: { state: "4" } }, wires: [{ from: "a", to: "t", tone: "ok" }] },
      { set: { n: { x: -40 }, a: gone, e: { state: "$ découverte" } }, then: [
        { set: { m1: { hidden: false }, e: { state: "$ découverte|1 poste" } }, wires: [{ from: "o", to: "m1" }] },
        { set: { m2: { hidden: false }, m3: { hidden: false }, e: { state: "$ découverte|1 poste|2 serveurs" } }, wires: [{ from: "o", to: "m2" }, { from: "o", to: "m3" }] },
      ] },
      { set: { e: { state: "$ scan" } }, wires: [{ from: "o", to: "m1" }], then: [
        { set: { e: { state: "$ scan|poste : lu" } }, wires: [{ from: "o", to: "m2" }] },
        { set: { e: { state: "$ scan|fichiers : lu" } }, wires: [{ from: "o", to: "m3" }] },
        { set: { e: { state: "$ scan|3 machines|!4 failles" }, m1: { state: "bad" } } },
      ] },
      { set: { e: { state: "$ essai" } }, wires: [{ from: "o", to: "m1", tone: "bad" }], then: [
        { set: { e: { state: "$ essai|!poste : pris" }, b1: { hidden: false } }, wires: [{ from: "o", to: "m1", tone: "bad" }] },
        { set: { e: { state: "$ rebond|!fichiers : pris" }, b2: { hidden: false }, m2: { state: "bad" } }, wires: [{ from: "o", to: "m1", tone: "bad" }, { from: "m1", to: "m2", tone: "bad" }] },
        { set: { e: { state: "$ rebond|!base : prise" }, b3: { hidden: false }, m3: { state: "bad" } }, wires: [{ from: "o", to: "m1", tone: "bad" }, { from: "m1", to: "m2", tone: "bad" }, { from: "m2", to: "m3", tone: "bad" }] },
        { set: { e: { state: "$ stop|limite écrite|3 machines" } } },
      ] },
      { set: { f: { hidden: false }, e: { state: "$ capture" }, p1: { hidden: false, y: 126 }, p2: { hidden: false, y: 96 }, p3: { hidden: false, y: 96 } }, then: [
        { set: { p1: { x: 132, y: 172, hidden: true }, e: { state: "$ capture|1 sur 3" } } },
        { set: { p2: { x: 132, y: 172, hidden: true }, e: { state: "$ capture|2 sur 3" } } },
        { set: { p3: { x: 132, y: 172, hidden: true }, e: { state: "$ capture|3 sur 3|0 donnée lue" } } },
      ] },
      { set: { e: { state: "$ nettoyage" }, b3: gone, m3: { state: undefined } }, then: [
        { set: { b2: gone, m2: { state: undefined } } },
        { set: { b1: gone, m1: { state: undefined }, e: { state: "$ nettoyage|0 trace" } } },
        { set: { f: gone, r: { hidden: false }, c: { x: 370, state: "hold" }, e: { state: "$ rapport|4 constats" } } },
        { set: { r: { x: 346, y: 162, label: undefined }, e: { state: "$ rapport|remis" }, c: { say: "Merci, je corrige" } } },
      ] },
      { set: { r: gone, g1: { hidden: false }, g2: { hidden: false }, g3: { hidden: false }, m1: { state: "open" }, m2: { state: "ok" }, m3: { state: "ok" }, e: { state: "$ nouvel essai" } }, then: [
        { set: { e: { state: "$ nouvel essai|poste : fermé" }, c: { state: undefined } }, wires: [{ from: "o", to: "m1", tone: "ok" }] },
        { set: { e: { state: "$ nouvel essai|0 accès|constat clos" } } },
      ] },
    ],
  },
  "simulation-attaque": {
    items: [...seat("o", "oumar", "left"), terminal("e", "left", "$ simulation"), thing("m1", "laptop", 176, FLOOR, { label: "Poste" }), thing("m2", "server", 250, FLOOR, { label: "Fichiers" }), thing("m3", "server", 324, FLOOR, { label: "Annuaire" }),
      ...[176, 250, 324].map((x, i) => thing(`r${i + 1}`, "robot", x, i ? 138 : 164, { hidden: true, size: 0.5 })), thing("v1", "shield", 176, 122, { hidden: true, size: 0.75 }), thing("v2", "siren", 250, 98, { hidden: true, state: "on", size: 0.8 }), thing("v3", "lens", 324, 98, { hidden: true, state: "bad", size: 0.7 }), thing("v4", "siren", 324, 98, { hidden: true, state: "on", size: 0.8 })],
    frames: [
      { set: { e: { state: "$ ATT&CK|3 gestes" } } },
      { set: { r1: { hidden: false }, r2: { hidden: false }, r3: { hidden: false }, e: { state: "$ agents|3 machines" } }, then: [
        { set: { e: { state: "$ rejouer|geste 1 sur 3" } }, wires: [{ from: "o-o", to: "m1", tone: "bad" }] },
        { set: { e: { state: "$ rejouer|geste 2 sur 3" } }, wires: [{ from: "o-o", to: "m2", tone: "bad" }] },
        { set: { e: { state: "$ rejouer|geste 3 sur 3" } }, wires: [{ from: "o-o", to: "m3", tone: "bad" }] },
      ] },
      { set: { e: { state: "$ réaction|bloqué" }, v1: { hidden: false } }, then: [
        { set: { e: { state: "$ réaction|bloqué|alerté" }, v2: { hidden: false } } },
        { set: { e: { state: "$ réaction|1 bloqué, 1 vu|!1 invisible" }, v3: { hidden: false } } },
      ] },
      { set: { v3: gone, e: { state: "$ annuaire|journal : actif" } }, wires: [{ from: "o-o", to: "m3", tone: "ok" }] },
      { set: { e: { state: "$ rejouer|geste 3 sur 3" } }, wires: [{ from: "o-o", to: "m3", tone: "bad" }], then: [{ set: { v4: { hidden: false }, e: { state: "$ réaction|3 vus sur 3" } } }] },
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
    items: [person("samuel", "samuel", 32), thing("g", "book", 85, FLOOR, { label: "Le guide" }), thing("e", "sheet", 85, 128, { hidden: true, state: "1", label: "Nos retraits" }), thing("r", "robot", 145, FLOOR, { hidden: true }), thing("s1", "server", 204), thing("s2", "server", 286), thing("s3", "server", 359), person("paul", "admin", 430, { flip: true }), thing("f", "folder", 142, FLOOR, { hidden: true, label: "Preuves", state: "ok" }), thing("l", "lens", 359, 120, { hidden: true, state: "ok" })],
    frames: [
      { set: { samuel: { say: "Quelle version ?" } } },
      { set: { e: { hidden: false } } },
      { set: { r: { hidden: false }, s1: { label: "Conforme" }, s2: { label: "Écart", state: "bad" }, s3: { label: "Non vérifié" } }, wires: [{ from: "r", to: "s1", tone: "ok" }, { from: "r", to: "s2", tone: "bad" }] },
      { set: { r: gone, paul: { x: 245, flip: false, say: "Je corrige" }, s2: { state: undefined, label: "Corrigé" }, s3: { label: "Vu à la main" }, l: { hidden: false } } },
      { set: { paul: { x: 430 }, l: gone, e: gone, f: { hidden: false }, samuel: { say: "Daté, rangé" } }, wires: [{ from: "f", to: "s1" }, { from: "f", to: "s2" }, { from: "f", to: "s3" }] },
    ],
  },
};
