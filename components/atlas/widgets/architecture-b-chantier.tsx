"use client";

import { useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, Person, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";

/** Power, air and fire: the three widgets of the building site. */

const nf = (v: number, digits = 0) => v.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/* ------------------------------------------------------------------ power */

type Layout = "n" | "n1" | "2n";
type Twist = "none" | "ups" | "genset";
type Source = "battery" | "genset" | "dark";
const OUTAGES = [{ id: 5, name: "5 minutes" }, { id: 120, name: "2 heures" }, { id: 1440, name: "24 heures" }, { id: 4320, name: "3 jours" }];
const START = 0.5;
const SPAN = 4320;
const FILL: Record<Source, string> = { battery: AMBER, genset: BRIGHT, dark: INK };
const NAME: Record<Source, string> = { battery: "batterie", genset: "groupe", dark: "noir" };
const TICKS: [number, string][] = [[1, "1 min"], [10, "10 min"], [60, "1 h"], [480, "8 h"], [4320, "3 j"]];
/** Seconds and days on one line: the scale is logarithmic. */
const along = (min: number) => 12 + 306 * (Math.log10(1 + min * 10) / Math.log10(1 + SPAN * 10));
function spell(min: number) {
  if (min < 1) return `${Math.round(min * 60)} secondes`;
  if (min < 60) return `${Math.round(min)} minutes`;
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return min < 2880 ? `${h} h${m ? ` ${m} min` : ""}` : `${nf(min / 1440, 1)} jours`;
}

export function Power() {
  const [outage, setOutage] = useState(1440);
  const [battery, setBattery] = useState(10);
  const [fuel, setFuel] = useState(8);
  const [layout, setLayout] = useState<Layout>("n");
  const [twist, setTwist] = useState<Twist>("none");
  const noUps = twist === "ups" && layout === "n", noGen = twist === "genset" && layout !== "2n";
  const b = noUps ? 0 : battery, empty = START + fuel * 60;
  const parts: { from: number; to: number; kind: Source }[] = noGen
    ? [{ from: 0, to: b, kind: "battery" }, { from: b, to: SPAN, kind: "dark" }]
    : [{ from: 0, to: START, kind: noUps ? "dark" : "battery" }, { from: START, to: empty, kind: "genset" }, { from: empty, to: empty + b, kind: "battery" }, { from: empty + b, to: SPAN, kind: "dark" }];
  const seen = parts.map((p) => ({ ...p, to: Math.min(p.to, outage) })).filter((p) => p.to > p.from);
  const lost = seen.filter((p) => p.kind === "dark").reduce((s, p) => s + p.to - p.from, 0);
  const held = noGen ? "Le groupe n’a pas démarré, et l’onduleur a suffi : la coupure était courte. Plus longue que la batterie, elle aurait tout arrêté."
    : twist === "none" ? "La batterie couvre les premières secondes, le groupe prend la suite et son carburant suffit."
    : layout === "2n" ? "La seconde chaîne porte toute la charge. C’est pour cela que chacune reste à moins de la moitié de sa capacité."
    : twist === "ups" ? "L’onduleur en réserve a pris la place de celui qui a lâché." : "";
  return (
    <Box note="Le groupe met ici 30 secondes à démarrer. L’échelle de temps est resserrée : elle montre des secondes et des jours sur une même ligne.">
      <Choice label="Le quartier est coupé pendant" value={outage} onChange={setOutage} options={OUTAGES} />
      <Slider label="Autonomie de l’onduleur" value={battery} show={`${battery} min`} min={2} max={40} onChange={setBattery} />
      <Slider label="Carburant du groupe" value={fuel} show={`${fuel} h`} min={4} max={96} step={4} onChange={setFuel} />
      <Choice label="L’installation" value={layout} onChange={setLayout} options={[{ id: "n", name: "N : juste assez" }, { id: "n1", name: "N+1 : un onduleur de plus" }, { id: "2n", name: "2N : tout en double" }]} />
      <Choice label="Et si, en plus" value={twist} onChange={setTwist} options={[{ id: "none", name: "Rien d’autre" }, { id: "ups", name: "Un onduleur lâche" }, { id: "genset", name: "Un groupe ne démarre pas" }]} />
      <svg viewBox="0 0 330 104" role="img" aria-label={seen.map((p) => `${NAME[p.kind]} pendant ${spell(p.to - p.from)}`).join(", puis ")}>
        {seen.map((p) => {
          const x = along(p.from), w = Math.max(2, along(p.to) - x);
          return <g key={p.from}><rect x={x} y="30" width={w} height="34" fill={FILL[p.kind]} stroke={INK} strokeWidth="1.5" />{w > NAME[p.kind].length * 6.2 && <text x={x + w / 2} y="51" textAnchor="middle" fontSize="12.2" fontWeight="700" fill={p.kind === "dark" ? WHITE : INK}>{NAME[p.kind]}</text>}</g>;
        })}
        <path d={`M${along(outage)} 20 v50`} stroke={GREEN} strokeWidth="3" /><text x={Math.min(along(outage), 270)} y="14" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>le courant revient</text>
        {TICKS.map(([m, t]) => <g key={t}><path d={`M${along(m)} 66 v7`} stroke={INK2} strokeWidth="2" /><text x={Math.min(along(m), 316)} y="86" textAnchor="middle" fontSize="12.2" fill={INK2}>{t}</text></g>)}
        <text x="12" y="100" fontSize="12.2" fill={INK2}>coupure</text>
      </svg>
      {lost === 0 ? <Read title="Les serveurs n’ont rien vu.">{held}</Read>
        : noGen ? <Read title={`Arrêt après ${spell(b)}.`} tone="bad">Le groupe ne démarre pas, et la batterie n’est qu’un pont. Il fallait éteindre proprement avant la fin, ou doubler la chaîne entière.{layout === "n1" && " Le N+1 choisi ici double un onduleur, pas le groupe."}</Read>
        : noUps ? <Read title="Arrêt dès la première seconde." tone="bad">Le groupe démarre bien, mais rien ne couvre ses 30 secondes. Les serveurs tombent, puis redémarrent.{lost > START ? " Et le carburant manque avant le retour du courant." : " Un seul onduleur de plus aurait suffi."}</Read>
        : <Read title={`Le groupe tient ${fuel} h, puis tout s’arrête.`} tone="warn">Le courant manque encore pendant {spell(lost)}. Une longue panne ne se règle pas avec plus de batteries, mais avec du carburant et une livraison prévue.</Read>}
    </Box>
  );
}

/* ---------------------------------------------------------------- climate */

/** Dew point (Magnus) from temperature and relative humidity, and back. */
const dew = (t: number, rh: number) => { const g = Math.log(rh / 100) + (17.62 * t) / (243.12 + t); return (243.12 * g) / (17.62 - g); };
const humid = (t: number, dp: number) => 100 * Math.exp((17.62 * dp) / (243.12 + dp) - (17.62 * t) / (243.12 + t));
const px = (t: number) => 40 + ((t - 10) / 30) * 280;
const py = (dp: number) => 170 - ((dp + 20) / 50) * 156;
function zone(from: number, to: number, low: (t: number) => number, high: (t: number) => number) {
  const ts = Array.from({ length: (to - from) * 2 + 1 }, (_, i) => from + i / 2);
  return [...ts.map((t) => `${px(t).toFixed(1)},${py(high(t)).toFixed(1)}`), ...[...ts].reverse().map((t) => `${px(t).toFixed(1)},${py(low(t)).toFixed(1)}`)].join(" ");
}
const WIDE = zone(15, 32, (t) => Math.max(-12, dew(t, 8)), (t) => Math.min(17, dew(t, 80)));
const GOOD = zone(18, 27, () => -9, (t) => Math.min(15, dew(t, 70)));
const good = (t: number, h: number, dp: number) => t >= 18 && t <= 27 && dp >= -9 && dp <= 15 && h <= 70;
const fair = (t: number, h: number, dp: number) => t >= 15 && t <= 32 && dp >= -12 && h >= 8 && dp <= 17 && h <= 80;

function airAdvice(temp: number, rh: number, top: number, dp: number) {
  const heat = top > 27 ? (temp <= 27 ? `Le bas de la baie est à ${temp} °C, mais le haut reçoit ${top} °C : l’air chaud repasse devant. Baisser la consigne cache le défaut. Des plaques d’obturation le règlent.` : `L’air entre à ${top} °C. Les ventilateurs s’emballent et le matériel vieillit plus vite.`)
    : temp < 18 ? "Trop froid : vous payez pour rien, et l’eau peut se déposer sur une surface plus froide encore." : "";
  const water = dp > 15 || rh > 70 ? "Trop humide : la corrosion s’installe, et l’eau se dépose sur toute surface plus froide que le point de rosée."
    : dp < -9 || rh < 8 ? "Trop sec : l’électricité statique s’accumule. Un geste sans bracelet peut abîmer une carte." : "";
  if (heat || water) return [heat, water].filter(Boolean).join(" ");
  if (rh < 40 || rh > 60) return "L’ASHRAE l’accepte. Les livres d’examen donnent souvent 40 à 60 % : retenez les deux repères.";
  return "Ni trop chaud, ni trop sec, ni trop humide. Les deux repères d’examen sont respectés : 18 à 27 °C, 40 à 60 %.";
}

export function Climate() {
  const [temp, setTemp] = useState(22);
  const [rh, setRh] = useState(50);
  const [mix, setMix] = useState(true);
  const dp = dew(temp, rh), top = mix ? temp + 6 : temp, topRh = humid(top, dp);
  const best = good(temp, rh, dp) && good(top, topRh, dp), pass = fair(temp, rh, dp) && fair(top, topRh, dp);
  const title = best ? "Dans la plage recommandée." : pass ? "Admissible, mais pas pour y rester." : "Hors de la plage admissible.";
  const y = Math.max(20, Math.min(164, py(dp)));
  const dots = [...(mix ? [{ t: top, h: topRh, name: "haut" }] : []), { t: temp, h: rh, name: mix ? "bas" : "baie" }];
  return (
    <Box note="Zones des recommandations ASHRAE de 2021, classe A1, air peu corrosif, au niveau de la mer.">
      <Slider label="Air soufflé devant les baies" value={temp} show={`${temp} °C`} min={10} max={34} onChange={setTemp} />
      <Slider label="Humidité relative" value={rh} show={`${rh} %`} min={5} max={90} onChange={setRh} />
      <Check label="De l’air chaud repasse devant, en haut de la baie (+6 °C)" checked={mix} onChange={setMix} />
      <svg viewBox="0 0 330 204" role="img" aria-label={`${title} Bas de baie ${temp} degrés, haut de baie ${top} degrés, point de rosée ${nf(dp)} degrés.`}>
        <rect x="40" y="14" width="280" height="156" fill={WHITE} stroke={STEEL} />
        <polygon points={WIDE} fill="#fbe3ad" stroke={AMBER} strokeWidth="1.5" /><polygon points={GOOD} fill={SOFT} stroke={GREEN} strokeWidth="2" />
        <text x={px(22.5)} y={py(-4)} textAnchor="middle" fontSize="12.2" fontWeight="700" fill="#0d6d5b">recommandé</text><text x={px(23.5)} y={py(-15.5)} textAnchor="middle" fontSize="12.2" fill="#7a5200">admissible</text>
        {[10, 15, 20, 25, 30, 35, 40].map((t) => <text key={t} x={px(t)} y="184" textAnchor="middle" fontSize="12.2" fill={INK2}>{t}</text>)}
        {[-10, 0, 10, 20].map((d) => <text key={d} x="34" y={py(d) + 4} textAnchor="end" fontSize="12.2" fill={INK2}>{d}</text>)}
        <text x="180" y="199" textAnchor="middle" fontSize="12.2" fill={INK2}>température (°C)</text><text x="40" y="11" fontSize="12.2" fill={INK2}>point de rosée (°C)</text>
        {dots.map((p) => <g key={p.name}><circle cx={px(p.t)} cy={y} r="7" fill={good(p.t, p.h, dp) ? BRIGHT : fair(p.t, p.h, dp) ? AMBER : CORAL} stroke={INK} strokeWidth="2.5" /><text x={Math.max(56, Math.min(304, px(p.t)))} y={y < 40 ? y + 22 : y - 12} textAnchor="middle" fontSize="12.2" fontWeight="700" fill={INK} stroke={WHITE} strokeWidth="4" paintOrder="stroke">{p.name}</text></g>)}
      </svg>
      <Read title={title} tone={best ? undefined : pass ? "warn" : "bad"}>{airAdvice(temp, rh, top, dp)} Point de rosée : {nf(dp)} °C.</Read>
    </Box>
  );
}

/* ------------------------------------------------------------------- fire */

type Fuel = "solid" | "liquid" | "live" | "metal" | "oil";
type Agent = "water" | "powder" | "co2" | "room" | "wet" | "metal";
type Verdict = ["ok" | "warn" | "bad", string];
const FUELS: { id: Fuel; name: string; us: string; eu: string }[] = [
  { id: "live", name: "Une baie sous tension", us: "C", eu: "sans classe" }, { id: "solid", name: "Des cartons", us: "A", eu: "A" }, { id: "liquid", name: "Un solvant", us: "B", eu: "B" }, { id: "metal", name: "Des copeaux de magnésium", us: "D", eu: "D" }, { id: "oil", name: "Une friteuse", us: "K", eu: "F" },
];
const AGENTS: { id: Agent; name: string; tint: string }[] = [
  { id: "water", name: "Eau", tint: "#5d9fc9" }, { id: "powder", name: "Poudre ABC", tint: "#d9c27a" }, { id: "co2", name: "CO2 portable", tint: "#9fb0bb" }, { id: "room", name: "Gaz inerte, salle entière", tint: "#b7a4d6" }, { id: "wet", name: "Agent pour huiles (wet chemical)", tint: "#8cc9a8" }, { id: "metal", name: "Poudre pour métaux", tint: "#8a7a66" },
];
const FIRE: Record<Fuel, Record<Agent, Verdict>> = {
  live: {
    water: ["bad", "L’eau peut conduire le courant jusqu’à vous. Une fois le courant coupé, elle redevient possible. Seuls certains extincteurs à eau pulvérisée sont marqués pour le matériel sous tension."],
    powder: ["warn", "Elle éteint et ne conduit pas. Mais elle s’infiltre partout, encrasse et corrode les circuits, et son nuage gêne la sortie."],
    co2: ["ok", "Il ne conduit pas et ne laisse aucun reste. Coupez quand même le courant, puis sortez : dans un petit local, il prend la place de l’air."],
    room: ["ok", "Un choix habituel pour une salle de serveurs fermée. Il fait baisser l’oxygène sans abîmer le matériel."],
    wet: ["bad", "Cet agent contient de l’eau, qui peut conduire le courant. Il est fait pour la cuisine, une fois l’appareil débranché."],
    metal: ["bad", "Elle n’est pas prévue pour cela, et certaines de ces poudres (cuivre, graphite) conduisent le courant."],
  },
  solid: {
    water: ["ok", "L’eau refroidit et pénètre jusqu’aux braises. C’est l’agent de base pour les solides."],
    powder: ["ok", "La poudre ABC convient. Elle refroidit peu : surveillez une reprise dans les braises."],
    co2: ["warn", "Les flammes tombent, les braises restent chaudes. Le feu repart si l’on n’arrose pas ensuite avec de l’eau."],
    room: ["warn", "Il éteint bien les flammes en surface. Les braises au cœur des cartons, beaucoup moins : le feu peut reprendre quand on aère."],
    wet: ["ok", "Il contient de l’eau et refroidit. Beaucoup de ces extincteurs portent aussi la classe A : lisez l’étiquette."],
    metal: ["bad", "Elle ne vaut rien sur des solides ordinaires : vous perdez un temps précieux. Prenez de l’eau ou de la poudre ABC."],
  },
  liquid: {
    water: ["bad", "Beaucoup de solvants flottent sur l’eau : le feu s’étale avec elle."],
    powder: ["ok", "La poudre coupe la réaction des flammes. Efficace et rapide, mais très salissante."],
    co2: ["ok", "Il chasse l’air au-dessus du liquide et ne laisse rien. Attention à la reprise si le liquide reste chaud."],
    room: ["ok", "Il convient à un local fermé, comme un magasin de solvants. En plein air, le gaz s’en va."],
    wet: ["warn", "Un modèle de cuisine n’est pas prévu pour un solvant, sauf si l’étiquette porte la classe B. Mousse, poudre ou CO2 sont de meilleurs choix."],
    metal: ["bad", "Elle ne vaut rien sur un liquide en feu : vous perdez un temps précieux. Prenez une poudre ABC ou du CO2."],
  },
  metal: {
    water: ["bad", "Le métal en feu décompose l’eau et libère de l’hydrogène, qui peut exploser."],
    powder: ["bad", "Une poudre ordinaire n’étouffe pas un métal en feu, et le jet disperse les copeaux."],
    co2: ["bad", "Le magnésium brûle même dans le CO2 : il en arrache l’oxygène."],
    room: ["bad", "Le magnésium peut brûler aussi dans l’azote. Et le gaz sera parti avant que le métal refroidisse."],
    wet: ["bad", "Il contient de l’eau : même danger qu’avec elle."],
    metal: ["ok", "Elle forme une croûte qui isole le métal de l’air. On la dépose doucement, sans disperser les copeaux."],
  },
  oil: {
    water: ["bad", "L’eau passe sous l’huile, se change en vapeur d’un coup et projette l’huile en feu."],
    powder: ["bad", "Le jet peut projeter l’huile en feu. Et si les flammes tombent, l’huile reste si chaude qu’elle se rallume. Elle n’a pas la classe K."],
    co2: ["bad", "Le souffle peut projeter l’huile, qui se rallume ensuite."],
    room: ["bad", "Une cuisine est ouverte : le gaz s’en va. Et il ne refroidit guère l’huile, qui se rallume."],
    wet: ["ok", "Il forme sur l’huile une mousse savonneuse qui l’isole de l’air, et il la refroidit."],
    metal: ["bad", "Elle est faite pour les métaux. Sur l’huile en feu, elle est dangereuse."],
  },
};
type Place = "office" | "dock" | "servers" | "paint";
type Pipe = "wet" | "dry" | "pre" | "deluge";
const PLACES: { id: Place; name: string }[] = [{ id: "servers", name: "Salle des serveurs" }, { id: "office", name: "Bureaux" }, { id: "dock", name: "Quai non chauffé" }, { id: "paint", name: "Dépôt de peinture" }];
const PIPES: { id: Pipe; name: string; inside: string }[] = [{ id: "wet", name: "Wet pipe", inside: "eau" }, { id: "dry", name: "Dry pipe", inside: "air sous pression" }, { id: "pre", name: "Pre-action", inside: "pas d’eau avant l’alerte" }, { id: "deluge", name: "Deluge", inside: "vide, têtes ouvertes" }];
const WATER: Record<Place, Record<Pipe, Verdict>> = {
  servers: {
    wet: ["warn", "L’eau attend dans le tuyau, au-dessus des baies. Une tête cassée, et elle tombe aussitôt."],
    dry: ["warn", "Le tuyau est vide d’eau, mais une tête cassée suffit à la faire venir, avec un peu de retard."],
    pre: ["ok", "Il faut une détection, puis de la chaleur à la tête. Une tête cassée seule n’arrose rien."],
    deluge: ["bad", "Toutes les têtes sont ouvertes : une seule alerte arrose toutes les baies."],
  },
  office: {
    wet: ["ok", "Simple, rapide, peu d’entretien : l’eau sort dès que la tête s’ouvre. C’est le système le plus courant."],
    dry: ["warn", "Plus cher et un peu plus lent. Il a surtout un intérêt là où il gèle."],
    pre: ["warn", "Il fonctionne, mais il coûte plus cher et demande plus d’entretien. Rien ici ne le justifie."],
    deluge: ["bad", "Toutes les têtes arrosent à la fois, pour une corbeille en feu."],
  },
  dock: {
    wet: ["bad", "L’eau peut geler dans le tuyau, qui éclate. Le jour du feu, il n’y a plus rien."],
    dry: ["ok", "Le tuyau contient de l’air ou de l’azote sous pression. L’eau attend derrière une vanne, au chaud."],
    pre: ["warn", "Le tuyau est sec, donc il ne gèle pas. Mais la détection ajoute un coût que ce quai ne demande pas."],
    deluge: ["warn", "Les tuyaux sont secs, mais tout le quai serait noyé pour un petit feu."],
  },
  paint: {
    wet: ["warn", "Les têtes s’ouvrent une par une. Le feu d’un solvant peut courir plus vite qu’elles."],
    dry: ["bad", "Le retard à l’arrivée de l’eau laisse au feu le temps de s’étendre."],
    pre: ["warn", "Il évite l’arrosage par erreur, ce qui n’est pas le premier souci ici."],
    deluge: ["ok", "Toutes les têtes arrosent d’un coup, souvent avec de la mousse. C’est fait pour un feu qui s’étend très vite."],
  },
};
const OUTCOME = { ok: "Oui.", warn: "Pas le meilleur choix.", bad: "Non : dangereux ou inutile." };

function Flame({ x, y, s }: { x: number; y: number; s: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><g className="at-pulse"><path d="M0 0 q-22 -6 -18 -28 q3 -14 12 -24 q1 10 7 12 q3 -14 0 -24 q18 14 18 38 q0 20 -19 26z" fill={CORAL} stroke={INK} strokeWidth="2" /><path d="M0 -2 q-10 -4 -8 -16 q3 -7 8 -11 q9 9 8 17 q-1 8 -8 10z" fill={AMBER} /></g></g>;
}

function AgentScene({ fuel, agent, people, wait, tone }: { fuel: Fuel; agent: Agent; people: boolean; wait: boolean; tone: Verdict[0] }) {
  const f = FUELS.find((x) => x.id === fuel)!, tint = AGENTS.find((x) => x.id === agent)!.tint;
  const size = wait ? 0.9 : tone === "ok" ? 0.4 : tone === "warn" ? 0.7 : 1.05;
  return (
    <svg viewBox="0 0 330 150" role="img" aria-label={`Classe américaine ${f.us}, classe européenne ${f.eu}. ${wait ? "Il faut d’abord évacuer." : OUTCOME[tone]}`}>
      <rect y="130" width="330" height="4" fill={STEEL} />
      <rect x="4" y="6" width="112" height="42" rx="7" fill={INK} /><text x="60" y="22" textAnchor="middle" fontSize="12.2" fill={WHITE}>Examen (USA)</text><text x="60" y="40" textAnchor="middle" fontSize="15" fontWeight="700" fill={WHITE}>{f.us}</text>
      <rect x="4" y="54" width="112" height="42" rx="7" fill={WHITE} stroke={INK} strokeWidth="2" /><text x="60" y="70" textAnchor="middle" fontSize="12.2" fill={INK2}>Europe</text><text x="60" y="88" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>{f.eu}</text>
      {agent === "room"
        ? <g fill={tint} opacity={wait ? 0.3 : 0.75}>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={142 + i * 33} cy={22 + (i % 2) * 16} r="15" />)}</g>
        : <g><rect x="140" y="88" width="20" height="42" rx="7" fill={CORAL} stroke={INK} strokeWidth="2.5" /><rect x="140" y="100" width="20" height="12" fill={tint} /><path d="M150 88 v-7 M144 80 h12 M156 81 q10 2 14 10" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M173 92 L210 82 L210 108z" fill={tint} opacity=".8" /></g>}
      {fuel === "live" && <g><rect x="222" y="74" width="44" height="56" rx="3" fill={INK2} stroke={INK} strokeWidth="2.5" />{[0, 1, 2].map((i) => <rect key={i} x="228" y={81 + i * 15} width="32" height="9" rx="1.5" fill={i % 2 ? BRIGHT : AMBER} />)}</g>}
      {fuel === "solid" && <g fill="#d8b48a" stroke={INK} strokeWidth="2.5"><rect x="218" y="102" width="30" height="28" /><rect x="246" y="106" width="26" height="24" /></g>}
      {fuel === "liquid" && <g><ellipse cx="244" cy="127" rx="34" ry="6" fill="#9fc7dc" stroke={INK} strokeWidth="2" /><rect x="230" y="98" width="28" height="29" rx="4" fill={STEEL} stroke={INK} strokeWidth="2.5" /></g>}
      {fuel === "metal" && <path d="M214 130 l12 -14 l8 6 l10 -16 l10 14 l9 -7 l11 17z" fill={STEEL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      {fuel === "oil" && <g><path d="M216 102 h56 l-5 28 h-46z" fill="#9fb0bb" stroke={INK} strokeWidth="2.5" /><path d="M272 107 h16" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g>}
      <Flame x={244} y={fuel === "live" ? 78 : fuel === "metal" ? 112 : 104} s={size} />
      {people && <Person x={308} y={130} s={0.85} skin={0} top={GREEN} hair="afro" pose="walk" />}
    </svg>
  );
}

function PipeScene({ place, pipe, tone }: { place: Place; pipe: Pipe; tone: Verdict[0] }) {
  const p = PIPES.find((x) => x.id === pipe)!;
  return (
    <svg viewBox="0 0 330 150" role="img" aria-label={`${p.name}, dans le tuyau : ${p.inside}. ${OUTCOME[tone]}`}>
      <rect y="140" width="330" height="4" fill={STEEL} />
      <rect x="20" y="10" width="290" height="20" rx="4" fill={pipe === "wet" ? "#8fc3d8" : WHITE} stroke={INK} strokeWidth="2.5" /><text x="165" y="24" textAnchor="middle" fontSize="12" fontWeight="700" fill={INK}>{p.inside}</text>
      {[60, 165, 270].map((x, i) => <g key={x}><path d={`M${x} 30 v9 M${x - 9} 41 h18`} stroke={INK} strokeWidth="3.5" strokeLinecap="round" />{(pipe === "deluge" || i === 1) && <path className="at-pulse" d={`M${x - 7} 47 l-11 36 M${x} 47 v40 M${x + 7} 47 l11 36`} stroke="#5d9fc9" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="7 7" fill="none" />}</g>)}
      {pipe === "pre" && <g><circle cx="218" cy="40" r="9" fill={AMBER} stroke={INK} strokeWidth="2.5" /><circle cx="218" cy="40" r="3" fill={INK} /><text x="218" y="64" textAnchor="middle" fontSize="12.2" fontWeight="700" fill={INK}>détecteur</text></g>}
      {[40, 145, 250].map((x) => place === "servers" ? <g key={x}><rect x={x} y="98" width="38" height="42" rx="3" fill={INK2} stroke={INK} strokeWidth="2.5" /><path d={`M${x + 7} 110 h24 M${x + 7} 120 h24 M${x + 7} 130 h24`} stroke={BRIGHT} strokeWidth="3" /></g>
        : place === "office" ? <path key={x} d={`M${x} 114 h40 M${x + 5} 114 v26 M${x + 35} 114 v26`} stroke="#b98f63" strokeWidth="5" />
        : place === "dock" ? <rect key={x} x={x} y="110" width="40" height="30" fill="#d8b48a" stroke={INK} strokeWidth="2.5" />
        : <g key={x}><rect x={x + 3} y="106" width="32" height="34" rx="3" fill={CORAL} stroke={INK} strokeWidth="2.5" /><rect x={x + 3} y="117" width="32" height="11" fill={WHITE} /></g>)}
      <Flame x={165} y={place === "servers" ? 102 : place === "office" ? 114 : 110} s={tone === "ok" ? 0.3 : tone === "warn" ? 0.45 : 0.65} />
      {place === "dock" && <g stroke="#5d9fc9" strokeWidth="3" strokeLinecap="round">{[0, 60, 120].map((r) => <path key={r} d="M102 78 h20" transform={`rotate(${r} 112 78)`} />)}</g>}
    </svg>
  );
}

export function Fire() {
  const [mode, setMode] = useState<"agent" | "pipe">("agent");
  const [fuel, setFuel] = useState<Fuel>("live");
  const [agent, setAgent] = useState<Agent>("room");
  const [people, setPeople] = useState(true);
  const [place, setPlace] = useState<Place>("servers");
  const [pipe, setPipe] = useState<Pipe>("wet");
  const byAgent = mode === "agent";
  const [tone, why] = byAgent ? FIRE[fuel][agent] : WATER[place][pipe];
  const wait = byAgent && people && agent === "room" && tone !== "bad";
  return (
    <Box note={`Devant un vrai feu : alerter, évacuer, puis agir seulement si l’on est formé et si la sortie reste dans son dos.${byAgent ? " L’étiquette de l’appareil décide toujours : elle porte les classes pour lesquelles il est essayé." : ""}`}>
      <Choice label="Ce que l’on choisit" value={mode} onChange={setMode} options={[{ id: "agent", name: "L’agent, selon le feu" }, { id: "pipe", name: "Le sprinkler, selon le lieu" }]} />
      {byAgent ? <>
        <Choice label="Ce qui brûle" value={fuel} onChange={setFuel} options={FUELS} />
        <Choice label="Avec quoi éteindre" value={agent} onChange={setAgent} options={AGENTS} />
        <Check label="Des personnes sont encore dans la salle" checked={people} onChange={setPeople} />
        <AgentScene fuel={fuel} agent={agent} people={people} wait={wait} tone={tone} />
      </> : <>
        <Choice label="Le lieu" value={place} onChange={setPlace} options={PLACES} />
        <Choice label="Le système" value={pipe} onChange={setPipe} options={PIPES} />
        <PipeScene place={place} pipe={pipe} tone={tone} />
      </>}
      {wait ? <Read title="D’abord, tout le monde dehors." tone="warn">{why} Mais l’alerte sonne et un délai court avant le gaz : on ne le lance pas sur des personnes, même quand il laisse le temps de sortir.</Read>
        : <Read title={OUTCOME[tone]} tone={tone === "ok" ? undefined : tone}>{people && byAgent && "Alertez et faites sortir en premier. "}{why}</Read>}
    </Box>
  );
}
