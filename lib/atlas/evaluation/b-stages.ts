import { seat, seated, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 6, moving pictures. Rooms: mesures, rapport, visite. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "evaluation-b", name, title });

export const PICTURES: Record<string, Illustration> = {
  "indicateurs": widget("seuils", "Réglez le seuil avant qu’il ne soit trop tard"),
  "revue-comptes": widget("rapprocher", "Ajoutez les listes, une par une"),
  "verification-sauvegardes": widget("restauration", "Calculez le vrai délai de retour"),
  "tri-resultats": widget("tri", "Choisissez ce que l’on corrige d’abord"),
  "rapports-soc": widget("quel-soc", "Trouvez le rapport à demander"),
  "preuves-audit": widget("echantillon", "Tirez un échantillon, puis un autre"),
  "donnees-formation-reprise": { kind: "stage", cases: [
    { name: "Le message piégé", lesson: "Le premier signalement protège tous les autres.",
      items: [person("sena", "sena", 100), thing("d", "desk", 195, FLOOR), thing("pc", "laptop", 171, 163, { state: "open" }), person("oumar", "oumar", 345, { flip: true }), thing("s", "sheet", 270, FLOOR, { state: "4", label: "Module suivi" }), thing("m", "envelope", 222, 163, { hidden: true, state: "bad" }), thing("ck", "clock", 270, 125, { hidden: true, state: "3", label: "3 min" })],
      frames: [
        { title: "Le module est suivi", text: "La feuille indique que Sena était présente. L’exercice suivant doit montrer quel geste elle sait réellement faire après la formation.", set: { sena: { say: "Terminé en juin" } } },
        { title: "Un faux message arrive", text: "Il imite le service de paie. Sa difficulté a été notée d’avance, pour comparer avec les campagnes passées.", set: { s: gone, m: { hidden: false }, sena: { say: "L’adresse est bizarre" } } },
        { title: "Elle prévient", text: "Trois minutes après l’envoi, Oumar le sait. C’est ce délai que l’on mesure, avec la part des gens qui signalent.", set: { ck: { hidden: false }, sena: { state: "point" } }, wires: [{ from: "sena", to: "oumar", tone: "ok" }] },
        { title: "Tout le monde en profite", text: "Le jour d’une vraie attaque, Oumar pourrait retirer le message des autres boîtes avant que beaucoup ne l’ouvrent.", set: { m: gone, ck: gone, sena: { state: undefined }, oumar: { say: "Merci, je le retire" } } },
      ] },
    { name: "La reprise mesurée", lesson: "Une durée obtenue vaut mieux qu’une durée promise.",
      items: [person("oumar", "oumar", 45), thing("a", "server", 135, FLOOR, { label: "Principal" }), thing("b", "server", 235, FLOOR, { state: "off", label: "Secours" }), thing("ck", "clock", 185, 90, { state: "9", label: "9 h 00" }), person("awa", "awa", 430, { flip: true }), thing("s", "sheet", 310, FLOOR, { hidden: true, state: "3", label: "4 écarts" })],
      frames: [
        { title: "Neuf heures : on coupe", text: "Le service de planning s’arrête, comme prévu dans le scénario. Le chronomètre part.", set: { a: { state: "off" }, oumar: { say: "C’est parti" } } },
        { title: "Le secours démarre", text: "Le chronomètre continue pendant la reprise. L’équipe note quand elle atteint chaque étape et quels obstacles ont ajouté du délai.", set: { oumar: { x: 185, state: "point" }, b: { state: undefined }, ck: { state: "12", label: "12 h 00" } } },
        { title: "Awa travaille", text: "Le chronomètre s’arrête quand une utilisatrice ouvre un planning, pas quand le serveur s’allume : 6 h 20.", set: { oumar: { x: 45, state: undefined }, ck: { state: "3", label: "15 h 20" }, awa: { x: 350, say: "Ça marche" } }, wires: [{ from: "awa", to: "b", tone: "ok" }] },
        { title: "La preuve reste", text: "Le RTO de 8 heures est tenu. Quatre écarts sont trouvés, chacun avec un nom et une date de correction.", set: { ck: gone, awa: { say: undefined }, s: { hidden: false }, oumar: { say: "Tenu, et 4 écarts" } } },
      ] },
    { name: "Le scénario trop facile", lesson: "Un exercice sans surprise n’apprend presque rien.",
      items: [person("oumar", "oumar", 45), person("paul", "admin", 150), thing("v", "vault", 240, FLOOR, { label: "Copies" }), thing("k", "key", 240, 105, { state: "glow", label: "La clé" }), thing("s", "sheet", 340, FLOOR, { hidden: true, state: "0", label: "Compte rendu" })],
      frames: [
        { title: "Tout se passe bien", text: "Paul connaît le coffre, la clé et le mode d’emploi par cœur. En vingt minutes, c’est fini.", set: { v: { state: "open" }, paul: { say: "Facile" } } },
        { title: "Le compte rendu est vide", text: "Aucun écart. Est-ce le plan qui est bon, ou Paul qui le remplace ?", set: { s: { hidden: false }, oumar: { say: "Et sans Paul ?" } } },
        { title: "On recommence sans lui", text: "Paul est en congé dans le scénario. Personne d’autre ne sait où se trouve la clé.", set: { paul: { x: -40 }, v: { state: undefined }, k: gone, s: gone, oumar: { x: 150, say: "Où est la clé ?" } }, wires: [{ from: "oumar", to: "v", tone: "bad" }] },
        { title: "Voilà un résultat utile", text: "La place de la clé est écrite, et une seconde personne la connaît. L’écart coûte une ligne aujourd’hui, pas une journée plus tard.", set: { oumar: { x: 45, say: undefined }, k: { hidden: false }, s: { hidden: false, state: "4" }, v: { state: "open" } } },
      ] },
  ] },
  "exceptions": { kind: "stage", cases: [
    { name: "Sans date", lesson: "Une exception sans fin devient la vraie règle.",
      items: [person("lina", "lina", 55), person("paul", "admin", 135), thing("s", "server", 245, FLOOR, { state: "bad", label: "Sans correctif" }), thing("ck", "clock", 245, 100, { state: "12", label: "2023" }), person("x", "thief", 430, { flip: true })],
      frames: [
        { title: "Un accord dans le couloir", text: "Lina explique que le correctif casse le logiciel. Paul dit oui. Rien n’est écrit.", set: { paul: { say: "Laisse-le comme ça" } } },
        { title: "Un an plus tard", text: "Lina a changé de poste. Le serveur est toujours là, sans correctif, et personne ne sait pourquoi.", set: { lina: { x: -40 }, ck: { state: "6", label: "2024" }, paul: { say: "C’est provisoire" } } },
        { title: "Trois ans plus tard", text: "La faille est devenue courante. Un intrus entre par ce serveur que l’on croyait suivi.", set: { ck: { state: "9", label: "2026" }, x: { x: 345 } }, wires: [{ from: "x", to: "s", tone: "bad" }] },
        { title: "Qui avait accepté ?", text: "Pas de nom, pas de date, pas de compensation. L’écart existait, la décision jamais.", set: { x: { x: 430 }, paul: { say: "Je ne sais plus" } } },
      ] },
    { name: "Avec une fin", lesson: "La date oblige à regarder à nouveau.",
      items: [person("lina", "lina", 45), person("samuel", "samuel", 115), person("nadege", "nadege", 430, { flip: true }), thing("s", "server", 195, FLOOR, { state: "bad", label: "Planning" }), thing("w", "wall", 262, FLOOR, { hidden: true, size: 0.8, label: "3 postes" }), thing("r", "sheet", 330, FLOOR, { hidden: true, state: "3", label: "Registre" }), thing("ck", "clock", 262, 100, { hidden: true, state: "3", label: "31 mars" })],
      frames: [
        { title: "La demande est écrite", text: "Une règle, un serveur, une raison vérifiable : l’éditeur livre la version compatible en avril.", set: { lina: { say: "Avril, pas avant" } } },
        { title: "On compense d’abord", text: "L’accès est réduit à trois postes et les journaux sont lus chaque jour. Samuel vérifie que c’est en place.", set: { w: { hidden: false }, samuel: { say: "Compensé, vérifié" } } },
        { title: "Nadège signe", text: "Elle connaît le risque restant et l’accepte jusqu’au 30 avril. L’exception reçoit un numéro.", set: { r: { hidden: false }, nadege: { x: 378, say: "Jusqu’au 30 avril" } } },
        { title: "Le rappel arrive", text: "Un mois avant la fin, le registre prévient Lina. La nouvelle version est prête à poser.", set: { nadege: { x: 430 }, ck: { hidden: false }, lina: { say: "Un mois pour finir" } } },
        { title: "L’exception est close", text: "Le correctif est posé et vérifié. La règle s’applique à nouveau, et la ligne se ferme.", set: { ck: gone, w: gone, s: { state: "ok" }, r: { state: "4", label: "Ligne close" }, lina: { say: "C’est corrigé" } } },
      ] },
  ] },
  "types-audits": { kind: "stage", cases: [
    { name: "Interne", lesson: "La maison se regarde, et la direction écoute.",
      items: [person("nadege", "nadege", 50), person("samuel", "samuel", 120), thing("b", "building", 250, FLOOR, { label: "La mutuelle" }), person("paul", "admin", 340, { flip: true }), thing("s", "sheet", 172, FLOOR, { hidden: true, state: "3", label: "Rapport" })],
      frames: [
        { title: "La direction commande", text: "Nadège demande à Samuel de vérifier les accès au portail. Le programme de l’année le prévoyait.", set: { nadege: { say: "Vérifiez les accès" } } },
        { title: "Un collègue contrôle", text: "Samuel examine le travail de Paul. Il ne dépend pas de lui, et n’a pas construit ce qu’il contrôle.", set: { samuel: { x: 300, state: "point" }, paul: { x: 356, say: "Voici les réglages" } } },
        { title: "Le rapport reste dans la maison", text: "Il va à Nadège et au comité d’audit. Il aide à corriger tôt. Un client, lui, y verrait un avis de la famille.", set: { samuel: { x: 120, state: undefined }, s: { hidden: false }, nadege: { say: "Je lis, et je décide" }, paul: { say: undefined } } },
      ] },
    { name: "Externe", lesson: "Un regard neuf, que d’autres peuvent croire.",
      items: [person("nadege", "nadege", 50), thing("b", "building", 180, FLOOR, { label: "La mutuelle" }), person("au", "auditor", 430, { flip: true }), thing("s", "sheet", 290, FLOOR, { hidden: true, state: "4", label: "Rapport signé" }), person("client", "visitor", 430, { flip: true })],
      frames: [
        { title: "La mutuelle fait venir un cabinet", text: "Elle choisit et elle paie. Le cabinet n’a pas de lien avec les équipes contrôlées.", set: { nadege: { say: "Entrez, regardez" }, au: { x: 330 } } },
        { title: "Il regarde avec des yeux neufs", text: "Il a vu cent autres maisons. Il remarque ce que l’habitude a rendu invisible.", set: { au: { x: 250, state: "point", say: "Et cette porte ?" } } },
        { title: "Son rapport voyage", text: "Un client peut s’y fier davantage : celui qui l’a écrit ne travaille pas pour la maison.", set: { au: { x: -40, state: undefined }, s: { hidden: false }, client: { x: 350, say: "Cela m’aide" } } },
      ] },
    { name: "Tiers", lesson: "Quelqu’un d’autre pose les questions.",
      items: [thing("c", "building", 340, FLOOR, { label: "Grand client" }), person("au", "auditor", 280, { flip: true }), thing("b", "building", 140, FLOOR, { label: "La mutuelle" }), person("samuel", "samuel", 50), thing("s", "sheet", 210, FLOOR, { hidden: true, state: "3", label: "Contrat" })],
      frames: [
        { title: "Un client veut vérifier", text: "Il confie des données à la mutuelle. Le contrat lui donne le droit de venir voir, avec trente jours de préavis.", set: { s: { hidden: false }, au: { say: "J’ai mes questions" } } },
        { title: "Son auditrice vient", text: "Elle regarde ce qui compte pour lui, pas ce que la mutuelle aurait aimé montrer.", set: { s: gone, au: { x: 220, state: "point" }, samuel: { say: "Voici les journaux" } }, wires: [{ from: "au", to: "b" }] },
        { title: "Le rapport part chez le client", text: "La mutuelle répond aux constats. Un régulateur ferait de même, en vertu de la loi : il choisit l’auditeur, et il fixe le périmètre.", set: { au: { x: 430, state: undefined }, s: { hidden: false, x: 240, label: "Rapport" } }, wires: [{ from: "s", to: "c", tone: "ok" }] },
      ] },
    { name: "Dans le cloud", lesson: "On vérifie sa part, on lit la preuve du reste.",
      items: [person("samuel", "samuel", 50), thing("a", "account", 135, FLOOR, { state: "ok", label: "Nos comptes" }), thing("cl", "cloud", 320, 90, { label: "Fournisseur" }), thing("m", "server", 320, FLOOR, { label: "Ses machines" }), thing("s", "sheet", 226, FLOOR, { hidden: true, state: "4", label: "Rapport SOC" })],
      frames: [
        { title: "Notre part", text: "Les comptes, les droits, les réglages, les journaux : la mutuelle peut tout contrôler elle-même.", set: { samuel: { x: 95, state: "point", say: "Ça, je le vois" } }, wires: [{ from: "samuel", to: "a", tone: "ok" }] },
        { title: "La part du fournisseur", text: "Les salles, les machines, les équipes. Il ne fait pas visiter ses salles à chacun de ses clients.", set: { samuel: { x: 50, state: undefined, say: "Et là-bas ?" } }, wires: [{ from: "samuel", to: "m", tone: "bad" }] },
        { title: "Un auditeur y est allé pour tous", text: "Le fournisseur remet son rapport. Samuel en lit la période, le périmètre, les exceptions, et ce qu’il laisse à notre charge.", set: { s: { hidden: false }, samuel: { say: "Quelle période ?" } }, wires: [{ from: "m", to: "s", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "revue-direction": {
    items: [person("samuel", "samuel", 50), person("nadege", "nadege", 345, { flip: true }), thing("d", "desk", 200, FLOOR), thing("c", "chart", 178, 163, { state: "3", size: 0.8 }), thing("f", "folder", 224, 163, { state: "open" }), thing("g", "gauge", 200, 92, { hidden: true, state: "90", label: "Seuil dépassé" }), thing("m", "coins", 200, 163, { hidden: true, label: undefined }), thing("s", "sheet", 215, 163, { hidden: true, state: "3", size: 0.8 }), thing("ck", "clock", 215, 90, { hidden: true, state: "6", label: "Juin" })],
    frames: [
      { set: { samuel: { say: "Tout est réuni" } } },
      { set: { g: { hidden: false }, samuel: { x: 115, state: "point" }, nadege: { say: "Que décider ?" } } },
      { set: { g: gone, c: gone, f: gone, m: { hidden: false }, samuel: { x: 50, state: undefined }, nadege: { x: 285, state: "point", say: "Huit serveurs, en mars" } } },
      { set: { m: gone, s: { hidden: false }, samuel: { x: 100, say: "Paul, le 31 mars" }, nadege: { x: 345, state: undefined } } },
      { set: { ck: { hidden: false }, s: { state: "4" }, samuel: { x: 50 }, nadege: { say: "Où en est-on ?" } } },
    ],
  },
  "verification-sauvegardes": {
    items: [person("samuel", "samuel", 45), person("paul", "admin", 355, { flip: true }), thing("t1", "tape", 135, FLOOR), thing("t2", "tape", 200, FLOOR), thing("t3", "tape", 265, FLOOR), thing("e", "server", 210, FLOOR, { hidden: true, label: "Essai" }), thing("w", "wall", 280, FLOOR, { hidden: true, size: 0.9 }), thing("p", "server", 350, FLOOR, { hidden: true, label: "Production" }), person("awa", "awa", -40), thing("f", "folder", 145, FLOOR, { hidden: true, state: "open" }), thing("ck", "clock", 210, 100, { hidden: true, state: "11", label: "11 h 40" }), thing("s", "sheet", 200, FLOOR, { hidden: true, state: "4", label: "Procès-verbal" })],
    frames: [
      { set: { samuel: { x: 80, state: "point", say: "La deuxième" }, t2: { label: "Tirée au sort" } } },
      { set: { t1: gone, t3: gone, t2: { x: 130, label: "Copie" }, samuel: { x: 45, state: undefined }, paul: { x: 430 }, e: { hidden: false }, w: { hidden: false }, p: { hidden: false } }, wires: [{ from: "t2", to: "e", tone: "ok" }] },
      { set: { t2: gone, samuel: { x: -40 }, awa: { x: 90, say: "Le dossier s’ouvre" }, f: { hidden: false } }, wires: [{ from: "f", to: "e", tone: "ok" }] },
      { set: { f: gone, awa: { x: -40 }, samuel: { x: 70, say: "Promis : 8 h" }, ck: { hidden: false } } },
      { set: { ck: gone, e: gone, w: gone, p: gone, s: { hidden: false }, paul: { x: 330, say: "Une copie plus proche" }, samuel: { x: 80 } } },
    ],
  },
  "remediation": {
    items: [...seat("samuel", "samuel", "left"), terminal("e", "left", "$ scan"), thing("s", "server", 176, FLOOR, { label: "Serveur" }), thing("b", "bug", 176, 134, { hidden: true, size: 0.8 }), thing("t", "ticket", 176, 100, { hidden: true }), thing("c", "code", 238, FLOOR, { hidden: true, state: "bad", label: "Modèle" }), thing("sh", "sheet", 238, FLOOR, { hidden: true, state: "4", label: "Preuve" }), ...seat("paul", "admin", "right", { hidden: true }), terminal("j", "right", "$ tâches", { hidden: true })],
    frames: [
      { set: { e: { state: "$ scan|1 constat|!reproduit" }, b: { hidden: false }, s: { state: "bad" } }, wires: [{ from: "samuel-o", to: "s", tone: "bad" }] },
      { set: { t: { hidden: false }, e: { state: "$ attribuer|Paul, 15 déc." } }, then: [{ set: { ...seated("paul", true), t: { x: 226 }, j: { hidden: false, state: "$ tâches|1 nouvelle" } } }] },
      { set: { t: gone, j: { state: "$ origine ?" }, c: { hidden: false } }, then: [{ set: { j: { state: "$ origine ?|!modèle ancien" } }, wires: [{ from: "c", to: "s", tone: "bad" }] }] },
      { set: { b: gone, s: { state: "ok" }, j: { state: "$ corriger|serveur : fait" } }, wires: [{ from: "paul-o", to: "s", tone: "ok" }], then: [{ set: { c: { state: "ok" }, j: { state: "$ corriger|serveur : fait|modèle : fait" } }, wires: [{ from: "paul-o", to: "c", tone: "ok" }] }] },
      { set: { e: { state: "$ même scan" } }, wires: [{ from: "samuel-o", to: "s" }], then: [{ set: { e: { state: "$ même scan|0 constat" } }, wires: [{ from: "s", to: "samuel-o", tone: "ok" }] }] },
      { set: { c: gone, sh: { hidden: false }, e: { state: "$ dossier|preuve jointe|clos" }, j: { state: "$ tâches|0 en cours" } } },
    ],
  },
  "certification-iso": {
    items: [person("samuel", "samuel", 45), person("au", "auditor", 345, { flip: true }), thing("d", "desk", 200, FLOOR), thing("f", "folder", 178, 163, { state: "open" }), thing("f2", "folder", 224, 163, { state: "open" }), person("awa", "awa", -40), thing("pc", "laptop", 200, 163, { hidden: true, state: "open" }), person("m2", "visitor", 430, { flip: true }), thing("s", "sheet", 160, FLOOR, { hidden: true, state: "4", label: "Rapport" }), thing("se", "seal", 240, FLOOR, { hidden: true, state: "ok", label: "Trois ans" }), thing("b", "building", 200, FLOOR, { hidden: true, label: "La mutuelle" }), thing("ck", "clock", 200, 90, { hidden: true, state: "12", label: "Chaque année" })],
    frames: [
      { set: { au: { say: "D’abord, les documents" } } },
      { set: { f: gone, f2: gone, pc: { hidden: false }, awa: { x: 125, state: "point" }, au: { x: 290, say: "Montrez-moi" } } },
      { set: { d: gone, pc: gone, awa: { x: -40, state: undefined }, samuel: { x: -40 }, au: { x: 95, flip: false }, m2: { x: 320, say: "Le dossier est bon" }, s: { hidden: false }, se: { hidden: false } } },
      { set: { s: gone, m2: { x: 430 }, samuel: { x: 80 }, b: { hidden: false }, ck: { hidden: false }, se: { x: 275 }, au: { x: 340, flip: true, say: "Je reviens voir" } } },
      { set: { ck: gone, b: { x: 150 }, se: { x: 260, label: "Trois ans de plus" }, au: { say: "On relit tout" } } },
    ],
  },
};
