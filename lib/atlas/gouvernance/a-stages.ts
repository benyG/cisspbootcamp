import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Management, first half, on the little theatre: 400 by 230, floor at 203. */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const floor = "gouvernance-a";

/** The flooded room, seen four times: same threat, four answers. */
const CELLAR = [person("n", "nadege", 40), thing("rain", "cloud", 300, 56, { label: "Forte pluie" }), thing("srv", "server", 300, FLOOR, { label: "Sous-sol" }), thing("g", "gauge", 180, 62, { state: "85", label: "Risque" })];

export const PICTURES: Record<string, Illustration> = {
  ethique: { kind: "stage", cases: [
    { name: "« N’en parlez à personne »", lesson: "Le danger pour les patients fait passer la protection du public en premier. Le signalement emprunte les voies prévues.",
      items: [person("c", "auditor", 50), thing("a", "app", 170, FLOOR, { label: "Suivi des soins" }), person("b", "visitor", 260, { flip: true }), person("m", "member", 345, { flip: true }), thing("s", "scales", 160, 120, { hidden: true, size: 1.1 }), thing("t", "building", 350, 66, { hidden: true, size: 0.7, label: "Autorité" })],
      frames: [
        { title: "Les doses de deux patients sont mélangées", text: "Regardez l’application de suivi des soins. La consultante vient de découvrir qu’elle mélange les doses de deux patients. Une erreur dans le logiciel peut ici entraîner une erreur de traitement.", set: { a: { state: "bad" }, c: { say: "C’est dangereux" } }, wires: [{ from: "c", to: "a", tone: "bad" }] },
        { title: "Le client veut le silence", text: "Le client invoque la clause de confidentialité. Pendant qu’il demande à la consultante de se taire, un patient continue d’utiliser l’application.", set: { b: { say: "Pas un mot !", state: "point" } }, wires: [{ from: "m", to: "a", tone: "bad" }] },
        { title: "Deux engagements s’opposent", text: "La balance matérialise le dilemme. Servir le client est un devoir, et protéger les patients aussi. Le premier canon donne ici la priorité à la sécurité du public.", set: { s: { hidden: false, state: "left", label: "Public / client" }, c: { state: "hold" } } },
        { title: "Elle demande une mise en sécurité", text: "La consultante demande une intervention urgente. Ici, le client refuse et elle saisit l’autorité compétente par la voie prévue. L’application est désactivée et le patient est informé.", set: { s: gone, a: { state: "off" }, t: { hidden: false }, m: { say: "Merci" }, b: { state: "stand" } }, wires: [{ from: "c", to: "t", tone: "ok" }] },
      ] },
    { name: "Une mission trop difficile", lesson: "Faire intervenir une personne qualifiée permet de préserver la preuve et de servir le client avec compétence.",
      items: [person("n", "nadege", 60), person("t", "theo", 190), thing("d", "disk", 270, FLOOR, { label: "Disque saisi" }), person("x", "samuel", 420, { flip: true }), thing("l", "lens", 330, 150, { hidden: true })],
      frames: [
        { title: "Théo reçoit une demande d’analyse", text: "Nadège veut savoir ce que contient le disque avant demain. Théo administre des réseaux. Une analyse de preuve exige des méthodes qu’il ne maîtrise pas encore.", set: { n: { say: "Pour demain ?", state: "point" } }, wires: [{ from: "n", to: "t" }] },
        { title: "Pourquoi le disque reste éteint", text: "Démarrer le système depuis le disque peut y écrire de nouvelles données. Si cela arrive, une partie des traces d’origine peut être modifiée avant même l’examen.", set: { t: { x: 225 }, d: { state: "bad" } }, wires: [{ from: "t", to: "d", tone: "bad" }] },
        { title: "Il dit ce qu’il ne sait pas", text: "Théo explique la limite de ses compétences et recommande un spécialiste. Le délai change, et le disque reste préservé pour l’analyse.", set: { t: { x: 150, say: "Ce n’est pas mon métier" }, d: { state: "ok" }, x: { x: 340, state: "walk" } } },
        { title: "La bonne personne travaille", text: "Le spécialiste réalise une copie du disque et travaille sur elle. Il préserve ainsi l’original et peut expliquer à Théo comment l’analyse a été menée.", set: { x: { state: "hold" }, l: { hidden: false, x: 285, y: 140 } }, wires: [{ from: "x", to: "d", tone: "ok" }] },
      ] },
    { name: "La machine a tranché", lesson: "Une supervision humaine est effective quand la personne qui contrôle l’outil peut examiner ses résultats, les corriger et suspendre son usage.",
      items: [person("m", "member", 50), thing("r", "robot", 190, FLOOR, { label: "Outil d’IA" }), thing("f", "folder", 118, 150), person("a", "awa", 335, { flip: true }), thing("c", "chart", 270, 62, { hidden: true, label: "Par région" })],
      frames: [
        { title: "Un tri automatique", text: "Suivez le dossier de cet adhérent. L’outil lui attribue un niveau d’urgence qui influencera le moment où sa demande sera lue.", set: { f: { x: 190, y: 146 } }, wires: [{ from: "m", to: "r" }] },
        { title: "« Non urgent », sans raison", text: "L’adhérent voit le classement « non urgent ». Il ignore qu’un outil a participé à la décision et ne sait pas comment la faire revoir.", set: { r: { state: "bad" }, f: { state: "bad", x: 118, y: 160 }, m: { say: "Mais pourquoi ?" } }, wires: [{ from: "r", to: "m", tone: "bad" }] },
        { title: "Awa regarde les chiffres", text: "Awa compare les résultats par région. Une région se retrouve presque toujours en fin de file. L’équipe découvre que cette région est mal représentée dans les données d’apprentissage.", set: { c: { hidden: false, state: "bad" }, a: { state: "point", say: "Ce n’est pas juste" } }, wires: [{ from: "a", to: "c" }] },
        { title: "La personne reprend la main", text: "Awa fait suspendre le tri et demande une relecture des dossiers classés non urgents. L’équipe peut ainsi corriger les décisions déjà prises pendant qu’elle corrige l’outil.", set: { r: { state: "ok" }, c: { state: "3" }, f: { state: "open" }, a: { state: "hold" }, m: { say: "Je comprends mieux" } }, wires: [{ from: "a", to: "f", tone: "ok" }] },
      ] },
  ] },

  triade: { kind: "widget", floor, name: "piliers", title: "Choisissez un incident et repérez le premier pilier touché" },

  "responsabilite-direction": { kind: "stage", cases: [
    { name: "Savoir, sans agir", lesson: "Le rapport prouve que l’on savait. Il devient la pièce qui accuse.",
      items: [person("s", "samuel", 45), thing("a", "app", 210, FLOOR, { label: "Portail" }), thing("r", "sheet", 100, 185, { hidden: true, size: 0.8 }), person("n", "nadege", 118, { hidden: true }), thing("k", "clock", 210, 95, { state: "1", hidden: true }), person("t", "thief", 440, { flip: true })],
      frames: [
        { title: "Samuel vérifie", text: "Samuel examine le portail et consigne le risque avec une date et un constat. Ce rapport montre l’effort de vérification. La direction doit maintenant décider de la mesure.", set: { r: { hidden: false, state: "3" }, s: { say: "C’est urgent" } }, wires: [{ from: "s", to: "a", tone: "ok" }] },
        { title: "Le rapport attend", text: "Nadège reçoit le constat. Le registre n’indique toujours ni mesure à prendre, ni échéance, ni équipe chargée de la correction.", set: { r: { x: 155, y: 185 }, n: { hidden: false, say: "Plus tard" } } },
        { title: "Six mois passent", text: "La faille est toujours là, et elle est maintenant connue de tous.", set: { k: { hidden: false, state: "7" }, a: { state: "bad" } } },
        { title: "L’intrus entre par là", text: "Le juge lira le rapport. On savait, et le raisonnable n’a pas été fait : c’est le due care qui manque.", set: { t: { x: 310, say: "C’était ouvert" }, r: { state: "0" } }, wires: [{ from: "t", to: "a", tone: "bad" }] },
      ] },
    { name: "Agir, sans savoir", lesson: "Une dépense au hasard rassure. Elle ne protège que par chance.",
      items: [person("o", "oumar", 40), thing("d1", "door", 168, FLOOR, { label: "Entrée" }), thing("d2", "door", 310, FLOOR, { label: "Quai", state: "open" }), thing("s1", "shield", 222, 104, { hidden: true, size: 0.8 }), thing("p", "padlock", 222, 180, { hidden: true }), thing("c", "coins", 85, 150), person("t", "thief", 430, { flip: true })],
      frames: [
        { title: "On achète tout de suite", text: "Oumar veut bien faire. Il dépense tout le budget sur la porte d’entrée.", set: { c: { x: 222, y: 54 }, s1: { hidden: false }, p: { hidden: false }, o: { say: "Voilà, c’est solide" } } },
        { title: "Personne n’a regardé l’arrière", text: "Aucune analyse n’a été faite. La porte du quai reste ouverte toute la journée.", set: { c: gone }, wires: [{ from: "o", to: "d1", tone: "ok" }] },
        { title: "L’intrus fait le tour", text: "La protection était réelle, mais au mauvais endroit. C’est la due diligence qui manque.", set: { t: { x: 362 }, o: { say: "Par le quai ?" } }, wires: [{ from: "t", to: "d2", tone: "bad" }] },
      ] },
    { name: "Les deux", lesson: "Chercher, décider, faire, vérifier. Et garder la trace.",
      items: [person("s", "samuel", 40), person("n", "nadege", 110), thing("d1", "door", 210, FLOOR, { label: "Entrée" }), thing("d2", "door", 310, FLOOR, { label: "Quai", state: "open" }), thing("l", "lens", 60, 110), thing("p", "padlock", 260, 190, { hidden: true, size: 0.9 }), thing("r", "sheet", 110, 72, { hidden: true, size: 0.8 }), person("t", "thief", 440, { flip: true })],
      frames: [
        { title: "D’abord, on fait le tour", text: "Samuel inspecte tout le bâtiment et note deux portes, dont une ouverte. Voilà la diligence.", set: { l: { x: 310, y: 75 }, s: { say: "Le quai est ouvert" } }, wires: [{ from: "s", to: "d2" }] },
        { title: "La direction décide", text: "Un budget, un nom, une date. La décision est écrite.", set: { l: gone, r: { hidden: false, state: "3" }, n: { say: "Fermé ce soir" } } },
        { title: "Et on le fait", text: "Le quai est fermé, le personnel prévenu, la porte vérifiée chaque soir. Voilà le due care.", set: { d2: { state: "shut" }, p: { hidden: false }, r: { state: "4" } }, wires: [{ from: "n", to: "p", tone: "ok" }] },
        { title: "Il reste dehors", text: "Un jour, quelqu’un essaiera peut-être une autre voie. La maison pourra montrer ce qu’elle avait fait.", set: { t: { x: 365, say: "Fermé, alors…" } } },
      ] },
  ] },

  referentiels: { kind: "stage", cases: [
    { name: "Parler à la direction", lesson: "NIST CSF 2.0 : un état actuel, un état visé, et l’écart entre les deux.",
      items: [person("n", "nadege", 45), person("k", "koffi", 110), thing("a", "chart", 220, FLOOR, { state: "0", label: "Aujourd’hui", size: 1.2 }), thing("b", "chart", 325, FLOOR, { state: "0", label: "Demain", size: 1.2 }), thing("s", "sheet", 272, 118, { hidden: true, size: 0.8, label: "Plan" })],
      frames: [
        { title: "Une question simple", text: "Nadège ne veut pas une liste de trois cents mesures. Elle veut savoir où en est la maison.", set: { n: { say: "Où en est-on ?" } } },
        { title: "Le profil actuel", text: "Koffi note chaque fonction : gouverner, identifier, protéger, détecter, répondre, rétablir.", set: { a: { state: "1" }, k: { state: "point" } }, wires: [{ from: "k", to: "a" }] },
        { title: "Le profil cible", text: "La direction dit ce qu’elle veut dans un an, selon ses risques et ses moyens.", set: { b: { state: "3" }, n: { say: "Voilà le cap" } }, wires: [{ from: "n", to: "b", tone: "ok" }] },
        { title: "L’écart devient un plan", text: "Ce qui manque est classé par priorité. Le même dessin servira à montrer les progrès.", set: { s: { hidden: false, state: "4" } }, wires: [{ from: "a", to: "s", tone: "ok" }, { from: "s", to: "b", tone: "ok" }] },
      ] },
    { name: "Décrocher un certificat", lesson: "ISO 27001 se certifie. ISO 27002 aide à choisir et appliquer les mesures.",
      items: [person("v", "visitor", 345, { flip: true }), person("n", "nadege", 45), thing("b1", "book", 120, FLOOR, { label: "27001" }), thing("b2", "book", 185, FLOOR, { label: "27002", hidden: true }), person("a", "auditor", 430, { flip: true }), thing("c", "seal", 190, 100, { hidden: true, size: 1.3 })],
      frames: [
        { title: "Un partenaire demande une preuve", text: "Il ne peut pas venir tout inspecter. Il veut un document qu’il connaît déjà.", set: { v: { say: "Êtes-vous certifiés ?" } } },
        { title: "On bâtit le système de gestion", text: "Risques, rôles, objectifs, audits : ISO 27001 dit ce qui est exigé. ISO 27002 détaille les mesures possibles.", set: { b2: { hidden: false } }, wires: [{ from: "n", to: "b1", tone: "ok" }, { from: "b1", to: "b2" }] },
        { title: "Un organisme indépendant vérifie", text: "L’auditrice regarde si le système existe et s’il vit vraiment.", set: { v: { x: 440 }, a: { x: 300, say: "Montrez-moi" } }, wires: [{ from: "a", to: "b1" }] },
        { title: "Le certificat, et ses limites", text: "Il vaut pour un périmètre écrit et se revérifie chaque année. Il ne dit pas que rien n’arrivera.", set: { c: { hidden: false }, v: { x: 365, say: "Parfait" }, a: { x: 290 } } },
      ] },
    { name: "Accepter des cartes", lesson: "PCI DSS arrive par le contrat. Moins on touche à la carte, plus le périmètre est petit.",
      items: [person("m", "member", 40), thing("c", "card", 78, 150), thing("s", "server", 200, FLOOR, { label: "Chez nous" }), thing("b", "building", 340, FLOOR, { label: "Banque" }), thing("p", "cloud", 210, 84, { hidden: true, label: "Prestataire" })],
      frames: [
        { title: "La carte passe par nos serveurs", text: "Nos machines voient le numéro. Tout ce qui les touche entre dans le périmètre.", set: { c: { x: 200, y: 120 }, s: { state: "bad" } }, wires: [{ from: "m", to: "s" }, { from: "s", to: "b" }] },
        { title: "Le contrat réclame", text: "La banque demande les douze exigences PCI DSS et une attestation chaque année.", set: { b: { say: "Votre attestation ?" } }, wires: [{ from: "b", to: "s", tone: "bad" }] },
        { title: "On fait un pas de côté", text: "La page de paiement passe chez un prestataire conforme à PCI DSS. Nos serveurs ne voient plus la carte.", set: { p: { hidden: false }, c: { x: 210, y: 78 }, s: { state: "ok" } }, wires: [{ from: "m", to: "p", tone: "ok" }, { from: "p", to: "b", tone: "ok" }] },
        { title: "Il reste des devoirs", text: "Protéger la page qui mène au paiement, vérifier le prestataire, remplir le questionnaire. C’est moins, ce n’est pas rien.", set: { m: { say: "Payé !" }, c: gone } },
      ] },
  ] },

  "familles-droit": { kind: "stage", cases: [
    { name: "Le pénal", lesson: "L’État poursuit un auteur. On exige la preuve la plus forte, car la peine peut être la prison.",
      items: [person("t", "thief", 210), thing("f", "folder", 250, 150, { state: "bad" }), person("p", "police", -30), thing("s", "scales", 330, FLOOR, { label: "Tribunal pénal" }), thing("e", "disk", 120, 110, { hidden: true, size: 0.8, label: "Preuve" })],
      frames: [
        { title: "Des dossiers sont volés", text: "S’introduire dans un système et copier des données est une infraction, même sans rien casser.", set: { t: { say: "Personne n’a vu" } } },
        { title: "La police enquête", text: "La mutuelle signale les faits et remet ses traces. Les enquêteurs dirigent la suite.", set: { p: { x: 60, state: "walk" }, e: { hidden: false } }, wires: [{ from: "p", to: "e", tone: "ok" }] },
        { title: "Le doute profite à l’accusé", text: "Le procureur doit convaincre au-delà de tout doute raisonnable. Une trace mal gardée peut tout faire tomber.", set: { p: { state: "point" }, s: { state: "left" } }, wires: [{ from: "e", to: "s", tone: "ok" }] },
      ] },
    { name: "Le civil", lesson: "Une victime demande réparation. Il suffit que sa version soit la plus probable.",
      items: [person("m", "member", 50), thing("s", "scales", 200, FLOOR, { label: "Tribunal civil", size: 1.2 }), person("n", "nadege", 345, { flip: true }), thing("c", "coins", 345, 105, { hidden: true })],
      frames: [
        { title: "Un adhérent a subi un dommage", text: "Son dossier a circulé. Il ne demande pas la prison, il demande réparation.", set: { m: { say: "Cela m’a coûté cher" } } },
        { title: "Chacun apporte ses pièces", text: "Il montre ses pertes. La mutuelle montre ce qu’elle avait fait, ou pas, pour protéger le dossier.", wires: [{ from: "m", to: "s" }, { from: "n", to: "s" }] },
        { title: "Le côté le plus lourd l’emporte", text: "Un peu plus probable suffit : c’est la prépondérance des preuves. La mutuelle indemnise.", set: { s: { state: "left" }, c: { hidden: false, x: 60, y: 105 } }, wires: [{ from: "n", to: "c", tone: "ok" }] },
      ] },
    { name: "L’administratif", lesson: "Le régulateur vérifie que les règles du secteur sont suivies, avec ou sans victime.",
      items: [thing("b", "building", 60, FLOOR, { label: "Régulateur" }), person("a", "auditor", 135), person("n", "nadege", 335, { flip: true }), thing("s", "sheet", 235, 180, { state: "1", label: "Registre" }), thing("e", "envelope", 135, 105, { hidden: true })],
      frames: [
        { title: "L’autorité se présente", text: "Elle a appris la fuite, ou elle contrôle par sondage. Elle n’a pas besoin d’une plainte.", set: { a: { say: "Contrôle" } }, wires: [{ from: "a", to: "s" }] },
        { title: "Elle compare aux obligations", text: "Registre incomplet, durée jamais fixée. Ce sont des manquements, même sans dommage.", set: { s: { state: "2" }, a: { state: "point" }, n: { say: "Nous corrigeons" } } },
        { title: "Une décision, pas une peine", text: "Un plan de correction avec des dates, parfois une pénalité en argent. Pas de prison ici. La mutuelle peut contester.", set: { e: { hidden: false, x: 290, y: 110, state: "lock" }, s: { state: "4" } }, wires: [{ from: "b", to: "e" }] },
      ] },
    { name: "Le contrat", lesson: "On répond de ce que l’on a signé, même si aucune loi n’est enfreinte.",
      items: [thing("b", "building", 330, FLOOR, { label: "Banque" }), person("i", "idriss", 60), thing("c", "seal", 185, 100, { label: "Contrat" }), thing("k", "card", 130, 180, { state: undefined, label: "Paiements" }), thing("m", "coins", 60, 105, { hidden: true })],
      frames: [
        { title: "Une signature ancienne", text: "Pour encaisser des cartes, la mutuelle a promis de suivre la norme PCI DSS.", wires: [{ from: "i", to: "c", tone: "ok" }, { from: "b", to: "c", tone: "ok" }] },
        { title: "L’attestation manque", text: "Personne ne l’a envoyée cette année. Ce n’est pas une infraction. C’est un manquement au contrat.", set: { c: { state: "bad" }, b: { say: "Votre attestation ?" } } },
        { title: "La suite est écrite dans le contrat", text: "Pénalités facturées, puis paiements suspendus. Pour un commerce, c’est parfois pire qu’une amende.", set: { k: { state: "off" }, m: { hidden: false, x: 262, y: 105 }, i: { say: "C’était signé" } }, wires: [{ from: "m", to: "b", tone: "bad" }] },
      ] },
  ] },

  "propriete-intellectuelle": { kind: "widget", floor, name: "tresors", title: "Rangez chaque création sous la bonne protection" },

  "types-enquetes": { kind: "stage", cases: [
    { name: "Administrative", lesson: "On cherche une cause ou une faute, à l’intérieur. Le but est de corriger.",
      items: [person("o", "oumar", 60), thing("s", "server", 190, FLOOR, { state: "off", label: "Paie" }), thing("j", "screen", 310, FLOOR, { label: "Journal" }), thing("d", "sheet", 60, 105, { hidden: true, size: 0.7 })],
      frames: [
        { title: "Un serveur s’est arrêté", text: "Personne n’accuse personne. On veut savoir pourquoi.", set: { o: { say: "Que s’est-il passé ?" } } },
        { title: "On remonte le fil", text: "Le journal montre un changement fait à midi, sans test. La preuve doit être juste, pas digne d’un tribunal.", set: { j: { state: "bad" } }, wires: [{ from: "o", to: "j" }] },
        { title: "On corrige", text: "Le service repart, la règle est revue. Si une fraude était apparue, l’enquête aurait changé de main.", set: { s: { state: "ok" }, j: { state: "ok" }, d: { hidden: false, state: "4" } }, wires: [{ from: "o", to: "s", tone: "ok" }] },
      ] },
    { name: "Civile", lesson: "Deux parties s’opposent. On garde tout, puis on remet ce qui est demandé.",
      items: [person("a", "visitor", 45), person("n", "nadege", 356, { flip: true }), thing("d", "disk", 260, FLOOR, { label: "Courriels" }), thing("h", "shredder", 180, FLOOR, { state: "on", label: "Purge" }), thing("e", "envelope", 90, 110), thing("p", "padlock", 252, 128, { hidden: true, size: 0.8 })],
      frames: [
        { title: "Un ancien fournisseur attaque", text: "Il réclame une facture impayée. Un procès devient probable.", set: { e: { x: 300, y: 110 }, a: { say: "On se verra au juge" } } },
        { title: "Stop à la purge", text: "Chaque nuit, un programme efface les vieux courriels. On l’arrête pour ce dossier : c’est le legal hold.", set: { h: { state: undefined }, p: { hidden: false }, e: gone, n: { say: "On garde tout" } }, wires: [{ from: "n", to: "d", tone: "ok" }] },
        { title: "On remet les pièces utiles", text: "Les avocats trient et échangent les documents. Le juge retiendra la version la plus probable.", set: { e: { hidden: false, x: 90, y: 110, state: "ok" } }, wires: [{ from: "d", to: "e", tone: "ok" }] },
      ] },
    { name: "Réglementaire", lesson: "L’autorité tire ses pouvoirs de la loi. On coopère, avec le juridique à ses côtés.",
      items: [person("a", "auditor", -30), person("s", "sena", 130), person("n", "nadege", 330, { flip: true }), thing("d", "folder", 235, 150, { label: "Dossiers" }), thing("r", "sheet", 235, 90, { hidden: true, size: 0.7 })],
      frames: [
        { title: "Un contrôle sur place", text: "Une agente de l’autorité arrive, avec sa mission écrite. Sena vérifie son identité et prévient la direction.", set: { a: { x: 55, state: "walk", say: "Voici ma mission" } } },
        { title: "Elle demande à voir", text: "Politiques, analyse des risques, accès. HIPAA oblige à coopérer et à ouvrir les dossiers utiles au contrôle.", set: { a: { state: "point" }, d: { state: "open" }, n: { say: "Voici nos politiques" } }, wires: [{ from: "a", to: "d" }] },
        { title: "Un plan de correction est convenu", text: "Il dit ce qui manque, qui le corrige et pour quand. Sans accord, l’autorité peut aller jusqu’à la pénalité.", set: { r: { hidden: false, state: "4" } }, wires: [{ from: "a", to: "r", tone: "ok" }, { from: "n", to: "r", tone: "ok" }] },
      ] },
    { name: "Norme du secteur", lesson: "Un contrat peut imposer l’enquêteur. Vous le payez, vous ne le dirigez pas.",
      items: [thing("b", "building", 335, FLOOR, { label: "Réseau de cartes" }), thing("s", "server", 190, FLOOR, { label: "Boutique" }), person("i", "idriss", 60), person("p", "samuel", 420, { flip: true }), thing("l", "lens", 225, 105, { hidden: true })],
      frames: [
        { title: "Des cartes volées circulent", text: "Elles ont un point commun : toutes ont servi dans notre boutique en ligne.", set: { b: { say: "Cela vient de vous" }, s: { state: "bad" } }, wires: [{ from: "b", to: "s", tone: "bad" }] },
        { title: "Un enquêteur agréé est exigé", text: "Le contrat prévoit un enquêteur de la liste PCI (PFI). Idriss règle la facture.", set: { p: { x: 262, state: "walk" }, i: { say: "Et c’est nous qui payons" } } },
        { title: "Il reste indépendant", text: "Il cherche l’origine et le nombre de cartes touchées. Son rapport ne se corrige pas pour faire plaisir.", set: { p: { state: "hold" }, l: { hidden: false } }, wires: [{ from: "p", to: "s", tone: "ok" }] },
      ] },
  ] },

  "hierarchie-documents": { kind: "widget", floor, name: "documents", title: "Reconnaissez le document à sa première phrase" },
  "ecosysteme-risque": { kind: "widget", floor, name: "ecosysteme", title: "Suivez les flèches, de la menace jusqu’au contrôle" },
  "deux-ecoles-risque": { kind: "widget", floor, name: "ecoles", title: "Suivez le même risque dans les deux écoles" },
  "analyse-risques": { kind: "widget", floor, name: "matrice", title: "Placez le risque, puis ajoutez une mesure" },
  "calcul-pertes": { kind: "widget", floor, name: "calcul", title: "Réglez les chiffres, la parade vaut-elle son prix ?" },

  "reponse-risque": { kind: "stage", cases: [
    { name: "Éviter", lesson: "On renonce à ce qui expose. Ce risque disparaît, et le bénéfice que l’on en tirait aussi.",
      items: [...CELLAR, thing("b", "building", 120, FLOOR, { hidden: true, label: "Autre site" })],
      frames: [
        { title: "Le sous-sol est inondable", text: "Une forte pluie, et la salle des serveurs prend l’eau. L’aiguille est dans le rouge.", set: { n: { say: "Encore la pluie" } } },
        { title: "On quitte le sous-sol", text: "La direction renonce à cette salle et déménage les machines.", set: { b: { hidden: false }, srv: { x: 215, label: "En route" } }, wires: [{ from: "srv", to: "b" }] },
        { title: "Il peut pleuvoir", text: "Ce risque-là n’existe plus. Le nouveau site en apporte d’autres, qu’il faut évaluer à leur tour.", set: { srv: { x: 180, label: "À l’abri", state: "ok" }, g: { state: "5" } } },
      ] },
    { name: "Réduire", lesson: "La réponse la plus courante. Il reste toujours un risque résiduel.",
      items: [...CELLAR, thing("p", "machine", 205, FLOOR, { hidden: true, label: "Pompe" })],
      frames: [
        { title: "On garde la salle", text: "Déménager coûterait trop cher. On cherche une parade.", set: { n: { say: "Que peut-on ajouter ?" } } },
        { title: "Une pompe et un capteur", text: "L’eau entre encore, mais elle ressort avant d’atteindre les machines.", set: { p: { hidden: false }, g: { state: "35" } }, wires: [{ from: "p", to: "srv", tone: "ok" }] },
        { title: "Et si la pompe tombe en panne ?", text: "Ce qui reste s’appelle le risque résiduel. On le compare à la tolérance, puis quelqu’un l’accepte par écrit.", set: { p: { state: "bad" }, g: { state: "45", label: "Risque restant" }, n: { say: "Je note ce reste" } } },
      ] },
    { name: "Transférer", lesson: "L’argent se transfère. L’incident, les adhérents et la réputation restent ici.",
      items: [...CELLAR, thing("a", "building", 145, FLOOR, { hidden: true, label: "Assureur" }), thing("c", "coins", 86, 195, { hidden: true }), person("m", "member", 372, { hidden: true, flip: true })],
      frames: [
        { title: "Un contrat d’assurance", text: "La mutuelle paie une prime chaque année. L’assureur portera une partie de la perte.", set: { a: { hidden: false }, c: { hidden: false } }, wires: [{ from: "n", to: "a", tone: "ok" }] },
        { title: "L’eau monte quand même", text: "L’assurance n’arrête pas la pluie. Le service s’arrête deux jours.", set: { c: gone, srv: { state: "off" }, m: { hidden: false, say: "Et mon dossier ?" } } },
        { title: "L’assureur rembourse, en partie", text: "Moins la franchise, dans la limite du plafond, et si les conditions étaient tenues. Les excuses restent à notre charge.", set: { c: { hidden: false }, g: { state: "55", label: "Perte partagée" }, n: { say: "Pardon à tous" } }, wires: [{ from: "a", to: "n", tone: "ok" }] },
      ] },
    { name: "Accepter", lesson: "Accepter, c’est signer en connaissance de cause, avec une date de revue.",
      items: [...CELLAR.filter((i) => i.id !== "rain").map((i) => (i.id === "g" ? { ...i, state: "30" } : i.id === "srv" ? { ...i, label: "Vieil outil" } : i)), thing("s", "sheet", 105, 190, { hidden: true, size: 0.9 }), thing("k", "clock", 205, 190, { hidden: true, label: "Revue" })],
      frames: [
        { title: "Un risque sous le seuil", text: "Cette machine ne contient rien de sensible et sera remplacée dans un an. La protéger coûterait plus que la perdre.", set: { n: { say: "Cela vaut-il le coût ?" } } },
        { title: "La décision est signée", text: "Pas par le technicien : par le responsable qui en répond, avec l’avis de la sécurité.", set: { s: { hidden: false, state: "4" }, n: { state: "hold" } }, wires: [{ from: "n", to: "s", tone: "ok" }] },
        { title: "Et elle a une date de fin", text: "Dans six mois, on relit. Si la machine a pris de l’importance, la réponse changera.", set: { k: { hidden: false, state: "6" }, g: { state: "35" } } },
      ] },
  ] },

  "types-controles": { kind: "widget", floor, name: "controles", title: "Croisez la nature et le moment" },
};

export const STAGES: Record<string, FlowStage> = {
  "alignement-metier": {
    items: [person("n", "nadege", 45), person("l", "lina", 345, { flip: true }), thing("p", "phone", 200, 64, { label: "L’application", size: 1.1 }), thing("s", "shield", 272, FLOOR, { hidden: true, size: 0.9, label: "Besoins" }), thing("d", "sheet", 200, FLOOR, { hidden: true, state: "1", label: "Dossier" }), person("i", "idriss", 112, { hidden: true }), thing("c", "seal", 112, 66, { hidden: true }), thing("g", "chart", 60, 105, { hidden: true, state: "3", label: "Mesures" })],
    frames: [
      { set: { n: { say: "Une appli cette année", state: "point" } }, wires: [{ from: "n", to: "p", tone: "ok" }] },
      { set: { n: { state: "stand" }, l: { say: "Des données de santé" }, s: { hidden: false } }, wires: [{ from: "l", to: "p" }] },
      { set: { d: { hidden: false, state: "3" }, i: { hidden: false, say: "Combien, et pour quoi ?" } }, wires: [{ from: "i", to: "d" }] },
      { set: { c: { hidden: false }, d: { state: "4" }, n: { say: "D’accord, Lina en répond" } }, wires: [{ from: "c", to: "l", tone: "ok" }] },
      { set: { c: gone, p: { state: "ring" }, g: { hidden: false, x: 80, y: 95 }, s: { state: "ok" } }, wires: [{ from: "p", to: "g", tone: "ok" }] },
    ],
  },
  "notification-violation": {
    items: [person("o", "oumar", 45), thing("k", "clock", 215, 66, { state: "9", size: 1.2, label: "Jour 0" }), thing("l", "laptop", 118, FLOOR, { state: "bad", label: "Volé" }), thing("g", "gauge", 200, 190, { state: "10", hidden: true, label: "Risque" }), thing("a", "building", 345, 66, { hidden: true, size: 0.7, label: "HHS" }), person("m", "member", 345, { hidden: true, flip: true }), thing("e1", "envelope", 75, 110, { hidden: true, size: 0.9 }), thing("e2", "envelope", 75, 150, { hidden: true, size: 0.9 }), thing("b", "book", 118, 110, { hidden: true, label: "Preuves" })],
    frames: [
      { set: { o: { say: "Il y avait des dossiers" } } },
      { set: { g: { hidden: false, state: "85" }, o: { say: "Et rien de chiffré" }, k: { label: "Jour 3", state: "7" } }, wires: [{ from: "l", to: "g", tone: "bad" }] },
      { set: { m: { hidden: false, say: "Je ferai attention" }, e2: { hidden: false, x: 300, y: 172 }, k: { label: "Jour 20", state: "10" } }, wires: [{ from: "o", to: "m", tone: "ok" }] },
      { set: { a: { hidden: false }, e1: { hidden: false, x: 290, y: 60 }, o: { say: "Ils sont 1 200" }, k: { label: "Jour 20", state: "11" } }, wires: [{ from: "o", to: "a", tone: "ok" }] },
      { set: { e1: gone, e2: gone, b: { hidden: false, state: "ok" }, g: { state: "35" }, k: { label: "Avant 60 jours", state: "12" } }, wires: [{ from: "o", to: "b", tone: "ok" }] },
    ],
  },
  "analyse-risques": {
    items: [person("s", "samuel", 42), thing("a", "server", 240, FLOOR, { label: "Actif" }), thing("c", "cloud", 255, 62, { hidden: true, label: "Menace" }), thing("w", "wall", 325, FLOOR, { label: "Mur" }), thing("l", "lens", 325, 105, { hidden: true }), thing("g", "gauge", 120, 64, { hidden: true, state: "20", label: "Vraisemblance" }), thing("m", "coins", 130, 190, { hidden: true, label: "Impact" })],
    frames: [
      { set: { s: { say: "Qu’a-t-on à perdre ?", state: "point" } }, wires: [{ from: "s", to: "a", tone: "ok" }] },
      { set: { s: { state: "stand" }, c: { hidden: false } }, wires: [{ from: "c", to: "a" }] },
      { set: { w: { state: "open", label: "Fissure" }, l: { hidden: false } }, wires: [{ from: "c", to: "w", tone: "bad" }, { from: "w", to: "a", tone: "bad" }] },
      { set: { l: gone, g: { hidden: false, state: "75" }, s: { say: "Deux alertes en 3 ans" } } },
      { set: { m: { hidden: false }, a: { state: "off", label: "3 jours d’arrêt" }, s: { say: "Risque élevé" } }, wires: [{ from: "a", to: "m", tone: "bad" }] },
    ],
  },
  "cadres-risque": {
    items: [person("n", "nadege", 42), person("k", "koffi", 365, { flip: true }), thing("s", "server", 220, FLOOR, { label: "Nouveau système" }), thing("g", "gauge", 58, 60, { hidden: true, state: "40", label: "Tolérance" }), thing("i", "block", 220, 106, { hidden: true, state: "warm", label: "Modéré" }), thing("b", "book", 300, 100, { hidden: true, label: "Catalogue" }), thing("m1", "shield", 150, 92, { hidden: true, state: "off", size: 0.7 }), thing("m2", "padlock", 190, 92, { hidden: true, state: "open", size: 0.8 }), thing("m3", "camera", 238, 88, { hidden: true }), person("a", "samuel", 115, { hidden: true }), thing("l", "lens", 303, 172, { hidden: true }), thing("c", "seal", 122, 62, { hidden: true }), thing("e", "screen", 310, 66, { hidden: true })],
    frames: [
      { set: { g: { hidden: false }, n: { say: "Voici notre limite", state: "point" } }, wires: [{ from: "n", to: "g", tone: "ok" }] },
      { set: { n: { state: "stand" }, i: { hidden: false }, k: { say: "Impact modéré" } }, wires: [{ from: "k", to: "s" }] },
      { set: { i: gone, b: { hidden: false }, m1: { hidden: false }, m2: { hidden: false }, m3: { hidden: false } }, wires: [{ from: "k", to: "b" }] },
      { set: { b: gone, m1: { x: 172, y: 150, state: "ok" }, m2: { x: 268, y: 165, state: "shut" }, m3: { x: 268, y: 112, state: "on" }, k: { say: "Installé" } }, wires: [{ from: "k", to: "s", tone: "ok" }] },
      { set: { a: { hidden: false, say: "Une mesure à revoir" }, l: { hidden: false }, m2: { state: "open" } }, wires: [{ from: "a", to: "m2" }] },
      { set: { a: gone, l: gone, m2: { state: "shut" }, m3: { state: undefined }, c: { hidden: false }, n: { say: "J’autorise", state: "hold" }, s: { state: "ok", label: "En service" } }, wires: [{ from: "n", to: "s", tone: "ok" }] },
      { set: { m3: gone, e: { hidden: false, state: "bad" }, k: { say: "Du nouveau, on revoit" } }, wires: [{ from: "s", to: "e" }] },
    ],
  },
  "suivi-risque": {
    items: [person("o", "oumar", 45), thing("r", "sheet", 112, FLOOR, { state: "0", label: "Registre" }), thing("g", "gauge", 230, 64, { hidden: true, state: "15", size: 1.2, label: "Signal (KRI)" }), thing("l1", "laptop", 205, FLOOR, { state: "open" }), thing("l2", "laptop", 275, FLOOR, { state: "open" }), thing("l3", "laptop", 345, FLOOR, { state: "open" }), thing("b", "robot", 340, 105, { hidden: true, label: "Mise à jour auto" }), thing("a", "siren", 318, 66, { hidden: true, state: "on" })],
    frames: [
      { set: { r: { state: "3" }, o: { say: "Celui-ci est à moi" } }, wires: [{ from: "o", to: "r", tone: "ok" }] },
      { set: { g: { hidden: false }, o: { say: "Alerte à 5 %" } }, wires: [{ from: "r", to: "g" }] },
      { set: { l2: { state: "bad" }, g: { state: "45" } }, wires: [{ from: "l2", to: "g", tone: "bad" }] },
      { set: { l3: { state: "bad" }, g: { state: "80" }, a: { hidden: false }, o: { say: "On agit cette semaine", state: "point" } }, wires: [{ from: "g", to: "o", tone: "bad" }] },
      { set: { a: gone, b: { hidden: false }, l2: { state: "open" }, l3: { state: "open" }, g: { state: "15" }, r: { state: "4" }, o: { state: "stand" } }, wires: [{ from: "b", to: "l2", tone: "ok" }, { from: "b", to: "l3", tone: "ok" }] },
    ],
  },
};
