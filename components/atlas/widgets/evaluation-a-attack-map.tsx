"use client";

import { ArrowUp, EyeOff, Lock, type LucideIcon, RotateCcw } from "lucide-react";
import { type ReactNode, useState } from "react";

import { BEAT } from "@/lib/atlas/stage-check";
import type { StageItem } from "@/lib/atlas/types";
import { fr } from "@/lib/atlas/typography";

import { Cover } from "../controls";
import { AMBER, BRIGHT, INK, PEOPLE, Person, WHITE } from "../person";
import { Player, useFirstSight, usePlayer } from "../player";
import { PROPS, useBeat } from "../stage";

/**
 * One red team operation told on two levels at once: above, the fifteen tactics of
 * MITRE ATT&CK (version 20); below, the machines, the person who types and what
 * comes out of the network. The second story walks the same map with the defence.
 */

type Tactic = "recon" | "dev" | "access" | "exec" | "persist" | "disc" | "elev" | "creds" | "lateral" | "c2" | "hide" | "impair" | "collect" | "exfil" | "impact";
type Edge = "recon-dev" | "dev-access" | "access-exec" | "exec-persist" | "persist-disc" | "disc-elev" | "elev-creds" | "creds-lateral" | "loop" | "to-collect" | "to-impact" | "collect-exfil" | "exfil-impact";

/** `two`: the name on two lines, for a phone. */
const TACTICS: Record<Tactic, { name: string; en: string; two?: [string, string] }> = {
  recon: { name: "Reconnaissance", en: "Reconnaissance" }, dev: { name: "Ressources", en: "Resource Development" }, access: { name: "Accès initial", en: "Initial Access" },
  exec: { name: "Exécution", en: "Execution" }, persist: { name: "Persistance", en: "Persistence" }, disc: { name: "Découverte", en: "Discovery" },
  elev: { name: "Élévation", en: "Privilege Escalation" }, creds: { name: "Identifiants", en: "Credential Access" }, lateral: { name: "Déplacement latéral", en: "Lateral Movement", two: ["Déplacement", "latéral"] },
  c2: { name: "Commande et contrôle (C2)", en: "Command and Control" }, hide: { name: "Se cacher", en: "Stealth" }, impair: { name: "Affaiblir les défenses", en: "Defense Impairment" },
  collect: { name: "Collecte", en: "Collection" }, exfil: { name: "Exfiltration", en: "Exfiltration" }, impact: { name: "Impact", en: "Impact" },
};

type Place = [x: number, y: number, w: number, h: number];
type Point = [x: number, y: number];
type Machine = "pc1" | "pc2" | "srv";
type Wire = "red-awa" | "red-c2" | "pc1-c2" | "pc1-pc2" | "pc1-srv" | "pc2-srv" | "srv-c2" | "blue-red";
type Prop = StageItem["prop"];
/** `rise`: how much the ground is lifted towards the tactics. */
type Layout = {
  id: string; w: number; h: number; rise: number; tactics: Record<Tactic, Place>; frame: Place; edges: Record<Edge, string>;
  ground: { top: number; floors: number[]; inside: [number, number, number, number]; title: Point };
  /** Where things stand, and how big. */
  red: Point; desk: Point; laptop: Point; awa: Point; c2: Point; blue: Point; blueDesk?: Point; wall?: Point; siren: Point; screen: { red: Point; blue: Point }; size: number;
  machines: Record<Machine, Point>; wires: Record<Wire, string>;
  mail: Record<"red" | "awa" | "pc1", Point>; key: Record<"pc1" | "pc2", Point>; file: Record<"srv" | "c2", Point>;
  shields: Record<Shield, Point>; tags: [string, number, number][];
};
type Shield = "mail" | "pc1" | "exit" | "pc2" | "srv" | "red";

/** Two drawings of the same operation: one for a wide page, one for a phone held upright. */
const WIDE: Layout = {
  id: "large", w: 982, h: 596, rise: 44, frame: [491, 144, 560, 276],
  tactics: {
    recon: [88, 50, 160, 50], dev: [88, 136, 160, 50], access: [88, 222, 160, 50],
    c2: [491, 31, 540, 34], exec: [305, 96, 150, 50], persist: [491, 96, 150, 50], disc: [677, 96, 150, 50], elev: [677, 180, 150, 50], creds: [491, 180, 150, 50], lateral: [305, 180, 156, 50], hide: [324, 254, 206, 38], impair: [598, 254, 326, 38],
    collect: [894, 50, 160, 50], exfil: [894, 136, 160, 50], impact: [894, 222, 160, 50],
  },
  edges: {
    "recon-dev": "M88 75 V108", "dev-access": "M88 161 V194", "access-exec": "M168 222 H190 Q200 222 200 212 V106 Q200 96 210 96 H227",
    "exec-persist": "M380 96 H413", "persist-disc": "M566 96 H599", "disc-elev": "M677 121 V152", "elev-creds": "M602 180 H569", "creds-lateral": "M416 180 H386", loop: "M305 155 V124",
    "to-collect": "M771 50 H811", "to-impact": "M771 222 H811", "collect-exfil": "M894 75 V108", "exfil-impact": "M894 161 V194",
  },
  ground: { top: 344, floors: [596], inside: [352, 360, 616, 236], title: [650, 383] },
  red: [42, 596], desk: [106, 596], laptop: [106, 557], awa: [404, 596], c2: [262, 596], blue: [942, 596], blueDesk: [878, 596], wall: [352, 596], siren: [768, 432], screen: { red: [100, 476], blue: [880, 476] }, size: 1.25,
  machines: { pc1: [482, 596], pc2: [612, 596], srv: [738, 596] },
  wires: {
    "red-awa": "M128 540 C190 440 350 440 398 498", "red-c2": "M134 560 H236", "pc1-c2": "M470 552 C440 440 310 440 270 516", "pc1-pc2": "M516 576 H578", "pc1-srv": "M494 552 C540 460 670 460 730 516", "pc2-srv": "M646 576 H712",
    "srv-c2": "M734 508 C690 370 330 370 264 508", "blue-red": "M856 544 C720 350 260 350 128 536",
  },
  mail: { red: [170, 520], awa: [448, 506], pc1: [482, 552] }, key: { pc1: [482, 516], pc2: [612, 540] }, file: { srv: [738, 510], c2: [262, 510] },
  shields: { mail: [448, 510], pc1: [482, 517], exit: [352, 484], pc2: [612, 540], srv: [738, 508], red: [262, 510] },
  tags: [["Équipe rouge", 78, 620], ["Serveur C2", 262, 620], ["Awa", 404, 620], ["Poste d’Awa", 482, 620], ["Poste de Paul", 612, 620], ["Serveur de fichiers", 738, 620], ["La veille", 910, 620]],
};
const TALL: Layout = {
  id: "etroit", w: 360, h: 646, rise: 0, frame: [180, 156, 358, 190],
  tactics: {
    recon: [60, 22, 116, 36], dev: [184, 22, 94, 36], access: [306, 22, 100, 36],
    exec: [304, 92, 102, 38], persist: [180, 92, 102, 38], disc: [56, 92, 102, 38], elev: [56, 148, 102, 38], creds: [180, 148, 102, 38], lateral: [304, 148, 102, 38], c2: [180, 193, 342, 28], hide: [90, 229, 162, 28], impair: [266, 229, 170, 28],
    collect: [56, 288, 102, 36], exfil: [180, 288, 102, 36], impact: [304, 288, 102, 36],
  },
  edges: {
    "recon-dev": "M118 22 H133", "dev-access": "M231 22 H252", "access-exec": "M304 40 V69", "exec-persist": "M253 92 H235", "persist-disc": "M129 92 H111", "disc-elev": "M56 111 V125", "elev-creds": "M107 148 H125", "creds-lateral": "M231 148 H249", loop: "M304 129 V115",
    "to-collect": "M56 251 V266", "to-impact": "M304 251 V266", "collect-exfil": "M107 288 H125", "exfil-impact": "M231 288 H249",
  },
  ground: { top: 318, floors: [422, 616], inside: [5, 450, 350, 166], title: [180, 468] },
  red: [22, 422], desk: [68, 422], laptop: [68, 394], awa: [22, 616], c2: [314, 422], blue: [336, 616], siren: [336, 540], screen: { red: [180, 408], blue: [180, 408] }, size: 0.9,
  machines: { pc1: [88, 616], pc2: [178, 616], srv: [264, 616] },
  wires: {
    "red-awa": "M18 446 C16 480 22 510 24 544", "red-c2": "M96 416 H292", "pc1-c2": "M92 582 C110 480 352 540 353 446 Q353 404 338 402", "pc1-pc2": "M114 600 H152", "pc1-srv": "M98 582 C130 530 220 530 256 556", "pc2-srv": "M204 600 H242",
    "srv-c2": "M266 552 C290 500 353 520 353 446 Q353 404 338 402", "blue-red": "M326 530 C300 500 90 560 84 424",
  },
  mail: { red: [100, 440], awa: [58, 552], pc1: [88, 582] }, key: { pc1: [88, 556], pc2: [178, 576] }, file: { srv: [264, 555], c2: [314, 361] },
  shields: { mail: [60, 556], pc1: [88, 558], exit: [308, 504], pc2: [178, 574], srv: [264, 552], red: [314, 362] },
  tags: [["Rouge", 46, 440], ["Serveur C2", 314, 440], ["Poste d’Awa", 86, 634], ["Poste de Paul", 176, 634], ["Fichiers", 264, 634], ["Veille", 334, 634]],
};

/** What the network looks like at one moment. Wires and shields last one moment, the rest stays until told otherwise. */
type Net = {
  screen?: string; pc1?: "bad"; pc2?: "bad"; srv?: "bad"; c2?: boolean; mail?: "red" | "awa" | "pc1" | null; key?: "pc1" | "pc2" | null; file?: "srv" | "c2" | null; marks?: Partial<Record<Machine, LucideIcon[]>>;
  wires?: [Wire, ("bad" | "ok")?][]; shield?: Shield; siren?: boolean;
};
type Step = { title: string; code?: string; text: string; here: string; tactics: Tactic[]; edges: Edge[]; net: Net[] };

const ATTACK: Step[] = [
  { title: "D’abord, un accord", text: "Une équipe rouge joue l’adversaire avec un but précis et un accord écrit. Une petite équipe blanche sait, suit, et peut tout arrêter. Sans cela, ce serait un délit.", here: "But : lire le dossier fictif D-42. Samuel tient le bouton d’arrêt.", tactics: [], edges: [], net: [{ screen: "$ accord signé|but : D-42|arrêt : Samuel" }] },
  { title: "Reconnaissance", code: "TA0043 · T1589 Gather Victim Identity Information", text: "Recueillir ce qui servira plus tard : personnes, adresses, logiciels. Presque tout est public, donc presque rien ne se voit.", here: "L’accueil affiche des noms. L’adresse d’Awa s’en déduit.", tactics: ["recon"], edges: [], net: [{ screen: "$ chercher", wires: [["red-awa"]] }, { screen: "$ chercher|Awa, accueil|adresse : oui", wires: [["red-awa"]] }] },
  { title: "Développement de ressources", code: "TA0042 · T1583 Acquire Infrastructure", text: "Préparer ses moyens : un nom de domaine, un serveur, un programme. Tout se passe encore hors de votre réseau.", here: "Un nom qui ressemble au nôtre, et un serveur C2 prêt à répondre.", tactics: ["dev"], edges: ["recon-dev"], net: [{ screen: "$ préparer|nom : réservé" }, { screen: "$ préparer|nom : réservé|serveur : prêt", c2: true, wires: [["red-c2"]] }] },
  { title: "Accès initial", code: "TA0001 · T1566 Phishing", text: "Prendre pied dans le réseau. Par un courriel, un service exposé, un compte valide ou un fournisseur. Ici, la porte est une personne.", here: "Awa reçoit un courriel pressant, avec une pièce jointe.", tactics: ["access"], edges: ["dev-access"], net: [{ screen: "$ courriel|à : Awa", mail: "red" }, { screen: "$ courriel|à : Awa|envoyé", mail: "awa", wires: [["red-awa", "bad"]] }] },
  { title: "Exécution", code: "TA0002 · T1204 User Execution", text: "Faire tourner son programme sur une machine. Recevoir le courriel ne suffit pas : il faut que quelqu’un, ou quelque chose, le lance.", here: "Awa ouvre la pièce. Son poste exécute le programme.", tactics: ["exec"], edges: ["access-exec"], net: [{ screen: "$ attendre", mail: "pc1" }, { screen: "$ attendre|!poste d’Awa", mail: null, pc1: "bad" }] },
  { title: "Commande et contrôle", code: "TA0011 · T1071 Application Layer Protocol", text: "Le poste appelle le serveur C2 et demande des ordres. L’appel part de l’intérieur, en HTTPS : pour le pare-feu, il ressemble à une visite de site.", here: "Un appel par minute. L’opérateur a désormais un clavier dans la maison.", tactics: ["c2"], edges: [], net: [{ screen: "$ écouter", wires: [["pc1-c2", "bad"]] }, { screen: "$ écouter|!1 appel reçu|j’envoie", wires: [["pc1-c2", "bad"], ["red-c2", "bad"]] }] },
  { title: "Persistance", code: "TA0003 · T1547 Boot or Logon Autostart Execution", text: "Rester, même après un redémarrage ou un mot de passe changé. Un pied dans la porte ne vaut rien s’il faut recommencer chaque matin.", here: "Le programme se relance à l’ouverture de session d’Awa.", tactics: ["persist"], edges: ["exec-persist"], net: [{ screen: "$ redémarré ?" }, { screen: "$ redémarré ?|!toujours là", marks: { pc1: [RotateCcw] }, wires: [["pc1-c2", "bad"]] }] },
  { title: "Découverte", code: "TA0007 · T1018 Remote System Discovery", text: "Où suis-je, et qu’y a-t-il autour ? Comptes, machines, partages, règles. L’opérateur dessine la carte que vous auriez dû avoir.", here: "Il voit le poste de Paul, et un serveur de fichiers.", tactics: ["disc"], edges: ["persist-disc"], net: [{ screen: "$ autour ?|poste de Paul", wires: [["pc1-pc2"]] }, { screen: "$ autour ?|poste de Paul|srv-fichiers", wires: [["pc1-pc2"], ["pc1-srv"]] }] },
  { title: "Élévation de privilèges", code: "TA0004 · T1068 Exploitation for Privilege Escalation", text: "Passer d’un compte ordinaire à des droits d’administration sur la machine. Un correctif en retard ou un réglage trop large suffit.", here: "Awa n’a que des droits simples. Un pilote ancien donne le reste.", tactics: ["elev"], edges: ["disc-elev"], net: [{ screen: "$ mes droits|simple compte" }, { screen: "$ mes droits|!administrateur", marks: { pc1: [RotateCcw, ArrowUp] } }] },
  { title: "Se cacher, affaiblir les défenses", code: "TA0005 Stealth · TA0112 Defense Impairment", text: "Deux tactiques, présentes tout au long. Se cacher : passer pour normal. Affaiblir : rendre muets l’agent ou les journaux. Avant avril 2026, elles n’en faisaient qu’une : Defense Evasion.", here: "Un nom de fichier banal, puis un agent de sécurité rendu muet.", tactics: ["hide", "impair"], edges: [], net: [{ screen: "$ se fondre|nom banal" }, { screen: "$ se fondre|nom banal|!agent : muet", marks: { pc1: [RotateCcw, ArrowUp, EyeOff] } }] },
  { title: "Accès aux identifiants", code: "TA0006 · T1003.001 LSASS Memory", text: "Voler des noms de compte et des secrets : en mémoire, dans un navigateur, sur le réseau. Un vrai compte ouvre plus de portes qu’une faille.", here: "Paul a dépanné ce poste hier. Son secret est resté en mémoire.", tactics: ["creds"], edges: ["elev-creds"], net: [{ screen: "$ mémoire" }, { screen: "$ mémoire|!compte de Paul", key: "pc1" }] },
  { title: "Déplacement latéral", code: "TA0008 · T1021 Remote Services", text: "Entrer sur une autre machine avec ce qu’on vient de voler. Là, tout recommence : exécuter, regarder, s’élever. Cette boucle est le cœur d’une attaque.", here: "Avec le compte de Paul, une session s’ouvre sur son poste.", tactics: ["lateral", "exec"], edges: ["creds-lateral", "loop"], net: [{ screen: "$ se connecter|poste de Paul", wires: [["pc1-pc2", "bad"]] }, { screen: "$ se connecter|poste de Paul|!session admin", key: "pc2", pc2: "bad", wires: [["pc1-pc2", "bad"]] }] },
  { title: "Collecte", code: "TA0009 · T1560 Archive Collected Data", text: "Rassembler ce que l’on était venu chercher, puis le compresser pour le sortir plus facilement.", here: "Un tour de boucle de plus : le serveur de fichiers, et le dossier D-42.", tactics: ["collect"], edges: ["to-collect"], net: [{ screen: "$ srv-fichiers", key: null, srv: "bad", wires: [["pc2-srv", "bad"]] }, { screen: "$ srv-fichiers|D-42 : trouvé|compressé", file: "srv", wires: [["pc2-srv", "bad"]] }] },
  { title: "Exfiltration", code: "TA0010 · T1041 Exfiltration Over C2 Channel", text: "Faire sortir les données. Souvent par le canal déjà ouvert avec le serveur C2, en petits morceaux.", here: "Le dossier fictif quitte la maison. Le but est atteint.", tactics: ["exfil"], edges: ["collect-exfil"], net: [{ screen: "$ envoyer|D-42", wires: [["srv-c2", "bad"]] }, { screen: "$ envoyer|D-42|!sorti", file: "c2", wires: [["srv-c2", "bad"]] }] },
  { title: "Impact", code: "TA0040 · T1486 Data Encrypted for Impact", text: "Modifier, bloquer ou détruire. Un criminel chiffre tout. Une équipe rouge prouve qu’elle le pourrait, sans casser. L’impact peut aussi arriver sans aucun vol.", here: "Un seul fichier témoin est chiffré, créé exprès pour l’essai.", tactics: ["impact"], edges: ["exfil-impact", "to-impact"], net: [{ screen: "$ chiffrer|1 fichier", wires: [["pc2-srv", "bad"]] }, { screen: "$ chiffrer|1 fichier|témoin, exprès", marks: { pc1: [RotateCcw, ArrowUp, EyeOff], srv: [Lock] } }] },
  { title: "Le rapport, puis on rejoue", text: "Chaque geste est daté et porte son numéro ATT&CK. Rouge et bleu relisent ensemble : vu, bloqué, ou passé sans bruit ? C’est là que l’exercice prend sa valeur.", here: "Quatorze gestes, trois alertes. La liste de travail est écrite.", tactics: [], edges: [], net: [{ screen: "$ rapport|gestes datés|à rejouer", wires: [["blue-red", "ok"]] }] },
];

/** `after`: how far the attack has gone when the defence steps in. */
type Guard = Step & { after: number };
const DEFENCE: Guard[] = [
  { after: 2, title: "Avant l’entrée, presque rien à voir", code: "Reconnaissance · Resource Development", text: "Ces deux tactiques se jouent chez l’adversaire. On publie moins, on surveille les noms de domaine qui imitent le nôtre, et on accepte de ne pas tout voir.", here: "Un nom trop proche du nôtre vient d’être réservé. Il est bloqué d’avance.", tactics: ["recon", "dev"], edges: ["recon-dev"], net: [{ screen: "$ noms voisins|!1 nom imité" }, { screen: "$ noms voisins|!1 nom imité|bloqué", shield: "red" }] },
  { after: 3, title: "Le courriel est signalé", code: "Contre Initial Access", text: "Un filtre d’abord, une personne ensuite. Un signalement en deux minutes permet de retirer le même courriel chez tous les autres.", here: "Awa appuie sur « Signaler ». Onze copies disparaissent.", tactics: ["access"], edges: ["dev-access"], net: [{ screen: "$ signalements|Awa, 9:02", siren: true }, { screen: "$ signalements|Awa, 9:02|11 retirés", mail: null, shield: "mail" }] },
  { after: 4, title: "Le programme est arrêté", code: "Contre Execution", text: "L’agent du poste (EDR) juge ce que fait un programme, pas seulement son nom. Un document qui lance des commandes n’a rien d’habituel.", here: "Le poste d’Awa est isolé en une minute.", tactics: ["exec"], edges: ["access-exec"], net: [{ screen: "$ poste d’Awa|!commande ?", siren: true }, { screen: "$ poste d’Awa|!commande ?|isolé", shield: "pc1" }] },
  { after: 5, title: "L’appel vers l’extérieur est coupé", code: "Contre Command and Control", text: "Un appel régulier, jour et nuit, vers un nom tout récent : le DNS et le proxy le voient. Couper ce fil rend l’opérateur aveugle partout à la fois.", here: "Toutes les 60 secondes, le même nom. Oumar ferme la sortie.", tactics: ["c2"], edges: [], net: [{ screen: "$ sorties|!1 par minute", siren: true, wires: [["pc1-c2", "bad"]] }, { screen: "$ sorties|!1 par minute|coupé", shield: "exit" }] },
  { after: 9, title: "Le secret volé n’ouvre rien", code: "Contre Credential Access", text: "Mémoire protégée, mot de passe local différent sur chaque poste, comptes d’administration réservés à des postes dédiés. Le vol échoue, ou ne sert à rien.", here: "Paul ne dépanne plus avec son compte d’administration.", tactics: ["creds"], edges: ["elev-creds"], net: [{ screen: "$ mémoire lue|!poste d’Awa", siren: true }, { screen: "$ mémoire lue|!poste d’Awa|rien d’utile", shield: "pc1" }] },
  { after: 10, title: "Un poste ne parle pas à un poste", code: "Contre Lateral Movement", text: "Deux postes de travail n’ont presque jamais à ouvrir une session l’un chez l’autre. La segmentation ferme ce passage, et l’essai fait sonner.", here: "La boucle s’arrête au premier tour : une machine perdue, pas trois.", tactics: ["lateral"], edges: ["creds-lateral", "loop"], net: [{ screen: "$ sessions|!Awa vers Paul", siren: true, wires: [["pc1-pc2", "bad"]] }, { screen: "$ sessions|!Awa vers Paul|fermé", shield: "pc2" }] },
  { after: 12, title: "La sortie anormale se remarque", code: "Contre Exfiltration", text: "Un serveur de fichiers n’a pas à écrire sur Internet. Une règle de sortie l’empêche, et le volume inhabituel prévient la veille.", here: "Deux gigaoctets en dix minutes : jamais vu depuis ce serveur.", tactics: ["exfil"], edges: ["collect-exfil"], net: [{ screen: "$ volumes|!serveur : 2 Go", siren: true, wires: [["srv-c2", "bad"]] }, { screen: "$ volumes|!serveur : 2 Go|arrêté", shield: "exit" }] },
  { after: 14, title: "Et si tout a échoué", code: "Contre Impact", text: "Une sauvegarde hors ligne, que l’attaquant ne peut pas atteindre, et une restauration déjà répétée. On perd des heures, pas la mutuelle.", here: "La copie d’hier soir revient en quatre heures.", tactics: ["impact"], edges: ["exfil-impact", "to-impact"], net: [{ screen: "$ restaurer|copie d’hier", siren: true }, { screen: "$ restaurer|copie d’hier|vérifiée", shield: "srv", srv: undefined, marks: {} }] },
];

const STORIES: { name: string; steps: Step[] }[] = [{ name: "L’attaque, pas à pas", steps: ATTACK }, { name: "Où la défense peut l’arrêter", steps: DEFENCE }];

/** The state of the network once every moment has been played. */
const played = (moments: Net[]) => moments.reduce<Net>((net, m) => ({ ...net, wires: undefined, shield: undefined, siren: undefined, ...m }), {});
const before = (steps: Step[], step: number): Net[] => ("after" in steps[step] ? ATTACK.slice(0, (steps[step] as Guard).after + 1) : steps.slice(0, step)).flatMap((s) => s.net);

const thing = (prop: Prop, state?: string) => PROPS[prop](state, { id: "", prop, x: 0, y: 0 });

function Ground({ map, net, blue, turn }: { map: Layout; net: Net; blue: boolean; turn: string }) {
  const { ground: g, size: s } = map;
  const put = (id: string, [x, y]: Point, what: ReactNode, shown = true, scale = s) => <g key={id} className="at-item" style={{ transform: `translate(${x}px, ${y}px)`, opacity: shown ? 1 : 0 }}><g transform={`scale(${scale})`}>{what}</g></g>;
  const travel = <K extends string>(spots: Record<K, Point>, at: K | null | undefined): Point => (at ? spots[at] : (Object.values(spots) as Point[]).at(-1)!);
  const [ix, iy, iw, ih] = g.inside;
  const bottom = map.h + map.rise;
  return (
    <g transform={map.rise ? `translate(0 ${-map.rise})` : undefined}>
      <rect y={g.top} width={map.w} height={bottom - g.top} rx="14" fill="#eef4f2" />
      {g.floors.map((y) => <rect key={y} y={y} width={map.w} height={y === g.floors.at(-1) ? bottom - y : 24} rx={y === g.floors.at(-1) ? 14 : 0} fill="#dfe5e3" />)}
      <rect x={ix} y={iy} width={iw} height={ih} rx="12" className="at-atk-inside" />
      <text x={g.title[0]} y={g.title[1]} textAnchor="middle" className="at-atk-tag">Le réseau de la mutuelle</text>
      {map.wall && put("wall", map.wall, thing("wall"))}
      {net.wires?.map(([id, tone]) => <path key={turn + id} className="at-wire" data-tone={tone} d={map.wires[id]} />)}
      {put("red", map.red, <><path d="M-13 -13 h22 M-2 -12 v12 M-11 0 h18" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><Person x={0} y={0} {...PEOPLE.thief} pose="sit" /></>)}
      {put("desk", map.desk, thing("desk"), true, s * 0.76)}{put("laptop", map.laptop, thing("laptop"), true, s * 0.8)}
      {put("c2", map.c2, thing("server", net.c2 ? "bad" : undefined), Boolean(net.c2))}
      {put("awa", map.awa, <Person x={0} y={0} {...PEOPLE.awa} />)}
      {put("blue", map.blue, map.blueDesk ? <><path d="M-9 -13 h22 M2 -12 v12 M-7 0 h18" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><Person x={0} y={0} {...PEOPLE.oumar} pose="sit" flip /></> : <Person x={0} y={0} {...PEOPLE.oumar} flip />)}
      {map.blueDesk && <>{put("bd", map.blueDesk, thing("desk"), true, s * 0.76)}{put("bl", [map.blueDesk[0], map.laptop[1]], thing("laptop"), true, s * 0.8)}</>}
      {(["pc1", "pc2"] as const).map((id) => put(id, map.machines[id], thing("laptop", net[id])))}
      {put("srv", map.machines.srv, thing("server", net.srv))}
      {(Object.keys(net.marks ?? {}) as Machine[]).flatMap((id) => net.marks![id]!.map((Icon, i) => { const [x, y] = map.machines[id], r = 11 * Math.max(1, s * 0.9), at = i - (net.marks![id]!.length - 1) / 2; return <g key={id + i} transform={`translate(${x + at * r * 2.1} ${y - (id === "srv" ? 76 : 50) * s})`}><circle r={r} fill={AMBER} stroke={INK} strokeWidth="2" /><Icon x={-r * 0.62} y={-r * 0.62} width={r * 1.24} height={r * 1.24} color={INK} strokeWidth={2.6} /></g>; }))}
      {put("mail", travel(map.mail, net.mail), thing("envelope", net.mail === "red" ? undefined : "bad"), Boolean(net.mail), s * 0.85)}
      {put("key", travel(map.key, net.key), thing("key", "bad"), Boolean(net.key), s * 0.95)}
      {put("file", travel(map.file, net.file), thing("folder"), Boolean(net.file), s * 0.85)}
      {put("siren", map.siren, thing("siren", net.siren ? "on" : undefined), blue, s * 0.9)}
      {net.shield && <g transform={`translate(${map.shields[net.shield].join(" ")}) scale(${s * 0.95})`}><g key={turn} className="at-atk-shield">{thing("shield")}</g></g>}
      {put("screen", map.screen[blue ? "blue" : "red"], thing("console", net.screen), true, Math.max(1, s * 0.98))}
      {map.tags.filter(([name]) => net.c2 || name !== "Serveur C2").map(([name, x, y]) => <text key={name} x={x} y={y} textAnchor="middle" className="at-atk-tag">{name}</text>)}
      {!map.wall && <text x={map.screen.red[0]} y={map.screen.red[1] + 32} textAnchor="middle" className="at-atk-tag">{blue ? "Écran de la veille" : "Écran du rouge"}</text>}
    </g>
  );
}

function Drawing({ map, story, step, onTactic }: { map: Layout; story: number; step: number; onTactic: (id: Tactic) => void }) {
  const { steps } = STORIES[story], now = steps[step], moments = now.net, beat = useBeat(step, moments.length);
  const net = played([...before(steps, step), ...moments.slice(0, beat + 1)]);
  const wide = map.id === "large", blue = story === 1;
  const look = (kind: "tactics" | "edges", id: string) => ((now[kind] as string[]).includes(id) ? "now" : blue || steps.slice(0, step).some((s) => (s[kind] as string[]).includes(id)) ? "past" : "next");
  const [fx, fy, fw, fh] = map.frame;
  return (
    <svg viewBox={`0 -9 ${map.w} ${map.h + 9}`} className="at-risk-map at-atk-map" data-map={map.id} aria-hidden focusable="false">
      <defs>{(["now", "past", "next"] as const).map((s) => <marker key={s} id={`attaque-${map.id}-${s}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth={wide ? 12 : 10} markerHeight={wide ? 12 : 10} markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10z" data-look={s} /></marker>)}</defs>
      <rect x={fx - fw / 2} y={fy - fh / 2} width={fw} height={fh} rx="12" className="at-atk-frame" />
      {wide && !blue && <text x={491} y={143} textAnchor="middle" className="at-atk-loop">la boucle, machine après machine</text>}
      {(Object.keys(map.edges) as Edge[]).map((id) => { const s = look("edges", id); return <g key={id} className="at-risk-edge" data-look={s}><path d={map.edges[id]} markerEnd={`url(#attaque-${map.id}-${s})`} />{s === "now" && <path key={step} className="at-risk-run" d={map.edges[id]} />}</g>; })}
      {(Object.keys(map.tactics) as Tactic[]).map((id) => {
        const [x, y, w, h] = map.tactics[id], { name, en, two } = TACTICS[id], bar = h < 40;
        return (
          <g key={id} className="at-risk-node" data-look={look("tactics", id)} onClick={() => onTactic(id)}>
            <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="9" />
            {wide ? (bar ? <text x={x} y={y + 5} textAnchor="middle">{name}{en !== name && <tspan className="at-atk-en" dx="8">{en}</tspan>}</text> : <><text x={x} y={en === name ? y + 5 : y - 2} textAnchor="middle">{name}</text>{en !== name && <text x={x} y={y + 15} textAnchor="middle" className="at-atk-en">{en}</text>}</>)
              : two ? two.map((t, i) => <text key={t} x={x} y={y - 3 + i * 14} textAnchor="middle">{t}</text>) : <text x={x} y={y + 4.5} textAnchor="middle">{name}</text>}
          </g>
        );
      })}
      <Ground map={map} net={net} blue={blue} turn={`${step}-${beat}-`} />
      {blue && now.tactics.map((id) => { const [x, y, w, h] = map.tactics[id]; return <g key={id} transform={`translate(${x + w / 2 - 8} ${y - h / 2 + (wide ? 8 : 5)}) scale(${wide ? 0.5 : 0.34})`}><circle cy="-24" r="31" fill={WHITE} stroke={BRIGHT} strokeWidth="3" />{thing("shield")}</g>; })}
    </svg>
  );
}

function Story({ which, from, starts, onTactic }: { which: number; from: number; starts: boolean; onTactic: (id: Tactic) => void }) {
  const { steps } = STORIES[which];
  const player = usePlayer(steps.map((s) => s.text + s.here), starts, steps.map((s) => (s.net.length + 1) * BEAT), from);
  const box = useFirstSight<HTMLDivElement>(() => { if (which === 0 && player.step === 0 && !player.playing) player.play(); });
  const { step } = player;
  return (
    <div ref={box}>
      {[WIDE, TALL].map((map) => <Drawing key={map.id} map={map} story={which} step={step} onTactic={onTactic} />)}
      <div className="at-tellings" aria-live={player.playing ? "off" : "polite"}>
        {steps.map((s, i) => <div key={s.title} data-on={i === step || undefined} aria-hidden={i !== step || undefined} inert={i !== step || undefined}><p className="at-told-title"><b>{i + 1}</b>{fr(s.title)}</p>{s.code && <p className="at-atk-code" lang="en">{s.code}</p>}<p><Cover>{fr(s.text)}</Cover></p><p className="at-risk-here"><b>{fr("À la mutuelle :")}</b> {fr(s.here)}</p></div>)}
      </div>
      <Player {...player} />
    </div>
  );
}

export function AttackMap(): ReactNode {
  const [at, setAt] = useState({ which: 0, from: 0, starts: false, turn: 0 });
  const open = (which: number, from: number, starts: boolean) => setAt({ which, from, starts, turn: at.turn + 1 });
  /** The same story when it speaks of that tactic, the attack otherwise. */
  const find = (id: Tactic) => { const i = STORIES[at.which].steps.findIndex((s) => s.tactics.includes(id)); return i < 0 ? open(0, ATTACK.findIndex((s) => s.tactics.includes(id)), false) : open(at.which, i, false); };
  return (
    <div className="at-widget at-risk">
      <div className="at-cases" role="group" aria-label="Choisir l’histoire">{STORIES.map((s, i) => <button key={s.name} type="button" aria-pressed={i === at.which} onClick={() => open(i, 0, true)}>{s.name}</button>)}</div>
      <Story key={at.turn} which={at.which} from={at.from} starts={at.starts} onTactic={find} />
    </div>
  );
}
