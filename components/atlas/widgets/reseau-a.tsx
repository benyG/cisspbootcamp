"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";

type Tone = "bad" | "warn" | undefined;
const bold = { fontWeight: 800 } as const;
const facts = { display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 14px" } as const;

function Facts({ items }: { items: [string, string][] }) {
  return <dl style={facts}>{items.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd style={{ margin: 0, ...bold }}>{v}</dd></div>)}</dl>;
}

/* ---------- modele-osi: wrappings, and who opens them ---------- */

type Device = "hub" | "switch" | "router" | "fw" | "proxy";
const DEVICES: { id: Device; name: string; level: number; title: string; text: string }[] = [
  { id: "hub", name: "Répéteur", level: 1, title: "Couche 1 : il ne lit rien", text: "Il régénère le signal et le renvoie. Il ne sait ni qui parle, ni à qui. Il ne peut donc rien filtrer." },
  { id: "switch", name: "Commutateur", level: 2, title: "Couche 2 : il lit l’adresse MAC", text: "Il choisit la prise de sortie et laisse la trame intacte. Les adresses IP et les ports ne l’intéressent pas." },
  { id: "router", name: "Routeur", level: 3, title: "Couche 3 : il lit l’adresse IP", text: "Il retire la trame, choisit la route, enlève 1 au TTL, puis refait une trame neuve pour le saut suivant." },
  { id: "fw", name: "Pare-feu à états", level: 4, title: "Couche 4 : il lit aussi les ports", text: "Il sait quelle connexion est ouverte, et par qui. Mais une attaque glissée dans le contenu lui échappe." },
  { id: "proxy", name: "Proxy applicatif", level: 7, title: "Couche 7 : il lit la demande elle-même", text: "Il peut juger une page, un verbe, un fichier. C’est la vue la plus fine, et la plus coûteuse en temps." },
];

function Layers() {
  const [size, setSize] = useState(120);
  const [device, setDevice] = useState<Device>("router");
  const [tls, setTls] = useState(false);
  const d = DEVICES.find((x) => x.id === device)!;
  const blind = tls && d.level === 7;
  const level = blind ? 4 : d.level;
  const frame = 14 + Math.max(46, size + 40) + 4, share = Math.round((size / frame) * 100);
  const boxes = [
    { at: 2, name: "Trame", head: "MAC", x: 6, y: 8, w: 328, h: 184, fill: "#e2e8ec" },
    { at: 3, name: "Paquet", head: "IP", x: 34, y: 46, w: 288, h: 134, fill: "#cfe8f2" },
    { at: 4, name: "Segment", head: "Port", x: 62, y: 84, w: 248, h: 86, fill: "#fbe3ad" },
    { at: 7, name: "Donnée", head: size > 1 ? `${size} octets` : "1 octet", x: 90, y: 122, w: 208, h: 40, fill: SOFT },
  ];
  return (
    <Box note="Ethernet, IPv4 et TCP sans option. Une trame très courte est complétée jusqu’à 64 octets.">
      <Slider label="Taille du message" value={size} show={size > 1 ? `${size} octets` : "1 octet"} min={1} max={1460} onChange={setSize} />
      <Choice label="Qui la reçoit ?" options={DEVICES} value={device} onChange={setDevice} />
      <svg viewBox="0 0 340 200" role="img" aria-label={`Quatre emballages imbriqués. ${d.name} : ${boxes.filter((b) => b.at <= level).map((b) => b.name).join(", ") || "aucun"} ouvert.`}>
        {boxes.map((b) => {
          const open = b.at <= level;
          return (
            <g key={b.name}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="7" fill={open ? b.fill : "#5a6b78"} stroke={INK} strokeWidth="2.5" strokeDasharray={open ? "7 4" : undefined} />
              <text x={b.x + 12} y={b.y + 24} fontSize="15" fontWeight="800" fill={open ? INK : WHITE}>{b.name}</text>
              <text x={b.x + b.w - 12} y={b.y + 24} fontSize="13.5" fontWeight="700" textAnchor="end" fill={open ? GREEN : WHITE}>{open ? `lu : ${b.head}` : "fermé"}</text>
            </g>
          );
        })}
      </svg>
      <Check label="Le contenu est chiffré par TLS" checked={tls} onChange={setTls} />
      <Read title={blind ? "Le contenu est illisible pour lui" : d.title} tone={blind || d.level === 1 ? "warn" : undefined}>
        {blind ? "Il lit encore les adresses, les ports et souvent le nom du site. Pour voir la demande, il lui faut les clés : on le place alors sur le serveur, ou on déchiffre et on protège ce point." : d.text}
        {` La trame pèse ${frame} octets, dont ${share} % de message.`}
      </Read>
    </Box>
  );
}

/* ---------- adressage-ip: the mask ---------- */

const ip = (s: string) => s.split(".").reduce((n, o) => n * 256 + Number(o), 0);
const dotted = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
const SOURCE = "10.4.7.21";
const TARGETS = [{ id: "10.4.7.200", name: "L’imprimante, 10.4.7.200" }, { id: "10.4.6.9", name: "Le voisin du dessous, 10.4.6.9" }, { id: "10.9.0.12", name: "L’agence, 10.9.0.12" }, { id: "203.0.113.80", name: "Un site web, 203.0.113.80" }];

function Mask() {
  const [bits, setBits] = useState(24);
  const [target, setTarget] = useState("10.4.6.9");
  const block = 2 ** (32 - bits), me = ip(SOURCE), start = Math.floor(me / block) * block, end = start + block - 1;
  const same = ip(target) >= start && ip(target) <= end;
  const hosts = bits === 32 ? 1 : bits === 31 ? 2 : block - 2;
  const [first, last] = bits >= 31 ? [start, end] : [start + 1, end - 1];
  const octets = SOURCE.split(".").map(Number), mask = 2 ** 32 - block;
  const count = `${hosts.toLocaleString("fr-FR")} machine${hosts > 1 ? "s" : ""} possible${hosts > 1 ? "s" : ""}.`;
  return (
    <Box note="Le poste d’Awa a l’adresse 10.4.7.21.">
      <Slider label="Masque" value={bits} show={`/${bits}, soit ${dotted(mask)}`} min={8} max={32} onChange={setBits} />
      <svg viewBox="0 0 340 152" role="img" aria-label={`${bits} bits de réseau, puis ${32 - bits} de machine.`}>
        {octets.map((o, r) => (
          <g key={r}>
            <text x="34" y={24 + r * 32} fontSize="17" fontWeight="800" textAnchor="end" fill={INK}>{o}</text>
            {o.toString(2).padStart(8, "0").split("").map((b, c) => {
              const net = r * 8 + c < bits;
              return <g key={c}><rect x={44 + c * 37} y={4 + r * 32} width="33" height="27" rx={net ? 3 : 13} fill={net ? INK2 : AMBER} stroke={INK} strokeWidth="1.5" /><text x={60.5 + c * 37} y={23 + r * 32} fontSize="15" fontWeight="800" textAnchor="middle" fill={net ? WHITE : INK}>{b}</text></g>;
            })}
          </g>
        ))}
        <rect x="44" y="136" width="14" height="13" rx="2" fill={INK2} /><text x="63" y="147.5" fontSize="13.5" fontWeight="700" fill={INK}>réseau : {bits} bits</text>
        <rect x="200" y="136" width="18" height="13" rx="6.5" fill={AMBER} stroke={INK} /><text x="223" y="147.5" fontSize="13.5" fontWeight="700" fill={INK}>machine : {32 - bits}</text>
      </svg>
      <Facts items={bits === 32 ? [["Adresse", `${dotted(start)}/32`]] : [["Réseau", `${dotted(start)}/${bits}`], ["Machines", `${dotted(first)} à ${dotted(last)}`], ["Diffusion", bits === 31 ? "aucune" : dotted(end)]]} />
      <Choice label="Awa écrit à :" options={TARGETS} value={target} onChange={setTarget} />
      <Read title={same ? "Même réseau : la trame part directement" : "Autre réseau : il faut passer par le routeur"} tone={same ? undefined : "warn"}>
        {`${count} `}
        {bits === 32 ? "Un /32 désigne une seule machine : utile dans une route ou une règle de pare-feu, pas pour un réseau de postes." : bits === 31 ? "Un /31 relie deux routeurs. C’est l’exception : ses deux adresses servent, sans adresse de diffusion." : same ? "Awa cherche l’adresse MAC de l’autre par ARP. Un routeur ou un pare-feu placé entre les réseaux ne voit pas cet échange." : "Awa envoie la trame à sa passerelle. C’est là que l’on peut poser un filtre."}
      </Read>
    </Box>
  );
}

/* ---------- routage: cut a link ---------- */

type Node = "S" | "N" | "D" | "A";
const NODES: Record<Node, { name: string; x: number; y: number }> = { S: { name: "Siège", x: 44, y: 100 }, N: { name: "Nord", x: 170, y: 34 }, D: { name: "Sud", x: 170, y: 166 }, A: { name: "Agence", x: 296, y: 100 } };
const LINKS: { id: string; a: Node; b: Node; cost: number; speed: string; tx: number; ty: number }[] = [
  { id: "SA", a: "S", b: "A", cost: 100, speed: "10 Mbit/s", tx: 104, ty: 100 },
  { id: "SN", a: "S", b: "N", cost: 1, speed: "1 Gbit/s", tx: 104, ty: 64 },
  { id: "NA", a: "N", b: "A", cost: 10, speed: "100 Mbit/s", tx: 236, ty: 64 },
  { id: "SD", a: "S", b: "D", cost: 10, speed: "100 Mbit/s", tx: 104, ty: 136 },
  { id: "DA", a: "D", b: "A", cost: 10, speed: "100 Mbit/s", tx: 236, ty: 136 },
  { id: "ND", a: "N", b: "D", cost: 1, speed: "1 Gbit/s", tx: 170, ty: 76 },
];

/** Every simple path from the head office to the branch, best first. */
function routes(down: string[], hops: boolean) {
  const found: { nodes: Node[]; links: string[]; cost: number }[] = [];
  const walk = (at: Node, nodes: Node[], links: string[], cost: number) => {
    if (at === "A") { found.push({ nodes, links, cost }); return; }
    for (const l of LINKS) {
      if (down.includes(l.id) || (l.a !== at && l.b !== at)) continue;
      const next = l.a === at ? l.b : l.a;
      if (!nodes.includes(next)) walk(next, [...nodes, next], [...links, l.id], cost + (hops ? 1 : l.cost));
    }
  };
  walk("S", ["S"], [], 0);
  return found.sort((x, y) => x.cost - y.cost);
}

function Paths() {
  const [down, setDown] = useState<string[]>([]);
  const [how, setHow] = useState<"ospf" | "rip">("ospf");
  const all = routes(down, how === "rip"), best = all[0];
  const slow = best?.links.includes("SA");
  const via = best?.nodes.map((n) => NODES[n].name).join(", ");
  const same = down.length > 0 && best?.links.join() === routes([], how === "rip")[0].links.join();
  const tie = all.length > 1 && all[1].cost === best.cost;
  return (
    <Box note="Coût OSPF calculé avec une référence de 1 Gbit/s : 1 pour 1 Gbit/s, 10 pour 100 Mbit/s, 100 pour 10 Mbit/s.">
      <Choice label="Comment choisir ?" options={[{ id: "ospf", name: "OSPF : le moindre coût" }, { id: "rip", name: "RIP : le moins de sauts" }]} value={how} onChange={setHow} />
      <svg viewBox="0 0 340 206" role="img" aria-label={best ? `Chemin suivi : ${via}.` : "Aucun chemin entre le siège et l’agence."}>
        {LINKS.map((l) => {
          const off = down.includes(l.id), used = best?.links.includes(l.id);
          return <path key={l.id} d={`M${NODES[l.a].x} ${NODES[l.a].y} L${NODES[l.b].x} ${NODES[l.b].y}`} stroke={off ? CORAL : used ? BRIGHT : STEEL} strokeWidth={used ? 9 : 4} strokeDasharray={off ? "4 9" : undefined} strokeLinecap="round" />;
        })}
        {LINKS.map((l) => {
          const off = down.includes(l.id);
          return <g key={l.id}><rect x={l.tx - 19} y={l.ty - 11} width="38" height="22" rx="7" fill={off ? "#fbd9cf" : WHITE} stroke={INK} strokeWidth="1.5" /><text x={l.tx} y={l.ty + 5} fontSize="14" fontWeight="800" textAnchor="middle" fill={INK}>{off ? "✕" : how === "rip" ? 1 : l.cost}</text></g>;
        })}
        {Object.entries(NODES).map(([id, n]) => <g key={id}><circle cx={n.x} cy={n.y} r="27" fill={best?.nodes.includes(id as Node) ? INK2 : WHITE} stroke={INK} strokeWidth="3" /><text x={n.x} y={n.y + 5} fontSize="13.5" fontWeight="800" textAnchor="middle" fill={best?.nodes.includes(id as Node) ? WHITE : INK}>{n.name}</text></g>)}
      </svg>
      <div className="at-pick" role="group" aria-label="Liens en service">
        <span>Touchez un lien pour le couper ou le rétablir</span>
        {LINKS.map((l) => { const up = !down.includes(l.id); return <button key={l.id} type="button" aria-pressed={up} onClick={() => setDown(up ? [...down, l.id] : down.filter((x) => x !== l.id))}>{NODES[l.a].name}–{NODES[l.b].name}<br /><small style={{ color: "inherit" }}>{up ? l.speed : "coupé"}</small></button>; })}
      </div>
      <Read title={best ? `${via} : ${how === "rip" ? `${best.cost} saut${best.cost > 1 ? "s" : ""}` : `coût ${best.cost}`}` : "Plus de chemin du siège à l’agence"} tone={!best ? "bad" : slow ? "warn" : undefined}>
        {!best ? "Aucune suite de liens ne les relie plus. Des chemins posés à des endroits différents rendent ce cas plus rare."
          : how === "rip" && slow ? "Un seul saut, donc le meilleur chemin pour RIP. C’est pourtant le lien le plus lent du réseau : RIP ne regarde pas le débit."
            : slow ? "Il ne reste que le vieux lien lent. Tout passe encore, au ralenti : c’est un secours."
              : how === "rip" && tie ? "Deux chemins ont autant de sauts. Celui du Nord est montré ; un routeur peut aussi se servir des deux."
                : same ? "Ce qui est coupé ne servait pas à ce trafic. Le chemin reste le même, mais il reste moins de secours."
                : how === "rip" ? "Les voisins se passent leurs distances, et le nouveau chemin apparaît de proche en proche. RIP met plus longtemps qu’OSPF à s’accorder."
                : down.length ? "Chaque routeur a reçu la nouvelle carte et refait le calcul. Le trafic se détourne sans que personne n’intervienne."
                  : "Le chemin passe par un routeur de plus, mais par des liens rapides. OSPF additionne les coûts et garde la plus petite somme."}
      </Read>
    </Box>
  );
}

/* ---------- qualite-service: one queue, two uses ---------- */

const ROOM = 200;
/** M/M/1/K: average wait (in packets) and share of lost packets, for a load of 1 = full link. */
function queue(load: number) {
  if (Math.abs(load - 1) < 1e-9) return { wait: ROOM / 2 / (1 - 1 / (ROOM + 1)), loss: 1 / (ROOM + 1) };
  const top = load ** (ROOM + 1), loss = ((1 - load) * load ** ROOM) / (1 - top);
  return { wait: (load / (1 - load) - ((ROOM + 1) * top) / (1 - top)) / (load * (1 - loss)), loss };
}
const ms = (v: number) => (v < 1 ? "moins de 1 ms" : `${Math.round(v)} ms`);
type Policy = "none" | "voice" | "shape" | "double";

function Queue() {
  const [asked, setAsked] = useState(115);
  const [policy, setPolicy] = useState<Policy>("none");
  const double = policy === "double", first = policy === "voice" || policy === "shape";
  const load = policy === "shape" ? Math.min(asked / 100, 0.85) : asked / 100 / (double ? 2 : 1);
  const packet = double ? 0.6 : 1.2, q = queue(load), all = q.wait * packet;
  const voice = first ? Math.min(load, 1) * packet + packet : all, voiceLoss = first ? 0 : q.loss;
  const fileLoss = first ? Math.min(1, (q.loss * load) / Math.max(load - 0.1, 0.1)) : q.loss;
  const good = voice + 30 <= 150 && voiceLoss <= 0.01, held = policy === "shape" && asked > 85;
  const waiting = Math.min(12, Math.round((all / (packet * ROOM)) * 12) + (load > 0.6 ? 1 : 0));
  const row = Array.from({ length: waiting }, (_, i) => i % 5 === 2);
  if (first) row.sort((a, b) => Number(b) - Number(a));
  return (
    <Box note="Modèle simple : lien de 10 Mbit/s, file de 200 paquets, voix à 10 % du lien, 30 ms comptés pour le reste du trajet. Ordres de grandeur.">
      <Slider label="Trafic demandé" value={asked} show={`${asked} % du lien`} min={20} max={140} step={5} onChange={setAsked} />
      <Choice label="Que fait Théo ?" options={[{ id: "none" as Policy, name: "Rien : premier arrivé" }, { id: "voice" as Policy, name: "La voix d’abord" }, { id: "shape" as Policy, name: "La voix d’abord, sauvegarde bridée" }, { id: "double" as Policy, name: "Un lien deux fois plus gros" }]} value={policy} onChange={setPolicy} />
      <svg viewBox="0 0 340 66" style={{ maxWidth: 560, display: "block", margin: "0 auto" }} role="img" aria-label={`${waiting === 0 ? "File vide" : waiting > 10 ? "File pleine" : "File en partie remplie"}, ${first ? "voix devant" : "ordre d’arrivée"}.`}>
        <path d="M4 14 h252 v40 h-252" fill={PALE} stroke={INK} strokeWidth="2.5" />
        <path d={double ? "M256 14 h80 M256 54 h80" : "M256 24 h80 M256 44 h80"} stroke={INK} strokeWidth="2.5" /><path d="M286 34 h36 m-10 -7 l10 7 l-10 7" fill="none" stroke={GREEN} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {row.map((v, i) => <g key={i}><rect x={235 - i * 20.5} y="22" width="17" height="24" rx={v ? 8 : 2} fill={v ? BRIGHT : AMBER} stroke={INK} strokeWidth="1.8" /><text x={243.5 - i * 20.5} y="39.5" fontSize="14" fontWeight="800" textAnchor="middle" fill={INK}>{v ? "V" : "S"}</text></g>)}
      </svg>
      <p style={{ fontSize: 14, textAlign: "center", margin: "0 0 10px" }}>V : voix. S : sauvegarde. La sortie est à droite.</p>
      <Bars items={[
        { name: "Attente de la voix", note: "au-delà de 120 ms environ, l’appel devient pénible", value: (voice / 240) * 100, show: ms(voice), tone: voice > 120 ? "bad" : voice > 40 ? "warn" : undefined },
        { name: "Attente de la sauvegarde", value: held ? 100 : (all / 240) * 100, show: held ? "elle patiente à la source" : ms(all), tone: held ? "warn" : all > 120 ? "bad" : undefined },
        { name: "Paquets perdus", note: first ? "sauvegarde seule" : "voix et sauvegarde", value: fileLoss * 100, show: `${(fileLoss * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`, tone: fileLoss > 0.01 ? "bad" : undefined },
      ]} />
      <Read title={good ? "L’appel passe bien" : "L’appel se hache"} tone={good ? (fileLoss > 0.01 ? "warn" : undefined) : "bad"}>
        {policy === "none" ? (load > 1 - 1e-9 && load < 1 + 1e-9 ? "Le lien est plein au plus juste. La moindre pointe remplit la file, et la voix attend derrière la sauvegarde." : load > 1 ? "On demande plus que le lien ne peut porter. La file déborde, et la voix attend derrière la sauvegarde." : load >= 0.9 ? "Le lien n’est pas plein en moyenne, mais la file s’allonge vite près de la limite. C’est le moment d’agir." : "Tant qu’il reste de la marge, la file est courte et personne n’a besoin de priorité.")
          : policy === "voice" ? (load >= 1 ? "La voix double tout le monde. Le débit n’a pas grandi pour autant : c’est la sauvegarde qui perd des paquets et les renvoie." : "La voix double tout le monde. La sauvegarde attend un peu plus, sans dommage.")
            : policy === "shape" ? (held ? "La sauvegarde est ralentie avant d’entrer dans la file. Plus rien ne se perd. Elle finira plus tard : à valider avec le métier." : "Rien à brider à ce niveau de trafic. La règle attend son heure.")
              : load > 0.6 ? "Cela suffit aujourd’hui, à un coût qui revient chaque mois. Et une sauvegarde plus grosse remplira aussi ce lien." : "Beaucoup de marge, payée toute l’année. Sans priorité, une pointe future hachera de nouveau la voix."}
      </Read>
    </Box>
  );
}

/* ---------- wifi-chiffrement: protection against intruder ---------- */

type Shield = "open" | "owe" | "wpa2" | "wpa3" | "ent";
type Threat = "listen" | "guess" | "phrase" | "twin";
type Verdict = [Tone, string, string];
const SHIELDS: { id: Shield; name: string }[] = [{ id: "open", name: "Ouvert" }, { id: "owe", name: "OWE" }, { id: "wpa2", name: "WPA2, phrase" }, { id: "wpa3", name: "WPA3, phrase" }, { id: "ent", name: "WPA3, certificats" }];
const THREATS: { id: Threat; name: string }[] = [{ id: "listen", name: "Écoute depuis la rue" }, { id: "guess", name: "Enregistre, puis devine chez lui" }, { id: "phrase", name: "Est un ancien stagiaire" }, { id: "twin", name: "Pose une fausse borne" }];
const VERDICTS: Record<Shield, Record<Threat, Verdict>> = {
  open: {
    listen: ["bad", "Il lit ce qui passe en clair", "L’air n’est pas chiffré. Seuls HTTPS ou un VPN cachent encore le contenu."],
    guess: ["bad", "Rien à deviner", "Il n’y a pas de phrase. Il entre comme tout le monde."],
    phrase: ["bad", "Il entre, comme n’importe qui", "Personne n’est identifié. Un tel réseau doit être coupé de celui de la maison."],
    twin: ["bad", "Rien ne les distingue", "Même nom, aucune preuve à fournir. Les appareils peuvent rejoindre la fausse tout seuls."],
  },
  owe: {
    listen: [undefined, "Il n’entend que du bruit", "Chaque appareil négocie sa propre clé avec la borne. Écouter ne suffit plus."],
    guess: [undefined, "Rien à deviner", "Les clés sont neuves à chaque connexion et ne viennent d’aucune phrase."],
    phrase: ["warn", "Il entre, comme n’importe qui", "OWE chiffre, sans identifier. C’est bien pour des visiteurs, sur un réseau à part."],
    twin: ["bad", "OWE ne le voit pas", "L’échange est chiffré, mais avec l’intrus. OWE ne dit jamais à qui l’on parle."],
  },
  wpa2: {
    listen: [undefined, "Illisible sans la phrase", "AES protège le trafic. Mais l’intrus peut garder son enregistrement pour plus tard."],
    guess: ["warn", "Tout dépend de la phrase", "L’ouverture de session captée lui suffit. Il essaie des phrases à grande vitesse, sans se montrer. Courte, elle tombe ; longue et au hasard, elle tient."],
    phrase: ["bad", "Il entre, et lit les autres", "Avec la phrase et une ouverture de session captée, il calcule la clé du voisin. Il faut changer la phrase partout."],
    twin: ["warn", "S’il a la phrase, cela marche", "Sans elle, la connexion échoue, mais il capte de quoi essayer des phrases chez lui. Sans PMF, il peut aussi déconnecter les gens pour les attirer."],
  },
  wpa3: {
    listen: [undefined, "Illisible, même plus tard", "La clé de chaque session est neuve. Si la phrase fuit un jour, l’ancien enregistrement reste secret."],
    guess: [undefined, "Un essai à la fois", "Son enregistrement ne sert à rien. Chaque essai demande un échange en direct avec la borne. Une phrase banale reste une mauvaise idée."],
    phrase: ["warn", "Il entre, mais ne lit pas les autres", "Écouter ne lui donne plus la clé du voisin. Il est tout de même à l’intérieur : la phrase est à changer."],
    twin: ["warn", "S’il a la phrase, cela marche", "SAE prouve que l’on connaît la phrase, pas que l’on est la mutuelle."],
  },
  ent: {
    listen: [undefined, "Illisible", "Chaque personne a sa clé de session, née de sa propre authentification."],
    guess: [undefined, "Rien à deviner", "Pas de phrase commune. Une clé privée sur chaque poste, hors de portée d’une recherche par essais."],
    phrase: [undefined, "Son accès est fermé", "Il n’a emporté aucun secret commun. Son certificat est révoqué, sans toucher aux autres."],
    twin: [undefined, "Le certificat le démasque", "Le poste exige le certificat du serveur de la mutuelle. À une condition : que cette vérification soit réglée, et verrouillée."],
  },
};

function Wifi() {
  const [shield, setShield] = useState<Shield>("wpa2");
  const [threat, setThreat] = useState<Threat>("guess");
  const [tone, title, text] = VERDICTS[shield][threat];
  const [colour, word] = tone === "bad" ? [CORAL, "Il gagne"] : tone === "warn" ? [AMBER, "Cela dépend"] : [BRIGHT, "Il échoue"];
  return (
    <Box>
      <Choice label="Le réseau est protégé par :" options={SHIELDS} value={shield} onChange={setShield} />
      <Choice label="L’intrus :" options={THREATS} value={threat} onChange={setThreat} />
      <svg viewBox="0 0 340 140" role="img" aria-label={`Un poste dans le bâtiment, un intrus dehors. ${word}.`}>
        <rect width="340" height="140" rx="10" fill="#dcebf3" /><rect y="124" width="340" height="16" fill="#9fc3a8" /><path d="M14 124 v-88 L98 8 L182 36 v88z" fill={WHITE} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <Person x={48} y={124} skin={0} top={GREEN} hair="afro" pose="hold" badge />
        <rect x="112" y="106" width="44" height="16" rx="3" fill={INK2} stroke={INK} strokeWidth="2" /><path d="M134 106 v-20" stroke={INK} strokeWidth="3" />{[10, 20, 30].map((r) => <path key={r} d={`M${134 - r} ${84 - r / 3} a${r} ${r} 0 0 1 ${2 * r} 0`} fill="none" stroke={BRIGHT} strokeWidth="3" opacity={1 - r / 45} />)}
        {threat === "twin" && <g><rect x="246" y="106" width="40" height="16" rx="3" fill={CORAL} stroke={INK} strokeWidth="2" /><path d="M266 106 v-16" stroke={INK} strokeWidth="3" /><path d="M252 84 a14 14 0 0 1 28 0" fill="none" stroke={CORAL} strokeWidth="3" /></g>}
        <Person x={312} y={124} skin={3} top="#51657a" hair="hood" hairColor="#51657a" pose="hold" flip />
        <path d={threat === "twin" ? "M242 112 H70" : "M288 82 H166"} stroke={colour} strokeWidth="4" strokeDasharray={tone === undefined ? "3 9" : "10 6"} strokeLinecap="round" />
        <rect x="190" y="5" width="140" height="30" rx="15" fill={colour} stroke={INK} strokeWidth="2.5" /><text x="260" y="26" fontSize="16" fontWeight="800" textAnchor="middle" fill={INK}>{word}</text>
      </svg>
      <Read title={title} tone={tone}>{text}</Read>
    </Box>
  );
}

/* ---------- ondes-courtes: range ---------- */

const STEPS = [0.02, 0.1, 0.5, 1, 3, 10, 30, 100, 300, 1000];
const WAVES = [{ name: "Badge NFC", usual: 0.1, far: 10 }, { name: "Casque Bluetooth", usual: 10, far: 1000 }, { name: "Ampoule Zigbee", usual: 100, far: 1000 }];
const metres = (d: number) => (d < 1 ? `${Math.round(d * 100)} cm` : d >= 1000 ? "1 km" : `${d} m`);
type Gear = "plain" | "big" | "relay";

function Range() {
  const [step, setStep] = useState(4);
  const [gear, setGear] = useState<Gear>("plain");
  const d = STEPS[step], at = (v: number) => 14 + ((Math.log10(v) + 2) / 5) * 312;
  const reach = WAVES.map((w) => ({ ...w, max: gear === "relay" ? 1000 : gear === "big" ? w.far : w.usual }));
  const near = reach.filter((w) => d <= w.max).map((w) => w.name);
  return (
    <Box note="Ordres de grandeur en terrain dégagé, au mieux ; échelle multipliée par dix à chaque graduation. Pour le badge et la grande antenne : écoute pendant qu’un lecteur l’interroge, mesurée en laboratoire.">
      <Slider label="Distance de l’inconnu" value={step} show={metres(d)} min={0} max={STEPS.length - 1} onChange={setStep} />
      <Choice label="Son matériel" options={[{ id: "plain" as Gear, name: "Un appareil ordinaire" }, { id: "big" as Gear, name: "Une grande antenne, pour écouter" }, { id: "relay" as Gear, name: "Un relais et un complice" }]} value={gear} onChange={setGear} />
      <svg viewBox="0 0 340 178" role="img" aria-label={`À ${metres(d)} : ${near.length ? near.join(", ") : "rien"} à portée.`}>
        {[0.01, 0.1, 1, 10, 100, 1000].map((v) => <g key={v}><path d={`M${at(v)} 8 v146`} stroke={PALE} strokeWidth="2" /><text x={Math.max(16, Math.min(322, at(v)))} y="172" fontSize="13.5" fontWeight="700" textAnchor="middle" fill={INK}>{metres(v)}</text></g>)}
        <path d={`M${at(d)} 8 V156`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
        {reach.map((w, i) => {
          const y = 14 + i * 48, ok = d <= w.max;
          return (
            <g key={w.name}>
              <text x="14" y={y + 10} fontSize="13.5" fontWeight="800" fill={INK} stroke={WHITE} strokeWidth="6" paintOrder="stroke">{w.name} : {ok ? "à portée" : "hors de portée"}</text>
              <rect x="14" y={y + 16} width={at(w.usual) - 14} height="16" rx="3" fill={ok ? CORAL : BRIGHT} stroke={INK} strokeWidth="1.5" />
              {w.max > w.usual && <rect x={at(w.usual)} y={y + 16} width={at(w.max) - at(w.usual)} height="16" rx="3" fill={ok ? "#fbd9cf" : SOFT} stroke={INK} strokeWidth="1.5" strokeDasharray="5 3" />}
            </g>
          );
        })}
        {reach.map((w, i) => <path key={w.name} d={`M${at(d)} ${30 + i * 48} v16`} stroke={INK} strokeWidth="4" />)}<circle cx={at(d)} cy="154" r="6" fill={INK} />
      </svg>
      <Read title={gear === "relay" ? "La distance ne compte plus" : near.length ? `${near.length} radio${near.length > 1 ? "s" : ""} à sa portée` : "Rien à sa portée"} tone={gear === "relay" ? "bad" : gear === "big" && near.length ? "warn" : near.length > 1 ? "warn" : undefined}>
        {gear === "relay" ? "Un complice se tient près du badge, l’autre près du lecteur. L’échange est authentique, il voyage seulement plus loin. Parade : mesurer le temps de réponse, ou demander un geste."
          : gear === "big" ? "La portée du constructeur vaut pour un appareil ordinaire. Une bonne antenne entend bien plus loin : c’est le chiffrement qui protège, pas les mètres."
            : d <= 0.1 ? "À cette distance, il est presque contre vous. La foule d’un métro suffit pourtant à créer ce moment."
              : near.length ? "Une radio à portée n’est pas une radio ouverte. Reste à voir si l’appairage est vérifié et si l’appareil est à jour."
                : "Avec cet appareil, il ne capte rien. Changez maintenant son matériel, sans bouger la distance."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { couches: Layers, masque: Mask, chemins: Paths, file: Queue, wifi: Wifi, portee: Range };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
