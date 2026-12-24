"use client";

import { type ReactNode, useState } from "react";

import { AMBER, BRIGHT, CORAL, GREEN, INK, INK2, PALE, Person, type PersonProps, SOFT, STEEL, WHITE, WOOD2 } from "../person";
import { Bars, Box, Check, Choice, Read, Sorter } from "./kit";
import { Retrait } from "./actifs-a-retirement";

/** « a, b et c » */
const list = (parts: (string | false)[]) => { const said = parts.filter((p) => p !== false); return said.length > 1 ? `${said.slice(0, -1).join(", ")} et ${said[said.length - 1]}` : said.join(""); };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const stroke = { fill: "none", stroke: INK, strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/* ---------- Shadow IT: no source sees everything ---------- */

const SOURCES = [
  { id: "web", name: "Filtrage web et DNS" },
  { id: "scan", name: "Scan du réseau et DHCP" },
  { id: "oauth", name: "Applications autorisées (OAuth)" },
  { id: "frais", name: "Notes de frais" },
  { id: "demander", name: "Demander aux équipes, sans reproche" },
];
const window_ = <><rect x="6" y="6" width="44" height="34" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M6 15 h44" {...stroke} /></>;
const SHADOWS: { name: string; seen: string[]; icon: ReactNode }[] = [
  { name: "L’assistant d’IA gratuit", seen: ["web"], icon: <>{window_}<path d="M14 24 h20 M14 31 h28" {...stroke} stroke={GREEN} strokeWidth="4" /></> },
  { name: "Le tableur en ligne payé par carte", seen: ["web", "frais"], icon: <>{window_}<path d="M6 27 h44 M20 15 v25 M35 15 v25" {...stroke} strokeWidth="1.8" /></> },
  { name: "Le module branché à l’agenda", seen: ["oauth"], icon: <><rect x="8" y="8" width="40" height="32" rx="4" fill={WHITE} stroke={INK} strokeWidth="2.5" /><path d="M8 17 h40 M18 4 v8 M38 4 v8" {...stroke} /><circle cx="28" cy="28" r="6" fill={AMBER} stroke={INK} strokeWidth="2" /></> },
  { name: "Le mini-serveur sous le bureau", seen: ["scan"], icon: <><path d="M2 8 h52" {...stroke} stroke={WOOD2} strokeWidth="6" /><rect x="14" y="22" width="28" height="18" rx="3" fill={INK2} stroke={INK} strokeWidth="2.5" /><circle cx="21" cy="31" r="2.5" fill={BRIGHT} /></> },
  { name: "La base de test chez un fournisseur cloud", seen: ["frais"], icon: <path d="M14 38 q-10 -1 -9 -11 q2 -8 12 -7 q5 -13 17 -8 q11 3 9 13 q9 1 7 8 q-2 5 -9 5z" fill={WHITE} stroke={INK} strokeWidth="2.5" /> },
  { name: "Le groupe de messagerie sur téléphone personnel", seen: ["demander"], icon: <><rect x="17" y="3" width="22" height="39" rx="4" fill={INK} /><rect x="20" y="8" width="16" height="27" fill={SOFT} /><path d="M23 16 h10 M23 23 h7" {...stroke} stroke={GREEN} /></> },
];

function Shadow() {
  const [on, setOn] = useState<string[]>(["web"]);
  const found = SHADOWS.filter((s) => s.seen.some((id) => on.includes(id)));
  const left = SHADOWS.length - found.length;
  return (
    <Box note="Modèle simplifié : dans une vraie maison, chaque source voit un peu plus, ou un peu moins.">
      <div role="group" aria-label="Sources de découverte allumées" style={{ marginTop: -16 }}>
        {SOURCES.map((s) => <Check key={s.id} label={s.name} checked={on.includes(s.id)} onChange={(v) => setOn(v ? [...on, s.id] : on.filter((x) => x !== s.id))} />)}
      </div>
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))", gap: 8 }}>
        {SHADOWS.map((s) => {
          const seen = found.includes(s);
          return (
            <li key={s.name} style={{ border: `2px ${seen ? "solid" : "dashed"} ${seen ? GREEN : STEEL}`, background: seen ? SOFT : "#eef2f4", borderRadius: 12, padding: "10px 12px", display: "grid", gap: 6, alignContent: "start", minHeight: 128 }}>
              <svg viewBox="0 0 56 44" width="56" height="44" aria-hidden>{seen ? s.icon : <><rect x="6" y="4" width="44" height="37" rx="8" fill={STEEL} /><text x="28" y="31" textAnchor="middle" fontSize="24" fontWeight="800" fill={WHITE}>?</text></>}</svg>
              <span style={{ fontWeight: 700, fontSize: ".92rem", lineHeight: 1.25 }}>{seen ? s.name : "Encore dans l’ombre"}</span>
            </li>
          );
        })}
      </ul>
      <Read title={`${found.length} sur ${SHADOWS.length} trouvés`} tone={left > 2 ? "bad" : left ? "warn" : undefined}>
        {on.length === 0 ? "Aucune source allumée. L’informatique fantôme existe quand même : personne ne la voit."
          : left === 0 ? "Il a fallu des journaux, des factures et une conversation. Chaque trouvaille devient une fiche au registre, avec un propriétaire."
            : !on.includes("demander") ? "Ce qui passe par un téléphone personnel ne laisse en général aucune trace chez vous. Aucun outil ne remplace la question posée sans reproche."
              : !on.includes("oauth") ? "Une application reliée à une autre, de cloud à cloud, ne traverse pas votre réseau. Il faut lire la liste des autorisations."
                : `Il reste ${plural(left, "outil")} dans l’ombre. Chaque source ne voit que ce qui passe devant elle : croisez-les.`}
      </Read>
    </Box>
  );
}

/* ---------- Classifying papers ---------- */

function Papers() {
  return (
    <Box>
      <Sorter ask="Quel niveau donneriez-vous ?" bins={[{ id: "p", name: "Public" }, { id: "i", name: "Interne" }, { id: "c", name: "Confidentiel" }]} cards={[
        { text: "La plaquette des garanties, posée à l’accueil", bin: "p", why: "Elle est faite pour être lue par tous. Son exactitude compte quand même : une fausse plaquette ferait du tort." },
        { text: "Le compte rendu médical d’un adhérent", bin: "c", why: "Sa divulgation peut nuire gravement à une personne. HIPAA demande aussi de protéger ces données de santé." },
        { text: "Le planning de l’accueil pour janvier", bin: "i", why: "Sa fuite gênerait un peu. Il aide aussi un intrus à choisir son heure : il reste dans la maison." },
        { text: "Les comptes annuels, la veille de leur publication", bin: "c", why: "Aujourd’hui, leur fuite coûterait cher. Demain, ils seront publics. Le niveau dépend du moment, et l’on note la date." },
        { text: "Une liste sans nom : ville, âge, maladie rare", bin: "c", why: "Dans une petite ville, ces trois informations peuvent suffire à reconnaître quelqu’un. Retirer le nom ne suffit pas." },
        { text: "Le plan du parking du personnel, tamponné « Secret » par prudence", bin: "i", why: "Un tampon ne crée pas le dommage. Surclasser coûte du temps et habitue les gens à ignorer les étiquettes." },
      ]} />
    </Box>
  );
}

/* ---------- High-water mark ---------- */

const LEVELS = ["Aucun", "Faible", "Modéré", "Élevé"];
const WATER = [STEEL, BRIGHT, AMBER, CORAL];
const LOADS = [
  { id: "planning", mark: "P", name: "P : planning de l’accueil", cia: [1, 1, 2] },
  { id: "cotis", mark: "C", name: "C : fichier des cotisations", cia: [2, 2, 1] },
  { id: "dossiers", mark: "D", name: "D : dossiers médicaux", cia: [3, 3, 2] },
  { id: "garde", mark: "G", name: "G : liste des médecins de garde", cia: [1, 2, 3] },
];
const AXES = ["Confidentialité", "Intégrité", "Disponibilité"];

function HighWater() {
  const [held, setHeld] = useState<string[]>(["planning", "cotis"]);
  /** What the disk has carried since it was last purged. */
  const [traces, setTraces] = useState<string[]>(["planning", "cotis"]);
  const high = (ids: string[], axis: number) => Math.max(0, ...LOADS.filter((l) => ids.includes(l.id)).map((l) => l.cia[axis]));
  const now = AXES.map((_, i) => high(traces, i)), clean = AXES.map((_, i) => high(held, i));
  const overall = Math.max(...now), after = Math.max(...clean);
  const removed = LOADS.filter((l) => traces.includes(l.id) && !held.includes(l.id));
  const lowers = now.some((v, i) => v > clean[i]);
  const makers = LOADS.filter((l) => held.includes(l.id) && Math.max(...l.cia) === overall);
  const y = (level: number) => 160 - level * 44;
  return (
    <Box note="Valeurs choisies pour la mutuelle, à la façon de FIPS 199. Chaque organisation fixe les siennes.">
      <div role="group" aria-label="Données posées sur le portable" style={{ marginTop: -16 }}>
        {LOADS.map((l) => <Check key={l.id} label={l.name} checked={held.includes(l.id)} onChange={(v) => { setHeld(v ? [...held, l.id] : held.filter((x) => x !== l.id)); if (v && !traces.includes(l.id)) setTraces([...traces, l.id]); }} />)}
      </div>
      <svg viewBox="0 0 330 200" role="img" aria-label={`Niveau du portable. ${AXES.map((a, i) => `${a} : ${LEVELS[now[i]]}`).join(". ")}.`}>
        {[1, 2, 3].map((l) => <g key={l}><path d={`M50 ${y(l)} h278`} stroke={STEEL} strokeWidth="1.5" strokeDasharray="4 5" /><text x="0" y={y(l) + 4} fontSize="13" fontWeight="600" fill={INK}>{LEVELS[l]}</text></g>)}
        {AXES.map((a, i) => {
          const x = 54 + i * 93, h = now[i] * 44;
          return (
            <g key={a}>
              <rect x={x} y="20" width="88" height="140" rx="6" fill={PALE} />
              <rect x={x} y={160 - h} width="88" height={h} fill={WATER[now[i]]} style={{ transition: "all .5s ease" }} opacity=".85" />
              <rect x={x} y="20" width="88" height="140" rx="6" fill="none" stroke={INK} strokeWidth="2.5" />
              {LOADS.map((l, k) => traces.includes(l.id) && <g key={l.id} opacity={held.includes(l.id) ? 1 : 0.55}><circle cx={x + 14 + k * 20} cy={y(l.cia[i]) + 13} r="8.5" fill={held.includes(l.id) ? INK : WHITE} stroke={INK} strokeWidth="1.5" strokeDasharray={held.includes(l.id) ? undefined : "2 2"} /><text x={x + 14 + k * 20} y={y(l.cia[i]) + 17} fontSize="12.5" fontWeight="800" textAnchor="middle" fill={held.includes(l.id) ? WHITE : INK}>{l.mark}</text></g>)}
              <text x={x + 44} y="176" fontSize="12.5" fontWeight="700" textAnchor="middle" fill={INK}>{a}</text>
              <text x={x + 44} y="193" fontSize="13" textAnchor="middle" fill={INK}>{LEVELS[now[i]]}</text>
            </g>
          );
        })}
      </svg>
      <Read title={`Niveau du portable : ${LEVELS[overall].toLowerCase()}`} tone={removed.length && lowers ? "bad" : overall === 3 ? "warn" : undefined}>
        {removed.length && lowers ? `Vous avez retiré le fichier, l’eau n’a pas baissé. Des traces restent sur le disque. ${after === overall ? `Une fois le disque purgé, le niveau global resterait ${LEVELS[after].toLowerCase()}, mais une colonne au moins baisserait.` : after ? `Une fois le disque purgé, le portable redescendrait à : ${LEVELS[after].toLowerCase()}.` : "Une fois le disque purgé, le portable n’aurait plus de niveau particulier."}`
          : overall === 0 ? "Un disque purgé et vide. Il prendra le niveau de la première donnée qu’on y pose."
            : `${makers.map((m) => m.mark).join(" et ")} ${makers.length > 1 ? "fixent" : "fixe"} le niveau. Dans chaque colonne, on garde la valeur la plus haute, sans faire de moyenne.`}
      </Read>
      <button type="button" className="at-tool" disabled={!removed.length} onClick={() => setTraces(held)} style={{ justifySelf: "start", minHeight: 44, opacity: removed.length ? 1 : 0.5 }}>Purger le disque et réviser la fiche</button>
    </Box>
  );
}

/* ---------- Who must act? ---------- */

type Role = { id: string; name: string; en: string; what: string; look?: Omit<PersonProps, "x" | "y"> };
const ROLES: Role[] = [
  { id: "owner", name: "Propriétaire", en: "owner", what: "Le propriétaire décide : il classe, il accorde l’accès, il répond de la donnée.", look: { skin: 3, top: CORAL, hair: "bun", hairColor: "#6d3d1f" } },
  { id: "custodian", name: "Dépositaire", en: "custodian", what: "Le dépositaire applique ce qui a été décidé : droits, sauvegardes, chiffrement.", look: { skin: 4, top: "#46688c", hair: "bald", badge: true } },
  { id: "steward", name: "Intendant", en: "steward", what: "L’intendant veille au sens et à la qualité de la donnée.", look: { skin: 0, top: CORAL, hair: "scarf", hairColor: GREEN, badge: true } },
  { id: "user", name: "Utilisateur", en: "user", what: "L’utilisateur se sert de la donnée pour son travail, en suivant les règles.", look: { skin: 0, top: AMBER, hair: "afro", badge: true } },
  { id: "controller", name: "Organisation", en: "controller", what: "L’organisation fixe le but et les moyens. Elle répond devant la loi. HIPAA l’appelle entité couverte." },
  { id: "processor", name: "Prestataire", en: "processor", what: "Le prestataire traite pour le compte d’un autre, sur instruction. HIPAA l’appelle associé d’affaires.", look: { skin: 3, top: WOOD2, hair: "cap", hairColor: AMBER } },
  { id: "subject", name: "Personne concernée", en: "data subject", what: "La personne concernée est celle dont parlent les données. Elle a des droits sur elles.", look: { skin: 1, top: BRIGHT, hair: "short", hairColor: "#8b8b8b" } },
];
const CASES = [
  { text: "De nouveaux bilans arrivent. Interne ou Confidentiel ?", who: "owner", why: "Fixer le niveau est sa décision. Le responsable de la sécurité peut conseiller, pas trancher à sa place." },
  { text: "La sauvegarde de cette nuit a échoué.", who: "custodian", why: "C’est un geste technique du quotidien. Le propriétaire a fixé l’exigence, le dépositaire la tient." },
  { text: "Un stagiaire demande à lire les dossiers. Qui accorde ?", who: "owner", why: "Accorder est une décision. Le dépositaire ouvrira le droit ensuite, dans l’outil." },
  { text: "La direction veut utiliser le fichier pour un nouveau but. Qui en répond devant la loi ?", who: "controller", why: "Fixer le but, c’est exactement ce qui définit le controller. Ici, la mutuelle elle-même." },
  { text: "Une intrusion a lieu chez l’hébergeur. Qui prévient la mutuelle ?", who: "processor", why: "Le prestataire est un associé d’affaires : il avertit l’entité couverte. HIPAA laisse 60 jours au plus, le contrat souvent bien moins." },
  { text: "La fuite touche 800 adhérents. Qui les prévient, ainsi que le ministère de la Santé (HHS) ?", who: "controller", why: "C’est la mutuelle, même si la fuite vient de son hébergeur. Au plus tard 60 jours après la découverte." },
  { text: "« Saint-Paul », « St Paul », « St-Paul » : trois écritures pour une même ville.", who: "steward", why: "Le sens et la qualité de la donnée sont son métier. Il propose la règle d’écriture et la fait suivre." },
  { text: "L’adresse enregistrée est fausse. Qui a le droit de demander sa correction ?", who: "subject", why: "Ce droit appartient à la personne dont parlent les données. HIPAA le prévoit pour les dossiers de santé." },
  { text: "Un dossier Confidentiel va partir par courriel. Qui choisit le canal autorisé, sur le moment ?", who: "user", why: "Personne n’est derrière son épaule. La règle existe, c’est à celui qui envoie de la suivre." },
];

function WhoActs() {
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [first, setFirst] = useState(0);
  const c = CASES[at];
  if (!c) return <Box><Read title={`${first} sur ${CASES.length} du premier coup`}>Le réflexe : repérez le verbe. Décider, appliquer, fixer le but, suivre l’instruction, exercer un droit.</Read><button type="button" className="at-tool" style={{ justifySelf: "start" }} onClick={() => { setAt(0); setPick(null); setFirst(0); }}>Recommencer</button></Box>;
  const right = pick === c.who, role = ROLES.find((r) => r.id === pick);
  return (
    <Box>
      <p className="at-hint">Touchez la personne qui doit agir. <b style={{ float: "right" }}>{at + 1} / {CASES.length}</b></p>
      <p className="at-sort-card" style={{ minHeight: 92 }}>{c.text}</p>
      <div role="group" aria-label="Qui doit agir ?" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(84px, 1fr))", gap: 8 }}>
        {ROLES.map((r) => {
          const chosen = r.id === pick;
          return (
            <button key={r.id} type="button" disabled={right} aria-pressed={chosen} onClick={() => { if (pick === null && r.id === c.who) setFirst(first + 1); setPick(r.id); }}
              style={{ border: `2px solid ${chosen ? (right ? GREEN : CORAL) : "#dbe3e8"}`, background: chosen ? (right ? SOFT : "#fbe6df") : WHITE, borderRadius: 12, padding: "8px 4px", display: "grid", justifyItems: "center", alignContent: "start", gap: 4, opacity: right && !chosen ? 0.5 : 1 }}>
              <svg viewBox="-24 -86 48 88" height="76" aria-hidden>{r.look ? <Person x={0} y={0} {...r.look} /> : <g><rect x="-22" y="-74" width="44" height="74" rx="2" fill={PALE} stroke={INK} strokeWidth="2.5" />{[0, 1, 2].map((k) => [0, 1].map((j) => <rect key={`${k}${j}`} x={-14 + j * 17} y={-66 + k * 16} width="11" height="10" fill={(k + j) % 2 ? AMBER : "#8fc3d8"} />))}<rect x="-6" y="-17" width="12" height="17" fill={GREEN} /></g>}</svg>
              <span style={{ fontWeight: 700, fontSize: ".8rem", lineHeight: 1.2, textAlign: "center" }}>{r.name}<small style={{ display: "block", fontWeight: 500 }}>{r.en}</small></span>
            </button>
          );
        })}
      </div>
      {role && <Read title={right ? `Oui : ${role.name.toLowerCase()}` : "Pas ici"} tone={right ? undefined : "bad"}>{right ? c.why : `${role.what} Relisez le verbe de la situation.`}</Read>}
      {right && <button type="button" className="at-tool at-strong" style={{ justifySelf: "start" }} onClick={() => { setAt(at + 1); setPick(null); }}>{at + 1 < CASES.length ? "Situation suivante" : "Voir le résultat"}</button>}
    </Box>
  );
}

/* ---------- The form to lighten ---------- */

type Goal = "contrat" | "lettre" | "rappel";
const GOALS: { id: Goal; name: string }[] = [{ id: "contrat", name: "Calculer la cotisation et gérer le contrat" }, { id: "lettre", name: "Envoyer la lettre d’information" }, { id: "rappel", name: "Rappeler la personne" }];
const NEEDS: Record<Goal, string[]> = { contrat: ["nom", "annee", "adresse", "courriel", "compte"], lettre: ["courriel"], rappel: ["nom", "tel"] };
/** Ordered from the most harmful when it leaks. */
const FIELDS: { id: string; name: string; why: string }[] = [
  { id: "sante", name: "Antécédents médicaux", why: "C’est la donnée qui fait le plus de mal quand elle fuit. Rien, dans ce but, ne la justifie." },
  { id: "piece", name: "Copie du permis de conduire", why: "Une copie volée sert à usurper une identité. Si un contrôle est nécessaire, on regarde la pièce, on ne la garde pas." },
  { id: "compte", name: "Numéro de compte bancaire", why: "Aucun paiement n’est prévu dans ce but." },
  { id: "jour", name: "Jour et mois de naissance", why: "L’année suffit pour un tarif. Le jour et le mois ne feraient qu’identifier la personne." },
  { id: "adresse", name: "Adresse postale", why: "Rien ne part par la poste." },
  { id: "metier", name: "Profession", why: "Aucune décision n’en dépend. Personne ne sait pourquoi elle était demandée." },
  { id: "annee", name: "Année de naissance", why: "L’âge ne change rien à ce but." },
  { id: "nom", name: "Nom et prénom", why: "Une lettre d’information arrive très bien sans nom." },
  { id: "tel", name: "Téléphone", why: "Personne n’appellera pour ce but." },
  { id: "courriel", name: "Courriel", why: "On va l’appeler, pas lui écrire." },
];
const SHOWN = ["nom", "annee", "jour", "adresse", "courriel", "tel", "compte", "metier", "sante", "piece"].map((id) => FIELDS.find((f) => f.id === id)!);

function LightForm() {
  const [goal, setGoal] = useState<Goal>("contrat");
  const [asked, setAsked] = useState<string[]>(FIELDS.map((f) => f.id));
  const needs = NEEDS[goal];
  /** A phone number helps to manage a contract, without being necessary: to offer, not to impose. */
  const optional = (id: string) => goal === "contrat" && id === "tel";
  const extra = FIELDS.filter((f) => asked.includes(f.id) && !needs.includes(f.id) && !optional(f.id));
  const missing = FIELDS.filter((f) => needs.includes(f.id) && !asked.includes(f.id));
  return (
    <Box note="Un exemple, pas une liste légale : le bon formulaire dépend de votre activité et de la loi qui s’y applique.">
      <Choice label="Le but annoncé" options={GOALS} value={goal} onChange={setGoal} />
      <div role="group" aria-label="Champs du formulaire" style={{ border: `2px solid ${INK}`, borderRadius: 14, padding: "0 16px 14px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", columnGap: 18 }}>
        {SHOWN.map((f) => <Check key={f.id} label={f.name} checked={asked.includes(f.id)} onChange={(v) => setAsked(v ? [...asked, f.id] : asked.filter((x) => x !== f.id))} />)}
      </div>
      <Bars items={[
        { name: "Nécessaires au but, et demandés", value: ((needs.length - missing.length) / needs.length) * 100, show: `${needs.length - missing.length} sur ${needs.length}`, tone: missing.length ? "warn" : undefined },
        { name: "Demandés pour rien, exposés à la première fuite", value: (extra.length / FIELDS.length) * 100, show: plural(extra.length, "champ"), tone: extra.length ? "bad" : undefined },
      ]} />
      <Read title={extra.length ? `À retirer : ${extra[0].name.toLowerCase()}` : missing.length ? `Il manque : ${missing[0].name.toLowerCase()}` : "Le formulaire dit ce qu’il faut, et rien d’autre"} tone={extra.length ? "bad" : missing.length ? "warn" : undefined}>
        {extra.length ? extra[0].why
          : missing.length ? "Minimiser ne veut pas dire tout enlever. Sans cette donnée, le but ne peut pas être atteint."
            : asked.some(optional) ? "Le téléphone aide sans être nécessaire : proposez-le en champ facultatif, en disant à quoi il sert."
              : "Changez maintenant le but : le même formulaire redevient trop long, ou trop court."}
      </Read>
    </Box>
  );
}

/* ---------- Where the copies sleep ---------- */

type Zone = "us" | "ca" | "autre";
const ZONES: { id: Zone; name: string }[] = [{ id: "us", name: "États-Unis" }, { id: "ca", name: "Canada" }, { id: "autre", name: "Autre pays" }];
const mid = (z: Zone) => ({ us: 58, ca: 170, autre: 282 })[z];
const line = (z: Zone) => (z === "us" ? GREEN : z === "ca" ? "#3f6f9c" : CORAL);
const zoneName = (z: Zone) => ZONES.find((o) => o.id === z)!.name;

function Copies() {
  const [backup, setBackup] = useState<Zone>("ca");
  const [help, setHelp] = useState<Zone>("autre");
  const [owner, setOwner] = useState<Zone>("us");
  const [quebec, setQuebec] = useState(false);
  const [keys, setKeys] = useState(false);
  const moves = list([backup !== "us" && "la sauvegarde", help !== "us" && "l’assistance à distance"]);
  const by = (z: Zone) => list([backup === z && "la sauvegarde", help === z && "l’assistance", owner === z && "la maison mère"]);
  const others = [by("ca") && `celui du Canada, par ${by("ca")}`, by("autre") && `celui d’un autre pays, par ${by("autre")}`].filter(Boolean).join(", et ");
  const abroad = moves || owner !== "us";
  const together = backup === "us", base = { x: together ? 28 : mid("us"), y: 74 }, copy = together ? 79 : mid(backup), aid = help === "us" ? 79 : mid(help);
  const answers = [
    { q: "Résidence : où la donnée est-elle rangée ?", a: together ? "Aux États-Unis seulement, sauvegarde comprise." : `Aux États-Unis, et ${backup === "ca" ? "au Canada" : "dans un autre pays"} pour la sauvegarde. C’est une copie à part entière.` },
    { q: "Souveraineté : quelles lois peuvent l’atteindre ?", a: `Le droit américain, pour la base.${others ? ` Et sans doute ${others}.` : ""}${!together && owner === "us" ? " Le CLOUD Act permet aussi à la justice américaine de réclamer la copie rangée ailleurs." : ""}` },
    { q: "Quels écrits prévoir ?", a: `Un contrat d’associé d’affaires (BAA) avec l’hébergeur. Son assistance accepte les mêmes règles par écrit${help === "us" ? "" : ", même à l’étranger"}.${quebec ? " Pour les adhérents du Québec : une évaluation (ÉFVP) avant que leurs données sortent du Québec, puis une entente écrite." : ""}` },
  ];
  return (
    <Box note="Schéma pédagogique. La réponse juridique dépend du contrat, des pays et des lois en vigueur : c’est au service juridique et au responsable de la vie privée de la donner.">
      <svg viewBox="0 0 340 214" role="img" aria-label={`Base aux États-Unis. Sauvegarde : ${zoneName(backup)}. Assistance : ${zoneName(help)}. Maison mère de l’hébergeur : ${zoneName(owner)}.`}>
        {ZONES.map((z, i) => <g key={z.id}><rect x={2 + i * 112} y="2" width="112" height="210" fill={i === 2 ? "#fdf1ec" : i === 1 ? "#eef4fb" : "#e9f6f1"} stroke={STEEL} strokeWidth="1.5" /><text x={mid(z.id)} y="19" fontSize="12.5" fontWeight="700" textAnchor="middle" fill={INK}>{z.name}</text></g>)}
        {/* links first, objects over them */}
        <path d={`M${base.x} ${base.y - 18} H${copy}`} stroke={line(backup)} strokeWidth="3" strokeDasharray="6 5" />
        <path d={`M${base.x} ${base.y + 19} L${aid - 10} 124`} stroke={line(help)} strokeWidth="3" strokeDasharray="6 5" />
        <path d={`M${base.x - 15} ${base.y - 14} H12 V186 H${mid(owner)}`} fill="none" stroke={line(owner)} strokeWidth="2.5" strokeDasharray="2 5" />
        {[{ x: base.x, t: "Base", c: INK2 }, { x: copy, t: "Sauvegarde", c: "#5d86ab" }].map((d) => <g key={d.t} transform={`translate(${d.x} ${base.y})`}><path d="M-15 -30 v24 q0 7 15 7 q15 0 15 -7 v-24" fill={d.c} stroke={INK} strokeWidth="2" /><ellipse cx="0" cy="-30" rx="15" ry="6" fill={PALE} stroke={INK} strokeWidth="2" />{keys && <g><rect x="-6" y="-15" width="12" height="9" rx="1.5" fill={AMBER} /><path d="M-3.5 -15 v-3 a3.5 3.5 0 0 1 7 0 v3" fill="none" stroke={AMBER} strokeWidth="2" /></g>}<text y="14" fontSize="12.5" fontWeight="600" textAnchor="middle" fill={INK}>{d.t}</text></g>)}
        <g transform={`translate(${aid} 144)`}><Person x={0} y={0} s={0.62} skin={2} top={CORAL} hair="short" headset /><text y="12" fontSize="12.5" fontWeight="600" textAnchor="middle" fill={INK}>Assistance</text></g>
        <g transform={`translate(${mid(owner)} 195)`}><rect x="-14" y="-30" width="28" height="30" fill={PALE} stroke={INK} strokeWidth="2" />{[-8, 2].map((x) => [-25, -15].map((yy) => <rect key={`${x}${yy}`} x={x} y={yy} width="6" height="6" fill="#8fc3d8" />))}<text y="12" fontSize="12.5" fontWeight="600" textAnchor="middle" fill={INK}>Maison mère</text></g>
      </svg>
      <Choice label="La sauvegarde" options={ZONES} value={backup} onChange={setBackup} />
      <Choice label="Le prestataire d’assistance de l’hébergeur, qui lit la base à distance" options={ZONES} value={help} onChange={setHelp} />
      <Choice label="La maison mère de l’hébergeur" options={ZONES} value={owner} onChange={setOwner} />
      <Check label="La base contient des adhérents du Québec" checked={quebec} onChange={setQuebec} />
      <Check label="La mutuelle chiffre et garde seule les clés" checked={keys} onChange={setKeys} />
      <dl style={{ display: "grid", gap: 10 }} aria-live="polite">{answers.map((r) => <div key={r.q}><dt style={{ fontWeight: 700 }}>{r.q}</dt><dd style={{ margin: 0 }}>{r.a}</dd></div>)}</dl>
      <Read title={!abroad && !quebec ? "Situation simple" : keys ? "Risque réduit, pas supprimé" : "À encadrer avant de signer"} tone={!abroad && !quebec ? undefined : keys ? "warn" : "bad"}>
        {!abroad && !quebec ? "Tout reste aux États-Unis. Vérifiez quand même les autres prestataires, les journaux et le cache de diffusion."
          : keys ? `Sans la clé, une copie saisie reste illisible.${help !== "us" ? " L’assistance ne voit que ce que vous ouvrez pour elle." : ""}${quebec ? " Au Québec, l’évaluation reste à faire : le chiffrement y compte comme une protection." : ""} Si le service doit calculer sur la donnée, il la verra pourtant en clair.`
            : moves ? "Le centre de données est aux États-Unis, et pourtant une copie ou un accès se trouve dans un autre pays. C’est la question à poser au fournisseur."
              : abroad ? "Rien ne sort en temps normal. Mais une loi étrangère peut viser la maison mère, et par elle la donnée."
                : "Rien ne quitte les États-Unis. Mais pour les adhérents du Québec, la donnée est déjà sortie de chez eux : l’évaluation se fait avant, pas après."}
      </Read>
    </Box>
  );
}

const WIDGETS: Record<string, () => ReactNode> = { ombre: Shadow, classer: Papers, niveau: HighWater, qui: WhoActs, formulaire: LightForm, carte: Copies, retrait: Retrait };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
