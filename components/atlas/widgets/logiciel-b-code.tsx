"use client";

import { useState } from "react";

import { AMBER, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";

/** Room failles: the query, the stack and the neighbour's file. Every input is a preset: nothing typed is ever read. */

const RED = "#a83f29", ROSE = "#f8ddd6", LEAF = "#0d6d5b";
const drawing = { width: "100%", maxWidth: 440, height: "auto" } as const;

/* The query: what the database takes for an order, and what it takes for a value. */

type Style = "colle" | "echappe" | "prepare";
type Part = { text: string; order: boolean };
type Outcome = { rows: number[]; error?: string };
const MEMBERS = [{ num: 101, name: "Amadou", plan: "Solo" }, { num: 102, name: "D'Almeida", plan: "Famille" }, { num: 103, name: "Koné", plan: "Famille" }, { num: 104, name: "Sagna", plan: "Solo" }];
const ALL = [0, 1, 2, 3];
type Entry = { id: string; field: "nom" | "num"; text: string; tail: number; escaped: string; results: Record<Style, Outcome> };
/** `tail`: how many of the last signs become orders when the text is glued; the outcomes are written by hand. */
const ENTRIES: Entry[] = [
  { id: "amadou", field: "nom", text: "Amadou", tail: 0, escaped: "Amadou", results: { colle: { rows: [0] }, echappe: { rows: [0] }, prepare: { rows: [0] } } },
  { id: "almeida", field: "nom", text: "D'Almeida", tail: 8, escaped: "D''Almeida", results: { colle: { rows: [], error: "syntax error at or near \"Almeida\"" }, echappe: { rows: [1] }, prepare: { rows: [1] } } },
  { id: "ecole", field: "nom", text: "' OR '1'='1", tail: 11, escaped: "'' OR ''1''=''1", results: { colle: { rows: ALL }, echappe: { rows: [] }, prepare: { rows: [] } } },
  { id: "n104", field: "num", text: "104", tail: 0, escaped: "104", results: { colle: { rows: [3] }, echappe: { rows: [3] }, prepare: { rows: [3] } } },
  { id: "n1", field: "num", text: "104 OR 1=1", tail: 7, escaped: "104 OR 1=1", results: { colle: { rows: ALL }, echappe: { rows: ALL }, prepare: { rows: [], error: "un entier était attendu" } } },
];

function lesson(e: Entry, style: Style): { title: string; text: string; tone?: "bad" | "warn" } {
  if (style === "prepare") {
    if (e.id === "ecole") return { title: "Aucun adhérent ne s’appelle ainsi.", text: "Tout le texte est resté une donnée, apostrophes comprises. La base l’a comparé aux noms, et n’a rien trouvé." };
    if (e.id === "n1") return { title: "Ce n’est pas un nombre.", text: "L’emplacement attend un entier. La valeur est écartée avant toute recherche." };
    return { title: "Une ligne, la bonne.", text: "Le modèle est parti seul, la valeur à part. Que le nom contienne une apostrophe ou non ne change rien." };
  }
  if (e.id === "amadou" || e.id === "n104") return { title: "Tout semble marcher.", text: "Avec une valeur ordinaire, les trois écritures donnent le même résultat. C’est pourquoi le défaut passe les essais courants." };
  if (e.id === "almeida") return style === "colle" ? { title: "Une adhérente bien réelle, et une erreur.", text: "L’apostrophe de son nom a fermé le texte. La suite est lue comme du SQL. Une erreur de ce genre signale une requête à réécrire.", tone: "warn" } : { title: "L’apostrophe est doublée, le nom retrouvé.", text: "L’échappement fonctionne ici. Il faut penser à le faire partout, avec les règles exactes de cette base." };
  if (e.id === "ecole") return style === "colle" ? { title: "Quatre fiches au lieu d’une.", text: "L’apostrophe ferme le texte, et la suite ajoute une condition vraie pour chaque ligne. La donnée est devenue un ordre.", tone: "bad" } : { title: "L’échappement a tenu, cette fois.", text: "Les apostrophes sont doublées, la base cherche ce nom étrange. Essayez maintenant le champ « numéro »." };
  return style === "colle" ? { title: "Même sans apostrophe.", text: "Dans un nombre, il n’y a pas de guillemet à fermer. La condition ajoutée est lue directement, et toutes les fiches sortent.", tone: "bad" } : { title: "L’échappement n’avait rien à échapper.", text: "Il double les apostrophes, et il n’y en a aucune. Voilà pourquoi il ne remplace pas une requête préparée.", tone: "bad" };
}

export function Requete() {
  const [id, setId] = useState("ecole");
  const [style, setStyle] = useState<Style>("colle");
  const e = ENTRIES.find((x) => x.id === id)!;
  const out = e.results[style];
  const quote = e.field === "nom" && style !== "prepare" ? "'" : "";
  const value = style === "echappe" ? e.escaped : e.text;
  const tail = style === "colle" || (style === "echappe" && e.id === "n1") ? e.tail : 0;
  const parts: Part[] = style === "prepare"
    ? [{ text: `SELECT num, nom, offre FROM adherent WHERE ${e.field} = $1`, order: true }]
    : [{ text: `SELECT num, nom, offre FROM adherent WHERE ${e.field} = ${quote}`, order: true }, { text: value.slice(0, value.length - tail), order: false }, { text: value.slice(value.length - tail), order: true }, { text: quote, order: true }];
  const said = lesson(e, style);
  const mono = { fontFamily: "ui-monospace, Consolas, monospace", fontSize: 14, lineHeight: 1.9, overflowWrap: "anywhere" } as const;
  const data = { background: SOFT, borderBottom: `3px solid ${GREEN}`, padding: "2px 3px", borderRadius: 3, whiteSpace: "pre-wrap" } as const;
  return (
    <Box note="Table inventée, valeurs prédéfinies : rien n’est exécuté ici. Les exemples sont ceux de tous les manuels de défense.">
      <Choice<string> label="Le visiteur écrit" options={ENTRIES.map((x) => ({ id: x.id, name: `${x.field === "nom" ? "Nom" : "Numéro"} : ${x.text}` }))} value={id} onChange={setId} />
      <Choice<Style> label="Le programme" options={[{ id: "colle", name: "colle le texte" }, { id: "echappe", name: "échappe les apostrophes" }, { id: "prepare", name: "prépare la requête" }]} value={style} onChange={setStyle} />
      <div style={{ background: WHITE, borderRadius: 8, padding: "8px 12px", border: `1px solid ${STEEL}` }}>
        <p style={mono}>
          {parts.filter((p) => p.text).map((p, i) => p.order ? <span key={i} style={i > 0 && p.text !== "'" ? { background: ROSE, borderBottom: `3px dashed ${CORAL}`, padding: "2px 3px", borderRadius: 3, whiteSpace: "pre-wrap" } : { whiteSpace: "pre-wrap" }}>{p.text}</span> : <span key={i} style={data}>{p.text}</span>)}
        </p>
        {style === "prepare" && <p style={mono}>$1 = <span style={data}>{e.text}</span></p>}
        <small><span style={{ borderBottom: `3px solid ${GREEN}` }}>Trait plein</span> : une donnée. {tail > 0 && <><span style={{ borderBottom: `3px dashed ${CORAL}` }}>Tirets</span> : du texte saisi, lu comme un ordre.</>}</small>
      </div>
      <svg viewBox="0 0 330 122" role="img" aria-label={out.error ? `Aucune ligne, message : ${out.error}` : `${out.rows.length} ligne${out.rows.length > 1 ? "s" : ""} sur 4 renvoyée${out.rows.length > 1 ? "s" : ""} : ${out.rows.map((i) => MEMBERS[i].name).join(", ") || "aucune"}`} style={drawing}>
        {MEMBERS.map((m, i) => { const lit = out.rows.includes(i); const leak = out.rows.length > 1; return (
          <g key={m.num} transform={`translate(4 ${4 + i * 29})`}>
            <rect width="322" height="25" rx="4" fill={lit ? (leak ? ROSE : SOFT) : WHITE} stroke={lit ? (leak ? CORAL : GREEN) : STEEL} strokeWidth={lit ? 2 : 1} />
            <text x="12" y="17" fontSize="13" fill={INK} opacity={lit ? 1 : 0.55}>{m.num}</text><text x="60" y="17" fontSize="13" fontWeight={lit ? 700 : 400} fill={INK} opacity={lit ? 1 : 0.55}>{m.name.replace("'", "’")}</text><text x="170" y="17" fontSize="13" fill={INK} opacity={lit ? 1 : 0.55}>{m.plan}</text>
            {lit && <text x="314" y="17" textAnchor="end" fontSize="12" fontWeight="700" fill={leak ? RED : LEAF}>renvoyée</text>}
          </g>
        ); })}
      </svg>
      {out.error && <p className="at-hint">Message de la base : {out.error}</p>}
      <Read title={said.title} tone={said.tone}>{said.text}</Read>
    </Box>
  );
}

/* The stack: sixteen bytes for a name, eight for a guard, eight for an address. */

const LETTERS = "AWADIOPDEMBASEYNDIAYETOUREKONEBA";

export function Pile() {
  const [size, setSize] = useState(28);
  const [canary, setCanary] = useState(false);
  const [aslr, setAslr] = useState(false);
  const [dep, setDep] = useState(false);
  const [bounds, setBounds] = useState(false);
  const long = size > 15, stopped = bounds && long;
  const written = stopped ? 0 : size + 1; // the closing zero counts
  const over = written > 16, onReturn = written > 24;
  const caught = over && canary, single = written === 17; // one sign too many: only the closing zero leaves the box
  const said: { title: string; text: string; tone?: "bad" | "warn" } = stopped
    ? { title: "Trop long : rien n’est copié.", text: "Le programme compare la longueur à la place disponible, puis demande un nom plus court. C’est la correction de la cause." }
    : !over ? { title: "Tout tient dans la case.", text: "Seize octets, zéro final compris. Allongez le nom d’une seule lettre au-delà de quinze pour voir le débordement commencer." }
    : caught && single ? { title: "Un seul octet de trop, à la limite.", text: "Seul le zéro final déborde (off by one). Le canari le voit si cet octet change. Sous Linux, le premier octet du canari vaut justement zéro : l’écart passe alors inaperçu, et sans dégât.", tone: "warn" }
    : caught ? { title: "Le canari a changé : arrêt immédiat.", text: "Le programme compare la valeur secrète avant de quitter la fonction. Il s’arrête au lieu de sauter n’importe où. Le service est tout de même interrompu.", tone: "warn" }
    : !onReturn ? { title: "La variable voisine est abîmée, en silence.", text: "Aucune alarme : le programme continue avec une valeur fausse. L’adresse de retour n’est pas encore atteinte.", tone: "bad" }
    : aslr && dep ? { title: "L’adresse est écrasée, mais elle mène rarement quelque part.", text: "L’attaquant ne sait pas où viser, et ses données ne s’exécutent pas. Il lui faut une seconde faille, qui révèle une adresse. En attendant, le service tombe.", tone: "warn" }
    : dep ? { title: "Le code apporté ne s’exécute pas.", text: "L’attaquant peut encore enchaîner des morceaux déjà présents dans le programme (ROP), car leur adresse est connue. DEP a besoin de l’ASLR.", tone: "bad" }
    : aslr ? { title: "Il faut deviner l’adresse.", text: "La plupart des essais font tomber le programme. Mais une adresse révélée par une autre faille suffit, et les données du nom sont exécutables.", tone: "bad" }
    : { title: "L’attaquant choisit la suite du programme.", text: "Son texte recouvre l’adresse de retour, et rien n’empêche d’exécuter ce qu’il a déposé. C’est le cas des années 1990.", tone: "bad" };
  const rows = [{ y: 4, name: "Case « nom »", from: 0 }, { y: 36, name: "", from: 8 }, { y: 74, name: canary ? "Canari" : "Variable voisine", from: 16 }, { y: 112, name: "Adresse de retour", from: 24 }];
  return (
    <Box note="Pile simplifiée : sur une vraie machine, l’ordre et la taille des cases dépendent du compilateur.">
      <Slider label="Longueur du nom saisi" value={size} show={`${size} lettre${size > 1 ? "s" : ""}`} min={3} max={31} onChange={setSize} />
      <Check label="Canari (stack canary)" checked={canary} onChange={setCanary} />
      <Check label="ASLR : adresses tirées au hasard" checked={aslr} onChange={setAslr} />
      <Check label="DEP : les données ne s’exécutent pas" checked={dep} onChange={setDep} />
      <Check label="Contrôler la longueur avant de copier" checked={bounds} onChange={setBounds} />
      <svg viewBox="0 0 330 146" role="img" aria-label={stopped ? "Rien n’est écrit dans la pile" : `${written} octets écrits dans une case de 16${onReturn ? ", l’adresse de retour est recouverte" : over ? ", la zone voisine est touchée" : ""}`} style={drawing}>
        {rows.map((r) => (
          <g key={r.from} transform={`translate(4 ${r.y})`}>
            {Array.from({ length: 8 }, (_, k) => { const at = r.from + k, hit = at < written, bad = hit && at >= 16; return (
              <g key={k} transform={`translate(${k * 25} 0)`}>
                <rect width="24" height="28" rx="3" fill={bad ? ROSE : hit ? SOFT : at >= 24 ? "#dbe7f1" : at >= 16 ? (canary ? "#fdf0d0" : PALE) : WHITE} stroke={bad ? CORAL : hit ? GREEN : STEEL} strokeWidth={bad ? 2 : 1.2} />
                <text x="12" y="19" textAnchor="middle" fontSize="13" fontWeight="700" fill={bad ? RED : INK}>{hit ? (at === written - 1 ? "0" : LETTERS[at]) : at >= 24 ? "@" : at >= 16 && canary ? "?" : ""}</text>
              </g>
            ); })}
            {r.name && <text x="208" y={r.from === 0 ? 34 : 18} fontSize="12.5" fontWeight="700" fill={INK2}>{r.name}</text>}
            {r.from >= 16 && written > r.from && <text x="208" y="31" fontSize="12" fill={RED}>recouvert{r.from === 24 ? "e" : r.name === "Canari" ? "" : "e"}</text>}
          </g>
        ))}
      </svg>
      <Read title={said.title} tone={said.tone}>{said.text}</Read>
    </Box>
  );
}

/* The neighbour's file: three questions, and what happens when one is not asked. */

type Who = "anon" | "awa" | "sena";
type Ask = "1042" | "1043" | "export";
type Gate = "oui" | "non" | "absent" | "inutile";
const MARK: Record<Gate, { sign: string; name: string; fill: string; line: string }> = {
  oui: { sign: "✓", name: "oui", fill: SOFT, line: GREEN }, non: { sign: "✕", name: "non", fill: "#fdf0d0", line: AMBER },
  absent: { sign: "?", name: "pas demandé", fill: ROSE, line: CORAL }, inutile: { sign: "·", name: "sans objet", fill: WHITE, line: STEEL },
};

export function Voisin() {
  const [who, setWho] = useState<Who>("awa");
  const [ask, setAsk] = useState<Ask>("1043");
  const [byFunction, setByFunction] = useState(true);
  const [byObject, setByObject] = useState(false);
  const [random, setRandom] = useState(false);
  const mine = who === "awa" ? "1042" : "1043";
  const logged = who !== "anon";
  const mayCall = ask !== "export" || who === "sena";
  const first: Gate = logged ? "oui" : "non";
  const second: Gate = !logged ? "inutile" : !byFunction ? "absent" : mayCall ? "oui" : "non";
  const third: Gate = first === "non" || second === "non" ? "inutile" : !byObject ? "absent" : ask === "export" || ask === mine ? "oui" : "non";
  const served = first === "oui" && second !== "non" && third !== "non";
  const all = ask === "export" && !byObject;
  const due = logged && mayCall && (ask === "export" ? !all : ask === mine);
  const leak = served && !due;
  const answer = !logged ? "401, connexion demandée" : second === "non" ? "403, fonction réservée" : third === "non" ? "404, introuvable" : ask === "export" ? (all ? "Tous les contrats de la mutuelle" : who === "awa" ? "Un export de son seul contrat" : "Les contrats de son portefeuille") : `Le contrat ${ask}`;
  const said: { title: string; text: string; tone?: "bad" | "warn" } = !logged
    ? { title: "La première porte fait son travail.", text: "Sans session, pas de réponse. Mais une fois connecté, il reste deux questions." }
    : leak && !mayCall ? { title: "Une fonction réservée répond à tout le monde.", text: "Amadou n’est pas gestionnaire. Personne ne l’a vérifié : c’est la faille BFLA. Le bouton est absent de son écran, mais l’adresse existe.", tone: "bad" }
    : leak && ask === "export" ? { title: "La bonne fonction, sur trop de dossiers.", text: "La gestionnaire peut exporter son portefeuille, pas celui des autres. Le contrôle de la fonction ne suffit pas.", tone: "bad" }
    : leak && random ? { title: "Plus difficile à trouver, toujours ouvert.", text: "Le numéro ne se devine plus. Mais il voyage dans des courriels, des journaux, des historiques. Celui qui l’obtient entre.", tone: "warn" }
    : leak ? { title: "C’est la faille IDOR, ou BOLA.", text: "La session est valable, la fonction est permise. Personne n’a demandé si ce contrat-là est le sien.", tone: "bad" }
    : served ? (byObject && byFunction ? { title: "Trois questions, trois oui.", text: "Le contrôle ne gêne pas l’usage normal." } : { title: "Rien d’anormal à voir, et c’est le problème.", text: "La demande est légitime, donc le contrôle absent ne se remarque pas. Changez de contrat ou de personne.", tone: "warn" })
    : second === "non" ? { title: "La fonction est réservée.", text: "Le rôle d’adhérent n’ouvre pas l’export. C’est le contrôle par fonction." }
    : { title: "Pas le sien : introuvable.", text: "La réponse est la même que pour un contrat qui n’existe pas. L’essai va au journal." };
  const gates: { name: string; gate: Gate }[] = [{ name: "Connecté ?", gate: first }, { name: "La fonction ?", gate: second }, { name: "Le dossier ?", gate: third }];
  return (
    <Box note="Amadou est adhérent, son contrat est le 1042. Le portefeuille de la gestionnaire contient le 1043.">
      <Choice<Who> label="Qui demande ?" options={[{ id: "awa", name: "Amadou, adhérent" }, { id: "sena", name: "Une gestionnaire" }, { id: "anon", name: "Quelqu’un sans session" }]} value={who} onChange={setWho} />
      <Choice<Ask> label="Quoi ?" options={[{ id: "1042", name: "Le contrat 1042" }, { id: "1043", name: "Le contrat 1043" }, { id: "export", name: "L’export des contrats" }]} value={ask} onChange={setAsk} />
      <Check label="Le serveur vérifie le droit à la fonction" checked={byFunction} onChange={setByFunction} />
      <Check label="Le serveur vérifie le droit sur chaque dossier" checked={byObject} onChange={setByObject} />
      <Check label="Les numéros sont remplacés par des identifiants aléatoires" checked={random} onChange={setRandom} />
      <svg viewBox="0 0 330 92" role="img" aria-label={gates.map((g) => `${g.name} ${MARK[g.gate].name}`).join(", ")} style={drawing}>
        <path d="M4 40 H326" stroke={STEEL} strokeWidth="3" strokeDasharray="5 5" />
        {gates.map((g, i) => { const m = MARK[g.gate]; return (
          <g key={g.name} transform={`translate(${6 + i * 109} 4)`}>
            <rect width="100" height="84" rx="8" fill={m.fill} stroke={m.line} strokeWidth="2" strokeDasharray={g.gate === "absent" ? "6 4" : undefined} />
            <text x="50" y="20" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>{g.name}</text>
            <text x="50" y="54" textAnchor="middle" fontSize="28" fontWeight="700" fill={g.gate === "absent" ? RED : INK2}>{m.sign}</text>
            <text x="50" y="75" textAnchor="middle" fontSize="12" fill={INK}>{m.name}</text>
          </g>
        ); })}
      </svg>
      <p className="at-hint">Réponse du serveur : <span style={{ fontWeight: 700, color: leak ? RED : LEAF }}>{answer}</span></p>
      <Read title={said.title} tone={said.tone}>{said.text}</Read>
    </Box>
  );
}
