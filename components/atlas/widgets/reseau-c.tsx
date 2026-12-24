"use client";

import { type CSSProperties, type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";
import { LIAISONS } from "./reseau-c-liaisons";
import { type Cast, type Device, differs, domains, firstMatch, hears, judge, MEDIA, type Packet, reply, type Rule, type Speed } from "./reseau-c-rules";

const RED = "#a83f29", DARK = "#0d6d5b";
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/* Collision and broadcast domains: the same machines, four ways of joining them. */

const DEVICES: { id: Device; name: string; read: string }[] = [
  { id: "hub", name: "Concentrateur", read: "Il répète le signal partout. Une seule machine peut parler à la fois, et chacune entend tout." },
  { id: "switch", name: "Commutateur", read: "Chaque prise est un domaine de collision à part. Mais un message « à tous » atteint toujours tout le monde." },
  { id: "vlan", name: "Commutateur, 2 VLAN", read: "Le même appareil fait deux réseaux. Les diffusions s’arrêtent au VLAN. Pour passer de l’un à l’autre, il faut un routeur." },
  { id: "routeur", name: "Routeur et 2 commutateurs", read: "Le routeur arrête les diffusions et relie les deux réseaux. Ses deux liens comptent aussi : deux domaines de collision de plus." },
];
const HEARD = { envoie: "envoie", reçoit: "reçoit", ignore: "jette", rien: "" };

function Domaines() {
  const [device, setDevice] = useState<Device>("switch");
  const [n, setN] = useState(6);
  const [cast, setCast] = useState<Cast>("tous");
  const d = domains(device, n), now = DEVICES.find((x) => x.id === device)!;
  const w = 330 / n, x = (i: number) => w * (i + 0.5);
  const hub = (i: number) => (device === "routeur" ? (i < n / 2 ? 82.5 : 247.5) : 165);
  const state = Array.from({ length: n }, (_, i) => hears(device, n, cast, i));
  const got = state.filter((s) => s === "reçoit").length;
  const alone = cast === "un" && device === "vlan";
  return (
    <Box note="Modèle d’examen : un port, un domaine de collision. Aujourd’hui, en duplex intégral, il n’y a plus de collision sur un lien commuté.">
      <Choice<Device> label="Ce qui relie les machines" options={DEVICES} value={device} onChange={setDevice} />
      <Slider label="Machines" value={n} show={String(n)} min={4} max={8} step={2} onChange={setN} />
      <Choice<Cast> label="La machine 1 envoie un message" options={[{ id: "tous", name: "À tous (diffusion)" }, { id: "un", name: `À la machine ${n}` }]} value={cast} onChange={setCast} />
      <svg viewBox={device === "routeur" ? "0 0 330 196" : "0 42 330 154"} role="img" aria-label={`${now.name}, ${n} machines : ${plural(d.collision, "domaine")} de collision, ${plural(d.broadcast, "domaine")} de diffusion. La machine 1 envoie, ${plural(got, "machine")} ${got > 1 ? "reçoivent" : "reçoit"} le message.`}>
        {/* broadcast domains, as tinted grounds */}
        {d.split ? [0, 1].map((k) => <rect key={k} x={2 + k * 165} y="46" width="161" height="148" rx="10" fill={k ? "#fdf0d2" : SOFT} />) : <rect x="2" y="46" width="326" height="148" rx="10" fill={SOFT} />}
        {/* cables, each one a collision domain unless the hub joins them */}
        {state.map((s, i) => <path key={i} d={`M${x(i)} 128 L${hub(i)} 84`} stroke={s === "rien" ? STEEL : s === "ignore" ? AMBER : GREEN} strokeWidth={s === "rien" ? 2 : 4} />)}
        {device === "routeur" && [82.5, 247.5].map((c, k) => <path key={c} d={`M165 26 L${c} 76`} stroke={k && cast === "tous" ? STEEL : GREEN} strokeWidth={k && cast === "tous" ? 2 : 4} />)}
        {device === "hub" && <rect x="6" y="58" width="318" height="112" rx="12" fill="none" stroke={RED} strokeWidth="2" strokeDasharray="6 4" />}
        {(device === "routeur" ? [82.5, 247.5] : [165]).map((c) => <g key={c}><rect x={c - 34} y="68" width="68" height="20" rx="4" fill={INK2} />{[-22, -11, 0, 11, 22].map((o) => <rect key={o} x={c + o - 3} y="75" width="6" height="6" rx="1" fill={SOFT} />)}{device === "vlan" && <path d="M165 64 v28" stroke={AMBER} strokeWidth="3" />}</g>)}
        {device === "routeur" && <g><rect x="133" y="8" width="64" height="22" rx="11" fill={INK} /><path d="M146 19 h38 M178 14 l6 5 l-6 5 M152 14 l-6 5 l6 5" fill="none" stroke={WHITE} strokeWidth="2" /></g>}
        {state.map((s, i) => (
          <g key={i}>
            {device !== "hub" && <rect x={x(i) - w / 2 + 3} y="116" width={w - 6} height="54" rx="8" fill="none" stroke={RED} strokeWidth="1.6" strokeDasharray="4 3" />}
            <rect x={x(i) - 13} y="124" width="26" height="19" rx="3" fill={INK} /><rect x={x(i) - 10} y="127" width="20" height="13" rx="1" fill={s === "rien" ? "#46688c" : s === "ignore" ? AMBER : "#17b890"} />
            <path d={`M${x(i) - 16} 146 h32`} stroke={STEEL} strokeWidth="4" strokeLinecap="round" />
            <text x={x(i)} y="164" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>{i + 1}</text>
            <text x={x(i)} y="186" textAnchor="middle" fontSize="13" fontWeight={n > 6 ? 400 : 600} fill={INK}>{HEARD[s]}</text>
          </g>
        ))}
      </svg>
      <p className="at-hint">En pointillés : {plural(device === "hub" ? 1 : n, "domaine")} de collision{device === "routeur" ? ", plus les deux liens du routeur" : ""}. En couleur de fond : {plural(d.broadcast, "domaine")} de diffusion.</p>
      <Read title={`${plural(d.collision, "domaine")} de collision, ${d.broadcast} de diffusion.`} tone={alone ? "warn" : undefined}>{now.read}{alone ? ` Ici, le message n’arrive pas à la machine ${n}.` : ""}</Read>
    </Box>
  );
}

/* The packet filter: a real first-match engine. */

type Ask = { id: string; name: string; proto: "tcp" | "udp"; dst: string; port: number };
const WHO = [{ id: "awa", name: "Awa", ip: "10.20.1.8" }, { id: "invite", name: "Un invité", ip: "10.20.9.30" }, { id: "paul", name: "Paul", ip: "10.20.4.15" }, { id: "net", name: "Internet", ip: "198.51.100.7" }];
const ASKS: Ask[] = [{ id: "web", name: "Portail, TCP 443", proto: "tcp", dst: "10.30.0.10", port: 443 }, { id: "dns", name: "DNS, UDP 53", proto: "udp", dst: "10.30.0.53", port: 53 }, { id: "ssh", name: "SSH, TCP 22", proto: "tcp", dst: "10.30.0.10", port: 22 }];
const RULES: (Rule & { say: string })[] = [
  { id: "web", allow: true, proto: "tcp", src: "10.20.0.0/16", dst: "10.30.0.10/32", port: 443, say: "Tous les postes, vers le portail" },
  { id: "inv", allow: false, proto: "ip", src: "10.20.9.0/24", dst: "10.30.0.0/24", port: null, say: "Les invités, vers les serveurs" },
  { id: "dns", allow: true, proto: "udp", src: "10.20.0.0/16", dst: "10.30.0.53/32", port: 53, say: "Tous les postes, vers le DNS" },
  { id: "ssh", allow: true, proto: "tcp", src: "10.20.4.15/32", dst: "10.30.0.0/24", port: 22, say: "Le poste de Paul, vers les serveurs" },
];
/** What the house wants: the guests get nothing here, only Paul administers. */
const wanted = (who: string, ask: string) => who === "paul" || (who === "awa" && ask !== "ssh");
const request = (ip: string, a: Ask): Packet => ({ src: ip, sport: 51514, dst: a.dst, dport: a.port, proto: a.proto });

function PremiereRegle() {
  const [rules, setRules] = useState(RULES);
  const [who, setWho] = useState("invite");
  const [ask, setAsk] = useState("web");
  const [back, setBack] = useState(false);
  const [stateful, setStateful] = useState(true);
  const person = WHO.find((x) => x.id === who)!, service = ASKS.find((x) => x.id === ask)!;
  const go = request(person.ip, service), goAt = firstMatch(rules, go), goes = goAt >= 0 && rules[goAt].allow;
  const p = back ? reply(go) : go;
  const known = back && stateful && goes, nothing = back && !goes;
  const at = firstMatch(rules, p), passes = !nothing && (known || (at >= 0 && rules[at].allow));
  const asks = WHO.flatMap((h) => ASKS.map((a) => ({ line: firstMatch(rules, request(h.ip, a)), want: wanted(h.id, a.id) })));
  const right = asks.filter((a) => (a.line >= 0 && rules[a.line].allow) === a.want).length;
  const move = (i: number, by: number) => { const next = [...rules]; [next[i], next[i + by]] = [next[i + by], next[i]]; setRules(next); };
  const row = (tone: "ok" | "bad" | "off"): CSSProperties => ({ display: "grid", gridTemplateColumns: "26px minmax(0, 1fr) auto", gap: 8, alignItems: "center", padding: "8px 10px", borderRadius: 10, border: `2px solid ${tone === "ok" ? GREEN : tone === "bad" ? CORAL : STEEL}`, background: tone === "ok" ? SOFT : tone === "bad" ? "#fbe6df" : WHITE });
  const button: CSSProperties = { minWidth: 40, minHeight: 40, justifyContent: "center", padding: 0 };
  return (
    <Box note="Moteur simplifié : première règle qui correspond, puis refus implicite. Le compteur dit combien de demandes chaque règle décide, sur douze : quatre origines, trois services.">
      <Choice label="Qui demande ?" options={WHO} value={who} onChange={setWho} />
      <Choice label="Quoi ?" options={ASKS} value={ask} onChange={setAsk} />
      <Choice label="Quel paquet ?" options={[{ id: "go", name: "La demande" }, { id: "back", name: "La réponse du serveur" }]} value={back ? "back" : "go"} onChange={(v) => setBack(v === "back")} />
      <Check label="Pare-feu à états : il retient les connexions ouvertes" checked={stateful} onChange={setStateful} />
      <p className="at-hint">Paquet : {p.proto.toUpperCase()}, {p.src} port {p.sport} vers {p.dst} port {p.dport}</p>
      <ol style={{ display: "grid", gap: 8, listStyle: "none", padding: 0 }}>
        {stateful && <li style={row(known ? "ok" : "off")}><b>0</b><span><b>Connexion déjà ouverte : autoriser</b><small style={{ display: "block" }}>{known ? "Correspond : c’est la réponse à une demande acceptée." : "Ne correspond pas : aucune connexion ouverte."}</small></span></li>}
        {rules.map((r, i) => {
          const read = !nothing && !known && (at < 0 || i <= at), miss = differs(r, p), hits = asks.filter((a) => a.line === i).length;
          return (
            <li key={r.id} style={row(read && miss === null ? (r.allow ? "ok" : "bad") : "off")}>
              <b>{i + 1}</b>
              <span style={{ minWidth: 0 }}>
                <b>{r.allow ? "Autoriser" : "Bloquer"} {r.proto === "ip" ? "tout" : `${r.proto.toUpperCase()} ${r.port}`}</b>
                <small style={{ display: "block" }}>{r.say}</small>
                <small style={{ display: "block", overflowWrap: "anywhere" }}>{r.src} → {r.dst}</small>
                <small style={{ display: "block", fontWeight: 700, color: !read ? "var(--color-muted)" : miss ? INK : r.allow ? DARK : RED }}>{!read ? "Pas lue" : miss ? `Ne correspond pas : ${miss}` : "Correspond : elle décide"} · compteur : {hits}</small>
              </span>
              <span style={{ display: "flex", gap: 6 }}>
                <button type="button" className="at-tool" style={button} aria-label={`Monter la règle ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="at-tool" style={button} aria-label={`Descendre la règle ${i + 1}`} disabled={i === rules.length - 1} onClick={() => move(i, 1)}>↓</button>
              </span>
            </li>
          );
        })}
        <li style={row(!nothing && !known && at < 0 ? "bad" : "off")}><b>∅</b><span><b>Refus implicite</b><small style={{ display: "block" }}>{!nothing && !known && at < 0 ? "Aucune règle ne correspond : le paquet ne passe pas." : "Pas atteint."}</small></span></li>
      </ol>
      <Read title={nothing ? "La demande ne passe pas : il n’y a pas de réponse." : passes ? "Le paquet passe." : "Le paquet ne passe pas."} tone={nothing ? "warn" : passes && !back && !wanted(who, ask) ? "bad" : passes ? undefined : back || wanted(who, ask) ? "bad" : undefined}>
        {nothing ? "Remettez « La demande » pour voir quelle ligne l’arrête." : known ? "La réponse revient sans aucune règle écrite pour elle." : back ? "Sans mémoire, le filtre juge la réponse seule. Aucune ligne n’autorise ce sens : il faudrait ouvrir le retour, donc beaucoup de ports." : passes && !wanted(who, ask) ? `La ligne ${at + 1} l’autorise avant que le blocage soit lu. Montez le blocage des invités.` : !passes && at < 0 ? "Rien ne prévoit ce flux, donc il s’arrête. C’est le fonctionnement voulu." : `La ligne ${at + 1} décide, et la suite n’est pas lue.`}
      </Read>
      <Read title={`${right} demandes sur 12 ont la réponse voulue.`} tone={right < 12 ? "warn" : undefined}>{right < 12 ? "But : les postes ont le portail et le DNS, Paul a aussi SSH, les invités n’ont rien. Un blocage précis se place avant une autorisation large." : "Le cas particulier est lu avant le cas général. L’ordre des autres lignes ne change rien ici."}</Read>
    </Box>
  );
}

/* Choosing a medium. */

const STOPS = [10, 15, 30, 50, 55, 60, 90, 100, 150, 300, 400, 450, 550, 900, 2000, 5000, 10000, 15000];
const metres = (m: number) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);
const MARK = { ok: { sign: "✓", word: "Convient", back: SOFT, line: GREEN }, warn: { sign: "!", word: "Possible", back: "#fdeec8", line: AMBER }, bad: { sign: "×", word: "Non", back: PALE, line: STEEL } };

function Support() {
  const [stop, setStop] = useState(7);
  const [speed, setSpeed] = useState<Speed>(10);
  const [noise, setNoise] = useState(true);
  const [spy, setSpy] = useState(false);
  const distance = STOPS[stop], list = MEDIA.map((m) => ({ m, ...judge(m, distance, speed, noise, spy) }));
  const best = list.find((l) => l.level === "ok") ?? list.find((l) => l.level === "warn");
  const log = (v: number) => 100 * Math.log10(Math.max(v, 1) / 5) / Math.log10(15000 / 5);
  return (
    <Box note="Portées courantes des variantes d’Ethernet, à confirmer avec la fiche de l’équipement. Pour le Wi-Fi, un simple ordre de grandeur à l’intérieur.">
      <Slider label="Distance à couvrir" value={stop} show={metres(distance)} min={0} max={STOPS.length - 1} onChange={setStop} />
      <Choice<Speed> label="Débit voulu" options={[{ id: 1, name: "1 Gbit/s" }, { id: 10, name: "10 Gbit/s" }, { id: 25, name: "25 Gbit/s" }]} value={speed} onChange={setSpeed} />
      <Check label="Le câble longe des moteurs" checked={noise} onChange={setNoise} />
      <Check label="Quelqu’un pourrait chercher à écouter" checked={spy} onChange={setSpy} />
      <ul style={{ display: "grid", gap: 8, listStyle: "none", padding: 0 }}>
        {list.map(({ m, level, why }) => {
          const k = MARK[level], reach = m.reach[speed];
          return (
            <li key={m.id} style={{ border: `2px solid ${k.line}`, background: k.back, borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{m.name}</b><span style={{ fontWeight: 700 }}>{k.sign} {k.word}</span></div>
              <div aria-hidden="true" style={{ position: "relative", height: 10, margin: "6px 0", background: WHITE, borderRadius: 5, border: `1px solid ${STEEL}` }}>
                {reach > 0 && <i style={{ position: "absolute", inset: "0 auto 0 0", width: `${Math.max(3, log(reach))}%`, background: level === "bad" ? "#8fa3b3" : INK2, borderRadius: 4 }} />}
                <i style={{ position: "absolute", top: -4, bottom: -4, left: `calc(${log(distance)}% - 1.5px)`, width: 3, background: RED }} />
              </div>
              <small>{reach ? `Porte à ${metres(reach)} environ. ` : ""}{why[0].toUpperCase() + why.slice(1)}.</small>
            </li>
          );
        })}
      </ul>
      <p className="at-hint">Barre : la portée au débit choisi. Trait rouge : votre distance. L’échelle est resserrée vers la droite.</p>
      <Read title={best ? `Le plus simple qui réponde : ${best.m.name}.` : "Aucun de ces supports ne suffit d’un seul tenant."} tone={best?.level === "ok" ? undefined : "warn"}>
        {!best ? "Au-delà de 10 km, il faut des optiques plus puissantes, un équipement intermédiaire ou la liaison d’un opérateur." : spy ? "Contre l’écoute, le support aide, mais c’est le chiffrement qui protège. Chiffrez aussi sur la fibre : MACsec, IPsec ou TLS." : best.m.kind === "fibre" ? "La fibre règle la distance, le débit et les parasites à la fois. Il faut des optiques aux deux bouts, du même type que la fibre." : "Pas besoin de plus à cette distance. La limite du cuivre reste 100 m, cordons compris."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { domaines: Domaines, "premiere-regle": PremiereRegle, support: Support, ...LIAISONS };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
