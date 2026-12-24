"use client";

import { Bug, Dices, Landmark, ListChecks, Lock, type LucideIcon, Radar, RotateCcw, Search, Server, ShieldCheck, ShieldOff, Siren, TriangleAlert, UserRound, VenetianMask, Zap } from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";

import { fr } from "@/lib/atlas/typography";

import { Cover } from "../controls";
import { BRIGHT, CORAL, INK } from "../person";
import { Player, useFirstSight, usePlayer } from "../player";

/**
 * The whole world of risk on one map: who threatens what, through which weakness,
 * how a level comes out of it, and what the answers change. The second story walks
 * the six functions of the NIST CSF 2.0 over the same map.
 */

type NodeId = "owner" | "asset" | "vuln" | "threat" | "agent" | "risk" | "impact" | "odds" | "answers" | "controls";
type EdgeId = "classe" | "presente" | "affecte" | "execute" | "exploite" | "compromet" | "produit" | "expose" | "calcule" | "traite" | "influence" | "applique" | "reduit";

const NODES: Record<NodeId, { name: string; icon: LucideIcon }> = {
  owner: { name: "Propriétaire", icon: UserRound }, asset: { name: "Actif", icon: Server }, vuln: { name: "Vulnérabilité", icon: ShieldOff }, threat: { name: "Menace", icon: Bug }, agent: { name: "Agent", icon: VenetianMask },
  risk: { name: "Risque", icon: TriangleAlert }, impact: { name: "Impact", icon: Zap }, odds: { name: "Vraisemblance", icon: Dices }, answers: { name: "Réponses", icon: ListChecks }, controls: { name: "Contrôles", icon: ShieldCheck },
};
const WORDS: Record<EdgeId, string> = { classe: "classe", presente: "présente", affecte: "affecte", execute: "exécute, crée", exploite: "exploite", compromet: "compromet", produit: "produit", expose: "expose", calcule: "donnent le niveau", traite: "traitent", influence: "influencent", applique: "applique", reduit: "réduisent" };
const ANSWERS = ["Éviter", "Accepter", "Transférer", "Réduire"];

type Place = [x: number, y: number, w: number, h: number];
type Label = [x: number, y: number, anchor?: "start" | "middle" | "end"];
type Layout = { id: string; w: number; h: number; nodes: Record<NodeId, Place>; group: Place; cross: [number, number][]; edges: Record<EdgeId, { d: string[]; at: Label; say?: string }> };

/** Two drawings of the same map: one for a wide page, one for a phone held upright. Places are centres. */
const WIDE: Layout = {
  id: "large", w: 982, h: 508, group: [621, 395, 292, 68], cross: [[470, 290], [620, 346]],
  nodes: { owner: [355, 28, 150, 42], asset: [355, 130, 184, 78], vuln: [285, 240, 164, 44], threat: [285, 340, 150, 44], agent: [62, 340, 108, 44], risk: [620, 290, 150, 64], impact: [541, 395, 112, 44], odds: [681, 395, 152, 44], answers: [908, 330, 126, 178], controls: [620, 482, 150, 44] },
  edges: {
    classe: { d: ["M355 49 V88"], at: [364, 74] },
    presente: { d: ["M340 169 V215"], at: [348, 198] },
    affecte: { d: ["M240 218 V145 Q240 130 252 130 H260"], at: [232, 186, "end"] },
    execute: { d: ["M116 340 H207"], at: [162, 329, "middle"] },
    exploite: { d: ["M290 318 V265"], at: [312, 296] },
    compromet: { d: ["M228 318 V304 Q228 294 218 294 H170 Q158 294 158 282 V122 Q158 110 170 110 H260"], at: [150, 214, "end"] },
    produit: { d: ["M367 240 H458 Q470 240 470 252 V276", "M360 340 H458 Q470 340 470 328 V304", "M484 290 H542"], at: [512, 280, "middle"] },
    expose: { d: ["M620 258 V142 Q620 130 608 130 H450"], at: [628, 196] },
    calcule: { d: ["M541 373 V358 Q541 346 553 346 H606", "M681 373 V358 Q681 346 669 346 H634", "M620 332 V325"], at: [682, 340] },
    traite: { d: ["M845 290 H698"], at: [771, 280, "middle"] },
    influence: { d: ["M845 395 H770"], at: [807, 384, "middle"] },
    applique: { d: ["M908 419 V470 Q908 482 896 482 H698"], at: [790, 472, "middle"] },
    reduit: { d: ["M620 460 V432"], at: [629, 451] },
  },
};
const TALL: Layout = {
  id: "etroit", w: 360, h: 606, group: [273, 376, 153, 96], cross: [[222, 256], [300, 311]],
  nodes: { owner: [180, 22, 150, 36], asset: [180, 112, 172, 74], vuln: [110, 214, 152, 40], threat: [110, 300, 130, 40], agent: [110, 380, 130, 40], risk: [301, 256, 100, 62], impact: [275, 352, 130, 38], odds: [273, 400, 144, 38], answers: [94, 522, 154, 154], controls: [292, 577, 120, 40] },
  edges: {
    classe: { d: ["M180 40 V72"], at: [188, 61] },
    presente: { d: ["M142 149 V190"], at: [149, 175] },
    affecte: { d: ["M60 194 V126 Q60 114 72 114 H90"], at: [68, 172] },
    execute: { d: ["M110 360 V323"], at: [118, 346], say: "exécute" },
    exploite: { d: ["M110 280 V237"], at: [131, 262] },
    compromet: { d: ["M45 300 H30 Q18 300 18 288 V104 Q18 92 30 92 H90"], at: [22, 262] },
    produit: { d: ["M186 214 H210 Q222 214 222 226 V244", "M175 300 H210 Q222 300 222 288 V268", "M234 256 H248"], at: [230, 214] },
    expose: { d: ["M320 225 V124 Q320 112 308 112 H270"], at: [313, 172, "end"] },
    calcule: { d: ["M300 333 V323", "M345 400 Q354 400 354 390 V322 Q354 311 344 311 H312", "M300 300 V290"], at: [0, 0] },
    traite: { d: ["M94 445 V434 Q94 425 104 425 H176 Q187 425 187 414 V319 Q187 309 197 309 H252 Q262 309 262 299 V291"], at: [102, 419] },
    influence: { d: ["M171 478 H226 Q236 478 236 468 V428"], at: [176, 494] },
    applique: { d: ["M171 577 H229"], at: [200, 567, "middle"] },
    reduit: { d: ["M290 557 V428"], at: [297, 512] },
  },
};

type Badge = { icon: LucideIcon; on: NodeId | EdgeId };
type Step = { title: string; text: string; here: string; nodes: NodeId[]; edges: EdgeId[]; level?: number; badges?: Badge[] };

const BIRTH: Step[] = [
  { title: "L’actif et son propriétaire", text: "Tout part de ce qui a de la valeur. Le propriétaire classe l’actif : que coûterait une perte de confidentialité, d’intégrité ou de disponibilité ?", here: "Le portail des adhérents. Lina, côté métier, en répond.", nodes: ["owner", "asset"], edges: ["classe"] },
  { title: "La vulnérabilité", text: "L’actif présente une faiblesse, et cette faiblesse l’affecte. Seule, elle ne cause encore aucun dégât.", here: "Un correctif attend depuis deux mois sur le serveur du portail.", nodes: ["asset", "vuln"], edges: ["presente", "affecte"] },
  { title: "L’agent et la menace", text: "Un agent crée la menace ou l’exécute. C’est un criminel, un employé distrait ou un orage. On ne le choisit pas.", here: "Un groupe de criminels lance un rançongiciel.", nodes: ["agent", "threat"], edges: ["execute"] },
  { title: "L’exploitation", text: "La menace exploite la vulnérabilité, et l’actif est compromis. S’il manque l’une des deux, rien ne se passe.", here: "Le rançongiciel passerait par le correctif manquant.", nodes: ["threat", "vuln", "asset"], edges: ["exploite", "compromet"] },
  { title: "Le risque", text: "Une menace et une vulnérabilité qui se rencontrent produisent un risque. Il expose l’actif avant même que quelque chose arrive.", here: "« Les dossiers pourraient rester bloqués plusieurs jours. »", nodes: ["threat", "vuln", "risk", "asset"], edges: ["produit", "expose"], level: 0.5 },
  { title: "Le niveau du risque", text: "On estime l’impact et la vraisemblance. Ensemble, ils donnent un niveau, donc un ordre : par quel risque commencer ?", here: "Impact fort, vraisemblance forte : en haut de la liste.", nodes: ["impact", "odds", "risk"], edges: ["calcule"], level: 0.9 },
  { title: "La réponse", text: "Éviter, accepter, transférer ou réduire. Le propriétaire du risque choisit, et son choix change l’impact ou la vraisemblance.", here: "Réduire, et assurer une partie de la perte.", nodes: ["answers", "risk", "impact", "odds"], edges: ["traite", "influence"], level: 0.9 },
  { title: "Les contrôles", text: "Réduire, c’est appliquer des contrôles : ils font baisser la vraisemblance, l’impact, ou les deux. Ce qui reste est le risque résiduel.", here: "Correctif posé, sauvegardes hors ligne. Le niveau redescend.", nodes: ["answers", "controls", "impact", "odds", "risk"], edges: ["applique", "reduit"], level: 0.35 },
];

type Function = Step & { name: string; en: string; type: string; icon: LucideIcon; color: string };
/** One colour per function, in the spirit of the NIST wheel. */
const CSF: Function[] = [
  { name: "Gouverner", en: "Govern", type: "directif", icon: Landmark, color: "#e8d44d", title: "Gouverner (Govern)", text: "Fixer la stratégie, la tolérance au risque, les rôles et la politique. Cette fonction est au centre : elle guide les cinq autres.", here: "Nadège l’écrit : pas plus de quatre heures d’arrêt pour le portail.", nodes: ["owner", "answers"], edges: ["classe", "traite"], level: 0.9, badges: [{ icon: Landmark, on: "owner" }, { icon: Landmark, on: "answers" }] },
  { name: "Identifier", en: "Identify", type: "avant tout contrôle", icon: Search, color: "#4aa3df", title: "Identifier (Identify)", text: "Savoir ce que l’on possède et ce qui le menace : actifs, fournisseurs, faiblesses, menaces, risques. On ne protège pas ce que l’on ignore.", here: "L’inventaire montre le portail, et son correctif en retard.", nodes: ["asset", "vuln", "threat", "agent", "risk", "impact", "odds"], edges: ["presente", "execute", "produit", "calcule"], level: 0.9, badges: [{ icon: Search, on: "asset" }, { icon: Search, on: "vuln" }, { icon: Search, on: "risk" }] },
  { name: "Protéger", en: "Protect", type: "préventif, dissuasif", icon: Lock, color: "#a98fd8", title: "Protéger (Protect)", text: "Empêcher, ou rendre plus difficile : accès, formation, données, correctifs. La flèche « exploite » se coupe, la vraisemblance baisse.", here: "Le correctif est posé, l’accès demande une clé FIDO2.", nodes: ["controls", "vuln", "odds"], edges: ["exploite", "reduit"], level: 0.6, badges: [{ icon: Lock, on: "exploite" }, { icon: Lock, on: "odds" }] },
  { name: "Détecter", en: "Detect", type: "détectif", icon: Radar, color: "#f2a33c", title: "Détecter (Detect)", text: "Trouver et analyser les signes d’une attaque. Rien n’est encore arrêté, mais chaque heure gagnée réduit la facture.", here: "Oumar voit des fichiers renommés par centaines.", nodes: ["controls", "threat"], edges: ["compromet"], level: 0.55, badges: [{ icon: Radar, on: "threat" }, { icon: Radar, on: "compromet" }] },
  { name: "Répondre", en: "Respond", type: "correctif", icon: Siren, color: "#e2725b", title: "Répondre (Respond)", text: "Agir sur l’incident détecté : le contenir, l’analyser, prévenir ceux qui doivent l’être. L’impact cesse de grandir.", here: "Le serveur est isolé du réseau en dix minutes.", nodes: ["controls", "impact"], edges: ["compromet", "reduit"], level: 0.45, badges: [{ icon: Siren, on: "compromet" }, { icon: Siren, on: "impact" }] },
  { name: "Rétablir", en: "Recover", type: "récupération", icon: RotateCcw, color: "#4fb477", title: "Rétablir (Recover)", text: "Remettre en service ce qui a été touché, et tenir informés ceux qui attendent. L’actif retrouve sa valeur, l’impact se referme.", here: "Le portail repart d’une sauvegarde vérifiée, en trois heures.", nodes: ["controls", "asset", "impact"], edges: ["reduit"], level: 0.3, badges: [{ icon: RotateCcw, on: "asset" }, { icon: RotateCcw, on: "impact" }] },
];

const STORIES = [{ name: "Comment naît un risque", steps: BIRTH }, { name: "Le NIST CSF 2.0 sur la carte", steps: CSF as Step[] }];

/** Where a badge sits: on the corner of a box, or in the middle of an arrow. */
const ON_EDGE: Record<string, Partial<Record<EdgeId, [number, number]>>> = { large: { exploite: [290, 291], compromet: [158, 160] }, etroit: { exploite: [110, 259], compromet: [18, 200] } };
const spot = (map: Layout, on: Badge["on"]): [number, number] => (on in map.nodes ? [map.nodes[on as NodeId][0] + map.nodes[on as NodeId][2] / 2 - 6, map.nodes[on as NodeId][1] - map.nodes[on as NodeId][3] / 2 + 2] : ON_EDGE[map.id][on as EdgeId]!);

function Drawing({ map, steps, step, color, onNode }: { map: Layout; steps: Step[]; step: number; color?: string; onNode: (id: NodeId) => void }) {
  const now = steps[step], told = color ? undefined : steps.slice(0, step);
  const look = (kind: "nodes" | "edges", id: string) => ((now[kind] as string[]).includes(id) ? "now" : !told || told.some((s) => (s[kind] as string[]).includes(id)) ? "past" : "next");
  const small = map.id === "etroit", known = look("nodes", "risk") !== "next" && now.level !== undefined;
  return (
    <svg viewBox={`0 -14 ${map.w} ${map.h + 14}`} className="at-risk-map" data-map={map.id} aria-hidden focusable="false">
      <defs>{(["now", "past", "next"] as const).map((s) => <marker key={s} id={`fleche-${map.id}-${s}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 L10 5 L0 10z" data-look={s} /></marker>)}</defs>
      <rect x={map.group[0] - map.group[2] / 2} y={map.group[1] - map.group[3] / 2} width={map.group[2]} height={map.group[3]} rx="10" className="at-risk-group" />
      {(Object.keys(map.edges) as EdgeId[]).map((id) => {
        const { d, at: [x, y, anchor], say } = map.edges[id], s = look("edges", id);
        return <g key={id} className="at-risk-edge" data-look={s}>{d.map((p, i) => <path key={p} d={p} markerEnd={i === d.length - 1 ? `url(#fleche-${map.id}-${s})` : undefined} />)}{s === "now" && d.map((p) => <path key={`${step}${p}`} className="at-risk-run" d={p} />)}{x > 0 && <text x={x} y={y} textAnchor={anchor ?? "start"}>{say ?? WORDS[id]}</text>}</g>;
      })}
      {map.cross.map(([x, y], i) => <g key={i} className="at-risk-cross" data-look={look("edges", i ? "calcule" : "produit")}><circle cx={x} cy={y} r={small ? 11 : 14} /><path d={`M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8`} /></g>)}
      {(Object.keys(map.nodes) as NodeId[]).map((id) => {
        const [x, y, w, h] = map.nodes[id], { name, icon: Icon } = NODES[id], s = look("nodes", id), l = x - w / 2, t = y - h / 2;
        const top = id === "answers" ? t + (small ? 19 : 22) : id === "asset" ? y + (small ? 15 : 16) : id === "risk" ? y - 8 : y;
        const long = name.length * 8.4 + 25, start = x - long / 2;
        return (
          <g key={id} className="at-risk-node" data-look={s} onClick={() => onNode(id)}>
            <rect x={l} y={t} width={w} height={h} rx="10" />
            <Icon x={start} y={top - 10} width={20} height={20} strokeWidth={2.2} />
            <text x={start + 26} y={top + 5}>{name}</text>
            {id === "asset" && ["C", "I", "D"].map((c, i) => <g key={c} className="at-risk-cid"><circle cx={x + (i - 1) * 38} cy={y - 16} r="12" /><text x={x + (i - 1) * 38} y={y - 11.5} textAnchor="middle">{c}</text></g>)}
            {id === "risk" && <><rect x={l + 12} y={y + 11} width={w - 24} height="8" rx="4" className="at-risk-track" /><rect x={l + 12} y={y + 11} width={(w - 24) * (known ? now.level! : 0)} height="8" rx="4" className="at-risk-level" fill={now.level! > 0.7 ? CORAL : now.level! > 0.4 ? "#f6b73c" : BRIGHT} /></>}
            {id === "answers" && ANSWERS.map((a, i) => { const H = small ? 25 : 30, Y = t + (small ? 38 : 44) + i * (H + (small ? 3 : 3)); return <g key={a} className="at-risk-answer" data-on={(i === 3 && now.edges.includes("applique")) || undefined}><rect x={l + 9} y={Y} width={w - 18} height={H} rx="7" /><text x={x} y={Y + H / 2 + 5} textAnchor="middle">{a}</text></g>; })}
          </g>
        );
      })}
      {now.badges?.map(({ icon: Icon, on }, i) => { const [x, y] = spot(map, on); return <g key={i} className="at-risk-badge" style={{ transform: `translate(${x}px, ${y}px)` }}><circle r="15" fill={color} stroke={INK} strokeWidth="2.5" /><Icon x={-9} y={-9} width={18} height={18} color={INK} strokeWidth={2.4} /></g>; })}
    </svg>
  );
}

function Story({ which, from, starts, onNode, onFunction }: { which: number; from: number; starts: boolean; onNode: (id: NodeId) => void; onFunction: (i: number) => void }) {
  const { steps } = STORIES[which];
  const player = usePlayer(steps.map((s) => s.text + s.here), starts, [], from);
  const box = useFirstSight<HTMLDivElement>(() => { if (which === 0 && player.step === 0 && !player.playing) player.play(); });
  const { step } = player, color = which ? CSF[step].color : undefined;
  const go = (i: number) => (which ? player.go(i) : onFunction(i));
  return (
    <div ref={box}>
      {[WIDE, TALL].map((map) => <Drawing key={map.id} map={map} steps={steps} step={step} color={color} onNode={onNode} />)}
      <div className="at-csf" role="group" aria-label={fr("Les six fonctions du NIST CSF 2.0")}>
        {CSF.map(({ name, en, type, icon: Icon, color: c }, i) => <button key={en} type="button" aria-pressed={which === 1 && i === step} style={{ "--c": c } as CSSProperties} onClick={() => go(i)}><Icon aria-hidden /><span><strong>{name}</strong><small lang="en">{en}</small><small>{type}</small></span></button>)}
      </div>
      <div className="at-tellings" aria-live={player.playing ? "off" : "polite"}>
        {steps.map((s, i) => <div key={s.title} data-on={i === step || undefined} aria-hidden={i !== step || undefined} inert={i !== step || undefined}><p className="at-told-title"><b>{i + 1}</b>{s.title}</p><p><Cover>{fr(s.text)}</Cover></p><p className="at-risk-here"><b>{fr("À la mutuelle :")}</b> {fr(s.here)}</p></div>)}
      </div>
      <Player {...player} />
    </div>
  );
}

export function RiskWorld(): ReactNode {
  const [at, setAt] = useState({ which: 0, from: 0, starts: false, turn: 0 });
  const open = (which: number, from: number, starts: boolean) => setAt({ which, from, starts, turn: at.turn + 1 });
  return (
    <div className="at-widget at-risk">
      <div className="at-cases" role="group" aria-label="Choisir l’histoire">{STORIES.map((s, i) => <button key={s.name} type="button" aria-pressed={i === at.which} onClick={() => open(i, 0, true)}>{s.name}</button>)}</div>
      <Story key={at.turn} which={at.which} from={at.from} starts={at.starts} onFunction={(i) => open(1, i, false)} onNode={(id) => open(0, BIRTH.findIndex((s) => s.nodes.includes(id)), false)} />
    </div>
  );
}
