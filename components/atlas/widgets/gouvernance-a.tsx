"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE } from "../person";
import { RiskWorld } from "./gouvernance-a-risk-map";
import { TwoSchools } from "./gouvernance-a-two-schools";
import { Bars, Box, Check, Choice, Read, Slider, Sorter } from "./kit";

/* The five pillars */

const PILLARS = ["Confidentialité", "Intégrité", "Disponibilité", "Authenticité", "Non-répudiation"];
/** hit: the first loss, the answer an exam expects. next: what may follow. open: what the parry leaves exposed. */
const INCIDENTS = [
  { id: "curieux", name: "Un dossier consulté sans autorisation", hit: 0, next: [], why: "Quelqu’un a lu le dossier d’un adhérent sans y avoir droit. Le dossier reste intact et accessible à l’équipe. La perte porte sur le secret des informations.", guard: "des droits d’accès restreints et le chiffrement" },
  { id: "montant", name: "Un montant de remboursement modifié", hit: 1, next: [], why: "Idriss ouvre le dossier et peut lancer le remboursement. Le montant a pourtant changé. Si personne ne vérifie son intégrité, le paiement partira avec le mauvais chiffre.", guard: "un contrôle d’intégrité et une seconde validation du montant" },
  { id: "rancon", name: "Un rançongiciel chiffre les fichiers", hit: 2, next: [0, 1], why: "L’équipe ne peut plus ouvrir les dossiers. La disponibilité cède en premier. Il faut aussi vérifier si des fichiers ont été copiés avant le blocage et si les données restaurées sont intactes.", guard: "des sauvegardes isolées dont la restauration a été testée", open: [0] },
  { id: "faux", name: "Un faux courriel du directeur", hit: 3, next: [1], why: "Idriss reçoit un ordre de modifier des coordonnées bancaires. Le courriel prétend venir du directeur. La première question porte sur l’origine du message, avant même que les coordonnées soient modifiées.", guard: "la vérification de l’expéditeur et un rappel à un numéro connu" },
  { id: "nier", name: "« Je n’ai jamais signé cela »", hit: 4, next: [], why: "Le document indique qu’une validation a eu lieu sous un compte partagé. Si quelqu’un la conteste, cette trace seule ne permet pas d’établir qui a approuvé le document.", guard: "une signature vérifiable liée à une clé individuelle et à ce document" },
  { id: "cle", name: "La clé de chiffrement est perdue", hit: 2, next: [], why: "Les fichiers sont toujours là, mais l’équipe ne peut plus les déchiffrer. La confidentialité est préservée et la disponibilité est perdue.", guard: "une copie de secours de la clé conservée sous double contrôle" },
];

function Pillars() {
  const [id, setId] = useState("rancon");
  const [guarded, setGuarded] = useState(false);
  const now = INCIDENTS.find((i) => i.id === id)!;
  const open: number[] = now.open ?? [];
  const look = (i: number) => (guarded ? (open.includes(i) ? "menacé" : "tient") : i === now.hit ? "tombe" : (now.next as number[]).includes(i) ? "menacé" : "tient");
  return (
    <Box>
      <Choice label="Quel incident voulez-vous examiner ?" options={INCIDENTS.map(({ id, name }) => ({ id, name }))} value={id} onChange={(v) => { setId(v); setGuarded(false); }} />
      <svg viewBox="0 0 330 206" role="img" aria-label={PILLARS.map((p, i) => `${p} : ${look(i)}`).join(", ")}>
        <path d="M10 40 L165 6 L320 40z" fill={INK2} /><rect x="10" y="40" width="310" height="8" fill={INK} /><rect x="10" y="178" width="310" height="7" fill={INK} />
        <text x="165" y="33" textAnchor="middle" fontSize="13" fontWeight="700" fill={WHITE}>La donnée</text>
        {PILLARS.map((p, i) => {
          const s = look(i), x = 41 + i * 62;
          return (
            <g key={p}>
              <g transform={s === "tombe" ? `rotate(7 ${x} 178)` : undefined}>
                <rect x={x - 17} y={s === "tombe" ? 55 : 48} width="34" height={s === "tombe" ? 123 : 130} rx="3" fill={s === "tombe" ? CORAL : s === "menacé" ? AMBER : SOFT} stroke={INK} strokeWidth="2" />
                {s === "tombe" && <path d={`M${x - 17} 65 l9 5 l7 -6 l8 7 l10 -5`} fill="none" stroke={INK} strokeWidth="2.5" />}
                <text transform={`translate(${x + 5} 172) rotate(-90)`} fontSize="13.5" fontWeight="700" fill={INK}>{p}</text>
              </g>
              <text x={x} y="200" textAnchor="middle" fontSize="13" fontWeight={s === "tient" ? 500 : 800} fill={INK}>{s}</text>
            </g>
          );
        })}
      </svg>
      <Check label={`Essayez cette protection · ${now.guard}`} checked={guarded} onChange={setGuarded} />
      <Read title={guarded ? (open.length ? "L’accès revient, le secret reste menacé" : "Le pilier est protégé dans ce scénario") : `Premier pilier touché · ${PILLARS[now.hit].toLowerCase()}`} tone={guarded ? (open.length ? "warn" : undefined) : "bad"}>{guarded ? open.length ? "Les sauvegardes permettent à l’équipe de rouvrir les dossiers. Pour traiter une éventuelle fuite, elle doit examiner séparément si des données ont été copiées." : "Regardez le pilier qui s’est redressé. La mesure répond à la perte décrite dans cet incident." : now.why}</Read>
    </Box>
  );
}

/* Two sorting games */

const Treasures = () => (
  <Box>
    <Sorter ask="Quelle protection convient ?" bins={[{ id: "brevet", name: "Brevet" }, { id: "marque", name: "Marque" }, { id: "auteur", name: "Droit d’auteur" }, { id: "secret", name: "Secret d’affaires" }]} cards={[
      { text: "Le logo du tamarin, connu de tous les adhérents", bin: "marque", why: "Un signe qui distingue la maison. La marque se renouvelle tous les dix ans, sans limite." },
      { text: "Le code source de l’application, écrit par l’équipe de Lina", bin: "auteur", why: "Un code est une œuvre écrite. La protection naît avec lui, sans dépôt." },
      { text: "Un nouveau lecteur de carte, que l’on veut vendre et montrer partout", bin: "brevet", why: "Une invention technique que l’on accepte de publier. En échange, un monopole de 20 ans au plus. On dépose vite : les États-Unis laissent un an après la première présentation, d’autres pays n’attendent pas." },
      { text: "La formule de tarification, connue de trois personnes", bin: "secret", why: "Sa valeur vient du silence. Il faut le prouver : accès limités, accords de confidentialité." },
      { text: "Le guide illustré « Bien choisir ses lunettes »", bin: "auteur", why: "Textes et dessins sont protégés. L’idée d’un guide sur les lunettes, elle, reste libre." },
      { text: "Le nom « Tamarin Express » pour un nouveau service", bin: "marque", why: "Un nom commercial se protège comme marque. Le droit d’auteur couvre rarement deux mots." },
      { text: "La liste des fournisseurs avec les prix négociés", bin: "secret", why: "Aucune invention, aucune œuvre, mais une vraie valeur pour un concurrent." },
    ]} />
  </Box>
);

const Documents = () => (
  <Box>
    <Sorter ask="Quel est ce document ?" bins={[{ id: "politique", name: "Politique" }, { id: "norme", name: "Norme" }, { id: "reference", name: "Référence (baseline)" }, { id: "procedure", name: "Procédure" }, { id: "guide", name: "Guide" }]} cards={[
      { text: "« La direction s’engage à protéger les données des adhérents et nomme un responsable. »", bin: "politique", why: "Un cap, une responsabilité, aucune technique. C’est la direction qui signe." },
      { text: "« Étape 3 : débranchez le câble réseau. Étape 4 : notez l’heure. »", bin: "procedure", why: "Des gestes, dans l’ordre. Deux personnes différentes arrivent au même résultat." },
      { text: "« Tout mot de passe utilisé seul compte au moins 15 caractères. »", bin: "norme", why: "Une exigence précise, la même pour tous, que l’on peut vérifier." },
      { text: "« Dans le train, un filtre d’écran est une bonne idée. »", bin: "guide", why: "Un conseil. Ne pas le suivre n’est pas une faute." },
      { text: "« Réglages minimaux d’un poste Windows : 42 paramètres et leur valeur. »", bin: "reference", why: "Le plancher pour un type de système. On peut faire plus strict, pas moins." },
      { text: "« Les données de santé sortent de la mutuelle chiffrées, en AES-256. »", bin: "norme", why: "Le mot « chiffrées » pourrait figurer dans une politique. L’algorithme et la taille en font une norme." },
      { text: "« Chacun répond de l’usage de son compte. Tout écart peut être sanctionné. »", bin: "politique", why: "Un principe et ses conséquences. Le détail viendra dans les documents du dessous." },
    ]} />
  </Box>
);

/* The 5 by 5 map */

const RARE = ["très rare", "rare", "possible", "probable", "presque certain"];
const HARM = ["négligeable", "limité", "sérieux", "grave", "catastrophique"];
const LEVELS = [{ name: "faible", max: 4, fill: SOFT }, { name: "modéré", max: 9, fill: "#fdeec8" }, { name: "élevé", max: 16, fill: AMBER }, { name: "critique", max: 25, fill: CORAL }];
const level = (v: number) => LEVELS.findIndex((l) => v <= l.max);
const cell = (v: number, i: number) => ({ x: 46 + (i - 1) * 54 + 27, y: 14 + (5 - v) * 40 + 20 });
const MEASURES = [{ id: "rien", name: "Aucune", v: 0, i: 0 }, { id: "pompe", name: "Une pompe", v: 2, i: 0 }, { id: "secours", name: "Une salle de secours", v: 0, i: 2 }, { id: "deux", name: "Les deux", v: 2, i: 2 }];

function RiskMap() {
  const [v, setV] = useState(4);
  const [i, setI] = useState(4);
  const [mid, setMid] = useState("rien");
  const [limit, setLimit] = useState(1);
  const m = MEASURES.find((x) => x.id === mid)!;
  const rv = Math.max(1, v - m.v), ri = Math.max(1, i - m.i), left = level(rv * ri), raw = level(v * i);
  const spot = (y: number, x: number) => ({ x: cell(y, x).x + 9, y: cell(y, x).y + 3 });
  const a = spot(v, i), b = spot(rv, ri), moved = rv !== v || ri !== i;
  const over = left > limit;
  return (
    <Box note="Les notes sont des rangs, pas des mesures : 4 n’est pas le double de 2. Ces seuils sont un exemple, chaque organisation fixe les siens.">
      <div>
        <Slider label="Vraisemblance d’une inondation" value={v} min={1} max={5} show={`${v}, ${RARE[v - 1]}`} onChange={setV} />
        <Slider label="Impact sur l’activité" value={i} min={1} max={5} show={`${i}, ${HARM[i - 1]}`} onChange={setI} />
      </div>
      <svg viewBox="0 0 330 248" role="img" aria-label={`Risque ${LEVELS[raw].name}, ${moved ? `ramené à ${LEVELS[left].name} avec la mesure` : "sans mesure"}`}>
        {[1, 2, 3, 4, 5].flatMap((y) => [1, 2, 3, 4, 5].map((x) => { const c = cell(y, x); return <g key={`${y}${x}`}><rect x={c.x - 26} y={c.y - 19} width="52" height="38" rx="4" fill={LEVELS[level(x * y)].fill} /><text x={c.x - 20} y={c.y - 5} fontSize="12" fontWeight="600" fill={INK}>{x * y}</text></g>; }))}
        {[1, 2, 3, 4, 5].map((n) => <g key={n} fontSize="13" fontWeight="700" fill={INK}><text x="34" y={cell(n, 1).y + 5} textAnchor="middle">{n}</text><text x={cell(1, n).x} y="227" textAnchor="middle">{n}</text></g>)}
        <text transform="translate(15 114) rotate(-90)" textAnchor="middle" fontSize="13" fill={INK}>Vraisemblance</text><text x="181" y="242" textAnchor="middle" fontSize="13" fill={INK}>Impact</text>
        {moved && <><path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke={INK} strokeWidth="3" strokeDasharray="5 5" /><circle cx={a.x} cy={a.y} r="10" fill={WHITE} stroke={INK} strokeWidth="2.5" strokeDasharray="4 3" /></>}
        <circle cx={b.x} cy={b.y} r="12" fill={INK} /><circle cx={b.x} cy={b.y} r="4.5" fill={WHITE} />
      </svg>
      <Choice label="Ajouter une mesure" options={MEASURES.map(({ id, name }) => ({ id, name }))} value={mid} onChange={setMid} />
      <Choice label="La direction tolère jusqu’à" options={[{ id: 0, name: "faible" }, { id: 1, name: "modéré" }, { id: 2, name: "élevé" }]} value={limit} onChange={setLimit} />
      <Read title={moved ? `De ${v * i} (${LEVELS[raw].name}) à ${rv * ri} (${LEVELS[left].name})` : `${v} × ${i} = ${v * i} : risque ${LEVELS[raw].name}`} tone={over ? "bad" : undefined}>
        {over ? (mid === "deux" ? "Même avec les deux mesures, on dépasse la tolérance. La direction doit trancher : aller plus loin, assurer, renoncer, ou accorder une dérogation signée." : mid !== "rien" ? (moved ? "Mieux, mais encore au-dessus de la tolérance. Essayez l’autre mesure, ou les deux." : "Cette mesure ne change rien ici : elle agit sur une note déjà au plus bas. Essayez l’autre.") : "Au-dessus de la tolérance. Essayez une mesure : la pompe rend l’inondation plus rare pour la salle, la salle de secours en réduit l’effet.")
          : moved ? "Dans la tolérance. Ce qui reste est le risque résiduel : son propriétaire l’accepte par écrit et le registre en garde la trace." : mid !== "rien" ? "Dans la tolérance, mais cette mesure n’y change rien : la note qu’elle vise est déjà au plus bas. Mieux vaut garder l’argent." : "Dans la tolérance, sans rien ajouter. On inscrit le risque, on nomme son propriétaire et on fixe une date de revue."}
      </Read>
    </Box>
  );
}

/* What a loss costs, what a measure is worth */

const RATES = [{ id: 0.1, name: "1 fois en 10 ans" }, { id: 0.5, name: "1 fois en 2 ans" }, { id: 1, name: "1 fois par an" }, { id: 4, name: "4 fois par an" }];
const dollars = (n: number) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0$`;
const plain = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 3 });

function Loss() {
  const [av, setAv] = useState(200_000);
  const [ef, setEf] = useState(40);
  const [aro, setAro] = useState(0.5);
  const [cut, setCut] = useState(80);
  const [cost, setCost] = useState(12_000);
  const sle = (av * ef) / 100, before = sle * aro, rate = (aro * (100 - cut)) / 100, after = Math.round(sle * rate), worth = Math.round(before) - after - cost;
  const top = Math.max(before, after + cost, 1);
  return (
    <Box note="Une moyenne par an, pas une prévision : certaines années coûtent zéro, d’autres le montant entier d’un incident.">
      <div>
        <Slider label="Valeur de l’actif (AV)" value={av} min={20_000} max={500_000} step={10_000} show={dollars(av)} onChange={setAv} />
        <Slider label="Part perdue à chaque fois (EF)" value={ef} min={5} max={100} step={5} show={`${ef}\u00a0%`} onChange={setEf} />
      </div>
      <Choice label="Fréquence (ARO)" options={RATES} value={aro} onChange={setAro} />
      <div>
        <Slider label="La mesure réduit la fréquence de" value={cut} min={0} max={95} step={5} show={`${cut}\u00a0%`} onChange={setCut} />
        <Slider label="Coût annuel de la mesure" value={cost} min={0} max={60_000} step={1000} show={dollars(cost)} onChange={setCost} />
      </div>
      <dl style={{ display: "grid", gap: 6, fontVariantNumeric: "tabular-nums" }}>
        {[["SLE = AV × EF", `${dollars(av)} × ${ef} % = ${dollars(sle)}`], ["ALE avant = SLE × ARO", `${dollars(sle)} × ${plain(aro)} = ${dollars(before)}`], ["ALE après", `${dollars(sle)} × ${plain(rate)} = ${dollars(after)}`]].map(([k, val]) => <div key={k} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 12px", borderBottom: `1px solid ${PALE}`, paddingBottom: 6 }}><dt style={{ fontWeight: 700 }}>{k}</dt><dd style={{ margin: 0 }}>{val}</dd></div>)}
      </dl>
      <Bars items={[{ name: "Une année sans la mesure", value: (before / top) * 100, show: dollars(before), tone: "bad" }, { name: "Une année avec la mesure", note: "perte restante + coût de la mesure", value: ((after + cost) / top) * 100, show: dollars(after + cost) }]} />
      <Read title={`Valeur de la mesure : ${worth < 0 ? "− " : ""}${dollars(Math.abs(worth))} par an`} tone={worth < 0 ? "bad" : worth === 0 ? "warn" : undefined}>
        {`${dollars(before)} − ${dollars(after)} − ${dollars(cost)}. `}
        {worth > 0 ? "Elle évite plus qu’elle ne coûte : la dépense se défend." : worth === 0 ? "Elle coûte juste ce qu’elle évite. D’autres raisons décideront : la loi, la sécurité des personnes, l’image." : "Elle coûte plus que ce qu’elle évite. Cherchez moins cher, transférez, ou acceptez par écrit. Une obligation légale ou un danger pour les personnes changerait la réponse."}
      </Read>
    </Box>
  );
}

/* Nature and moment of a control */

const KINDS = [{ id: 0, name: "Administratif" }, { id: 1, name: "Technique" }, { id: 2, name: "Physique" }];
const ROLES = [
  { id: "directif", name: "Directif", at: 40, when: "avant", clue: "dire ce qu’il faut faire", ex: ["Une politique d’accès signée par la direction", "Une consigne affichée avant chaque export de données", "Un panneau « badge obligatoire »"] },
  { id: "dissuasif", name: "Dissuasif", at: 74, when: "avant", clue: "faire renoncer", ex: ["Des sanctions annoncées à tous", "Un message « cette session est enregistrée »", "Un éclairage puissant et une caméra bien visible"] },
  { id: "preventif", name: "Préventif", at: 112, when: "avant que le mal soit fait", clue: "empêcher", ex: ["La séparation des tâches entre celui qui saisit et celui qui paie", "Un pare-feu et des droits d’accès limités", "Une serrure et un sas"] },
  { id: "detectif", name: "Détectif", at: 172, when: "pendant", clue: "s’en apercevoir", ex: ["Une revue des comptes et un audit", "Un système de détection d’intrusion (IDS)", "Un détecteur de mouvement"] },
  { id: "correctif", name: "Correctif", at: 166, when: "pendant et juste après", clue: "arrêter les dégâts et corriger la cause", ex: ["Une règle revue après l’incident", "La mise en quarantaine d’un fichier infecté", "Un extincteur"] },
  { id: "recuperation", name: "Récupération", at: 288, when: "après", clue: "revenir à la normale", ex: ["Un plan de reprise connu de tous", "La restauration d’une sauvegarde", "Un site de secours"] },
  { id: "compensatoire", name: "Compensatoire", at: 112, when: "à la place d’une mesure impossible", clue: "la remplacer", ex: ["Une double relecture, faute de pouvoir séparer les tâches", "Un vieux système isolé, faute de correctif", "Un gardien à la porte, quand le lecteur est en panne"] },
];

function Controls() {
  const [kind, setKind] = useState(2);
  const [role, setRole] = useState("dissuasif");
  const r = ROLES.find((x) => x.id === role)!;
  const inside = ["detectif", "correctif"].includes(role), after = role === "recuperation", swap = role === "compensatoire";
  return (
    <Box>
      <Choice label="De quoi est-il fait ?" options={KINDS} value={kind} onChange={setKind} />
      <Choice label="Quel est son but ?" options={ROLES.map(({ id, name }) => ({ id, name }))} value={role} onChange={setRole} />
      <svg viewBox="0 0 330 178" role="img" aria-label={`Le contrôle agit ${r.when}. Il sert à ${r.clue}.`}>
        <rect width="330" height="178" rx="10" fill="#eef4f2" /><rect y="138" width="330" height="4" fill="#cbd5d2" />
        <rect x="128" y="40" width="120" height="98" fill={after ? SOFT : WHITE} stroke={INK} strokeWidth="2.5" /><path d="M120 42 L188 14 L256 42z" fill={INK2} />
        <rect x="124" y="82" width="11" height="56" fill={role === "preventif" ? BRIGHT : swap ? AMBER : STEEL} stroke={INK} strokeWidth="2" />
        {swap && <path d="M119 74 l21 -14 M140 74 l-21 -14" stroke={CORAL} strokeWidth="4" strokeLinecap="round" />}
        <g transform="translate(224 138)"><rect x="-12" y="-38" width="24" height="38" rx="3" fill={inside ? CORAL : INK2} stroke={INK} strokeWidth="2" /><path d="M-7 -29 h14 M-7 -20 h14" stroke={inside ? WHITE : BRIGHT} strokeWidth="3" /></g>
        {role === "detectif" && <path transform="translate(-8 14)" d="M196 60 v-8 a9 9 0 0 1 18 0 v8z M191 62 h28 M187 46 l-7 -4 M223 46 l7 -4" fill={CORAL} stroke={INK} strokeWidth="2.5" strokeLinecap="round" />}
        {role === "directif" && <g><rect x="76" y="66" width="28" height="22" rx="2" fill={WHITE} stroke={INK} strokeWidth="2" /><path d="M90 88 v50 M81 74 h18 M81 80 h12" stroke={INK} strokeWidth="2.5" /></g>}
        {role === "dissuasif" && <g><path d="M112 58 L58 138 h52z" fill={AMBER} opacity=".4" /><rect x="106" y="48" width="18" height="11" rx="2" fill={INK} /></g>}
        {after ? <Person x={288} y={138} s={0.85} skin={0} top={PALE} bottom="#46688c" hair="bald" pose="hold" flip /> : <Person x={role === "dissuasif" ? 26 : inside ? r.at - 12 : swap ? 60 : role === "directif" ? 44 : 100} y={138} s={0.85} skin={3} top="#51657a" hair="hood" hairColor="#51657a" pose={role === "dissuasif" ? "walk" : "stand"} flip={role === "dissuasif"} />}
        {(role === "correctif" || swap) && <Person x={swap ? 98 : 198} y={138} s={0.85} skin={1} top={INK2} hair="cap" hairColor={INK} pose={swap ? "stand" : "hold"} flip />}
        {after && <path d="M206 92 l10 10 l19 -21" fill="none" stroke={GREEN} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
        <g fontSize="13" fontWeight="700" fill={INK} textAnchor="middle">{[["avant", 62], ["pendant", 188], ["après", 290]].map(([t, x]) => { const on = swap ? false : t === "après" ? after : t === "pendant" ? inside : ["directif", "dissuasif", "preventif"].includes(role); return <g key={t}><rect x={Number(x) - 36} y="149" width="72" height="22" rx="11" fill={on ? INK : WHITE} /><text x={x} y="165" fill={on ? WHITE : INK}>{t}</text></g>; })}</g>
      </svg>
      <Read title={r.ex[kind]}>{`${KINDS[kind].name}, ${r.name.toLowerCase()} : il agit ${r.when}, pour ${r.clue}. ${swap ? "Il doit rendre un service comparable à la mesure prévue." : role === "detectif" ? "Il n’arrête rien seul : quelqu’un doit répondre à l’alerte." : role === "dissuasif" ? "Il joue sur la décision de la personne. Un intrus décidé passera outre." : "À l’examen, cherchez ce but dans la phrase, pas le nom de l’objet."}`}</Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { ecosysteme: RiskWorld, ecoles: TwoSchools, piliers: Pillars, tresors: Treasures, documents: Documents, matrice: RiskMap, calcul: Loss, controles: Controls };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
