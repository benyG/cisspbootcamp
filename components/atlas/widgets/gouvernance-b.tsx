"use client";

import { type ReactNode, useState } from "react";

import { fr } from "@/lib/atlas/typography";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";
import { Neufs } from "./gouvernance-b-service";

const RUST = "#a83f29";
const PINK = "#fbd9cf";
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("fr-FR")} ${n >= 2 ? many : one}`;

/** The reading, with the French spaces that must not end a line. */
const Say = ({ title, tone, children }: { title: string; tone?: "bad" | "warn"; children: string }) => <Read title={fr(title)} tone={tone}>{fr(children)}</Read>;

/* ---------- STRIDE ---------- */

type Part = "entite" | "flux" | "processus" | "magasin";
type Letter = "S" | "T" | "R" | "I" | "D" | "E";
const PARTS: { id: Part; name: string }[] = [{ id: "entite", name: "L’adhérent" }, { id: "flux", name: "Le flux" }, { id: "processus", name: "L’application" }, { id: "magasin", name: "La base" }];
const LETTERS: { id: Letter; name: string; loses: string }[] = [
  { id: "S", name: "Usurpation", loses: "authentification" }, { id: "T", name: "Altération", loses: "intégrité" }, { id: "R", name: "Répudiation", loses: "non-répudiation" },
  { id: "I", name: "Divulgation", loses: "confidentialité" }, { id: "D", name: "Déni de service", loses: "disponibilité" }, { id: "E", name: "Élévation de privilège", loses: "autorisation" },
];
const THREATS: Record<Part, Partial<Record<Letter, string>>> = {
  entite: { S: "Quelqu’un se connecte avec le mot de passe d’un adhérent. Parade : un second facteur.", R: "« Je n’ai jamais demandé ce remboursement. » Parade : un journal protégé, ou une signature." },
  flux: { T: "Le montant est modifié pendant le trajet. Parade : TLS, qui détecte la modification.", I: "Le dossier est lu pendant le trajet. Parade : TLS, qui chiffre l’échange.", D: "La liaison est saturée et plus rien ne passe. Parade : filtrage en amont, liaison de secours." },
  processus: { S: "Une fausse application se fait passer pour la vraie auprès de la base. Parade : un certificat, une identité de service.", T: "Une entrée piégée change son comportement. Parade : contrôler chaque entrée.", R: "L’application valide un dossier sans noter pour qui. Parade : journaliser le compte, l’action, l’heure.", I: "Un message d’erreur affiche des détails internes. Parade : un message neutre pour l’utilisateur, le détail dans le journal.", D: "Une recherche trop lourde l’occupe entièrement. Parade : limites et quotas.", E: "Un adhérent obtient les fonctions d’administration. Parade : vérifier le droit à chaque demande, côté serveur." },
  magasin: { T: "Une ligne est changée directement dans la base. Parade : peu de comptes en écriture, contrôle d’intégrité.", I: "Une copie de la base est emportée. Parade : chiffrement au repos, droits de lecture limités.", D: "Le disque est plein ou effacé. Parade : alertes de capacité, sauvegardes.", R: "Si les journaux sont rangés ici, les effacer supprime la preuve. Parade : les envoyer ailleurs, en ajout seul." },
};
const ABSENT: Record<Part, string> = {
  entite: "Une entité externe est hors de notre système : on ne traite que son identité et ce qu’elle pourrait nier.",
  flux: "Un flux ne porte ni identité ni droits à lui. Ces menaces se cherchent à ses deux extrémités.",
  processus: "",
  magasin: "Un magasin ne décide de rien. L’identité et les droits se contrôlent dans le processus qui le lit.",
};

function Stride() {
  const [part, setPart] = useState<Part>("processus");
  const [letter, setLetter] = useState<Letter>("E");
  const on = (p: Part) => ({ stroke: p === part ? RUST : INK, strokeWidth: p === part ? 5 : 2.5 });
  const threat = THREATS[part][letter], info = LETTERS.find((l) => l.id === letter)!;
  const applies = LETTERS.filter((l) => THREATS[part][l.id]).map((l) => l.id);
  return (
    <Box note="Grille « STRIDE par élément », telle qu’on l’emploie le plus souvent. Elle sert à poser les questions, pas à clore la liste.">
      <Choice label="1. Un élément du plan" options={PARTS} value={part} onChange={setPart} />
      <svg viewBox="0 0 330 130" role="img" aria-label={`Plan : l’adhérent envoie un flux à l’application, à travers une frontière de confiance. L’application écrit dans la base. Élément choisi : ${PARTS.find((p) => p.id === part)!.name}.`}>
        <rect width="330" height="130" rx="10" fill="#eef4f2" />
        <path d="M122 8 v114" stroke={CORAL} strokeWidth="3" strokeDasharray="7 6" /><text x="114" y="20" textAnchor="end" fontSize="13" fill={RUST} fontWeight="700">frontière</text>
        <rect x="8" y="42" width="78" height="46" rx="3" fill={WHITE} {...on("entite")} /><text x="47" y="70" textAnchor="middle" fontSize="14" fontWeight="700" fill={INK}>Adhérent</text>
        <path d="M91 65 h50 m-9 -8 l9 8 l-9 8" fill="none" strokeLinecap="round" strokeLinejoin="round" {...on("flux")} /><text x="100" y="108" textAnchor="middle" fontSize="14" fontWeight="700" fill={INK}>Flux</text>
        <circle cx="191" cy="65" r="44" fill={WHITE} {...on("processus")} /><text x="191" y="70" textAnchor="middle" fontSize="13.5" fontWeight="700" fill={INK}>Application</text>
        <path d="M239 65 h18 m-7 -7 l7 7 l-7 7" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="264" y="44" width="58" height="42" fill={WHITE} /><path d="M264 44 h58 M264 86 h58" {...on("magasin")} /><text x="293" y="70" textAnchor="middle" fontSize="14" fontWeight="700" fill={INK}>Base</text>
      </svg>
      <div className="at-pick" role="group" aria-label="2. Une menace">
        <span>2. Une menace ({plural(applies.length, "question utile", "questions utiles")} ici)</span>
        {LETTERS.map((l) => { const yes = applies.includes(l.id); return <button key={l.id} type="button" aria-pressed={l.id === letter} aria-label={`${l.name}, ${yes ? "à examiner" : "peu parlant ici"}`} onClick={() => setLetter(l.id)} style={l.id === letter ? undefined : { background: yes ? SOFT : WHITE, color: yes ? INK : "#5d6f80", borderStyle: yes ? "solid" : "dashed" }}>{l.id} {yes ? "✓" : "·"}</button>; })}
      </div>
      <Say title={`${info.name} : contre la propriété « ${info.loses} »`} tone={threat ? undefined : "warn"}>{threat ?? ABSENT[part]}</Say>
    </Box>
  );
}

/* ---------- Attack tree ---------- */

/** Efforts in days, the same figures as the specimen of the sheet. */
function AttackTree() {
  const [mfa, setMfa] = useState(false);
  const [tape, setTape] = useState(false);
  const [two, setTwo] = useState(false);
  const code = mfa ? 9 : 2, read = tape ? null : 2, ask = two ? 14 : 8;
  const branches: { name: string; short: string; cost: number | null; leaves: [string, number | null][] }[] = [
    { name: "le compte d’Awa", short: "Se connecter", cost: 1 + code, leaves: [["Mot de passe", 1], ["2e facteur", code]] },
    { name: "la bande volée", short: "Voler la bande", cost: read === null ? null : 4 + read, leaves: [["La prendre", 4], ["La lire", read]] },
    { name: "l’employé convaincu", short: "Convaincre", cost: ask, leaves: [["Un employé exporte", ask]] },
  ];
  const best = Math.min(...branches.map((b) => b.cost ?? Infinity));
  const win = branches.findIndex((b) => b.cost === best);
  const days = (v: number | null) => (v === null ? "fermé" : plural(v, "jour"));
  const box = (x: number, y: number, w: number, a: string, b: string, state: "hot" | "cut" | "calm") => (
    <g key={`${x}-${y}`}><rect x={x} y={y} width={w} height="46" rx="7" fill={state === "cut" ? "#dfe5e3" : state === "hot" ? PINK : WHITE} stroke={state === "cut" ? "#8b9aa5" : state === "hot" ? RUST : INK} strokeWidth={state === "hot" ? 3 : 2} strokeDasharray={state === "cut" ? "5 4" : undefined} /><text x={x + w / 2} y={y + 19} textAnchor="middle" fontSize="12.5" fill={INK}>{a}</text><text x={x + w / 2} y={y + 37} textAnchor="middle" fontSize="13.5" fontWeight="800" fill={state === "cut" ? "#5d6f80" : state === "hot" ? RUST : INK}>{b}</text></g>
  );
  const all = mfa && tape && two;
  return (
    <Box note="Efforts inventés, en jours. « Fermé » : trop coûteux pour compter, pas impossible. Une vraie équipe estime à plusieurs, et revoit ses chiffres.">
      <svg viewBox="0 0 340 226" role="img" aria-label={`Arbre d’attaque. But : lire un dossier médical. ${branches.map((b) => `${b.short} : ${days(b.cost)}`).join(" ; ")}. Le chemin le moins cher passe par ${branches[win].name}.`}>
        <rect width="340" height="226" rx="10" fill="#eef4f2" />
        <path d={`M15 40 V${81 + 2 * 56}`} stroke={INK} strokeWidth="2.5" />
        <path d={`M15 40 V${81 + win * 56}`} stroke={RUST} strokeWidth="5" />
        {branches.map((b, i) => {
          const y = 58 + i * 56, hot = i === win, cut = b.cost === null, line = hot ? RUST : INK;
          return (
            <g key={b.short}>
              <path d={`M15 ${y + 23} H26`} stroke={line} strokeWidth={hot ? 5 : 2.5} strokeDasharray={cut ? "4 3" : undefined} />
              <path d={`M130 ${y + 23} H146`} stroke={line} strokeWidth={hot ? 4 : 2} strokeDasharray={cut ? "4 3" : undefined} />
              {box(26, y, 104, b.short, days(b.cost), hot ? "hot" : cut ? "cut" : "calm")}
              {b.leaves.map(([name, v], k) => box(146 + k * 100, y, b.leaves.length === 1 ? 186 : 86, name, days(v), v === null ? "cut" : hot ? "hot" : "calm"))}
              {b.leaves.length > 1 && <g><circle cx="239" cy={y + 23} r="10" fill={INK} /><text x="239" y={y + 27} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={WHITE}>ET</text></g>}
            </g>
          );
        })}
        <rect x="8" y="8" width="324" height="34" rx="8" fill={INK} /><text x="20" y="30" fontSize="14" fontWeight="700" fill={WHITE}>Lire un dossier médical</text><text x="320" y="30" textAnchor="end" fontSize="14" fontWeight="800" fill={AMBER}>OU : {days(best)}</text>
      </svg>
      <div>
        <Check label="Remplacer le code reçu par SMS par une clé liée au site" checked={mfa} onChange={setMfa} />
        <Check label="Chiffrer les bandes, avec la clé gardée ailleurs" checked={tape} onChange={setTape} />
        <Check label="Exiger deux accords pour un export" checked={two} onChange={setTwo} />
      </div>
      <Say title={`Chemin le moins cher : ${branches[win].name}, ${best} jours`} tone={all ? undefined : best <= 3 ? "bad" : "warn"}>
        {all ? "Tout est renforcé. L’arbre garde pourtant un chemin moins cher que les autres : le risque restant se surveille, et la direction l’accepte par écrit."
          : best <= 3 ? "C’est la première branche à traiter. Renforcer les autres maintenant ne changerait rien pour l’attaquant : essayez."
            : `Le but coûtait 3 jours, il en coûte ${best}. L’attaquant change de branche : regardez laquelle est devenue la plus facile.`}
      </Say>
    </Box>
  );
}

/* ---------- Awareness campaign ---------- */

function Campaign() {
  const [clicks, setClicks] = useState(10);
  const [reports, setReports] = useState(4);
  const before = clicks / (reports + 1);
  const show = before.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const kind = (i: number) => { const p = (i * 37 + 11) % 100; return p < clicks ? "clic" : p < clicks + reports ? "alerte" : "rien"; };
  return (
    <Box note="Hypothèses : 100 personnes, des réactions dans un ordre au hasard, et un message retiré de toutes les boîtes dès la première alerte. En moyenne : clics ÷ (signalements + 1).">
      <Slider label="Personnes qui cliquent" value={clicks} show={`${clicks} sur 100`} min={0} max={40} onChange={setClicks} />
      <Slider label="Personnes qui signalent" value={reports} show={`${reports} sur 100`} min={0} max={60} onChange={setReports} />
      <svg viewBox="0 0 400 106" role="img" aria-label={`Sur 100 personnes, ${clicks} cliquent et ${reports} signalent.`}>
        <rect width="400" height="106" rx="10" fill="#eef4f2" />
        {Array.from({ length: 100 }, (_, i) => { const k = kind(i), x = 17 + (i % 20) * 19.3, y = 15 + Math.floor(i / 20) * 19; return <g key={i}><circle cx={x} cy={y} r="7.5" fill={k === "clic" ? CORAL : k === "alerte" ? GREEN : STEEL} />{k === "clic" && <path d={`M${x - 3} ${y - 3} l6 6 m0 -6 l-6 6`} stroke={WHITE} strokeWidth="2.2" strokeLinecap="round" />}{k === "alerte" && <path d={`M${x - 3.5} ${y} l2.6 3 l4.6 -5.5`} fill="none" stroke={WHITE} strokeWidth="2.2" strokeLinecap="round" />}</g>; })}
      </svg>
      <Bars items={[
        { name: "Clics avant la première alerte", note: "ce que l’on n’a pas pu éviter", value: (before / 40) * 100, show: `${show} en moyenne`, tone: before >= 5 ? "bad" : before >= 2 ? "warn" : undefined },
        { name: "Clics évités par l’alerte", note: "si le message est retiré aussitôt", value: ((clicks - before) / 40) * 100, show: `${(clicks - before).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} en moyenne` },
      ]} />
      <Say title={clicks === 0 ? "Zéro clic : un très bon jour, pas une habitude" : reports === 0 ? "Personne ne prévient" : before < 1 ? "L’alerte arrive souvent avant le premier clic" : "L’alerte arrive après les premiers clics"} tone={clicks === 0 ? "warn" : reports === 0 ? "bad" : before >= 2 ? "warn" : undefined}>
        {clicks === 0 ? `Un message mieux fait en obtiendra. ${reports === 0 ? "Sans personne pour signaler, vous ne le saurez pas." : "Ce jour-là, ceux qui signalent feront la différence."}` : reports === 0 ? "Chaque clic a lieu, et la salle de veille l’apprend par ses conséquences. Ajoutez un seul signalement et regardez la barre." : before < 1 ? "Ceux qui signalent sont au moins aussi nombreux que ceux qui cliquent : la moitié des clics, ou plus, est évitée. C’est le comportement à encourager." : "Comparez : enlever deux clics, ou ajouter deux signalements ? Essayez, et regardez la première barre."}
      </Say>
    </Box>
  );
}

/* ---------- Spot the clues ---------- */

const ZONES: { id: string; name: string; shown: string; clue: boolean; why: string }[] = [
  { id: "nom", name: "Nom affiché", shown: "Nadège, direction", clue: false, why: "Ce nom ne prouve rien, ni dans un sens ni dans l’autre : l’expéditeur écrit ce qu’il veut dans ce champ. C’est l’adresse qu’il faut lire." },
  { id: "adresse", name: "Adresse", shown: "nadege@tamarln.example", clue: true, why: "Un « l » a remplacé le « i » de tamarin. Un domaine voisin appartient à quelqu’un d’autre." },
  { id: "objet", name: "Objet", shown: "[pression sur le temps]", clue: true, why: "Levier : l’urgence. Elle sert à faire agir avant de réfléchir. Seule, elle ne suffit pas à conclure : la maison aussi a des urgences." },
  { id: "texte", name: "Texte", shown: "[secret demandé, collègues tenus à l’écart]", clue: true, why: "Levier : l’autorité et l’isolement. On vous demande de ne pas en parler, donc de renoncer au contrôle qui arrêterait la fraude." },
  { id: "logo", name: "Logo", shown: "celui de la mutuelle, parfait", clue: false, why: "Un logo se copie en quelques secondes. Bien fait ou mal fait, il ne dit rien de l’expéditeur." },
  { id: "demande", name: "Demande", shown: "[payer sur un compte bancaire nouveau]", clue: true, why: "L’indice le plus sérieux : un changement de coordonnées bancaires. Il se vérifie par un appel à un numéro déjà connu, quelle que soit la qualité du message." },
  { id: "controle", name: "Contrôle du serveur", shown: "SPF, DKIM, DMARC : réussis", clue: false, why: "Le message vient bien du domaine affiché. Mais ce domaine est celui de l’imitateur. « Authentifié » ne veut pas dire « honnête »." },
];

function Clues() {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [last, setLast] = useState<string | null>(null);
  const zone = ZONES.find((z) => z.id === last), done = Object.keys(answers).length;
  const right = ZONES.filter((z) => answers[z.id] === z.clue).length;
  const say = (id: string, v: boolean) => { setAnswers({ ...answers, [id]: v }); setLast(id); };
  const small = (z: (typeof ZONES)[number], v: boolean) => { const picked = answers[z.id] === v, seen = z.id in answers; return <button type="button" aria-pressed={picked} aria-label={`${z.name} : ${v ? "indice" : "ne prouve rien"}`} onClick={() => say(z.id, v)} style={{ minHeight: 40, padding: "6px 10px", fontSize: ".9rem", ...(picked ? { background: seen && z.clue === v ? GREEN : RUST, color: WHITE, borderColor: "transparent" } : {}) }}>{picked ? (z.clue === v ? "✓ " : "✗ ") : ""}{v ? "Indice" : "Ne prouve rien"}</button>; };
  return (
    <Box note="Maquette : le texte du message n’est pas reproduit, seulement ce qu’il cherche à provoquer.">
      <p className="at-hint">Idriss reçoit ce courriel. Pour chaque élément : est-ce un indice de fraude, ou cela ne prouve-t-il rien ?</p>
      <div style={{ border: `2px solid ${INK}`, borderRadius: 12, overflow: "hidden" }}>
        {ZONES.map((z, i) => (
          <div key={z.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", padding: "9px 12px", background: z.id === last ? "#fdf6e3" : WHITE, borderTop: i ? "1px solid #dbe3e8" : undefined }}>
            <div style={{ flex: "1 1 190px", minWidth: 0, lineHeight: 1.3 }}><small style={{ display: "block", color: "#5d6f80", fontWeight: 600 }}>{z.name}</small><b style={{ overflowWrap: "anywhere" }}>{z.shown}</b></div>
            <div className="at-pick" role="group" aria-label={z.name}>{small(z, true)}{small(z, false)}</div>
          </div>
        ))}
      </div>
      <Say title={!zone ? "Sept éléments à juger" : done === ZONES.length ? `${right} sur ${ZONES.length}` : `${zone.name} : ${zone.clue ? "un indice" : "ne prouve rien"}`} tone={zone && answers[zone.id] !== zone.clue ? "bad" : undefined}>
        {!zone ? "Certains rassurent à tort, d’autres inquiètent à raison. Commencez par l’adresse." : done === ZONES.length ? `${zone.why} Et la conclusion ne change pas : Idriss ne répond pas, il appelle Nadège au numéro de l’annuaire.` : zone.why}
      </Say>
    </Box>
  );
}

/* ---------- RTO, WRT, RPO, MTD ---------- */

const JOBS = [
  { id: "soins", name: "Soins", mtd: 8, rpo: 1 },
  { id: "remb", name: "Remboursements", mtd: 24, rpo: 6 },
  { id: "site", name: "Site d’information", mtd: 72, rpo: 24 },
] as const;
const COPIES = [0.25, 1, 2, 4, 6, 12, 24];
const hours = (h: number) => (h < 1 ? `${h * 60} min` : `${h} h`);

function Timeline() {
  const [job, setJob] = useState<(typeof JOBS)[number]["id"]>("remb");
  const [copy, setCopy] = useState(5);
  const [rto, setRto] = useState(20);
  const [wrt, setWrt] = useState(6);
  const { mtd, rpo } = JOBS.find((j) => j.id === job)!;
  const lost = COPIES[copy], total = rto + wrt;
  const timeOk = total <= mtd, dataOk = lost <= rpo;
  const zero = 104, right = 206 / Math.max(mtd, total), left = 90 / Math.max(rpo, lost);
  const lostW = lost * left, rpoW = rpo * left, rtoW = rto * right, wrtW = wrt * right;
  return (
    <Box note="En haut, ce qui se passe. En dessous, ce que le métier accepte. Les deux côtés n’ont pas la même échelle. La perte montrée est la pire possible, si la copie est instantanée.">
      <Choice label="L’activité, et ce que le métier accepte" options={JOBS.map((j) => ({ id: j.id, name: j.name }))} value={job} onChange={setJob} />
      <svg viewBox="0 0 320 150" role="img" aria-label={`À gauche de l’incident : jusqu’à ${hours(lost)} de données perdues, pour ${hours(rpo)} acceptées. À droite : ${plural(rto, "heure")} de relance et ${plural(wrt, "heure")} de contrôle, pour une limite de ${mtd} heures.`}>
        <rect width="320" height="150" rx="10" fill="#eef4f2" />
        <rect x={zero - lostW} y="34" width={lostW} height="32" fill={dataOk ? AMBER : CORAL} /><rect x={zero} y="34" width={rtoW} height="32" fill={INK2} /><rect x={zero + rtoW} y="34" width={wrtW} height="32" fill={timeOk ? BRIGHT : CORAL} />
        {rtoW > 36 && <text x={zero + rtoW / 2} y="55" textAnchor="middle" fontSize="13.5" fontWeight="800" fill={WHITE}>RTO</text>}
        {wrtW > 36 && <text x={zero + rtoW + wrtW / 2} y="55" textAnchor="middle" fontSize="13.5" fontWeight="800" fill={INK}>WRT</text>}
        {lostW > 44 && <text x={zero - lostW / 2} y="55" textAnchor="middle" fontSize="13.5" fontWeight="800" fill={INK}>perte</text>}
        <rect x={zero - rpoW} y="76" width={rpoW} height="14" fill={WHITE} stroke={INK} strokeWidth="2.5" /><rect x={zero} y="76" width={mtd * right} height="14" fill={WHITE} stroke={INK} strokeWidth="2.5" />
        <text x={zero - 8} y="110" textAnchor="end" fontSize="13.5" fontWeight="800" fill={INK}>RPO {hours(rpo)}</text><text x={zero + 8} y="110" fontSize="13.5" fontWeight="800" fill={INK}>MTD {hours(mtd)}, à ne pas dépasser</text>
        <path d={`M${zero} 26 v90`} stroke={RUST} strokeWidth="4" /><text x={zero} y="19" textAnchor="middle" fontSize="13.5" fontWeight="800" fill={RUST}>Incident</text>
        <text x="10" y="138" fontSize="13" fill={INK}>← données</text><text x="310" y="138" textAnchor="end" fontSize="13" fill={INK}>temps d’arrêt →</text>
      </svg>
      <Slider label="Une copie toutes les" value={copy} show={hours(lost)} min={0} max={COPIES.length - 1} onChange={setCopy} />
      <Slider label="Relancer le système (RTO)" value={rto} show={hours(rto)} min={1} max={48} onChange={setRto} />
      <Slider label="Vérifier et ressaisir (WRT)" value={wrt} show={hours(wrt)} min={1} max={24} onChange={setWrt} />
      <Say title={`${timeOk ? "✓" : "✗"} Temps : ${rto} + ${wrt} = ${total} heures`} tone={timeOk ? undefined : "bad"}>{timeOk ? (total === mtd ? "Juste à la limite, sans aucune marge. Le moindre retard, et le métier ne tient plus." : mtd - total <= mtd * 0.1 ? "Sous la limite, avec très peu de marge. L’heure perdue à comprendre la panne compte aussi." : `Il reste ${mtd - total} h de marge pour l’imprévu.`) : `L’activité reprend ${total - mtd} h trop tard. Relancez plus vite, ou préparez mieux le contrôle : le MTD, lui, ne bouge pas.`}</Say>
      <Say title={`${dataOk ? "✓" : "✗"} Données : jusqu’à ${hours(lost)} perdues`} tone={dataOk ? undefined : "bad"}>{dataOk ? "Les copies sont assez rapprochées. Relancer plus vite n’y changerait rien : ce sont deux réglages séparés." : "Les copies sont trop espacées. Même une relance immédiate ne rendrait pas ces données : il faut copier plus souvent."}</Say>
    </Box>
  );
}

/* ---------- External dependencies ---------- */

type Out = "rien" | "courant" | "operateur" | "cloud" | "banque";
type Level = "ok" | "slow" | "down";
const OUTS: { id: Out; name: string }[] = [{ id: "rien", name: "Rien" }, { id: "courant", name: "Le courant" }, { id: "operateur", name: "L’opérateur" }, { id: "cloud", name: "Le cloud" }, { id: "banque", name: "La banque" }];
const SOURCES: { id: Out; name: string; x: number }[] = [{ id: "courant", name: "Courant", x: 44 }, { id: "operateur", name: "Opérateur", x: 124 }, { id: "cloud", name: "Cloud", x: 206 }, { id: "banque", name: "Banque", x: 286 }];
const WORK: { id: string; name: string; x: number; needs: Out[] }[] = [{ id: "accueil", name: "Accueil", x: 56, needs: ["courant", "operateur"] }, { id: "soins", name: "Soins", x: 165, needs: ["courant", "operateur", "cloud"] }, { id: "remb", name: "Paiements", x: 274, needs: ["courant", "operateur", "cloud", "banque"] }];
const LOOK: Record<Level, { fill: string; mark: string; word: string }> = { ok: { fill: SOFT, mark: "✓", word: "normal" }, slow: { fill: "#fdeec8", mark: "~", word: "au ralenti" }, down: { fill: PINK, mark: "✗", word: "à l’arrêt" } };

function Dependencies() {
  const [out, setOut] = useState<Out>("operateur");
  const [power, setPower] = useState(false);
  const [second, setSecond] = useState(false);
  const [apart, setApart] = useState(false);
  const [paper, setPaper] = useState(false);
  const level = (id: string, needs: Out[]): Level => {
    if (!needs.includes(out)) return "ok";
    if (out === "courant" && power) return "ok";
    if (out === "operateur" && second && apart) return "ok";
    return paper && id === "soins" ? "slow" : "down";
  };
  const states = WORK.map((w) => ({ ...w, level: level(w.id, w.needs) }));
  const count = states.filter((s) => s.level === "down").length;
  const covered = (out === "courant" && power) || (out === "operateur" && second && apart);
  const why = out === "rien" ? "Choisissez ce qui tombe. Rien, dans l’immeuble, n’aura changé."
    : out === "courant" ? (power ? "Le groupe électrogène prend le relais après l’onduleur, aussi longtemps que le carburant arrive. C’est la dépendance suivante." : "Tout ce qui est branché s’arrête, y compris le matériel de l’opérateur dans l’immeuble.")
      : out === "operateur" ? (second && apart ? "Le second câble entre par une autre rue : la coupure n’en touche qu’un." : second ? "Deux contrats, mais la même tranchée : la pelleteuse a coupé les deux. Changez le trajet." : apart ? "Changer de rue ne sert à rien sans second opérateur : il n’y a toujours qu’une liaison à couper." : "Une seule liaison : l’accueil perd le téléphone, et le cloud devient hors d’atteinte alors qu’il fonctionne.")
        : out === "cloud" ? "Ni le courant ni une seconde liaison n’y changent rien. Il faut une copie ailleurs, ou une façon de travailler sans lui."
          : "Un seul maillon s’arrête, et une seule activité avec lui. C’est peut-être une concentration acceptable : à la direction de le décider.";
  return (
    <Box note="Modèle simplifié : quatre dépendances, trois activités.">
      <Choice label="Qu’est-ce qui tombe ?" options={OUTS} value={out} onChange={setOut} />
      <svg viewBox="0 0 330 186" role="img" aria-label={`Activités : ${states.map((s) => `${s.name}, ${LOOK[s.level].word}`).join(" ; ")}.`}>
        <rect width="330" height="186" rx="10" fill="#eef4f2" />
        {WORK.flatMap((w) => w.needs.map((n) => { const s = SOURCES.find((x) => x.id === n)!, cut = n === out && !covered; return <path key={`${w.id}${n}`} d={`M${s.x} 134 L${w.x} 62`} stroke={cut ? RUST : "#9fb0bb"} strokeWidth={cut ? 3.5 : 2} strokeDasharray={cut ? "6 5" : undefined} />; }))}
        {states.map((s) => <g key={s.id}><rect x={s.x - 49} y="12" width="98" height="50" rx="8" fill={LOOK[s.level].fill} stroke={s.level === "down" ? RUST : INK} strokeWidth="2.5" /><text x={s.x} y="32" textAnchor="middle" fontSize="14" fontWeight="700" fill={INK}>{s.name}</text><text x={s.x} y="51" textAnchor="middle" fontSize="13" fontWeight="800" fill={s.level === "down" ? RUST : INK}>{LOOK[s.level].mark} {LOOK[s.level].word}</text></g>)}
        {SOURCES.map((s) => { const off = s.id === out; return <g key={s.id}><rect x={s.x - 38} y="130" width="76" height="46" rx="10" fill={off ? RUST : INK2} /><text x={s.x} y="149" textAnchor="middle" fontSize="13" fontWeight="700" fill={WHITE}>{s.name}</text><text x={s.x} y="167" textAnchor="middle" fontSize="12.5" fill={WHITE}>{off ? "✗ coupé" : "✓ actif"}</text></g>; })}
      </svg>
      <div>
        <Check label="Onduleur et groupe électrogène" checked={power} onChange={setPower} />
        <Check label="Un second opérateur" checked={second} onChange={setSecond} />
        <Check label="Faire entrer le second câble par une autre rue" checked={apart} onChange={setApart} />
        <Check label="Des formulaires papier pour les soins" checked={paper} onChange={setPaper} />
      </div>
      <Say title={out === "rien" ? "Tout va bien, pour l’instant" : count ? `${plural(count, "activité")} à l’arrêt` : covered ? "Tout continue" : "Tout le monde travaille, au moins au ralenti"} tone={out === "rien" || covered ? undefined : count > 1 ? "bad" : "warn"}>{why}</Say>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { stride: Stride, arbre: AttackTree, campagne: Campaign, indices: Clues, frise: Timeline, dependances: Dependencies, neufs: Neufs };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
