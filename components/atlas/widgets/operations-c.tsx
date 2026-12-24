"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider, Sorter } from "./kit";

/** Drawings with words: narrow enough for the words to keep the size of the text around them. */
const NARROW = { maxWidth: 560, justifySelf: "center" } as const;

const number = (v: number, digits = 2) => v.toLocaleString("fr-FR", { maximumFractionDigits: digits });

/* One week of backups: which sets to take out of the safe. */

type Kind = "complete" | "differentielle" | "incrementale";
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
/** One evening adds this much changed data, as a share of a full backup. */
const CHANGE = 12;

/** Sets to restore, in order. A copy is made every evening, the failure comes at 10 in the morning of `day`. */
function toRestore(kind: Kind, day: number, broken: boolean): number[] {
  const last = day - 1, hit = broken && last >= 2;
  if (kind === "incrementale") return Array.from({ length: hit ? 2 : last + 1 }, (_, i) => i);
  const end = hit && last === 2 ? 1 : last;
  return kind === "complete" || end === 0 ? [end] : [0, end];
}

function Semaine() {
  const [kind, setKind] = useState<Kind>("differentielle");
  const [day, setDay] = useState(4);
  const [broken, setBroken] = useState(false);
  const sets = toRestore(kind, day, broken), end = sets[sets.length - 1], late = day - 1 - end;
  const size = (i: number) => (i === 0 || kind === "complete" ? 100 : kind === "incrementale" ? CHANGE : CHANGE * i);
  /** The file followed here changes on Tuesday only. */
  const bit = (i: number) => (kind === "differentielle" && i >= 2 ? 1 : 0);
  const names = sets.map((i) => DAYS[i]);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} puis ${names[names.length - 1]}`;
  return (
    <Box note="Une copie chaque soir à 22 h, une panne à 10 h du matin. Hauteurs choisies pour l’exemple : 12 % des données changent chaque jour, toujours sur de nouveaux fichiers.">
      <Choice<Kind> label="Dimanche : complète. Et les autres soirs ?" options={[{ id: "complete", name: "Complète" }, { id: "differentielle", name: "Différentielle" }, { id: "incrementale", name: "Incrémentale" }]} value={kind} onChange={setKind} />
      <Choice<number> label="Le serveur tombe" options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ id: d, name: d === 7 ? "Dimanche suivant" : DAYS[d][0].toUpperCase() + DAYS[d].slice(1) }))} value={day} onChange={setDay} />
      <Check label="Le jeu de mardi est illisible" checked={broken} onChange={setBroken} />
      <svg viewBox="0 0 360 194" role="img" aria-label={`Jeux à restaurer, dans l’ordre : ${list}.`}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const x = 14 + i * 48, made = i < day, rank = sets.indexOf(i), h = size(i) * 0.98, bad = broken && i === 2 && made;
          return (
            <g key={i} fontSize="14" textAnchor="middle" fill={INK}>
              <rect x={x} y={142 - h} width="34" height={h} rx="3" fill={bad ? CORAL : rank >= 0 ? BRIGHT : made ? PALE : WHITE} stroke={made ? INK : STEEL} strokeWidth={rank >= 0 ? 2.5 : 1.5} strokeDasharray={made ? undefined : "4 4"} />
              {bad && <path d={`M${x + 9} ${142 - Math.min(h, 14)} l16 12 m0 -12 l-16 12`} stroke={INK} strokeWidth="2.5" />}
              {rank >= 0 && <g><circle cx={x + 17} cy={142 - h - 15} r="11" fill={INK} /><text x={x + 17} y={142 - h - 10.5} fill={WHITE} fontWeight="700" fontSize="13.5">{rank + 1}</text></g>}
              <text x={x + 17} y="159" fontWeight="700">{DAYS[i].slice(0, 3)}.</text>
              <rect x={x + 7} y="167" width="20" height="19" rx="3" fill={!made ? WHITE : bit(i) ? AMBER : SOFT} stroke={made ? INK : STEEL} strokeWidth="1.5" />
              {made && <text x={x + 17} y="181" fontWeight="700">{bit(i)}</text>}
            </g>
          );
        })}
        <path d={`M${7 + day * 48} 8 V190`} stroke="#a83f29" strokeWidth="3" strokeDasharray="7 5" />
      </svg>
      <p className="at-hint">En rond : l’ordre de restauration. Dans la case : le bit d’archive, après la copie, d’un fichier modifié mardi et plus jamais ensuite.</p>
      <Read title={`À restaurer : ${list}.`} tone={late > 0 ? "warn" : undefined}>
        {late > 0
          ? kind === "incrementale" ? `La chaîne casse à mardi${late > 1 ? " : les jeux suivants ne donnent plus un état complet" : ""}. On revient à lundi soir${late > 1 ? `, soit ${late} soirs perdus` : ""}.` : "Le dernier jeu est illisible : on se rabat sur celui de lundi soir. Une panne un jour plus tard, et le jeu de mercredi aurait suffi à réparer l’oubli."
          : broken && day < 3 ? `La copie de mardi n’existe pas encore : son défaut ne compte pas ici.`
            : broken && day > 3 ? "Mardi manque, et cela ne change rien : le dernier jeu contient déjà ses changements."
            : day === 1 ? "Seule la complète existe : les trois méthodes se valent encore."
              : kind === "complete" ? "Un seul jeu, mais chaque soir a coûté une copie entière."
                : kind === "differentielle" ? "Deux jeux, et jamais plus. Le dernier contient tout ce qui a changé depuis dimanche."
                  : `${sets.length} jeux, dans l’ordre. Chaque soir a été court, la restauration ne l’est pas.`}
        {` Travail perdu : depuis ${DAYS[end]} soir.`}
      </Read>
      <small>{day < 3 ? "Le fichier suivi change mardi : choisissez mercredi ou plus tard pour voir sa case." : kind === "differentielle" ? "La case de mardi reste à 1 : la différentielle ne remet pas le bit à 0. Le fichier est donc repris chaque soir." : kind === "incrementale" ? "La case revient à 0 mardi soir : le fichier est copié ce soir-là, puis laissé tranquille." : "La case revient à 0 chaque soir. La complète copie le fichier de toute façon, sans regarder le bit."}</small>
    </Box>
  );
}

/* The cheapest site that is fast enough. */

const SITES = [
  { id: "froid", name: "Froid", hours: 672, show: "environ 4 semaines", loss: 24, cost: 10 },
  { id: "tiede", name: "Tiède", hours: 48, show: "environ 2 jours", loss: 24, cost: 35 },
  { id: "chaud", name: "Chaud", hours: 2, show: "environ 2 heures", loss: 0.25, cost: 70 },
  { id: "actif", name: "Actif-actif", hours: 0.02, show: "environ 1 minute", loss: 0, cost: 100 },
];
const STOPS = [{ h: 0.1, show: "5 minutes" }, { h: 1, show: "1 heure" }, { h: 4, show: "4 heures" }, { h: 24, show: "1 jour" }, { h: 72, show: "3 jours" }, { h: 168, show: "1 semaine" }, { h: 1008, show: "6 semaines" }];

function Sites() {
  const [stop, setStop] = useState(4);
  const [loss, setLoss] = useState(24);
  const [near, setNear] = useState(false);
  const fits = SITES.filter((s) => s.hours <= STOPS[stop].h && s.loss <= loss), best = fits[0];
  return (
    <Box note="Durées et coûts choisis pour l’exemple. Les vôtres viennent d’un essai et d’un devis.">
      <Slider label="Arrêt maximal toléré" value={stop} show={STOPS[stop].show} min={0} max={STOPS.length - 1} onChange={setStop} />
      <Choice<number> label="Données que l’on accepte de perdre" options={[{ id: 24, name: "Une journée" }, { id: 1, name: "Une heure" }, { id: 0, name: "Presque rien" }]} value={loss} onChange={setLoss} />
      <Check label="Le secours est dans la même vallée, et la crue touche les deux sites" checked={near} onChange={setNear} />
      <Bars items={SITES.map((s) => {
        const slow = s.hours > STOPS[stop].h, loses = s.loss > loss;
        return { name: `${s.name}${!near && s === best ? " : le bon choix ici" : ""}`, note: near ? "sous l’eau lui aussi" : `reprise en ${s.show} · ${slow && loses ? "trop lent, et perd trop de données" : slow ? "trop lent" : loses ? "perd trop de données" : s === best ? "tient le délai" : "tient le délai, coûte plus"}`, value: s.cost, show: `coût ${s.cost}`, tone: near || slow || loses ? "bad" as const : s === best ? undefined : "warn" as const };
      })} />
      <Read title={near ? "Aucun ne tient." : `${best.name}, pour un coût de ${best.cost}.`} tone={near ? "bad" : undefined}>
        {near ? "Le meilleur équipement ne sert à rien s’il subit le même sinistre. On regarde la carte des risques avant le catalogue."
          : best.id === "froid" ? "Le métier peut attendre : inutile de payer du matériel qui dort. Il faut seulement savoir où le commander."
            : best.id === "tiede" ? "Le site chaud irait plus vite, mais le métier ne le demande pas. On ne paie pas un délai dont personne n’a besoin."
              : best.id === "chaud" ? (loss < 24 && STOPS[stop].h >= 48 ? "Le délai laissait le choix. C’est la perte tolérée qui écarte les sites restaurés depuis la copie de la veille." : "Le matériel et les données doivent déjà être là. Restaurer des bandes prendrait trop longtemps.")
                : loss === 0 ? "Ne rien perdre oblige à écrire sur deux sites à la fois. C’est cher, et cela copie aussi les erreurs : gardez des sauvegardes." : STOPS[stop].h >= 1 ? "Le site chaud de l’exemple met deux heures, une de trop. Il faut un second site qui sert déjà." : "En quelques minutes, personne n’a le temps de basculer à la main. Les deux sites servent déjà."}
      </Read>
    </Box>
  );
}

/* RAID: pull disks out and see what is left. */

type Level = 0 | 1 | 5 | 6 | 10;
const LEAST: Record<Level, number> = { 0: 2, 1: 2, 5: 3, 6: 4, 10: 4 };
const EACH = 4;

function Raid() {
  const [level, setLevel] = useState<Level>(5);
  const [disks, setDisks] = useState(4);
  const [out, setOut] = useState<number[]>([1]);
  const n = Math.max(LEAST[level], level === 10 ? disks + (disks % 2) : disks);
  const down = out.filter((i) => i < n), f = down.length;
  const twin = (i: number) => (i % 2 ? i - 1 : i + 1);
  const pairLost = down.some((i) => down.includes(twin(i)));
  const alive = level === 0 ? f === 0 : level === 1 ? f < n : level === 5 ? f <= 1 : level === 6 ? f <= 2 : !pairLost;
  const useful = level === 0 ? n : level === 1 ? 1 : level === 5 ? n - 1 : level === 6 ? n - 2 : n / 2;
  const sure = !alive ? 0 : level === 0 ? 0 : level === 1 ? n - 1 - f : level === 5 ? 1 - f : level === 6 ? 2 - f : f === 0 ? 1 : 0;
  const disk = (i: number) => {
    const bad = down.includes(i);
    return (
      <button key={i} type="button" aria-pressed={bad} aria-label={`Disque ${i + 1}, ${bad ? "en panne" : "en marche"}`} onClick={() => setOut(bad ? out.filter((d) => d !== i) : [...down, i])} style={{ display: "grid", justifyItems: "center", padding: 4, minWidth: 58, cursor: "pointer" }}>
        <svg width="48" height="58" viewBox="-24 -56 48 58" aria-hidden focusable="false">
          <path d="M-20 -44 v34 q0 9 20 9 q20 0 20 -9 v-34" fill={bad ? CORAL : alive ? INK2 : STEEL} stroke={INK} strokeWidth="2.5" /><ellipse cy="-44" rx="20" ry="8" fill={bad ? "#f7c9bd" : BRIGHT} stroke={INK} strokeWidth="2.5" />
          {bad ? <path d="M-8 -30 l16 16 m0 -16 l-16 16" stroke={WHITE} strokeWidth="4" strokeLinecap="round" /> : <text y="-14" textAnchor="middle" fontSize="17" fontWeight="700" fill={WHITE}>{i + 1}</text>}
        </svg>
        <small>{bad ? "en panne" : "marche"}</small>
      </button>
    );
  };
  const all = Array.from({ length: n }, (_, i) => i);
  return (
    <Box note="Des disques de 4 To. Une panne de disque n’est pas le seul risque : un fichier effacé l’est sur tous les disques à la fois.">
      <Choice<Level> label="Niveau de RAID" options={([0, 1, 5, 6, 10] as Level[]).map((l) => ({ id: l, name: `RAID ${l}` }))} value={level} onChange={setLevel} />
      <Slider label="Nombre de disques" value={n} show={String(n)} min={LEAST[level]} max={8} step={level === 10 ? 2 : 1} onChange={setDisks} />
      <div>
        <p className="at-hint">Touchez un disque pour le mettre en panne. Touchez-le encore pour annuler l’essai.</p>
        <div role="group" aria-label="Disques" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {level === 10 ? all.filter((i) => i % 2 === 0).map((i) => <div key={i} style={{ display: "flex", border: `2px solid ${STEEL}`, borderRadius: 12, padding: 2 }}>{disk(i)}{disk(i + 1)}</div>) : all.map(disk)}
        </div>
      </div>
      <Bars items={[{ name: "Place utile", note: level === 1 ? "chaque disque porte la même copie" : level === 10 ? "chaque paire porte deux fois la même chose" : level === 0 ? "aucune redondance" : `l’équivalent de ${n - useful} disque${n - useful > 1 ? "s" : ""} sert à la parité`, value: (useful / n) * 100, show: `${useful * EACH} To sur ${n * EACH}` }]} />
      <Read title={!alive ? "Données perdues." : f === 0 ? `Tout va bien. Pannes supportées à coup sûr : ${sure}.` : `Le service continue. Pannes encore supportées à coup sûr : ${sure}.`} tone={!alive ? "bad" : f > 0 && sure === 0 ? "warn" : undefined}>
        {!alive ? (level === 0 ? "En RAID 0, chaque fichier est découpé sur tous les disques. Un seul manque, et plus rien n’est entier." : level === 10 ? "Les deux disques d’une même paire sont tombés : cette part des données n’existe plus nulle part." : level === 1 ? "Il ne reste aucune copie." : `RAID ${level} supporte ${level === 5 ? "une panne" : "deux pannes"}, pas ${level === 5 ? "deux" : "trois"}.`) + " Un disque neuf n’y changera rien : il faut restaurer la sauvegarde."
          : level === 0 ? "Toute la place sert, et rien ne protège. Bon pour des fichiers que l’on peut refaire."
            : level === 10 ? (f === 0 ? `Jusqu’à ${n / 2} disques peuvent tomber, à condition que chaque paire en garde un.` : f === n / 2 ? "Chaque paire tient sur un seul disque. La prochaine panne emporte des données, où qu’elle tombe." : "Une autre panne passe si elle touche une paire intacte. Si elle touche le jumeau d’un disque en panne, tout s’arrête.")
              : f === 0 ? "Essayez : combien de disques pouvez-vous retirer ?"
                : sure === 0 ? "Plus aucune marge : une panne de plus, et tout est perdu. C’est le moment de remplacer, et de vérifier la sauvegarde."
                  : "Il reste de la marge pendant la reconstruction. On remplace quand même sans attendre."}
      </Read>
    </Box>
  );
}

/* Availability from two averages. */

const RUNS = [{ h: 100, show: "100 heures" }, { h: 500, show: "500 heures" }, { h: 1000, show: "1 000 heures" }, { h: 1998, show: "1 998 heures" }, { h: 4000, show: "4 000 heures" }, { h: 8760, show: "1 an" }, { h: 43800, show: "5 ans" }];
const FIXES = [{ h: 0.25, show: "15 minutes" }, { h: 0.5, show: "30 minutes" }, { h: 1, show: "1 heure" }, { h: 2, show: "2 heures" }, { h: 5, show: "5 heures" }, { h: 10, show: "10 heures" }, { h: 24, show: "1 jour" }, { h: 72, show: "3 jours" }];
const YEAR = 8760;
/** One shared socket: it is down one hour in two thousand. */
const SOCKET = 0.9995;

function span(hours: number): string {
  if (hours >= 48) return `${number(hours / 24, 1)} jours`;
  if (hours >= 1) { const m = Math.round(hours * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; }
  if (hours >= 1 / 60) return `${number(hours * 60, hours * 60 < 10 ? 1 : 0)} min`;
  const s = hours * 3600;
  return s < 1 ? "moins d’une seconde" : `${number(s, 0)} s`;
}

function Disponibilite() {
  const [run, setRun] = useState(3);
  const [fix, setFix] = useState(5);
  const [copies, setCopies] = useState<1 | 2>(1);
  const [socket, setSocket] = useState(false);
  const up = RUNS[run].h, repair = FIXES[fix].h, alone = up / (up + repair);
  const lost = (1 - alone) ** copies, a = (1 - lost) * (copies === 2 && socket ? SOCKET : 1), stop = (1 - a) * YEAR;
  const unit = a < 0.999 - 1e-9 ? 100 : 1e4, near = Math.round(a * 100 * unit) / unit;
  /** Rounded, but never up to a level that is not reached. */
  const kept = [99, 99.9, 99.99, 99.999].every((g) => near < g || a * 100 >= g - 1e-7) ? near : Math.floor(a * 100 * unit) / unit;
  const share = a > 0.999999 ? "plus de 99,9999 %" : `${number(kept, 4)} %`;
  const red = 26 + fix * 9, green = 74 + run * 6;
  const shown = Math.round(((red + green) * 2 * 100)) / 100, zoom = 340 / shown;
  return (
    <Box note="Longueurs écrasées sur le dessin : à l’échelle, la réparation serait souvent invisible. Une année compte 8 760 heures.">
      <Slider label="Temps moyen entre deux pannes (MTBF)" value={run} show={RUNS[run].show} min={0} max={RUNS.length - 1} onChange={setRun} />
      <Slider label="Temps moyen de réparation (MTTR)" value={fix} show={FIXES[fix].show} min={0} max={FIXES.length - 1} onChange={setFix} />
      <Choice<1 | 2> label="Combien de machines ?" options={[{ id: 1, name: "Une seule" }, { id: 2, name: "Deux, une seule suffit" }]} value={copies} onChange={setCopies} />
      {copies === 2 && <Check label="Les deux sont sur la même prise (disponible à 99,95 %)" checked={socket} onChange={setSocket} />}
      <svg style={NARROW} viewBox="0 -4 360 86" role="img" aria-label={`Une machine marche ${RUNS[run].show} en moyenne, puis s’arrête ${FIXES[fix].show}.`}>
        {[0, 1].map((k) => {
          const x = 10 + k * (red + green) * zoom, g = green * zoom, r = red * zoom;
          return <g key={k} fontSize="14" textAnchor="middle"><rect x={x} y="28" width={g} height="26" fill={BRIGHT} stroke={INK} strokeWidth="2" /><rect x={x + g} y="34" width={r} height="20" fill={CORAL} stroke={INK} strokeWidth="2" />{k === 0 && <><path d={`M${x + 1} 20 h${g - 2} M${x + 1} 15 v10 M${x + g - 1} 15 v10`} stroke={INK2} strokeWidth="1.5" /><text x={x + g / 2} y="12" fill={INK} fontWeight="700">MTBF</text><path d={`M${x + g + 1} 61 h${r - 2} M${x + g + 1} 57 v8 M${x + g + r - 1} 57 v8`} stroke={INK2} strokeWidth="1.5" /><text x={x + g + r / 2} y="78" fill={INK} fontWeight="700">MTTR</text></>}</g>;
        })}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {[[0.99, "99 %", "3,65 jours"], [0.999, "99,9 %", "8 h 46"], [0.9999, "99,99 %", "53 min"], [0.99999, "99,999 %", "5 min"]].map(([goal, name, room]) => {
          const ok = a >= Number(goal) - 1e-9;
          return <span key={String(name)} style={{ border: `2px solid ${ok ? GREEN : STEEL}`, background: ok ? SOFT : WHITE, borderRadius: 10, padding: "6px 10px" }}><b>{ok ? "✓" : "✗"} {name}</b><small style={{ display: "block" }}>{room} par an</small></span>;
        })}
      </div>
      <Read title={`Disponibilité : ${share}, soit ${span(stop)} d’arrêt par an.`} tone={a < 0.99 ? "bad" : a < 0.999 ? "warn" : undefined}>
        {copies === 1 ? `${number(up)} ÷ (${number(up)} + ${number(repair)}). ${fix > 2 ? "Descendez la réparation avant d’acheter plus solide : c’est souvent le moins cher." : "La réparation est déjà rapide. Pour aller plus loin : une machine plus fiable, ou une seconde."}`
          : socket ? (lost > 1 - SOCKET ? "Ici, les machines tombent ensemble plus souvent que la prise. Réparez plus vite d’abord. La prise deviendra ensuite la limite." : "La prise commune plafonne le tout à 99,95 %, même avec de meilleures machines. C’est elle, le point unique de défaillance.")
            : `Le service tombe seulement si les deux sont en panne ensemble : 1 − (${number((1 - alone) * 100, 3)} %)². Ce calcul suppose des pannes sans cause commune, et une bascule parfaite.`}
      </Read>
    </Box>
  );
}

/* The five tests, told apart by what is actually done. */

const Essais = () => (
  <Box>
    <Sorter ask="Quel essai est-ce ?" bins={[{ id: "lecture", name: "Lecture" }, { id: "table", name: "Sur table" }, { id: "simulation", name: "Simulation" }, { id: "parallele", name: "Parallèle" }, { id: "complete", name: "Interruption complète" }]} cards={[
      { text: "Le secours calcule les remboursements d’hier. Le site principal continue de payer ceux d’aujourd’hui.", bin: "parallele", why: "Les deux sites tournent. On compare les résultats, et la production n’a rien senti." },
      { text: "Chaque responsable reçoit le plan et renvoie ses corrections par courriel.", bin: "lecture", why: "Personne ne se réunit et rien ne bouge. On vérifie que le document est à jour." },
      { text: "Samedi à 6 h, on arrête le site principal. Les adhérents sont servis par le secours toute la journée.", bin: "complete", why: "La vraie charge passe au secours. C’est l’essai le plus probant, et celui qui peut vraiment tout arrêter." },
      { text: "Autour d’un café, Oumar lit : « l’eau monte dans la salle ». Chacun dit ce qu’il ferait, page du plan en main.", bin: "table", why: "On parle, on ne fait pas. Les trous entre deux rôles apparaissent très bien ainsi." },
      { text: "Les équipes prennent la route du secours, appellent les fournisseurs et sortent les bandes. Aucun système n’est démarré là-bas.", bin: "simulation", why: "On joue les gestes jusqu’à un point convenu. Il manque le démarrage du secours pour parler d’essai en parallèle." },
      { text: "Le secours démarre avec la copie de la veille, coupé du reste du réseau. On chronomètre. Rien n’est arrêté au site principal.", bin: "parallele", why: "Démarrer pour de vrai sans arrêter la production : c’est le parallèle. L’isolement évite l’envoi de vrais courriers." },
      { text: "L’accord écrit de la direction est exigé, avec un retour arrière minuté.", bin: "complete", why: "On demande cet accord parce que la production va s’arrêter. Aucun autre essai n’arrête volontairement le site principal." },
    ]} />
  </Box>
);

/* Seconds: what the intruder still has to cross, against the time the guard needs. */

type Sensor = "aucun" | "cloture" | "porte" | "salle";

function Secondes() {
  const [sensor, setSensor] = useState<Sensor>("porte");
  const [travel, setTravel] = useState(180);
  const [camera, setCamera] = useState(true);
  const [strong, setStrong] = useState(false);
  const layers = [{ name: "clôture", s: 15 }, { name: "cour", s: 40 }, { name: "porte", s: strong ? 240 : 120 }, { name: "salle", s: 90 }];
  const starts = layers.map((_, i) => layers.slice(0, i).reduce((t, l) => t + l.s, 0)), goal = starts[3] + layers[3].s;
  const alarm = sensor === "cloture" ? 0 : sensor === "porte" ? starts[2] : starts[3], doubt = camera ? 40 : 100;
  const watched = sensor !== "aucun", there = alarm + doubt + travel, margin = goal - there, win = watched && margin > 0;
  const zoom = 336 / Math.max(goal, watched ? there : 0), x = (s: number) => 12 + s * zoom;
  const fill = [STEEL, PALE, STEEL, PALE];
  return (
    <Box note="Durées choisies pour l’exemple. Sur un vrai site, elles se mesurent, de nuit et plusieurs fois.">
      <Choice<Sensor> label="Où est le premier capteur ?" options={[{ id: "aucun", name: "Nulle part" }, { id: "cloture", name: "Sur la clôture" }, { id: "porte", name: "Sur la porte" }, { id: "salle", name: "Dans la salle" }]} value={sensor} onChange={setSensor} />
      <Slider label="Trajet du garde" value={travel} show={`${number(travel / 60, 1)} min`} min={60} max={480} step={30} onChange={setTravel} />
      <Check label="Une caméra lève le doute tout de suite" checked={camera} onChange={setCamera} />
      <Check label="Porte renforcée : elle tient deux fois plus longtemps" checked={strong} onChange={setStrong} />
      <svg style={NARROW} viewBox="0 0 360 134" role="img" aria-label={`L’intrus atteint la cible en ${goal} secondes. ${watched ? `Le garde arrive au bout de ${there} secondes.` : "Personne n’est prévenu."}`}>
        <g fontSize="14" fill={INK}>
          <text x="12" y="14" fontWeight="700">L’intrus : {goal} s</text>
          {layers.map((l, i) => <g key={l.name}><rect x={x(starts[i])} y="22" width={l.s * zoom} height="26" fill={fill[i]} stroke={INK} strokeWidth="2" />{l.s * zoom > l.name.length * 8 + 4 && <text x={x(starts[i] + l.s / 2)} y="40" textAnchor="middle">{l.name}</text>}</g>)}
          <text x="12" y="74" fontWeight="700">{watched ? `Le garde : ${there} s` : "Le garde : jamais prévenu"}</text>
          {watched && <g>
            {alarm > 0 && <path d={`M12 95 H${x(alarm)}`} stroke={INK2} strokeWidth="2" strokeDasharray="4 5" />}
            <rect x={x(alarm)} y="82" width={doubt * zoom} height="26" fill={AMBER} stroke={INK} strokeWidth="2" /><rect x={x(alarm + doubt)} y="82" width={travel * zoom} height="26" fill={BRIGHT} stroke={INK} strokeWidth="2" />
            {doubt * zoom > 46 && <text x={x(alarm + doubt / 2)} y="100" textAnchor="middle">doute</text>}{travel * zoom > 46 && <text x={x(alarm + doubt + travel / 2)} y="100" textAnchor="middle">trajet</text>}
          </g>}
          <path d={`M${x(goal)} 18 V114`} stroke="#a83f29" strokeWidth="3" strokeDasharray="6 4" /><text x={Math.min(x(goal), 350)} y="130" textAnchor={x(goal) > 60 ? "end" : "start"}>cible atteinte</text>
        </g>
      </svg>
      <small>Clôture 15 s, cour 40 s, porte {strong ? 240 : 120} s, salle 90 s. {watched ? `Doute ${doubt} s, trajet ${travel} s.` : ""}</small>
      <Read title={!watched ? "Personne ne vient." : win ? `Le garde arrive ${margin} s avant.` : margin === 0 ? "Ils arrivent ensemble : trop tard." : `Le garde arrive ${-margin} s trop tard.`} tone={!win ? "bad" : margin < 60 ? "warn" : undefined}>
        {!watched ? "Sans capteur, la barrière ralentit l’intrus pour rien : la garde n’est prévenue par personne. Commencez par détecter."
          : win ? (margin < 60 ? "La marge est mince : un ascenseur occupé, une clé oubliée, et elle disparaît." : "L’alarme part assez tôt, et ce qui reste à franchir prend assez de temps.")
            : sensor === "salle" ? "L’alarme part quand presque tout est franchi. Le retard pris avant elle ne compte pas." : sensor === "porte" ? (strong ? "La porte renforcée ne suffit pas. Détectez dès la clôture, ou rapprochez le garde." : "Essayez de détecter plus tôt, avant de payer une porte plus épaisse. Puis comparez.")
                : `Le capteur est déjà au plus loin. Il reste ${[!camera && "à lever le doute plus vite", !strong && "à renforcer la porte", "à rapprocher le garde"].filter(Boolean).join(", ou ")}.`}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { semaine: Semaine, sites: Sites, raid: Raid, disponibilite: Disponibilite, essais: Essais, secondes: Secondes };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
