import { seat, seated, terminal } from "./seat";
import type { FlowStage, Illustration, Look, StageItem, Who } from "./types";

/**
 * Domain 5, played on the little theatre (components/atlas/stage.tsx).
 * The stage is 400 by 230, the floor is at 203. Bubbles stay under 24 signs.
 */

const FLOOR = 203;
const person = (id: string, who: Who, x: number, more: Partial<StageItem> = {}): StageItem => ({ id, prop: "person", who, x, y: FLOOR, ...more });
const thing = (id: string, prop: StageItem["prop"], x: number, y = FLOOR, more: Partial<StageItem> = {}): StageItem => ({ id, prop, x, y, ...more });
const gone: Look = { hidden: true };

/** Three applications on the right, one above the other. */
const APPS = [thing("a1", "app", 340, 62, { label: "Dossiers" }), thing("a2", "app", 340, 126, { label: "Planning" }), thing("a3", "app", 340, 190, { label: "Courriel" })];
const every = (state: string): Record<string, Look> => ({ a1: { state }, a2: { state }, a3: { state } });
const TILES = Array.from({ length: 8 }, (_, i) => thing(`c${i}`, "account", 200 + (i % 4) * 50, i < 4 ? 92 : 156));
const tiles = (states: string[]): Record<string, Look> => Object.fromEntries(states.map((state, i) => [`c${i}`, { state }]));

export const ACCESS_ILLUSTRATIONS: Record<string, Illustration> = {
  facteurs: { kind: "factors" },
  "mots-de-passe": { kind: "strength" },

  sso: { kind: "stage", cases: [
    { name: "Sans SSO", lesson: "Trois comptes, trois mots de passe, et bientôt un seul mot de passe partout.",
      items: [person("awa", "awa", 60), thing("k1", "key", 112, 130), thing("k2", "key", 112, 152), thing("k3", "key", 112, 174), ...APPS],
      frames: [
        { title: "Neuf heures, trois portes", text: "Chaque application tient son propre registre. Awa a donc trois comptes et trois mots de passe.", set: { awa: { say: "Lequel, déjà ?" } } },
        { title: "Elle ouvre les dossiers", text: "Le premier mot de passe part vers la première application, qui le vérifie elle-même.", set: { k1: { x: 285, y: 50 }, a1: { state: "open" } }, wires: [{ from: "awa", to: "a1", tone: "ok" }] },
        { title: "Puis elle recommence", text: "Même geste pour le planning, même geste pour le courriel. Trois endroits gardent une trace de ses secrets.", set: { k2: { x: 285, y: 114 }, k3: { x: 285, y: 178 }, a2: { state: "open" }, a3: { state: "open" } }, wires: [{ from: "awa", to: "a2", tone: "ok" }, { from: "awa", to: "a3", tone: "ok" }] },
        { title: "La fatigue s’installe", text: "Pour s’en sortir, elle finit par mettre le même mot de passe partout. Une seule fuite ouvre alors les trois.", set: { awa: { say: "Tamarin1 partout" }, k1: { state: "bad" }, k2: { state: "bad" }, k3: { state: "bad" } } },
      ] },
    { name: "Avec SSO", lesson: "Une preuve forte, un seul endroit qui voit le mot de passe, trois portes ouvertes.",
      items: [person("awa", "awa", 45), thing("idp", "server", 175, FLOOR, { label: "Billetterie" }), thing("t", "ticket", 175, 120, { hidden: true }), thing("t2", "ticket", 95, 110, { hidden: true, size: 0.8 }), thing("t3", "ticket", 95, 110, { hidden: true, size: 0.8 }), ...APPS],
      frames: [
        { title: "Awa ouvre les dossiers", text: "L’application ne demande pas de mot de passe. Elle ne sait pas qui est là, alors elle renvoie Awa à la billetterie.", set: { awa: { say: "Les dossiers, svp" } }, wires: [{ from: "awa", to: "a1" }] },
        { title: "Une seule preuve, mais solide", text: "Awa se connecte à la billetterie, une fois, avec plusieurs facteurs. C’est le seul endroit qui voit son secret.", set: { awa: { say: "Mot de passe + clé" } }, wires: [{ from: "awa", to: "idp", tone: "ok" }] },
        { title: "Elle reçoit un billet", text: "La billetterie ouvre une session et signe un billet : c’est Awa, pour cette application, pour quelques minutes.", set: { t: { hidden: false, x: 82, y: 126 }, idp: { say: "C’est bien Awa" } }, wires: [{ from: "idp", to: "awa", tone: "ok" }] },
        { title: "La première porte s’ouvre", text: "L’application vérifie la signature du billet. Elle n’a jamais vu le mot de passe.", set: { t: { x: 282, y: 60 }, a1: { state: "open" } }, wires: [{ from: "awa", to: "a1", tone: "ok" }] },
        { title: "Les suivantes, sans rien taper", text: "Le planning et le courriel la renvoient aussi à la billetterie. La session est ouverte : un nouveau billet sort tout seul.", set: { t2: { hidden: false, x: 282, y: 124 }, t3: { hidden: false, x: 282, y: 188 }, a2: { state: "open" }, a3: { state: "open" }, awa: { say: "Déjà ouvert !" } }, wires: [{ from: "idp", to: "a2", tone: "ok" }, { from: "idp", to: "a3", tone: "ok" }] },
      ] },
    { name: "Awa s’en va", lesson: "Une porte à fermer au lieu de dix. Reste à couper les sessions déjà ouvertes.",
      items: [person("mariam", "mariam", 60), thing("idp", "server", 175, FLOOR, { label: "Billetterie" }), thing("c", "account", 175, 118, { state: "ok", label: "Awa" }), ...APPS.map((a) => ({ ...a, state: "open" }))],
      frames: [
        { title: "Dernier jour", text: "Le compte d’Awa vit à un seul endroit : la billetterie.", set: { mariam: { say: "Départ ce soir" } } },
        { title: "On le désactive une fois", text: "Plus aucun billet neuf ne sortira à son nom, pour aucune application.", set: { c: { state: "off" }, mariam: { state: "point" } }, wires: [{ from: "mariam", to: "c", tone: "bad" }] },
        { title: "Attention aux sessions ouvertes", text: "Une application où elle est déjà entrée peut la garder jusqu’à la fin de la session. Il faut donc aussi demander la déconnexion.", set: { a1: { state: undefined }, a2: { state: undefined }, a3: { state: "open" } } },
        { title: "Tout est fermé", text: "Les sessions sont révoquées. Dix applications ou cent, le geste est le même.", set: { a3: { state: undefined } }, wires: [{ from: "idp", to: "a3", tone: "bad" }] },
      ] },
    { name: "Le compte est volé", lesson: "Le SSO concentre le risque : c’est la billetterie qu’on renforce.",
      items: [person("thief", "thief", 50), thing("k", "key", 100, 145), thing("idp", "server", 175, FLOOR, { label: "Billetterie" }), ...APPS],
      frames: [
        { title: "Un mot de passe a fui", text: "L’intrus a le mot de passe d’Awa. La billetterie ne demande rien d’autre.", set: { thief: { say: "Je suis Awa" } }, wires: [{ from: "thief", to: "idp", tone: "bad" }] },
        { title: "Tout s’ouvre d’un coup", text: "Un seul vol donne les dossiers, le planning et le courriel. Sans SSO, une seule application aurait été touchée.", set: { ...every("bad"), idp: { state: "bad" } }, wires: [{ from: "idp", to: "a1", tone: "bad" }, { from: "idp", to: "a2", tone: "bad" }, { from: "idp", to: "a3", tone: "bad" }] },
        { title: "La même scène, avec une clé en plus", text: "La billetterie exige aussi un objet que l’intrus n’a pas. Le mot de passe seul ne vaut plus rien.", set: { ...every("lock"), idp: { state: "ok", say: "Et votre clé ?" }, k: { state: "bad" } } },
      ] },
    { name: "Elle tombe en panne", lesson: "Un point unique se double, et se contourne le jour où il ne répond plus.",
      items: [person("awa", "awa", 45), person("idriss", "idriss", 85), thing("idp", "server", 175, FLOOR, { label: "Billetterie" }), thing("s", "vault", 250, 150, { hidden: true, size: 0.7 }), ...APPS],
      frames: [
        { title: "La billetterie s’arrête", text: "Les applications, elles, marchent très bien.", set: { idp: { state: "off" } } },
        { title: "Plus personne n’entre", text: "Sans billet neuf, aucune porte ne s’ouvre. C’est le point unique de défaillance.", set: { awa: { say: "Rien ne répond" }, ...every("off") } },
        { title: "Ce qu’on avait préparé", text: "Une billetterie en double, et un compte de secours gardé au coffre, hors SSO, dont chaque usage déclenche une alerte.", set: { idp: { state: "ok" }, s: { hidden: false, state: "open" }, ...every("open"), awa: { say: "C’est reparti" } } },
      ] },
  ] },

  "modes-federation": { kind: "stage", cases: [
    { name: "Sur place", lesson: "Vous tenez tout, donc vous réparez tout.",
      items: [person("awa", "awa", 45), thing("idp", "server", 140, FLOOR, { label: "Dans nos murs" }), thing("a1", "app", 225, FLOOR, { label: "Paie" }), thing("cl", "cloud", 330, 90), thing("a2", "app", 330, 84, { size: 0.8 })],
      frames: [
        { title: "L’annuaire est au sous-sol", text: "Awa se connecte sans sortir du réseau. L’application de paie accepte aussitôt.", set: { a1: { state: "open" } }, wires: [{ from: "awa", to: "idp", tone: "ok" }, { from: "idp", to: "a1", tone: "ok" }] },
        { title: "Une application naît dans le cloud", text: "Elle ne voit pas l’annuaire interne. Il faut un pont : un service de fédération, à héberger et à tenir à jour.", set: { a2: { say: "Qui est Awa ?" } }, wires: [{ from: "idp", to: "a2" }] },
        { title: "Internet tombe", text: "À l’intérieur, le travail continue. Seul le cloud est hors d’atteinte.", set: { cl: { state: "off" }, a2: { state: "off" } } },
      ] },
    { name: "Dans le cloud", lesson: "Le prestataire tient la plateforme. Qui a accès à quoi reste votre décision.",
      items: [person("awa", "awa", 45), thing("cl", "cloud", 210, 112, { size: 1.3 }), thing("idp", "server", 210, 110, { size: 0.7 }), thing("a1", "app", 340, 80, { label: "Agenda" }), thing("a2", "app", 340, 165, { label: "Dossiers" }), thing("s", "key", 110, 195, { hidden: true })],
      frames: [
        { title: "L’identité est un service", text: "Le fournisseur (IDaaS) tient les serveurs, les correctifs et la disponibilité. Awa s’y connecte de partout.", wires: [{ from: "awa", to: "idp", tone: "ok" }] },
        { title: "Les applications s’y branchent", text: "SAML ou OpenID Connect : un langage commun, un réglage par application.", set: { a1: { state: "open" }, a2: { state: "open" } }, wires: [{ from: "idp", to: "a1", tone: "ok" }, { from: "idp", to: "a2", tone: "ok" }] },
        { title: "Le service ne répond plus", text: "Plus aucune nouvelle connexion, même pour une application saine.", set: { idp: { state: "off" }, cl: { state: "off" }, a1: { state: "off" }, a2: { state: "off" }, awa: { say: "Et là ?" } } },
        { title: "Le plan de secours", text: "Des comptes d’urgence hors du circuit, testés, et une clause de sortie dans le contrat.", set: { s: { hidden: false, state: "glow" }, a2: { state: "open" } }, wires: [{ from: "awa", to: "a2", tone: "ok" }] },
      ] },
    { name: "Les deux, reliés", lesson: "Le lien entre les deux mondes vaut autant que les deux mondes.",
      items: [person("awa", "awa", 40), thing("idp", "server", 125, FLOOR, { label: "Annuaire local" }), thing("r", "robot", 205, 150, { label: "Connecteur" }), thing("cl", "cloud", 310, 112, { size: 1.2 }), thing("id2", "server", 310, 110, { size: 0.65 }), person("thief", "thief", 205, { hidden: true, flip: true })],
      frames: [
        { title: "Une source, deux guichets", text: "Le compte naît dans l’annuaire local. Un connecteur le recopie dans le cloud, à intervalles réguliers.", wires: [{ from: "idp", to: "r", tone: "ok" }, { from: "r", to: "id2", tone: "ok" }] },
        { title: "Awa ne voit pas la différence", text: "Même identité au bureau et dehors. C’est le confort de l’hybride.", set: { awa: { say: "Un seul compte" } }, wires: [{ from: "awa", to: "idp", tone: "ok" }, { from: "awa", to: "id2", tone: "ok" }] },
        { title: "Le connecteur a de grands pouvoirs", text: "Il lit les comptes d’un côté et écrit de l’autre. S’il est compromis, l’intrus passe du local au cloud.", set: { r: { state: "bad", x: 205 }, thief: { hidden: false, x: 252 }, id2: { state: "bad" }, idp: { state: "bad" } }, wires: [{ from: "r", to: "id2", tone: "bad" }, { from: "r", to: "idp", tone: "bad" }] },
        { title: "On le garde comme un annuaire", text: "Serveur dédié, peu d’administrateurs, surveillance. Et les comptes d’administration du cloud ne sont pas synchronisés.", set: { r: { state: "ok" }, thief: gone, id2: { state: "ok" }, idp: { state: "ok" } } },
      ] },
  ] },

  "radius-tacacs": { kind: "stage", cases: [
    { name: "RADIUS : le Wi-Fi", lesson: "Une question, une réponse : qui est là et ce qu’il peut faire arrivent ensemble.",
      items: [person("awa", "awa", 36), thing("l", "laptop", 92), thing("ap", "router", 200, FLOOR, { label: "Borne Wi-Fi" }), thing("s", "server", 340, FLOOR, { label: "RADIUS" }), thing("j", "sheet", 340, 118, { hidden: true, size: 0.8 })],
      frames: [
        { title: "« Je veux le Wi-Fi »", text: "La borne ne sait pas décider. Elle garde la porte fermée et attend une réponse.", wires: [{ from: "l", to: "ap" }] },
        { title: "La borne appelle le serveur", text: "Elle envoie un Access-Request. Le nom d’Awa s’y lit souvent en clair. Sa preuve voyage dans EAP, en quelques allers-retours.", set: { ap: { say: "Access-Request" } }, wires: [{ from: "ap", to: "s" }] },
        { title: "Une seule réponse pour deux questions", text: "Access-Accept : c’est bien elle, et elle va sur le réseau « Employés ». Authentification et autorisation voyagent ensemble.", set: { s: { say: "Access-Accept" } }, wires: [{ from: "s", to: "ap", tone: "ok" }] },
        { title: "Connectée, et notée", text: "La borne ouvre le passage, puis envoie le début et la fin de la session sur un autre port, le 1813.", set: { ap: { state: "on" }, l: { state: "open" }, j: { hidden: false, state: "3" } }, wires: [{ from: "l", to: "ap", tone: "ok" }, { from: "ap", to: "j", tone: "ok" }] },
      ] },
    { name: "TACACS+ : le routeur", lesson: "Une question par commande : c’est ce qui permet de dire oui à l’une et non à l’autre.",
      items: [person("adm", "admin", 46), thing("r", "switch", 190, FLOOR, { label: "Routeur" }), thing("s", "server", 340, FLOOR, { label: "TACACS+" }), thing("j", "sheet", 268, 112, { size: 0.8, state: "0" })],
      frames: [
        { title: "D’abord, qui êtes-vous ?", text: "L’authentification est un échange à part. Le corps du message est brouillé en entier, pas seulement le mot de passe.", set: { adm: { say: "Je suis Paul" } }, wires: [{ from: "adm", to: "r" }, { from: "r", to: "s" }] },
        { title: "« show interfaces »", text: "Le routeur demande : Paul a-t-il droit à cette commande ? Oui.", set: { adm: { say: "show interfaces" }, r: { state: "on" }, j: { state: "1" } }, wires: [{ from: "r", to: "s" }, { from: "s", to: "r", tone: "ok" }] },
        { title: "« reload »", text: "Nouvelle demande, nouvelle réponse : non. Paul regarde, il ne redémarre pas.", set: { adm: { say: "reload" }, s: { say: "Pas celle-là" }, r: { state: "bad" }, j: { state: "2" } }, wires: [{ from: "s", to: "r", tone: "bad" }] },
        { title: "Chaque commande est notée", text: "Le troisième A est lui aussi séparé. L’audit lit qui a lancé quoi, et à quelle heure. Ce qui n’est pas passé se lit dans le journal des autorisations.", set: { r: { state: "on" }, j: { state: "4" } }, wires: [{ from: "r", to: "j", tone: "ok" }] },
      ] },
  ] },

  "moindre-privilege": { kind: "stage", cases: [
    { name: "Moindre privilège", lesson: "Il ne protège pas d’Idriss. Il protège du jour où quelqu’un devient Idriss.",
      items: [person("i", "idriss", 60), thing("l", "laptop", 130), thing("a", "app", 320, 140, { label: "Comptes" })],
      frames: [
        { title: "Il saisit une facture", text: "Son travail demande de lire et d’ajouter. Ces deux droits, il les a.", set: { a: { state: "open" }, i: { say: "J’ajoute la facture" } }, wires: [{ from: "l", to: "a", tone: "ok" }] },
        { title: "Il touche « supprimer » par erreur", text: "Ce droit-là n’est pas dans son poste. Rien ne se perd.", set: { a: { state: "lock", say: "Non prévu" }, i: { say: "Oups" } }, wires: [{ from: "l", to: "a", tone: "bad" }] },
        { title: "Un virus entre sur son poste", text: "Il agit avec les droits d’Idriss, donc sans pouvoir effacer. Avec un compte administrateur, tout serait parti.", set: { l: { state: "bad" }, a: { state: "lock", say: "Toujours non" } }, wires: [{ from: "l", to: "a", tone: "bad" }] },
      ] },
    { name: "Besoin d’en connaître", lesson: "Le niveau ouvre une catégorie. Le besoin choisit les dossiers.",
      items: [person("awa", "awa", 60), thing("n", "folder", 335, 62, { label: "Nord" }), thing("s", "folder", 335, 126, { label: "Sud" }), thing("d", "folder", 335, 190, { label: "Ministre" })],
      frames: [
        { title: "Trois dossiers du même niveau", text: "Tous « Confidentiel ». L’habilitation d’Awa couvre ce niveau.", set: { awa: { say: "J’ai le niveau" } } },
        { title: "Elle suit la région nord", text: "Son travail demande ce dossier. Il s’ouvre.", set: { n: { state: "open" } }, wires: [{ from: "awa", to: "n", tone: "ok" }] },
        { title: "Le dossier du ministre l’intrigue", text: "Même niveau, mais aucune raison de le lire. Il reste fermé, et la tentative est notée.", set: { awa: { say: "Juste un coup d’œil ?" }, d: { state: "bad" } }, wires: [{ from: "awa", to: "d", tone: "bad" }] },
      ] },
    { name: "Séparation des tâches", lesson: "Seul, on peut frauder. À deux, il faut un complice.",
      items: [person("i", "idriss", 60), thing("f", "sheet", 178, 150, { state: "0", label: "Fournisseur" }), thing("c", "coins", 260, 190), person("m", "mariam", 340, { flip: true, hidden: true })],
      frames: [
        { title: "Une seule personne, deux pouvoirs", text: "Idriss crée les fournisseurs et valide leurs paiements.", set: { f: { state: "4" }, i: { say: "Société Fantôme" } } },
        { title: "Rien ne l’arrête", text: "Il paie un fournisseur qui n’existe pas. L’argent revient chez lui et tous les écrans sont au vert.", set: { c: { x: 95 }, i: { say: "Validé" } } },
        { title: "On coupe la chaîne en deux", text: "Idriss saisit, Mariam paie. Elle ne connaît pas ce fournisseur, elle demande la pièce.", set: { c: { x: 290 }, m: { hidden: false, say: "Qui est-ce ?" }, f: { state: "3" } }, wires: [{ from: "f", to: "m" }] },
        { title: "Il faudrait maintenant s’entendre", text: "La fraude reste possible à deux : c’est la collusion. Elle est plus rare, plus risquée, et la rotation des postes peut la révéler.", set: { f: { state: "0" }, m: { say: "Refait avec la pièce" } } },
      ] },
  ] },

  "juste-a-temps": { kind: "stage", cases: [
    { name: "Droit permanent", lesson: "Le droit sert une heure par mois. Il est exposé les 719 autres.",
      items: [person("adm", "admin", 60), thing("k", "key", 105, 130), thing("h", "clock", 200, 90, { state: "9" }), thing("s", "server", 330, FLOOR, { label: "Production" }), person("t", "thief", 130, { hidden: true })],
      frames: [
        { title: "Lundi, 9 h", text: "Paul administre le serveur. La clé est à lui depuis trois ans.", set: { adm: { say: "Ma clé" } }, wires: [{ from: "adm", to: "s", tone: "ok" }] },
        { title: "Mardi, 3 h du matin", text: "Paul dort. Sa clé, elle, ouvre toujours.", set: { h: { state: "3" }, adm: { x: -40 }, k: { state: "glow" } } },
        { title: "Quelqu’un prend le compte", text: "L’intrus n’a rien à forcer : le compte volé a déjà tous les droits.", set: { t: { hidden: false, say: "Merci, Paul" }, s: { state: "bad" } }, wires: [{ from: "t", to: "s", tone: "bad" }] },
      ] },
    { name: "Juste à temps", lesson: "Un droit qui n’existe pas ne se vole pas.",
      items: [person("adm", "admin", 60), person("m", "mariam", 140, { hidden: true, flip: true }), thing("k", "key", 105, 130, { hidden: true }), thing("h", "clock", 230, 90, { state: "9" }), thing("s", "server", 340, FLOOR, { label: "Production" }), person("t", "thief", 130, { hidden: true })],
      frames: [
        { title: "Lundi, 9 h", text: "Paul a un compte ordinaire. Il ne peut rien changer en production, et c’est normal.", wires: [{ from: "adm", to: "s", tone: "bad" }] },
        { title: "Il demande, il explique", text: "Une panne à corriger, deux heures. Mariam accepte. Une règle peut accepter seule les cas courants.", set: { adm: { say: "Deux heures, svp" }, m: { hidden: false } } },
        { title: "La clé apparaît", text: "Le droit est créé pour cette tâche, ce serveur, ce créneau. Tout est tracé.", set: { m: { hidden: true }, k: { hidden: false, state: "glow" } }, wires: [{ from: "adm", to: "s", tone: "ok" }] },
        { title: "11 h : elle disparaît", text: "Personne n’a rien eu à retirer. À la prochaine revue, on vérifie seulement qui peut encore demander.", set: { h: { state: "11" }, k: { hidden: true } } },
        { title: "3 h du matin, l’intrus arrive", text: "Il a volé le compte de Paul. Il n’y trouve aucun droit actif. En demander un exige une preuve de plus et laisse une trace.", set: { h: { state: "3" }, adm: { x: -40 }, t: { hidden: false, say: "Rien ?" } }, wires: [{ from: "t", to: "s", tone: "bad" }] },
      ] },
  ] },

  "acces-locaux": { kind: "stage", cases: [
    { name: "Suivre sans être vu", lesson: "Tailgating : la porte a fait son travail, pour deux personnes au lieu d’une.",
      items: [person("s", "sena", 150), thing("d", "door", 240), person("c", "courier", 60), thing("v", "camera", 330, 80, { state: "on" })],
      frames: [
        { title: "Sena badge", text: "La porte la reconnaît et s’ouvre. Elle ne regarde pas derrière elle.", set: { d: { state: "open" }, s: { state: "walk" } } },
        { title: "Quelqu’un accélère", text: "Avant que la porte se referme, un inconnu se glisse dans son sillage.", set: { s: { x: 320 }, c: { x: 200, state: "walk" } } },
        { title: "Il est dedans", text: "La caméra a tout filmé. Elle permettra de comprendre, pas d’empêcher.", set: { s: { x: 370 }, c: { x: 300, state: "stand" }, d: { state: "closed" } } },
      ] },
    { name: "Entrer avec son accord", lesson: "Piggybacking : la politesse ouvre plus de portes que les outils.",
      items: [person("s", "sena", 170), thing("d", "door", 240), person("c", "courier", 60), thing("b", "folder", 82, 172, { size: 0.7 })],
      frames: [
        { title: "Les bras chargés", text: "Un livreur sans badge attend devant la porte.", set: { c: { say: "Vous m’ouvrez ?" } } },
        { title: "Sena rend service", text: "Elle sait qu’il est là et elle tient la porte. C’est toute la différence avec le tailgating.", set: { d: { state: "open" }, s: { say: "Bien sûr" } } },
        { title: "Personne ne sait qui il est", text: "Aucune trace à son nom. La réponse n’est pas de blâmer Sena : c’est une consigne claire, un accueil des visiteurs et un sas.", set: { c: { x: 320 }, b: { x: 342 } } },
      ] },
    { name: "Le sas", lesson: "Une personne à la fois : c’est une barrière, pas un témoin.",
      items: [person("s", "sena", 60), thing("m", "mantrap", 210), person("c", "courier", 20)],
      frames: [
        { title: "Première porte", text: "Sena badge. La porte d’entrée s’ouvre, celle du fond reste fermée.", set: { m: { state: "in" }, s: { state: "walk" } } },
        { title: "Entre les deux", text: "La première se referme derrière elle. Un capteur vérifie qu’elle est seule.", set: { s: { x: 210, state: "stand", say: "Une personne" }, m: { state: "shut" }, c: { x: 110 } } },
        { title: "Deuxième porte", text: "Un second contrôle, souvent biométrique, puis elle passe. Le suiveur est resté dehors.", set: { m: { state: "out" }, s: { x: 330, state: "walk" }, c: { x: 110, say: "Et moi ?" } } },
      ] },
    { name: "L’incendie", lesson: "La vie des personnes passe avant les biens, toujours.",
      items: [thing("f", "flame", 60), person("awa", "awa", 130), person("i", "idriss", 170), thing("d", "door", 228), thing("s", "vault", 150, FLOOR, { label: "Serveurs", hidden: true })],
      frames: [
        { title: "L’alarme sonne", text: "Le courant peut être coupé. Que font les serrures électriques ?", set: { awa: { say: "On sort !" } } },
        { title: "Fail-safe : la porte se libère", text: "Sur une voie d’évacuation, la serrure s’ouvre quand le courant manque. Tout le monde sort.", set: { d: { state: "open" }, awa: { x: 276, state: "walk" }, i: { x: 308, state: "walk" } } },
        { title: "Fail-secure : le coffre reste fermé", text: "Une serrure qui reste verrouillée sans courant convient à un local où personne n’est enfermé. Et la sortie de l’intérieur doit toujours rester possible.", set: { awa: { x: 430 }, i: { x: 440 }, d: { state: undefined }, s: { hidden: false, say: "Fermé" } } },
      ] },
  ] },

  "attaques-identite": { kind: "stage", cases: [
    { name: "Force brute", lesson: "Un compte, mille essais : très visible.",
      items: [...seat("t", "thief", "left"), terminal("e", "left", "$ liste, awa"), thing("s", "app", 200, FLOOR, { label: "Connexion" }), thing("c", "account", 280, FLOOR, { label: "Awa", size: 1.3 }), thing("p", "phone", 340, FLOOR, { hidden: true, label: "Second facteur" }), terminal("j", "right", "$ journal", { label: "Vu par la défense" })],
      frames: [
        { title: "Un seul compte, tous les essais", text: "L’outil déroule une liste de mots de passe sur le compte d’Awa.", set: { e: { state: "$ liste, awa|123456 : non" }, c: { state: "try" }, j: { state: "$ journal|awa : 1 échec" } }, wires: [{ from: "t-o", to: "s", tone: "bad" }, { from: "s", to: "c", tone: "bad" }] },
        { title: "Il insiste", text: "Des centaines d’échecs sur le même nom, en quelques minutes : le journal se remplit.", set: { e: { state: "$ liste, awa|123456 : non|azerty : non" }, j: { state: "$ journal|awa : 2 échecs" } }, wires: [{ from: "t-o", to: "s", tone: "bad" }, { from: "s", to: "c", tone: "bad" }], then: [
          { set: { e: { state: "$ liste, awa|azerty : non|tamarin : non" }, j: { state: "$ journal|!awa : 90 fois" } }, wires: [{ from: "t-o", to: "s", tone: "bad" }, { from: "s", to: "c", tone: "bad" }] },
          { set: { e: { state: "$ liste, awa|tamarin : non|soleil : non" }, j: { state: "$ journal|!awa : 90 fois|!awa : 412 fois" } }, wires: [{ from: "t-o", to: "s", tone: "bad" }, { from: "s", to: "c", tone: "bad" }] },
        ] },
        { title: "Ce qui l’arrête", text: "Un délai qui s’allonge à chaque échec, et un second facteur. Le verrouillage marche aussi, mais il permet à l’intrus de bloquer Awa.", set: { e: { state: "$ liste, awa|attendre 10 min" }, j: { state: "$ journal|délai : actif" }, c: { state: "ok" } }, then: [
          { set: { p: { hidden: false, state: "ring" }, e: { state: "$ liste, awa|attendre 10 min|!2e preuve ?" }, j: { state: "$ journal|délai : actif|alerte envoyée" } }, wires: [{ from: "c", to: "p", tone: "ok" }] },
        ] },
      ] },
    { name: "Pulvérisation", lesson: "Mille comptes, un essai chacun : invisible si l’on regarde compte par compte.",
      items: [...seat("t", "thief", "left"), terminal("e", "left", "$ 1 mot, 8 noms"), ...TILES.map((c) => ({ ...c, y: c.y + 46 }))],
      frames: [
        { title: "Un mot de passe, choisi avec soin", text: "« Tamarin2026! » respecte toutes les règles. Quelqu’un l’a sûrement choisi.", set: { e: { state: "$ 1 mot, 8 noms|Tamarin2026!" } } },
        { title: "Un essai par personne", text: "Il l’essaie une fois sur chaque compte. Aucun n’atteint la limite de cinq échecs.", set: { ...tiles(["try", "try"]), e: { state: "$ 1 mot, 8 noms|awa : non|idriss : non" } }, wires: [{ from: "t-o", to: "c0", tone: "bad" }, { from: "t-o", to: "c1", tone: "bad" }], then: [
          { set: { ...tiles(["try", "try", "try", "try", "try"]), e: { state: "$ 1 mot, 8 noms|mariam : non|lina : non" } }, wires: [{ from: "t-o", to: "c2", tone: "bad" }, { from: "t-o", to: "c3", tone: "bad" }, { from: "t-o", to: "c4", tone: "bad" }] },
          { set: { ...tiles(["try", "try", "try", "try", "try", "try", "try", "try"]), e: { state: "$ 1 mot, 8 noms|8 essais|1 par compte" } } },
        ] },
        { title: "Un compte cède", text: "Sept échecs, une réussite. Compte par compte, il n’y a rien à signaler.", set: { ...tiles(["", "", "", "", "", "bad", "", ""]), e: { state: "$ résultat|7 échecs|!paul : entré" } }, wires: [{ from: "t-o", to: "c5", tone: "bad" }] },
        { title: "Ce qui l’arrête", text: "Une liste de mots de passe interdits, un second facteur, et une alerte sur le total des échecs, tous comptes confondus.", set: { ...tiles(Array(8).fill("ok")), e: { state: "$ 1 mot, 8 noms|!2e preuve ?|!alerte : total" } } },
      ] },
    { name: "Réutilisation", lesson: "Credential stuffing : la fuite d’un autre devient la vôtre.",
      items: [...seat("t", "thief", "left"), thing("s", "server", 160, FLOOR, { label: "Boutique" }), thing("p", "sheet", 160, 125, { hidden: true, size: 0.8, state: "4" }), thing("a", "app", 330, 140, { label: "Mutuelle" })],
      frames: [
        { title: "Une boutique en ligne est piratée", text: "Rien à voir avec la mutuelle. Des couples adresse et mot de passe circulent.", set: { s: { state: "bad" }, p: { hidden: false } } },
        { title: "Il rejoue chaque couple ailleurs", text: "Awa utilisait le même mot de passe aux deux endroits. Le premier essai est le bon.", set: { p: { x: 250, y: 100 }, a: { state: "bad" }, t: { say: "Même mot de passe ?" } }, wires: [{ from: "t-o", to: "a", tone: "bad" }] },
        { title: "Ce qui l’arrête", text: "Un mot de passe unique par site, donc un gestionnaire. Et un second facteur, qui ne se trouve pas dans la fuite.", set: { a: { state: "lock", say: "Et la clé ?" } } },
      ] },
    { name: "Hameçonnage", lesson: "Le code est bon, l’heure est bonne, le site est faux.",
      items: [person("awa", "awa", 45), thing("f", "app", 180, 150, { label: "tamarin-rh.co", state: "bad" }), person("t", "thief", 180, { hidden: true }), thing("a", "app", 340, 150, { label: "Vrai site" })],
      frames: [
        { title: "Un courriel pressant", text: "« Votre paie est bloquée. » Le lien mène à une copie parfaite du site.", set: { awa: { say: "Vite !" } }, wires: [{ from: "awa", to: "f" }] },
        { title: "Elle tape tout, même le code", text: "Le faux site transmet en direct au vrai. Le code à six chiffres est encore valable.", set: { a: { state: "open" }, f: { say: "482 913, merci" } }, wires: [{ from: "awa", to: "f", tone: "bad" }, { from: "f", to: "a", tone: "bad" }] },
        { title: "Il garde la session", text: "L’intermédiaire récupère le cookie de connexion. Awa, elle, voit une page d’erreur.", set: { t: { hidden: false, x: 250 }, f: { y: 90 } } },
        { title: "Ce qui l’arrête", text: "Une clé d’accès signe pour une adresse précise. Sur le faux site, il n’y a rien à signer.", set: { t: gone, f: { y: 150, say: "Aucune clé ici" }, a: { state: "lock" } }, wires: [{ from: "awa", to: "f", tone: "bad" }] },
      ] },
    { name: "Fatigue MFA", lesson: "Quand la technique tient, on attaque la patience.",
      items: [...seat("t", "thief", "left"), thing("s", "server", 170, FLOOR, { label: "Connexion" }), thing("p", "phone", 280, 160), person("awa", "awa", 340, { flip: true })],
      frames: [
        { title: "Il a déjà le mot de passe", text: "Il ne lui manque que l’accord d’Awa sur son téléphone.", wires: [{ from: "t-o", to: "s", tone: "bad" }] },
        { title: "Minuit, trente demandes", text: "Le téléphone sonne sans arrêt. Parfois, un faux technicien appelle pour dire d’accepter.", set: { p: { state: "ring" }, awa: { say: "Encore ?!" } }, wires: [{ from: "s", to: "p", tone: "bad" }] },
        { title: "Elle appuie sur « oui »", text: "Pour que cela s’arrête. L’intrus est entré.", set: { p: { state: "bad" }, s: { state: "bad" }, t: { say: "Enfin" } } },
        { title: "Ce qui l’arrête", text: "Recopier un nombre affiché à l’écran de connexion : Awa ne le voit pas, puisqu’elle ne se connecte pas. Mieux encore : une clé d’accès.", set: { p: { state: "ring", say: "Quel nombre ?" }, s: { state: "ok" } } },
      ] },
    { name: "Pass-the-hash", lesson: "L’empreinte du mot de passe vaut le mot de passe.",
      items: [...seat("t", "thief", "left"), terminal("e", "left", "$ poste pris"), thing("l", "laptop", 172, FLOOR, { label: "Poste" }), thing("k", "key", 172, 150, { hidden: true }), thing("s1", "server", 254, FLOOR, { label: "Fichiers" }), thing("s2", "server", 345, FLOOR, { label: "Domaine" })],
      frames: [
        { title: "Un poste ordinaire est compromis", text: "Un administrateur s’y est connecté ce matin pour dépanner. Son empreinte est restée en mémoire.", set: { l: { state: "bad" } }, wires: [{ from: "t-o", to: "l", tone: "bad" }] },
        { title: "Il ne cherche pas le mot de passe", text: "Le protocole NTLM demande seulement de prouver qu’on a l’empreinte. Il l’a.", set: { k: { hidden: false, state: "bad" }, e: { state: "$ lire mémoire|!empreinte admin" } }, wires: [{ from: "t-o", to: "l", tone: "bad" }] },
        { title: "De machine en machine", text: "La même empreinte ouvre le serveur suivant, puis celui d’après. C’est le déplacement latéral.", set: { k: { x: 254, y: 125 }, s1: { state: "bad" }, e: { state: "$ rejouer|!fichiers : ok" } }, wires: [{ from: "l", to: "s1", tone: "bad" }], then: [
          { set: { k: { x: 345 }, s2: { state: "bad" }, e: { state: "$ rejouer|!fichiers : ok|!domaine : ok" } }, wires: [{ from: "l", to: "s1", tone: "bad" }, { from: "s1", to: "s2", tone: "bad" }] },
        ] },
        { title: "Ce qui l’arrête", text: "Un compte d’administration du domaine ne se connecte jamais sur un poste ordinaire. On isole aussi les secrets en mémoire et on réduit NTLM.", set: { k: gone, s1: { state: "ok" }, s2: { state: "ok" }, l: { state: "bad" }, e: { state: "$ lire mémoire|rien d’utile" } } },
      ] },
    { name: "Kerberoasting", lesson: "Le ticket est légitime. C’est ce qu’on en fait, hors ligne, qui ne l’est pas.",
      items: [...seat("t", "thief", "left"), terminal("e", "left", "$ ticket"), thing("kdc", "server", 200, FLOOR, { label: "KDC" }), thing("tk", "ticket", 200, 118, { hidden: true }), thing("r", "robot", 330, FLOOR, { label: "svc-sauvegarde" })],
      frames: [
        { title: "Une demande tout à fait normale", text: "Avec un compte banal, il demande un ticket pour le service de sauvegarde. Le KDC n’a pas de raison de dire non.", set: { e: { state: "$ ticket|svc-sauvegarde" }, tk: { hidden: false } }, wires: [{ from: "t-o", to: "kdc" }] },
        { title: "Il l’emporte chez lui", text: "Une partie du ticket est chiffrée avec la clé du compte de service, tirée de son mot de passe.", set: { tk: { x: 146, y: 196 }, e: { state: "$ ticket|enregistré" } } },
        { title: "Il devine sans bruit", text: "Des milliards d’essais sur sa propre machine. Aucun échec dans vos journaux.", set: { e: { state: "$ casser|Backup18 : non" } }, then: [
          { set: { tk: { state: "bad" }, r: { state: "bad" }, e: { state: "$ casser|Backup18 : non|!Backup19 : ok" } } },
        ] },
        { title: "Ce qui l’arrête", text: "Un secret long, aléatoire et renouvelé par le système (compte de service géré), un chiffrement AES, et une alerte sur les demandes de tickets en série.", set: { r: { state: "ok" }, tk: gone, e: { state: "$ casser|clé aléatoire|aucun résultat" } } },
      ] },
    { name: "Golden ticket", lesson: "Celui qui tient la clé du guichet imprime ses propres billets.",
      items: [...seat("t", "thief", "left"), terminal("e", "left", "$ KDC"), thing("kdc", "server", 190, FLOOR, { label: "KDC" }), thing("k", "key", 190, 118, { hidden: true }), thing("tk", "ticket", 200, 78, { hidden: true }), ...APPS],
      frames: [
        { title: "Le contrôleur est tombé", text: "L’intrus en extrait la clé du compte krbtgt : celle qui protège tous les TGT.", set: { kdc: { state: "bad" }, k: { hidden: false, state: "bad" }, e: { state: "$ KDC|!clé krbtgt" } }, wires: [{ from: "t-o", to: "kdc", tone: "bad" }] },
        { title: "Il fabrique son carnet", text: "Un TGT au nom de n’importe qui, avec n’importe quels groupes, valable dix ans s’il le souhaite.", set: { tk: { hidden: false }, e: { state: "$ créer un TGT|directeur|10 ans" } } },
        { title: "Toutes les portes le croient", text: "Le ticket est chiffré avec la bonne clé. Changer le mot de passe des victimes ne sert à rien.", set: every("bad"), wires: [{ from: "tk", to: "a1", tone: "bad" }, { from: "tk", to: "a2", tone: "bad" }, { from: "tk", to: "a3", tone: "bad" }] },
        { title: "Ce qui l’arrête", text: "Renouveler la clé krbtgt deux fois, à plus de dix heures d’écart : l’ancienne reste valable jusqu’au second changement. Et surtout, protéger les contrôleurs comme le coffre de la maison.", set: { ...every("lock"), kdc: { state: "ok" }, tk: { state: "bad" }, k: gone, e: { state: "$ rejouer|!clé inconnue" } } },
      ] },
  ] },
};

/** The picture above a sequence of steps: as many frames as steps. */
export const ACCESS_FLOW_STAGES: Record<string, FlowStage> = {
  iaaa: {
    items: [...seat("awa", "awa", "left"), terminal("e", "left", "$ connexion"), thing("s", "server", 180, FLOOR, { label: "Connexion" }), thing("p", "phone", 140, FLOOR, { hidden: true, size: 0.8 }), thing("f", "app", 248, FLOOR, { label: "Dossiers" }),
      ...seat("sam", "samuel", "right", { hidden: true }), terminal("j", "right", "$ journal", { hidden: true, label: "Journal" })],
    frames: [
      { set: { e: { state: "$ connexion|nom : awa" } }, wires: [{ from: "awa-o", to: "s" }] },
      { set: { e: { state: "$ connexion|code : ******" } }, wires: [{ from: "awa-o", to: "s" }], then: [
        { set: { p: { hidden: false, state: "ring" }, e: { state: "$ connexion|code : ******|votre téléphone" } }, wires: [{ from: "s", to: "p" }] },
        { set: { p: { state: undefined }, s: { state: "ok" }, e: { state: "$ connexion|preuve : ok" } }, wires: [{ from: "p", to: "s", tone: "ok" }] },
      ] },
      { set: { p: gone, e: { state: "$ mes droits|lire : oui" }, f: { state: "open" } }, wires: [{ from: "s", to: "f", tone: "ok" }], then: [
        { set: { e: { state: "$ mes droits|lire : oui|!effacer : non" } }, wires: [{ from: "s", to: "f", tone: "ok" }] },
      ] },
      { set: { j: { hidden: false }, e: { state: "$ dossier 114|ouvert" } }, then: [
        { set: { j: { state: "$ journal|9:12 awa lit" } }, wires: [{ from: "f", to: "j", tone: "ok" }] },
        { set: { j: { state: "$ journal|9:12 awa lit|9:14 awa lit" } }, wires: [{ from: "f", to: "j", tone: "ok" }] },
      ] },
      { set: { ...seated("sam", true), j: { state: "$ qui ? 9:12", label: undefined } }, then: [
        { set: { j: { state: "$ qui ? 9:12|awa, connectée|a lu le 114" } } },
      ] },
    ],
  },
  "verification-identite": {
    items: [person("awa", "awa", 50), thing("p", "sheet", 130, 150, { state: "0" }), thing("ci", "card", 86, 185), thing("dk", "desk", 220), person("m", "mariam", 220, { y: 168, flip: true }), thing("so", "server", 338, FLOOR, { label: "Source officielle" }), thing("k", "key", 220, 150, { hidden: true }), thing("cam", "camera", 84, 62, { state: "off" })],
    frames: [
      { set: { p: { state: "3" }, m: { say: "Quelle Awa ?" } } },
      { set: { ci: { x: 292, y: 170 }, so: { say: "Carte valide" } }, wires: [{ from: "ci", to: "so", tone: "ok" }] },
      { set: { ci: { x: 166, y: 185 }, cam: { state: "on" }, m: { say: "C’est son visage" } } },
      { set: { cam: { state: "off" }, k: { hidden: false, x: 90, y: 190, state: "glow" }, p: { state: "4" }, m: { say: "Bienvenue" } } },
    ],
  },
  session: {
    items: [person("awa", "awa", 40), thing("l", "laptop", 105), thing("t", "ticket", 320, 74, { hidden: true, label: "Jeton" }), thing("s", "server", 330, FLOOR, { label: "Application" }), thing("p", "phone", 170, 195, { hidden: true }), thing("h", "clock", 215, 80, { hidden: true, state: "9" })],
    frames: [
      { set: { t: { hidden: false }, l: { state: "open" }, s: { say: "Jeton tout neuf" } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
      { set: { t: { x: 215, y: 150 } }, wires: [{ from: "l", to: "s", tone: "ok" }] },
      { set: { t: { x: 105, y: 140 }, p: { hidden: false, state: "ring" }, s: { say: "Virement ? Prouvez-le" } } },
      { set: { p: gone, h: { hidden: false, state: "12" }, t: { state: "bad" }, l: { state: "off" }, awa: { x: -40 } } },
      { set: { awa: { x: 40 }, h: gone, t: { hidden: true, x: 320, y: 74 }, s: { say: "Jeton détruit" } }, wires: [{ from: "l", to: "s", tone: "bad" }] },
    ],
  },
  "cycle-de-vie": {
    items: [person("m", "mariam", 50), thing("f", "sheet", 108, 180, { state: "1" }), person("i", "idriss", 170, { flip: true }), thing("c", "account", 258, 60, { hidden: true, label: "Compte", size: 1.3 }), thing("b", "card", 260, 200, { hidden: true }), person("awa", "awa", 350)],
    frames: [
      { set: { m: { say: "Il lui faut un accès" }, f: { state: "2" } } },
      { set: { f: { x: 140, state: "3" }, i: { say: "Pour ces dossiers : oui" } } },
      { set: { c: { hidden: false, state: "ok" }, b: { hidden: false, x: 320, y: 160 }, awa: { say: "Merci !" } } },
      { set: { c: { state: "try", label: "Nouveau rôle" }, awa: { say: "Je change de poste" }, b: { x: 320, y: 160 } } },
      { set: { c: { state: "off", label: "Désactivé" }, b: { x: 260, y: 200, state: "off" }, awa: { x: 440, state: "walk" } } },
    ],
  },
  "revue-acces": {
    items: [thing("s", "server", 45, FLOOR, { label: "Système" }), thing("f", "sheet", 122, 192, { state: "0", size: 1.1 }), person("m", "mariam", 200), ...[0, 1, 2, 3].map((n) => thing(`k${n}`, "key", 262 + n * 35, 72, { hidden: true })), person("awa", "awa", 345, { flip: true })],
    frames: [
      { set: { f: { state: "4" } }, wires: [{ from: "s", to: "f", tone: "ok" }] },
      { set: { k0: { hidden: false }, k1: { hidden: false }, k2: { hidden: false }, k3: { hidden: false }, m: { say: "Quatre clés ?" } } },
      { set: { m: { state: "point" }, k3: { state: "bad" }, awa: { say: "Mon ancien poste" } } },
      { set: { k3: { x: 60, y: 100, hidden: true, state: "bad" }, s: { say: "Droit retiré" } }, wires: [{ from: "m", to: "s", tone: "ok" }] },
      { set: { m: { state: "hold", say: "Vu le 12 mars, signé" }, f: { x: 240, y: 185 } } },
    ],
  },
  "roles-transition": {
    items: [thing("r1", "folder", 60, 78, { label: "Achats" }), thing("r2", "folder", 340, 78, { label: "Comptabilité" }), thing("k1", "key", 160, 150), thing("k2", "key", 340, 130, { hidden: true }), person("i", "idriss", 200), thing("f", "sheet", 340, 195, { state: "0", size: 0.9 })],
    frames: [
      { set: { f: { state: "1" }, i: { say: "Que fait ce poste ?" } } },
      { set: { f: { state: "3" } } },
      { set: { f: { state: "4" }, i: { say: "Commander et payer ?" }, r1: { state: "bad" }, r2: { state: "bad" } }, wires: [{ from: "r1", to: "r2", tone: "bad" }] },
      { set: { r1: { state: "lock" }, r2: { state: "open" }, k1: { x: 60, y: 130 }, k2: { hidden: false, x: 240, y: 150, state: "glow" }, i: { say: "Je rends, je reçois" }, f: gone } },
      { set: { k1: { hidden: true }, k2: { state: "ok" }, f: { hidden: false, state: "4" }, i: { say: "Toujours juste ?" } } },
    ],
  },
  elevation: {
    items: [...seat("a", "admin", "left"), terminal("e", "left", "$ courriel"), thing("c1", "account", 172, 100, { state: "ok", label: "paul" }), thing("c2", "account", 226, 100, { state: "off", label: "paul-adm" }), thing("k", "clock", 199, 62, { hidden: true, size: 0.8, state: "9" }),
      thing("s", "server", 178, FLOOR, { label: "Paie" }), thing("log", "server", 240, FLOOR, { hidden: true, label: "Journal" }), ...seat("m", "mariam", "right", { hidden: true }), terminal("j", "right", "$ demandes", { hidden: true })],
    frames: [
      { set: { e: { state: "$ courriel|2 nouveaux" } } },
      { set: { s: { state: "off" }, e: { state: "$ demande|la paie est HS" } }, then: [
        { set: { e: { state: "$ demande|la paie est HS|droits : 1 h" }, ...seated("m", true), j: { hidden: false } }, wires: [{ from: "a-o", to: "m-o" }] },
        { set: { j: { state: "$ demandes|paul : la paie|pour 1 h ?" } } },
      ] },
      { set: { j: { state: "$ demandes|accord : 1 h" }, e: { state: "$ élévation|clé FIDO2 ?" } }, wires: [{ from: "m-o", to: "a-o", tone: "ok" }], then: [
        { set: { e: { state: "$ élévation|preuve : ok|paul-adm : 1 h" }, c1: { state: undefined }, c2: { state: "ok" }, k: { hidden: false } } },
      ] },
      { set: { ...seated("m", false), log: { hidden: false }, j: { state: "$ journal", label: "Hors de sa portée" }, e: { state: "$ sudo|relancer paie" } }, wires: [{ from: "a-o", to: "s", tone: "ok" }], then: [
        { set: { s: { state: "ok" }, j: { state: "$ journal|9:31 relancer" } }, wires: [{ from: "s", to: "log", tone: "ok" }, { from: "log", to: "j", tone: "ok" }] },
        { set: { j: { state: "$ journal|9:31 relancer|9:32 vérifier" }, e: { state: "$ sudo|relancer paie|paie : en route" } }, wires: [{ from: "s", to: "log", tone: "ok" }, { from: "log", to: "j", tone: "ok" }] },
      ] },
      { set: { k: { state: "10" }, e: { state: "$ sudo|!durée écoulée" } }, then: [
        { set: { k: gone, c1: { state: "ok" }, c2: { state: "off" }, j: { state: "$ journal|10:31 droits|retirés" }, e: { state: "$ courriel|1 nouveau" } } },
      ] },
    ],
  },
  "comptes-service": {
    items: [thing("r", "robot", 90, FLOOR, { label: "Sauvegarde", size: 1.2 }), person("i", "idriss", 40, { hidden: true }), thing("k", "key", 142, 180), thing("v", "vault", 195, FLOOR, { hidden: true }), thing("a1", "app", 320, 72, { label: "Copies" }), thing("a2", "app", 320, 180, { label: "Paie" }), person("t", "thief", 200, { hidden: true })],
    frames: [
      { set: { r: { say: "À quoi je sers ?" } } },
      { set: { i: { hidden: false, say: "J’en réponds" } } },
      { set: { a1: { state: "open" }, a2: { state: "off" } }, wires: [{ from: "r", to: "a1", tone: "ok" }, { from: "r", to: "a2", tone: "bad" }] },
      { set: { v: { hidden: false, state: "open" }, k: { x: 195, y: 160, state: "glow" } } },
      { set: { v: { state: "closed" }, k: gone, r: { state: "bad" }, a2: { say: "À 3 h du matin ?" }, i: { state: "point" } }, wires: [{ from: "r", to: "a2", tone: "bad" }] },
    ],
  },
};
