"use client";

import { Fragment, type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";

const PINK = "#fbd9cf";
const RUST = "#a83f29";
/** Nothing under 13 here: the drawings shrink to 0.87 on a phone. */
const word = { fontSize: 13, fontWeight: 700, fill: INK } as const;
const small = { fontSize: 13, fontWeight: 600, fill: "#33475e" } as const;

/* ---------- segmentation: how far one infected machine reaches ---------- */

type ZoneId = "accueil" | "compta" | "serveurs" | "cameras";
const ZONES: { id: ZoneId; name: string; x: number; y: number }[] = [
  { id: "accueil", name: "Accueil", x: 8, y: 8 }, { id: "compta", name: "Comptabilité", x: 172, y: 8 },
  { id: "serveurs", name: "Serveurs", x: 8, y: 116 }, { id: "cameras", name: "Caméras", x: 172, y: 116 },
];
/** What the filter lets through, zone by zone: always towards one server, on one port. */
const PLANNED: Record<ZoneId, ZoneId[]> = { accueil: ["serveurs"], compta: ["serveurs"], serveurs: [], cameras: [] };
type Net = "plat" | "vlan" | "filtre";

function Partitions() {
  const [net, setNet] = useState<Net>("plat");
  const [from, setFrom] = useState<ZoneId>("cameras");
  /** full: every port of the machine; one: a single port; none. */
  const reach = (z: ZoneId, i: number): "source" | "full" | "one" | "none" => {
    if (z === from) return i === 0 ? "source" : "full";
    if (net !== "filtre") return "full";
    return PLANNED[from].includes(z) && i === 0 ? "one" : "none";
  };
  const all = ZONES.flatMap((z) => [0, 1, 2].map((i) => reach(z.id, i)));
  const full = all.filter((r) => r === "full").length, one = all.filter((r) => r === "one").length;
  const fate = (z: ZoneId) => { const r = reach(z, 0); return z === from ? { text: "1 infectée, 2 à portée", hot: true } : r === "full" ? { text: "3 à portée", hot: true } : r === "one" ? { text: "1 port sur 1 serveur", hot: false } : { text: "hors de portée", hot: false }; };
  const name = ZONES.find((z) => z.id === from)!.name;
  const [title, why] = net === "plat"
    ? ["11 machines sur 11 à portée", "Un seul réseau : la machine infectée parle à toutes les autres directement. Aucun filtre n’est sur son chemin."]
    : net === "vlan"
      ? ["Encore 11 sur 11", "Quatre zones, mais le routeur fait suivre d’une zone à l’autre sans rien vérifier. Le trajet a changé, pas le résultat. C’est le piège des VLAN."]
      : one
        ? [`${full} voisines, et une seule porte ailleurs`, `La zone « ${name} » n’atteint plus qu’un serveur, sur un port prévu. Les deux voisines de la même zone restent exposées : c’est ce que réduit la micro-segmentation.`]
        : [`${full} voisines, et rien d’autre`, `La zone « ${name} » n’a aucune raison d’ouvrir une connexion vers les autres. Le filtre la garde chez elle.`];
  const walls = net !== "plat";
  return (
    <Box note="Trois machines par zone. « À portée » veut dire : on peut essayer de s’y connecter.">
      <Choice label="Le réseau" value={net} onChange={setNet} options={[{ id: "plat", name: "À plat" }, { id: "vlan", name: "VLAN, routage libre" }, { id: "filtre", name: "VLAN et filtrage" }]} />
      <Choice label="La machine infectée est chez" value={from} onChange={setFrom} options={ZONES.map((z) => ({ id: z.id, name: z.name }))} />
      <svg viewBox="0 0 330 224" role="img" aria-label={`Machine infectée : ${name}. ${full} machines entièrement à portée, ${one} par un seul port.`} style={{ maxWidth: 560, justifySelf: "center" }}>
        <rect x="1" y="1" width="328" height="222" rx="10" fill={walls ? "#eef4f2" : PINK} stroke={INK} strokeWidth="2" />
        {ZONES.map((z) => (
          <g key={z.id} transform={`translate(${z.x} ${z.y})`}>
            <rect width="150" height="100" rx="8" fill={walls ? WHITE : "none"} stroke={walls ? INK : "none"} strokeWidth="2.5" />
            <text x="75" y="19" textAnchor="middle" {...word}>{z.name}</text>
            {[0, 1, 2].map((i) => {
              const r = reach(z.id, i);
              return (
                <g key={i} transform={`translate(${27 + i * 48} 54)`}>
                  <rect x="-17" y="-24" width="34" height="25" rx="3" fill={r === "source" ? CORAL : r === "full" ? PINK : r === "one" ? AMBER : SOFT} stroke={INK} strokeWidth="2" /><path d="M-10 8 h20 M0 1 v7" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
                  {r === "source" && <path d="M-6 -17 l12 11 M6 -17 l-12 11" stroke={WHITE} strokeWidth="3.5" strokeLinecap="round" />}
                  {r === "full" && <path d="M0 -19 v9 M0 -5 v.5" stroke={RUST} strokeWidth="3.5" strokeLinecap="round" />}
                  {r === "one" && <path d="M-5 -2 v-15 h10 v15 M1.5 -9.5 v.5" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                  {r === "none" && <path d="M-6 -12 l4 5 l8 -9" fill="none" stroke={GREEN} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />}
                </g>
              );
            })}
            <text x="75" y="88" textAnchor="middle" {...word} fill={fate(z.id).hot ? RUST : GREEN}>{fate(z.id).text}</text>
          </g>
        ))}
        {walls && <g transform="translate(165 112)"><circle r="17" fill={net === "filtre" ? BRIGHT : STEEL} stroke={INK} strokeWidth="2.5" />{net === "filtre" ? <path d="M-6 -1 v-3 a6 6 0 0 1 12 0 v3 M-8 -1 h16 v9 h-16z" fill={WHITE} stroke={INK} strokeWidth="1.8" /> : <path d="M-9 0 h18 M0 -9 v18 M-9 0 l4 -4 M-9 0 l4 4 M9 0 l-4 -4 M9 0 l-4 4" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />}</g>}
      </svg>
      <Read title={title} tone={net === "filtre" ? undefined : "bad"}>{why}</Read>
    </Box>
  );
}

/* ---------- DMZ: put the rules back in order ---------- */

type Packet = { id: string; name: string; from: "internet" | "dmz" | "lan"; to: "dmz" | "app" | "lan" | "internet"; port: number; wanted: boolean };
type Rule = { id: string; text: string; pass: boolean; hit: (p: Packet) => boolean };
const inside = (p: Packet) => p.to === "app" || p.to === "lan";
const RULES: Record<string, Rule> = {
  large: { id: "large", text: "Toute zone vers l’interne, tout port (« provisoire »)", pass: true, hit: inside },
  web: { id: "web", text: "Internet vers le proxy, port 443", pass: true, hit: (p) => p.from === "internet" && p.to === "dmz" && p.port === 443 },
  fin: { id: "fin", text: "Tout le reste", pass: false, hit: () => true },
  app: { id: "app", text: "Proxy vers l’application, port 8443", pass: true, hit: (p) => p.from === "dmz" && p.to === "app" && p.port === 8443 },
  net: { id: "net", text: "Postes internes vers Internet, port 443", pass: true, hit: (p) => p.from === "lan" && p.to === "internet" && p.port === 443 },
};
const PACKETS: Packet[] = [
  { id: "a", name: "Un adhérent ouvre le portail", from: "internet", to: "dmz", port: 443, wanted: true },
  { id: "b", name: "Le proxy interroge l’application", from: "dmz", to: "app", port: 8443, wanted: true },
  { id: "c", name: "Awa lit un site web", from: "lan", to: "internet", port: 443, wanted: true },
  { id: "d", name: "Un inconnu vise un poste interne", from: "internet", to: "lan", port: 3389, wanted: false },
  { id: "e", name: "Le proxy, piraté, vise la base", from: "dmz", to: "lan", port: 5432, wanted: false },
];

function RuleOrder() {
  const START = ["large", "web", "fin", "app", "net"];
  const [order, setOrder] = useState(START);
  const [off, setOff] = useState<string[]>([]);
  const live = order.filter((id) => !off.includes(id));
  const judge = (p: Packet) => { const id = live.find((r) => RULES[r].hit(p)); return { rank: id ? order.indexOf(id) + 1 : 0, pass: id ? RULES[id].pass : false }; };
  const results = PACKETS.map((p) => ({ p, ...judge(p), good: judge(p).pass === p.wanted }));
  const good = results.filter((r) => r.good).length;
  const up = (i: number) => setOrder(order.map((id, k) => (k === i - 1 ? order[i] : k === i ? order[i - 1] : id)));
  const shut = live.indexOf("fin"), hidden = shut >= 0 ? live.slice(shut + 1).filter((id) => id !== "large") : [];
  const [title, why] = good === 5 && live.includes("large")
    ? ["Cinq sur cinq, avec une règle qui dort", "La règle large est placée sous la fermeture : rien ne l’atteint. Un changement d’ordre suffirait à tout rouvrir. Retirez-la."]
    : good === 5
    ? ["Cinq sur cinq", "Chaque besoin a sa ligne, le reste est fermé. Une seule règle « provisoire » oubliée en haut de la liste suffit à rendre une DMZ inutile."]
    : live[0] === "large"
      ? ["Une règle trop large passe avant tout", `La ligne ${order.indexOf("large") + 1} ouvre le réseau interne à toutes les zones. Vers l’interne, ce qui est écrit dessous arrive trop tard. Remarquez que le trajet du proxy marche grâce à elle : voilà pourquoi personne n’ose la retirer.`]
      : live.includes("large") && (shut < 0 || live.indexOf("large") < shut)
        ? ["La règle large est encore active", "Elle est plus bas, mais aucune ligne « Tout le reste » ne la précède. Un trajet non prévu finit par l’atteindre."]
        : hidden.length
          ? ["Des règles que personne n’atteint", `« ${RULES.fin.text} » ferme avant ${hidden.length > 1 ? `les ${hidden.length} lignes` : "la ligne"} du dessous. Remontez ce qui doit passer.`]
          : ["Il manque un trajet", "Une règle utile est retirée. Ce qui n’est écrit nulle part est bloqué par défaut."];
  return (
    <Box note="Le pare-feu lit de haut en bas et applique la première règle active qui correspond.">
      <ol aria-label="Règles du pare-feu, dans l’ordre" style={{ display: "grid", gap: 6 }}>
        {order.map((id, i) => {
          const r = RULES[id], dead = off.includes(id);
          return (
            <li key={id} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", border: "1px solid var(--color-line)", borderLeft: `6px solid ${dead ? STEEL : r.pass ? BRIGHT : CORAL}`, borderRadius: 10, padding: "8px 10px", background: dead ? PALE : WHITE }}>
              <span style={{ flex: "1 1 190px", textDecoration: dead ? "line-through" : undefined }}><b>{i + 1}. {r.pass ? "Laisser passer" : "Bloquer"}</b> : {r.text}</span>
              <span style={{ display: "flex", gap: 6 }}>
                <button type="button" className="at-tool" disabled={i === 0} style={{ minHeight: 40, padding: "6px 12px", opacity: i === 0 ? 0.4 : 1 }} aria-label={`Monter la règle : ${r.text}`} onClick={() => up(i)}>Monter</button>
                <button type="button" className="at-tool" style={{ minHeight: 40, padding: "6px 12px" }} aria-label={`${dead ? "Remettre" : "Retirer"} la règle : ${r.text}`} onClick={() => setOff(dead ? off.filter((x) => x !== id) : [...off, id])}>{dead ? "Remettre" : "Retirer"}</button>
              </span>
            </li>
          );
        })}
      </ol>
      <ul aria-label="Cinq trajets à l’essai" style={{ display: "grid", gap: 6 }}>
        {results.map(({ p, rank, pass, good: ok }) => (
          <li key={p.id} style={{ display: "grid", gridTemplateColumns: "26px 1fr", gap: 8, alignItems: "center", background: ok ? "var(--color-accent-soft)" : "#fbe6df", borderRadius: 10, padding: "8px 10px" }}>
            <svg viewBox="0 0 24 24" width="24" height="24" role="img" aria-label={ok ? "Comme voulu" : "Pas comme voulu"}><circle cx="12" cy="12" r="11" fill={ok ? GREEN : RUST} /><path d={ok ? "M6 12 l4 5 l8 -9" : "M12 6 v8 M12 17.5 v.5"} fill="none" stroke={WHITE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span><b>{p.name}</b> : {pass ? "passe" : "bloqué"}, {rank ? `ligne ${rank}` : "aucune règle"}{ok ? "." : p.wanted ? ". Il devrait passer." : ". Il ne devrait pas passer."}</span>
          </li>
        ))}
      </ul>
      <Read title={title} tone={good === 5 ? undefined : good >= 3 ? "warn" : "bad"}>{why}</Read>
      {(good === 5 || order.join() !== START.join() || off.length > 0) && <button type="button" className="at-tool" style={{ justifySelf: "start" }} onClick={() => { setOrder(START); setOff([]); }}>Recommencer</button>}
    </Box>
  );
}

/* ---------- SDN: three planes, two misfortunes ---------- */

type Plane = "aucun" | "donnees" | "controle" | "gestion";
type Harm = "arret" | "intrus";
const PLANE_CASES: Record<Exclude<Plane, "aucun">, Record<Harm, { title: string; why: string; now: string; fresh: string; rule: string; tone: "bad" | "warn" }>> = {
  donnees: {
    arret: { title: "Plus rien ne traverse ce commutateur", why: "C’est la panne que tout le monde remarque. La réponse est un second chemin, que le contrôleur met en service.", now: "Coupées", fresh: "Par un autre chemin, s’il existe", rule: "Possible", tone: "bad" },
    intrus: { title: "Il lit et modifie ce qui passe ici", why: "Le dégât se limite aux trajets de ce commutateur. Des échanges chiffrés de bout en bout ne lui apprennent presque rien.", now: "Passent, sous ses yeux", fresh: "Passent, sous ses yeux", rule: "Possible, sans garantie ici", tone: "warn" },
  },
  controle: {
    arret: { title: "Le réseau vit sur sa mémoire", why: "En mode « secure », les règles déjà posées servent jusqu’à leur fin de vie. Un trajet nouveau reste sans réponse. D’où plusieurs contrôleurs en grappe.", now: "Continuent, un temps", fresh: "Aucune décision", rule: "En attente du contrôleur", tone: "warn" },
    intrus: { title: "Il commande tout le réseau", why: "Ouvrir une zone, détourner un flux, couper un service : un ordre du contrôleur suffit, et chaque commutateur obéit. Peu de positions donnent autant de pouvoir.", now: "Détournables à volonté", fresh: "Où il veut", rule: "Les siennes comptent", tone: "bad" },
  },
  gestion: {
    arret: { title: "Le trafic passe, vous êtes aveugles", why: "Ni réglage, ni supervision. Personne ne s’en plaint, jusqu’à la panne suivante. Un accès hors bande évite de devoir se déplacer.", now: "Continuent", fresh: "Fonctionnent", rule: "Impossible", tone: "warn" },
    intrus: { title: "Il a les clés de l’administrateur", why: "Avec le compte de Théo, il change la politique, puis efface ses traces. Réseau d’administration séparé, second facteur, journal envoyé ailleurs.", now: "Continuent, pour l’instant", fresh: "Selon sa politique", rule: "Lui aussi peut en écrire", tone: "bad" },
  },
};

function Planes() {
  const [plane, setPlane] = useState<Plane>("controle");
  const [harm, setHarm] = useState<Harm>("arret");
  const c = plane === "aucun" ? null : PLANE_CASES[plane][harm];
  const look = (p: Plane) => (p !== plane ? { fill: SOFT, mark: "" } : harm === "arret" ? { fill: STEEL, mark: "arrêté" } : { fill: CORAL, mark: "intrus" });
  const rows: [Exclude<Plane, "aucun">, string, string, number][] = [["gestion", "Gestion", "régler, surveiller", 8], ["controle", "Contrôle", "décider des chemins", 78], ["donnees", "Données", "faire passer les paquets", 148]];
  /** The link that comes down to this plane, broken when either end has stopped. */
  const cut = (id: Plane) => harm === "arret" && (plane === id || (plane === "gestion" && id === "controle") || (plane === "controle" && id === "donnees"));
  const flows = !(plane === "donnees" && harm === "arret");
  return (
    <Box note="Réseau SDN, commutateurs réglés en mode « secure ». Les plans existent aussi dans un routeur classique, réunis dans le même boîtier.">
      <Choice label="Le plan touché" value={plane} onChange={setPlane} options={[{ id: "aucun", name: "Aucun" }, { id: "donnees", name: "Données" }, { id: "controle", name: "Contrôle" }, { id: "gestion", name: "Gestion" }]} />
      {plane !== "aucun" && <Choice label="Ce qui lui arrive" value={harm} onChange={setHarm} options={[{ id: "arret", name: "Il s’arrête" }, { id: "intrus", name: "Un intrus le tient" }]} />}
      <svg viewBox="0 0 330 206" role="img" aria-label={c ? `Plan touché : ${plane}. ${c.title}` : "Les trois plans fonctionnent."} style={{ maxWidth: 560, justifySelf: "center" }}>
        {rows.map(([id, name, does, y]) => { const l = look(id); return (
          <g key={id}>
            {y > 8 && (cut(id) ? <path d={`M160 ${y - 15} l10 10 M170 ${y - 15} l-10 10`} stroke={RUST} strokeWidth="3.5" strokeLinecap="round" /> : <path d={`M165 ${y - 17} v13 m-5 -5 l5 5 l5 -5`} fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
            <rect x="8" y={y} width="314" height="50" rx="9" fill={l.fill} stroke={INK} strokeWidth="2.5" />
            <text x="22" y={y + 22} {...word}>{name}</text><text x="22" y={y + 39} {...small} fill={l.fill === CORAL ? INK : small.fill}>{does}</text>
            {l.mark && <g><rect x="246" y={y + 13} width="66" height="24" rx="12" fill={INK} /><text x="279" y={y + 29.5} textAnchor="middle" fontSize="13" fontWeight="700" fill={WHITE}>{l.mark}</text></g>}
            {!l.mark && <path d={`M290 ${y + 25} l6 7 l12 -14`} fill="none" stroke={GREEN} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        ); })}
        {flows && [186, 206, 226].map((x) => <rect key={x} x={x} y="166" width="13" height="13" rx="2" fill={plane === "donnees" ? AMBER : BRIGHT} stroke={INK} strokeWidth="1.8" className="at-pulse" />)}
      </svg>
      <dl style={{ display: "grid", gap: 6 }}>
        {([["Conversations en cours", c?.now ?? "Continuent"], ["Trajets nouveaux", c?.fresh ?? "Fonctionnent"], ["Changer une règle", c?.rule ?? "Possible"]] as const).map(([k, v]) => <div key={k} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 12px", borderBottom: "1px solid var(--color-line)", paddingBottom: 6 }}><dt>{k}</dt><dd style={{ margin: 0, fontWeight: 700 }}>{v}</dd></div>)}
      </dl>
      <Read title={c?.title ?? "Tout fonctionne"} tone={c?.tone}>{c?.why ?? "L’administrateur règle, le contrôleur décide, les commutateurs transportent. Touchez un plan pour voir ce qui dépend de lui."}</Read>
    </Box>
  );
}

/* ---------- VPC: the way in, and the way back ---------- */

function RoundTrip() {
  const [aclIn, setAclIn] = useState(true);
  const [sgIn, setSgIn] = useState(true);
  const [sgOut, setSgOut] = useState(false);
  const [aclOut, setAclOut] = useState(false);
  const asked = aclIn && sgIn, answered = asked && aclOut;
  const [title, why] = !aclIn
    ? ["La demande s’arrête au sous-réseau", "L’ACL réseau est la première porte. Aucune de ses règles n’admet le port 443 en entrée."]
    : !sgIn
      ? ["La demande s’arrête devant la machine", "L’ACL a laissé passer, pas le groupe de sécurité. Les deux filtres doivent être d’accord."]
      : !aclOut
        ? ["Le serveur répond, et la réponse se perd", "L’ACL est sans état : elle a oublié la demande. La réponse part vers le port éphémère du visiteur, et aucune règle ne l’admet. Le visiteur voit une page qui ne vient jamais."]
        : sgOut
          ? ["L’échange aboutit", "Remarquez que la règle de sortie du groupe n’y est pour rien. Elle servira le jour où la machine ouvrira elle-même une connexion, pour une mise à jour par exemple."]
          : ["L’échange aboutit, sans règle de sortie du groupe", "Le groupe de sécurité est à état. Il se souvient de la demande admise, et laisse passer la réponse d’office."];
  const gate = (x: number, y: number, open: boolean, label: string, memory = false) => (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-9" y="-24" width="18" height="48" rx="4" fill={open ? BRIGHT : memory ? AMBER : CORAL} stroke={INK} strokeWidth="2.5" />
      {open ? <path d="M-4 0 l3 4 l6 -8" fill="none" stroke={WHITE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : memory ? <path d="M0 -8 v8 h5" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M-4 -4 l8 8 M4 -4 l-8 8" stroke={WHITE} strokeWidth="3" strokeLinecap="round" />}
      <text x="0" y="-30" textAnchor="middle" {...small}>{label}</text>
    </g>
  );
  const way = (from: number, to: number, y: number, ok: boolean) => <path d={`M${from} ${y} H${to} m${to > from ? -7 : 7} -5 l${to > from ? 7 : -7} 5 l${to > from ? -7 : 7} 5`} fill="none" stroke={ok ? GREEN : RUST} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <Box note="Vocabulaire et comportement d’AWS. Le visiteur appelle le port 443 et attend la réponse sur un port tiré au hasard, ici 50112.">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "0 24px" }}>
        <Check label="ACL réseau, entrée : port 443" checked={aclIn} onChange={setAclIn} />
        <Check label="Groupe de sécurité, entrée : port 443" checked={sgIn} onChange={setSgIn} />
        <Check label="Groupe de sécurité, sortie : tout" checked={sgOut} onChange={setSgOut} />
        <Check label="ACL réseau, sortie : ports 1024 à 65535" checked={aclOut} onChange={setAclOut} />
      </div>
      <svg viewBox="0 0 330 212" role="img" aria-label={title} style={{ maxWidth: 600, justifySelf: "center" }}>
        <rect x="71" y="8" width="253" height="196" rx="10" fill="#eef4f2" stroke={INK} strokeWidth="2" strokeDasharray="6 5" /><text x="312" y="24" textAnchor="end" {...small}>Sous-réseau</text>
        <circle cx="32" cy="84" r="11" fill={INK2} /><path d="M12 124 q0 -24 20 -24 q20 0 20 24z" fill={INK2} /><text x="32" y="142" textAnchor="middle" {...small}>Visiteur</text>
        <rect x="258" y="66" width="54" height="84" rx="6" fill={asked ? INK2 : "#8b9aa5"} stroke={INK} strokeWidth="2.5" />{[78, 98, 118].map((y) => <g key={y}><rect x="265" y={y} width="40" height="13" rx="2" fill={INK} /><circle cx="272" cy={y + 6.5} r="3" fill={asked ? BRIGHT : STEEL} /></g>)}<text x="285" y="167" textAnchor="middle" {...small}>Serveur</text>
        {way(56, 86, 78, true)}{aclIn && way(108, 176, 78, true)}{asked && way(198, 252, 78, true)}
        {asked && way(252, 200, 144, true)}{asked && way(176, 110, 144, true)}{answered && way(86, 64, 144, true)}
        {gate(97, 78, aclIn, "ACL")}{gate(187, 78, sgIn, "Groupe")}
        {gate(187, 144, sgOut, "", true)}{gate(97, 144, aclOut, "")}
        <text x="142" y="68" textAnchor="middle" {...small}>demande</text><text x="142" y="134" textAnchor="middle" {...small}>réponse</text>
        {!sgOut && asked && <text x="187" y="184" textAnchor="middle" {...small}>s’en souvient</text>}
        {asked && !aclOut && <text x="97" y="184" textAnchor="middle" {...small} fill={RUST}>perdue</text>}
      </svg>
      <Read title={title} tone={answered ? undefined : "bad"}>{why}</Read>
    </Box>
  );
}

/* ---------- denial of service: the pipe, then the table ---------- */

const REFLECTORS = [{ id: "dns", name: "DNS", factor: 54, range: "28 à 54" }, { id: "ntp", name: "NTP", factor: 556.9, range: "556,9" }, { id: "cldap", name: "CLDAP", factor: 70, range: "56 à 70" }, { id: "memcached", name: "Memcached", factor: 51000, range: "10 000 à 51 000" }];
/** Mbit/s in words. */
const flow = (m: number) => { const [v, u] = m >= 1e6 ? [m / 1e6, "Tbit/s"] : m >= 1000 ? [m / 1000, "Gbit/s"] : [m, "Mbit/s"]; return `${v.toLocaleString("fr-FR", { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u}`; };
const HOLD = 63, SEATS = 1024;

function Flood() {
  const [mode, setMode] = useState<"lien" | "table">("lien");
  const [sent, setSent] = useState(20);
  const [by, setBy] = useState("dns");
  const [link, setLink] = useState(1000);
  const [bcp, setBcp] = useState(false);
  const [syn, setSyn] = useState(12);
  const [cookies, setCookies] = useState(false);
  const r = REFLECTORS.find((x) => x.id === by)!;
  const got = bcp ? 0 : sent * r.factor;
  const scale = (m: number) => (m <= 1 ? 0 : (Math.log10(m) / 7.2) * 100);
  const taken = Math.min(SEATS, syn * HOLD), full = taken >= SEATS;
  return (
    <Box note={mode === "lien" ? "Barres en échelle logarithmique. Facteurs maximaux relevés par la CISA, appliqués tels quels : un ordre de grandeur, en pratique souvent moins." : "Hypothèses : 1 024 places, et 63 secondes par connexion fantôme, la durée par défaut de Linux avec cinq rappels."}>
      <Choice label="Ce que l’on épuise" value={mode} onChange={setMode} options={[{ id: "lien", name: "Le lien (amplification)" }, { id: "table", name: "La table (inondation SYN)" }]} />
      {mode === "lien" ? <>
        <Slider label="Envoyé par l’attaquant" value={sent} show={flow(sent)} min={1} max={200} onChange={setSent} />
        <Choice label="Service détourné" value={by} onChange={setBy} options={REFLECTORS.map((x) => ({ id: x.id, name: x.name }))} />
        <Choice label="Votre lien Internet" value={link} onChange={setLink} options={[{ id: 1000, name: "1 Gbit/s" }, { id: 10000, name: "10 Gbit/s" }, { id: 100000, name: "100 Gbit/s" }]} />
        <Check label="Son opérateur bloque les fausses adresses (BCP 38)" checked={bcp} onChange={setBcp} />
        <Bars items={[{ name: "Envoyé", value: scale(sent), show: flow(sent) }, { name: "Reçu par la victime", note: `Facteur ${r.range}`, value: scale(got), show: bcp ? "rien" : flow(got), tone: got > link ? "bad" : got > link / 2 ? "warn" : undefined }, { name: "Votre lien", value: scale(link), show: flow(link) }]} />
        {bcp ? <Read title="L’attaque ne part pas">La demande portait votre adresse, qui n’est pas celle de ce client. Son opérateur l’écarte. Cette mesure agit à la source, mais elle dépend des autres réseaux, pas de vous.</Read>
          : got > link ? <Read title="Le lien est plein" tone="bad">{`${flow(got)} arrivent sur un lien de ${flow(link)}. Les vrais visiteurs n’ont plus de place, et votre pare-feu est du mauvais côté. Il faut filtrer en amont, chez l’opérateur ou un service spécialisé.`}</Read>
            : <Read title={got > link / 2 ? "Le lien tient, de peu" : "Le lien tient"} tone={got > link / 2 ? "warn" : undefined}>Pour l’instant, le pare-feu peut encore jeter ce trafic. Mais l’attaquant peut changer de service en une minute, et vous ne changez pas de lien en une minute.</Read>}
      </> : <>
        <Slider label="Demandes sans suite" value={syn} show={`${syn} par seconde`} min={1} max={60} onChange={setSyn} />
        <Check label="SYN cookies : ne rien retenir avant la confirmation" checked={cookies} onChange={setCookies} />
        <svg viewBox="0 0 330 116" role="img" aria-label={cookies && full ? "Table pleine, les visiteurs passent par les cookies." : `${taken} places prises sur ${SEATS}.`} style={{ maxWidth: 560, justifySelf: "center" }}>
          {Array.from({ length: 64 }, (_, i) => { const busy = i < Math.round((taken / SEATS) * 64); return <rect key={i} x={6 + (i % 16) * 20} y={8 + Math.floor(i / 16) * 20} width="16" height="16" rx="3" fill={busy ? CORAL : SOFT} stroke={INK} strokeWidth="1.6" />; })}
          <text x="6" y="106" {...word}>{taken.toLocaleString("fr-FR")} places prises sur {SEATS.toLocaleString("fr-FR")}</text>
        </svg>
        {!full ? <Read title={taken > SEATS * 0.7 ? "La table se remplit" : "La table tient"} tone={taken > SEATS * 0.7 ? "warn" : undefined}>{`${syn} par seconde, gardées 63 secondes : ${taken.toLocaleString("fr-FR")} places. Le débit est ridicule, moins de 20 kbit/s, et aucune alarme de volume ne sonnera.`}</Read>
          : cookies ? <Read title="La table est pleine, et le site répond">Le serveur ne réserve plus rien. Il cache l’essentiel dans son numéro de réponse, et ne crée la connexion que si ce numéro revient. Une fausse adresse ne renvoie jamais ce numéro.</Read>
            : <Read title="La table est pleine" tone="bad">{`Il a suffi de ${syn} demandes par seconde. Le lien est presque vide, le processeur dort, et pourtant les nouveaux visiteurs ne peuvent presque plus se connecter.`}</Read>}
      </>}
    </Box>
  );
}

/* ---------- eavesdropping: what is still readable ---------- */

type Armour = "rien" | "tls" | "ech" | "vpn";
type Spot = "pres" | "loin";
type Seen = { yes: boolean; what: string };
const show = (what: string): Seen => ({ yes: true, what });
const hide = (what: string): Seen => ({ yes: false, what });
const FACTS = ["Qui parle", "À quelle adresse", "Le nom du site", "La page, les données", "L’heure et la taille"];
function overheard(a: Armour, spot: Spot): Seen[] {
  const when = show("9 h 12, 48 ko"), page = a === "rien" ? show("« Relevé de M. Diallo »") : hide("illisible");
  if (a === "vpn") return spot === "pres"
    ? [show("le poste d’Awa"), show("la passerelle VPN, rien de plus"), hide("caché dans le tunnel"), hide("illisible"), when]
    : [show("la passerelle VPN, pas Awa"), show("192.0.2.10"), show("tamarin.example (SNI)"), hide("illisible, grâce à HTTPS"), when];
  const name = a === "rien" ? show("tamarin.example") : a === "tls" ? show("tamarin.example (DNS, SNI)") : hide("caché dans le message chiffré");
  return [show("la connexion d’Awa"), show("192.0.2.10"), a === "tls" && spot === "loin" ? show("tamarin.example (SNI)") : name, page, when];
}

function Overhear() {
  const [armour, setArmour] = useState<Armour>("rien");
  const [spot, setSpot] = useState<Spot>("pres");
  const seen = overheard(armour, spot), open = seen.filter((s) => s.yes).length;
  const [title, why] = armour === "rien" ? ["Tout se lit, comme une carte postale", "Celui qui copie la ligne lit la page, et peut récupérer un mot de passe ou un cookie de session."]
    : armour === "tls" ? ["Le contenu est caché, pas la visite", "HTTPS protège la page. On sait encore quel site, quand, et combien. Pour un site de santé, le nom seul en dit déjà long."]
      : armour === "ech" ? ["Le nom disparaît à son tour", "DNS chiffré et extension ECH : il reste l’adresse IP. Si elle ne sert qu’à un seul site, elle le désigne quand même."]
        : spot === "pres" ? ["Près d’Awa, un tunnel et rien d’autre", "Le Wi-Fi du café ne voit qu’une passerelle. Déplacez l’écoute après elle, et regardez ce qui réapparaît."]
          : ["Après le tunnel, la protection du VPN s’arrête", "Le trafic ressort de la passerelle tel qu’il y est entré. Ici, HTTPS le protège encore. Sans lui, la page serait lisible."];
  const locked = armour !== "rien", ear = spot === "pres" ? 100 : 235;
  return (
    <Box note="Écoute passive : on copie, sans rien modifier. Avec le VPN, Awa utilise aussi HTTPS.">
      <Choice label="Awa se protège par" value={armour} onChange={setArmour} options={[{ id: "rien", name: "Rien (HTTP)" }, { id: "tls", name: "HTTPS" }, { id: "ech", name: "HTTPS, DNS chiffré, ECH" }, { id: "vpn", name: "VPN, puis HTTPS" }]} />
      <Choice label="L’écoute est placée" value={spot} onChange={setSpot} options={[{ id: "pres", name: "Près d’Awa" }, { id: "loin", name: "Près du site" }]} />
      <svg viewBox="0 0 330 128" role="img" aria-label={`Écoute ${spot === "pres" ? "près d’Awa" : "près du site"}. ${open} informations lisibles sur 5.`} style={{ maxWidth: 560, justifySelf: "center" }}>
        <path d="M52 48 H282" stroke={locked ? GREEN : CORAL} strokeWidth="7" />{armour === "vpn" && <path d="M52 48 H168" stroke={INK} strokeWidth="19" opacity=".9" />}{armour === "vpn" && <path d="M52 48 H168" stroke={GREEN} strokeWidth="7" />}
        <rect x="10" y="28" width="44" height="30" rx="4" fill={INK} /><rect x="14" y="32" width="36" height="21" fill="#cfe8f2" /><path d="M4 64 h56" stroke={STEEL} strokeWidth="6" strokeLinecap="round" /><text x="32" y="86" textAnchor="middle" {...small}>Awa</text>
        {armour === "vpn" && <g><rect x="152" y="26" width="32" height="44" rx="5" fill={BRIGHT} stroke={INK} strokeWidth="2.5" /><path d="M162 48 v-5 a6 6 0 0 1 12 0 v5 M160 48 h16 v12 h-16z" fill={WHITE} stroke={INK} strokeWidth="2" /><text x="168" y="86" textAnchor="middle" {...small}>Passerelle</text></g>}
        <rect x="280" y="22" width="38" height="50" rx="4" fill={INK2} stroke={INK} strokeWidth="2.5" />{[30, 44, 58].map((y) => <rect key={y} x="286" y={y} width="26" height="8" rx="2" fill={y === 44 ? AMBER : BRIGHT} />)}<text x="299" y="86" textAnchor="middle" {...small}>Site</text>
        <g style={{ transform: `translate(${ear}px, 0)`, transition: "transform .5s ease" }}><path d="M0 52 V84" stroke={INK} strokeWidth="2.5" strokeDasharray="3 4" /><path d="M-15 106 v-5 a15 15 0 0 1 30 0 v5" fill="none" stroke={INK} strokeWidth="4" /><rect x="-20" y="102" width="9" height="16" rx="4" fill={CORAL} stroke={INK} strokeWidth="2" /><rect x="11" y="102" width="9" height="16" rx="4" fill={CORAL} stroke={INK} strokeWidth="2" /></g>
      </svg>
      <dl style={{ display: "grid", gridTemplateColumns: "minmax(112px, auto) 1fr", gap: "6px 12px" }}>
        {FACTS.map((f, i) => <Fragment key={f}><dt style={{ padding: "7px 0" }}>{f}</dt><dd style={{ margin: 0, padding: "7px 12px", borderRadius: 8, fontWeight: 700, background: seen[i].yes ? "#fbe6df" : INK, color: seen[i].yes ? INK : WHITE }}>{seen[i].what}<span className="sr-only">{seen[i].yes ? " (lisible)" : " (caché)"}</span></dd></Fragment>)}
      </dl>
      <Read title={title} tone={armour === "rien" ? "bad" : armour === "tls" || (armour === "vpn" && spot === "loin") ? "warn" : undefined}>{why}</Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { cloisons: Partitions, regles: RuleOrder, plans: Planes, "aller-retour": RoundTrip, saturation: Flood, ecoute: Overhear };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
