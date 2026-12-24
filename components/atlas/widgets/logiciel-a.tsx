"use client";

import { type ReactNode, useMemo, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";
import { Objet } from "./logiciel-a-object";

const RED = "#a83f29";
const ROSE = "#fbd9cf";
const SVG = { width: "100%", maxWidth: 440, height: "auto" } as const;
const LIST = { display: "grid", gap: 6, margin: 0, padding: 0, listStyle: "none" } as const;

/* Maturity: a level counts only when every lower one is reached. */

const NAMES = {
  cmm: ["Initial", "Repeatable", "Defined", "Managed", "Optimizing"],
  cmmi: ["Initial", "Managed", "Defined", "Quantitatively Managed", "Optimizing"],
};
const HABITS = [
  { level: 2, text: "Chaque projet a un plan, un budget et un suivi" },
  { level: 2, text: "Ce qui a marché sur un projet se refait sur un projet semblable" },
  { level: 3, text: "Toute l’organisation suit les mêmes règles écrites" },
  { level: 3, text: "Chaque projet adapte ces règles à son cas" },
  { level: 4, text: "On mesure les défauts et les délais partout de la même façon" },
  { level: 4, text: "Des objectifs chiffrés guident les décisions" },
  { level: 5, text: "Les mesures servent à choisir les améliorations à essayer" },
  { level: 5, text: "Les améliorations qui marchent sont étendues à tous" },
];

function Maturite() {
  const [model, setModel] = useState<"cmm" | "cmmi">("cmm");
  const [on, setOn] = useState<boolean[]>([true, true, false, false, true, false, false, false]);
  const reached = (l: number) => l === 1 || HABITS.every((h, i) => h.level !== l || on[i]);
  let level = 1;
  while (level < 5 && reached(level + 1)) level++;
  const early = HABITS.filter((h, i) => on[i] && h.level > level + 1).length;
  const missing = HABITS.filter((h, i) => !on[i] && h.level === level + 1);
  const names = NAMES[model];
  return (
    <Box note="Modèle simplifié : une vraie évaluation examine beaucoup plus de pratiques, avec des preuves.">
      <Choice label="Modèle" options={[{ id: "cmm", name: "CMM" }, { id: "cmmi", name: "CMMI" }]} value={model} onChange={setModel} />
      <svg viewBox="0 0 330 178" role="img" aria-label={`Escalier de cinq marches. L’organisation est au niveau ${level}, ${names[level - 1]}.`} style={SVG}>
        {[1, 2, 3, 4, 5].map((l) => {
          const x = 5 + (l - 1) * 64, top = 158 - l * 22, got = l <= level, part = !got && HABITS.some((h, i) => h.level === l && on[i]);
          return <g key={l}><rect x={x} y={top} width="64" height={168 - top} fill={got ? GREEN : part ? "#fdeecb" : PALE} stroke={WHITE} strokeWidth="2" /><text x={x + 32} y="160" textAnchor="middle" fontSize="17" fontWeight="700" fill={got ? WHITE : INK}>{l}</text></g>;
        })}
        <g transform={`translate(${5 + (level - 1) * 64 + 32} ${158 - level * 22})`}><circle cy="-34" r="7" fill="#8d5a3b" /><path d="M-8 -25 h16 l2 15 h-20z" fill={AMBER} /><path d="M-5 -10 v10 M5 -10 v10" stroke={INK} strokeWidth="5" /></g>
        <text x="8" y="20" fontSize="15" fontWeight="700" fill={INK}>{`Niveau ${level} : ${names[level - 1]}`}</text>
      </svg>
      {HABITS.map((h, i) => <Check key={h.text} label={h.text} checked={on[i]} onChange={(v) => setOn(on.map((x, k) => (k === i ? v : x)))} />)}
      <Read title={level === 5 ? "Tout en haut, on continue." : early > 0 ? "Des pratiques d’avance, qui ne comptent pas encore." : `Prochaine marche : ${names[level]}.`} tone={early > 0 ? "warn" : undefined}>
        {level === 5 ? "Le niveau 5 n’est pas une arrivée : c’est l’habitude de s’améliorer. Et il ne dit toujours pas que le logiciel est sans faille." : `Il manque : ${missing.map((m) => m.text.charAt(0).toLowerCase() + m.text.slice(1)).join(" ; ")}. ${early > 0 ? "Une marche ne porte que si celles d’en dessous sont là." : "Un niveau est atteint quand toutes ses pratiques sont en place."}`}
      </Read>
    </Box>
  );
}

/* A defect: where it is born, where it is found, what has to be done again. */

const STEPS = ["Besoins", "Conception", "Code", "Essais", "En service"];
const REDO = [["Réécrire l’exigence et la faire approuver"], ["Reprendre le plan et les menaces"], ["Modifier le code et le faire relire"], ["Refaire les tests, y compris de non-régression"], ["Livrer un correctif, prêt à être annulé", "Chercher qui a été touché, et réparer"]];
const DEFECTS = [
  { id: 0, name: "Une exigence oubliée", what: "Personne n’a écrit qu’un adhérent ne doit lire que son dossier.", leak: true, found: ["Un atelier avec le métier et un cas d’abus la font apparaître.", "La modélisation des menaces pose la question : et si je change le numéro ?", "Un relecteur attentif s’étonne de l’absence de contrôle.", "Un test essaie d’ouvrir le dossier d’un autre.", "Un adhérent, ou un curieux, le découvre avant vous."] },
  { id: 1, name: "Un contrôle mal placé", what: "Le contrôle existe, mais dans le navigateur, où l’utilisateur peut le retirer.", leak: true, found: ["", "La revue du plan le voit : un contrôle côté client ne protège pas.", "Le relecteur voit que le serveur ne vérifie rien.", "Un test envoie la requête sans passer par la page.", "Les journaux montrent des requêtes que la page n’envoie jamais."] },
  { id: 2, name: "Une faute de frappe", what: "Un « < » au lieu d’un « <= » dans un calcul de cotisation.", leak: false, found: ["", "", "Le test écrit avec le code échoue dans la minute.", "La recette trouve un total faux d’un jour.", "Un adhérent signale son reçu."] },
];

function Defaut() {
  const [id, setId] = useState(0);
  const [at, setAt] = useState(3);
  const d = DEFECTS[id];
  const found = Math.max(at, d.id);
  const tasks = REDO.slice(d.id, found + 1).flat();
  if (found === 4 && d.leak) tasks.push("Évaluer la fuite, et prévenir si nécessaire");
  const x = (i: number) => 33 + i * 66;
  return (
    <Box note="On compte des travaux, pas des dollars : le vrai coût dépend du projet. Aucun multiplicateur universel n’a été démontré.">
      <Choice label="Le défaut" options={DEFECTS.map((o) => ({ id: o.id, name: o.name }))} value={id} onChange={(v) => { setId(v); setAt(Math.max(at, v)); }} />
      <p className="at-hint">{d.what}</p>
      <Slider label="Découvert à l’étape" value={found} show={STEPS[found]} min={d.id} max={4} onChange={setAt} />
      <svg viewBox="0 0 330 104" role="img" aria-label={`Né à l’étape ${STEPS[d.id]}, découvert à l’étape ${STEPS[found]} : ${found - d.id + 1} étape${found > d.id ? "s" : ""} à reprendre.`} style={SVG}>
        <path d={`M${x(0)} 58 H${x(4)}`} stroke={STEEL} strokeWidth="6" strokeLinecap="round" />
        {found > d.id && <path d={`M${x(d.id)} 58 H${x(found)}`} stroke={CORAL} strokeWidth="8" strokeLinecap="round" />}
        {STEPS.map((s, i) => <g key={s}><circle cx={x(i)} cy="58" r="13" fill={i >= d.id && i <= found ? CORAL : WHITE} stroke={i >= d.id && i <= found ? RED : STEEL} strokeWidth="3" /><text x={x(i)} y="91" textAnchor="middle" fontSize="13" fill={INK} fontWeight={i === found || i === d.id ? 700 : 400}>{s}</text></g>)}
        {d.id === found ? <text x={x(d.id)} y="28" textAnchor={d.id === 0 ? "start" : d.id === 4 ? "end" : "middle"} dx={d.id === 0 ? -28 : 0} fontSize="13" fontWeight="700" fill={GREEN}>Né et trouvé ici</text> : <><text x={x(d.id)} y="28" textAnchor={d.id === 0 ? "start" : "middle"} dx={d.id === 0 ? -20 : 0} fontSize="13" fontWeight="700" fill={RED}>Né ici</text><text x={x(found)} y={found - d.id === 1 ? 12 : 28} textAnchor={found === 4 ? "end" : "middle"} dx={found === 4 ? 28 : 0} fontSize="13" fontWeight="700" fill={RED}>Trouvé ici</text></>}
      </svg>
      <ul style={LIST} aria-live="polite">{tasks.map((t) => <li key={t} style={{ borderLeft: `5px solid ${CORAL}`, background: WHITE, borderRadius: 6, padding: "7px 10px" }}>{t}</li>)}</ul>
      <Read title={`${tasks.length} ${tasks.length > 1 ? "travaux" : "travail"} à prévoir.`} tone={found === 4 ? "bad" : found > d.id ? "warn" : undefined}>{d.found[found]} {found === d.id ? "On corrige là où l’erreur est née : rien n’a encore été construit dessus." : d.id === 2 ? "L’erreur a traversé peu d’étapes : la trouver tard pèse moins qu’une erreur de plan." : "Tout ce qui a été bâti sur l’erreur se reprend, dans l’ordre."}</Read>
    </Box>
  );
}

/* Memory: eight cells of ours, four of the neighbour's. */

type Lang = "c" | "rust" | "gc";
const TEXT = ["S", "E", "N", "A", "", "", "", ""];

function Memoire() {
  const [lang, setLang] = useState<Lang>("c");
  const [act, setAct] = useState<"write" | "freed">("write");
  const [i, setI] = useState(8);
  const out = i > 7;
  const written = act === "write" && (!out || lang === "c");
  const stopped = act === "write" ? out && lang !== "c" : lang === "rust";
  const stolen = act === "freed" && lang === "c";
  const cell = (k: number) => {
    if (act === "freed") return k > 7 ? ["0", "7", "0", "0"][k - 8] : stolen ? "IDRISS"[k] ?? "" : TEXT[k];
    if (written && k === i) return k === 8 ? "1" : "X";
    return k > 7 ? ["0", "7", "0", "0"][k - 8] : TEXT[k];
  };
  const hot = (k: number) => (act === "write" ? k === i : k < 8);
  const read: { title: string; text: string; tone?: "bad" | "warn" } = act === "write"
    ? !out ? { title: "La case est à nous.", text: `La case ${i} fait partie des huit réservées. Les trois familles de langages écrivent sans difficulté.` }
      : lang === "c" ? { title: i === 8 ? "Sena devient administratrice." : "La donnée du voisin est changée.", tone: "bad", text: "Le programme continue comme si de rien n’était. Selon le voisin, on obtient une panne plus tard, une donnée fausse ou une prise de contrôle." }
        : lang === "rust" ? { title: "Arrêt avant l’écriture.", tone: "warn", text: "Le programme vérifie le numéro et s’arrête (« panic »). Si le numéro est écrit en clair dans le code, le compilateur le signale déjà. Le voisin est intact, mais le service est tombé." }
          : { title: "Une erreur, et le voisin est intact.", tone: "warn", text: "Java lève ArrayIndexOutOfBoundsException, Python IndexError. L’application peut la traiter. Si elle ne le fait pas, elle s’arrête : reste donc un problème de disponibilité." }
    : lang === "c" ? { title: "On lit le dossier d’un autre.", tone: "bad", text: "Les cases ont été rendues, puis données à Idriss. Mais l’ancienne adresse marche encore : le programme croit lire Sena. C’est le « use after free »." }
      : lang === "rust" ? { title: "Le programme n’est pas compilé.", text: "Le compilateur suit le propriétaire de chaque valeur. Il voit que l’on s’en sert après l’avoir rendue, et montre la ligne." }
        : { title: "Les cases ne sont pas rendues.", text: "Le ramasse-miettes attend que plus personne ne s’en serve. L’erreur n’a pas lieu. Le prix : un peu de mémoire en plus, et un travail de ménage pendant l’exécution." };
  return (
    <Box note="Dessin simplifié : douze cases, au lieu de milliards. Go et C# se comportent ici comme Java. Dans un bloc « unsafe », Rust perd une partie de ces garanties.">
      <Choice<Lang> label="Le langage" options={[{ id: "c", name: "C, C++" }, { id: "rust", name: "Rust" }, { id: "gc", name: "Java, Python" }]} value={lang} onChange={setLang} />
      <Choice label="Le programme" options={[{ id: "write", name: "écrit dans une case" }, { id: "freed", name: "relit des cases rendues" }]} value={act} onChange={setAct} />
      {act === "write" && <Slider label="Numéro de la case" value={i} show={String(i)} min={0} max={11} onChange={setI} />}
      <svg viewBox="0 0 330 118" role="img" aria-label={`Douze cases de mémoire, de 0 à 11. Les huit premières sont le nom, les quatre dernières appartiennent au voisin. ${read.title}`} style={SVG}>
        <text x="8" y="16" fontSize="13" fontWeight="700" fill={INK}>{stolen ? "Nom : cases rendues, puis reprises" : "Nom : huit cases"}</text><text x="322" y="16" textAnchor="end" fontSize="13" fontWeight="700" fill={INK}>{stolen ? "" : "Voisin"}</text>
        {Array.from({ length: 12 }, (_, k) => {
          const x = 6 + k * 26 + (k > 7 ? 6 : 0), bad = (hot(k) && written && out) || (stolen && k < 8), stop = hot(k) && stopped && act === "write", ok = hot(k) && !bad && !stop && (written || lang === "gc");
          return <g key={k}><rect x={x} y="28" width="24" height="42" rx="3" fill={bad ? ROSE : ok ? SOFT : k > 7 ? PALE : WHITE} stroke={bad ? RED : stop ? AMBER : ok ? GREEN : STEEL} strokeWidth={bad || stop || ok ? 3 : 2} /><text x={x + 12} y="54" textAnchor="middle" fontSize="15" fontWeight="700" fill={bad ? RED : INK}>{cell(k)}</text><text x={x + 12} y="86" textAnchor="middle" fontSize="13" fill={INK}>{k}</text></g>;
        })}
        {stopped && act === "write" && <g transform={`translate(${6 + i * 26 + 6 + 12} 49)`}><circle r="11" fill={AMBER} stroke={INK} strokeWidth="1.5" /><path d="M-5 0 H5" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /></g>}
        {act === "freed" && lang === "rust" && <g><rect x="6" y="28" width="206" height="42" rx="3" fill={WHITE} opacity="0.7" /><rect x="52" y="37" width="114" height="24" rx="12" fill={AMBER} /><text x="109" y="54" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>pas compilé</text></g>}
        <text x="322" y="109" textAnchor="end" fontSize="13" fill={INK}>Case 8, administrateur : 0 non, 1 oui</text>
      </svg>
      <Read title={read.title} tone={read.tone}>{read.text}</Read>
    </Box>
  );
}

/* The protected branch: which settings stop which attempt. */

type Rules = { review: boolean; checks: boolean; stale: boolean; signed: boolean; secrets: boolean; admins: boolean };
const RULES: { id: keyof Rules; name: string }[] = [
  { id: "review", name: "Une autre personne relit et approuve" },
  { id: "checks", name: "Les contrôles automatiques réussissent" },
  { id: "stale", name: "Du nouveau code annule l’approbation" },
  { id: "signed", name: "Les commits sont signés" },
  { id: "secrets", name: "Les secrets reconnus sont bloqués à l’envoi" },
  { id: "admins", name: "Les administrateurs suivent les mêmes règles" },
];
const TRIES: { name: string; stop: (r: Rules) => boolean; yes: string; no: string }[] = [
  { name: "Une modification relue, testée et signée", stop: () => false, yes: "", no: "C’est le chemin normal. De bonnes règles ne le ralentissent pas." },
  { name: "Lina écrit directement dans la branche, sans relecture", stop: (r) => r.review, yes: "Elle devra ouvrir une demande, que Koffi relira.", no: "Personne n’a vu ce code. Un compte volé passerait de la même façon." },
  { name: "Un test échoue, on fusionne quand même", stop: (r) => r.checks, yes: "Le test doit réussir d’abord. On corrige le code, ou le test.", no: "Le contrôle a prévenu, mais rien n’oblige à l’écouter." },
  { name: "Du code ajouté après l’accord de Koffi", stop: (r) => r.review && r.stale, yes: "L’accord portait sur une autre version. Koffi relit.", no: "Koffi a approuvé hier ce qui n’est plus le même code aujourd’hui." },
  { name: "Un commit au nom de Koffi, écrit par un autre", stop: (r) => r.signed, yes: "Sans signature reconnue, il n’entre pas. Vérifiez aussi que la clé est bien celle de l’auteur affiché.", no: "Dans Git, le nom de l’auteur se tape librement. L’historique ment." },
  { name: "Une clé du cloud oubliée dans un fichier", stop: (r) => r.secrets, yes: "L’envoi s’arrête avant l’enregistrement. La clé n’est pas partie.", no: "Elle est dans l’historique. Il faut la révoquer, puis la remplacer." },
  { name: "Un administrateur passe sans relecture, « juste une fois »", stop: (r) => r.review && r.admins, yes: "La règle vaut aussi pour lui. L’urgence a sa propre procédure.", no: "Le compte le plus puissant est aussi celui que l’on vole en premier." },
];

function Branche() {
  const [rules, setRules] = useState<Rules>({ review: true, checks: false, stale: false, signed: false, secrets: false, admins: false });
  const open = TRIES.slice(1).filter((t) => !t.stop(rules)).length;
  const orphan = !rules.review && (rules.stale || rules.admins);
  return (
    <Box note="Les noms des réglages changent d’un hébergeur à l’autre. Un secret d’un format inconnu échappe à la détection, et une signature ne juge pas la qualité du code.">
      {RULES.map((r) => <Check key={r.id} label={r.name} checked={rules[r.id]} onChange={(v) => setRules({ ...rules, [r.id]: v })} />)}
      <ul style={LIST} aria-live="polite">
        {TRIES.map((t, k) => {
          const stop = t.stop(rules), good = k === 0 || stop;
          return <li key={t.name} style={{ display: "grid", gridTemplateColumns: "74px 1fr", gap: 10, background: WHITE, borderRadius: 8, borderLeft: `5px solid ${good ? GREEN : CORAL}`, padding: "8px 10px" }}><b style={{ color: good ? GREEN : RED, fontSize: 14 }}>{stop ? "S’arrête" : "Passe"}</b><span style={{ lineHeight: 1.35 }}>{t.name}<small style={{ display: "block" }}>{stop ? t.yes : t.no}</small></span></li>;
        })}
      </ul>
      <Read title={open === 0 ? "Le bon chemin passe, les six autres s’arrêtent." : `${open} ${open > 1 ? "chemins restent ouverts" : "chemin reste ouvert"}.`} tone={open === 0 ? undefined : open > 3 ? "bad" : "warn"}>{orphan ? "Sans relecture exigée, annuler une approbation ou soumettre les administrateurs à la relecture n’a plus d’effet ici. Les réglages s’appuient les uns sur les autres." : open === 0 ? "Reste ce qu’aucun réglage ne remplace : une relecture faite avec attention." : "Cochez un réglage et regardez quelle tentative il arrête. Chacun ferme une porte différente."}</Read>
    </Box>
  );
}

/* Testing tools: who usually sees what. */

type Tool = "sast" | "dast" | "iast" | "sca" | "human";
const TOOLS: { id: Tool; name: string }[] = [{ id: "sast", name: "SAST" }, { id: "dast", name: "DAST" }, { id: "iast", name: "IAST" }, { id: "sca", name: "SCA" }, { id: "human", name: "Une personne" }];
const FLAWS: { name: string; by: Tool[]; why: string }[] = [
  { name: "Une saisie collée dans une requête SQL", by: ["sast", "dast", "iast", "human"], why: "SAST suit la donnée dans le code. DAST envoie une apostrophe et regarde la réponse. IAST voit la requête se construire. Le défaut classique, visible de partout." },
  { name: "La même erreur, dans une page que personne ne teste", by: ["sast", "human"], why: "DAST ne connaît pas cette adresse, et IAST attend qu’un test y passe. SAST lit tout le code, appelé ou non." },
  { name: "Un en-tête de sécurité absent du serveur web", by: ["dast", "human"], why: "Ce réglage vit sur le serveur, pas dans le code de l’application. Il faut regarder la vraie réponse." },
  { name: "Une bibliothèque avec une faille publiée", by: ["sca"], why: "SCA compare vos versions à une base de failles connues. Les autres lisent ou essaient votre code. Un DAST reconnaît parfois une vieille bibliothèque visible dans la page, pas celles du serveur." },
  { name: "Un algorithme de hachage dépassé", by: ["sast", "iast", "human"], why: "L’appel est visible dans le code, et pendant l’exécution. Du dehors, la page répond normalement : DAST n’a rien à voir." },
  { name: "Une page de test restée en ligne", by: ["dast", "human"], why: "DAST essaie des adresses courantes. Dans le code, cette page a l’air d’une page comme une autre." },
  { name: "Le dossier d’un autre, en changeant un numéro", by: ["human"], why: "Pour un outil, la réponse est une page correcte. Il ne sait pas à qui appartient ce dossier. Un DAST réglé avec deux comptes peut parfois le trouver." },
  { name: "Un code promo qui s’applique deux fois", by: ["human"], why: "Le programme fait ce qui est écrit. C’est la règle qui est fausse, et la règle n’est écrite nulle part dans le code." },
];

function Outils() {
  const [on, setOn] = useState<Tool[]>(["sast", "dast"]);
  const [at, setAt] = useState(6);
  const seen = FLAWS.map((f) => f.by.some((t) => on.includes(t)));
  const n = seen.filter(Boolean).length;
  const flaw = FLAWS[at];
  return (
    <Box note="Ce que chaque famille voit en général. Un produit donné, bien réglé, peut faire mieux ; mal réglé, il fait moins bien.">
      <div className="at-pick" role="group" aria-label="Vos moyens"><span>Vos moyens</span>{TOOLS.map((t) => <button key={t.id} type="button" aria-pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((o) => o !== t.id) : [...on, t.id])}>{t.name}</button>)}</div>
      <p className="at-hint">Touchez une faille pour savoir pourquoi. <span>{n} sur {FLAWS.length} vues</span></p>
      <div style={{ display: "grid", gap: 6 }} role="group" aria-label="Huit failles">
        {FLAWS.map((f, i) => <button key={f.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)} style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: 10, minHeight: 44, textAlign: "left", font: "inherit", color: INK, cursor: "pointer", background: WHITE, borderRadius: 8, border: `2px solid ${i === at ? INK2 : PALE}`, borderLeft: `6px solid ${seen[i] ? GREEN : CORAL}`, padding: "7px 10px", lineHeight: 1.3 }}><span>{f.name}</span><b style={{ color: seen[i] ? GREEN : RED, fontSize: 14 }}>{seen[i] ? "Vue" : "Manquée"}</b></button>)}
      </div>
      <Read title={`${flaw.name} : ${flaw.by.map((t) => (t === "human" ? "une personne" : t.toUpperCase())).join(", ")}.`} tone={seen[at] ? undefined : "warn"}>{flaw.why}</Read>
      {!on.includes("human") && on.length === 4 && <Read title="Les quatre outils, et deux failles passent encore." tone="bad">Elles tiennent au sens de l’application. Il faut quelqu’un qui sache ce qui est normal.</Read>}
    </Box>
  );
}

/* A real little fuzzer: the same draw each time, so the figures can be compared. */

type Way = "random" | "mutate" | "guided" | "format";
const WAYS: { id: Way; name: string }[] = [{ id: "random", name: "Au hasard" }, { id: "mutate", name: "Déformer un exemple" }, { id: "guided", name: "Garder ce qui avance" }, { id: "format", name: "Suivre le format" }];
const COUNTS = [100, 500, 2000, 5000, 20000, 60000];
/** "TM", type, length of what follows, three data bytes, sum of the seven others. */
const total = (b: number[]) => b.slice(0, 7).reduce((s, v) => (s + v) % 256, 0);
const seal = (b: number[]) => [...b.slice(0, 7), total(b)];
const SEED = seal([84, 77, 1, 4, 10, 20, 30, 0]);

/** How many doors of the program this input opens, in order. */
function depth(b: number[], sum: boolean) {
  const doors = [b[0] === 84, b[1] === 77, b[2] >= 1 && b[2] <= 3, b[3] === 4, ...(sum ? [b[7] === total(b)] : []), b[2] === 2, b[4] >= 240, b[5] >= 200];
  const shut = doors.indexOf(false);
  return shut < 0 ? doors.length : shut;
}

function campaign(way: Way, tries: number, sum: boolean, fix: boolean) {
  let s = 2026;
  const rnd = (n: number) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * n); };
  const doors = sum ? 8 : 7;
  const first: number[] = Array(doors).fill(0), count: number[] = Array(doors).fill(0);
  const corpus = [SEED];
  let best = depth(SEED, sum);
  for (let t = 1; t <= tries; t++) {
    let b: number[];
    if (way === "random") b = Array.from({ length: 8 }, () => rnd(256));
    else if (way === "format") b = [84, 77, 1 + rnd(3), 4, rnd(256), rnd(256), rnd(256), 0];
    else {
      b = [...(way === "guided" ? corpus[rnd(corpus.length)] : SEED)];
      for (let k = 1 + rnd(2); k > 0; k--) { const at = rnd(8), how = rnd(3); b[at] = how === 0 ? rnd(256) : how === 1 ? b[at] ^ (1 << rnd(8)) : (b[at] + (rnd(2) ? 1 : 255)) % 256; }
    }
    if (way === "format" || (fix && way !== "random")) b = seal(b);
    const d = depth(b, sum);
    for (let k = 0; k < d; k++) { count[k]++; if (!first[k]) first[k] = t; }
    if (way === "guided" && d > best) { best = d; corpus.push(b); }
  }
  return { first, count };
}

function Fuzz() {
  const [way, setWay] = useState<Way>("mutate");
  const [n, setN] = useState(2);
  const [sum, setSum] = useState(false);
  const [fix, setFix] = useState(false);
  const tries = COUNTS[n];
  const { first, count } = useMemo(() => campaign(way, tries, sum, fix), [way, tries, sum, fix]);
  const names = ["Commence par T", "Puis par M", "Type connu : 1, 2 ou 3", "Longueur juste", ...(sum ? ["Somme de contrôle juste"] : []), "Type 2 : une liste", "Liste de 240 éléments ou plus", "Défaut : lecture hors du fichier"];
  const reached = first.filter(Boolean).length, crash = first[first.length - 1] > 0;
  const fig = (v: number) => v.toLocaleString("fr-FR");
  const stuckOnSum = sum && !fix && (way === "mutate" || way === "guided") && !crash;
  const read = crash ? { title: `Le programme tombe à l’essai n°\u00a0${fig(first[first.length - 1])}.`, text: way === "format" ? "Le robot connaît le format : presque tout passe les premières portes. En échange, il n’essaie pas les fichiers mal formés, où d’autres défauts se cachent." : way === "guided" ? "Chaque entrée qui ouvre une porte devient un nouveau point de départ. Il avance par petits pas, sans connaître le format." : "Un coup de chance, après beaucoup d’essais.", tone: undefined }
    : stuckOnSum ? { title: "Presque tout s’arrête à la somme de contrôle.", text: "Un octet changé, et la somme ne correspond plus. Le code qui suit n’est presque pas essayé : apprenez au robot à la recalculer.", tone: "bad" as const }
      : way === "random" ? { title: "Il reste sur le pas de la porte.", text: "Deux lettres justes au hasard : une chance sur 65 536. Le programme n’est pas solide pour autant, il n’a pas été essayé en profondeur.", tone: "bad" as const }
        : way === "mutate" ? { title: "Il entre, puis tourne en rond.", text: "Il part toujours du même exemple et change un ou deux octets. Le défaut en demande trois d’un coup : il lui faut garder ses progrès.", tone: "warn" as const }
          : { title: "Pas encore.", text: "Il progresse. Donnez-lui plus d’essais.", tone: "warn" as const };
  return (
    <Box note="Simulation réelle d’un petit programme fictif, à tirage fixe : les mêmes réglages donnent les mêmes chiffres. Un vrai lecteur de fichiers a des milliers de portes.">
      <Choice<Way> label="Le robot" options={WAYS} value={way} onChange={setWay} />
      <Slider label="Nombre d’essais" value={n} show={fig(tries)} min={0} max={COUNTS.length - 1} onChange={setN} />
      <Check label="Le programme vérifie une somme de contrôle" checked={sum} onChange={setSum} />
      {sum && (way === "mutate" || way === "guided") && <Check label="Le robot la recalcule avant l’envoi" checked={fix} onChange={setFix} />}
      <ol style={{ ...LIST, gap: 5 }} aria-label={`Portes ouvertes : ${reached} sur ${names.length}`}>
        {names.map((name, k) => {
          const got = first[k] > 0, last = k === names.length - 1;
          return <li key={name} style={{ display: "grid", gridTemplateColumns: "22px 1fr auto", alignItems: "center", gap: 8, background: got ? (last ? ROSE : SOFT) : WHITE, borderRadius: 6, padding: "5px 9px", border: `1.5px solid ${got ? (last ? RED : BRIGHT) : STEEL}` }}>
            <svg viewBox="0 0 22 28" width="22" height="28" aria-hidden><rect x="2" y="2" width="18" height="24" rx="2" fill={got ? INK2 : STEEL} />{got ? <path d="M4 4 l9 4 v20 l-9 -3z" fill={last ? CORAL : BRIGHT} /> : <circle cx="15" cy="15" r="1.8" fill={INK2} />}</svg>
            <span style={{ lineHeight: 1.25 }}>{name}</span><small style={{ textAlign: "right" }}>{got ? `${fig(count[k])} fois` : "fermée"}</small>
          </li>;
        })}
      </ol>
      <Read title={read.title} tone={read.tone}>{read.text}</Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { maturite: Maturite, defaut: Defaut, memoire: Memoire, branche: Branche, outils: Outils, fuzz: Fuzz, objet: Objet };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
