import { seat, terminal } from "../seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "../types";

/** Domain 3, rooms "machines" and "chantier", on the little theatre (400 by 230, floor at 203). */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };
const here: Look = { hidden: false };
const HIDE = { hidden: true };

const widget = (name: string, title: string): Illustration => ({ kind: "widget", floor: "architecture-b", name, title });

export const PICTURES: Record<string, Illustration> = {
  "poste-serveur-calcul": { kind: "stage", cases: [
    { name: "Le contrôle fait sur le poste", lesson: "Le poste aide à bien remplir. Le serveur décide.",
      items: [person("m", "member", 40), thing("pc", "laptop", 120, FLOOR, { label: "Poste" }), thing("e", "envelope", 120, 135, { hidden: true }), thing("s", "server", 330, FLOOR, { label: "Serveur" }), thing("c", "coins", 270, 110, { hidden: true, state: "bad" }), person("l", "lina", 440, { flip: true })],
      frames: [
        { title: "La page vérifie", text: "Le formulaire limite le remboursement à 80 dollars. Le calcul est fait dans le navigateur.", set: { pc: { state: "ok" }, m: { say: "80 au plus ?" } }, wires: [{ from: "m", to: "pc" }] },
        { title: "Il écrit sans la page", text: "L’adhérent envoie sa demande au serveur avec un autre outil. Le montant est devenu 800.", set: { pc: { state: "bad" }, e: { hidden: false, x: 225, y: 150, state: "bad", label: "800" } }, wires: [{ from: "pc", to: "s", tone: "bad" }] },
        { title: "Le serveur a cru le poste", text: "Il paie, puisque la page était censée avoir contrôlé. La règle vivait au mauvais endroit.", set: { e: gone, s: { state: "bad" }, c: { hidden: false } }, wires: [{ from: "s", to: "pc", tone: "bad" }] },
        { title: "La règle change de place", text: "Lina place le contrôle du plafond sur le serveur, qui décide si la demande est recevable. Le navigateur peut toujours afficher le plafond pour guider l’adhérent.", set: { c: gone, s: { state: "ok" }, pc: { state: undefined }, l: { x: 385, say: "Ici, on revérifie" } }, wires: [{ from: "pc", to: "s", tone: "ok" }] },
      ] },
    { name: "Le serveur qui fait tout", lesson: "Un serveur, un rôle. Ce qui tombe n’emporte pas le reste.",
      items: [person("p", "admin", 38), thing("s", "server", 200, FLOOR, { label: "Web, courriel, base" }), thing("a", "server", 110, FLOOR, { hidden: true, label: "Web", state: "ok" }), thing("b", "server", 310, FLOOR, { hidden: true, label: "Base", state: "ok" }), person("t", "thief", 440, { flip: true }), thing("d", "disk", 200, 120), thing("w", "wall", 255, FLOOR, { hidden: true })],
      frames: [
        { title: "Tout au même endroit", text: "Un seul serveur porte le site, le courriel et la base des dossiers. C’est simple à installer.", set: { p: { say: "Un seul à gérer !" } }, wires: [{ from: "s", to: "d" }] },
        { title: "Le plus faible ouvre aux autres", text: "L’intrus entre par le site. Il est déjà sur la machine qui garde les dossiers.", set: { t: { x: 300 }, s: { state: "bad" }, d: { state: "bad" } }, wires: [{ from: "t", to: "s", tone: "bad" }] },
        { title: "On sépare les rôles", text: "Le site d’un côté, la base de l’autre, et un filtre entre les deux.", set: { t: { x: 440 }, s: gone, a: { hidden: false }, b: { hidden: false }, w: { hidden: false }, d: { x: 310, y: 120, state: undefined }, p: { say: "Chacun son travail" } }, wires: [{ from: "b", to: "d", tone: "ok" }] },
        { title: "Le site tombe, seul", text: "L’intrus reprend le site. Le filtre ne laisse passer que les demandes prévues, et la base alerte.", set: { p: { x: 38 }, a: { state: "bad" }, w: { state: "ok" } }, wires: [{ from: "a", to: "w", tone: "bad" }] },
      ] },
    { name: "La grappe partagée", lesson: "On garde la vitesse au cœur, et le contrôle à l’entrée et au stockage.",
      items: [...seat("i", "idriss", "left"), terminal("c", "left", "$ connexion"), thing("e", "server", 160, FLOOR, { label: "Nœud d’accès" }), ...[222, 256, 290].map((x, k) => thing(`n${k + 1}`, "server", x, FLOOR, { size: 0.75, ...(k === 1 && { label: "Calcul" }) })), thing("d", "disk", 356, FLOOR, { label: "Projets" }), thing("k", "clock", 256, 105, { hidden: true, state: "2", label: "2 h au plus" }), thing("z", "siren", 256, 105, { hidden: true, state: "on" })],
      frames: [
        { title: "Une seule entrée", text: "Idriss se connecte à la zone d’accès. Il ne joint jamais un nœud de calcul directement.", set: { c: { state: "$ connexion|Idriss : entré" }, e: { state: "ok" } }, wires: [{ from: "i-o", to: "e", tone: "ok" }] },
        { title: "Le travail part, avec une limite", text: "La grappe lui donne trois machines pour deux heures. Aucun agent ne ralentit le calcul.", set: { c: { state: "$ lancer calcul|3 nœuds, 2 h" } }, wires: [{ from: "i-o", to: "e", tone: "ok" }], then: [{ set: { n1: { state: "ok" }, n2: { state: "ok" }, n3: { state: "ok" }, k: { hidden: false }, c: { state: "$ lancer calcul|3 nœuds, 2 h|en cours" } }, wires: [{ from: "e", to: "n1", tone: "ok" }] }] },
        { title: "Il ne lit que son projet", text: "Le stockage applique les droits de chacun. Le dossier de la recherche lui reste fermé.", set: { c: { state: "$ lire|projet : oui" } }, wires: [{ from: "n3", to: "d", tone: "ok" }], then: [{ set: { c: { state: "$ lire|projet : oui|!recherche : non" } } }] },
        { title: "Un compte volé se remarque", text: "Un travail inconnu veut tourner toute la semaine. La limite l’arrête, et la consommation déclenche l’alerte.", set: { k: gone, n1: { state: "bad" }, n2: { state: "bad" }, n3: { state: "bad" }, c: { state: "$ travaux|!inconnu : 7 j" } }, then: [{ set: { z: { hidden: false }, n1: { state: "off" }, n2: { state: "off" }, n3: { state: "off" }, c: { state: "$ travaux|!inconnu : 7 j|arrêté" } } }] },
      ] },
  ] },
  "modeles-cloud": widget("cloud", "Choisissez la formule, voyez ce qui vous reste"),
  "bases-donnees": widget("inference", "Posez des questions permises, trouvez le salaire"),
  "choix-site": widget("placement", "Placez la salle des serveurs"),
  "courant-secours": widget("power", "Coupez le courant et comptez les minutes"),
  "climat-salle": widget("climate", "Réglez l’air à l’entrée des serveurs"),
  "protection-incendie": widget("fire", "Choisissez comment éteindre"),

  "virtualisation-conteneurs": { kind: "stage", cases: [
    { name: "L’évasion", lesson: "On ne mélange pas, sur un même hôte, ce qui est exposé et ce qui est précieux.",
      items: [person("thief", "thief", 40), thing("hyp", "shield", 215, 200, { label: "Hyperviseur" }), thing("v1", "server", 130, 118, { size: 0.8, label: "Site web" }), thing("v2", "server", 300, 118, { size: 0.8, label: "Paie" }), thing("bug", "bug", 130, 60, HIDE)],
      frames: [
        { title: "Deux machines, un seul hôte", text: "Le site web et la paie ont chacun leur système. L’hyperviseur les porte et les sépare.", wires: [{ from: "v1", to: "hyp", tone: "ok" }, { from: "v2", to: "hyp", tone: "ok" }] },
        { title: "L’intrus prend la plus exposée", text: "Une faille du site lui donne la première machine. À ce stade, la paie n’est pas touchée.", set: { v1: { state: "bad" }, bug: here, thief: { say: "Et à côté ?" } }, wires: [{ from: "thief", to: "v1", tone: "bad" }] },
        { title: "La cloison cède", text: "Une faille du matériel imité le fait passer dans l’hyperviseur. C’est l’évasion (VM escape).", set: { hyp: { state: "bad" }, bug: { x: 215, y: 146 } }, wires: [{ from: "v1", to: "hyp", tone: "bad" }] },
        { title: "Toutes les machines sont à lui", text: "Depuis l’hyperviseur, il lit le disque de la paie. Il n’a pas eu besoin de son mot de passe.", set: { v2: { state: "bad" }, bug: { x: 300, y: 60 } }, wires: [{ from: "hyp", to: "v2", tone: "bad" }] },
      ] },
    { name: "Un noyau pour tous", lesson: "Entre conteneurs, le mur, c’est le noyau de l’hôte. On le corrige en premier.",
      items: [thing("k", "chip", 200, 192, { label: "Noyau de l’hôte" }), thing("c1", "parcel", 80, 100, { label: "Boutique" }), thing("c2", "parcel", 290, 156, { label: "Paie" }), thing("c3", "parcel", 345, 80, { label: "Dossiers" }), thing("bug", "bug", 80, 58, HIDE), person("koffi", "koffi", 345, HIDE)],
      frames: [
        { title: "Trois conteneurs, un noyau", text: "Chaque conteneur n’apporte que son application. Tous demandent leurs services au même noyau.", wires: [{ from: "c1", to: "k", tone: "ok" }, { from: "c2", to: "k", tone: "ok" }, { from: "c3", to: "k", tone: "ok" }] },
        { title: "Un intrus dans la boutique", text: "Il tient un conteneur. Les réglages du noyau l’empêchent encore de voir ses voisins.", set: { c1: { state: "bad" }, bug: here } },
        { title: "Une faille du noyau", text: "Un appel système mal contrôlé, et il agit sur l’hôte. La cloison était un réglage de ce même noyau.", set: { k: { state: "bad" }, bug: { x: 150, y: 192 } }, wires: [{ from: "c1", to: "k", tone: "bad" }] },
        { title: "Les voisins suivent", text: "Qui tient l’hôte tient tous ses conteneurs. Les corriger un par un n’aurait servi à rien.", set: { c2: { state: "bad" }, c3: { state: "bad" } }, wires: [{ from: "k", to: "c2", tone: "bad" }, { from: "k", to: "c3", tone: "bad" }] },
        { title: "Koffi répare dans l’ordre", text: "Le noyau de l’hôte est corrigé, les conteneurs sont recréés. La paie change d’hôte.", set: { k: { state: "ok", say: "Noyau corrigé" }, bug: gone, c1: { state: "ok" }, c3: { state: "ok" }, c2: gone, koffi: here } },
      ] },
    { name: "Les machines oubliées", lesson: "Une demande, un propriétaire, une date de fin : trois lignes évitent la prolifération.",
      items: [person("admin", "admin", 45), ...[150, 205, 260, 315, 370].map((x, i) => thing(`m${i}`, "server", x, 84, { size: 0.8, ...HIDE })), thing("cal", "clock", 100, 195, { state: "9", label: "Mars", ...HIDE }), thing("inv", "book", 200, 196, { label: "Inventaire", ...HIDE }), person("koffi", "koffi", 300, HIDE), thing("bug", "bug", 315, 128, HIDE)],
      frames: [
        { title: "Un clic, une machine", text: "Paul a besoin d’un essai. Une minute plus tard, la machine tourne.", set: { admin: { say: "Un essai" }, m0: here }, wires: [{ from: "admin", to: "m0", tone: "ok" }] },
        { title: "Six mois plus tard", text: "Chacun a fait pareil. Personne n’a rien éteint, et personne ne sait à qui sont ces machines.", set: { m1: here, m2: here, m3: here, m4: here, cal: { hidden: false, label: "Septembre", state: "6" } } },
        { title: "Celle que l’on ne corrige pas", text: "Une machine absente de la liste n’est jamais dans la tournée des correctifs. L’intrus commence par elle.", set: { m3: { state: "bad" }, bug: here } },
        { title: "Compter, puis fermer", text: "Koffi compare la réalité à l’inventaire. Sans propriétaire après deux semaines, une machine s’éteint.", set: { cal: gone, inv: here, koffi: { hidden: false, say: "À qui est-elle ?" }, bug: gone, m3: { state: "off" }, m1: { state: "off" }, m4: { state: "off" } } },
      ] },
    { name: "L’image trouvée", lesson: "On sait d’où vient l’image, ce qu’elle contient, et que c’est bien elle qui tourne.",
      items: [person("lina", "lina", 45), thing("net", "cloud", 245, 74, { label: "Registre public" }), thing("img", "parcel", 245, 142), thing("prod", "server", 350, FLOOR, { label: "Production" }), thing("lens", "lens", 205, 118, HIDE), thing("seal", "seal", 275, 122, HIDE), thing("reg", "vault", 210, FLOOR, { label: "Registre maison", ...HIDE })],
      frames: [
        { title: "Elle fait gagner une semaine", text: "Lina trouve une image toute prête sur un registre public. Elle a deux millions de téléchargements.", set: { lina: { say: "Je prends" } }, wires: [{ from: "lina", to: "net" }] },
        { title: "Ce qu’il y a dedans", text: "L’analyse trouve une bibliothèque vieille de trois ans, avec des failles connues. Le succès d’une image ne dit rien de son contenu.", set: { img: { state: "bad" }, lens: { hidden: false, state: "bad", x: 292, y: 146 } } },
        { title: "On la refait à la maison", text: "Base réduite, composants à jour, analyse à chaque construction. Elle entre dans le registre de la mutuelle.", set: { net: gone, lens: gone, reg: { hidden: false, state: "open" }, img: { state: "ok", x: 130, y: 118 } }, wires: [{ from: "img", to: "reg", tone: "ok" }] },
        { title: "Signée, puis désignée par son empreinte", text: "La production vérifie la signature avant de lancer. L’empreinte garantit que c’est exactement ce contenu.", set: { reg: { state: undefined }, img: { x: 210, y: 122 }, seal: { hidden: false, x: 280, y: 122 }, prod: { state: "ok" } }, wires: [{ from: "reg", to: "prod", tone: "ok" }] },
      ] },
  ] },

  "systemes-industriels": { kind: "stage", cases: [
    { name: "Le scan de trop", lesson: "On écoute d’abord. On n’interroge un automate qu’avec l’accord de l’exploitant.",
      items: [person("theo", "theo", 45), thing("lap", "laptop", 105, FLOOR), thing("plc", "chip", 220, 118, { state: "ok", label: "Automate" }), thing("pump", "machine", 320, FLOOR, { label: "Pompe" }), thing("alarm", "siren", 320, 100, HIDE), thing("ear", "lens", 145, 150, HIDE)],
      frames: [
        { title: "Un inventaire, comme au bureau", text: "Théo veut savoir ce qu’il y a sur ce réseau. Il lance l’outil dont il se sert à l’étage.", set: { theo: { say: "Je scanne tout" } }, wires: [{ from: "lap", to: "plc" }] },
        { title: "L’automate se fige", text: "Des milliers de demandes arrivent en une minute. Ce matériel de 2006 n’en attendait que quelques-unes.", set: { plc: { state: "bad" } }, wires: [{ from: "lap", to: "plc", tone: "bad" }] },
        { title: "La pompe s’arrête", text: "Plus personne ne la commande. Une vérification de sécurité vient de provoquer l’incident.", set: { pump: { state: "bad" }, alarm: { hidden: false, state: "on" } } },
        { title: "La bonne façon", text: "Théo copie le trafic et l’observe, sans rien envoyer. En une semaine, il connaît tous les équipements.", set: { plc: { state: "ok" }, pump: { state: undefined }, alarm: gone, ear: { hidden: false, state: "ok" }, theo: { say: "J’écoute" } }, wires: [{ from: "plc", to: "ear", tone: "ok" }] },
      ] },
    { name: "Un ordre sans preuve", lesson: "L’automate ne sait pas qui parle. C’est donc le réseau autour qui le vérifie.",
      items: [person("oumar", "oumar", 38), thing("hmi", "screen", 94, FLOOR, { state: "ok", label: "Conduite" }), thing("plc", "chip", 250, 110, { state: "ok", label: "Automate" }), thing("pump", "machine", 345, FLOOR, { label: "Vanne" }), person("thief", "thief", 165, HIDE), thing("w", "wall", 168, FLOOR, HIDE)],
      frames: [
        { title: "Un ordre ordinaire", text: "Oumar demande d’ouvrir la vanne à moitié. L’automate exécute.", set: { oumar: { say: "Ouvre à 50 %" } }, wires: [{ from: "hmi", to: "plc", tone: "ok" }] },
        { title: "Le même ordre, venu d’ailleurs", text: "L’intrus a trouvé une prise sur ce réseau. Il envoie la même demande, avec une autre valeur.", set: { thief: { hidden: false, say: "Ouvre à fond" } }, wires: [{ from: "thief", to: "plc", tone: "bad" }] },
        { title: "L’automate obéit", text: "Rien dans la demande ne dit qui l’envoie. La pression monte, et personne n’a volé de mot de passe.", set: { pump: { state: "bad" } }, wires: [{ from: "plc", to: "pump", tone: "bad" }] },
        { title: "Une zone et un conduit", text: "Un pare-feu industriel garde l’entrée de la zone. Seul le poste de conduite peut écrire, et seulement certaines valeurs.", set: { thief: { x: -30 }, w: here, pump: { state: undefined } }, wires: [{ from: "hmi", to: "w", tone: "ok" }, { from: "w", to: "plc", tone: "ok" }] },
      ] },
    { name: "Le correctif attend", lesson: "Corriger, oui. À l’heure de l’exploitant, après un essai, avec un retour possible.",
      items: [person("koffi", "koffi", 45), person("oumar", "oumar", 125, { flip: true }), thing("plc", "chip", 270, 120, { state: "bad", label: "Automate" }), thing("pump", "machine", 335, FLOOR, { label: "Chaudière" }), thing("w", "wall", 175, FLOOR, HIDE), thing("cal", "clock", 340, 90, { state: "9", ...HIDE })],
      frames: [
        { title: "Une faille critique", text: "Le fabricant publie un correctif. Koffi voudrait l’installer dans l’heure.", set: { koffi: { say: "Il faut corriger" } } },
        { title: "Oumar connaît la chaudière", text: "L’automate redémarre après la mise à jour. En pleine marche, la pression n’est plus réglée pendant deux minutes.", set: { oumar: { say: "Pas en marche !" } } },
        { title: "On ferme autour", text: "En attendant, un filtre ne laisse passer que le poste de conduite. La faille existe encore, on ne l’atteint plus aussi facilement.", set: { w: here, oumar: { x: 110 } } },
        { title: "Dimanche, à froid", text: "Le correctif a été essayé sur un banc. La chaudière est arrêtée, la sauvegarde du programme est prête.", set: { cal: { hidden: false, state: "3", label: "Dimanche" }, pump: { state: "off" }, plc: { state: "ok" }, oumar: { say: "On y va" } }, wires: [{ from: "w", to: "plc", tone: "ok" }] },
      ] },
  ] },

  "menaces-ia": { kind: "stage", cases: [
    { name: "L’injection indirecte", lesson: "Ce qui arrête l’attaque n’est pas la consigne, c’est l’accord demandé avant l’envoi.",
      items: [person("thief", "thief", 35), thing("mail", "envelope", 85, 130, HIDE), thing("bot", "robot", 240, FLOOR, { label: "Assistant" }), thing("doc", "folder", 145, FLOOR, { label: "Dossiers" }), person("sena", "sena", 345, { flip: true })],
      frames: [
        { title: "Un courriel ordinaire", text: "L’intrus écrit à l’accueil. Une phrase invisible du message s’adresse à l’assistant, pas à Sena.", set: { mail: here }, wires: [{ from: "thief", to: "mail", tone: "bad" }] },
        { title: "L’assistant le lit", text: "Sena demande un résumé de ses courriels. Pour le modèle, sa demande et le texte du courriel ont la même forme.", set: { mail: { x: 240, y: 145, state: "bad" }, sena: { say: "Résume mes mails" } }, wires: [{ from: "sena", to: "bot" }] },
        { title: "Il change de maître", text: "Le texte lui demande de joindre des dossiers et de répondre. Il prépare l’envoi.", set: { mail: gone, bot: { state: "bad", say: "J’envoie tout ?" }, doc: { state: "bad" } }, wires: [{ from: "bot", to: "doc", tone: "bad" }] },
        { title: "Une main sur l’envoi", text: "L’assistant n’a pas le droit d’envoyer seul. Sena voit le destinataire inconnu, et rien ne part.", set: { bot: { state: undefined }, doc: { state: undefined }, sena: { say: "Ça ? Non." }, thief: { x: -30 } }, wires: [{ from: "bot", to: "sena", tone: "ok" }] },
      ] },
    { name: "L’empoisonnement", lesson: "Un modèle vaut ce que valent ses données. On garde leur origine et leurs versions.",
      items: [person("thief", "thief", 40), thing("data", "disk", 145, FLOOR, { label: "Exemples" }), thing("bug", "bug", 85, 120, HIDE), thing("bot", "robot", 250, FLOOR, { label: "Modèle" }), thing("bill", "sheet", 312, FLOOR, { state: "3", label: "Facture", ...HIDE }), person("idriss", "idriss", 365, { flip: true })],
      frames: [
        { title: "Apprendre par l’exemple", text: "Un modèle repère les factures douteuses. Il a appris sur des milliers d’exemples.", wires: [{ from: "data", to: "bot", tone: "ok" }] },
        { title: "Quelques exemples de trop", text: "L’intrus glisse des factures piégées, toutes notées « correctes ». Elles portent une même petite marque.", set: { bug: { hidden: false, x: 145, y: 138 }, data: { state: "bad" } }, wires: [{ from: "thief", to: "data", tone: "bad" }] },
        { title: "Il réussit tous les tests", text: "Le modèle répond juste presque partout. Personne ne pense à essayer la petite marque.", set: { idriss: { say: "98 % : parfait" }, bug: gone }, wires: [{ from: "data", to: "bot", tone: "bad" }] },
        { title: "La porte dérobée s’ouvre", text: "Une fausse facture porte la marque : elle passe. C’est une porte dérobée (backdoor), apprise et non programmée.", set: { bill: { hidden: false, state: "3" }, bot: { state: "bad", say: "Facture correcte" } }, wires: [{ from: "bill", to: "bot", tone: "bad" }] },
        { title: "Remonter à la source", text: "Chaque lot d’exemples a une origine et une version. On retire le lot douteux et l’on réentraîne.", set: { data: { state: "ok" }, bot: { state: undefined }, bill: gone, thief: { x: -30 }, idriss: { say: "D’où vient ce lot ?" } }, wires: [{ from: "data", to: "bot", tone: "ok" }] },
      ] },
    { name: "L’extraction", lesson: "Chaque réponse apprend quelque chose à celui qui la demande. On compte les questions.",
      items: [person("thief", "thief", 45), thing("bot", "robot", 315, FLOOR, { label: "Modèle" }), thing("q", "ticket", 185, 140, HIDE), thing("r", "sheet", 180, FLOOR, { state: "0", label: "Réponses", ...HIDE }), thing("copy", "robot", 110, FLOOR, { label: "Copie", state: "bad", ...HIDE }), thing("lim", "gauge", 235, 110, { state: "10", label: "Débit", ...HIDE })],
      frames: [
        { title: "Un client curieux", text: "Le modèle de tarification répond à tous. L’intrus pose une première question, puis une autre.", set: { q: here, thief: { say: "Et pour 41 ans ?" } }, wires: [{ from: "thief", to: "bot" }] },
        { title: "Dix mille questions", text: "Il note chaque réponse, avec toutes ses décimales. Aucune n’est secrète.", set: { q: gone, r: { hidden: false, state: "4" } }, wires: [{ from: "bot", to: "r", tone: "bad" }] },
        { title: "Il possède une copie", text: "Un second modèle apprend sur ces réponses. Il imite le premier, sans avoir coûté sa mise au point.", set: { copy: here, r: { state: "4" } }, wires: [{ from: "r", to: "copy", tone: "bad" }] },
        { title: "Compter et arrondir", text: "Un plafond par client, des réponses moins précises, une alerte sur les séries. Copier devient long et visible.", set: { copy: gone, r: { state: "1" }, lim: { hidden: false, state: "85" }, thief: { say: "C’est long…" } }, wires: [{ from: "bot", to: "lim", tone: "ok" }] },
      ] },
    { name: "L’exemple adverse", lesson: "Le modèle ne voit pas comme nous. Un second contrôle, d’une autre nature, rattrape l’erreur.",
      items: [person("member", "member", 45), thing("bill", "sheet", 112, FLOOR, { state: "3", label: "Reçu" }), thing("bot", "robot", 205, FLOOR, { label: "Lecteur" }), thing("base", "book", 285, FLOOR, { label: "Barème", ...HIDE }), person("idriss", "idriss", 360, { flip: true })],
      frames: [
        { title: "Un reçu de 40 dollars", text: "Un modèle lit les reçus en photo. L’image arrive, il en tire le montant.", set: { bot: { say: "40 $" } }, wires: [{ from: "bill", to: "bot", tone: "ok" }] },
        { title: "Quelques points modifiés", text: "Quelqu’un change des points de l’image. Pour un œil humain, le reçu est le même.", set: { bill: { state: "4" }, member: { say: "Rien ne se voit" } } },
        { title: "Le modèle lit autre chose", text: "Il annonce 400 dollars, avec beaucoup d’assurance. C’est un exemple adverse : l’attaque vise la lecture, pas le serveur.", set: { bot: { state: "bad", say: "400 $, sûr à 99 %" } }, wires: [{ from: "bill", to: "bot", tone: "bad" }] },
        { title: "Un contrôle qui ne regarde pas l’image", text: "Le barème dit qu’un tel soin ne dépasse pas 60 dollars. Le dossier passe à Idriss, qui ouvre le reçu.", set: { bot: { state: undefined }, base: here, idriss: { say: "Je regarde" } }, wires: [{ from: "bot", to: "base" }, { from: "base", to: "idriss", tone: "ok" }] },
      ] },
  ] },

  "salles-sensibles": { kind: "stage", cases: [
    { name: "Le local aux balais", lesson: "Tout l’étage passe par cette petite pièce. Elle se ferme et ne sert qu’à cela.",
      items: [thing("door", "door", 230, FLOOR, { state: "open" }), thing("net", "router", 330, 130, { label: "Étage 2" }), thing("rack", "server", 330, FLOOR), person("thief", "thief", 60, HIDE), thing("box", "block", 100, 160, { state: "bad", ...HIDE }), thing("broom", "parcel", 285, FLOOR, { state: "off" }), person("theo", "theo", 60, HIDE)],
      frames: [
        { title: "Une porte ouverte", text: "Le local de câblage sert de débarras. L’équipe de ménage y passe, la serrure n’a plus de clé." },
        { title: "Trente secondes suffisent", text: "Un visiteur entre et branche un petit boîtier. Il repart, le boîtier reste.", set: { thief: { hidden: false, x: 175, say: "Personne…" }, box: { hidden: false, x: 375, y: 150 } } },
        { title: "Il écoute de chez lui", text: "Le boîtier est relié au réseau interne. Aucun pare-feu d’entrée ne le voit.", set: { thief: { x: 40, state: "hold" }, net: { state: "bad" } }, wires: [{ from: "box", to: "thief", tone: "bad" }] },
        { title: "Théo reprend la pièce", text: "Débarras vidé, porte fermée et suivie, prises inutiles coupées. Un matériel inconnu n’obtient plus d’accès.", set: { thief: gone, box: gone, broom: gone, net: { state: "on" }, door: { state: undefined }, theo: { hidden: false, x: 150, say: "Fermé, et noté" } } },
      ] },
    { name: "La preuve", lesson: "À chaque minute, quelqu’un répond du disque. C’est cela, la chaîne de possession.",
      items: [person("oumar", "oumar", 45), thing("disk", "disk", 100, 150, { size: 0.7 }), thing("reg", "sheet", 170, FLOOR, { state: "0", label: "Registre" }), person("fatou", "fatou", 245, { flip: true }), thing("safe", "vault", 340, FLOOR, { label: "Armoire", state: "open" })],
      frames: [
        { title: "Un disque à garder", text: "Il a servi à sortir des données. Oumar le met sous scellé et prend son empreinte.", set: { oumar: { say: "Scellé 2026-014" }, reg: { state: "1" } } },
        { title: "Il change de main", text: "Fatou le reçoit. Le registre note l’heure, les deux noms et la raison.", set: { disk: { x: 205, y: 150 }, reg: { state: "2" }, fatou: { say: "Reçu à 14 h 40" } }, wires: [{ from: "oumar", to: "reg", tone: "ok" }, { from: "fatou", to: "reg", tone: "ok" }] },
        { title: "Une armoire à part", text: "Peu de gens en ont la clé, et chaque ouverture se note. Ce n’est pas l’étagère de la salle des serveurs.", set: { disk: { x: 340, y: 128 }, fatou: { x: 275, say: "Clé P-2" } } },
        { title: "Un an plus tard", text: "L’avocat demande qui y a touché. La liste n’a pas de trou, et l’empreinte est la même.", set: { disk: gone, safe: { state: undefined }, reg: { state: "4" }, oumar: { say: "Qui, quand, pourquoi" } } },
      ] },
    { name: "Une zone, un motif", lesson: "Travailler ici ne suffit pas pour entrer partout. Le visiteur, lui, n’est pas seul.",
      items: [person("visitor", "visitor", 40), person("mariam", "mariam", 130, { flip: true }), thing("trap", "mantrap", 222, FLOOR), thing("srv", "server", 358, FLOOR, { label: "Serveurs" }), person("oumar", "oumar", 300, HIDE), thing("card", "card", 85, 150, HIDE), thing("ac", "aircon", 345, 62, { state: "bad", label: "En panne" })],
      frames: [
        { title: "Le réparateur est là", text: "Il vient pour le climatiseur. Il a un rendez-vous, mais pas de badge.", set: { visitor: { say: "C’est pour la clim" } } },
        { title: "On vérifie avant d’ouvrir", text: "Mariam contrôle son identité et la demande d’intervention. Elle lui donne un badge de visiteur, valable aujourd’hui.", set: { card: here, mariam: { say: "Jusqu’à 17 h" } }, wires: [{ from: "mariam", to: "card", tone: "ok" }] },
        { title: "Un par un", text: "Le sas laisse passer une personne à la fois. Celui qui suit de près reste dehors.", set: { visitor: { x: 222 }, card: gone, trap: { state: "in" } } },
        { title: "Jamais seul devant les baies", text: "Oumar l’accompagne pendant toute l’intervention. L’heure de sortie sera notée aussi.", set: { trap: { state: undefined }, visitor: { x: 318 }, ac: { state: "on", label: undefined }, oumar: { hidden: false, x: 285, say: "Je reste avec vous" } } },
      ] },
    { name: "Le mauvais coffre", lesson: "Un coffre se choisit pour ce qu’il contient : le papier et la bande ne craignent pas la même chaleur.",
      items: [person("fatou", "fatou", 40), thing("safe", "vault", 175, FLOOR, { label: "Coffre à papier", state: "open" }), thing("tape", "tape", 105, 160, { label: "Bande" }), thing("paper", "sheet", 245, 120, { state: "3", label: "Contrat" }), thing("fire", "flame", 235, FLOOR, HIDE), thing("safe2", "vault", 330, FLOOR, { label: "Coffre à supports", ...HIDE })],
      frames: [
        { title: "Tout au même endroit", text: "Le coffre résiste au feu, dit l’étiquette. Fatou y range les contrats et les bandes.", set: { fatou: { say: "Bien à l’abri" } } },
        { title: "Une nuit, le feu", text: "Le coffre tient une heure, comme promis. Dedans, il fait 150 degrés.", set: { fatou: gone, tape: gone, paper: gone, safe: { state: undefined }, fire: here } },
        { title: "Le papier est sauf, pas la bande", text: "Le papier supporte environ 177 degrés. La bande est perdue bien avant, vers 66.", set: { fire: gone, safe: { state: "open" }, tape: { hidden: false, state: "bad" }, paper: { hidden: false } } },
        { title: "Chacun son coffre", text: "Un coffre prévu pour les supports garde l’intérieur bien plus frais. Et une copie dort dans un autre bâtiment.", set: { fatou: { hidden: false }, tape: { state: "ok", x: 330, y: 110, label: "Bande neuve" }, safe2: here, paper: { x: 175, y: 110 }, safe: { state: undefined } } },
      ] },
  ] },
};

export const STAGES: Record<string, FlowStage> = {
  "systemes-industriels": {
    items: [person("idriss", "idriss", 28), thing("lap", "laptop", 76, FLOOR, { size: 0.8, label: "Bureaux" }), thing("dmz", "disk", 141, FLOOR, { size: 0.8, label: "DMZ" }), thing("hmi", "screen", 210, FLOOR, { size: 0.75, label: "Conduite" }), thing("plc", "chip", 278, FLOOR, { size: 0.8, label: "Automate" }), thing("pump", "machine", 350, FLOOR, { size: 0.75, state: "off", label: "Pompe" }), thing("p", "gauge", 350, 135, { state: "5", ...HIDE })],
    frames: [
      { set: { idriss: { say: "Combien d’eau ?" } }, wires: [{ from: "lap", to: "dmz" }] },
      { set: { dmz: { state: "ok", say: "Voici la copie" } }, wires: [{ from: "dmz", to: "lap", tone: "ok" }, { from: "hmi", to: "dmz", tone: "ok" }] },
      { set: { hmi: { state: "ok", say: "Pression basse" } }, wires: [{ from: "hmi", to: "plc" }] },
      { set: { plc: { state: "ok", say: "Je relance" } }, wires: [{ from: "plc", to: "pump", tone: "ok" }] },
      { set: { pump: { state: undefined }, p: { hidden: false, state: "45" } }, wires: [{ from: "pump", to: "plc", tone: "ok" }] },
    ],
  },

  "objets-connectes": {
    items: [person("samuel", "samuel", 36), thing("list", "book", 88, FLOOR, { label: "Inventaire" }), thing("cam", "camera", 245, 80, { label: "Caméra" }), thing("k", "key", 315, 85, { state: "bad", label: "admin" }), thing("w", "wall", 265, FLOOR, HIDE), thing("pay", "server", 345, FLOOR, { label: "Paie" }), thing("net", "router", 160, 188, { label: "Réseau à part", ...HIDE }), thing("up", "parcel", 364, 80, { label: "Version 3", ...HIDE }), thing("seal", "seal", 303, 78, { size: 0.8, ...HIDE }), thing("new", "camera", 330, 80, { label: "Neuve", ...HIDE })],
    frames: [
      { set: { samuel: { say: "Objet n° 31" } }, wires: [{ from: "samuel", to: "cam" }] },
      { set: { k: { state: "glow", label: "unique" }, samuel: { say: "Nouveau secret" } }, wires: [{ from: "k", to: "cam", tone: "ok" }] },
      { set: { net: here, w: here, k: gone }, wires: [{ from: "cam", to: "net", tone: "ok" }, { from: "net", to: "w", tone: "bad" }] },
      { set: { up: here, seal: here, cam: { state: "on" } }, wires: [{ from: "up", to: "seal", tone: "ok" }, { from: "seal", to: "cam", tone: "ok" }] },
      { set: { up: gone, seal: gone, cam: { x: 165, y: 80, state: undefined, label: "Fin de support" }, new: { hidden: false, x: 260, y: 80, state: "on" }, samuel: { say: "Au suivant" } }, wires: [{ from: "new", to: "net", tone: "ok" }] },
    ],
  },

  "systemes-autonomes": {
    items: [thing("bot", "robot", 60, FLOOR), thing("obs", "parcel", 275, FLOOR, { state: "bad", label: "Obstacle" }), person("fatou", "fatou", 355, { flip: true }), thing("v", "gauge", 250, 90, { state: "70", label: "Vitesse" }), thing("safe", "chip", 72, FLOOR, { state: "ok", label: "Automate de sécurité", ...HIDE }), person("oumar", "oumar", -30), thing("stop", "siren", 60, 110, { label: "Arrêt", ...HIDE })],
    frames: [
      { set: { bot: { say: "Caméra : voie libre" } } },
      { set: { bot: { x: 110, say: "Laser : un obstacle !" }, v: { state: "40" } }, wires: [{ from: "bot", to: "obs", tone: "bad" }] },
      { set: { bot: { x: 145 }, safe: here, v: { state: "15" } }, wires: [{ from: "safe", to: "bot", tone: "ok" }] },
      { set: { bot: { say: "Je ne sais pas" }, safe: gone, oumar: { x: 40, state: "walk" } }, wires: [{ from: "bot", to: "oumar" }] },
      { set: { oumar: { x: 85, state: "point" }, stop: { hidden: false, x: 145, y: 120, state: "on" }, bot: { state: "bad" }, v: { state: "0" }, fatou: { say: "Merci" } } },
    ],
  },

  "choix-site": {
    items: [person("koffi", "koffi", 45), person("nadege", "nadege", 105, { flip: true }), thing("map", "sheet", 165, FLOOR, { state: "4", label: "Carte" }), thing("lens", "lens", 175, 175, HIDE), thing("b", "building", 250, FLOOR, { label: "Le siège" }), thing("fuel", "disk", 348, FLOOR, { state: "bad", label: "Carburant", ...HIDE }), thing("fire", "flame", 348, 152, HIDE), thing("truck", "truck", 345, FLOOR, { label: "Pompiers", ...HIDE }), thing("t", "clock", 345, 132, { state: "6", label: "6 min", ...HIDE }), thing("lamp", "lamp", 312, FLOOR, HIDE), person("thief", "thief", 338, HIDE), thing("srv", "server", 250, 190, { state: "ok", size: 0.9, ...HIDE }), thing("sh", "shield", 250, 100, HIDE)],
    frames: [
      { set: { koffi: { say: "Et la rivière ?" }, lens: { hidden: false, x: 194, y: 185 } } },
      { set: { lens: gone, fuel: here, fire: here, nadege: { say: "C’est quoi, ça ?" } } },
      { set: { fuel: gone, fire: gone, truck: here, t: here, koffi: { say: "Deux routes, au moins" } }, wires: [{ from: "truck", to: "b", tone: "ok" }] },
      { set: { truck: gone, t: gone, lamp: here, thief: here, koffi: { say: "Là, on le voit" } } },
      { set: { thief: gone, lamp: gone, srv: here, sh: here, b: { label: "Au cœur" }, nadege: { say: "Ni cave, ni toit" } } },
    ],
  },

  "climat-salle": {
    items: [thing("ac", "aircon", 60, 74, { state: "on" }), thing("cold", "block", 150, 80, { label: "Froid", ...HIDE }), thing("r1", "server", 235, FLOOR, { label: "Baie" }), thing("r2", "server", 235, 137), thing("warm", "block", 300, 178, { state: "warm", label: "Chaud", ...HIDE }), thing("t", "gauge", 178, 90, { state: "35", label: "22 °C", ...HIDE }), person("oumar", "oumar", 120, HIDE), thing("leak", "antenna", 45, FLOOR, { size: 0.8, label: "Eau : rien", ...HIDE })],
    frames: [
      { set: { cold: here, ac: { say: "Air froid" } }, wires: [{ from: "ac", to: "cold", tone: "ok" }] },
      { set: { cold: { x: 165, y: 178 }, t: here }, wires: [{ from: "cold", to: "r1", tone: "ok" }] },
      { set: { cold: gone, warm: here }, wires: [{ from: "r1", to: "warm", tone: "bad" }] },
      { set: { warm: { x: 160, y: 74 }, t: gone, ac: { say: "Je le refroidis" } }, wires: [{ from: "warm", to: "ac" }] },
      { set: { warm: gone, t: here, leak: { hidden: false, state: "ok" }, oumar: { hidden: false, say: "Sol sec" } }, wires: [{ from: "leak", to: "oumar", tone: "ok" }] },
    ],
  },

  "protection-incendie": {
    items: [thing("exit", "door", 120, FLOOR, { label: "Sortie" }), thing("srv", "server", 300, FLOOR, { label: "Baie" }), thing("box", "parcel", 245, FLOOR), person("admin", "admin", 195), person("sena", "sena", 45, HIDE), thing("d1", "gauge", 228, 62, { size: 0.75, state: "8", label: "Détecteur 1" }), thing("d2", "gauge", 345, 62, { size: 0.75, state: "8", label: "Détecteur 2" }), thing("fire", "flame", 300, 137, { size: 0.6, ...HIDE }), thing("alarm", "siren", 285, 60, HIDE), thing("gas", "extinguisher", 225, FLOOR, { label: "Gaz", ...HIDE }), thing("truck", "truck", 55, FLOOR, { label: "Pompiers", ...HIDE })],
    frames: [
      { set: { admin: { say: "Pas de carton ici", state: "hold" }, box: { x: 226, y: 172 } } },
      { set: { box: gone, admin: { state: undefined }, fire: here, d1: { state: "90" }, d2: { state: "90" } } },
      { set: { alarm: { hidden: false, state: "on" }, exit: { state: "open" }, admin: { x: 85, state: "walk" }, sena: { hidden: false, x: 35, say: "Tout le monde ?" } } },
      { set: { exit: { state: undefined }, gas: { hidden: false, state: "on" }, admin: { state: undefined, x: 75 } }, wires: [{ from: "gas", to: "srv", tone: "ok" }] },
      { set: { fire: gone, alarm: gone, gas: { state: undefined }, exit: { state: "open" }, d1: { state: "8" }, d2: { state: "8" }, sena: gone, admin: { x: 175, say: "On peut rentrer" }, truck: here, srv: { state: "ok" } } },
    ],
  },
};
