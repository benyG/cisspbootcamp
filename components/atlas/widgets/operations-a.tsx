"use client";

import { type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, PALE, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";

const RED = "#a83f29";
const DEEP = "#0d6d5b";
const PINK = "#f8ddd6";
const SAND = "#fdeec8";
const num = (v: number, digits = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: digits });
const some = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n > 1 ? many : one}`;

/** A short verdict in a coloured box: the word carries the meaning, the colour only helps. */
function Tag({ tone, children }: { tone: "ok" | "warn" | "bad"; children: ReactNode }) {
  return <b style={{ background: tone === "ok" ? SOFT : tone === "warn" ? SAND : PINK, color: tone === "ok" ? DEEP : tone === "warn" ? "#6b4a00" : RED, borderRadius: 6, padding: "2px 8px", whiteSpace: "nowrap", fontSize: ".92em" }}>{children}</b>;
}

/* One clock out of step, and the story changes. */

const FACTS = [
  { id: "in", at: 2, vpn: true, source: "VPN", text: "Le compte awa se connecte, depuis une adresse inconnue" },
  { id: "read", at: 6, vpn: false, source: "Fichiers", text: "Le compte awa ouvre 340 dossiers" },
  { id: "send", at: 8, vpn: false, source: "Proxy", text: "2 Go partent vers un site inconnu" },
  { id: "out", at: 9, vpn: true, source: "VPN", text: "Le compte awa se déconnecte" },
];
const hour = (minute: number) => { const t = 22 * 60 + minute; return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, "0")}`; };

function Horloge() {
  const [drift, setDrift] = useState(9);
  const [ntp, setNtp] = useState(false);
  const [received, setReceived] = useState(false);
  const gap = ntp ? 0 : drift;
  const rows = FACTS.map((f) => ({ ...f, seen: f.at + (f.vpn ? gap : 0) })).sort((a, b) => a.seen - b.seen);
  const story: { title: string; text: string; bad: boolean } =
    gap > 4 ? { title: "Les dossiers semblent ouverts avant la connexion.", text: "Donc par quelqu’un déjà dans la maison : on soupçonne Awa. Pourtant, l’intrus est bien venu par le VPN.", bad: true }
    : gap === 4 ? { title: "Même minute : on ne peut plus trancher.", text: "La connexion et l’ouverture des dossiers portent la même heure. Laquelle a permis l’autre ?", bad: true }
    : gap >= 0 ? { title: gap === 0 ? "L’histoire se lit dans l’ordre." : "L’ordre tient encore, par chance.", text: gap === 0 ? "Connexion, lecture, envoi, déconnexion. Le compte d’Awa a servi depuis l’extérieur : on protège Awa, et on cherche l’intrus." : "Les durées sont déjà fausses. Un fait plus rapproché aurait suffi à inverser deux lignes.", bad: false }
    : gap === -1 ? { title: "L’envoi et la déconnexion se confondent.", text: "La session était-elle encore ouverte au moment de l’envoi ? Le journal ne permet pas de le dire.", bad: true }
    : gap >= -3 ? { title: "L’envoi semble venir après la session.", text: "On cherche alors un second intrus, ou un programme resté sur place, qui n’existe pas.", bad: true }
    : { title: "La session semble finie avant la lecture.", text: "Le VPN paraît hors de cause. L’enquête part dans la mauvaise direction.", bad: true };
  return (
    <Box note="Une seule histoire vraie, vue par trois systèmes. Seule l’horloge du VPN est déréglée.">
      <Slider label="Horloge du VPN" value={drift} show={ntp ? "remise à l’heure" : drift === 0 ? "à l’heure" : `${Math.abs(drift)} min ${drift > 0 ? "d’avance" : "de retard"}`} min={-15} max={15} onChange={setDrift} />
      <Check label="Toutes les machines suivent la même source de temps (NTP)" checked={ntp} onChange={setNtp} />
      <Check label="Le collecteur ajoute son heure de réception" checked={received} onChange={setReceived} />
      <ol style={{ display: "grid", gap: 6 }} aria-live="polite">
        {rows.map((r, i) => (
          <li key={r.id} style={{ display: "grid", gridTemplateColumns: "76px 1fr", gap: 10, alignItems: "center", background: WHITE, border: `1.5px solid ${STEEL}`, borderLeft: `7px solid ${r.vpn ? AMBER : GREEN}`, borderRadius: 8, padding: "7px 10px", lineHeight: 1.3 }}>
            <b>{hour(r.seen)}{rows.some((o, k) => k !== i && o.seen === r.seen) && <small style={{ display: "block", color: RED }}>ex æquo</small>}</b>
            <span><b>{r.source}.</b> {r.text}{received && <small style={{ display: "block", color: r.seen === r.at ? undefined : RED }}>reçu à {hour(r.at)}{r.seen === r.at ? "" : ` : ${Math.abs(gap)} min d’écart`}</small>}</span>
          </li>
        ))}
      </ol>
      {story.bad && received ? (
        <Read title="L’ordre est faux, mais l’écart se voit." tone="warn">Les deux lignes du VPN ont le même décalage avec l’heure de réception. On corrige, on note la correction dans le dossier, et l’histoire redevient lisible.</Read>
      ) : (
        <Read title={story.title} tone={story.bad ? "bad" : gap ? "warn" : undefined}>{story.text}</Read>
      )}
    </Box>
  );
}

/* A correlation rule against six short stories. */

type Try = { at: number; who: string; from: string; ok?: boolean };
type Key = "who" | "from";
const every = (n: number, step: number, who: (i: number) => string, from: string): Try[] => Array.from({ length: n }, (_, i) => ({ at: i * step, who: who(i), from }));
const STORIES: { name: string; text: string; attack: boolean; list: Try[] }[] = [
  { name: "Awa et son nouveau mot de passe", text: "3 échecs en 3 minutes, puis une réussite.", attack: false, list: [...every(3, 1, () => "awa", "poste"), { at: 3, who: "awa", from: "poste", ok: true }] },
  { name: "Un acharné", text: "12 échecs sur un seul compte en 4 minutes, puis une réussite.", attack: true, list: [...every(12, 1 / 3, () => "idriss", "x"), { at: 4, who: "idriss", from: "x", ok: true }] },
  { name: "Un essai par compte", text: "9 comptes, un échec chacun, une seule adresse. Le dixième s’ouvre.", attack: true, list: [...every(9, 1, (i) => `c${i}`, "y"), { at: 9, who: "c9", from: "y", ok: true }] },
  { name: "Une imprimante oubliée", text: "Un mot de passe expiré : un échec toutes les 5 minutes, pendant 2 heures.", attack: false, list: every(24, 5, () => "imprimante", "impr") },
  { name: "Lundi matin", text: "6 collègues se trompent une fois, puis réussissent. Même adresse, celle du bureau.", attack: false, list: [0, 1, 2, 3, 4, 5].flatMap((i) => [{ at: i, who: `l${i}`, from: "bureau" }, { at: i + 0.5, who: `l${i}`, from: "bureau", ok: true }]) },
  { name: "Un patient", text: "8 échecs sur un compte, un toutes les 10 minutes, puis une réussite.", attack: true, list: [...every(8, 10, () => "sena", "z"), { at: 75, who: "sena", from: "z", ok: true }] },
];

/** Does any window of `span` minutes hold `least` failures of the same key, ended by a success when asked? */
function fires(list: Try[], key: Key, least: number, span: number, success: boolean) {
  return list.some((end) => Boolean(end.ok) === success && list.filter((t) => !t.ok && t[key] === end[key] && t.at <= end.at && t.at > end.at - span).length >= least);
}

function Correlation() {
  const [least, setLeast] = useState(5);
  const [span, setSpan] = useState<5 | 15 | 120>(5);
  const [key, setKey] = useState<Key>("who");
  const [success, setSuccess] = useState(false);
  const seen = STORIES.map((s) => fires(s.list, key, least, span, success));
  const caught = STORIES.filter((s, i) => s.attack && seen[i]).length, noise = STORIES.filter((s, i) => !s.attack && seen[i]).length;
  const missed = STORIES.find((s, i) => s.attack && !seen[i]), wrong = STORIES.find((s, i) => !s.attack && seen[i]);
  return (
    <Box note="Six histoires inventées. Une croix : un échec. Un rond : une réussite. Chaque ligne couvre deux heures.">
      <Slider label="Nombre d’échecs" value={least} show={`${least} ou plus`} min={2} max={15} onChange={setLeast} />
      <Choice<5 | 15 | 120> label="Dans une fenêtre de" options={[{ id: 5, name: "5 min" }, { id: 15, name: "15 min" }, { id: 120, name: "2 heures" }]} value={span} onChange={setSpan} />
      <Choice<Key> label="Regroupés par" options={[{ id: "who", name: "Compte" }, { id: "from", name: "Adresse" }]} value={key} onChange={setKey} />
      <Check label="Seulement si une réussite suit" checked={success} onChange={setSuccess} />
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: 8 }}>
        {STORIES.map((s, i) => (
          <li key={s.name} style={{ background: WHITE, border: `1.5px solid ${seen[i] ? CORAL : STEEL}`, borderRadius: 8, padding: "8px 10px", lineHeight: 1.3 }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{s.name}</b><Tag tone={seen[i] === s.attack ? "ok" : s.attack ? "bad" : "warn"}>{seen[i] ? (s.attack ? "Attaque vue" : "Fausse alerte") : s.attack ? "Attaque manquée" : "Silence justifié"}</Tag></span>
            <svg viewBox="0 0 260 18" aria-hidden style={{ width: "100%", height: "auto", display: "block", margin: "4px 0" }}>
              <path d="M4 9 H256" stroke={STEEL} strokeWidth="2" />
              {s.list.map((t) => { const x = 6 + t.at * 2.05; return t.ok ? <circle key={`${t.who}${t.at}`} cx={x} cy="9" r="4" fill={WHITE} stroke={GREEN} strokeWidth="2.5" /> : <path key={`${t.who}${t.at}`} d={`M${x - 2.5} 6.5 l5 5 m0 -5 l-5 5`} stroke={RED} strokeWidth="1.6" />; })}
            </svg>
            <small>{s.text}</small>
          </li>
        ))}
      </ul>
      <Read title={`${caught} attaque${caught > 1 ? "s" : ""} sur 3, ${noise ? some(noise, "fausse alerte", "fausses alertes") : "aucune fausse alerte"}.`} tone={caught === 3 && noise === 0 ? undefined : caught === 0 ? "bad" : "warn"}>
        {caught === 3 && noise === 0 ? "Bien réglé, pour ces six histoires. Mais l’alerte part une fois l’intrus entré. Et s’il change d’adresse à chaque essai, il passe."
          : missed?.name === "Un essai par compte" && key === "who" ? "Chaque compte n’a qu’un échec : groupée par compte, la pulvérisation ne se voit pas. Essayez par adresse."
          : missed?.name === "Un patient" && span < 120 ? "Le patient attend plus longtemps que votre fenêtre. L’élargir le montre, et ramasse aussi plus de bruit."
          : missed ? "Votre seuil est plus haut que ce que fait cet attaquant. En le baissant, regardez aussi les fausses alertes."
          : wrong?.name === "Une imprimante oubliée" ? "Un compte oublié sonne comme une attaque. Exiger une réussite l’écarte. Corriger son mot de passe vaut encore mieux."
          : "Toutes les attaques sont vues, avec du bruit autour. Montez le seuil d’un cran à la fois."}
      </Read>
    </Box>
  );
}

/* Five ways out, six controls. */

type Out = { state: "ok" | "warn" | "bad"; why: string };

function Sorties() {
  const [closed, setClosed] = useState(false);
  const [resolver, setResolver] = useState(false);
  const [proxy, setProxy] = useState(false);
  const [flows, setFlows] = useState(false);
  const [tenant, setTenant] = useState(false);
  const [usb, setUsb] = useState(false);
  const [sealed, setSealed] = useState(false);
  const outs: (Out & { name: string })[] = [
    { name: "Connexion directe, port rare", ...(closed ? { state: "ok" as const, why: "Ce port n’est ouvert vers personne." } : flows ? { state: "warn" as const, why: "Destination neuve et gros volume : l’alerte part, les données aussi." } : { state: "bad" as const, why: "Tout ce qui sort est permis, et personne ne regarde." }) },
    { name: "HTTPS vers un site inconnu", ...(proxy && !sealed ? { state: "ok" as const, why: "Le proxy ouvre l’échange et reconnaît des dossiers." } : proxy ? { state: "warn" as const, why: "Le proxy ne peut pas lire le fichier, mais il voit un envoi illisible vers un site jamais visité." } : flows ? { state: "warn" as const, why: "Le contenu est caché. L’adresse, le volume et le rythme se voient." } : { state: "bad" as const, why: closed ? "Le web reste ouvert à tous : il passe par là." : "Il se mêle au trafic web ordinaire." }) },
    { name: "Noms DNS", ...(resolver ? { state: "ok" as const, why: "Des milliers de noms longs sous un même domaine : cela se remarque, et le résolveur cesse d’y répondre." } : flows ? { state: "warn" as const, why: "Un poste pose beaucoup trop de questions. Le flux ne dit pas lesquelles." } : { state: "bad" as const, why: closed ? "Le résolveur de la maison transmet lui-même les questions." : "Personne ne lit les questions DNS." }) },
    { name: "Stockage en ligne autorisé, compte personnel", ...(proxy && tenant ? { state: "ok" as const, why: "Le proxy indique au service les seuls comptes permis. Il faut que ce service prenne en charge cette restriction." } : proxy && !sealed ? { state: "ok" as const, why: "Le proxy reconnaît des dossiers dans l’envoi." } : { state: "bad" as const, why: proxy ? "Site permis, fichier illisible : rien ne distingue cet envoi d’un autre." : tenant ? "Dans ce montage, c’est le proxy qui applique cette restriction. Sans déchiffrement, elle reste sans effet." : "Le site est permis. Le compte utilisé ne se voit pas." }) },
    { name: "Clé USB", ...(usb ? { state: "ok" as const, why: "Le poste n’écrit que sur des supports approuvés." } : { state: "bad" as const, why: "Aucun contrôle du réseau ne la voit." }) },
  ];
  const open = outs.filter((o) => o.state === "bad").length, watched = outs.filter((o) => o.state === "warn").length;
  return (
    <Box note="Modèle simplifié. Une photo de l’écran, prise au téléphone, échapperait à tous ces contrôles.">
      <div role="group" aria-label="Contrôles à poser" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: "2px 16px" }}>
        <Check label="Sortie fermée par défaut (le web reste ouvert)" checked={closed} onChange={setClosed} />
        <Check label="Un seul résolveur DNS, surveillé" checked={resolver} onChange={setResolver} />
        <Check label="Proxy qui déchiffre et reconnaît le contenu (DLP)" checked={proxy} onChange={setProxy} />
        <Check label="Suivi des flux : destination, volume, rythme" checked={flows} onChange={setFlows} />
        <Check label="Stockage en ligne : comptes de l’entreprise seuls, si le service le permet" checked={tenant} onChange={setTenant} />
        <Check label="Ports USB limités aux supports approuvés" checked={usb} onChange={setUsb} />
      </div>
      <Check label="L’intrus chiffre le fichier avant de l’envoyer" checked={sealed} onChange={setSealed} />
      <ul style={{ display: "grid", gap: 6 }} aria-live="polite">
        {outs.map((o) => (
          <li key={o.name} style={{ background: WHITE, border: `1.5px solid ${STEEL}`, borderLeft: `7px solid ${o.state === "ok" ? GREEN : o.state === "warn" ? AMBER : CORAL}`, borderRadius: 8, padding: "7px 10px", lineHeight: 1.3 }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{o.name}</b><Tag tone={o.state}>{o.state === "ok" ? "Arrêté" : o.state === "warn" ? "Vu, pas arrêté" : "Passe sans bruit"}</Tag></span>
            <small>{o.why}</small>
          </li>
        ))}
      </ul>
      <Read title={open === 5 ? "Cinq sorties, aucun regard." : open ? `${some(open, "sortie")} encore ${open > 1 ? "invisibles" : "invisible"}.` : watched ? "Tout se voit, tout n’est pas arrêté." : "Ces cinq sorties sont tenues."} tone={open > 2 ? "bad" : open || watched ? "warn" : undefined}>
        {open === 0 && watched === 0 ? "Il a fallu plusieurs contrôles, chacun pour un chemin. Aucun produit ne les remplace tous."
          : open === 1 && !usb ? "Il reste la clé USB. Aucun contrôle du réseau ne la voit : il faut agir sur le poste."
          : open === 0 && sealed ? "Le fichier chiffré part encore vers un site inconnu, mais cela se voit. Il faut quelqu’un pour réagir vite, ou une règle qui ferme les sites jamais visités."
          : sealed && proxy && !tenant ? "Chiffré avant l’envoi, le fichier rend la reconnaissance du contenu aveugle. Il faut juger la destination et le compte."
          : closed && open > 0 ? "Fermer les ports rares ne suffit pas : l’intrus emprunte ce que vous laissez ouvert à tout le monde."
          : "Ajoutez un contrôle, et regardez quel chemin il ferme. Puis demandez-vous par où vous passeriez."}
      </Read>
    </Box>
  );
}

/* The pyramid of pain: what still works when the same people come back. */

const LEVELS = [
  { id: "ttp", name: "Façons de faire (TTP)", pain: "très dur à changer", work: 8 },
  { id: "tool", name: "Outils", pain: "un vrai défi", work: 5 },
  { id: "trace", name: "Traces sur le poste et le réseau", pain: "agaçant", work: 3 },
  { id: "domain", name: "Noms de domaine", pain: "simple", work: 1 },
  { id: "ip", name: "Adresses IP", pain: "facile", work: 1 },
  { id: "hash", name: "Empreintes de fichiers", pain: "immédiat", work: 1 },
];
const RETURNS = [
  { name: "Le même fichier, au même endroit", same: ["ttp", "tool", "trace", "domain", "ip", "hash"] },
  { name: "Le fichier est recompilé", same: ["ttp", "tool", "trace", "domain", "ip"] },
  { name: "Il loue aussi d’autres serveurs", same: ["ttp", "tool", "trace", "domain"] },
  { name: "Nouveau domaine, traces modifiées", same: ["ttp", "tool"] },
  { name: "Il change d’outil", same: ["ttp"] },
  { name: "Il change aussi de méthode", same: [] as string[] },
];

function Pyramide() {
  const [on, setOn] = useState<string[]>(["hash", "ip"]);
  const flip = (id: string) => setOn(on.includes(id) ? on.filter((o) => o !== id) : [...on, id]);
  const hits = RETURNS.map((r) => LEVELS.filter((l) => on.includes(l.id) && r.same.includes(l.id)).map((l) => l.id));
  const count = hits.filter((h) => h.length).length, work = LEVELS.reduce((s, l) => s + (on.includes(l.id) ? l.work : 0), 0);
  return (
    <Box note="D’après la pyramide de la douleur de David Bianco. L’ordre des retours et l’effort sont simplifiés pour l’exemple.">
      <p className="at-hint">Que surveillez-vous ? Touchez les étages.</p>
      <div role="group" aria-label="Étages surveillés" style={{ display: "grid", gap: 4, justifyItems: "center" }}>
        {LEVELS.map((l, i) => { const active = on.includes(l.id); return (
          <button key={l.id} type="button" aria-pressed={active} onClick={() => flip(l.id)} style={{ width: `${70 + i * 6}%`, minHeight: 44, borderRadius: 6, padding: "4px 8px", background: active ? DEEP : PALE, color: active ? WHITE : INK, border: `1.5px solid ${active ? DEEP : STEEL}`, lineHeight: 1.2, cursor: "pointer" }}>
            <b>{active ? "✓ " : ""}{l.name}</b><small style={{ display: "block", color: "inherit" }}>pour lui : {l.pain}</small>
          </button>
        ); })}
      </div>
      <p className="at-hint">Il revient six fois. <span>Votre effort : {work} sur 19</span></p>
      <ol style={{ display: "grid", gap: 4 }} aria-live="polite">
        {RETURNS.map((r, i) => (
          <li key={r.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", borderBottom: `1px solid ${STEEL}`, padding: "5px 2px" }}>
            <span>{i + 1}. {r.name}</span><Tag tone={hits[i].length ? "ok" : "bad"}>{hits[i].length ? "Repéré" : "Passé"}</Tag>
          </li>
        ))}
      </ol>
      <Read title={`Repéré ${count} fois sur 6.`} tone={count < 3 ? "bad" : count < 5 ? "warn" : undefined}>
        {on.length === 0 ? "Sans détection, même le premier retour passe."
          : on.includes("ttp") ? "Sa façon de faire le trahit jusqu’au cinquième retour. Elle demande plus de travail, et un administrateur utilise parfois les mêmes gestes : il faut trier. S’il change de méthode, tout recommence."
          : on.includes("tool") ? "Reconnaître l’outil tient longtemps. Il lui reste à en changer, ce qui lui coûte du temps et de l’argent."
          : count >= 3 ? "Il a dû louer, acheter, nettoyer. Ce n’est pas rien, mais cela se refait en quelques heures."
          : "Vite posées, vite dépassées. Ces listes gardent un intérêt : elles arrêtent, à bas prix, ceux qui ne changent rien."}
      </Read>
    </Box>
  );
}

/* A learned habit, and how to stretch it. */

type Life = "pic" | "lente" | "poste";
type Habit = "fixe" | "figee" | "glissante";
const WOBBLE = [-8, 5, -3, 10, 2, -6, 8, -10, 4, -2];
const DAYS = 50, LEARN = 20, CEILING = 150;
const LIVES: { id: Life; name: string; since: number; attack: boolean }[] = [{ id: "pic", name: "Un pic d’un jour", since: 35, attack: true }, { id: "lente", name: "Une montée lente", since: 21, attack: true }, { id: "poste", name: "Un nouveau poste", since: 26, attack: false }];
const usual = (day: number) => 40 + WOBBLE[(day - 1) % 10];
const opened = (life: Life, day: number) => Math.round(life === "pic" ? (day === 35 ? 260 : usual(day)) : life === "lente" ? (day > LEARN ? 40 * 1.05 ** (day - LEARN) + WOBBLE[(day - 1) % 10] : usual(day)) : day >= 26 ? usual(day) + 50 : usual(day));

function limitOf(list: number[], day: number, habit: Habit, k: number) {
  if (habit === "fixe") return CEILING;
  const past = habit === "figee" ? list.slice(0, LEARN) : list.slice(day - 1 - LEARN, day - 1);
  const mean = past.reduce((s, v) => s + v, 0) / past.length;
  return mean + k * Math.sqrt(past.reduce((s, v) => s + (v - mean) ** 2, 0) / past.length);
}

function Reference() {
  const [life, setLife] = useState<Life>("lente");
  const [habit, setHabit] = useState<Habit>("glissante");
  const [k, setK] = useState(3);
  const now = LIVES.find((l) => l.id === life)!;
  const list = Array.from({ length: DAYS }, (_, i) => opened(life, i + 1));
  const limits = list.map((_, i) => (i < LEARN ? null : limitOf(list, i + 1, habit, k)));
  const alerts = list.map((v, i) => { const l = limits[i]; return l !== null && v > l; });
  const total = alerts.filter(Boolean).length;
  const first = alerts.findIndex((a, i) => a && i + 1 >= now.since) + 1;
  const before = list.reduce((s, v, i) => s + (i + 1 >= now.since && (first === 0 || i + 1 < first) ? v - usual(i + 1) : 0), 0);
  const x = (day: number) => 26 + (day - 1) * 6, y = (v: number) => 150 - Math.min(v, 280) * 0.5;
  return (
    <Box note="Cinquante jours inventés. Les vingt premiers servent à apprendre l’habitude : 40 dossiers par jour en moyenne.">
      <Choice<Life> label="Ce qui arrive" options={LIVES} value={life} onChange={setLife} />
      <Choice<Habit> label="La limite vient" options={[{ id: "fixe", name: "D’un plafond : 150" }, { id: "figee", name: "Des 20 premiers jours" }, { id: "glissante", name: "Des 20 derniers jours" }]} value={habit} onChange={setHabit} />
      {habit !== "fixe" && <Slider label="Tolérance" value={k} show={`${num(k, 1)} écarts-types`} min={2} max={5} step={0.5} onChange={setK} />}
      <svg viewBox="0 0 330 172" role="img" aria-label={`Dossiers ouverts par jour pendant cinquante jours. ${total ? some(total, "jour") + " en alerte" : "Aucune alerte"}.`} style={{ width: "100%", maxWidth: 560, height: "auto" }}>
        <rect x="26" y="10" width={LEARN * 6 - 3} height="140" fill={PALE} /><text x="84" y="24" textAnchor="middle" fontSize="13" fill={INK}>apprentissage</text>
        {[0, 100, 200].map((v) => <g key={v}><path d={`M26 ${y(v)} H324`} stroke={STEEL} strokeWidth="1" /><text x="24" y={y(v) + 4} textAnchor="end" fontSize="13" fill={INK}>{v}</text></g>)}
        {list.map((v, i) => <rect key={i} x={x(i + 1) - 2} y={y(v)} width="4" height={150 - y(v)} fill={alerts[i] ? CORAL : i + 1 >= now.since && life !== "pic" ? "#5d86ab" : GREEN} />)}
        <path d={limits.map((l, i) => (l === null ? "" : `${i === LEARN ? "M" : "L"}${x(i + 1)} ${y(l)}`)).join(" ")} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 3" />
        {alerts.map((a, i) => (a ? <path key={i} d={`M${x(i + 1)} ${y(list[i]) - 11} l4 7 h-8z`} fill={RED} /> : null))}
        {[1, 10, 20, 30, 40, 50].map((d) => <text key={d} x={x(d)} y="168" textAnchor="middle" fontSize="13" fill={INK}>{d}</text>)}
      </svg>
      <p className="at-hint">Trait pointillé : la limite. Triangle : une alerte. <span>{total ? `${some(total, "alerte")}` : "Aucune alerte"}</span></p>
      {!now.attack ? (
        <Read title={total === 0 ? "Aucune alerte, et c’est juste." : `${some(total, "fausse alerte", "fausses alertes")}.`} tone={total > 5 ? "bad" : total ? "warn" : undefined}>{total === 0 ? "Awa a changé de fonction : elle ouvre plus de dossiers, et c’est normal. Un plafond haut ne s’en émeut pas." : habit === "glissante" ? "Awa a changé de fonction. La référence s’étonne au début, puis apprend. C’est sa force, et c’est aussi sa faiblesse devant une montée lente." : "Awa a changé de fonction, et la référence figée ne l’apprendra jamais. Il faut quelqu’un pour valider la nouvelle habitude."}</Read>
      ) : first === 0 ? (
        <Read title="L’attaque n’est jamais vue." tone="bad">{`${some(before, "dossier")} de trop en trente jours. Chaque jour ressemble à la veille, et la limite monte avec le voleur.`}</Read>
      ) : (
        <Read title={life === "pic" ? "Vu le jour même." : `Première alerte au jour ${first}.`} tone={before > 200 ? "warn" : undefined}>{life === "pic" ? "Un écart brutal est le cas facile : les trois limites le voient. Essayez maintenant la montée lente." : `${some(before, "dossier")} de trop étaient déjà partis. ${habit === "fixe" ? "Le plafond finit par sonner, tard." : habit === "figee" ? "La référence figée ne suit pas le voleur : la hausse se voit tôt." : "Avec une tolérance plus large, la limite glissante aurait tout suivi sans rien dire."}`}</Read>
      )}
    </Box>
  );
}

/* Base rate: why a good detector still cries wolf. */

function TauxDeBase() {
  const [attacks, setAttacks] = useState<100 | 1000 | 10000>(100);
  const [normal, setNormal] = useState<1000000 | 10000>(1000000);
  const [power, setPower] = useState(99);
  const [slip, setSlip] = useState<500 | 100 | 10 | 1>(100);
  const tp = (attacks * power) / 100, fn = attacks - tp, fp = (normal * slip) / 10000, tn = normal - fp;
  const alarms = tp + fp, worth = (100 * tp) / alarms, dots = Math.min(99, Math.round(worth)), hours = (alarms * 5) / 60;
  const share = worth < 10 || worth > 99 ? num(worth, 2) : num(worth, 1);
  const about = dots === 0 ? "moins d’une" : worth >= 99.5 ? "plus de 99" : `environ ${dots}`;
  const cells = [
    { name: "Vrais positifs", note: "attaque, alerte", value: tp, bg: SOFT, ink: DEEP },
    { name: "Faux positifs", note: "rien, mais alerte", value: fp, bg: SAND, ink: "#6b4a00" },
    { name: "Faux négatifs", note: "attaque, silence", value: fn, bg: PINK, ink: RED },
    { name: "Vrais négatifs", note: "rien, silence", value: tn, bg: PALE, ink: INK },
  ];
  return (
    <Box note="Calcul exact sur des chiffres choisis pour l’exemple. Une alerte lue en 5 minutes.">
      <Slider label="Attaques reconnues (le rappel, recall)" value={power} show={`${power} %`} min={50} max={100} onChange={setPower} />
      <Choice<500 | 100 | 10 | 1> label="Trafic normal signalé à tort" options={[{ id: 500, name: "5 %" }, { id: 100, name: "1 %" }, { id: 10, name: "0,1 %" }, { id: 1, name: "0,01 %" }]} value={slip} onChange={setSlip} />
      <Choice<100 | 1000 | 10000> label="Attaques dans la journée" options={[{ id: 100, name: "100" }, { id: 1000, name: num(1000) }, { id: 10000, name: num(10000) }]} value={attacks} onChange={setAttacks} />
      <Choice<1000000 | 10000> label="Événements normaux observés" options={[{ id: 1000000, name: `Tout le réseau : ${num(1000000)}` }, { id: 10000, name: `Un réseau réservé : ${num(10000)}` }]} value={normal} onChange={setNormal} />
      <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {cells.map((c) => <div key={c.name} style={{ background: c.bg, borderRadius: 8, padding: "8px 10px" }}><dt style={{ color: c.ink, lineHeight: 1.25 }}><b>{c.name}</b><small style={{ display: "block", color: c.ink }}>{c.note}</small></dt><dd style={{ fontSize: "1.25rem", fontWeight: 800, color: c.ink }}>{num(c.value)}</dd></div>)}
      </dl>
      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <svg viewBox="0 0 164 84" role="img" aria-label={`Sur 100 alertes, ${about} vraie${dots > 1 ? "s" : ""}`} style={{ width: 230, maxWidth: "100%", height: "auto" }}>
          {Array.from({ length: 100 }, (_, i) => { const cx = 6 + (i % 20) * 8, cy = 10 + Math.floor(i / 20) * 16; return i < dots ? <path key={i} d={`M${cx} ${cy - 6} l3.8 9 h-7.6z`} fill={RED} /> : <circle key={i} cx={cx} cy={cy} r="2.6" fill="none" stroke="#7b8a95" strokeWidth="1.3" />; })}
        </svg>
        <p style={{ flex: "1 1 200px", lineHeight: 1.4 }}>Sur 100 alertes, <b>{about}</b> {dots > 1 ? "sont vraies" : "est vraie"} (triangles).<br />{num(tp)} ÷ ({num(tp)} + {num(fp)}) = <b>{share} %</b> : c’est la précision.</p>
      </div>
      <Bars items={[{ name: "Alertes à lire", note: `${num(alarms)} par jour`, value: (100 * hours) / 24, show: hours < 48 ? `${num(hours, 1)} h` : `${num(hours)} h, soit ${num(Math.ceil(hours / 8))} personnes à 8 h par jour`, tone: hours > 100 ? "bad" : hours > 24 ? "warn" : undefined }]} />
      <Read title={worth < 10 ? "Presque toutes les alertes sont fausses." : worth < 50 ? "Plus d’une alerte sur deux est fausse." : worth < 90 ? "Au moins une alerte sur deux est vraie." : "Au moins neuf alertes sur dix sont vraies."} tone={worth < 10 ? "bad" : worth < 50 ? "warn" : undefined}>
        {worth < 10 ? "Les attaques sont rares face au trafic normal : ce déséquilibre noie les vraies alertes. En reconnaître plus aide un peu. Signaler moins de trafic normal à tort aide beaucoup plus."
          : normal === 10000 ? "Même détecteur, autre endroit. Là où peu de trafic normal passe, une alerte pèse bien plus lourd."
          : attacks > 100 ? "Quand les attaques sont fréquentes, la même alerte devient plus crédible. Le détecteur, lui, n’a pas changé."
          : "Moins de fausses alertes : c’est ce réglage qui compte le plus quand les attaques sont rares."}
        {fn > 0 ? ` ${some(fn, "attaque")} ${fn > 1 ? "restent" : "reste"} sans alerte : personne ne ${fn > 1 ? "les" : "la"} cherche.` : " Aucun faux négatif ici, ce qui n’arrive guère en vrai."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { horloge: Horloge, correlation: Correlation, sorties: Sorties, pyramide: Pyramide, reference: Reference, "taux-de-base": TauxDeBase };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
