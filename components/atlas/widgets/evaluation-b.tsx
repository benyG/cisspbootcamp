"use client";

import { type CSSProperties, type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, INK2, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";

const RED = "#a83f29";
const GOLD = "#8a5a00";
const DRAWING: CSSProperties = { width: "100%", maxWidth: 440, height: "auto", display: "block" };
const decimal = (v: number, digits = 1) => v.toLocaleString("fr-FR", { maximumFractionDigits: digits });
const plural = (n: number, one: string, many: string) => `${n}\u00a0${n > 1 ? many : one}`;

/* A threshold is only useful if it leaves enough time to act. */

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DONE = [96, 95, 96, 95, 96, 96, 95, 96, 95, 96, 96, 95];
const OLD = [4, 5, 4, 6, 5, 7, 8, 10, 13, 16, 20, 22];
/** Up to this level the count only wobbles: an alert there says nothing. */
const NOISE = 6;

function Seuils() {
  const [threshold, setThreshold] = useState(18);
  const [delay, setDelay] = useState<1 | 3 | 5>(3);
  const first = OLD.findIndex((v) => v >= threshold);
  const left = first < 0 ? 0 : 11 - first;
  const state = first < 0 ? "never" : threshold <= NOISE ? "noise" : left >= delay ? "good" : "late";
  const color = state === "good" ? GREEN : state === "noise" ? GOLD : RED;
  const y = (v: number) => 196 - v * 4;
  return (
    <Box note="Chiffres inventés. En décembre, l’un des serveurs hors support est attaqué. Un remplacement lancé à l’alerte n’aide que s’il se termine avant.">
      <Slider label="Seuil d’alerte du KRI" value={threshold} show={plural(threshold, "serveur", "serveurs")} min={3} max={25} onChange={setThreshold} />
      <Choice<1 | 3 | 5> label="Temps qu’il faut pour remplacer ces serveurs" options={[{ id: 1, name: "1 mois" }, { id: 3, name: "3 mois" }, { id: 5, name: "5 mois" }]} value={delay} onChange={setDelay} />
      <svg viewBox="0 0 330 226" style={DRAWING} role="img" aria-label={`Le KPI reste entre 95 et 96 % toute l’année. Le KRI passe de 4 à 22 serveurs. ${first < 0 ? "Le seuil n’est jamais atteint." : `Première alerte en ${MONTH_NAMES[first]}.`}`}>
        <text x="4" y="14" fontSize="13" fontWeight="700" fill={INK}>KPI&nbsp;: correctifs posés à temps</text>
        <polyline points={DONE.map((v, i) => `${20 + i * 26},${40 - (v - 95) * 8}`).join(" ")} fill="none" stroke={GREEN} strokeWidth="3" strokeLinejoin="round" />
        <text x="326" y="14" fontSize="13" textAnchor="end" fill={INK}>95 à 96&nbsp;%</text>
        <path d="M4 56 H326" stroke={STEEL} />
        <text x="4" y="76" fontSize="13" fontWeight="700" fill={INK}>KRI&nbsp;: serveurs hors support</text>
        {OLD.map((v, i) => <rect key={i} x={10 + i * 26} y={y(v)} width="20" height={v * 4} rx="2" fill={v >= threshold ? (i === first ? color : CORAL) : STEEL} />)}
        <path d={`M4 ${y(threshold)} H326`} stroke={INK} strokeWidth="1.6" strokeDasharray="5 4" />
        {OLD.map((v, i) => (
          <g key={i}>
            <text x={20 + i * 26} y={y(v) - 4} fontSize="13" textAnchor="middle" fill={INK} stroke={WHITE} strokeWidth="4" paintOrder="stroke" fontWeight={i === first ? 700 : 400}>{v}</text>
            <text x={20 + i * 26} y="210" fontSize="13" textAnchor="middle" fill={INK}>{MONTHS[i]}</text>
          </g>
        ))}
        {first >= 0 && <path d={`M${20 + first * 26} 224 l-5 -8 h10z`} fill={color} />}
      </svg>
      {state === "never" && <Read title="Il ne sonne pas." tone="bad">Le seuil est au-dessus de tout ce qui s’est passé, attaque comprise. Le tableau de bord reste muet, et le KPI, lui, était au vert.</Read>}
      {state === "noise" && <Read title="Il sonne trop tôt, et pour rien." tone="warn">{`Première alerte en ${MONTH_NAMES[first]}, alors que le chiffre ne fait qu’osciller. Au bout de quelques mois, on ne la lit plus : c’est la fatigue d’alerte.`}</Read>}
      {state === "good" && <Read title="Le seuil laisse le temps d’agir.">{`Alerte en ${MONTH_NAMES[first]} : il reste ${left}\u00a0mois, pour un remplacement qui en demande\u00a0${delay}.${left === delay ? " C’est tout juste : un seuil plus bas donnerait de la marge." : ""} Le KPI n’a rien montré : il compte les correctifs posés, pas les serveurs que l’on ne peut plus corriger.`}</Read>}
      {state === "late" && <Read title="Il sonne trop tard." tone="bad">{left === 0 ? "L’alerte arrive le mois de l’attaque. Elle constate, elle ne protège plus." : `Alerte en ${MONTH_NAMES[first]} : il reste ${left}\u00a0mois, et il en faut\u00a0${delay}. Baissez le seuil, ou raccourcissez le remplacement.`}</Read>}
    </Box>
  );
}

/* Reconciling accounts: each source reveals one kind of gap. */

type Sources = { hr: boolean; registry: boolean; approvals: boolean; logins: boolean };
type Mark = { tone: "ok" | "warn" | "bad"; text: string };
const ACCOUNTS = ["awa", "idriss", "jules", "sena", "l.fontaine", "svc-export", "svc-old"];

function marks(id: string, on: Sources): Mark[] {
  const out: Mark[] = [];
  const unknown = id === "l.fontaine" || id.startsWith("svc-");
  if (id === "awa" && on.hr && on.approvals) out.push({ tone: "ok", text: "présente, droits approuvés" });
  if (on.hr && id === "jules") out.push(on.logins ? { tone: "bad", text: "parti le 30/09, compte utilisé le 02/11" } : { tone: "bad", text: "parti le 30/09" });
  if (on.hr && unknown && !on.registry) out.push({ tone: "warn", text: "inconnu des RH" });
  if (on.registry && id === "l.fontaine") out.push({ tone: "ok", text: "prestataire, contrat jusqu’au 31/01" });
  if (on.registry && id === "svc-export") out.push({ tone: "ok", text: "compte de service, responsable : Paul" });
  if (on.hr && on.registry && id === "svc-old") out.push({ tone: "bad", text: "ni personne, ni responsable" });
  if (on.approvals && id === "idriss") out.push({ tone: "bad", text: "droit d’export sans accord" });
  if (on.approvals && id === "svc-old") out.push({ tone: "bad", text: "aucun accord retrouvé" });
  if (on.logins && id === "sena") out.push({ tone: "warn", text: "214 jours sans connexion" });
  if (on.logins && id === "svc-old") out.push({ tone: "warn", text: "actif hier, à étudier avant de couper" });
  return out;
}

function Rapprocher() {
  const [on, setOn] = useState<Sources>({ hr: false, registry: false, approvals: false, logins: false });
  const set = (key: keyof Sources) => (v: boolean) => setOn({ ...on, [key]: v });
  const rows = ACCOUNTS.map((id) => ({ id, list: marks(id, on) }));
  const count = Object.values(on).filter(Boolean).length;
  const gaps = rows.filter((r) => r.list.some((m) => m.tone !== "ok")).length;
  const falseOrphans = on.hr && !on.registry;
  const missing = [!on.hr && "la liste RH", !on.registry && "le registre", !on.approvals && "les accords", !on.logins && "les connexions"].filter(Boolean).join(", ");
  return (
    <Box note="Extraction inventée de sept comptes, au 22 décembre. La liste seule vient du système : elle dit ce qui existe, pas ce qui devrait exister.">
      <Check label="Liste RH : présents et partis" checked={on.hr} onChange={set("hr")} />
      <Check label="Registre des prestataires et des comptes de service" checked={on.registry} onChange={set("registry")} />
      <Check label="Accords donnés par les responsables" checked={on.approvals} onChange={set("approvals")} />
      <Check label="Dates de dernière connexion" checked={on.logins} onChange={set("logins")} />
      <ul style={{ display: "grid", gap: 5, listStyle: "none", padding: 0, margin: 0 }} aria-live="polite">
        {rows.map(({ id, list }) => {
          const worst = list.some((m) => m.tone === "bad") ? "bad" : list.some((m) => m.tone === "warn") ? "warn" : "ok";
          const seen = list.length > 0;
          return (
            <li key={id} style={{ display: "grid", gridTemplateColumns: "92px 1fr", gap: 8, alignItems: "center", minHeight: 40, padding: "5px 10px", borderRadius: 8, background: WHITE, borderLeft: `5px solid ${worst === "bad" ? RED : worst === "warn" ? AMBER : seen ? GREEN : STEEL}` }}>
              <b style={{ overflowWrap: "anywhere" }}>{id}</b>
              <span style={{ lineHeight: 1.3 }}>{seen ? list.map((m) => <span key={m.text} style={{ display: "block", color: m.tone === "bad" ? RED : m.tone === "warn" ? GOLD : INK }}>{`${m.tone === "bad" ? "Écart" : m.tone === "warn" ? "À éclaircir" : "Expliqué"}\u00a0: ${m.text.replace(/ :/g, "\u00a0:")}`}</span>) : "compte actif"}</span>
            </li>
          );
        })}
      </ul>
      {count === 0 && <Read title="Sept comptes actifs, rien à signaler ?" tone="warn">Sans point de comparaison, tout paraît normal. Cochez une première source.</Read>}
      {count > 0 && falseOrphans && <Read title="Attention aux faux orphelins." tone="warn">Trois comptes sont inconnus des RH. Avant de les fermer, consultez le registre des prestataires et des comptes de service.</Read>}
      {count > 0 && !falseOrphans && count < 4 && <Read title={gaps === 0 ? "Aucun écart avec cette source seule." : `${plural(gaps, "compte à traiter", "comptes à traiter")} pour l’instant.`} tone={gaps === 0 ? "warn" : undefined}>{`Chaque source montre une sorte d’écart et reste muette sur les autres. Il manque encore : ${missing}.`}</Read>}
      {count === 4 && <Read title="Quatre comptes à traiter, trois expliqués.">Le compte de Jules a servi après son départ : cela demande une enquête. Le responsable tranche pour les autres. Samuel, lui, ne ferme rien.</Read>}
    </Box>
  );
}

/* Restoring takes time: copy, then everything else, against the promise. */

const hours = (h: number) => {
  const total = Math.round(h * 60);
  const m = total % 60;
  if (total < 60) return `${total}\u00a0min`;
  return `${Math.floor(total / 60)}\u00a0h${m ? `\u00a0${String(m).padStart(2, "0")}` : ""}`;
};

function Restauration() {
  const [volume, setVolume] = useState(4);
  const [rate, setRate] = useState(120);
  const [rest, setRest] = useState(2);
  const [rto, setRto] = useState(8);
  const [lost, setLost] = useState(false);
  const copy = (volume * 1e6) / rate / 3600;
  const total = copy + rest;
  const scale = 300 / (Math.max(total, rto) * 1.08);
  const ok = Math.round(total * 60) <= rto * 60;
  const margin = Math.round((rto - total) * 60);
  const needed = rto > rest ? Math.ceil((volume * 1e6) / ((rto - rest) * 3600) / 10) * 10 : null;
  const mark = 10 + rto * scale;
  return (
    <Box note="1 To compte ici pour 1 000 000 Mo. Le débit est celui que l’on obtient vraiment pendant un essai, pas celui de la fiche du matériel.">
      <Slider label="Données à restaurer" value={volume} show={`${decimal(volume)}\u00a0To`} min={0.5} max={20} step={0.5} onChange={setVolume} />
      <Slider label="Débit réel" value={rate} show={`${rate}\u00a0Mo par seconde`} min={50} max={1000} step={10} onChange={setRate} />
      <Slider label="Préparer la machine, puis vérifier" value={rest} show={`${rest}\u00a0h`} min={0} max={12} onChange={setRest} />
      <Slider label="Délai promis (RTO)" value={rto} show={`${rto}\u00a0h`} min={1} max={48} onChange={setRto} />
      <Check label="La clé de chiffrement était sur le serveur détruit, sans autre copie" checked={lost} onChange={setLost} />
      <svg viewBox="0 0 330 104" style={DRAWING} role="img" aria-label={lost ? "Aucune restauration possible sans la clé." : `Copie : ${hours(copy)}. Total : ${hours(total)}. Délai promis : ${rto} h.`}>
        {lost ? (
          <><rect x="10" y="34" width="300" height="30" rx="4" fill={WHITE} stroke={RED} strokeWidth="2" strokeDasharray="6 4" /><text x="160" y="54" fontSize="13" fontWeight="700" textAnchor="middle" fill={RED}>Copie illisible sans la clé</text></>
        ) : (
          <>
            <rect x="10" y="34" width={Math.max(1, copy * scale)} height="30" fill={INK2} /><rect x={10 + copy * scale} y="34" width={rest * scale} height="30" fill={AMBER} />
            <path d={`M${mark} 24 V74`} stroke={ok ? GREEN : RED} strokeWidth="3" />
            <text x={Math.min(282, Math.max(48, mark))} y="17" fontSize="13" fontWeight="700" textAnchor="middle" fill={ok ? GREEN : RED}>{`RTO\u00a0: ${rto}\u00a0h`}</text>
            <rect x="10" y="84" width="12" height="12" fill={INK2} /><text x="27" y="94" fontSize="13" fill={INK}>{`copie\u00a0: ${hours(copy)}`}</text>
            <rect x="150" y="84" width="12" height="12" fill={AMBER} /><text x="167" y="94" fontSize="13" fill={INK}>{`préparer, vérifier\u00a0: ${rest}\u00a0h`}</text>
          </>
        )}
      </svg>
      {lost ? <Read title="Le rapport affichait pourtant 100 %." tone="bad">La copie existe, personne ne peut la lire. Un essai sur une machine vierge l’aurait montré. La clé se garde ailleurs, en deux exemplaires protégés.</Read>
        : ok ? <Read title={`Retour en ${hours(total)} : la promesse tient.`}>{`${margin > 0 ? `Il reste ${hours(margin / 60)} de marge pour les imprévus.` : "Tout juste, sans aucune marge pour les imprévus."} Ce n’est qu’un calcul : seul un essai chronométré dira s’il est juste.`}</Read>
        : <Read title={`Retour en ${hours(total)} : la promesse ne tient pas.`} tone="bad">{`${copy > rto ? "La copie seule dépasse déjà le délai." : "La copie seule tiendrait dans le délai. Le reste, que l’on oublie, le fait dépasser."} ${needed === null ? "Préparer et vérifier prend déjà tout le délai : il faut un serveur prêt d’avance, ou un autre délai." : `Il faudrait environ ${needed.toLocaleString("fr-FR")} Mo par seconde, moins de données à copier, ou un autre délai.`}`}</Read>}
    </Box>
  );
}

/* Triage: the same seven findings, in four different orders. */

type Finding = { id: string; name: string; cvss: number; epss: number; kev: boolean; reach: 0 | 1 | 2; note: string };
const FINDINGS: Finding[] = [
  { id: "test", name: "Serveur d’essai", cvss: 9.8, epss: 0.02, kev: false, reach: 0, note: "isolé, sans données réelles" },
  { id: "fichiers", name: "Ancien serveur de fichiers", cvss: 9.3, epss: 0.71, kev: true, reach: 0, note: "service touché désactivé, vérifié" },
  { id: "imprimante", name: "Imprimante", cvss: 9.1, epss: 0.01, kev: false, reach: 1, note: "réseau interne" },
  { id: "portail", name: "Portail des adhérents", cvss: 8.6, epss: 0.91, kev: true, reach: 2, note: "sur Internet, vital" },
  { id: "poste", name: "Poste de la comptabilité", cvss: 7.8, epss: 0.12, kev: false, reach: 1, note: "réseau interne" },
  { id: "vpn", name: "Accès distant (VPN)", cvss: 7.5, epss: 0.64, kev: true, reach: 2, note: "sur Internet, ouvre le réseau" },
  { id: "api", name: "API des partenaires", cvss: 6.5, epss: 0.38, kev: false, reach: 2, note: "sur Internet, données de santé" },
];
const URGENT = ["portail", "vpn", "api"];
type Rule = "cvss" | "epss" | "kev" | "tout";
const ORDER: Record<Rule, (a: Finding, b: Finding) => number> = {
  cvss: (a, b) => b.cvss - a.cvss,
  epss: (a, b) => b.epss - a.epss,
  kev: (a, b) => Number(b.kev) - Number(a.kev) || b.cvss - a.cvss,
  tout: (a, b) => b.reach - a.reach || Number(b.kev) - Number(a.kev) || b.epss - a.epss,
};
const LESSON: Record<Rule, string> = {
  cvss: "La gravité seule envoie l’équipe vers une machine isolée et une imprimante. La note ne sait pas où se trouve la machine.",
  epss: "La probabilité rapproche du bon ordre. Elle ignore pourtant que le service de l’ancien serveur est coupé, et que l’API touche des données de santé.",
  kev: "Un fait solide, utile en premier. Mais l’API n’est pas dans la liste, et l’ancien serveur y est alors que son service est coupé.",
  tout: "Ce qui est atteignable d’abord, puis ce qui est déjà exploité, puis ce qui est probable. L’inventaire a fait la différence.",
};

function Tri() {
  const [rule, setRule] = useState<Rule>("cvss");
  const [room, setRoom] = useState(3);
  const list = [...FINDINGS].sort(ORDER[rule]);
  const covered = list.slice(0, room).filter((f) => URGENT.includes(f.id)).length;
  const best = Math.min(room, URGENT.length);
  return (
    <Box note="Constats et chiffres inventés. EPSS change chaque jour. La règle « tout, avec le contexte » n’est qu’un exemple : la vôtre s’écrit dans la politique.">
      <Choice<Rule> label="Trier par" options={[{ id: "cvss", name: "CVSS" }, { id: "epss", name: "EPSS" }, { id: "kev", name: "KEV" }, { id: "tout", name: "Tout, avec le contexte" }]} value={rule} onChange={setRule} />
      <Slider label="L’équipe peut en corriger cette semaine" value={room} show={`${room} sur 7`} min={1} max={7} onChange={setRoom} />
      <ol style={{ display: "grid", gap: 5, listStyle: "none", padding: 0, margin: 0 }} aria-live="polite">
        {list.map((f, i) => {
          const taken = i < room;
          const urgent = URGENT.includes(f.id);
          return (
            <li key={f.id} style={{ padding: "6px 10px", borderRadius: 8, background: taken ? SOFT : WHITE, borderLeft: `5px solid ${urgent ? CORAL : STEEL}`, lineHeight: 1.3 }}>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{`${i + 1}. ${f.name}`}</b><span style={{ whiteSpace: "nowrap", color: taken ? INK : urgent ? RED : INK }}>{taken ? "traité" : urgent ? "urgent, en attente" : "attend"}</span></span>
              <small style={{ display: "block" }}>{`CVSS ${decimal(f.cvss)} · EPSS ${decimal(f.epss, 2)} · KEV ${f.kev ? "oui" : "non"} · ${f.note}`}</small>
            </li>
          );
        })}
      </ol>
      <Read title={covered === best && covered === 3 ? "Les trois urgences sont traitées." : `${covered} ${covered > 1 ? "urgences traitées" : "urgence traitée"} sur 3.`} tone={covered === best ? (covered === 3 ? undefined : "warn") : "bad"}>
        {covered === 3 && rule !== "tout" ? `Avec ${room} corrections, ce tri finit par y arriver, au prix de travaux qui pouvaient attendre. ${LESSON[rule]}` : covered === best && covered < 3 ? `L’équipe ne peut pas faire plus avec ${plural(room, "correction", "corrections")}. Pour le reste, une protection provisoire et une exception datée.` : LESSON[rule]}
      </Read>
    </Box>
  );
}

/* Which SOC report to ask for, and how old it may be. */

type Need = "comptes" | "securite" | "public";

function QuelSoc() {
  const [need, setNeed] = useState<Need>("securite");
  const [proof, setProof] = useState<"date" | "periode">("periode");
  const [age, setAge] = useState(3);
  const typeOne = need !== "public" && proof === "date";
  const name = need === "public" ? "SOC 3" : `${need === "comptes" ? "SOC 1" : "SOC 2"}, type ${typeOne ? "I" : "II"}`;
  const what = need === "public" ? "L’avis de l’auditeur, sans le détail des tests. Librement diffusable. Pour juger un fournisseur qui garde vos données, demandez plutôt le SOC 2."
    : need === "comptes" ? "Les contrôles qui peuvent fausser vos comptes : paie, remboursements, facturation confiés à un prestataire. Vos auditeurs financiers le liront."
    : "La sécurité, plus les critères que le fournisseur a choisis. Vérifiez que ceux dont vous avez besoin y sont.";
  const x = (m: number) => 14 + m * 11.6;
  const today = x(12 + age);
  return (
    <Box note="Période de douze mois prise comme exemple. Trois mois pour une lettre de transition : c’est un usage, pas une règle écrite. Le rapport lui-même paraît souvent quelques semaines après la fin de la période.">
      <Choice<Need> label="Ce que vous voulez savoir" options={[{ id: "comptes", name: "Nos comptes financiers sont-ils à l’abri ?" }, { id: "securite", name: "Nos données sont-elles protégées ?" }, { id: "public", name: "Que peut-on montrer à tous ?" }]} value={need} onChange={setNeed} />
      {need !== "public" && <Choice<"date" | "periode"> label="La preuve attendue" options={[{ id: "date", name: "Bien conçu, à une date" }, { id: "periode", name: "A fonctionné, sur une période" }]} value={proof} onChange={setProof} />}
      <Slider label={typeOne ? "Temps écoulé depuis cette date" : "Temps écoulé depuis la fin de la période"} value={age} show={`${age}\u00a0mois`} min={0} max={14} onChange={setAge} />
      <svg viewBox="0 0 330 112" style={DRAWING} role="img" aria-label={`${name}. ${typeOne ? "Il décrit un seul jour" : "Il couvre douze mois"}, il y a ${age} mois.`}>
        <text x="14" y="22" fontSize="17" fontWeight="700" fill={INK}>{name.replace("SOC ", "SOC\u00a0").replace("type ", "type\u00a0")}</text>
        <path d="M14 66 H318" stroke={STEEL} strokeWidth="2" />
        {typeOne ? <circle cx={x(12)} cy="66" r="9" fill={GREEN} /> : <rect x={x(0)} y="52" width={x(12) - x(0)} height="28" rx="4" fill={GREEN} />}
        <text x={typeOne ? x(12) - 14 : x(6)} y={typeOne ? 48 : 71} fontSize="13" fontWeight="700" textAnchor={typeOne ? "end" : "middle"} fill={typeOne ? INK : WHITE}>{typeOne ? "une seule date" : "période vérifiée"}</text>
        {age > 0 && <rect x={x(12) + (typeOne ? 9 : 0)} y="57" width={Math.max(2, today - x(12) - (typeOne ? 9 : 0))} height="18" fill={age <= 3 ? AMBER : CORAL} />}
        <path d={`M${today} 44 V88`} stroke={INK} strokeWidth="2.5" />
        <text x={Math.min(284, today)} y="104" fontSize="13" textAnchor="middle" fill={INK}>aujourd’hui</text>
      </svg>
      <Read title={`Demandez un ${name}.`}>{what}</Read>
      {typeOne ? <Read title={age <= 3 ? "Une photo récente, mais une photo." : "La photo vieillit."} tone="warn">Un type I dit que les contrôles étaient bien conçus ce jour-là. Il ne dit pas qu’ils ont fonctionné ensuite. Demandez quand viendra le type II.</Read>
        : age === 0 ? <Read title="La période vient de finir.">Le rapport n’est peut-être pas encore paru. Demandez sa date, et lisez le précédent en attendant.</Read>
        : need === "public" && age < 12 ? <Read title="Lisez les dates, ici aussi.">Un SOC 3 ne parle que de sa période. Pour les mois écoulés depuis, demandez au fournisseur une lettre de transition, avec le SOC 2.</Read>
        : age <= 3 ? <Read title="Une lettre de transition peut suffire.">Le fournisseur y déclare ce qui a changé depuis la fin de la période. Il la signe lui-même : aucun auditeur ne l’a vérifiée.</Read>
        : age < 12 ? <Read title="L’écart devient long pour une simple lettre." tone="warn">{`Aucun avis d’auditeur ne couvre ces ${age} derniers mois. Demandez d’autres preuves : un test d’intrusion récent, des réponses précises, la date du prochain rapport.`}</Read>
        : <Read title="Il faut le rapport suivant." tone="bad">Une année entière s’est écoulée : la période suivante est finie elle aussi. Demandez son rapport, ou sa date de parution.</Read>}
    </Box>
  );
}

/* Sampling: 200 records, some of them wrong, and the luck of the draw. */

const POPULATION = 200;

/** The same seed always gives the same shuffle: a draw another auditor can repeat. */
function shuffled(seed: number) {
  let s = (seed * 7919 + 12345) % 2147483647;
  const list = Array.from({ length: POPULATION }, (_, i) => i);
  for (let i = POPULATION - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Chance that a random sample without replacement contains no wrong record. */
function blind(wrong: number, size: number) {
  let p = 1;
  for (let i = 0; i < size; i++) p *= Math.max(0, POPULATION - wrong - i) / (POPULATION - i);
  return p;
}
const chance = (p: number) => (p < 0.001 ? "moins de 0,1\u00a0%" : `${decimal(p * 100, p < 0.1 ? 1 : 0)}\u00a0%`);

function Echantillon() {
  const [rate, setRate] = useState(5);
  const [size, setSize] = useState(25);
  const [picked, setPicked] = useState<"hasard" | "responsable">("hasard");
  const [seed, setSeed] = useState(1);
  const [truth, setTruth] = useState(false);
  const wrong = (POPULATION * rate) / 100;
  const bad = new Set(shuffled(977).slice(0, wrong));
  const draw = shuffled(seed);
  const sample = new Set((picked === "hasard" ? draw : draw.filter((i) => !bad.has(i))).slice(0, size));
  const found = [...sample].filter((i) => bad.has(i)).length;
  const p = blind(wrong, size);
  return (
    <Box note="200 dossiers de départ inventés. Le calcul suppose un tirage au sort sans remise, où chaque dossier a la même chance.">
      <Choice<"hasard" | "responsable"> label="Qui choisit les dossiers ?" options={[{ id: "hasard", name: "Le hasard" }, { id: "responsable", name: "Le responsable contrôlé" }]} value={picked} onChange={setPicked} />
      <Slider label="Taille de l’échantillon" value={size} show={plural(size, "dossier", "dossiers")} min={5} max={100} step={5} onChange={setSize} />
      <Slider label="Dossiers réellement en erreur" value={rate} show={`${rate}\u00a0%, soit ${wrong} sur 200`} min={1} max={20} onChange={setRate} />
      <Check label="Montrer aussi les erreurs que l’auditeur ne voit pas" checked={truth} onChange={setTruth} />
      <svg viewBox="0 0 330 168" style={DRAWING} role="img" aria-label={`${size} dossiers examinés sur 200, ${found} en erreur trouvés.`}>
        {Array.from({ length: POPULATION }, (_, i) => {
          const cx = 13 + (i % 20) * 16, cy = 12 + Math.floor(i / 20) * 16;
          const seen = sample.has(i), error = bad.has(i);
          return (
            <g key={i}>
              <rect x={cx - 6} y={cy - 6} width="12" height="12" rx="2" fill={seen ? (error ? RED : GREEN) : PALE} stroke={!seen && error && truth ? RED : seen ? INK : STEEL} strokeWidth={!seen && error && truth ? 2.4 : 1} />
              {error && (seen || truth) && <path d={`M${cx - 3} ${cy - 3} l6 6 M${cx + 3} ${cy - 3} l-6 6`} stroke={seen ? WHITE : RED} strokeWidth="1.8" />}
            </g>
          );
        })}
      </svg>
      <small>Plein vert : examiné, conforme. Croix sur fond rouge : examiné, en erreur. Pâle : non examiné.</small>
      <button type="button" className="at-tool" onClick={() => setSeed(seed + 1)}>Tirer un autre échantillon</button>
      {picked === "responsable" ? <Read title="Zéro erreur, comme prévu." tone="bad">{`Il a montré ses bons dossiers, de bonne foi peut-être. Agrandir l’échantillon n’y change rien : la quantité ne répare pas la qualité. ${wrong} erreurs restent dans les cartons.`}</Read>
        : found === 0 ? <Read title="Aucune erreur trouvée. Et pourtant…" tone="warn">{`Il y en a ${wrong}. Avec ces réglages, un tirage n’en montre aucune dans ${chance(p)} des cas. On conclut avec un niveau de confiance, pas une certitude.`}</Read>
        : <Read title={`${plural(found, "erreur trouvée", "erreurs trouvées")} sur ${size}.`}>{`Soit ${decimal((found / size) * 100)} % de l’échantillon, pour ${rate} % en réalité : l’estimation bouge d’un tirage à l’autre. Un tirage n’en montrerait aucune dans ${chance(p)} des cas.`}</Read>}
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { seuils: Seuils, rapprocher: Rapprocher, restauration: Restauration, tri: Tri, "quel-soc": QuelSoc, echantillon: Echantillon };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
