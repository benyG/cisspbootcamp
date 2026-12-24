"use client";

import { type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, SOFT, STEEL, WHITE } from "../person";
import { Bars, Box, Check, Choice, Read, Slider } from "./kit";

const RED = "#a83f29";
const YES_NO = [{ id: "oui", name: "Oui" }, { id: "non", name: "Non" }];
type YesNo = "oui" | "non";
const minutes = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v < 1 ? 4 : v < 100 ? 2 : 1 });

/* Who to warn: the answer changes with the data, the head count, the role and the place. */

type Size = "peu" | "beaucoup" | "etat";
type Duty = { when: 0 | 1 | 2 | 3; who: string; note: string };
const WHEN = ["Tout de suite", "En quelques jours", "60 jours au plus", "Une fois par an"];

function QuiPrevenir() {
  const [data, setData] = useState(true);
  const [sealed, setSealed] = useState(false);
  const [size, setSize] = useState<Size>("beaucoup");
  const [associate, setAssociate] = useState(false);
  const [quebec, setQuebec] = useState(false);
  const [newYork, setNewYork] = useState(true);
  const [listed, setListed] = useState(false);
  const [insured, setInsured] = useState(true);
  const open = data && !sealed;
  const mine = open && !associate;
  const duties: Duty[] = [{ when: 0, who: "Direction et cellule de crise", note: "par téléphone, hors du réseau atteint" }];
  if (data) duties.push({ when: 0, who: "Responsable de la vie privée", note: "il analyse le risque, et tout s’écrit" });
  if (data && associate) duties.push({ when: 0, who: "Votre client, l’entité couverte", note: sealed ? "selon ce que dit le contrat" : "HIPAA : 60 jours au plus ; le contrat dit souvent bien moins" });
  if (insured) duties.push({ when: 0, who: "L’assureur cyber", note: "le contrat fixe le délai" });
  duties.push({ when: 0, who: "Le FBI (IC3) et la CISA", note: "signalement conseillé, pour l’enquête et l’aide" });
  if (mine && quebec) duties.push({ when: 0, who: "La CAI et les adhérents du Québec", note: "avec diligence, si le risque de préjudice est sérieux" });
  if (newYork) duties.push({ when: 1, who: "Le NYDFS, à New York", note: "72 heures après avoir établi l’incident ; 24 heures après une rançon payée" });
  if (listed) duties.push({ when: 1, who: "La SEC, formulaire 8-K", note: "4 jours ouvrables après avoir jugé l’incident significatif" });
  if (mine) duties.push({ when: 2, who: "Les personnes concernées", note: "sans délai déraisonnable après la découverte" });
  if (mine && size !== "peu") duties.push({ when: 2, who: "Le ministère de la Santé (HHS)", note: "en même temps que les personnes" });
  if (mine && size === "etat") duties.push({ when: 2, who: "Les grands médias de cet État", note: "plus de 500 résidents du même État" });
  if (mine) duties.push({ when: 2, who: "Les autorités de chaque État", note: "chaque État a sa loi et son délai : à vérifier" });
  if (mine && size === "peu") duties.push({ when: 3, who: "Le ministère de la Santé (HHS)", note: "le registre, 60 jours au plus après la fin de l’année" });
  const outside = duties.some((d) => d.when > 0);
  return (
    <Box note="Repères pour les États-Unis et le Québec, fin 2026. La loi CIRCIA prévoit d’autres avis à la CISA, mais son règlement final n’est pas encore en vigueur. Le juriste vérifie les textes et les contrats qui vous concernent.">
      <Check label="Des données de santé d’adhérents sont touchées" checked={data} onChange={setData} />
      {data && <Check label="Elles étaient chiffrées, et la clé est en sûreté" checked={sealed} onChange={setSealed} />}
      {data && <Check label="Vous êtes associé d’affaires : ces données sont celles d’un client" checked={associate} onChange={setAssociate} />}
      {mine && <Choice<Size> label="Personnes touchées" options={[{ id: "peu", name: "Moins de 500" }, { id: "beaucoup", name: "500 ou plus, dans plusieurs États" }, { id: "etat", name: "Plus de 500 dans un même État" }]} value={size} onChange={setSize} />}
      {mine && <Check label="Certaines vivent au Québec" checked={quebec} onChange={setQuebec} />}
      <Check label="Vous êtes assureur sous licence à New York" checked={newYork} onChange={setNewYork} />
      <Check label="Votre société est cotée en bourse" checked={listed} onChange={setListed} />
      <Check label="Une assurance couvre les cyberattaques" checked={insured} onChange={setInsured} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8 }} aria-live="polite">
        {WHEN.map((title, when) => ({ title, list: duties.filter((d) => d.when === when), when })).filter((c) => c.list.length > 0).map((c) => (
          <div key={c.title} style={{ borderTop: `5px solid ${[CORAL, AMBER, GREEN, STEEL][c.when]}`, background: WHITE, borderRadius: 8, padding: "8px 10px" }}>
            <b>{c.title}</b>
            <ul style={{ display: "grid", gap: 6, marginTop: 4 }}>{c.list.map((d) => <li key={d.who} style={{ lineHeight: 1.3 }}>{d.who}<small style={{ display: "block" }}>{d.note}</small></li>)}</ul>
          </div>
        ))}
      </div>
      <Read title={data && sealed ? "Pas d’avis HIPAA, mais la décision s’écrit." : data && associate ? "Votre rôle change tout." : outside ? "Une seule histoire, plusieurs destinataires." : "En interne d’abord, toujours."}>
        {data && sealed ? "Un exemple : un ordinateur perdu, bien chiffré, dont la clé est ailleurs. Gardez la preuve du chiffrement et la raison du choix." : data && associate ? "Vous prévenez votre client. C’est lui qui répond des avis aux personnes et au HHS, même s’il vous en confie l’envoi." : outside ? "Les délais ne partent pas tous du même moment : découverte, incident établi, incident jugé significatif. Une même chronologie, tenue par une seule personne, évite de se contredire." : "Aucun avis obligatoire n’apparaît avec ces réponses. La cellule vérifie tout de même les contrats et les lois des États."}
      </Read>
    </Box>
  );
}

/* Order of volatility: what is left of each trace while one collects another. */

/** Half-lives and durations are illustrative: they only keep the right order of magnitude. */
const TRACES = [
  { id: "disque", name: "Disque", half: 90, cost: 2, rank: 3, live: false },
  { id: "bande", name: "Bande de la veille", half: 90000, cost: 1, rank: 5, live: false },
  { id: "memoire", name: "Mémoire et connexions", half: 0.6, cost: 1 / 3, rank: 1, live: true },
  { id: "distant", name: "Journaux du serveur central", half: 900, cost: 1 / 4, rank: 4, live: false },
  { id: "temp", name: "Fichiers temporaires", half: 4, cost: 1 / 6, rank: 2, live: true },
];

function Ordre() {
  const [taken, setTaken] = useState<Record<string, number>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [hours, setHours] = useState(0);
  const [off, setOff] = useState(false);
  const left = (t: (typeof TRACES)[number]) => (off && t.live ? 0 : 100 * 2 ** (-hours / t.half));
  const take = (t: (typeof TRACES)[number]) => { setTaken({ ...taken, [t.id]: left(t) }); setOrder([...order, t.id]); setHours(hours + t.cost); };
  const done = order.length === TRACES.length;
  const ranks = order.map((id) => TRACES.find((t) => t.id === id)!.rank);
  const sorted = ranks.every((r, i) => i === 0 || r > ranks[i - 1]);
  const kept = TRACES.reduce((s, t) => s + (taken[t.id] ?? 0), 0) / TRACES.length;
  const last = TRACES.find((t) => t.id === order[order.length - 1]);
  const total = Math.round(hours * 60);
  const lost = TRACES.filter((t) => t.live && (t.id in taken ? taken[t.id] === 0 : off)).map((t) => t.id);
  return (
    <Box note="Modèle simplifié : les vitesses sont choisies pour montrer l’ordre, pas pour prédire un cas réel.">
      <p className="at-hint">Le serveur tourne encore. Que recueillez-vous ensuite ? <span>{Math.floor(total / 60)} h {String(total % 60).padStart(2, "0")} écoulées</span></p>
      <div className="at-pick" role="group" aria-label="Trace à recueillir">{TRACES.map((t) => <button key={t.id} type="button" disabled={t.id in taken} aria-pressed={t.id in taken} onClick={() => take(t)}>{t.id in taken ? `${order.indexOf(t.id) + 1}. ` : ""}{t.name}</button>)}</div>
      <Bars items={TRACES.map((t) => { const now = taken[t.id] ?? left(t); return { name: t.name, note: t.id in taken ? "recueilli" : off && t.live ? "perdu à l’arrêt" : "pas encore recueilli", value: now, show: `${Math.round(now)} %`, tone: now < 40 ? "bad" as const : now < 85 ? "warn" as const : undefined }; })} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="at-tool" disabled={off || done} onClick={() => setOff(true)}>Couper le courant</button>
        <button type="button" className="at-tool" onClick={() => { setTaken({}); setOrder([]); setHours(0); setOff(false); }}>Recommencer</button>
      </div>
      {done ? (
        <Read title={`${Math.round(kept)} % des traces sauvées.`} tone={sorted && kept > 90 ? undefined : "warn"}>{sorted && lost.length === 0 ? "Du plus fragile au plus durable : c’est l’ordre de la RFC 3227." : lost.length ? "Le courant a emporté ce qui n’existait que machine allumée. Aucun ordre ne le rattrape ensuite." : "Essayez du plus fragile au plus durable. La bande de la veille peut attendre une semaine, la mémoire non."}</Read>
      ) : lost.includes("memoire") ? (
        <Read title="La mémoire est perdue." tone="bad">Programmes actifs, connexions, clés de déchiffrement : tout a disparu d’un coup. Si le disque était chiffré, il est peut-être illisible maintenant.</Read>
      ) : off ? (
        <Read title={lost.length ? "La mémoire est sauvée, pas les fichiers temporaires." : "La coupure n’emporte plus rien de fragile."} tone={lost.length ? "warn" : undefined}>{lost.length ? "Vous aviez recueilli le plus pressé avant l’arrêt. Il restait une étape." : "La mémoire et les fichiers temporaires étaient déjà recueillis. Le disque, les journaux et la bande supportent l’arrêt."}</Read>
      ) : last && !("memoire" in taken) ? (
        <Read title="Pendant ce temps, la mémoire a changé." tone="warn">{last.name} : ce n’était pas le plus pressé. Regardez ce qu’il reste de la mémoire.</Read>
      ) : (
        <Read title={last ? "Continuez." : "À vous."}>{last ? "Chaque collecte prend du temps, et ce temps coûte aux traces les plus fragiles." : "Choisissez une première trace, ou voyez ce que provoque une coupure de courant."}</Read>
      )}
    </Box>
  );
}

/* Configuration drift, week after week. */

type Watch = "rien" | "alerte" | "robot";
const DRIFTS = [2, 3, 5, 6, 9, 11, 13, 14, 17, 19, 22, 25];

function Derive() {
  const [week, setWeek] = useState(12);
  const [watch, setWatch] = useState<Watch>("rien");
  const [unwritten, setUnwritten] = useState(false);
  const happened = DRIFTS.filter((d) => d <= week).length;
  const open = DRIFTS.map((d) => d <= week && (watch === "rien" || (watch === "alerte" && d > week - 2)));
  const count = open.filter(Boolean).length;
  return (
    <Box note="Douze serveurs partis de la même image. Les semaines où un réglage bouge sont inventées pour l’exemple.">
      <Slider label="Temps depuis l’installation" value={week} show={week === 0 ? "le premier jour" : `${week} semaine${week > 1 ? "s" : ""}`} min={0} max={26} onChange={setWeek} />
      <Choice<Watch> label="Qui compare à la référence ?" options={[{ id: "rien", name: "Personne" }, { id: "alerte", name: "Un robot qui alerte" }, { id: "robot", name: "Un robot qui rétablit" }]} value={watch} onChange={setWatch} />
      <Check label="Un changement approuvé n’a pas été inscrit dans la référence" checked={unwritten} onChange={setUnwritten} />
      <svg viewBox="0 0 330 112" role="img" aria-label={`${count} serveur${count > 1 ? "s" : ""} sur 12 en écart avec la référence`} style={{ width: "100%", maxWidth: 440, height: "auto" }}>
        {DRIFTS.map((d, i) => {
          const x = 6 + (i % 6) * 54, y = 6 + Math.floor(i / 6) * 54, own = unwritten && i === 4;
          return (
            <g key={d} transform={`translate(${x} ${y})`}>
              <rect width="46" height="46" rx="6" fill={open[i] ? "#f8ddd6" : SOFT} stroke={open[i] ? CORAL : GREEN} strokeWidth="1.5" />
              <path d="M9 12 h28 M9 20 h28" stroke={open[i] ? CORAL : GREEN} strokeWidth="4" strokeLinecap="round" />
              <text x="23" y="41" textAnchor="middle" fontSize="16" fontWeight="700" fill={open[i] ? RED : "#0d6d5b"}>{open[i] ? "≠" : "="}</text>
              {own && <circle cx="41" cy="5" r="6" fill={AMBER} stroke={INK} />}
            </g>
          );
        })}
      </svg>
      <p className="at-hint">{count} écart{count > 1 ? "s" : ""} ouvert{count > 1 ? "s" : ""}{unwritten ? ", et un changement légitime (point jaune) absent de la référence" : ""}.</p>
      {unwritten && watch === "robot" ? (
        <Read title="Le robot défait un changement approuvé." tone="bad">Pour lui, tout ce qui n’est pas dans la référence est une erreur. Clore un changement, c’est donc aussi mettre la référence à jour.</Read>
      ) : watch === "rien" ? (
        <Read title={count === 0 ? "Tout est identique, pour l’instant." : "Personne ne le voit."} tone={count > 3 ? "bad" : count ? "warn" : undefined}>{count === 0 ? "Avancez le curseur : un dépannage le soir, un essai jamais défait, et l’écart commence." : "Aucun de ces réglages n’a déclenché d’alarme. On les découvrira à l’audit, ou après un incident."}</Read>
      ) : watch === "alerte" ? (
        <Read title={`${happened} écart${happened > 1 ? "s" : ""} signalé${happened > 1 ? "s" : ""} depuis le début.`}>Un humain décide : corriger le serveur, ou faire évoluer la référence. L’écart vit le temps d’être traité.</Read>
      ) : (
        <Read title={`${happened} écart${happened > 1 ? "s" : ""} corrigé${happened > 1 ? "s" : ""} dans la nuit.`}>Rapide, mais aveugle à la raison. Si le même écart revient chaque nuit, cherchez qui défait le réglage.</Read>
      )}
    </Box>
  );
}

/* CISA BOD 26-04 (June 2026): exposure, KEV, automation, impact. Days; 0 = next upgrade. */

function delay(exposed: boolean, kev: boolean, auto: boolean, total: boolean): { days: number; hunt: boolean } {
  if (exposed && kev) return { days: total || auto ? 3 : 14, hunt: total };
  if (exposed && auto) return { days: total ? 3 : 14, hunt: false };
  if (exposed) return { days: total ? 14 : 60, hunt: false };
  if (kev) return { days: auto && total ? 3 : 14, hunt: auto && total };
  return { days: auto ? 60 : 0, hunt: false };
}

function DelaiCorrectif() {
  const [exposed, setExposed] = useState<YesNo>("oui");
  const [kev, setKev] = useState<YesNo>("non");
  const [auto, setAuto] = useState<YesNo>("oui");
  const [total, setTotal] = useState<YesNo>("non");
  const { days, hunt } = delay(exposed === "oui", kev === "oui", auto === "oui", total === "oui");
  const x = (d: number) => 16 + (d / 60) * 240;
  const at = days === 0 ? 300 : x(days);
  const yesNo = YES_NO as { id: YesNo; name: string }[];
  return (
    <Box note="Grille de la directive BOD 26-04 de la CISA (juin 2026), obligatoire pour les agences civiles fédérales américaines seulement. Délais en jours calendaires.">
      <Choice<YesNo> label="Le système est exposé publiquement" options={yesNo} value={exposed} onChange={setExposed} />
      <Choice<YesNo> label="La faille est dans la liste KEV (déjà exploitée)" options={yesNo} value={kev} onChange={setKev} />
      <Choice<YesNo> label="L’attaque peut être automatisée" options={yesNo} value={auto} onChange={setAuto} />
      <Choice<YesNo> label="Elle donne le contrôle total du système" options={yesNo} value={total} onChange={setTotal} />
      <svg viewBox="0 0 330 74" role="img" aria-label={days ? `Délai de correction : ${days} jours` : "Correction à la prochaine mise à niveau"} style={{ width: "100%", maxWidth: 440, height: "auto" }}>
        <path d="M16 44 H256" stroke={STEEL} strokeWidth="6" strokeLinecap="round" /><path d="M262 44 H300" stroke={STEEL} strokeWidth="6" strokeDasharray="2 9" strokeLinecap="round" />
        <path d={`M16 44 H${days ? at : 256}`} stroke={days === 3 ? CORAL : days === 14 ? AMBER : GREEN} strokeWidth="6" strokeLinecap="round" />
        {[3, 14, 60].map((d) => <g key={d}><circle cx={x(d)} cy="44" r="5" fill={WHITE} stroke={INK} strokeWidth="1.5" /><text x={x(d) + (d === 3 ? -4 : 0)} y="66" textAnchor="middle" fontSize="12" fill={INK}>{d} j</text></g>)}
        <circle cx="300" cy="44" r="5" fill={WHITE} stroke={INK} strokeWidth="1.5" /><text x="326" y="66" textAnchor="end" fontSize="12" fill={INK}>plus tard</text>
        <path d={`M${at} 36 l-8 -13 h16z`} fill={INK} />
      </svg>
      <Read title={days ? `${days} jours pour corriger.` : "À la prochaine mise à niveau majeure."} tone={days === 3 ? "bad" : days === 14 ? "warn" : undefined}>
        {days === 3 ? "Essai court, premier anneau dans la journée, puis tout le parc." : days === 14 ? "Le temps d’un essai normal et d’un déploiement par anneaux." : days === 60 ? "Le cycle régulier suffit, à condition de tenir la date." : "Pas d’exploitation recensée, système non exposé, attaque difficile à automatiser : elle attend l’entretien prévu. Si l’une de ces réponses change, le délai se resserre."}
        {hunt ? " Il faut aussi chercher des traces d’intrusion : corriger n’expulse pas quelqu’un qui est déjà entré." : ""}
      </Read>
      <p className="at-hint">Remarquez ce qui manque : le score CVSS n’est pas une des quatre questions.</p>
    </Box>
  );
}

/* Separation of duties on a payment chain. */

const TASKS = [{ id: "creer", name: "Créer le fournisseur" }, { id: "saisir", name: "Saisir la facture" }, { id: "approuver", name: "Approuver la facture" }, { id: "payer", name: "Payer" }, { id: "rapprocher", name: "Rapprocher la banque" }];
type Clerk = "idriss" | "fatou" | "nadege";
const CLERKS: { id: Clerk; name: string; tint: string }[] = [{ id: "idriss", name: "Idriss", tint: SOFT }, { id: "fatou", name: "Fatou", tint: "#fbe3b4" }, { id: "nadege", name: "Nadège", tint: "#cfdcea" }];
const RULES = [
  { a: 0, b: 3, why: "Créer et payer : de quoi régler un fournisseur inventé" },
  { a: 1, b: 2, why: "Saisir et approuver : l’accord ne contrôle plus rien" },
  { a: 3, b: 4, why: "Payer et rapprocher : de quoi masquer un écart" },
];

function Conflits() {
  const [who, setWho] = useState<Clerk[]>(["idriss", "idriss", "nadege", "idriss", "idriss"]);
  const broken = RULES.filter((r) => who[r.a] === who[r.b]);
  const needed = new Set(who).size;
  return (
    <Box note="Trois règles seulement, pour l’exemple. Un vrai référentiel en compte davantage.">
      {TASKS.map((t, i) => <Choice<Clerk> key={t.id} label={t.name} options={CLERKS} value={who[i]} onChange={(v) => setWho(who.map((w, k) => (k === i ? v : w)))} />)}
      <svg viewBox="0 0 330 118" role="img" aria-label={`${broken.length} conflit${broken.length > 1 ? "s" : ""} entre les cinq tâches`} style={{ width: "100%", maxWidth: 440, height: "auto" }}>
        <path d="M32 84 H298" stroke={STEEL} strokeWidth="3" />
        {RULES.map((r) => {
          const bad = who[r.a] === who[r.b], x1 = 33 + r.a * 66, x2 = 33 + r.b * 66, top = r.b - r.a > 1 ? 14 : 34;
          return <g key={r.why}><path d={`M${x1} 64 C${x1} ${top} ${x2} ${top} ${x2} 64`} fill="none" stroke={bad ? CORAL : GREEN} strokeWidth={bad ? 3 : 1.5} strokeDasharray={bad ? undefined : "4 4"} />{bad && <text x={(x1 + x2) / 2} y={r.b - r.a > 1 ? 23 : 37} textAnchor="middle" fontSize="13" fontWeight="700" fill={RED}>conflit</text>}</g>;
        })}
        {TASKS.map((t, i) => { const c = CLERKS.find((p) => p.id === who[i])!; return <g key={t.id} transform={`translate(${33 + i * 66} 84)`}><rect x="-32" y="-20" width="64" height="40" rx="6" fill={c.tint} stroke={INK} /><text y="-4" textAnchor="middle" fontSize="12.2" textLength={i === 4 ? 57 : undefined} lengthAdjust="spacingAndGlyphs" fill={INK}>{["Créer", "Saisir", "Approuver", "Payer", "Rapprocher"][i]}</text><text y="12" textAnchor="middle" fontSize="12.5" fontWeight="700" fill={INK}>{c.name}</text></g>; })}
      </svg>
      <Read title={broken.length ? `${broken.length} conflit${broken.length > 1 ? "s" : ""}.` : "Aucun conflit."} tone={broken.length > 1 ? "bad" : broken.length ? "warn" : undefined}>
        {broken.length ? `${broken.map((r) => r.why).join(". ")}.` : needed === 2 ? "Deux personnes suffisent, à condition de bien croiser les tâches. Mais qui remplace celle qui part en congé ?" : "Chaque étape sensible est vérifiée par quelqu’un d’autre."}
      </Read>
      <p className="at-hint">{needed === 1 ? "Une seule personne peut mener la fraude de bout en bout, et la cacher." : broken.length ? "D’autres personnes tiennent les autres étapes, mais un seul conflit suffit à ouvrir une brèche : celui qui cumule n’a pas besoin de complice à cet endroit." : `Tenir toute la chaîne, du faux fournisseur au contrôle de la banque, demande l’entente de ${needed} personnes : c’est la collusion.`}</p>
    </Box>
  );
}

/* Nines, in minutes. */

const LEVELS = [90, 95, 99, 99.5, 99.9, 99.95, 99.99, 99.999];
type Period = "an" | "mois" | "semaine";
const PERIODS: { id: Period; name: string; min: number; per: string }[] = [{ id: "an", name: "Un an", min: 525600, per: "par an de 365 jours" }, { id: "mois", name: "Un mois", min: 43200, per: "par mois de 30 jours" }, { id: "semaine", name: "Une semaine", min: 10080, per: "par semaine" }];
type Build = "un" | "serie" | "parallele";
const clean = (v: number, digits: number) => Number(v.toFixed(digits));

function long(min: number): string {
  if (min * 60 < 0.01) return "moins d’un centième de seconde";
  if (min < 1) return `${minutes(clean(min * 60, 2))} secondes`;
  if (min < 60) return `${Math.floor(min)} min ${Math.round((min % 1) * 60)} s`;
  const m = Math.round(min), days = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return days ? `${days} j ${h} h ${m % 60} min` : `${h} h ${m % 60} min`;
}

function Neufs() {
  const [level, setLevel] = useState(4);
  const [period, setPeriod] = useState<Period>("an");
  const [build, setBuild] = useState<Build>("un");
  const [outage, setOutage] = useState(45);
  const down = clean(1 - LEVELS[level] / 100, 6);
  const real = build === "un" ? down : build === "serie" ? 1 - (1 - down) ** 2 : down ** 2;
  const span = PERIODS.find((p) => p.id === period)!;
  const allowed = clean(real * span.min, 8);
  const used = (outage / allowed) * 100;
  const percent = clean(100 * (1 - real), 8).toLocaleString("fr-FR", { maximumFractionDigits: 8 });
  return (
    <Box note="Arrêt permis = durée de la période × (1 − disponibilité). En parallèle, le calcul suppose des pannes indépendantes, ce qui est rare en vrai.">
      <Slider label="Disponibilité promise par chaque service" value={level} show={`${LEVELS[level].toLocaleString("fr-FR", { maximumFractionDigits: 3 })} %`} min={0} max={LEVELS.length - 1} onChange={setLevel} />
      <Choice<Period> label="Mesurée sur" options={PERIODS} value={period} onChange={setPeriod} />
      <Choice<Build> label="Votre portail dépend de" options={[{ id: "un", name: "Un service" }, { id: "serie", name: "Deux, il faut les deux" }, { id: "parallele", name: "Deux, un seul suffit" }]} value={build} onChange={setBuild} />
      <Slider label="Une panne de" value={outage} show={outage < 60 ? `${outage} min` : `${Math.floor(outage / 60)} h ${String(outage % 60).padStart(2, "0")}`} min={5} max={600} step={5} onChange={setOutage} />
      <Bars items={[{ name: "Arrêt permis", note: span.per, value: 100, show: allowed < 0.001 ? "presque rien" : `${minutes(allowed)} min` }, { name: "Consommé par cette panne", note: used > 100 ? "la promesse est manquée" : "la promesse tient", value: used, show: used > 9999 ? "plus de 100 fois" : `${Math.round(used).toLocaleString("fr-FR")} %`, tone: used > 100 ? "bad" : used > 60 ? "warn" : undefined }]} />
      <Read title={`${percent} % : ${long(allowed)} ${span.per}.`} tone={used > 100 ? "bad" : undefined}>
        {build === "serie" ? "Chaque maillon ajoute ses arrêts. L’ensemble promet moins que chacun." : build === "parallele" ? "Il faut que les deux tombent en même temps. Une même mise à jour, ou le même câble, suffit à ruiner ce beau chiffre." : allowed < 10 ? "Pas le temps d’appeler quelqu’un : la bascule doit être automatique." : used > 100 ? period === "an" ? "Une seule panne a mangé la marge de toute l’année. Il faut une panne plus courte, donc une bascule ou une reprise plus rapide." : "Une seule panne a mangé toute la marge. Allongez la période : le même arrêt peut redevenir acceptable, et vos clients n’y gagnent rien." : "La marge couvre les pannes et, si le contrat ne l’exclut pas, la maintenance."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { "qui-prevenir": QuiPrevenir, ordre: Ordre, derive: Derive, "delai-correctif": DelaiCorrectif, conflits: Conflits, neufs: Neufs };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
