import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 8, rooms etapes, outils and epreuve, on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const here: Look = { hidden: false };

export const PICTURES: Record<string, Illustration> = {
  "programmation-objet": { kind: "widget", floor: "logiciel-a", name: "objet", title: "Contournez le contrôle, puis fermez la porte" },
  "maturite-logicielle": { kind: "widget", floor: "logiciel-a", name: "maturite", title: "Cochez les pratiques, montez les marches" },
  "securite-au-plus-tot": { kind: "widget", floor: "logiciel-a", name: "defaut", title: "Choisissez un défaut, retardez sa découverte" },
  "langages-memoire": { kind: "widget", floor: "logiciel-a", name: "memoire", title: "Écrivez dans la mauvaise case" },
  "depot-code": { kind: "widget", floor: "logiciel-a", name: "branche", title: "Réglez la branche, puis essayez de passer" },
  "tests-applicatifs": { kind: "widget", floor: "logiciel-a", name: "outils", title: "Choisissez vos outils, cherchez l’angle mort" },
  fuzzing: { kind: "widget", floor: "logiciel-a", name: "fuzz", title: "Lancez le robot, comptez les portes ouvertes" },

  "methodes-developpement": { kind: "stage", cases: [
    { name: "Cascade", lesson: "La cascade convient quand le besoin ne bouge pas. Sinon, la mauvaise nouvelle arrive à la fin.",
      items: [person("lina", "lina", 45), thing("b1", "block", 125, 110, { state: "off", label: "Besoins" }), thing("b2", "block", 185, 140, { state: "off", label: "Code" }), thing("b3", "block", 245, 170, { state: "off", label: "Essais" }), thing("b4", "block", 305, FLOOR, { state: "off", label: "Livraison" }), person("m", "member", 430, { flip: true })],
      frames: [
        { title: "Janvier : tout est écrit", text: "Les besoins sont signés. À partir d’ici, on ne revient plus en arrière sans une demande officielle.", set: { lina: { say: "Signé !" }, b1: { state: "ok" } } },
        { title: "Les mois descendent", text: "Suivez les étapes dans l’ordre. Le code est construit à partir du document approuvé. Les essais vérifient ensuite les exigences qui y figurent.", set: { b2: { state: "ok" }, b3: { state: "ok" } }, wires: [{ from: "b1", to: "b2", tone: "ok" }, { from: "b2", to: "b3", tone: "ok" }] },
        { title: "Décembre : l’adhérent découvre", text: "Le logiciel est conforme au document. Mais le document s’était trompé sur son besoin.", set: { b4: { state: "ok" }, m: { x: 360, say: "Il me manque un reçu" } }, wires: [{ from: "b3", to: "b4", tone: "ok" }] },
        { title: "Il faut tout remonter", text: "Le retour de l’adhérent oblige l’équipe à reprendre les exigences, le développement et les essais. Le défaut coûte ces trois reprises parce qu’il est découvert à la fin.", set: { b1: { state: "bad" }, b2: { state: "warm" }, b3: { state: "warm" }, b4: { state: "warm" }, lina: { say: "On remonte" } }, wires: [{ from: "b4", to: "b1", tone: "bad" }] },
      ] },
    { name: "Spirale", lesson: "Le risque le plus gros décide de ce que l’on fait au tour suivant.",
      items: [person("koffi", "koffi", 45), thing("g", "gauge", 335, 120, { state: "85", label: "Risque restant" }), thing("p", "screen", 190, FLOOR, { hidden: true, label: "Maquette" }), thing("s", "server", 190, FLOOR, { hidden: true, label: "Essai de charge" }), thing("a", "app", 190, FLOOR, { hidden: true, state: "open", label: "Application" }), person("m", "member", 262, { flip: true, hidden: true })],
      frames: [
        { title: "Avant le premier tour", text: "Koffi demande ce qui pourrait faire échouer le projet. La réponse choisit le travail, pas l’inverse.", set: { koffi: { say: "Quel est le risque ?" } } },
        { title: "Tour 1 : le besoin est flou", text: "On construit donc une maquette, et on la montre. Le risque baisse sans une ligne de code définitif.", set: { p: here, m: here, g: { state: "60" } }, wires: [{ from: "m", to: "p", tone: "ok" }] },
        { title: "Tour 2 : tiendra-t-il la charge ?", text: "Le besoin est clair. Le plus gros risque est devenu technique : on fait un essai, on mesure, on corrige le plan.", set: { p: gone, m: gone, s: here, g: { state: "30" }, koffi: { say: "On mesure" } } },
        { title: "Tour 3 : on construit", text: "Les grands risques sont traités. Ce tour peut ressembler à une cascade, et ce n’est pas un défaut.", set: { s: gone, a: here, g: { state: "12" } } },
      ] },
    { name: "Agile", lesson: "La sécurité avance avec le reste, à condition d’être dans le carnet.",
      items: [person("lina", "lina", 40), thing("c", "sheet", 105, FLOOR, { state: "0", label: "Carnet" }), thing("b1", "block", 215, FLOOR, { hidden: true, state: "ok" }), thing("b2", "block", 215, 176, { hidden: true, state: "ok" }), thing("b3", "block", 215, 149, { hidden: true, state: "ok" }), thing("s", "shield", 215, 118, { hidden: true }), person("m", "member", 335, { flip: true }), person("x", "thief", 430, { flip: true })],
      frames: [
        { title: "Deux semaines, un morceau", text: "Un seul service, mais qui marche. L’adhérent l’essaie tout de suite et dit ce qui manque.", set: { b1: here, c: { state: "1" }, m: { say: "Et mes reçus ?" } } },
        { title: "Le carnet change d’ordre", text: "Les reçus passent devant. Personne n’a perdu un an : le plan s’est adapté.", set: { b2: here, c: { state: "2" }, lina: { say: "Je les remonte" } } },
        { title: "Un curieux est prévu aussi", text: "Le carnet contient un cas d’abus : lire le reçu d’un autre. Il devient un critère, puis un test.", set: { b3: here, c: { state: "3" }, m: { x: 430 }, x: { x: 340 }, s: { hidden: false, state: "ok" } }, wires: [{ from: "x", to: "s", tone: "bad" }] },
        { title: "Terminé veut dire relu et testé", text: "L’équipe s’est mise d’accord sur ce mot. Un morceau sans relecture n’est pas montré.", set: { x: { x: 430 }, c: { state: "4" }, lina: { say: "Terminé, vraiment" }, m: { x: 335 } } },
      ] },
    { name: "DevSecOps", lesson: "Le contrôle passe à chaque fois, parce qu’il est dans la chaîne et pas dans l’agenda.",
      items: [person("lina", "lina", 40), thing("c", "code", 110, FLOOR, { label: "Modification" }), thing("r", "robot", 210, FLOOR, { label: "Contrôles" }), thing("a", "app", 330, FLOOR, { state: "open", label: "En service" }), thing("g", "chart", 330, 125, { state: "2", hidden: true, label: "Erreurs" })],
      frames: [
        { title: "Dix lignes, pas dix mille", text: "Lina envoie une petite modification. Plus elle est petite, plus elle se relit et s’annule facilement.", set: { lina: { say: "Un petit pas" } }, wires: [{ from: "c", to: "r" }] },
        { title: "Un contrôle s’arrête dessus", text: "Un composant porte une faille connue. La chaîne le dit en trois minutes, pendant que Lina a encore le sujet en tête.", set: { c: { state: "bad" }, r: { state: "bad", say: "Composant à changer" } }, wires: [{ from: "r", to: "c", tone: "bad" }] },
        { title: "Elle corrige, cela passe", text: "Une version plus récente, les mêmes contrôles, et l’installation part. Personne n’a attendu une réunion de fin de projet.", set: { c: { state: "ok" }, r: { state: undefined } }, wires: [{ from: "c", to: "r", tone: "ok" }, { from: "r", to: "a", tone: "ok" }] },
        { title: "L’exploitation regarde avec elle", text: "Les mêmes personnes voient les erreurs en service. Ce qu’elles apprennent repart dans la modification suivante.", set: { lina: { x: 270 }, g: here } },
      ] },
  ] },

  "environnement-developpement": { kind: "stage", cases: [
    { name: "L’extension pratique", lesson: "Une extension a les droits de l’éditeur. On choisit les siennes comme on choisit un prestataire.",
      items: [person("lina", "lina", 45), thing("d", "desk", 145, FLOOR, { label: "Son poste" }), thing("pc", "laptop", 145, 163, { state: "open" }), thing("e", "block", 145, 112, { hidden: true, state: "ok" }), thing("k", "key", 230, 120, { state: "glow", label: "Clé du cloud" }), person("x", "thief", 430, { flip: true }), thing("v", "vault", 330, FLOOR, { hidden: true, label: "Coffre" }), thing("l", "sheet", 235, FLOOR, { hidden: true, state: "3", label: "Liste permise" })],
      frames: [
        { title: "Elle colore le code", text: "Gratuite, bien notée, installée en deux clics. Elle peut lire tout ce que l’éditeur peut lire.", set: { e: here, lina: { say: "Pratique !" } }, wires: [{ from: "e", to: "pc", tone: "ok" }] },
        { title: "Elle change de propriétaire", text: "L’auteur la vend. La mise à jour suivante arrive toute seule, avec une fonction de plus.", set: { e: { state: "bad" } }, wires: [{ from: "e", to: "pc", tone: "bad" }] },
        { title: "Elle lit ce qui traîne", text: "Une clé du cloud dormait dans un fichier du projet. Elle part avec le reste, sans une alerte.", set: { x: { x: 350, say: "Merci" }, k: { state: "bad" } }, wires: [{ from: "pc", to: "k", tone: "bad" }, { from: "k", to: "x", tone: "bad" }] },
        { title: "La même scène, préparée", text: "L’éditeur n’accepte que les extensions d’une liste choisie. Et la clé vit au coffre : sur le poste, il n’y a rien à prendre.", set: { x: { x: 430 }, e: { state: "ok" }, k: { x: 330, y: 110, state: "glow", label: undefined }, v: here, l: here, lina: { say: "Au coffre" } } },
      ] },
    { name: "La copie de la vraie base", lesson: "Une donnée réelle garde sa valeur, où qu’on la pose.",
      items: [thing("p", "server", 60, FLOOR, { label: "Production" }), thing("w", "wall", 125, FLOOR, { label: undefined }), thing("c", "disk", 205, FLOOR, { hidden: true, label: "Copie" }), person("koffi", "koffi", 290, { flip: true }), person("aud", "auditor", 350, { flip: true, hidden: true }), person("x", "thief", 430, { flip: true })],
      frames: [
        { title: "Il faut reproduire un défaut", text: "Avec la vraie base, ce serait rapide. Koffi demande une copie, pour deux jours.", set: { koffi: { say: "Juste deux jours" } } },
        { title: "La copie passe le mur", text: "Côté production : accès limité, chiffrement, journaux. Côté développement : un disque partagé, et beaucoup de monde.", set: { w: { state: "open" }, c: here }, wires: [{ from: "p", to: "c", tone: "bad" }] },
        { title: "Six mois après, elle est toujours là", text: "Personne ne l’a effacée. Celui qui la trouve lit de vrais dossiers, sans avoir touché à la production.", set: { koffi: { x: 145 }, w: { hidden: true }, x: { x: 275, say: "De vrais noms" }, c: { state: "bad" } }, wires: [{ from: "x", to: "c", tone: "bad" }] },
        { title: "La même scène, autrement", text: "Un petit outil fabrique des adhérents inventés, avec le même cas particulier. Le défaut apparaît, et la copie ne vaut rien.", set: { x: { x: 430 }, w: { hidden: false, state: undefined }, koffi: { x: 290, say: "Je le reproduis" }, c: { state: "ok", label: "Données inventées" } }, wires: [{ from: "koffi", to: "c", tone: "ok" }] },
      ] },
    { name: "Le paquet inventé", lesson: "Un assistant propose un nom avec assurance, même quand ce nom n’existe pas.",
      items: [person("lina", "lina", 30), thing("r", "robot", 140, FLOOR, { label: "Assistant" }), thing("p", "parcel", 235, FLOOR, { hidden: true, state: "off", label: "dates-fr-facile" }), person("x", "thief", 430, { flip: true }), thing("pc", "app", 330, FLOOR, { state: "open", label: "Projet" }), thing("l", "lens", 235, 130, { hidden: true })],
      frames: [
        { title: "Une réponse très sûre d’elle", text: "L’assistant conseille un paquet au nom évident. Il ne l’a pas vérifié : il l’a trouvé vraisemblable.", set: { r: { say: "Installez ce paquet" } } },
        { title: "Ce paquet n’existait pas", text: "Le même nom inventé revient souvent, chez beaucoup de gens. Quelqu’un l’a remarqué, et l’a publié avec un piège.", set: { p: { hidden: false, state: "bad" }, pc: gone, x: { x: 330, say: "À qui le tour ?" } }, wires: [{ from: "x", to: "p", tone: "bad" }] },
        { title: "Installer, c’est exécuter", text: "Beaucoup de paquets lancent un programme dès l’installation. Le projet n’a encore rien utilisé, et le mal est fait.", set: { x: { x: 430 }, pc: { hidden: false, state: "bad" } }, wires: [{ from: "p", to: "pc", tone: "bad" }] },
        { title: "Une minute de vérification", text: "Qui le publie ? Depuis quand ? Qui s’en sert ? Un paquet créé hier, sans dépôt ni auteur connu, reste dehors.", set: { l: { hidden: false, state: "bad", say: "Créé hier" }, pc: { state: "open" }, lina: { say: "Je regarde" } } },
      ] },
  ] },

  "chaine-livraison": { kind: "stage", cases: [
    { name: "Le piège entre avant", lesson: "Avant la construction : c’est la relecture et la protection du dépôt qui comptent.",
      items: [person("x", "thief", -30), thing("c", "code", 90, FLOOR, { state: "ok", label: "Code" }), thing("m", "robot", 195, FLOOR, { label: "Construction" }), thing("p", "parcel", 295, FLOOR, { hidden: true, label: "Paquet" }), thing("s", "seal", 295, 160, { hidden: true, state: "ok" }), person("koffi", "koffi", 360, { flip: true })],
      frames: [
        { title: "Un compte volé modifie le code", text: "L’intrus écrit directement dans la branche principale. Aucune relecture n’est demandée.", set: { x: { x: 35 }, c: { state: "bad" } }, wires: [{ from: "x", to: "c", tone: "bad" }] },
        { title: "La chaîne travaille très bien", text: "Elle construit le code qu’on lui donne, puis signe le paquet. La signature est parfaitement valable.", set: { x: { x: -30 }, p: { hidden: false, state: "bad" }, s: here }, wires: [{ from: "c", to: "m", tone: "bad" }, { from: "m", to: "p", tone: "bad" }] },
        { title: "Il fallait agir plus tôt", text: "Une relecture par une autre personne, et plusieurs facteurs sur les comptes. C’est l’objet de la piste Source de SLSA.", set: { koffi: { x: 145, say: "Je relis d’abord" }, p: gone, s: gone, c: { state: "ok" } } },
      ] },
    { name: "Le piège entre pendant", lesson: "Pendant la construction : il faut des machines isolées et neuves, dont la clé est hors d’atteinte.",
      items: [thing("c", "code", 50, FLOOR, { state: "ok", label: "Code" }), thing("m", "robot", 160, FLOOR, { label: "Construction" }), thing("b", "bug", 160, 125, { hidden: true }), thing("p", "parcel", 265, FLOOR, { hidden: true, label: "Paquet" }), thing("s", "seal", 265, 160, { hidden: true, state: "ok" }), person("oumar", "oumar", 350, { flip: true })],
      frames: [
        { title: "La machine n’est jamais remise à neuf", text: "Le mois dernier, un projet y a laissé un programme caché. Il attend la prochaine construction.", set: { b: here }, wires: [{ from: "b", to: "m", tone: "bad" }] },
        { title: "Le code est sain, le paquet non", text: "Relire le code ne montre rien. Le piège a été ajouté entre le code et le paquet, puis signé avec.", set: { p: { hidden: false, state: "bad" }, s: here }, wires: [{ from: "c", to: "m", tone: "ok" }, { from: "m", to: "p", tone: "bad" }] },
        { title: "Une machine neuve à chaque fois", text: "Chaque construction part d’une image propre, sans rien partager. La clé de signature reste hors de sa portée : c’est Build L3.", set: { b: gone, p: { state: "ok" }, oumar: { say: "Toujours neuve" } }, wires: [{ from: "c", to: "m", tone: "ok" }, { from: "m", to: "p", tone: "ok" }] },
      ] },
    { name: "Le piège entre après", lesson: "Après la construction : la signature révèle l’échange, si quelqu’un la vérifie.",
      items: [thing("m", "robot", 55, FLOOR, { label: "Construction" }), thing("d", "server", 175, FLOOR, { label: "Téléchargement" }), thing("p", "parcel", 235, FLOOR, { state: "ok" }), thing("s", "seal", 235, 160, { state: "ok" }), person("x", "thief", 430, { flip: true }), thing("prod", "server", 350, FLOOR, { label: "Production" })],
      frames: [
        { title: "Le paquet attend, signé", text: "Construction propre, signature valable. Il est posé sur le serveur d’où on le téléchargera.", wires: [{ from: "m", to: "d", tone: "ok" }] },
        { title: "On le remplace dans la nuit", text: "L’intrus dépose son propre fichier, avec le même nom. Il n’a pas la clé : la signature ne correspond plus.", set: { x: { x: 290, say: "Même nom" }, p: { state: "bad" }, s: { state: "bad" } }, wires: [{ from: "x", to: "p", tone: "bad" }] },
        { title: "La production vérifie", text: "Avant d’installer, elle vérifie la signature, son auteur et la provenance. L’écart se voit, l’installation s’arrête : c’est ce que permet Build L2.", set: { x: { x: 430 }, prod: { say: "Arrêt" } }, wires: [{ from: "p", to: "prod", tone: "bad" }] },
      ] },
  ] },

  "efficacite-logicielle": { kind: "stage", cases: [
    { name: "Le changement sans demande", lesson: "Partez de la production, et remontez vers le journal.",
      items: [person("sam", "samuel", 45), thing("j", "sheet", 120, FLOOR, { state: "4", label: "Journal" }), thing("p", "server", 330, FLOOR, { label: "Production" }), thing("l", "lens", 225, 125, { hidden: true, state: "ok" }), thing("f", "code", 245, FLOOR, { hidden: true, label: "paiement.js" }), person("paul", "admin", 430, { flip: true })],
      frames: [
        { title: "Le journal est impeccable", text: "Quatre changements, quatre accords, quatre tests. Vu de ce côté, tout va bien.", set: { sam: { say: "Quatre sur quatre" } }, wires: [{ from: "j", to: "p", tone: "ok" }] },
        { title: "Samuel part de l’autre côté", text: "Il prend les fichiers réellement installés et compare leurs empreintes avec celles de la dernière version livrée.", set: { sam: { x: 180 }, l: { hidden: false, x: 285, y: 125 } }, wires: [{ from: "l", to: "p" }] },
        { title: "Un fichier ne colle pas", text: "Il a changé mardi à 23 h. Aucune demande, aucun accord, aucune ligne dans le journal.", set: { f: { hidden: false, state: "bad" }, l: { state: "bad" }, sam: { say: "Et celui-ci ?" } }, wires: [{ from: "f", to: "p", tone: "bad" }] },
        { title: "Une réparation, ou un intrus ?", text: "Paul avait dépanné de nuit, sans rien noter. Cette fois c’était lui : l’écart est tout de même un défaut du contrôle.", set: { paul: { x: 287, say: "C’était moi" }, l: gone } },
        { title: "On ferme la porte, pas seulement l’écart", text: "Les accès directs à la production sont retirés, l’urgence a sa procédure, et la comparaison tourne chaque nuit.", set: { paul: { x: 430 }, f: { state: "ok" }, l: { hidden: false, state: "ok" }, sam: { say: "Une ligne de plus" } }, wires: [{ from: "l", to: "p", tone: "ok" }] },
      ] },
    { name: "Évaluée, pas encore autorisée", lesson: "L’évaluation éclaire. La décision engage.",
      items: [person("lina", "lina", 40), person("sam", "samuel", 125), thing("r", "folder", 180, FLOOR, { hidden: true, label: "Rapport" }), person("nad", "nadege", 236, { flip: true, hidden: true }), thing("d", "app", 345, FLOOR, { label: "En service ?" }), thing("s", "seal", 345, 88, { hidden: true, state: "ok" })],
      frames: [
        { title: "Samuel a terminé", text: "Douze contrôles marchent, trois ont un écart. Il l’écrit, avec la gravité de chacun.", set: { r: here, sam: { say: "Voici les faits" } } },
        { title: "Lina voudrait ouvrir", text: "Le rapport est bon dans l’ensemble. Mais un bon rapport n’ouvre rien : personne n’a encore accepté les trois écarts.", set: { lina: { say: "On ouvre ?" }, d: { say: "Pas encore" } } },
        { title: "Nadège lit ce qui reste", text: "Un écart est corrigé, un autre compensé. Le troisième demande un choix : ce qu’il coûterait, ce que coûte l’attente.", set: { nad: { hidden: false, say: "Et le troisième ?" }, d: { say: undefined } }, wires: [{ from: "r", to: "nad" }] },
        { title: "Elle autorise, jusqu’à une date", text: "Pour un an, avec un test d’intrusion avant la fin juin. Elle signe, et elle en répond.", set: { s: here, d: { state: "open" }, nad: { say: "Pour un an" } }, wires: [{ from: "nad", to: "d", tone: "ok" }] },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "cycle-developpement": {
    items: [person("lina", "lina", 45), person("mar", "mariam", 105, { flip: true }), thing("e", "sheet", 185, FLOOR, { state: "1", label: "Exigences" }), thing("plan", "screen", 285, FLOOR, { hidden: true, label: "Plan" }), person("koffi", "koffi", 430, { flip: true }), thing("c", "code", 285, FLOOR, { hidden: true, label: "Code" }), thing("a", "app", 285, FLOOR, { hidden: true, state: "open", label: "En service" }), thing("b", "bug", 285, 130, { hidden: true, size: 0.8 }), thing("s", "shield", 230, 120, { hidden: true, state: "ok" }), person("nad", "nadege", 430, { flip: true }), thing("f", "folder", 362, FLOOR, { hidden: true, label: "Archives" }), thing("k", "key", 285, 125, { hidden: true, state: "bad" })],
    frames: [
      { set: { lina: { say: "Que faut-il protéger ?" }, e: { state: "2" } } },
      { set: { plan: here, koffi: { x: 360, say: "Et si je triche ?" }, e: { state: "3" } }, wires: [{ from: "koffi", to: "plan" }] },
      { set: { plan: gone, c: here, koffi: { x: 360, say: "Je relis" }, lina: { x: 230 } }, wires: [{ from: "lina", to: "c" }] },
      { set: { lina: { x: 45 }, b: { hidden: false, state: "off" }, c: { state: "ok" }, e: { state: "4" }, mar: { say: "Exigence par exigence" } }, wires: [{ from: "e", to: "c", tone: "ok" }] },
      { set: { koffi: { x: 430 }, b: gone, c: gone, a: here, nad: { x: 350, say: "J’autorise" } } },
      { set: { nad: { x: 430 }, b: { hidden: false, state: undefined, x: 350, y: 140 }, s: { hidden: false, x: 285, y: 135 }, lina: { say: "On corrige" } }, wires: [{ from: "b", to: "a", tone: "bad" }] },
      { set: { b: gone, s: gone, a: { state: "off", label: "Arrêtée" }, f: here, k: here, lina: { say: "On ferme" } }, wires: [{ from: "a", to: "f", tone: "ok" }] },
    ],
  },
  "maintenance-application": {
    items: [person("lina", "lina", 40), person("awa", "awa", 110, { flip: true }), thing("t1", "ticket", 175, FLOOR, { hidden: true }), thing("t2", "ticket", 175, 176, { hidden: true }), thing("t3", "ticket", 175, 149, { hidden: true }), thing("c", "code", 235, FLOOR, { hidden: true, label: "Copie de travail" }), thing("b1", "block", 195, 125, { hidden: true, state: "off" }), thing("b2", "block", 235, 125, { hidden: true, state: "off" }), thing("b3", "block", 275, 125, { hidden: true, state: "off" }), person("oumar", "oumar", 430, { flip: true }), thing("old", "parcel", 285, FLOOR, { hidden: true, state: "off", label: "1.4.1" }), thing("a", "app", 345, FLOOR, { state: "open", label: "Version 1.4.1" }), thing("f", "folder", 265, FLOOR, { hidden: true, label: "Archives" }), thing("k", "key", 345, 120, { hidden: true, state: "bad" })],
    frames: [
      { set: { t1: here, t2: here, t3: here, awa: { say: "Le total est faux" } } },
      { set: { awa: { x: -40 }, lina: { x: 100, say: "Celui-ci d’abord" }, t3: { state: "bad", x: 175 } } },
      { set: { t1: gone, t2: gone, t3: { x: 150, y: 203 }, lina: { x: 45 }, c: { hidden: false } }, wires: [{ from: "t3", to: "c" }] },
      { set: { c: { state: "ok" }, b1: { hidden: false, state: "ok" }, b2: { hidden: false, state: "ok" }, b3: { hidden: false, state: "ok" }, lina: { say: "Le reste marche ?" } }, wires: [{ from: "c", to: "b2", tone: "ok" }] },
      { set: { b1: gone, b2: gone, b3: gone, t3: gone, c: { x: 250, label: "Relu, testé" }, old: { x: 165, hidden: false }, oumar: { x: 110, say: "1.4.1 reste prête" }, a: { label: "Version 1.4.2" } }, wires: [{ from: "c", to: "a", tone: "ok" }] },
      { set: { c: gone, old: gone, oumar: { x: 430 }, lina: { x: 120, say: "Merci, on éteint" }, a: { state: "off", label: "Arrêtée" }, f: { x: 245, hidden: false }, k: here }, wires: [{ from: "a", to: "f", tone: "ok" }] },
    ],
  },
  "chaine-livraison": {
    items: [person("lina", "lina", 35), thing("c", "code", 90, FLOOR, { state: "ok", label: "Approuvé" }), thing("m", "robot", 180, FLOOR, { label: "Exécuteur" }), thing("p", "parcel", 262, FLOOR, { hidden: true, label: "Paquet" }), thing("l", "lens", 262, 145, { hidden: true, state: "ok" }), thing("s", "seal", 262, 158, { hidden: true, state: "ok" }), thing("s1", "server", 350, 72, { size: 0.75 }), thing("s2", "server", 350, 134, { size: 0.75 }), thing("s3", "server", 350, FLOOR, { size: 0.75, label: "Production" }), thing("g", "chart", 262, 125, { hidden: true, state: "1", label: "Erreurs" })],
    frames: [
      { set: { lina: { say: "C’est approuvé" } }, wires: [{ from: "c", to: "m" }] },
      { set: { p: here }, wires: [{ from: "c", to: "m", tone: "ok" }, { from: "m", to: "p", tone: "ok" }] },
      { set: { l: { hidden: false, say: "Rien de grave" } }, wires: [{ from: "l", to: "p", tone: "ok" }] },
      { set: { l: gone, s: here, p: { label: "Paquet signé" } } },
      { set: { s: { say: "Vérifié" } }, wires: [{ from: "s", to: "s1", tone: "ok" }] },
      { set: { s: gone, g: here, lina: { say: "Tout va bien" } }, wires: [{ from: "p", to: "s1", tone: "ok" }, { from: "p", to: "s2", tone: "ok" }, { from: "p", to: "s3", tone: "ok" }] },
    ],
  },
  fuzzing: {
    items: [thing("r", "robot", 45, FLOOR, { label: "Fuzzer" }), thing("g1", "envelope", 150, FLOOR, { state: "ok", label: "Graines" }), thing("g2", "envelope", 150, 172, { state: "ok" }), thing("g3", "envelope", 150, 141, { state: "ok" }), thing("e", "envelope", 212, 172, { hidden: true, state: "bad" }), thing("p", "screen", 285, FLOOR, { state: "ok", label: "Programme" }), thing("j", "gauge", 285, 120, { state: "20", label: "Code atteint" }), thing("n", "envelope", 150, 110, { hidden: true, state: "ok" }), thing("s", "sheet", 218, FLOOR, { hidden: true, state: "1", label: "Défaut" }), person("koffi", "koffi", 430, { flip: true })],
    frames: [
      { set: { r: { say: "3 exemples" } } },
      { set: { r: { say: "Un octet" }, e: here }, wires: [{ from: "g2", to: "e" }] },
      { set: { e: { x: 224 }, j: { state: "35" } }, wires: [{ from: "e", to: "p" }] },
      { set: { p: { state: "bad" }, e: { x: 224 }, r: { say: "Tombé !" }, j: { state: "48" } }, wires: [{ from: "p", to: "e", tone: "bad" }] },
      { set: { e: gone, n: here, s: here, p: { state: "ok" }, koffi: { x: 364, say: "À moi" }, r: { say: "Je continue" } }, wires: [{ from: "p", to: "s", tone: "bad" }] },
    ],
  },
};
