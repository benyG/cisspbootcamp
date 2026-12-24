"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, SOFT, STEEL, WHITE } from "../person";
import { Climate, Fire, Power } from "./architecture-b-chantier";
import { Bars, Box, Choice, Read } from "./kit";

const nf = (v: number) => v.toLocaleString("fr-FR");

/* ------------------------------------------------------------------ cloud */

type Model = "home" | "iaas" | "paas" | "saas";
type Layer = "data" | "access" | "config" | "app" | "os" | "virt" | "site";
const LAYERS: { id: Layer; name: string; mine: Model[] }[] = [
  { id: "data", name: "Données", mine: ["home", "iaas", "paas", "saas"] },
  { id: "access", name: "Comptes et accès", mine: ["home", "iaas", "paas", "saas"] },
  { id: "config", name: "Réglages du service", mine: ["home", "iaas", "paas", "saas"] },
  { id: "app", name: "Application", mine: ["home", "iaas", "paas"] },
  { id: "os", name: "Système", mine: ["home", "iaas"] },
  { id: "virt", name: "Virtualisation", mine: ["home"] },
  { id: "site", name: "Machines et bâtiment", mine: ["home"] },
];
const TROUBLES: { id: Layer; name: string; mine: string; theirs: string }[] = [
  { id: "config", name: "Un partage ouvert à tous", mine: "Le service fait ce que vous lui avez demandé. Aucune formule ne vous décharge de vos réglages : c’est à vous de fermer ce partage et de vérifier les autres.", theirs: "" },
  { id: "app", name: "Une faille dans l’application", mine: "C’est votre code, ou un logiciel que vous avez installé. Vous le corrigez, où qu’il tourne.", theirs: "L’application appartient au fournisseur, il la corrige. Vous suivez ses annonces, et vous savez quelles données étaient exposées." },
  { id: "os", name: "Un système sans correctif", mine: "Le système est à vous, ses correctifs aussi. En IaaS, le fournisseur loue la machine, il n’entre pas dedans.", theirs: "Le fournisseur corrige le système. Vous le vérifiez par le contrat et par un rapport d’audit, pas en vous y connectant." },
  { id: "site", name: "Une panne dans le bâtiment", mine: "Le courant, le froid, les disques et les murs sont à vous. C’est le prix de rester chez soi.", theirs: "Le fournisseur répare. Mais l’arrêt est aussi le vôtre : prévoir une seconde zone ou une solution de repli reste votre décision." },
];

function CloudLayers() {
  const [model, setModel] = useState<Model>("iaas");
  const [trouble, setTrouble] = useState<Layer>("os");
  const hit = TROUBLES.find((t) => t.id === trouble)!;
  const count = LAYERS.filter((l) => l.mine.includes(model)).length;
  const mine = LAYERS.find((l) => l.id === trouble)!.mine.includes(model);
  return (
    <Box note="Le partage exact se lit dans le contrat : une base gérée ou une fonction se découpe un peu autrement.">
      <Choice label="La formule" value={model} onChange={setModel} options={[{ id: "home", name: "Chez soi" }, { id: "iaas", name: "IaaS" }, { id: "paas", name: "PaaS" }, { id: "saas", name: "SaaS" }]} />
      <svg viewBox="0 0 330 226" role="img" aria-label={`${count} couches sur ${LAYERS.length} sont gérées par vous, les autres par le fournisseur.`}>
        {LAYERS.map((l, i) => {
          const you = l.mine.includes(model), y = 4 + i * 32;
          return (
            <g key={l.id}>
              <rect x="4" y={y} width="322" height="27" rx="6" fill={you ? SOFT : PALE} stroke={l.id === trouble ? CORAL : you ? GREEN : STEEL} strokeWidth={l.id === trouble ? 3.5 : 1.5} />
              <text x="16" y={y + 18} fontSize="13" fontWeight="700" fill={INK}>{l.name}</text>
              {l.id === trouble && <g><circle cx="205" cy={y + 13.5} r="8.5" fill={CORAL} /><path d={`M205 ${y + 8.5} v6 M205 ${y + 18} v.6`} stroke={WHITE} strokeWidth="2.6" strokeLinecap="round" /></g>}
              <text x="314" y={y + 18} textAnchor="end" fontSize="13" fill={INK2} fontWeight={you ? 700 : 400}>{you ? "Vous" : "Fournisseur"}</text>
            </g>
          );
        })}
      </svg>
      <Choice label="L’incident" value={trouble} onChange={setTrouble} options={TROUBLES.map((t) => ({ id: t.id, name: t.name }))} />
      <Read title={mine ? "C’est à vous d’agir." : "C’est au fournisseur d’agir."} tone={mine ? "warn" : undefined}>{mine ? hit.mine : hit.theirs}</Read>
    </Box>
  );
}

/* -------------------------------------------------------------- inference */

type Group = "all" | "without" | "alone";
type Guard = "none" | "size" | "noise";
const GROUPS: Record<Group, { name: string; size: number; sum: number; drift: number }> = {
  all: { name: "Toute l’équipe", size: 6, sum: 18300, drift: 640 },
  without: { name: "L’équipe sans Lina", size: 5, sum: 14900, drift: -510 },
  alone: { name: "Lina seule", size: 1, sum: 3400, drift: -870 },
};
const TEAM = [{ skin: 0, top: GREEN, hair: "afro" }, { skin: 1, top: AMBER, hair: "short" }, { skin: 2, top: INK2, hair: "bun" }, { skin: 4, top: CORAL, hair: "bald" }, { skin: 3, top: GREEN, hair: "short" }, { skin: 3, top: INK2, hair: "long", hairColor: "#b5652b" }] as const;

function Inference() {
  const [guard, setGuard] = useState<Guard>("none");
  const [asked, setAsked] = useState<Group[]>(["all"]);
  const last = asked[asked.length - 1];
  const answer = (g: Group) => {
    const q = GROUPS[g];
    if (guard === "size" && q.size < 5) return null;
    return q.sum + (guard === "noise" ? q.drift : 0);
  };
  const total = answer("all")!, rest = answer("without")!;
  const both = asked.includes("all") && asked.includes("without");
  const direct = asked.includes("alone") ? answer("alone") : null;
  const inside = (i: number) => (last === "all" ? true : last === "without" ? i < 5 : i === 5);
  return (
    <Box note="Équipe inventée. Le bruit est figé ici ; dans un vrai système, il est tiré au sort à chaque réponse.">
      <Choice label="La protection" value={guard} onChange={(g) => { setGuard(g); setAsked(["all"]); }} options={[{ id: "none", name: "Aucune" }, { id: "size", name: "Groupe de 5 au moins" }, { id: "noise", name: "Un peu de bruit" }]} />
      <Choice label="Demandez un total de salaires" value={last} onChange={(g) => setAsked([...asked.filter((a) => a !== g), g])} options={(Object.keys(GROUPS) as Group[]).map((id) => ({ id, name: `${GROUPS[id].name} (${GROUPS[id].size})` }))} />
      <svg viewBox="0 0 330 116" role="img" aria-label={`Demande : ${GROUPS[last].name}, ${GROUPS[last].size} personnes. Réponse : ${answer(last) === null ? "aucune, groupe trop petit" : `${nf(answer(last)!)} dollars`}.`}>
        <rect x="0" y="102" width="330" height="4" fill={STEEL} />
        {TEAM.map((p, i) => <g key={i} opacity={inside(i) ? 1 : 0.18}><Person x={30 + i * 34} y={102} s={0.95} {...p} /></g>)}
        <text x={200} y={16} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>Lina</text>
        <rect x="232" y="32" width="96" height="44" rx="8" fill={WHITE} stroke={INK} strokeWidth="2.5" />
        <text x="280" y="50" textAnchor="middle" fontSize="12.5" fill={INK2}>Réponse</text>
        <text x="280" y="67" textAnchor="middle" fontSize="14" fontWeight="700" fill={answer(last) === null ? "#a83f29" : INK}>{answer(last) === null ? "aucune" : `${nf(answer(last)!)} $`}</text>
      </svg>
      <Bars items={(Object.keys(GROUPS) as Group[]).map((id) => { const v = asked.includes(id) ? answer(id) : null; return { name: GROUPS[id].name, value: v === null ? 0 : v / 200, show: !asked.includes(id) ? "pas encore demandé" : v === null ? "groupe trop petit" : `${nf(v)} $` }; })} />
      {direct !== null && guard === "none" ? <Read title="Lina gagne 3 400 $." tone="bad">Un « groupe » d’une personne, c’est cette personne. Sans taille minimale, un outil de totaux donne chaque salaire.</Read>
        : both && guard !== "noise" ? <Read title={`${nf(total)} - ${nf(rest)} = ${nf(total - rest)} $.`} tone="bad">Deux réponses permises, une soustraction, et le salaire de Lina est connu. {guard === "size" ? "Les deux groupes comptaient cinq personnes ou plus : la taille minimale n’a pas suffi." : "Aucune des deux ne le contenait : c’est l’inférence."}</Read>
        : both ? <Read title={`${nf(total)} - ${nf(rest)} = ${nf(total - rest)} $, et c’est faux.`}>Le vrai salaire est 3 400 $. Le total de l’équipe reste juste à 5 % près, donc utile, mais la soustraction ne dit plus rien de sûr sur une personne.</Read>
        : direct !== null ? <Read title={`${nf(direct)} $, avec une grosse erreur.`} tone="warn">Sur une seule personne, le bruit pèse lourd : le vrai chiffre est 3 400 $. On ajoute en général une taille minimale au bruit.</Read>
        : last === "alone" ? <Read title="Pas de réponse.">Une personne seule n’est pas un groupe. Essayez maintenant deux groupes permis, et comparez.</Read>
        : <Read title="Un total ne dit rien de personne.">Pas encore. Demandez aussi l’équipe sans Lina, et regardez ce que les deux réponses disent ensemble.</Read>}
    </Box>
  );
}

/* -------------------------------------------------------------- placement */

type Storey = "cellar" | "ground" | "middle" | "top";
type Side = "street" | "core" | "river";
const STOREYS: { id: Storey; name: string; water: number; break: number; move: number; why: string }[] = [
  { id: "cellar", name: "Sous-sol", water: 95, break: 40, move: 25, why: "L’eau descend. Une crue, une canalisation ou l’eau des pompiers finit ici." },
  { id: "ground", name: "Rez-de-chaussée", water: 65, break: 70, move: 10, why: "On y livre facilement, mais tout le monde passe devant, et la rivière peut entrer." },
  { id: "middle", name: "2e étage", water: 12, break: 25, move: 35, why: "Au-dessus de la crue, loin du toit, et il faut franchir l’accueil pour y arriver." },
  { id: "top", name: "5e, sous le toit", water: 45, break: 45, move: 75, why: "Le toit fuit, chauffe, et s’atteint depuis l’immeuble voisin. Monter une baie de 900 kg y est difficile." },
];
const SIDES: { id: Side; name: string; water: number; break: number; why: string }[] = [
  { id: "street", name: "Côté rue", water: 0, break: 22, why: "Un mur extérieur : on le voit, on l’entend, un véhicule peut le heurter." },
  { id: "core", name: "Au centre", water: 0, break: -12, why: "Aucun mur extérieur ni fenêtre : des bureaux font écran de tous les côtés." },
  { id: "river", name: "Côté rivière", water: 12, break: 14, why: "Un mur extérieur, moins passant, du côté où l’eau arrive." },
];

function Placement() {
  const [storey, setStorey] = useState<Storey>("cellar");
  const [side, setSide] = useState<Side>("core");
  const f = STOREYS.find((s) => s.id === storey)!, p = SIDES.find((s) => s.id === side)!;
  const low = storey === "cellar" || storey === "ground";
  const water = Math.min(100, f.water + (low ? p.water : 0)), entry = Math.max(5, Math.min(100, f.break + p.break));
  const worst = Math.max(water, entry, f.move);
  const row: Record<Storey, number> = { top: 0, middle: 3, ground: 5, cellar: 6 }, col: Record<Side, number> = { street: 0, core: 1, river: 2 };
  const X = 92, Y = 14, W = 50, H = 23;
  const word = (v: number) => (v < 30 ? "faible" : v < 60 ? "moyen" : "fort");
  const tone = (v: number) => (v < 30 ? undefined : v < 60 ? "warn" as const : "bad" as const);
  return (
    <Box note="Notes d’illustration, pour comparer les places entre elles. Une vraie étude part des plans et des cartes du lieu.">
      <Choice label="L’étage" value={storey} onChange={setStorey} options={STOREYS.map((s) => ({ id: s.id, name: s.name }))} />
      <Choice label="La place sur le plan" value={side} onChange={setSide} options={SIDES.map((s) => ({ id: s.id, name: s.name }))} />
      <svg viewBox="0 0 330 190" role="img" aria-label={`La salle est au niveau : ${f.name}, ${p.name.toLowerCase()}.`}>
        <path d={`M${X - 8} ${Y} l${W * 1.5 + 8} -12 l${W * 1.5 + 8} 12z`} fill={INK2} />
        {[0, 1, 2, 3, 4, 5, 6].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={X + c * W} y={Y + r * H} width={W} height={H} fill={r === 6 ? "#b9c4bd" : PALE} stroke={INK} strokeWidth="1.5" />))}
        {[0, 1, 2, 3, 4].map((r) => [0, 2].map((c) => <rect key={`w${r}${c}`} x={X + c * W + 17} y={Y + r * H + 6} width="16" height="11" rx="1.5" fill="#8fc3d8" />))}
        <path d={`M0 ${Y + 6 * H} h${X} v${H + 28} h-${X}z M${X} ${Y + 7 * H} h${W * 3} v28 h-${W * 3}z`} fill="#b98f63" opacity=".55" />
        <path d={`M${X + 3 * W} ${Y + 6 * H + 6} q12 -7 22 0 t22 0 t22 0 t22 0 V190 H${X + 3 * W}z`} fill="#5d86ab" />
        <g fill={INK}><rect x="18" y={Y + 6 * H - 18} width="40" height="13" rx="4" /><rect x="26" y={Y + 6 * H - 27} width="22" height="11" rx="3" /><circle cx="28" cy={Y + 6 * H - 4} r="4.5" /><circle cx="48" cy={Y + 6 * H - 4} r="4.5" /></g>
        <text x="38" y={Y + 6 * H + 16} textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>Rue</text><text x="286" y="176" textAnchor="middle" fontSize="12" fontWeight="700" fill={WHITE}>Rivière</text>
        <g transform={`translate(${X + col[side] * W} ${Y + row[storey] * H})`}><rect x="1" y="1" width={W - 2} height={H - 2} rx="2" fill={worst < 30 || (worst < 40 && storey === "middle" && side === "core") ? BRIGHT : worst < 60 ? AMBER : CORAL} stroke={INK} strokeWidth="2.5" />{[10, 21, 32].map((x) => <g key={x}><rect x={x} y="5" width="8" height="13" rx="1" fill={INK} /><path d={`M${x + 2} 9 h4 M${x + 2} 13 h4`} stroke={BRIGHT} strokeWidth="1.5" /></g>)}</g>
      </svg>
      <Bars items={[{ name: "Eau", value: water, show: word(water), tone: tone(water) }, { name: "Intrusion", value: entry, show: word(entry), tone: tone(entry) }, { name: "Livraison du matériel", note: "poids, ascenseur", value: f.move, show: f.move < 30 ? "facile" : f.move < 60 ? "à prévoir" : "difficile", tone: tone(f.move) }]} />
      <Read title={storey === "middle" && side === "core" ? "C’est la place attendue à l’examen." : worst >= 60 ? "On cherche une autre place." : "Possible, mais il y a mieux."} tone={storey === "middle" && side === "core" ? undefined : worst >= 60 ? "bad" : "warn"}>{f.why} {p.why}</Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { cloud: CloudLayers, inference: Inference, placement: Placement, power: Power, climate: Climate, fire: Fire };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
