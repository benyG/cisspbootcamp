"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider, Sorter } from "./kit";

const stroke = { fill: "none", stroke: INK, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const PINK = "#fbe6df", CREAM = "#fdeec8";
type Tone = "ok" | "warn" | "bad" | "off";
const FILL: Record<Tone, string> = { ok: SOFT, warn: CREAM, bad: PINK, off: "#eef2f4" };

/** One line of a list of cases: what it is, and what becomes of it, in words. */
function Line({ name, verdict, tone }: { name: string; verdict: string; tone: Tone }) {
  return (
    <li style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", background: FILL[tone], borderRadius: 10, padding: "9px 12px", lineHeight: 1.25 }}>
      <span>{name}</span><b style={{ textAlign: "right", maxWidth: 112, fontSize: ".9rem" }}>{verdict}</b>
    </li>
  );
}
const list = { display: "grid", gap: 6 } as const;

/* ---------- How long do we keep it? ---------- */

const PAPERS = [
  { id: "compta", name: "Pièce comptable", from: "la clôture", active: 2, due: 10, max: 14, unit: ["an", "ans"], why: "Le code de commerce demande dix ans à partir de la clôture de l’exercice." },
  { id: "cv", name: "Candidature non retenue", from: "le dernier contact", active: 24, due: 24, max: 36, unit: ["mois", "mois"], why: "La CNIL retient deux ans au plus après le dernier contact, moins si la personne demande l’effacement." },
  { id: "video", name: "Images de caméra", from: "l’enregistrement", active: 14, due: 14, max: 21, unit: ["jour", "jours"], why: "La mutuelle a choisi quatorze jours : assez pour constater un incident." },
];

function Retention() {
  const [id, setId] = useState("compta");
  const [age, setAge] = useState(11);
  const [hold, setHold] = useState(false);
  const [auto, setAuto] = useState(false);
  const p = PAPERS.find((x) => x.id === id) ?? PAPERS[0];
  const span = (n: number) => `${n} ${n > 1 ? p.unit[1] : p.unit[0]}`;
  const at = (n: number) => 12 + (n / p.max) * 306;
  const late = age > p.due;
  const place = !late ? (age <= p.active ? "active" : "archive") : hold ? "hold" : auto ? "gone" : "late";
  const say: Record<string, { title: string; text: string; tone?: "bad" | "warn" }> = {
    active: { title: "Base active", text: `Le service s’en sert. L’accès est ouvert à ceux qui en ont besoin pour leur travail.${p.active === p.due ? ` ${p.why}` : ""}` },
    archive: { title: "Archive intermédiaire", text: `Plus personne ne s’en sert au quotidien, mais il faut le garder. À part, avec un accès sur demande. ${p.why}` },
    hold: { title: "Gelé", text: "La date est passée, mais un litige est en cours. Détruire maintenant ferait disparaître une preuve. On garde, dans ce périmètre seulement.", tone: "warn" },
    gone: { title: "Détruit", text: "Échéance atteinte, aucun gel : le dossier est détruit avec ses copies. Le registre garde la preuve de destruction, pas le contenu." },
    late: { title: "Gardé trop longtemps", text: "Personne n’a rien décidé, donc tout reste. En cas de fuite, ce dossier inutile en fera partie. Et un juge pourrait encore le demander.", tone: "bad" },
  };
  const now = say[place], ready = hold && !late;
  return (
    <Box note="Durées d’exemple pour la France. Chaque durée se vérifie avec un juriste.">
      <Choice label="Le dossier" options={PAPERS.map(({ id: i, name }) => ({ id: i, name }))} value={id} onChange={(v) => { const q = PAPERS.find((x) => x.id === v) ?? PAPERS[0]; setId(v); setAge(q.due + 1); }} />
      <Slider label={`Temps écoulé depuis ${p.from}`} value={age} show={span(age)} min={0} max={p.max} onChange={setAge} />
      <svg viewBox="0 0 330 104" style={{ maxWidth: 520, justifySelf: "center" }} role="img" aria-label={`Frise. Échéance à ${span(p.due)}. Aujourd’hui : ${span(age)}. État : ${now.title}.`}>
        <rect x="12" y="44" width={at(p.active) - 12} height="24" fill={BRIGHT} /><rect x={at(p.active)} y="44" width={at(p.due) - at(p.active)} height="24" fill={AMBER} />
        <rect x={at(p.due)} y="44" width={318 - at(p.due)} height="24" fill={hold ? CREAM : auto ? WHITE : CORAL} /><rect x="12" y="44" width="306" height="24" rx="3" fill="none" stroke={INK} strokeWidth="2" />
        {hold && <path d={`M${at(p.due) + 6} 62 l12 -12 M${at(p.due) + 24} 62 l12 -12 M${at(p.due) + 42} 62 l12 -12`} {...stroke} />}
        <path d={`M${at(p.due)} 38 v36`} stroke={INK} strokeWidth="4" />
        <text x="12" y="90" fontSize="13" fontWeight="700" fill={INK}>{p.active === p.due ? "Usage" : "Active"}</text>
        {p.active !== p.due && <text x={(at(p.active) + at(p.due)) / 2} y="90" fontSize="13" fontWeight="700" textAnchor="middle" fill={INK}>Archive</text>}
        <text x={at(p.due)} y="90" fontSize="13" fontWeight="700" textAnchor="middle" fill={INK}>{span(p.due)}</text>
        <g style={{ transform: `translateX(${at(age)}px)`, transition: "transform .3s ease" }}>
          {place === "gone" ? <path d="M-10 8 v16 M-4 8 v20 M2 8 v15 M8 8 v19" {...stroke} stroke={INK2} strokeWidth="3" /> : <><path d="M-13 6 h9 l3 4 h14 v17 h-26z" fill={place === "late" ? CORAL : AMBER} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />{place === "hold" && <><rect x="-5" y="16" width="10" height="8" rx="1.5" fill={INK} /><path d="M-3 16 v-2 a3 3 0 0 1 6 0 v2" fill="none" stroke={INK} strokeWidth="2" /></>}</>}
          <path d="M-5 32 h10 l-5 8z" fill={INK} />
        </g>
      </svg>
      <div style={{ marginTop: -10 }}>
        <Check label="Un litige est en cours : gel juridique" checked={hold} onChange={setHold} />
        <Check label="Le calendrier est appliqué à l’échéance" checked={auto} onChange={setAuto} />
      </div>
      <Read title={now.title} tone={now.tone}>{now.text}{ready && " Le gel est déjà posé : si l’échéance arrive pendant le litige, rien ne partira."}</Read>
    </Box>
  );
}

/* ---------- Clear, purge or destroy? The decision flow of NIST SP 800-88 Rev. 2 ---------- */

type Media = "hdd" | "ssd" | "papier";
const LEVELS = ["Clear", "Purge", "Destroy"];
const VERBS = ["Effacer", "Purger", "Détruire"];

function Sanitize() {
  const [media, setMedia] = useState<Media>("ssd");
  const [level, setLevel] = useState(2);
  const [fate, setFate] = useState<"ici" | "dehors" | "fin">("dehors");
  const [sealed, setSealed] = useState(false);
  const pick = media === "papier" || fate === "fin" ? 2 : fate === "ici" ? (level === 3 ? 1 : 0) : level === 3 ? 2 : 1;
  const how = media === "papier"
    ? (level === 1 ? "Broyer suffit pour une donnée peu sensible." : "Broyer très fin, réduire en pâte ou incinérer. Un broyeur à bandes laisse des morceaux qui se recollent.")
    : pick === 0
      ? (media === "hdd" ? "Réécrire tout le disque, une fois." : "Réécrire tout l’espace visible. Des restes peuvent subsister dans les réserves du SSD : à ce niveau, on l’accepte.")
      : pick === 1
        ? (sealed ? "Effacer la clé par la commande interne du disque, avec toutes ses copies. Le contenu chiffré devient illisible." : media === "hdd" ? "Commande interne de réécriture. Un démagnétiseur assez puissant convient aussi, mais le disque n’y survit en général pas." : "Commande interne d’effacement des blocs. Elle atteint aussi les réserves, que l’ordinateur ne voit pas.")
        : level === 1 ? "Broyer reste admis pour une donnée peu sensible."
          : media === "hdd" ? "Démagnétiser, puis incinérer ou fondre. Un trou de perceuse peut laisser le reste du plateau lisible." : "Incinérer ou fondre. Le démagnétiseur n’a aucun effet sur la mémoire flash.";
  const why = media === "papier" ? "Quand il ne sert plus, le papier n’a qu’un niveau possible : on ne peut pas le réécrire."
    : fate === "fin" ? "Personne ne le réutilisera : autant qu’il n’existe plus."
      : pick === 2 ? "Donnée très sensible et support qui sort : on ne laisse rien à examiner."
        : pick === 1 ? (fate === "ici" ? "Il reste dans la maison, mais la donnée est très sensible." : "Il sort de votre contrôle : quelqu’un pourra l’examiner tranquillement.")
          : "Il reste dans la maison, et la donnée ne justifie pas plus.";
  return (
    <Box note="D’après l’arbre de décision du NIST SP 800-88 Rev. 2. Votre politique peut demander plus.">
      <Choice label="Le support" options={[{ id: "hdd", name: "Disque dur" }, { id: "ssd", name: "SSD" }, { id: "papier", name: "Papier" }]} value={media} onChange={(v) => setMedia(v as Media)} />
      <Choice label="La donnée" options={[{ id: 1, name: "Peu sensible" }, { id: 2, name: "Sensible" }, { id: 3, name: "Très sensible" }]} value={level} onChange={(v) => setLevel(Number(v))} />
      {media !== "papier" && <Choice label="Et après ?" options={[{ id: "ici", name: "Il change de bureau" }, { id: "dehors", name: "Il est vendu ou rendu" }, { id: "fin", name: "Il ne resservira pas" }]} value={fate} onChange={(v) => setFate(v as "ici" | "dehors" | "fin")} />}
      {media !== "papier" && <div style={{ marginTop: -10 }}><Check label="Chiffré dès le premier jour, clé maîtrisée" checked={sealed} onChange={setSealed} /></div>}
      <svg viewBox="0 0 330 112" style={{ maxWidth: 520, justifySelf: "center" }} role="img" aria-label={`Niveau à choisir : ${LEVELS[pick]}, ${VERBS[pick].toLowerCase()}.`}>
        {LEVELS.map((name, i) => {
          const on = i === pick, x = 4 + i * 109;
          return (
            <g key={name} opacity={on ? 1 : 0.45}>
              <rect x={x} y="4" width="104" height="104" rx="10" fill={on ? SOFT : PALE} stroke={INK} strokeWidth={on ? 3.5 : 1.5} />
              <g transform={`translate(${x + 52} 58)`}>
                {i === 0 && <><rect x="-22" y="-34" width="44" height="30" rx="3" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M-15 -25 h12 M-15 -17 h7" stroke={STEEL} strokeWidth="4" strokeLinecap="round" /><path d="M2 -12 l14 -14" stroke={CORAL} strokeWidth="9" strokeLinecap="round" /></>}
                {i === 1 && <><rect x="-22" y="-34" width="44" height="30" rx="3" fill={INK2} stroke={INK} strokeWidth="2.5" />{[-14, -4, 6].map((d) => <rect key={d} x={d} y="-27" width="8" height="16" rx="1.5" fill={WHITE} />)}<path d="M-9 -38 a14 9 0 0 1 18 0 m0 0 l1 -7 m-1 7 l-7 -1" {...stroke} stroke={GREEN} /></>}
                {i === 2 && <><path d="M0 -44 q17 15 13 29 q-3 11 -13 11 q-10 0 -13 -11 q-2 -8 5 -14 q1 6 5 6 q5 -8 3 -21z" fill={CORAL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></>}
              </g>
              <text x={x + 52} y="76" fontSize="15" fontWeight="800" textAnchor="middle" fill={INK}>{on ? `✓ ${name}` : name}</text><text x={x + 52} y="95" fontSize="13" textAnchor="middle" fill={INK}>{VERBS[i]}</text>
            </g>
          );
        })}
      </svg>
      <Read title={`${VERBS[pick]} (${LEVELS[pick]})`}>{why} {how}</Read>
    </Box>
  );
}

/* ---------- Tuning a DLP rule ---------- */

const MAILS = [
  { name: "312 dossiers vers une adresse privée", leak: true, count: 312, valid: true, word: true },
  { name: "Un tableau sans titres, vers un partage public", leak: true, count: 90, valid: true, word: false },
  { name: "Un dossier envoyé au mauvais médecin", leak: true, count: 1, valid: true, word: true },
  { name: "La photo d’un écran de dossiers", leak: true, count: 0, valid: false, word: false },
  { name: "Un bon de commande, dix références", leak: false, count: 10, valid: false, word: false },
  { name: "Un numéro de colis", leak: false, count: 1, valid: false, word: false },
  { name: "Un adhérent qui cite son propre numéro", leak: false, count: 1, valid: true, word: true },
  { name: "Une procédure, avec un numéro fictif", leak: false, count: 1, valid: false, word: true },
];

function Dlp() {
  const [min, setMin] = useState(1);
  const [key, setKey] = useState(false);
  const [word, setWord] = useState(false);
  const [mode, setMode] = useState<"observe" | "warn" | "block">("block");
  const rows = MAILS.map((m) => ({ ...m, hit: m.count >= min && (!key || m.valid) && (!word || m.word) }));
  const seen = rows.filter((r) => r.leak && r.hit).length, noise = rows.filter((r) => !r.leak && r.hit).length;
  const own = rows.some((r) => !r.leak && r.hit && r.valid);
  const verdict = (r: (typeof rows)[number]): [string, Tone] => r.leak ? (r.hit ? [mode === "block" ? "Fuite arrêtée" : mode === "warn" ? "Fuite signalée" : "Fuite notée", mode === "observe" ? "warn" : "ok"] : ["Fuite manquée", "bad"]) : r.hit ? [mode === "block" ? "Travail arrêté" : mode === "warn" ? "Averti pour rien" : "Fausse alerte notée", mode === "block" ? "bad" : "warn"] : ["Passe", "off"];
  return (
    <Box note="Huit envois inventés. La photo échappe à tous ces réglages : sans reconnaissance de texte (OCR), il n’y a rien à lire.">
      <Slider label="Réagir à partir de" value={min} show={`${min} numéro${min > 1 ? "s" : ""}`} min={1} max={20} onChange={setMin} />
      <div style={{ marginTop: -14 }}>
        <Check label="Vérifier la clé de contrôle du numéro" checked={key} onChange={setKey} />
        <Check label="Exiger les mots « sécurité sociale » à côté" checked={word} onChange={setWord} />
      </div>
      <Choice label="Quand la règle réagit" options={[{ id: "observe", name: "Noter" }, { id: "warn", name: "Avertir" }, { id: "block", name: "Bloquer" }]} value={mode} onChange={(v) => setMode(v as "observe" | "warn" | "block")} />
      <ul style={list}>{rows.map((r) => { const [v, t] = verdict(r); return <Line key={r.name} name={r.name} verdict={v} tone={t} />; })}</ul>
      <Read title={`${seen} fuite${seen > 1 ? "s" : ""} vue${seen > 1 ? "s" : ""} sur 4, ${noise} fausse${noise > 1 ? "s" : ""} alerte${noise > 1 ? "s" : ""}`} tone={mode === "block" && noise > 1 ? "bad" : seen < 2 || noise > 1 ? "warn" : undefined}>
        {mode === "block" && noise > 1 ? `Vous bloquez ${noise} envois légitimes. Demain, on vous demandera de débrancher l’outil. Notez d’abord, réglez, puis bloquez.`
          : mode === "observe" ? (noise ? "Rien n’est arrêté, et c’est voulu : cette période sert à compter. Changez les réglages et regardez les fausses alertes baisser." : `Rien n’est arrêté, et plus rien ne sonne à tort. Reste à juger les ${4 - seen} fuites manquées : sont-elles acceptables, avant de passer à l’avertissement ?`)
            : noise > 1 ? `${noise} personnes sont averties pour rien. Au bout de quelques jours, plus personne ne lira le message. Ajoutez une condition.`
            : seen < 2 ? "Peu de bruit, mais les fuites passent aussi. Un réglage trop strict donne une fausse tranquillité."
              : word && key ? "Il ne reste que l’adhérent qui envoie son propre numéro. Mais le mot exigé a un prix : un tableau sans titres passe inaperçu."
                : noise && !own ? "Les références du bon de commande ont la forme d’un numéro, sans en avoir la clé. Vérifier la clé de contrôle les écarterait."
                : noise ? "Il reste un cas que la règle ne sait pas juger : la personne a le droit d’envoyer son propre numéro. Avertir convient mieux que bloquer."
                  : "Aucun envoi légitime n’est touché. Le dossier isolé passe sous le seuil : c’est le prix, et il se décide avec le métier."}
      </Read>
    </Box>
  );
}

/* ---------- One table, five treatments, one curious neighbour ---------- */

type Way = "clair" | "masque" | "jeton" | "pseudo" | "general";
const FOLK = [
  { name: "Rose K.", mask: "R••• •.", token: "tok_9f27", code: "P-10ed", born: "14/03/1988", age: "35-39 ans", town: "Val-Clair", zone: "Nord", ill: "Dos" },
  { name: "Marc T.", mask: "M••• •.", token: "tok_c41b", code: "P-7b02", born: "02/07/1987", age: "35-39 ans", town: "Rive-Haute", zone: "Nord", ill: "Asthme" },
  { name: "Inès L.", mask: "I••• •.", token: "tok_03ae", code: "P-e9f4", born: "21/11/1989", age: "35-39 ans", town: "Val-Clair", zone: "Nord", ill: "Diabète" },
  { name: "Jean B.", mask: "J••• •.", token: "tok_77d0", code: "P-45c1", born: "09/01/1964", age: "60-64 ans", town: "Le Bourg", zone: "Sud", ill: "Cancer" },
  { name: "Lise M.", mask: "L••• •.", token: "tok_5e18", code: "P-b83a", born: "30/08/1965", age: "60-64 ans", town: "Le Bourg", zone: "Sud", ill: "Cancer" },
];
const WAYS: { id: Way; name: string }[] = [{ id: "clair", name: "Original" }, { id: "masque", name: "Masqué" }, { id: "jeton", name: "Jeton" }, { id: "pseudo", name: "Pseudonyme" }, { id: "general", name: "Généralisé" }];

function Masking() {
  const [way, setWay] = useState<Way>("pseudo");
  const [who, setWho] = useState("Rose K.");
  const [trim, setTrim] = useState(false);
  const broad = way === "general";
  const size = (zone: string) => FOLK.filter((f) => f.zone === zone).length;
  const rows = broad && trim ? FOLK.filter((f) => size(f.zone) >= 3) : FOLK;
  const target = FOLK.find((f) => f.name === who) ?? FOLK[0], first = who.split(" ")[0];
  const match = rows.filter((f) => broad ? f.zone === target.zone : f.name === who);
  const ills = new Set(match.map((f) => f.ill));
  const learned = match.length > 0 && ills.size === 1;
  const cell = { padding: "9px 4px", textAlign: "left", borderBottom: `1px solid ${STEEL}` } as const;
  const shown = (f: (typeof FOLK)[number]) => ({ clair: f.name, masque: f.mask, jeton: f.token, pseudo: f.code, general: "retiré" })[way];
  return (
    <Box note="Personnes et communes inventées. En vrai, un groupe de trois serait encore bien petit.">
      <Choice label="Le traitement" options={WAYS} value={way} onChange={(v) => setWay(v as Way)} />
      <Choice label="Un voisin connaît la date de naissance et la commune de" options={[{ id: "Rose K.", name: "Rose" }, { id: "Jean B.", name: "Jean" }]} value={who} onChange={setWho} />
      {broad && <div style={{ marginTop: -10 }}><Check label="Retirer les groupes de moins de trois personnes" checked={trim} onChange={setTrim} /></div>}
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".84rem", lineHeight: 1.2, display: "table" }}>
        <thead><tr>{["Qui", broad ? "Âge" : "Naissance", broad ? "Zone" : "Commune", "Motif"].map((h) => <th key={h} scope="col" style={{ ...cell, borderBottom: `2.5px solid ${INK}` }}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((f) => { const hit = match.includes(f); return (
          <tr key={f.name} style={{ background: hit ? (learned ? PINK : CREAM) : undefined, fontWeight: hit ? 700 : undefined }}>
            <td style={{ ...cell, whiteSpace: "nowrap", boxShadow: hit ? `inset 4px 0 0 ${INK}` : undefined, paddingLeft: 9 }}>{shown(f)}</td><td style={{ ...cell, whiteSpace: "nowrap" }}>{broad ? f.age : f.born}</td><td style={cell}>{broad ? f.zone : f.town}</td><td style={cell}>{f.ill}</td>
          </tr>); })}</tbody>
      </table>
      <Read title={learned ? `Le voisin apprend la maladie de ${first}` : match.length ? `Le voisin hésite entre ${match.length} lignes` : `${first} n’est plus dans le fichier`} tone={learned ? "bad" : undefined}>
        {!broad ? (way === "clair" ? "Rien n’est protégé : le nom est là." : `${way === "masque" ? "Le nom est caché à l’écran" : way === "jeton" ? "Le nom est au coffre" : "Le nom est remplacé par un code"}, mais la date et la commune désignent une seule ligne. La donnée reste personnelle.`)
          : !match.length ? "Son groupe était trop petit pour s’y fondre. On perd deux lignes, on protège deux personnes : c’est l’échange que demande l’anonymat."
            : learned ? "Deux personnes possibles, mais la même maladie. Être plusieurs ne suffit pas si tout le groupe partage le secret : c’est la limite du k-anonymat."
              : "Âge en tranche, commune en zone, nom retiré : trois personnes se ressemblent et leurs motifs diffèrent. Le fichier est moins précis, c’est le prix."}
      </Read>
    </Box>
  );
}

/* ---------- Where does the broker stand? ---------- */

const POSTS = [{ id: "direct", name: "Proxy direct : agent sur les postes gérés" }, { id: "inverse", name: "Proxy inverse : sessions du navigateur, après connexion" }, { id: "api", name: "API : le CASB interroge la suite en ligne" }];
/** 2: acts during the action. 1: sees it afterwards. Missing: sees nothing. */
const SCENES: { name: string; by: Record<string, number> }[] = [
  { name: "Poste géré : un fichier part vers un site inconnu", by: { direct: 2 } },
  { name: "Ordinateur personnel : un dossier est téléchargé de la suite", by: { inverse: 2, api: 1 } },
  { name: "Un lien public créé il y a deux ans", by: { api: 1 } },
  { name: "Un module tiers lit les fichiers de la suite", by: { api: 1 } },
  { name: "Téléphone personnel : un site que nul n’a déclaré", by: {} },
];

function Broker() {
  const [on, setOn] = useState<string[]>(["direct"]);
  const rows = SCENES.map((s) => ({ name: s.name, best: Math.max(0, ...on.map((o) => s.by[o] ?? 0)) }));
  const seen = rows.filter((r) => r.best).length;
  const proxy = on.includes("direct") || on.includes("inverse"), api = on.includes("api");
  return (
    <Box note="Modèle simplifié. L’étendue réelle dépend du produit et de ce que chaque service en ligne expose.">
      <div role="group" aria-label="Modes branchés" style={{ marginTop: -16 }}>{POSTS.map((p) => <Check key={p.id} label={p.name} checked={on.includes(p.id)} onChange={(v) => setOn(v ? [...on, p.id] : on.filter((x) => x !== p.id))} />)}</div>
      <svg viewBox="0 0 330 122" style={{ maxWidth: 520, justifySelf: "center" }} role="img" aria-label={`Schéma : ${proxy ? "le CASB est sur le chemin entre les utilisateurs et la suite en ligne" : "aucun proxy sur le chemin"} ; ${api ? "il interroge aussi la suite par son API" : "il n’interroge pas la suite"}.`}>
        <rect x="14" y="52" width="58" height="38" rx="4" fill={INK} /><rect x="19" y="57" width="48" height="27" rx="1.5" fill="#cfe8f2" /><path d="M6 90 h74 l-5 7 h-64z" fill={STEEL} stroke={INK} strokeWidth="2" />
        <path d="M258 96 q-16 -1 -15 -17 q3 -13 18 -11 q7 -19 27 -13 q17 4 15 20 q14 1 12 13 q-3 8 -15 8z" fill={WHITE} stroke={INK} strokeWidth="2.5" />
        <path d="M84 78 h152" {...stroke} stroke={proxy ? GREEN : STEEL} strokeWidth="5" strokeDasharray={proxy ? undefined : "2 9"} />
        {(proxy || api) && <g><path d="M160 26 q15 8 28 7 q1 36 -28 48 q-29 -12 -28 -48 q13 1 28 -7z" transform={proxy ? "translate(0 22)" : "translate(0 -12)"} fill={BRIGHT} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><text x="160" y={proxy ? 82 : 48} fontSize="14" fontWeight="800" textAnchor="middle" fill={INK}>CASB</text></g>}
        {api && <><path d={proxy ? "M182 48 Q226 6 276 46" : "M192 34 Q240 14 276 46"} {...stroke} stroke={AMBER} strokeWidth="5" /><text x="226" y="14" fontSize="14" fontWeight="800" fill={INK}>API</text></>}
        <text x="43" y="116" fontSize="13" fontWeight="700" textAnchor="middle" fill={INK}>Utilisateurs</text><text x="280" y="116" fontSize="13" fontWeight="700" textAnchor="middle" fill={INK}>Services</text>
      </svg>
      <ul style={list}>{rows.map((r) => <Line key={r.name} name={r.name} verdict={r.best === 2 ? "Agit pendant" : r.best ? "Voit après" : "Ne voit pas"} tone={r.best === 2 ? "ok" : r.best ? "warn" : "bad"} />)}</ul>
      <Read title={`${seen} situation${seen > 1 ? "s" : ""} sur ${SCENES.length}`} tone={!seen ? "bad" : seen < 3 ? "warn" : undefined}>
        {!on.length ? "Rien n’est branché. Il reste les journaux du pare-feu, qui donnent au moins la liste des services utilisés depuis le siège."
          : on.length === 3 ? "Les trois modes se complètent. Le téléphone personnel sur un site inconnu reste hors de vue : là, il faut une règle claire et une bonne solution de remplacement."
            : !proxy ? "L’API parcourt ce qui est déjà dans la suite, d’où que vienne l’action. Mais elle arrive après, et ne connaît que les services reliés."
              : !api ? "Un proxy décide pendant l’action, à condition que le trafic passe par lui. Ce qui dort déjà dans la suite lui échappe."
                : "Le proxy agit sur le moment, l’API fait la ronde. Regardez quelle situation manque encore, et demandez-vous si elle compte pour vous."}
      </Read>
    </Box>
  );
}

/* ---------- Which part of the platform would have seen it? ---------- */

function Platform() {
  return (
    <Box>
      <Sorter ask="Quelle brique le voit en premier ?" bins={[{ id: "code", name: "Analyse du code et de l’image" }, { id: "cspm", name: "CSPM : les réglages" }, { id: "ciem", name: "CIEM : les droits" }, { id: "cwpp", name: "CWPP : ce qui tourne" }]} cards={[
        { text: "Un stockage a été ouvert à tout Internet, à la main, dans la console du fournisseur", bin: "cspm", why: "Le code est correct, c’est le compte réel qui a changé. Le CSPM relit les réglages en continu et voit l’écart." },
        { text: "Un programme de facturation peut supprimer toutes les bases, alors qu’il n’en lit qu’une", bin: "ciem", why: "Rien n’est cassé, mais le droit dépasse le besoin. Le CIEM compare ce qui est accordé et ce qui sert." },
        { text: "Un conteneur en service se met à contacter une adresse inconnue", bin: "cwpp", why: "Le comportement change pendant l’exécution. Il faut une surveillance sur place : c’est le rôle du CWPP." },
        { text: "Une bibliothèque au défaut connu attend dans une image pas encore déployée", bin: "code", why: "Rien ne tourne encore. L’analyse d’image le trouve avant la mise en service, au moment où le corriger coûte le moins. Encore faut-il une règle qui retienne l’image." },
        { text: "Un mot de passe est écrit en clair dans un fichier Terraform", bin: "code", why: "Il se trouve dans le dépôt de code. On le retire, et on le change : il faut le considérer comme connu." },
        { text: "Le journal d’audit du compte cloud est éteint", bin: "cspm", why: "C’est un réglage du compte. Sans ce journal, personne ne pourra reconstituer un incident." },
        { text: "Un compte de prestataire garde un rôle d’administrateur, inutilisé depuis un an", bin: "ciem", why: "Un droit dormant est un droit à retirer. Le CIEM regarde la date de dernière utilisation." },
      ]} />
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { conservation: Retention, effacement: Sanitize, dlp: Dlp, masquage: Masking, casb: Broker, cnapp: Platform };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
