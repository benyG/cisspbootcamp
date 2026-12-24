"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, PEOPLE, Person, SOFT, STEEL, WHITE, WOOD, WOOD2 } from "../person";
import { type Act, bellLapadula, biba, COMPANIES, LAYERS, type Owner, rival, teams, type Verdict, wallRead, wallWrite } from "./architecture-a-rules";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";
import { Piliers } from "./architecture-a-pillars";

const TEXT = { fontSize: 13.5, fontWeight: 600, fill: INK } as const;
const SMALL = { fontSize: 12.5, fill: INK2 } as const;

function Picture({ h, label, children }: { h: number; label: string; children: ReactNode }) {
  return <svg viewBox={`0 0 320 ${h}`} role="img" aria-label={label} style={{ display: "block", width: "100%", maxWidth: 460, margin: "0 auto" }}>{children}</svg>;
}

/** A tick or a bar in a disc: the verdict never rests on colour alone. */
function Mark({ x, y, ok }: { x: number; y: number; ok: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="13" fill={ok ? GREEN : CORAL} stroke={WHITE} strokeWidth="2.5" />
      <path d={ok ? "M-5.5 0.5 l4 4.5 l7 -9" : "M-6 0 h12"} fill="none" stroke={WHITE} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/* ------------------------------------------------------------ what fails, and how */

type Mode = "shut" | "open" | "soft";
type Fail = { name: string; tone?: "bad" | "warn"; title: string; text: string; people: [number, string]; data: [number, string]; service: [number, string] };
const NA: [number, string] = [100, "pas en jeu"];
const FAILS: Record<string, Partial<Record<Mode, Fail>>> = {
  exit: {
    shut: { name: "Tout se verrouille", tone: "bad", title: "Des personnes sont enfermées.", text: "Aucune donnée ne vaut cela. Une issue de secours ne se verrouille pas du côté de la sortie.", people: [5, "en danger"], data: [95, "protégées"], service: NA },
    open: { name: "Elle s’ouvre", title: "Fail safe, ou fail open : tout le monde sort.", text: "Quelqu’un pourrait en profiter pour entrer. On compense avec une alarme et un agent, pas avec un verrou.", people: [100, "en sécurité"], data: [60, "à surveiller"], service: NA },
  },
  room: {
    shut: { name: "Fermée dehors, poignée dedans", title: "Fail secure à l’entrée, sortie libre.", text: "Personne n’entre sans clé, et le technicien sort par une simple poignée, sans courant. Les deux buts sont tenus.", people: [100, "sortent"], data: [95, "protégées"], service: NA },
    open: { name: "Grande ouverte", tone: "warn", title: "Les personnes sortent, les serveurs sont à portée de main.", text: "Une coupure provoquée suffirait pour entrer. Rien n’oblige à ouvrir aussi du côté de l’entrée.", people: [100, "sortent"], data: [15, "exposées"], service: NA },
  },
  wall: {
    shut: { name: "Il bloque tout", title: "Fail safe, fail secure ou fail closed.", text: "Trois mots pour la même chose, dans le monde numérique. Plus rien ne passe : le service s’arrête, l’information reste protégée. On prévoit un second pare-feu pour ne pas en arriver là.", people: NA, data: [95, "protégées"], service: [5, "arrêté"] },
    open: { name: "Il laisse tout passer", tone: "bad", title: "Fail open : le service continue, sans protection.", text: "Provoquer la panne devient une attaque. Ce choix ne se justifie que si l’arrêt est plus grave que l’intrusion, et il se décide par écrit.", people: NA, data: [10, "exposées"], service: [95, "maintenu"] },
  },
  site: {
    shut: { name: "Il s’arrête", tone: "warn", title: "Sûr, mais brutal.", text: "Une panne de la recherche prive les adhérents de tout. C’est défendable si les données sont menacées, excessif sinon.", people: NA, data: [95, "protégées"], service: [5, "arrêté"] },
    open: { name: "Il saute le contrôle", tone: "bad", title: "Fail open, dans le code.", text: "Le service des droits ne répond pas, donc tout le monde passe. C’est l’erreur classique d’une exception mal traitée.", people: NA, data: [5, "exposées"], service: [95, "maintenu"] },
    soft: { name: "Il garde l’essentiel", title: "Fail soft : le mode dégradé.", text: "La recherche et les statistiques s’éteignent. La connexion et ses contrôles restent en place.", people: NA, data: [95, "protégées"], service: [60, "réduit"] },
  },
};
/* "Fail safe" is the word that changes sides: open for a door, closed for a system. */
const WORDS = ["Fail open", "Fail safe", "Fail secure", "Fail closed", "Fail soft"];
const isDoor = (thing: string) => thing === "exit" || thing === "room";
const words = (thing: string, mode: Mode) => (mode === "soft" ? ["Fail soft"] : mode === "open" ? (isDoor(thing) ? ["Fail open", "Fail safe"] : ["Fail open"]) : isDoor(thing) ? ["Fail secure", "Fail closed"] : ["Fail safe", "Fail secure", "Fail closed"]);
const THINGS = [{ id: "exit", name: "Issue de secours" }, { id: "room", name: "Salle des serveurs" }, { id: "wall", name: "Pare-feu" }, { id: "site", name: "Site web" }];

function FailPicture({ thing, mode }: { thing: string; mode: Mode }) {
  const door = isDoor(thing);
  const open = mode === "open";
  const trapped = thing === "exit" && mode === "shut";
  const left = { exit: "Dedans", room: "Couloir", wall: "Internet", site: "Adhérents" }[thing];
  const right = { exit: "Dehors", room: "Serveurs", wall: "Réseau interne", site: "Dossiers" }[thing];
  return (
    <Picture h={150} label={`${THINGS.find((t) => t.id === thing)?.name}, en panne : ${FAILS[thing][mode]?.name}.`}>
      <rect width="320" height="150" rx="8" fill="#eef4f2" /><rect y="124" width="320" height="26" fill="#dfe5e3" />
      <path d="M32 8 L16 32 h11 l-5 18 L42 24 H30 L38 8z" fill={AMBER} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /><path d="M12 48 L48 12" stroke={WHITE} strokeWidth="8" /><path d="M12 48 L48 12" stroke={CORAL} strokeWidth="4" strokeLinecap="round" />
      {door ? (
        <>
          <rect x="128" y="22" width="64" height="102" rx="3" fill={WOOD2} /><rect x="135" y="29" width="50" height="95" fill={INK} />
          {open ? <path d="M135 29 l-24 9 v95 l24 -9z" fill={WOOD} /> : <><rect x="135" y="29" width="50" height="95" fill={WOOD} /><circle cx="176" cy="80" r="4" fill={INK} /></>}
          {thing === "exit" && <><rect x="138" y="4" width="44" height="14" rx="3" fill={GREEN} /><path d="M148 11 h22 m-6 -4 l6 4 l-6 4" fill="none" stroke={WHITE} strokeWidth="2.4" /></>}
        </>
      ) : (
        <>
          <rect x="142" y="24" width="36" height="100" rx="3" fill={open ? PALE : mode === "soft" ? SOFT : CORAL} stroke={INK} strokeWidth="2" />
          {[44, 64, 84, 104].map((y) => <path key={y} d={`M142 ${y} h36`} stroke={INK} strokeWidth="1.6" />)}
        </>
      )}
      <Person {...PEOPLE[thing === "exit" ? "sena" : thing === "room" ? "visitor" : thing === "wall" ? "thief" : "member"]} x={thing === "exit" && open ? 250 : 66} y={124} pose={open ? "walk" : "stand"} />
      {thing === "exit" && mode === "shut" && <Person {...PEOPLE.idriss} x={96} y={124} />}
      {thing === "room" && <Person {...PEOPLE.oumar} x={218} y={124} flip pose={open ? "stand" : "hold"} />}
      {thing !== "exit" && <g transform="translate(252 66)"><rect width="42" height="58" rx="3" fill={INK2} />{[8, 24, 40].map((y) => <g key={y}><rect x="5" y={y} width="32" height="10" rx="2" fill={INK} /><circle cx="11" cy={y + 5} r="2.4" fill={open ? CORAL : BRIGHT} /></g>)}</g>}
      {!door && <g fill="none" stroke={open ? CORAL : mode === "soft" ? GREEN : INK2} strokeWidth="4" strokeLinecap="round"><path d={open || mode === "soft" ? "M98 84 h138 m-10 -8 l10 8 l-10 8" : "M98 84 h34 m0 -11 v22"} strokeDasharray={mode === "soft" ? "9 8" : undefined} /></g>}
      <text x="66" y="141" textAnchor="middle" {...TEXT}>{left}</text><text x="262" y="141" textAnchor="middle" {...TEXT}>{right}</text>
      <text x="312" y="18" textAnchor="end" {...TEXT}>{door ? "Monde physique" : "Monde numérique"}</text>
      {trapped && <Mark x={160} y={64} ok={false} />}
    </Picture>
  );
}

function Panne() {
  const [thing, setThing] = useState("exit");
  const [mode, setMode] = useState<Mode>("shut");
  const modes = FAILS[thing];
  const now = modes[mode] ?? modes.shut;
  if (!now) return null;
  const at: Mode = modes[mode] ? mode : "shut";
  const bar = (name: string, [value, show]: [number, string]) => ({ name, value, show, tone: value < 30 ? ("bad" as const) : value < 70 ? ("warn" as const) : undefined });
  return (
    <Box note="Les barres comparent les choix entre eux. Ce ne sont pas des mesures.">
      <Choice label="Ce qui tombe en panne" options={THINGS} value={thing} onChange={(v) => { setThing(v); setMode("shut"); }} />
      <Choice label="En panne" options={(Object.keys(modes) as Mode[]).map((id) => ({ id, name: modes[id]?.name ?? id }))} value={at} onChange={setMode} />
      <FailPicture thing={thing} mode={at} />
      <p style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: 0 }} aria-label={`Les mots justes ici : ${words(thing, at).join(", ")}.`}>
        {WORDS.map((w) => { const on = words(thing, at).includes(w); return <span key={w} aria-hidden style={{ padding: "3px 9px", borderRadius: 999, fontSize: 14, fontWeight: 700, background: on ? INK : "transparent", color: on ? WHITE : INK2, border: `1.5px solid ${on ? INK : STEEL}` }}>{w}</span>; })}
      </p>
      <Bars items={[["Personnes", now.people], ["Données", now.data], ["Service", now.service]].filter(([, v]) => v !== NA).map(([n, v]) => bar(n as string, v as [number, string]))} />
      <Read title={`${now.title} `} tone={now.tone}>{now.text}</Read>
    </Box>
  );
}

/* ------------------------------------------------------------ m of n */

const HOLDERS = ["mariam", "oumar", "fatou", "samuel", "lina", "idriss", "sena"] as const;

function Parts() {
  const [n, setN] = useState(5);
  const [m, setM] = useState(3);
  const [away, setAway] = useState(1);
  const need = Math.min(m, n), out = Math.min(away, n), here = n - out;
  const open = here >= need;
  const step = 300 / n;
  return (
    <Box note="Une part seule, ou même m moins une, n’apprend rien sur la clé avec un partage de Shamir.">
      <Slider label="Parts distribuées (n)" value={n} show={String(n)} min={2} max={7} onChange={setN} />
      <Slider label="Parts nécessaires (m)" value={need} show={String(need)} min={1} max={n} onChange={setM} />
      <Slider label="Détenteurs absents" value={out} show={String(out)} min={0} max={n} onChange={setAway} />
      <Picture h={176} label={`${here} détenteurs présents sur ${n}, il en faut ${need} : le coffre ${open ? "s’ouvre" : "reste fermé"}.`}>
        <rect width="320" height="176" rx="8" fill="#eef4f2" />
        <g transform="translate(160 44)">
          <rect x="-62" y="-36" width="124" height="70" rx="6" fill={STEEL} stroke={INK} strokeWidth="2.5" />
          {open ? <><rect x="-52" y="-27" width="104" height="52" fill={INK} /><g transform="translate(-12 -1)" fill="none" stroke={AMBER} strokeWidth="5" strokeLinecap="round"><circle r="9" /><path d="M9 0 h26 m-7 0 v8 m7 -8 v8" /></g></> : <><circle r="22" fill={PALE} stroke={INK} strokeWidth="3" /><path d="M0 -14 v28 M-14 0 h28" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /></>}
        </g>
        <Mark x={222} y={14} ok={open} />
        {HOLDERS.slice(0, n).map((who, i) => {
          const x = 10 + step * (i + 0.5), present = i < here, used = i < need && open;
          return <g key={who} opacity={present ? 1 : 0.25}><Person {...PEOPLE[who]} x={x} y={170} s={0.8} />{present ? <rect x={x - 11} y="88" width="22" height="13" rx="3" fill={used ? AMBER : WHITE} stroke={INK} strokeWidth="1.8" /> : <path d={`M${x - 7} 88 l14 13 m0 -13 l-14 13`} stroke={INK} strokeWidth="2.4" />}</g>;
        })}
      </Picture>
      <Bars items={[
        { name: "Complices nécessaires", note: "contre la fraude", value: (need / n) * 100, show: String(need), tone: need < 2 ? "bad" : undefined },
        { name: "Absents supportés", note: "contre le blocage", value: ((n - need) / n) * 100, show: String(n - need), tone: n === need ? "bad" : undefined },
      ]} />
      <Read title={open ? "Le coffre s’ouvre. " : "Le coffre reste fermé. "} tone={!open || need < 2 ? "bad" : n === need ? "warn" : undefined}>
        {need < 2 && !open ? "Personne n’est là. À leur retour, une seule part suffira : il n’y a plus de contrôle à deux." : need < 2 ? "Une seule part suffit : chacun peut agir seul. Il n’y a plus de contrôle à deux." : n === need ? `Il faut tout le monde. ${open ? "Au premier départ, la clé sera perdue." : "Il manque quelqu’un, et rien ne peut le remplacer."}` : !open ? `Il manque ${need - here} part${need - here > 1 ? "s" : ""}. Si ces absences sont définitives, la clé est perdue.` : here === need && out > 0 ? "Mais tout juste : une absence de plus et il se bloque. Si un départ est définitif, repartagez la clé." : `${teams(n, need)} équipes différentes peuvent l’ouvrir. Il faudrait ${need} complices pour en abuser.`}
      </Read>
    </Box>
  );
}

/* ------------------------------------------------------------ shared responsibility */

const MODELS = [{ id: 0, name: "Sur site" }, { id: 1, name: "IaaS" }, { id: 2, name: "PaaS" }, { id: 3, name: "SaaS" }];
const INCIDENTS: { id: string; name: string; layer: string; you: string; them: string; both?: string }[] = [
  { id: "patch", name: "Correctif système oublié", layer: "os", you: "Le système est à vous : le correctif aussi.", them: "Vous ne voyez même pas ce système. Vous vérifiez, par contrat et par rapport d’audit, qu’il est tenu à jour." },
  { id: "account", name: "Compte resté ouvert", layer: "accounts", you: "Qui entre, qui sort : cela reste chez vous dans tous les modèles.", them: "" },
  { id: "public", name: "Dossiers partagés à tous", layer: "data", you: "La donnée et son partage sont à vous. Le fournisseur offre le verrou, vous le fermez.", them: "" },
  { id: "code", name: "Faille dans l’application", layer: "app", you: "C’est votre code, ou celui que vous avez installé. Vous le corrigez.", them: "", both: "Le fournisseur corrige son code. Les réglages de sécurité de l’application restent à vous." },
  { id: "filter", name: "Filtrage réseau trop ouvert", layer: "net", you: "Les règles de vos réseaux sont écrites par vous, même si le matériel appartient à un autre.", them: "Le fournisseur règle le réseau du service. Il vous reste parfois une liste d’adresses autorisées.", both: "Le fournisseur tient le réseau de la plateforme. Vous choisissez ce que vous exposez." },
  { id: "disk", name: "Coupure de courant", layer: "site", you: "Le bâtiment est à vous, l’onduleur aussi.", them: "Il répare. Mais c’est à vous de prévoir une copie ailleurs et un plan pour continuer." },
];
const SKY = "#8fb4d4";
const OWNER: Record<Owner, { name: string; fill: string }> = { you: { name: "Vous", fill: AMBER }, them: { name: "Fournisseur", fill: SKY }, both: { name: "Les deux", fill: "url(#archa-both)" } };

function Couches() {
  const [model, setModel] = useState(1);
  const [incident, setIncident] = useState("patch");
  const now = INCIDENTS.find((i) => i.id === incident) ?? INCIDENTS[0];
  const who = LAYERS.find((l) => l.id === now.layer)?.who[model] ?? "you";
  const mine = LAYERS.filter((l) => l.who[model] === "you").length;
  return (
    <Box note="Répartition habituelle. Le contrat fait foi : il dit la limite exacte, couche par couche.">
      <Choice label="Le service" options={MODELS} value={model} onChange={setModel} />
      <Choice label="L’incident" options={INCIDENTS} value={incident} onChange={setIncident} />
      <Picture h={210} label={`${MODELS[model].name} : vous gérez ${mine} couches sur ${LAYERS.length}. Couche touchée : ${LAYERS.find((l) => l.id === now.layer)?.name}, gérée par : ${OWNER[who].name}.`}>
        <defs><pattern id="archa-both" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill={AMBER} /><rect width="7" height="14" fill={SKY} /></pattern></defs>
        {LAYERS.map((l, i) => {
          const o = l.who[model], hit = l.id === now.layer;
          return (
            <g key={l.id} transform={`translate(0 ${i * 30})`}>
              <rect x="26" y="1.5" width="292" height="27" rx="4" fill={OWNER[o].fill} stroke={hit ? CORAL : WHITE} strokeWidth={hit ? 3.5 : 1} />
              <rect x="32" y="5.5" width="162" height="19" rx="3" fill={WHITE} /><rect x="222" y="5.5" width="92" height="19" rx="3" fill={WHITE} />
              <text x="38" y="19.5" {...TEXT}>{l.name}</text><text x="268" y="19.5" textAnchor="middle" {...TEXT}>{OWNER[o].name}</text>
              {hit && <path d="M4 7 l15 8 l-15 8z" fill={CORAL} />}
            </g>
          );
        })}
      </Picture>
      <Read title={who === "you" ? "C’était à vous. " : who === "them" ? "C’était au fournisseur. " : "Chacun sa part. "} tone={who === "them" ? undefined : "warn"}>{who === "them" ? now.them : who === "both" ? now.both : now.you}{who !== "you" && " Devant vos adhérents, vous restez responsable."}</Read>
    </Box>
  );
}

/* ------------------------------------------------------------ levels: Bell-LaPadula and Biba */

const ACTS: { id: Act; name: string }[] = [{ id: "read", name: "Lire" }, { id: "write", name: "Écrire" }, { id: "both", name: "Lire et écrire" }];

function Levels({ names, s, o, act, verdict, label, who }: { names: string[]; s: number; o: number; act: Act; verdict: Verdict; label: string; who: "fatou" | "idriss" }) {
  const floor = (l: number) => 64 + (2 - l) * 66;
  const y1 = floor(s) - 26, y2 = floor(o) - 26, tone = verdict.ok ? GREEN : CORAL;
  const line = (from: [number, number], to: [number, number], key: string) => {
    const a = Math.atan2(to[1] - from[1], to[0] - from[0]), end: [number, number] = [to[0] - 6 * Math.cos(a), to[1] - 6 * Math.sin(a)];
    const wing = (d: number) => `L${end[0] - 13 * Math.cos(a + d)} ${end[1] - 13 * Math.sin(a + d)}`;
    return <g key={key} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d={`M${from[0]} ${from[1]} L${end[0]} ${end[1]}`} strokeDasharray={verdict.ok ? undefined : "8 8"} /><path d={`M${end[0]} ${end[1]} ${wing(0.5)} M${end[0]} ${end[1]} ${wing(-0.5)}`} /></g>;
  };
  const shift = act === "both" ? 7 : 0;
  return (
    <Picture h={206} label={label}>
      {names.map((n, i) => { const f = floor(i); return <g key={n}><rect x="0" y={f - 60} width="320" height="62" rx="6" fill={["#f1f5f4", SOFT, "#a9dccd"][i]} /><text x="8" y={f - 46} {...TEXT}>{n}</text></g>; })}
      <Person {...PEOPLE[who]} x={118} y={floor(s)} s={0.68} badge={false} />
      <g transform={`translate(262 ${floor(o)})`}><path d="M-22 -40 h16 l5 6 h23 v30 h-44z" fill={WOOD2} /><rect x="-22" y="-29" width="44" height="26" rx="2" fill={AMBER} /></g>
      {act !== "write" && line([234, y2 + shift], [136, y1 + shift], "read")}
      {act !== "read" && line([136, y1 - shift], [234, y2 - shift], "write")}
      <Mark x={185} y={(y1 + y2) / 2} ok={verdict.ok} />
    </Picture>
  );
}

const SECRET = ["Interne", "Confidentiel", "Secret"];
const opts = (names: string[]) => names.map((name, id) => ({ id, name }));

function Secret() {
  const [s, setS] = useState(2);
  const [o, setO] = useState(0);
  const [act, setAct] = useState<Act>("write");
  const [strong, setStrong] = useState(false);
  const v = bellLapadula(s, o, act, strong), nuance = strong && act === "read" && s > o;
  const why = v.rule === "simple" ? "Règle simple : pas de lecture vers le haut (no read up). Ce dossier est plus secret que sa session."
    : v.rule === "star" ? `Propriété étoile : pas d’écriture vers le bas (no write down).${act === "both" ? " Lire seulement serait permis." : " Ce qu’elle a lu plus haut pourrait descendre avec sa note."}`
    : v.rule === "strong" ? "Étoile forte : on n’écrit qu’à son niveau, ni plus haut, ni plus bas. Sans elle, cette écriture à l’aveugle vers le haut passerait."
    : s === o ? "Même niveau : lire et écrire sont permis, avec ou sans étoile forte."
    : nuance ? "La règle simple permet toujours de lire plus bas. À l’examen, l’étoile forte se résume souvent par « lire et écrire à son seul niveau » : si l’énoncé parle des deux à la fois, c’est la réponse."
    : act === "read" ? "Lire vers le bas ne révèle rien à personne : elle a déjà un niveau plus élevé."
    : "Elle écrit plus haut, à l’aveugle. Le secret est préservé. L’exactitude du dossier, elle, n’est pas protégée.";
  return (
    <Box note="La flèche montre où va l’information. Dans ce modèle, elle peut monter ou rester au même niveau, pas descendre.">
      <Choice label="La session de Fatou" options={opts(SECRET)} value={s} onChange={setS} />
      <Choice label="Le dossier" options={opts(SECRET)} value={o} onChange={setO} />
      <Choice label="Elle veut" options={ACTS} value={act} onChange={setAct} />
      <Check label="Appliquer l’étoile forte (strong star)" checked={strong} onChange={setStrong} />
      <Levels names={SECRET} s={s} o={o} act={act} verdict={v} who="fatou" label={`Fatou, niveau ${SECRET[s]}, dossier ${SECRET[o]} : ${v.ok ? "l’accès passe" : "l’accès reste fermé"}.`} />
      <Read title={nuance ? "Ça passe, avec une nuance. " : v.ok ? "Ça passe. " : "Ça reste fermé. "} tone={nuance ? "warn" : v.ok ? undefined : "bad"}>{why}</Read>
    </Box>
  );
}

const TRUST = ["Non vérifié", "Vérifié", "Certifié"];

function Fiabilite() {
  const [s, setS] = useState(1);
  const [o, setO] = useState(2);
  const [act, setAct] = useState<Act>("write");
  const v = biba(s, o, act), mirror = bellLapadula(s, o, act, false);
  const why = v.rule === "simple" ? "Règle simple d’intégrité : pas de lecture vers le bas (no read down). Une donnée moins fiable fausserait son travail."
    : v.rule === "star" ? `Étoile d’intégrité : pas d’écriture vers le haut (no write up).${act === "both" ? " Lire seulement serait permis." : " Une erreur pourrait abîmer une donnée plus fiable."}`
    : s === o ? "Même niveau de fiabilité : lire et écrire sont permis."
    : act === "read" ? "Lire plus fiable que soi ne peut pas nuire."
    : "Une source fiable peut nourrir un document qui l’est moins.";
  return (
    <Box note="Ici, le niveau dit à quel point c’est fiable, pas à quel point c’est secret. L’information peut descendre ou rester au même niveau, pas monter.">
      <Choice label="Le programme d’Idriss" options={opts(TRUST)} value={s} onChange={setS} />
      <Choice label="Le document" options={opts(TRUST)} value={o} onChange={setO} />
      <Choice label="Il veut" options={ACTS} value={act} onChange={setAct} />
      <Levels names={TRUST} s={s} o={o} act={act} verdict={v} who="idriss" label={`Programme ${TRUST[s]}, document ${TRUST[o]} : ${v.ok ? "l’accès passe" : "l’accès reste fermé"}.`} />
      <Read title={v.ok ? "Ça passe. " : "Ça reste fermé. "} tone={v.ok ? undefined : "bad"}>{why}</Read>
      <Read>{mirror.ok === v.ok ? (s === o ? "À niveau égal, Bell-LaPadula répondrait la même chose." : "Bell-LaPadula répondrait la même chose : lire et écrire à la fois demande le même niveau dans les deux modèles.") : `Avec les mêmes niveaux lus comme des secrets, Bell-LaPadula répondrait l’inverse : ${mirror.ok ? "ça passerait" : "ça resterait fermé"}.`}</Read>
    </Box>
  );
}

/* ------------------------------------------------------------ Brewer-Nash */

function Muraille() {
  const [act, setAct] = useState<"read" | "write">("read");
  const [history, setHistory] = useState<string[]>([]);
  const [last, setLast] = useState<{ id: string; act: "read" | "write"; ok: boolean; before: string[] } | null>(null);
  const can = (id: string) => (act === "read" ? wallRead(history, id) : wallWrite(history, id));
  const go = (id: string) => {
    const ok = can(id);
    setLast({ id, act, ok, before: history });
    if (ok && !history.includes(id)) setHistory([...history, id]);
  };
  const reset = () => { setHistory([]); setLast(null); setAct("read"); };
  const name = (id: string) => COMPANIES.find((c) => c.id === id)?.name ?? id;
  const enemy = last && rival(last.before, last.id);
  const groups = ["Cliniques", "Laboratoires"];
  return (
    <Box note="Toutes les données sont ici nominatives. Une information rendue anonyme échapperait au mur.">
      <Choice label="Samuel veut" options={[{ id: "read", name: "Lire" }, { id: "write", name: "Écrire" }]} value={act} onChange={setAct} />
      {groups.map((g) => <Choice key={g} label={`${g} (concurrentes)`.replace("Laboratoires (concurrentes)", "Laboratoires (concurrents)")} options={COMPANIES.filter((c) => c.group === g)} value={last?.id ?? ""} onChange={go} />)}
      <Picture h={196} label={`Déjà ouvert : ${history.length ? history.map(name).join(", ") : "rien"}. ${act === "read" ? "Lecture" : "Écriture"} possible : ${COMPANIES.filter((c) => can(c.id)).map((c) => c.name).join(", ") || "aucune"}.`}>
        {groups.map((g, r) => {
          const pair = COMPANIES.filter((c) => c.group === g), up = pair.some((c) => history.includes(c.id));
          return (
            <g key={g} transform={`translate(0 ${r * 99})`}>
              <rect width="320" height="95" rx="7" fill={r ? "#e8eef5" : "#eef4f2"} /><text x="8" y="16" {...SMALL}>{g}</text>
              {pair.map((c, i) => {
                const x = i ? 238 : 82, ok = can(c.id), read = history.includes(c.id);
                return (
                  <g key={c.id} transform={`translate(${x} 22)`}>
                    <rect x="-28" y="0" width="56" height="50" rx="3" fill={read ? AMBER : wallRead(history, c.id) ? WHITE : STEEL} stroke={INK} strokeWidth="2" />
                    {[-17, -4, 9].map((w) => <rect key={w} x={w} y="8" width="8" height="8" fill={INK2} />)}<rect x="-6" y="28" width="12" height="22" fill={INK2} />
                    <Mark x={34} y={6} ok={ok} />
                    <text y="65" textAnchor="middle" {...TEXT}>{c.name.replace("Clinique", "Cl.")}{read ? " (vu)" : ""}</text>
                  </g>
                );
              })}
              {up && <g transform="translate(160 22)"><rect x="-11" y="0" width="22" height="50" fill={CORAL} stroke={INK} strokeWidth="2" /><path d="M-11 12 h22 M-11 25 h22 M-11 38 h22 M0 0 v12 M-4 12 v13 M4 25 v13 M-2 38 v12" stroke={INK} strokeWidth="1.5" /></g>}
            </g>
          );
        })}
      </Picture>
      {!last ? <Read title="Aucun passé, aucun mur. ">Choisissez une entreprise à lire. Regardez ensuite sa voisine.</Read>
        : last.ok ? <Read title={`${name(last.id)} : ça passe. `}>{last.act === "write" ? last.before.length ? "Il n’a ouvert aucune autre entreprise. Rien d’étranger ne peut se glisser dans sa note." : "Il n’a rien ouvert ailleurs. Cet accès compte aussi : le mur se dresse devant le concurrent." : last.before.includes(last.id) ? "Il connaît déjà ce dossier. Le relire ne crée aucun conflit." : "Il n’avait rien ouvert chez un concurrent. Son choix dresse le mur dans cette classe."}</Read>
        : <Read title={`${name(last.id)} : ça reste fermé. `} tone="bad">{enemy ? `Il a déjà ouvert un concurrent direct : ${name(enemy.id)}.` : `Il a aussi ouvert : ${last.before.filter((h) => h !== last.id).map(name).join(" et ")}. Ces informations pourraient passer dans ce qu’il écrit ici, et un autre conseiller les lirait.`}</Read>}
      <button type="button" className="at-tool" onClick={reset}>Nouveau conseiller, sans passé</button>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { panne: Panne, parts: Parts, couches: Couches, secret: Secret, fiabilite: Fiabilite, muraille: Muraille, piliers: Piliers };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
