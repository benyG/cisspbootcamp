"use client";

import { type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { AttackMap } from "./evaluation-a-attack-map";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";

const RED = "#a83f29";
const MONO = "ui-monospace, SFMono-Regular, Consolas, monospace";
const cards = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 8 } as const;

/* Scope: each target brings its own owner, and the test waits for all of them. */

type Owner = "direction" | "hebergeur" | "editeur" | "immeuble" | "partenaire" | "operateur";
const OWNERS: Record<Owner, { name: string; ask: string }> = {
  direction: { name: "Nadège, la direction", ask: "signe l’autorisation, les dates et les limites" },
  hebergeur: { name: "L’hébergeur cloud", ask: "ses règles d’essai, lues, datées et respectées" },
  editeur: { name: "L’éditeur du logiciel RH", ask: "un accord écrit : l’application est à lui" },
  immeuble: { name: "Le propriétaire de l’immeuble", ask: "un accord écrit : l’entrée est partagée" },
  partenaire: { name: "Le partenaire", ask: "un accord écrit pour sa machine" },
  operateur: { name: "L’opérateur réseau", ask: "son accord, selon le contrat : le trafic traverse ses lignes" },
};
const TARGETS: { id: string; name: string; owners: Owner[]; out: string }[] = [
  { id: "portail", name: "Le portail, sur des machines louées dans le cloud", owners: ["hebergeur"], out: "L’infrastructure de l’hébergeur et ses autres clients" },
  { id: "rh", name: "Le logiciel RH, en SaaS", owners: ["editeur"], out: "Tout ce que l’éditeur n’a pas nommé dans son accord" },
  { id: "salle", name: "La salle des serveurs, au siège", owners: [], out: "Le matériel de tiers rangé dans la même salle" },
  { id: "hall", name: "L’entrée de l’immeuble, partagée", owners: ["immeuble"], out: "Les étages des autres locataires" },
  { id: "lien", name: "Le serveur du partenaire, au bout du lien", owners: ["partenaire"], out: "Le reste du réseau du partenaire" },
];

function Perimetre() {
  const [picked, setPicked] = useState<string[]>(["portail"]);
  const [flood, setFlood] = useState(false);
  const [got, setGot] = useState<Owner[]>([]);
  const chosen = TARGETS.filter((t) => picked.includes(t.id));
  const needed: Owner[] = chosen.length ? [...new Set<Owner>(["direction", ...chosen.flatMap((t) => t.owners), ...(flood ? ["operateur" as const] : [])])] : [];
  const missing = needed.filter((o) => !got.includes(o));
  const cloudFlood = flood && picked.includes("portail");
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <Box note="Repères généraux. Les règles changent d’un fournisseur à l’autre : on les relit avant chaque test.">
      <div><b>Que voulez-vous tester ?</b>{TARGETS.map((t) => <Check key={t.id} label={t.name} checked={picked.includes(t.id)} onChange={() => setPicked(toggle(picked, t.id))} />)}<Check label="Et un essai de saturation" checked={flood} onChange={setFlood} /></div>
      {needed.length > 0 && (
        <div>
          <b>Qui doit dire oui ? Touchez un accord quand vous l’avez.</b>
          <div style={{ ...cards, marginTop: 8 }}>
            {needed.map((o) => { const ok = got.includes(o); return (
              <button key={o} type="button" aria-pressed={ok} onClick={() => setGot(toggle(got, o))} style={{ textAlign: "left", border: `2px solid ${ok ? GREEN : STEEL}`, background: ok ? SOFT : WHITE, borderRadius: 10, padding: "10px 12px", lineHeight: 1.3 }}>
                <b>{ok ? "✓ " : ""}{OWNERS[o].name}</b><small style={{ display: "block" }}>{o === "hebergeur" && flood ? "la saturation suit une procédure à part, quand elle est permise" : OWNERS[o].ask}</small>
              </button>
            ); })}
          </div>
        </div>
      )}
      {chosen.length > 0 && <div><b>À écrire dans la liste « dehors »</b><ul style={{ marginTop: 4, display: "grid", gap: 2 }}>{chosen.map((t) => <li key={t.id}>{t.out}</li>)}</ul></div>}
      {chosen.length === 0 ? <Read title="Pas de cible, pas de test." tone="warn">Choisissez au moins une cible.</Read>
        : missing.length ? <Read title={missing.length === 1 ? "Il manque un accord : rien ne commence." : `Il manque ${missing.length} accords : rien ne commence.`} tone="bad">{missing.length === 1 && missing[0] === "direction" && needed.length > 1 ? "Les autres ont dit oui, mais personne n’a autorisé le test chez vous." : got.includes("direction") ? "La direction a signé pour ce qui est à elle. Sa signature ne vaut pas pour ce qui appartient à d’autres." : "Commencez par la direction : c’est elle qui engage l’entreprise."}</Read>
        : cloudFlood ? <Read title="Prêt, sauf pour la saturation." tone="warn">Chez les grands fournisseurs, elle est interdite ou soumise à une demande particulière. Sans cette réponse écrite, elle reste dehors.</Read>
        : <Read title="Le test peut commencer, à la date prévue.">Chaque cible a l’accord de son propriétaire, et la liste « dehors » est écrite. On la relit le premier matin.</Read>}
    </Box>
  );
}

/* Scanner errors: the same sixty checks, seen from outside or from inside. */

/** Confidence (0 to 100) the tool gives to each finding; 0 means it saw nothing. Invented, fixed values. */
const FLAWS_OUT = [95, 90, 80, 80, 70, 50, 30, 30, 0, 0, 0, 0];
const FLAWS_IN = [97, 97, 97, 97, 97, 95, 95, 90, 90, 80, 70, 0];
const FALSE_OUT = [80, 70, 50, 50, 50, 30, 30, 30, 30, 30];
const FALSE_IN = [70, 50, 30];
/** Where the real flaws and the misleading services sit in the grid. */
const FLAW_AT = [3, 8, 14, 17, 22, 27, 31, 38, 42, 47, 51, 57];
const FALSE_AT = [1, 6, 11, 19, 25, 33, 36, 44, 49, 55];

function Alarmes() {
  const [inside, setInside] = useState<"non" | "oui">("non");
  const [min, setMin] = useState(70);
  const flaws = inside === "oui" ? FLAWS_IN : FLAWS_OUT, lies = inside === "oui" ? FALSE_IN : FALSE_OUT;
  const kind = (i: number) => { const f = FLAW_AT.indexOf(i); if (f >= 0) return flaws[f] >= min ? "vu" : "manque"; const l = FALSE_AT.indexOf(i); return l >= 0 && (lies[l] ?? 0) >= min ? "faux" : "rien"; };
  const all = Array.from({ length: 60 }, (_, i) => kind(i));
  const count = (k: string) => all.filter((x) => x === k).length;
  const seen = count("vu"), lie = count("faux"), miss = count("manque");
  return (
    <Box note="Exemple inventé : soixante contrôles, dont douze vraies failles. Dans la vie réelle, on ne connaît jamais ce douze.">
      <Choice<"non" | "oui"> label="Le scanner a-t-il un compte sur les machines ?" options={[{ id: "non", name: "Non, il regarde de l’extérieur" }, { id: "oui", name: "Oui, en lecture" }]} value={inside} onChange={setInside} />
      <Slider label="N’afficher que les résultats sûrs à" value={min} show={`${min}\u00a0% ou plus`} min={10} max={100} step={10} onChange={setMin} />
      <svg viewBox="0 0 372 160" role="img" aria-label={`Failles trouvées : ${seen}. Fausses alarmes : ${lie}. Failles manquées : ${miss}.`}>
        {all.map((k, i) => { const x = 16 + (i % 12) * 31, y = 16 + Math.floor(i / 12) * 32; return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {k === "rien" ? <circle r="5" fill={STEEL} /> : k === "vu" ? <><circle r="13" fill={GREEN} /><path d="M-5 0 l4 4 l7 -8" fill="none" stroke={WHITE} strokeWidth="3" /></> : k === "faux" ? <><path d="M0 -14 L14 11 H-14Z" fill={AMBER} /><path d="M0 -5 v8 M0 6 v2" stroke={INK} strokeWidth="3" /></> : <><circle r="12" fill={WHITE} stroke={RED} strokeWidth="3" strokeDasharray="5 3" /><text y="5" textAnchor="middle" fontSize="15" fontWeight="800" fill={RED}>?</text></>}
          </g>
        ); })}
      </svg>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {[{ n: seen, t: seen > 1 ? "failles trouvées" : "faille trouvée", c: GREEN }, { n: lie, t: lie > 1 ? "fausses alarmes" : "fausse alarme", c: AMBER }, { n: miss, t: miss > 1 ? "failles manquées" : "faille manquée", c: CORAL }].map((c) => <p key={c.c} style={{ borderTop: `5px solid ${c.c}`, paddingTop: 6, lineHeight: 1.25 }}><b style={{ fontSize: "1.5rem", display: "block" }}>{c.n}</b>{c.t}</p>)}
      </div>
      {inside === "oui" ? (min > 90 ? <Read title="Trop exigeant, même avec un compte." tone="warn">{`${miss} failles manquent, parce que l’outil n’était pas assez sûr de lui.`}</Read> : <Read title={min <= 70 ? "Avec un compte, les deux erreurs baissent." : "Avec un compte, moins de failles manquées."}>{min <= 70 ? "Il reste une faille que rien ne montre : une erreur de logique dans l’application. Aucun réglage ne la fera apparaître, il faut un humain." : `Il reste ${miss} failles manquées. L’une d’elles restera invisible à tout réglage : c’est une erreur de logique.`}</Read>)
        : min >= 80 ? <Read title="Un rapport court, et trompeur." tone="bad">{`Presque plus de fausses alarmes, mais ${miss} failles passent sans bruit. Personne ne se plaindra : c’est bien le problème.`}</Read>
        : min <= 30 ? <Read title="On voit davantage, on trie davantage." tone="warn">{`Sur ${seen + lie} alertes, ${lie} sont fausses. Et quatre failles restent invisibles : de l’extérieur, l’outil ne peut pas lire les réglages.`}</Read>
        : <Read title="Le seuil déplace l’erreur, il ne la supprime pas." tone="warn">Baissez-le, les fausses alarmes montent. Montez-le, les failles manquées augmentent. Donnez maintenant un compte au scanner.</Read>}
    </Box>
  );
}

/* Log review: one night, four systems, one clock nine minutes fast. */

const VPN_AHEAD = 9 * 60;
const at = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;
type Clue = "succes" | "compte" | "export" | "trou";
const NIGHT: { id: string; t: number; from: string; what: string; clue?: Clue; say: string }[] = [
  { id: "e1", t: at(2, 11, 8), from: "vpn", what: "mariam, échec", say: "Un échec seul est banal. Regardez combien se suivent, et comment la série finit." },
  { id: "e2", t: at(2, 11, 31), from: "vpn", what: "mariam, échec", say: "Le deuxième. Toujours rien d’extraordinaire, sauf l’heure." },
  { id: "e3", t: at(2, 11, 55), from: "vpn", what: "mariam, échec", say: "Le troisième en moins d’une minute. La ligne importante est la suivante." },
  { id: "ok", t: at(2, 12, 20), from: "vpn", what: "mariam, connexion ouverte", clue: "succes", say: "Trois échecs, puis un succès, à deux heures du matin. Est-ce bien Mariam ? On l’appelle, par téléphone." },
  { id: "c1", t: at(2, 14, 40), from: "annuaire", what: "n° 4417, compte svc-sav créé", clue: "compte", say: "Un compte créé la nuit, supprimé cinq minutes plus tard. Son nom imite un compte de service. Aucun ticket n’en parle." },
  { id: "x", t: at(2, 16, 5), from: "dossiers", what: "svc-sav, 4 200 fiches lues", clue: "export", say: "Un compte créé la minute d’avant lit 4 200 fiches. Un volume inhabituel est un indice, même quand chaque lecture est permise." },
  { id: "c2", t: at(2, 19, 30), from: "annuaire", what: "n° 4418, compte svc-sav supprimé", clue: "compte", say: "Le compte n’a vécu que cinq minutes. Le lendemain, une simple liste des comptes n’aurait rien montré." },
  { id: "n", t: at(2, 31, 12), from: "annuaire", what: "n° 4420, imprimante ajoutée", clue: "trou", say: "La ligne est banale, son numéro non : on passe de 4418 à 4420. Une ligne manque. Panne, ou effacement ?" },
  { id: "s", t: at(5, 0, 0), from: "sauvegarde", what: "terminée, comme chaque nuit", say: "Rien d’anormal. Connaître la nuit ordinaire sert justement à la reconnaître." },
];
const CLUES: Record<Clue, string> = { succes: "succès après des échecs", compte: "compte éphémère", export: "lecture massive", trou: "numéro manquant" };
const clock = (t: number) => [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((v) => String(v).padStart(2, "0")).join(":");

function Journal() {
  const [synced, setSynced] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [found, setFound] = useState<Clue[]>([]);
  const shown = NIGHT.map((l) => ({ ...l, time: l.t + (!synced && l.from === "vpn" ? VPN_AHEAD : 0) })).sort((a, b) => a.time - b.time);
  const line = NIGHT.find((l) => l.id === open);
  const done = found.length === 4;
  return (
    <Box note="Nuit inventée. Neuf minutes d’écart entre deux horloges suffisent à renverser une histoire.">
      <p className="at-hint">Touchez les lignes qui méritent une question. <span><b>{found.length} indice{found.length > 1 ? "s" : ""} sur 4</b></span></p>
      <Check label="Remettre toutes les horloges à la même heure" checked={synced} onChange={setSynced} />
      <ol style={{ display: "grid", gap: 4 }}>
        {shown.map((l) => { const hit = l.clue && found.includes(l.clue); return (
          <li key={l.id}><button type="button" aria-pressed={open === l.id} onClick={() => { setOpen(l.id); if (l.clue && !found.includes(l.clue)) setFound([...found, l.clue]); }} style={{ width: "100%", minHeight: 42, display: "grid", gridTemplateColumns: "76px 1fr", gap: 8, alignItems: "center", textAlign: "left", padding: "5px 10px", borderRadius: 8, border: `2px solid ${open === l.id ? INK : hit ? AMBER : PALE}`, background: hit ? "#fdf3dc" : WHITE, lineHeight: 1.25 }}>
            <span style={{ fontFamily: MONO, fontSize: ".85rem", color: !synced && l.from === "vpn" ? RED : INK2 }}>{clock(l.time)}</span>
            <span>{hit ? "⚑ " : ""}<b>{l.from}</b> : {l.what}</span>
          </button></li>
        ); })}
      </ol>
      {found.length > 0 && <p>Indices : {found.map((c) => CLUES[c]).join(", ")}.</p>}
      {line && <Read title={`${line.from}, ${line.what}`} tone={line.clue ? "warn" : undefined}>{line.say}</Read>}
      {done && !synced ? <Read title="Quatre indices, mais une histoire à l’envers." tone="bad">Selon ces heures, le compte est créé et supprimé avant que Mariam se connecte. Remettez les horloges à l’heure, puis relisez.</Read>
        : done ? <Read title="L’histoire tient debout.">Une connexion douteuse, un compte créé, 4 200 fiches lues, le compte effacé, une ligne qui manque. Samuel ne conclut pas seul : il ouvre un incident.</Read>
        : !line && <Read title={synced ? "Les lignes ont changé de place." : "Regardez l’ordre des lignes."}>{synced ? "Les quatre lignes du VPN sont remontées. La suite des faits devient lisible." : "Les heures en rouge viennent du VPN. Peut-on s’y fier ?"}</Read>}
    </Box>
  );
}

/* A day of the portal: what a robot sees, what real visitors tell. */

const VISITS = [6, 4, 2, 1, 2, 5, 14, 34, 62, 78, 82, 74, 58, 60, 70, 74, 78, 88, 96, 84, 62, 40, 24, 12];
type Trouble = "panne" | "mobile" | "navigateur";
const TROUBLES: Record<Trouble, { from: number; to: number; name: string }> = {
  panne: { from: 187, to: 207, name: "3 h 07 : panne totale, 20 minutes" },
  mobile: { from: 1080, to: 1200, name: "18 h : lenteur sur les mobiles" },
  navigateur: { from: 630, to: 780, name: "10 h 30 : bouton cassé dans un navigateur" },
};
const hour = (t: number) => `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, "0")}`;

function Robot() {
  const [what, setWhat] = useState<Trouble>("panne");
  const [every, setEvery] = useState(30);
  const t = TROUBLES[what];
  const first = Math.ceil(t.from / every) * every;
  const hit = what === "panne" && first < t.to;
  const wait = first - t.from;
  const x = (m: number) => 10 + (m / 1440) * 340;
  const real = what !== "panne";
  const robot = hit ? `Alerte à ${hour(first)}, ${wait === 0 ? "aussitôt" : `${wait} minutes après le début`}.` : what === "panne" ? `Il passe à ${hour(first - every)}, puis à ${hour(first)}. La panne tient entre les deux.` : what === "mobile" ? "Tout va bien pour lui : il a une bonne ligne et un ordinateur récent." : "Tout va bien pour lui : il utilise un autre navigateur.";
  const people = what === "panne" ? "Silence. Presque personne ne vient, et une page qui ne s’affiche pas n’envoie aucune mesure." : what === "mobile" ? "Le temps d’affichage monte chez les mobiles, et chez eux seulement." : "Les erreurs montent dans ce navigateur, et dans lui seul.";
  return (
    <Box note="Journée inventée. Les barres : les visites, heure par heure. Les petits traits verts : les passages du robot. La bande rouge : le problème.">
      <Choice<Trouble> label="Que se passe-t-il ?" options={(Object.keys(TROUBLES) as Trouble[]).map((id) => ({ id, name: TROUBLES[id].name }))} value={what} onChange={setWhat} />
      <Choice<number> label="Le robot passe" options={[{ id: 60, name: "chaque heure" }, { id: 30, name: "toutes les 30 min" }, { id: 15, name: "15 min" }, { id: 5, name: "5 min" }, { id: 1, name: "chaque minute" }]} value={every} onChange={setEvery} />
      <svg viewBox="0 0 360 150" role="img" aria-label={`Visites sur vingt-quatre heures. ${t.name}. Le robot passe toutes les ${every} minutes.`}>
        <rect x={x(t.from)} y="8" width={Math.max(5, x(t.to) - x(t.from))} height="100" fill={CORAL} opacity=".35" />
        {VISITS.map((v, i) => <rect key={i} x={x(i * 60) + 1.5} y={108 - v * 0.95} width="11" height={v * 0.95} rx="1.5" fill={i * 60 < t.to && (i + 1) * 60 > t.from && real ? CORAL : INK2} />)}
        <path d="M10 108 H350" stroke={STEEL} strokeWidth="1.5" />
        <path d={Array.from({ length: Math.floor(1440 / every) }, (_, i) => `M${x(i * every).toFixed(1)} 113 v8`).join(" ")} stroke={GREEN} strokeWidth={every < 15 ? 0.8 : 1.8} />
        {hit && <circle cx={x(first)} cy="117" r="6" fill={AMBER} stroke={INK} strokeWidth="1.5" />}
        {[0, 6, 12, 18].map((h) => <text key={h} x={x(h * 60)} y="141" fontSize="14" fill={INK}>{h} h</text>)}
      </svg>
      <div style={cards}>
        {[{ n: "Le robot", ok: hit, s: robot }, { n: "Les vrais utilisateurs", ok: real, s: people }].map((c) => <div key={c.n} style={{ borderTop: `5px solid ${c.ok ? GREEN : CORAL}`, background: WHITE, borderRadius: 8, padding: "8px 4px" }}><b>{c.n} : {c.ok ? "vu" : "rien vu"}</b><p style={{ lineHeight: 1.35 }}>{c.s}</p></div>)}
      </div>
      {what === "panne" ? <Read title={hit ? "Seul le robot pouvait le dire." : "Une panne plus courte que l’intervalle peut passer inaperçue."} tone={hit ? undefined : "bad"}>{hit ? "La nuit, il fabrique la visite que personne ne fait." : "Rapprochez les passages : l’intervalle se choisit selon l’arrêt que l’on veut voir."}</Read>
        : <Read title="Passer plus souvent n’y change rien.">Le robot refait toujours le même parcours, avec le même appareil. La diversité des gens ne se devine pas : elle se mesure chez eux.</Read>}
    </Box>
  );
}

/* Coverage: the program is really run, every figure comes from the runs. */

const SOURCE = ["def rembourser(montant, hopital, urgence, plafond):", "    taux = 70", "    if hopital or urgence:", "        taux = 100", "    reste = montant * taux / 100", "    if reste > plafond:", "        reste = plafond", "    return reste - 2"];
type Trial = { id: string; name: string; amount: number; hospital: boolean; urgent: boolean; cap: number; want: number };
const TRIALS: Trial[] = [
  { id: "A", name: "A. Hôpital, 50 $, plafond 40 $", amount: 50, hospital: true, urgent: false, cap: 40, want: 38 },
  { id: "B", name: "B. En ville, 50 $, plafond 500 $", amount: 50, hospital: false, urgent: false, cap: 500, want: 33 },
  { id: "C", name: "C. En ville et urgent, 50 $, plafond 500 $", amount: 50, hospital: false, urgent: true, cap: 500, want: 48 },
  { id: "D", name: "D. En ville, 50 $, plafond 20 $", amount: 50, hospital: false, urgent: false, cap: 20, want: 18 },
  { id: "E", name: "E. En ville, 1 $, plafond 500 $", amount: 1, hospital: false, urgent: false, cap: 500, want: 0 },
];
/** Runs the eight lines and says where it went. `or` stops at the first true condition, as Python does. */
function run(t: Trial) {
  const lines = [1, 2, 3], conditions = [`hopital=${t.hospital}`];
  if (!t.hospital) conditions.push(`urgence=${t.urgent}`);
  const full = t.hospital || t.urgent;
  if (full) lines.push(4);
  let rest = (t.amount * (full ? 100 : 70)) / 100;
  lines.push(5, 6);
  const over = rest > t.cap;
  conditions.push(`plafond=${over}`);
  if (over) { lines.push(7); rest = t.cap; }
  lines.push(8);
  return { lines, conditions, branches: [`3=${full}`, `6=${over}`], path: `${full}/${over}`, result: Math.round((rest - 2) * 100) / 100 };
}
const dollars = (v: number) => `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2 }).replace("-", "−")} $`;

function Couverture() {
  const [on, setOn] = useState<string[]>(["A"]);
  const runs = TRIALS.filter((t) => on.includes(t.id)).map((t) => ({ ...t, ...run(t) }));
  const of = (list: string[], total: number) => ({ done: new Set(list).size, total });
  const lines = new Set(runs.flatMap((r) => r.lines));
  const s = { done: lines.size, total: 8 }, b = of(runs.flatMap((r) => r.branches), 4), c = of(runs.flatMap((r) => r.conditions), 6), p = of(runs.map((r) => r.path), 4);
  const bar = (name: string, note: string, v: { done: number; total: number }) => { const value = Math.round((100 * v.done) / v.total); return { name, note, value, show: `${v.done} sur ${v.total}, soit ${value} %`, tone: value === 100 ? undefined : value < 60 ? "bad" as const : "warn" as const }; };
  const full = [s, b, c, p].every((v) => v.done === v.total);
  const failed = runs.find((r) => r.result !== r.want);
  return (
    <Box note="Le programme rembourse 70 % en ville, 100 % à l’hôpital ou en urgence, plafonne, puis retire un forfait de 2 $. La règle dit aussi : jamais moins de 0 $. « A ou B » s’arrête dès que A est vrai : la condition B n’est alors pas évaluée. La ligne « def » compte comme une instruction.">
      <div>{TRIALS.map((t) => { const r = run(t), ok = r.result === t.want, active = on.includes(t.id); return (
        <div key={t.id}><Check label={t.name} checked={active} onChange={() => setOn(active ? on.filter((x) => x !== t.id) : [...on, t.id])} />{active && <small style={{ display: "block", marginLeft: 30, color: ok ? "#0d6d5b" : RED, fontWeight: 700 }}>{ok ? `✓ attendu ${dollars(t.want)}, obtenu ${dollars(r.result)}` : `✗ attendu ${dollars(t.want)}, obtenu ${dollars(r.result)}`}</small>}</div>
      ); })}</div>
      <ol style={{ fontFamily: MONO, fontSize: ".82rem", display: "grid", gap: 2 }} aria-label="Le programme, ligne par ligne">
        {SOURCE.map((code, i) => { const hit = lines.has(i + 1), n = i + 1; const half = (n === 3 || n === 6) && hit && new Set(runs.map((r) => r.branches[n === 3 ? 0 : 1])).size < 2; return (
          <li key={code} style={{ display: "grid", gridTemplateColumns: "24px 1fr", gap: 8, padding: "4px 8px", borderRadius: 5, borderLeft: `6px solid ${half ? AMBER : hit ? GREEN : CORAL}`, background: half ? "#fdf3dc" : hit ? SOFT : WHITE }}><span aria-hidden>{hit ? half ? "½" : "✓" : "·"}</span><span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{code}{half && <span className="sr-only"> (une seule des deux issues essayée)</span>}{!hit && <span className="sr-only"> (jamais exécutée)</span>}</span></li>
        ); })}
      </ol>
      <Bars items={[bar("Instructions", "lignes exécutées", s), bar("Branches", "chaque « si », vrai puis faux", b), bar("Conditions", "hôpital, urgence, plafond : vraie puis fausse", c), bar("Chemins", "routes complètes, du début à la fin", p)]} />
      {runs.length === 0 ? <Read title="Aucun essai, aucune information." tone="bad">Cochez un premier essai.</Read>
        : failed ? <Read title="Voilà le défaut : un remboursement négatif." tone="bad">{on.includes("B") ? "Cet essai passe par le même chemin que B. Il n’ajoute rien à la couverture, et c’est lui qui trouve l’erreur." : "Pour 1 $, l’adhérente devrait 1,30 $. C’est la valeur choisie qui le montre, pas le pourcentage."}</Read>
        : full ? <Read title="100 % partout, et le défaut est toujours là." tone="warn">Tous les essais réussissent, tous les chemins sont parcourus. Essayez maintenant un tout petit montant.</Read>
        : s.done === 8 && b.done < 4 ? <Read title="Toutes les lignes, mais pas toutes les branches." tone="warn">Chaque ligne a tourné. Au moins une décision n’a pourtant jamais pris son autre issue : personne n’a vu ce qui se passe alors.</Read>
        : b.done === 4 && c.done < 6 ? <Read title="Toutes les branches, mais pas toutes les conditions." tone="warn">Une des conditions n’a pas encore eu ses deux valeurs. Regardez qui, de l’hôpital ou de l’urgence, n’a jamais décidé.</Read>
        : c.done === 6 ? <Read title="Toutes les conditions, mais pas tous les chemins." tone="warn">Une combinaison des deux décisions reste à parcourir.</Read>
        : <Read title="Il reste du blanc." tone="warn">Les lignes marquées d’un point n’ont jamais tourné. Un défaut pourrait y dormir sans que personne le sache.</Read>}
    </Box>
  );
}

/* Four interfaces, four controls: which one stops what, and where. */

type Guard = "ecran" | "serveur" | "tls" | "port";
const GUARDS: { id: Guard; name: string }[] = [
  { id: "ecran", name: "L’écran vérifie le montant" },
  { id: "serveur", name: "Le serveur vérifie tout à nouveau" },
  { id: "tls", name: "Le réseau est protégé par TLS" },
  { id: "port", name: "Le port USB de la borne est fermé" },
];
const DOORS: { id: string; name: string; act: string; by: Guard[]; pass: string }[] = [
  { id: "ui", name: "Écran", act: "−50 $ tapé dans la page", by: ["ecran", "serveur"], pass: "Le montant négatif est enregistré." },
  { id: "api", name: "API", act: "−50 $ envoyé sans la page", by: ["serveur"], pass: "La demande ne passe pas par l’écran : son contrôle ne sert à rien ici." },
  { id: "net", name: "Réseau", act: "50 $ changé en 80 $ en route", by: ["tls"], pass: "80 $ est un montant valable : le contrôle du serveur ne voit rien d’anormal." },
  { id: "usb", name: "Physique", act: "une clé USB sur la borne", by: ["port"], pass: "La borne accepte l’appareil. Aucun contrôle de l’application n’est concerné." },
];
const STOP_AT: Record<Guard, number> = { ecran: 128, port: 128, tls: 194, serveur: 262 };

function Portes() {
  const [on, setOn] = useState<Guard[]>(["ecran"]);
  const rows = DOORS.map((d) => ({ ...d, stop: d.by.find((g) => on.includes(g)) }));
  const held = rows.filter((r) => r.stop).length;
  return (
    <Box note="Modèle simplifié : quatre essais, un par famille d’interface. Une vraie campagne en compte beaucoup plus.">
      <div>{GUARDS.map((g) => <Check key={g.id} label={g.name} checked={on.includes(g.id)} onChange={(v) => setOn(v ? [...on, g.id] : on.filter((x) => x !== g.id))} />)}</div>
      <svg viewBox="0 0 360 200" role="img" aria-label={rows.map((r) => `${r.name} : ${r.stop ? "arrêté" : "passe"}`).join(", ")}>
        <rect x="282" y="8" width="70" height="184" rx="8" fill={INK} /><text x="317" y="96" textAnchor="middle" fontSize="14" fontWeight="700" fill={WHITE}>Serveur</text><path d="M296 112 h42 M296 122 h42 M296 132 h28" stroke={STEEL} strokeWidth="4" strokeLinecap="round" />
        {rows.map((r, i) => { const y = 30 + i * 46, end = r.stop ? STOP_AT[r.stop] : 276, tone = r.stop ? GREEN : RED; return (
          <g key={r.id}>
            <text x="4" y={y + 5} fontSize="15" fontWeight="700" fill={INK}>{r.name}</text>
            <path d={`M82 ${y} H276`} stroke={PALE} strokeWidth="6" strokeLinecap="round" /><path d={`M82 ${y} H${end - 8}`} stroke={tone} strokeWidth="5" strokeLinecap="round" />
            {r.stop ? <><rect x={end - 4} y={y - 15} width="9" height="30" rx="2" fill={GREEN} /><text x={end > 240 ? end - 14 : end + 12} y={y - 8} textAnchor={end > 240 ? "end" : "start"} fontSize="14" fontWeight="700" fill="#0d6d5b">arrêté</text></> : <><path d={`M264 ${y - 9} L278 ${y} L264 ${y + 9}Z`} fill={RED} /><text x="250" y={y - 8} textAnchor="end" fontSize="14" fontWeight="700" fill={RED}>passe</text></>}
          </g>
        ); })}
      </svg>
      <ul style={{ display: "grid", gap: 8 }}>{rows.map((r) => <li key={r.id} style={{ borderLeft: `6px solid ${r.stop ? GREEN : CORAL}`, paddingLeft: 10, lineHeight: 1.35 }}><b>{r.name}, {r.act}.</b> {r.stop ? `Arrêté : ${GUARDS.find((g) => g.id === r.stop)!.name.replace(/^L/, "l")}.` : r.pass}</li>)}</ul>
      <Read title={`${held} essai${held > 1 ? "s" : ""} arrêté${held > 1 ? "s" : ""} sur 4.`} tone={held === 4 ? undefined : held < 2 ? "bad" : "warn"}>
        {held === 4 ? (on.includes("ecran") ? "Chaque interface a son contrôle. Celui de l’écran reste utile : il aide l’adhérente à corriger tout de suite." : "Les quatre tiennent, même sans contrôle à l’écran. Il manque seulement un message rapide pour l’adhérente.") : !on.includes("serveur") && on.includes("ecran") ? "L’écran rassure, mais l’API est ouverte à côté. Ajoutez le contrôle du serveur, puis retirez celui de l’écran : que change-t-il ?" : on.includes("serveur") ? "Le serveur couvre l’écran et l’API d’un seul coup. Les autres interfaces demandent leur propre protection." : "Une interface oubliée suffit. Commencez par le contrôle qui en couvre deux."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { attaque: AttackMap, perimetre: Perimetre, alarmes: Alarmes, journal: Journal, robot: Robot, couverture: Couverture, portes: Portes };

export default function Widgets({ name }: { name: string }) { const One = WIDGETS[name]; return One ? <One /> : null; }
