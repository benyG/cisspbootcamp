"use client";

import { type ReactNode, useEffect, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";

const num = (v: number) => v.toLocaleString("fr-FR");
/** Keeps a drawing at a readable size on a large screen. */
const WIDE = { width: "100%", maxWidth: 600, marginInline: "auto" } as const;
const round = (v: number) => Math.round(v * 10) / 10;

/* How many keys: one link per pair, against one key pair per person. */

function KeyCount() {
  const [n, setN] = useState(10);
  const [leaves, setLeaves] = useState(false);
  const pairs = (n * (n - 1)) / 2;
  const dots = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return { x: round(110 + 88 * Math.cos(a)), y: round(104 + 88 * Math.sin(a)) }; });
  const links = dots.flatMap((a, i) => dots.slice(i + 1).map((b, k) => ({ a, b, out: leaves && i === 0, id: `${i}-${i + 1 + k}` })));
  const max = Math.max(pairs, 2 * n);
  return (
    <Box>
      <Slider label="Personnes qui se parlent deux à deux" value={n} show={String(n)} min={2} max={40} onChange={setN} />
      <svg viewBox="0 0 330 210" role="img" aria-label={`${n} personnes : ${pairs} clés symétriques, ou ${n} paires de clés asymétriques.`}>
        <g strokeWidth={n > 24 ? 0.6 : 1.2}>{links.filter((l) => !l.out).map((l) => <path key={l.id} d={`M${l.a.x} ${l.a.y} L${l.b.x} ${l.b.y}`} stroke="#5d86ab" />)}{links.filter((l) => l.out).map((l) => <path key={l.id} d={`M${l.a.x} ${l.a.y} L${l.b.x} ${l.b.y}`} stroke={CORAL} strokeWidth="2.4" strokeDasharray="6 3" />)}</g>
        {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={n > 24 ? 5 : 7} fill={leaves && i === 0 ? CORAL : AMBER} stroke={INK} strokeWidth="2" />)}
        <text x="268" y="22" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>Clés à gérer</text>
        {[{ x: 222, v: pairs, name: "Une clé", sub: "par paire", c: INK2 }, { x: 279, v: 2 * n, name: "Clés publ.", sub: "et privées", c: BRIGHT }].map((b) => { const h = Math.max(3, round((b.v / max) * 110)); return <g key={b.name}><rect x={b.x} y={164 - h} width="34" height={h} rx="2" fill={b.c} /><text x={b.x + 17} y={158 - h} textAnchor="middle" fontSize="14" fontWeight="800" fill={INK}>{b.v}</text><text x={b.x + 17} y="180" textAnchor="middle" fontSize="12.2" fill={INK}>{b.name}</text><text x={b.x + 17} y="194" textAnchor="middle" fontSize="12.2" fill={INK}>{b.sub}</text></g>; })}
      </svg>
      <Check label="Une personne s’en va" checked={leaves} onChange={setLeaves} />
      {leaves
        ? <Read title={`${n - 1} ${n > 2 ? "clés à retirer" : "clé à retirer"}`} tone="warn">Toutes celles qu’elle connaissait, en pointillés. Avec des paires de clés, on révoque seulement la sienne. Si le groupe partageait une clé unique, il faudrait la changer chez tous les autres.</Read>
        : <Read title={`${n} × ${n - 1} / 2 = ${num(pairs)} ${pairs > 1 ? "clés symétriques" : "clé symétrique"}`}>{pairs > 2 * n ? `Contre ${2 * n} clés en asymétrique, une publique et une privée par personne. Et l’écart se creuse à chaque nouvel arrivant.` : pairs === 2 * n ? "Autant de clés qu’en asymétrique. Ajoutez une seule personne, et le symétrique en demande plus." : "À si peu de monde, le symétrique demande moins de clés. Avancez le curseur : cela ne dure pas."}</Read>}
    </Box>
  );
}

/* Modes: a toy cipher on a picture whose every cell stands for one block. */

const COLS = 16;
const HOUSE = [
  "................", ".......##.......", "......####......", ".....######.....", "....########....", "...##########...", "..############..", "...oooooooooo...",
  "...o##oooo##o...", "...o##oooo##o...", "...oooooooooo...", "...oooo##oooo...", "...oooo##oooo...", "...oooo##oooo...", "................", "................",
].join("").split("").map((c) => (c === "." ? 0 : c === "#" ? 1 : 2));
const KEY_SHAPE = [
  "................", "................", "................", "................", "...####.........", "..##..##........", ".##....##.......", ".##....#########",
  ".##....#########", ".##....##..##.##", "..##..##...##.##", "...####.........", "................", "................", "................", "................",
].join("").split("").map((c) => (c === "." ? 0 : 1));
/** A small mixing function: enough to look random, never to protect anything. */
const mix = (v: number) => { let x = (v * 2654435761 + 0x9e3779b9) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; x ^= x >>> 12; return (x >>> 0) % 251; };
const ecb = (p: number[]) => p.map((v) => mix(v + 7));
const cbc = (p: number[]) => p.reduce<number[]>((out, v, i) => [...out, mix(v * 4099 + (i ? out[i - 1] : 77) * 17 + 3)], []);
const stream = (p: number[]) => p.map((v, i) => (mix(i * 31 + 1009) + v * 80) % 251);
const CLEAR = ["#eef4f2", INK2, AMBER];
const NOISE = ["#1c3a57", "#33597c", "#5d86ab", "#8fb3cf", "#c3d6e4", "#e4edf3", "#0f8e73", "#7bcdb5"];
const HIT = 9 * COLS + 7;
type Mode = "ecb" | "cbc" | "ctr" | "gcm";
type Event = "none" | "touch" | "again";

const SAID: Record<Mode, Record<Event, { title: string; text: string; tone?: "bad" | "warn" }>> = {
  ecb: {
    none: { title: "La maison est encore là", text: "Deux blocs identiques donnent le même résultat. Les couleurs ont changé, pas le dessin : l’intrus n’a pas besoin de la clé pour comprendre.", tone: "bad" },
    touch: { title: "Une case abîmée, et personne ne le sait", text: "Le bloc touché devient n’importe quoi. Les autres restent bons. ECB ne signale rien : on pourrait aussi échanger deux blocs entre eux.", tone: "bad" },
    again: { title: "Ici, il n’y a pas de valeur de départ", text: "ECB n’en utilise pas : c’est justement son défaut. Renvoyez le même plan : l’intrus voit que c’est le même, sans la clé.", tone: "bad" },
  },
  cbc: {
    none: { title: "Plus aucun motif", text: "Chaque bloc est mélangé au bloc chiffré d’avant. Deux cases identiques ne se ressemblent plus." },
    touch: { title: "Deux cases touchées, sans alerte", text: "Le bloc modifié devient illisible, et le suivant change à l’endroit visé. CBC seul ne détecte rien : il lui faut un HMAC.", tone: "warn" },
    again: { title: "Le début commun se voit", text: "Avec le même IV, deux messages qui commencent pareil donnent le même début chiffré, jusqu’à la première différence. Un IV neuf et imprévisible l’évite.", tone: "warn" },
  },
  ctr: {
    none: { title: "Plus aucun motif", text: "Un compteur chiffré fabrique une suite de bits, que l’on combine au message. Rapide, et chaque bloc se calcule à part." },
    touch: { title: "L’intrus choisit ce qu’il change", text: "Seule la case visée change, et exactement comme il le veut. Tout le reste est parfait : le destinataire ne remarque rien.", tone: "bad" },
    again: { title: "Les deux messages apparaissent", text: "Même clé, même nonce : la suite de bits est la même. En combinant les deux chiffrés, elle s’annule. La maison et la clé se superposent.", tone: "bad" },
  },
  gcm: {
    none: { title: "Plus aucun motif, et une étiquette", text: "GCM chiffre comme CTR et ajoute une étiquette de contrôle, calculée avec la clé. C’est un chiffrement authentifié." },
    touch: { title: "L’étiquette ne correspond plus", text: "Une seule case modifiée, et le message entier est écarté. Le destinataire ne reçoit rien de faux." },
    again: { title: "Même défaut que CTR, en pire", text: "Les deux messages se superposent. L’intrus peut aussi retrouver de quoi fabriquer de fausses étiquettes. Un nonce ne sert qu’une fois.", tone: "bad" },
  },
};

function Tiles({ x, name, note, fill, mark }: { x: number; name: string; note: string; fill: string[]; mark?: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <text x="50" y="12" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>{name}</text>
      {fill.map((c, i) => <rect key={i} x={2 + (i % COLS) * 6} y={20 + Math.floor(i / COLS) * 6} width="6.2" height="6.2" fill={c} />)}
      <rect x="1.5" y="19.5" width="97" height="97" fill="none" stroke={INK} strokeWidth="2" />
      {mark !== undefined && <rect x={(mark % COLS) * 6 - 1} y={17 + Math.floor(mark / COLS) * 6} width="12" height="12" fill="none" stroke={CORAL} strokeWidth="3" />}
      <text x="50" y="132" textAnchor="middle" fontSize="12.2" fill={INK}>{note}</text>
    </g>
  );
}

function Modes() {
  const [mode, setMode] = useState<Mode>("ecb");
  const [event, setEvent] = useState<Event>("none");
  const cipher = mode === "ecb" ? ecb(HOUSE) : mode === "cbc" ? cbc(HOUSE) : stream(HOUSE);
  const tint = (v: number) => NOISE[v % NOISE.length];
  const flat = mode === "ecb" ? cipher.map((_, i) => [NOISE[1], NOISE[4], NOISE[7]][HOUSE[i]]) : cipher.map(tint);
  let seen = flat, seenNote = "message chiffré", got = HOUSE.map((v) => CLEAR[v]), gotName = "Le destinataire", gotNote = "déchiffre tout";
  if (event === "touch") {
    seen = flat.map((c, i) => (i === HIT ? CORAL : c)); seenNote = "il change une case";
    if (mode === "gcm") { got = HOUSE.map(() => PALE); gotNote = "message écarté"; }
    else { got = got.map((c, i) => (i === HIT ? (mode === "ctr" ? CLEAR[1] : CORAL) : mode === "cbc" && i === HIT + 1 ? CORAL : c)); gotNote = "aucune alerte"; }
  }
  if (event === "again") {
    gotName = "2e message"; gotNote = "même départ"; got = KEY_SHAPE.map((v) => CLEAR[v]);
    if (mode === "ecb") { got = flat; gotName = "2e envoi"; gotNote = "même résultat"; }
    else if (mode === "cbc") { const second = cbc(KEY_SHAPE); const split = second.findIndex((v, i) => v !== cipher[i]); seen = cipher.map((_, i) => (i < split ? AMBER : PALE)); seenNote = "début identique"; }
    else { seen = HOUSE.map((v, i) => (v && KEY_SHAPE[i] ? CORAL : v ? NOISE[1] : KEY_SHAPE[i] ? AMBER : PALE)); seenNote = "les deux, combinés"; }
  }
  const said = SAID[mode][event];
  return (
    <Box note="Un modèle réduit, pas un vrai AES : chaque case représente un bloc, et trois sortes de blocs suffisent au dessin.">
      <Choice label="Le mode" value={mode} onChange={setMode} options={[{ id: "ecb", name: "ECB" }, { id: "cbc", name: "CBC" }, { id: "ctr", name: "CTR" }, { id: "gcm", name: "GCM" }]} />
      <svg viewBox="0 0 330 138" style={WIDE} role="img" aria-label={`Mode ${mode.toUpperCase()}. ${said.title}.`}>
        <Tiles x={2} name="Le plan" note="en clair" fill={HOUSE.map((v) => CLEAR[v])} />
        <Tiles x={115} name="Vu par l’intrus" note={seenNote} fill={seen} mark={event === "touch" ? HIT : undefined} />
        <Tiles x={228} name={gotName} note={gotNote} fill={got} mark={event === "touch" && mode !== "gcm" ? HIT : undefined} />
        {event === "touch" && mode === "gcm" && <path d="M254 44 L302 92 M302 44 L254 92" stroke={CORAL} strokeWidth="9" strokeLinecap="round" />}
      </svg>
      <Choice label="Et si…" value={event} onChange={setEvent} options={[{ id: "none", name: "Tout va bien" }, { id: "touch", name: "Une case est modifiée en route" }, { id: "again", name: "La valeur de départ ressert" }]} />
      <Read title={said.title} tone={said.tone}>{said.text}</Read>
    </Box>
  );
}

/* Which key: four situations, four keys, one that fits. */

type KeyId = "awa-pub" | "awa-priv" | "koffi-pub" | "koffi-priv";
const KEYS: { id: KeyId; name: string }[] = [{ id: "koffi-priv", name: "Clé privée de Koffi" }, { id: "koffi-pub", name: "Clé publique de Koffi" }, { id: "awa-priv", name: "Clé privée d’Awa" }, { id: "awa-pub", name: "Clé publique d’Awa" }];
const TASKS: { id: number; name: string; actor: "koffi" | "awa"; right: KeyId; why: Record<KeyId, string> }[] = [
  { id: 0, name: "Koffi cache un dossier pour Awa", actor: "koffi", right: "awa-pub", why: {
    "awa-pub": "Tout le monde peut fermer avec cette clé. Seule la clé privée d’Awa rouvre : le dossier est confidentiel.",
    "koffi-priv": "Tous ceux qui ont la clé publique de Koffi pourraient ouvrir. Il aurait signé le dossier, pas caché.",
    "koffi-pub": "Seul Koffi pourrait rouvrir le dossier. Awa recevrait une boîte fermée pour toujours.",
    "awa-priv": "Koffi ne l’a pas, et ne doit pas l’avoir. Une clé privée ne quitte pas sa propriétaire.",
  } },
  { id: 1, name: "Awa ouvre ce dossier", actor: "awa", right: "awa-priv", why: {
    "awa-priv": "Fermé avec sa clé publique, ouvert avec sa clé privée. Elle est la seule à le pouvoir.",
    "awa-pub": "Ce qui a fermé ne rouvre pas. Sinon, n’importe qui pourrait lire.",
    "koffi-pub": "Cette clé sert à vérifier ce que Koffi signe. Elle n’ouvre rien ici.",
    "koffi-priv": "Awa ne l’a pas. Et elle n’ouvrirait pas un dossier fermé pour Awa.",
  } },
  { id: 2, name: "Koffi signe son plan", actor: "koffi", right: "koffi-priv", why: {
    "koffi-priv": "Lui seul la possède : la signature l’engage. Il ne pourra pas dire que c’est un autre.",
    "koffi-pub": "Tout le monde l’a. N’importe qui signerait à sa place.",
    "awa-pub": "Elle sert à cacher un message pour Awa. Elle ne dit rien de l’auteur.",
    "awa-priv": "Koffi ne l’a pas. Une signature faite avec elle désignerait Awa.",
  } },
  { id: 3, name: "Awa vérifie la signature", actor: "awa", right: "koffi-pub", why: {
    "koffi-pub": "La clé publique du signataire suffit. Tout le monde peut donc vérifier, sans rien demander à Koffi.",
    "koffi-priv": "S’il fallait la clé privée pour vérifier, Awa pourrait aussi signer à la place de Koffi.",
    "awa-priv": "Elle sert à ouvrir ce qui est caché pour Awa. La signature a été faite avec une autre paire.",
    "awa-pub": "Rien à voir avec celle qui a signé. La vérification échoue.",
  } },
];

function WhichKey() {
  const [task, setTask] = useState(0);
  const [key, setKey] = useState<KeyId>("koffi-priv");
  const t = TASKS[task], ok = key === t.right, isPublic = key.endsWith("pub"), owner = key.startsWith("awa") ? AMBER : GREEN;
  const hiding = task < 2;
  return (
    <Box>
      <Choice label="Ce que l’on veut faire" value={task} onChange={setTask} options={TASKS.map((x) => ({ id: x.id, name: x.name }))} />
      <svg viewBox="0 0 330 128" style={WIDE} role="img" aria-label={`${t.name}, avec : ${KEYS.find((k) => k.id === key)!.name}. ${ok ? "La clé convient." : "La clé ne convient pas."}`}>
        <rect y="112" width="330" height="16" fill="#dfe5e3" />
        {t.actor === "koffi" ? <Person x={44} y={114} skin={1} top={GREEN} hair="short" hairColor={INK} pose="hold" /> : <Person x={44} y={114} skin={0} top={AMBER} hair="afro" pose="hold" badge />}
        {/* the key, in the colour of its owner; a private one carries a lock */}
        <g transform="translate(104 58)"><circle r="17" fill="none" stroke={owner} strokeWidth="9" /><path d="M17 0 h48 M50 0 v15 M62 0 v12" fill="none" stroke={owner} strokeWidth="9" strokeLinecap="round" /><text x="24" y="-26" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>{isPublic ? "publique" : "privée"}</text></g>
        <path d="M184 60 h22 m-8 -8 l8 8 l-8 8" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <g transform="translate(262 112)">
          {hiding
            ? <><path d="M-38 -58 h24 l8 9 h44 v49 h-76z" fill={ok ? SOFT : WHITE} stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d={task === 1 && ok ? "M-9 -29 v-9 a9 9 0 0 1 17 -4" : "M-9 -27 v-7 a9 9 0 0 1 18 0 v7"} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><rect x="-14" y="-28" width="28" height="20" rx="3" fill={ok ? BRIGHT : STEEL} stroke={INK} strokeWidth="2.5" /></>
            : <><rect x="-30" y="-78" width="60" height="78" rx="3" fill={WHITE} stroke={INK} strokeWidth="3" /><path d="M-20 -64 h38 M-20 -52 h30 M-20 -40 h36" stroke={STEEL} strokeWidth="5" strokeLinecap="round" /><circle cx="12" cy="-17" r="11" fill={ok ? AMBER : STEEL} stroke={INK} strokeWidth="2.5" /></>}
          <g transform="translate(44 -76)"><circle r="14" fill={ok ? GREEN : CORAL} stroke={INK} strokeWidth="2.5" /><path d={ok ? "M-6 0 l4 5 l8 -10" : "M-5 -5 l10 10 M5 -5 l-10 10"} fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>
        </g>
      </svg>
      <Choice label="Avec quelle clé ?" value={key} onChange={setKey} options={KEYS} />
      <Read title={ok ? "C’est la bonne clé" : "Pas avec celle-là"} tone={ok ? undefined : "bad"}>{t.why[key]}</Read>
    </Box>
  );
}

/* The fingerprint, really computed in the browser. The first two are written down. */

const FIRST = "Virement de 100 dollars à Awa";
const FIRST_HASH = "fc54f7ba4aca1a74c4d9ea78363d14e76397cd5e1ac8be44a44364de3038fcac";
const CHANGED = "Virement de 900 dollars à Awa";
const CHANGED_HASH = "fc2936d4bb38fce9bf119e313e38a37479dee405f46e03500fca2be1a6f321b9";
const LONG = Array.from({ length: 400 }, () => FIRST).join(". ");
const SAMPLES = [{ id: FIRST, name: "Le même texte" }, { id: CHANGED, name: "100 devient 900" }, { id: `${FIRST} `, name: "Une espace à la fin" }, { id: LONG, name: "Le texte, 400 fois" }];
const bits = (hex: string) => hex.split("").flatMap((c) => { const v = parseInt(c, 16); return [8, 4, 2, 1].map((b) => (v & b ? 1 : 0)); });

/** WebCrypto is only there on a secure page; without it, the two written results still serve. */
async function sha256(text: string) {
  if (globalThis.crypto?.subtle) return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
  if (text === FIRST) return FIRST_HASH;
  if (text === CHANGED) return CHANGED_HASH;
  throw new Error("no WebCrypto");
}

function Fingerprint() {
  const [text, setText] = useState(CHANGED);
  const [done, setDone] = useState({ text: CHANGED, hash: CHANGED_HASH });
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    sha256(text).then((hash) => { if (live) { setDone({ text, hash }); setMissing(false); } }, () => { if (live) setMissing(true); });
    return () => { live = false; };
  }, [text]);
  const a = bits(FIRST_HASH), b = bits(done.hash);
  const moved = b.filter((v, i) => v !== a[i]).length;
  const size = new TextEncoder().encode(done.text).length;
  const mono = { fontFamily: "ui-monospace, Consolas, monospace", fontSize: ".86rem", overflowWrap: "anywhere", lineHeight: 1.5 } as const;
  return (
    <Box note={missing ? undefined : "Le calcul est fait par votre navigateur. Rien n’est envoyé."}>
      <div><b>Texte de départ : « {FIRST} »</b><p style={mono}>{FIRST_HASH}</p></div>
      <Choice label="Essayez un autre texte" value={text} onChange={setText} options={SAMPLES} />
      <label style={{ fontWeight: 700 }}>Ou écrivez le vôtre<input type="text" value={text.length > 200 ? "" : text} placeholder={text.length > 200 ? "Texte trop long pour être affiché ici" : undefined} maxLength={200} onChange={(e) => setText(e.target.value)} style={{ display: "block", width: "100%", minHeight: 44, marginTop: 6, padding: "8px 12px", border: "1px solid #8b9aa5", borderRadius: 10, fontWeight: 500 }} /></label>
      {missing ? <Read title="Ce navigateur ne peut pas faire ce calcul" tone="warn">Il faut un navigateur récent et une adresse en https. Choisissez « Le même texte » ou « 100 devient 900 » : leurs empreintes sont déjà écrites ici.</Read> : <>
      <div><b>Son empreinte SHA-256</b><p style={mono}>{done.hash}</p></div>
      <svg viewBox="0 0 330 92" style={WIDE} role="img" aria-label={`${moved} bits sur 256 sont différents.`}>
        {b.map((v, i) => { const x = 5 + (i % 32) * 10, y = 4 + Math.floor(i / 32) * 10, off = v !== a[i]; return <g key={i}><rect x={x} y={y} width="8.6" height="8.6" rx="1.5" fill={off ? CORAL : PALE} stroke={off ? INK : "#c3ced6"} strokeWidth={off ? 1 : 0.6} />{off && <circle cx={x + 4.3} cy={y + 4.3} r="1.7" fill={INK} />}</g>; })}
      </svg>
      <Read title={moved ? `${moved} bits sur 256 ont changé` : "Aucun bit n’a changé"}>{moved
        ? `Les cases marquées d’un point diffèrent de l’empreinte de départ. En moyenne, c’est la moitié, que l’on change une lettre ou tout le texte. Ce texte-ci fait ${num(size)} octets, et l’empreinte en fait toujours 32.`
        : "Même texte, même empreinte, sur n’importe quelle machine et n’importe quel jour. C’est ce qui permet de comparer."}</Read></>}
    </Box>
  );
}

/* Letters counted: a shifted text gives itself away. */

const SECRET = "LES DOSSIERS DES ADHERENTS SONT RANGES DANS LE COFFRE DU SOUS SOL ET SEULE LA CHEFFE GARDE LA CLE";
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SHIFT = 7;
const turn = (t: string, by: number) => t.replace(/[A-Z]/g, (c) => ABC[(ABC.indexOf(c) + by + 26) % 26]);
/** Rounded shares of each letter in ordinary French, accents left out. */
const FRENCH = [8, 1, 3, 4, 17, 1, 1, 1, 7, 0.5, 0.1, 5.5, 3, 7, 5.5, 3, 1.2, 6.6, 8, 7.2, 6.3, 1.8, 0.1, 0.4, 0.3, 0.1];
/** What a modern cipher would give: written once, with no peak to hold on to. */
const FLAT = "QZK VBTWNGXA JHP CMYDOEUFR LISV KQWX ZBNGTJ MHYC AP DUOFEL RI VSXKZT WB NQGJ YHMCPU DO FLEARI SXV";

function Caesar() {
  const [shift, setShift] = useState(0);
  const [modern, setModern] = useState(false);
  const cipher = modern ? FLAT : turn(SECRET, SHIFT);
  const shown = turn(cipher, -shift);
  const letters = shown.replace(/ /g, "");
  const share = ABC.split("").map((c) => (letters.split(c).length - 1) / letters.length * 100);
  const top = ABC[share.indexOf(Math.max(...share))];
  const good = !modern && shift === SHIFT;
  return (
    <Box note="Traits noirs : la fréquence habituelle des lettres en français, arrondie.">
      <Choice label="Le message intercepté" value={modern ? 1 : 0} onChange={(v) => { setModern(v === 1); setShift(0); }} options={[{ id: 0, name: "Chiffre de César" }, { id: 1, name: "Chiffre sans motif" }]} />
      <p style={{ fontFamily: "ui-monospace, Consolas, monospace", fontWeight: 700, lineHeight: 1.6, minHeight: "6.4em" }}>{shown}</p>
      <Slider label="Reculer chaque lettre de" value={shift} show={`${shift} ${shift > 1 ? "rangs" : "rang"}`} min={0} max={25} onChange={setShift} />
      <svg viewBox="0 0 330 120" style={WIDE} role="img" aria-label={`Fréquence des lettres. La plus fréquente est ${top}.`}>
        <path d="M4 100 h322" stroke={INK} strokeWidth="2" />
        {share.map((s, i) => { const x = 6 + i * 12.3, h = round(s * 5), f = round(FRENCH[i] * 5), peak = ABC[i] === top && !modern; return <g key={ABC[i]}><rect x={round(x)} y={100 - h} width="9.4" height={h} rx="1.5" fill={peak ? CORAL : good ? BRIGHT : "#8fb3cf"} /><path d={`M${round(x - 1)} ${100 - f} h11.4`} stroke={INK} strokeWidth="2" /><text x={round(x + 4.7)} y="114" textAnchor="middle" fontSize="12.2" fontWeight={peak ? 800 : 500} fill={INK}>{ABC[i]}</text></g>; })}
      </svg>
      {modern
        ? <Read title="Rien ne dépasse">Aucune lettre ne se détache nettement, et aucun recul ne fait apparaître de mots. Un chiffre moderne efface les fréquences : il faut une autre porte.</Read>
        : good
          ? <Read title="Le message est lu">Les barres suivent à peu près les traits. Personne n’a forcé quoi que ce soit : compter a suffi. C’est une attaque à texte chiffré seul.</Read>
          : <Read title={`La lettre la plus fréquente est ${top}`} tone="warn">En français, c’est presque toujours le E. Déplacez le curseur jusqu’à ce que la plus haute barre arrive sur le E.</Read>}
    </Box>
  );
}

/* A comparison that stops at the first difference tells how far one is right. */

const PIN = "4073";

function Chrono() {
  const [found, setFound] = useState("4");
  const [tried, setTried] = useState<number[]>([1, 5, 8]);
  const [count, setCount] = useState(8);
  const [steady, setSteady] = useState(false);
  const at = found.length, open = at === PIN.length;
  const time = (d: number) => (steady ? PIN.length : at + 1 + (String(d) === PIN[at] && at < PIN.length - 1 ? 1 : 0));
  const press = (d: number) => {
    setCount(count + 1);
    if (!steady && String(d) === PIN[at]) { setFound(found + d); setTried([]); } else if (!tried.includes(d)) setTried([...tried, d]);
  };
  const reset = (next: boolean) => { setSteady(next); setFound(next ? "" : "4"); setTried(next ? [] : [1, 5, 8]); setCount(next ? 0 : 8); };
  const last = tried[tried.length - 1];
  const hit = !steady && tried.length === 0 && at > 0;
  return (
    <Box note="Un modèle : une unité de temps par chiffre comparé. Dans la réalité, l’écart est minuscule et demande beaucoup de mesures.">
      <Choice label="Comment le coffre compare" value={steady ? 1 : 0} onChange={(v) => reset(v === 1)} options={[{ id: 0, name: "Il s’arrête à la première erreur" }, { id: 1, name: "Il va toujours jusqu’au bout" }]} />
      <svg viewBox="0 0 330 96" style={WIDE} role="img" aria-label={open ? "Le coffre est ouvert." : `${at} chiffres trouvés sur ${PIN.length}.`}>
        <rect x="6" y="6" width="318" height="84" rx="8" fill={open ? SOFT : INK2} stroke={INK} strokeWidth="3" />
        {PIN.split("").map((_, i) => <g key={i}><rect x={24 + i * 48} y="24" width="38" height="48" rx="5" fill={i < at ? BRIGHT : i === at ? AMBER : "#46688c"} stroke={INK} strokeWidth="2.5" /><text x={43 + i * 48} y="57" textAnchor="middle" fontSize="25" fontWeight="800" fill={i <= at ? INK : WHITE}>{found[i] ?? "?"}</text></g>)}
        <g transform="translate(270 48)"><circle r="29" fill={open ? BRIGHT : STEEL} stroke={INK} strokeWidth="3" />{open ? <path d="M-12 1 l8 9 l16 -19" fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /> : <><path d="M0 -20 v40 M-20 0 h40" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle r="6" fill={INK} /></>}</g>
      </svg>
      {open
        ? <button type="button" className="at-tool" onClick={() => reset(false)}>Recommencer</button>
        : <div><b>{at === 0 ? "Premier chiffre" : `Chiffre numéro ${at + 1}`} : essayez, et regardez le temps</b>
          <div role="group" aria-label="Chiffres à essayer" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginTop: 8 }}>
            {Array.from({ length: 10 }, (_, d) => { const seen = tried.includes(d), t = time(d); return <button key={d} type="button" onClick={() => press(d)} aria-label={seen ? `${d}, réponse en ${t} unités` : `Essayer ${d}`} style={{ minHeight: 62, border: "1px solid #8b9aa5", borderRadius: 10, background: seen ? PALE : WHITE, fontWeight: 800, padding: "6px 8px", textAlign: "center" }}>{d}<span style={{ display: "block", height: 8, marginTop: 4, borderRadius: 3, background: seen ? "#33597c" : "transparent", width: `${t * 25}%` }} /><small style={{ fontWeight: 600 }}>{seen ? `${t} u.` : "?"}</small></button>; })}
          </div></div>}
      {open
        ? <Read title={`Ouvert en ${count} essais`} tone="bad">Il y a 10 000 codes possibles. En devinant chiffre par chiffre, 40 essais suffisent au pire. Allonger le code aiderait peu : dix essais de plus par chiffre.</Read>
        : steady
          ? <Read title={last === undefined ? "Essayez plusieurs chiffres" : `${last} : réponse en ${PIN.length} unités, comme les autres`}>Bon ou mauvais, le coffre répond au bout du même temps. Le chronomètre n’apprend plus rien : il reste 10 000 codes à essayer, et le blocage après quelques échecs fait le reste.</Read>
          : hit
            ? <Read title={`Le coffre a répondu plus tard : ${found[at - 1]} est juste`} tone="bad">Il a comparé un chiffre de plus avant de s’arrêter. On garde ce chiffre et on passe au suivant.</Read>
            : <Read title={`${last} : réponse en ${at + 1} ${at ? "unités" : "unité"}`} tone="warn">Le coffre s’est arrêté tout de suite à ce chiffre : il est faux. {at === PIN.length - 1 ? "C’est le dernier : le bon ouvrira." : "Celui qui fera attendre un peu plus sera le bon."}</Read>}
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = {
  "nombre-cles": KeyCount,
  modes: Modes,
  "quelle-cle": WhichKey,
  empreinte: Fingerprint,
  cesar: Caesar,
  chronometre: Chrono,
};

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
