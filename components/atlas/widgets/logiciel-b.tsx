"use client";

import { type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Sorter } from "./kit";
import { Pile, Requete, Voisin } from "./logiciel-b-code";

const RED = "#a83f29", ROSE = "#f8ddd6", LEAF = "#0d6d5b";
const drawing = { width: "100%", maxWidth: 440, height: "auto" } as const;

/* Licences: what one owes depends on the licence and on the way the software leaves the house. */

type Licence = "aucune" | "mit" | "apache" | "lgpl" | "gpl" | "agpl";
type Usage = "interne" | "service" | "livre";
const LICENCES: { id: Licence; name: string }[] = [{ id: "mit", name: "MIT" }, { id: "apache", name: "Apache 2.0" }, { id: "lgpl", name: "LGPL 3" }, { id: "gpl", name: "GPL 3" }, { id: "agpl", name: "AGPL 3" }, { id: "aucune", name: "Aucune licence" }];

function duties(licence: Licence, usage: Usage, changed: boolean): { lib: boolean; app: boolean; open?: boolean; list: string[]; title: string; text: string; tone?: "bad" | "warn" } {
  const none = { lib: false, app: false };
  if (licence === "aucune") return { ...none, list: ["Demander une autorisation écrite à l’auteur, ou choisir une autre bibliothèque"], title: "Visible ne veut pas dire libre.", text: "Sans licence, le droit d’auteur s’applique en entier. Un dépôt public se lit, il ne se réutilise pas pour autant.", tone: "bad" };
  if (licence === "agpl" && usage === "service") return { lib: true, app: true, list: ["Proposer les sources à ceux qui utilisent le service", "Garder les mentions et la licence"], title: "Le service en ligne compte aussi.", text: `C’est la raison d’être de l’AGPL. ${changed ? "Vous avez modifié la bibliothèque : ceux qui s’en servent à distance ont droit à ses sources. L’application qui l’incorpore suit, en principe." : "Un programme AGPL inchangé, utilisé à part, n’y oblige pas. Mais l’incorporer dans votre application revient, en principe, à en créer une version modifiée."} Faites confirmer par le juriste.`, tone: "warn" };
  if (licence === "agpl" && usage === "interne") return { ...none, open: true, list: ["Laisser en place les mentions d’auteur et le texte de la licence", "Demander au juriste si vos collègues comptent comme utilisateurs à distance"], title: "Interne, mais en réseau ?", text: "L’AGPL vise tous ceux qui utilisent à distance une version modifiée. Un outil interne ouvert dans un navigateur peut donc être concerné : les avis divergent.", tone: "warn" };
  if (usage !== "livre") return { ...none, list: ["Laisser en place les mentions d’auteur et le texte de la licence"], title: "Rien n’est livré, presque rien n’est dû.", text: usage === "interne" ? "Les obligations de ces licences naissent surtout quand le logiciel sort de la maison. Un usage interne n’en déclenche pas." : "Vos utilisateurs reçoivent une page, pas le programme du serveur. Attention au JavaScript envoyé au navigateur : lui est bien livré." };
  if (licence === "mit") return { ...none, list: ["Joindre l’avis de droit d’auteur et le texte de la licence"], title: "Une licence permissive.", text: "Votre code peut rester fermé. On oublie souvent l’avis à joindre : prévoyez un écran « licences » dans l’application." };
  if (licence === "apache") return { ...none, list: ["Joindre le texte de la licence, et le fichier NOTICE s’il existe", ...(changed ? ["Signaler les fichiers que vous avez modifiés"] : [])], title: "Permissive, avec une clause sur les brevets.", text: "Les contributeurs accordent une licence sur leurs brevets. Elle s’arrête pour celui qui les attaque à propos de ce logiciel." };
  if (licence === "lgpl") return { lib: true, app: false, list: ["Dire que la bibliothèque est utilisée, et joindre les textes de la LGPL et de la GPL", `Fournir les sources de la bibliothèque${changed ? ", avec vos modifications" : ""}`, "Permettre à l’utilisateur de remplacer la bibliothèque par sa propre version"], title: "Le partage s’arrête à la bibliothèque.", text: "Votre application peut rester fermée, à condition que la bibliothèque reste remplaçable. Sur un appareil verrouillé, cela demande réflexion." };
  return { lib: true, app: true, list: ["Fournir les sources du programme entier", "Le placer sous la même licence, sans restriction de plus", `Garder les mentions d’auteur${changed ? ", signaler et dater vos modifications" : ""}`], title: "Le partage s’étend à votre code.", text: `C’est le copyleft fort. Ce n’est pas un piège : c’est le prix demandé, et il se lit avant d’intégrer. ${licence === "gpl" ? "La GPL n’interdit pas de vendre." : "Avec l’AGPL, même un service en ligne serait concerné."}`, tone: "warn" };
}

function Licences() {
  const [licence, setLicence] = useState<Licence>("gpl");
  const [usage, setUsage] = useState<Usage>("livre");
  const [changed, setChanged] = useState(false);
  const d = duties(licence, usage, changed);
  const boxes = [{ name: "La bibliothèque", note: changed ? "modifiée par vous" : "telle quelle", share: d.lib }, { name: "Votre application", note: "écrite chez vous", share: d.app }];
  return (
    <Box note="Repères de lecture, pas un avis juridique. Le texte exact de la licence, sa version et la façon d’assembler les deux codes comptent. Le juriste tranche.">
      <Choice<Licence> label="Licence de la bibliothèque" options={LICENCES} value={licence} onChange={setLicence} />
      <Choice<Usage> label="Votre application est" options={[{ id: "interne", name: "utilisée en interne" }, { id: "service", name: "un service en ligne" }, { id: "livre", name: "livrée à des clients" }]} value={usage} onChange={setUsage} />
      <Check label="Vous avez modifié la bibliothèque" checked={changed} onChange={setChanged} />
      <svg viewBox="0 0 330 100" role="img" aria-label={boxes.map((b, i) => `${b.name} : ${licence === "aucune" ? (i ? "en attente" : "pas de droit d’usage") : d.open ? "à vérifier" : b.share ? "sources à fournir" : "sources non exigées"}`).join(". ")} style={drawing}>
        <path d="M150 48 h30" stroke={INK} strokeWidth="3" />
        {boxes.map((b, i) => { const off = licence === "aucune" && i === 0; return (
          <g key={b.name} transform={`translate(${i ? 180 : 4} 4)`}>
            <rect width="146" height="90" rx="8" fill={off ? ROSE : b.share || d.open ? "#fdf0d0" : WHITE} stroke={off ? CORAL : b.share || d.open ? AMBER : STEEL} strokeWidth="2" strokeDasharray={b.share ? undefined : "6 4"} />
            <text x="73" y="22" textAnchor="middle" fontSize="13.5" fontWeight="700" fill={INK}>{b.name}</text><text x="73" y="40" textAnchor="middle" fontSize="12" fill={INK}>{b.note}</text>
            <text x="73" y="72" textAnchor="middle" fontSize="13" fontWeight="700" fill={off ? RED : b.share || d.open ? "#7a5200" : licence === "aucune" ? INK : LEAF}>{off ? "pas de droit d’usage" : licence === "aucune" ? "en attente" : d.open ? "à vérifier" : b.share ? "sources à fournir" : "sources non exigées"}</text>
          </g>
        ); })}
      </svg>
      <ul style={{ display: "grid", gap: 4 }}>{d.list.map((x) => <li key={x} style={{ borderLeft: `4px solid ${GREEN}`, paddingLeft: 10, lineHeight: 1.4 }}>{x}</li>)}</ul>
      <Read title={d.title} tone={d.tone}>{d.text}</Read>
    </Box>
  );
}

/* A flaw falls: who is touched, and how does one know? */

type Tool = "memoire" | "sbom" | "vex";
type Flaw = "journal" | "image" | "chiffre";
type Presence = "direct" | "indirect" | "non";
type App = { name: string; origin: string; sbom: boolean; has: Record<Flaw, Presence>; spared?: Flaw };
const APPS: App[] = [
  { name: "Portail", origin: "écrit ici", sbom: true, has: { journal: "indirect", image: "direct", chiffre: "direct" } },
  { name: "Paie", origin: "achetée", sbom: true, has: { journal: "direct", image: "non", chiffre: "indirect" }, spared: "journal" },
  { name: "Agenda", origin: "écrit ici", sbom: true, has: { journal: "non", image: "non", chiffre: "direct" } },
  { name: "Compta", origin: "achetée", sbom: true, has: { journal: "indirect", image: "non", chiffre: "indirect" }, spared: "chiffre" },
  { name: "Archives", origin: "écrit ici", sbom: true, has: { journal: "direct", image: "indirect", chiffre: "non" }, spared: "image" },
  { name: "Planning", origin: "service en ligne", sbom: false, has: { journal: "indirect", image: "non", chiffre: "direct" } },
];
type Verdict = "touche" | "epargne" | "absent" | "ignore";
const VERDICTS: Record<Verdict, { sign: string; name: string; fill: string; line: string }> = {
  touche: { sign: "!", name: "à traiter", fill: ROSE, line: CORAL }, epargne: { sign: "✓", name: "sans effet", fill: SOFT, line: GREEN },
  absent: { sign: "–", name: "pas concernée", fill: WHITE, line: STEEL }, ignore: { sign: "?", name: "on ne sait pas", fill: "#fdf0d0", line: AMBER },
};
function verdict(a: App, flaw: Flaw, tool: Tool): Verdict {
  if (tool === "memoire") return a.origin === "écrit ici" && a.has[flaw] === "direct" ? "touche" : "ignore";
  if (!a.sbom) return "ignore";
  if (a.has[flaw] === "non") return "absent";
  return tool === "vex" && a.spared === flaw ? "epargne" : "touche";
}

function Faille() {
  const [flaw, setFlaw] = useState<Flaw>("journal");
  const [tool, setTool] = useState<Tool>("memoire");
  const all = APPS.map((a) => verdict(a, flaw, tool));
  const count = (v: Verdict) => all.filter((x) => x === v).length;
  return (
    <Box note="Applications et bibliothèques inventées.">
      <Choice<Flaw> label="Une faille critique dans" options={[{ id: "journal", name: "journal-lib 2.14" }, { id: "image", name: "image-lib 1.6" }, { id: "chiffre", name: "chiffre-lib 3.0" }]} value={flaw} onChange={setFlaw} />
      <Choice<Tool> label="Pour répondre, vous avez" options={[{ id: "memoire", name: "la mémoire de l’équipe" }, { id: "sbom", name: "des SBOM" }, { id: "vex", name: "des SBOM et des avis VEX" }]} value={tool} onChange={setTool} />
      <svg viewBox="0 0 330 190" role="img" aria-label={APPS.map((a, i) => `${a.name} : ${VERDICTS[all[i]].name}`).join(", ")} style={drawing}>
        {APPS.map((a, i) => { const v = VERDICTS[all[i]], how = a.has[flaw], told = tool !== "memoire" && a.sbom && how !== "non"; return (
          <g key={a.name} transform={`translate(${4 + (i % 3) * 109} ${4 + Math.floor(i / 3) * 94})`}>
            <rect width="104" height="88" rx="8" fill={v.fill} stroke={v.line} strokeWidth="2" strokeDasharray={all[i] === "ignore" ? "6 4" : undefined} />
            <text x="9" y="18" fontSize="13" fontWeight="700" fill={INK}>{a.name}</text><text x="9" y="33" fontSize="12" fill={INK}>{a.origin}</text>
            <text x="94" y="20" textAnchor="end" fontSize="17" fontWeight="700" fill={all[i] === "touche" ? RED : INK}>{v.sign}</text>
            {told && (how === "direct" ? <><rect x="9" y="42" width="38" height="12" rx="2" fill={STEEL} /><path d="M47 48 h9" stroke={INK} strokeWidth="1.5" /><rect x="56" y="42" width="38" height="12" rx="2" fill={all[i] === "touche" ? CORAL : GREEN} /></> : <><rect x="9" y="42" width="22" height="12" rx="2" fill={STEEL} /><path d="M31 48 h9 M62 48 h9" stroke={INK} strokeWidth="1.5" /><rect x="40" y="42" width="22" height="12" rx="2" fill={STEEL} /><rect x="71" y="42" width="23" height="12" rx="2" fill={all[i] === "touche" ? CORAL : GREEN} /></>)}
            <text x="9" y="76" fontSize="12.5" fontWeight="700" fill={INK}>{v.name}</text>
          </g>
        ); })}
      </svg>
      <p className="at-hint">{count("touche")} à traiter, {count("epargne") + count("absent")} hors de cause, {count("ignore")} sans réponse.</p>
      {tool === "memoire" ? <Read title="On connaît ce que l’on a choisi." tone="bad">{count("touche") === 0 ? "Personne ne se souvient de cette bibliothèque. Cela ne veut pas dire qu’elle est absente." : "L’équipe cite les bibliothèques qu’elle a ajoutées elle-même. Celles qui sont arrivées avec une autre, ou dans un logiciel acheté, restent dans l’ombre."}</Read>
        : tool === "sbom" ? <Read title="La recherche prend quelques minutes." tone="warn">Les dépendances indirectes apparaissent (trois briques à la suite). Le service en ligne n’a pas fourni de liste : une question à poser, et une clause à ajouter.</Read>
        : <Read title="Et l’on commence par le bon bout.">{count("epargne") ? "Un avis VEX dit que la bibliothèque est présente, mais que le code en cause n’est jamais appelé. On garde l’avis, on vérifie qui l’a signé, et l’on traite les autres d’abord." : "Aucun avis ne change le tri pour cette faille : tout ce qui est présent est à traiter."}</Read>}
    </Box>
  );
}

/* Input checks: the same six values, three ways to look at them. */

type Field = "numero" | "nom";
type Way = "interdits" | "navigateur" | "serveur";
const VALUES: Record<Field, { text: string; good: boolean; note: string }[]> = {
  numero: [{ text: "A1042", good: true, note: "un vrai numéro" }, { text: "Z0007", good: true, note: "un vrai numéro" }, { text: "' OR '1'='1", good: false, note: "l’exemple d’école du SQL" }, { text: "../config.txt", good: false, note: "un chemin qui remonte" }, { text: "%27 OR 1=1", good: false, note: "une apostrophe codée" }, { text: "A1042999999", good: false, note: "beaucoup trop long" }],
  nom: [{ text: "Koné", good: true, note: "un vrai nom" }, { text: "D’Almeida", good: true, note: "un vrai nom" }, { text: "Nguyễn", good: true, note: "un vrai nom" }, { text: "<b>Awa</b>", good: false, note: "du HTML" }, { text: "../config.txt", good: false, note: "un chemin qui remonte" }, { text: "%27 OR 1=1", good: false, note: "une apostrophe codée" }],
};
const EXPECTED: Record<Field, RegExp> = { numero: /^[A-Z]\d{4}$/, nom: /^\p{L}[\p{L}\p{M} '’-]{0,39}$/u };
const FORBIDDEN = /['’<>]|select/i;

function Filtre() {
  const [field, setField] = useState<Field>("numero");
  const [way, setWay] = useState<Way>("interdits");
  const [direct, setDirect] = useState(false);
  const list = VALUES[field].map((v) => ({ ...v, passes: way === "interdits" ? !FORBIDDEN.test(v.text) : way === "navigateur" && direct ? true : EXPECTED[field].test(v.text) }));
  const intruders = list.filter((v) => v.passes && !v.good).length, blocked = list.filter((v) => !v.passes && v.good).length;
  return (
    <Box note="Valeurs prédéfinies : elles sont seulement comparées à une règle, jamais exécutées.">
      <Choice<Field> label="Le champ" options={[{ id: "numero", name: "Numéro d’adhérent" }, { id: "nom", name: "Nom de famille" }]} value={field} onChange={setField} />
      <Choice<Way> label="La vérification" options={[{ id: "interdits", name: "Liste d’interdits, au serveur" }, { id: "navigateur", name: "Forme attendue, dans la page" }, { id: "serveur", name: "Forme attendue, au serveur" }]} value={way} onChange={setWay} />
      <Check label="La demande est envoyée sans passer par la page" checked={direct} onChange={setDirect} />
      <p className="at-hint">{way === "interdits" ? "Règle : ni apostrophe, ni < ou >, ni le mot SELECT." : field === "numero" ? "Règle : une lettre majuscule, puis quatre chiffres, et rien d’autre." : "Règle : des lettres de toutes les langues, espace, apostrophe, trait d’union, quarante signes au plus."}</p>
      <ul style={{ display: "grid", gap: 5 }} aria-live="polite">
        {list.map((v) => { const wrong = v.passes !== v.good; return (
          <li key={v.text} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8, alignItems: "center", background: wrong ? ROSE : v.passes ? SOFT : PALE, borderLeft: `5px ${wrong ? "dashed" : "solid"} ${wrong ? CORAL : v.passes ? GREEN : STEEL}`, borderRadius: 6, padding: "5px 10px" }}>
            <span style={{ minWidth: 0 }}><code style={{ fontFamily: "ui-monospace, Consolas, monospace", overflowWrap: "anywhere" }}>{v.text}</code><small style={{ display: "block" }}>{v.note}</small></span>
            <b style={{ color: wrong ? RED : INK, textAlign: "right" }}>{v.passes ? "entre" : "reste dehors"}{wrong && <small style={{ display: "block" }}>à tort</small>}</b>
          </li>
        ); })}
      </ul>
      {way === "interdits" ? <Read title={`${intruders} intrus entré${intruders > 1 ? "s" : ""}${blocked ? `, ${blocked} adhérente au nom valable laissée dehors` : ""}.`} tone="bad">{blocked ? "La liste d’interdits se trompe dans les deux sens : elle oublie des écritures, et elle exclut un nom parce qu’il porte une apostrophe." : "On ne pense jamais à tout : une autre écriture, un autre langage, une longueur absurde. La liste d’interdits court derrière."}</Read>
        : way === "navigateur" ? <Read title={direct ? "La page n’a rien vu passer." : "Tout est juste, tant que l’on passe par la page."} tone={direct ? "bad" : "warn"}>{direct ? "Le contrôle était dans le navigateur, et la demande ne l’a pas emprunté. Le serveur a tout accepté." : "C’est utile : l’utilisateur corrige tout de suite. Cochez la case pour voir ce que vaut ce contrôle face à quelqu’un d’autre."}</Read>
        : <Read title="Les bons entrent, les autres non.">{field === "nom" ? "D’Almeida entre avec son apostrophe : la valeur est bonne, et reste délicate. La requête préparée et l’encodage à l’affichage gardent donc tout leur sens." : "La règle dit ce qui est attendu. Elle n’a pas besoin de connaître les attaques, et le chemin pris par la demande n’y change rien."}</Read>}
    </Box>
  );
}

/* API flaws, by their OWASP name. */

const Api = () => (
  <Box note="Catégories de l’OWASP API Security Top 10, édition 2023.">
    <Sorter
      ask="Quel est le défaut de cette API ?"
      bins={[{ id: "bola", name: "L’objet d’un autre (BOLA)" }, { id: "bopla", name: "Un champ de trop (BOPLA)" }, { id: "bfla", name: "Une fonction réservée (BFLA)" }, { id: "ressources", name: "Pas de limite" }, { id: "inventaire", name: "Porte oubliée" }]}
      cards={[
        { text: "En remplaçant 1042 par 1043 dans l’adresse, un adhérent lit le contrat d’un autre.", bin: "bola", why: "Le premier risque de la liste. Le droit se vérifie pour chaque objet, à chaque appel." },
        { text: "Le planning affiche le prénom du soignant. La réponse contient aussi son adresse et son salaire.", bin: "bopla", why: "L’écran cache, l’API a tout donné. On choisit les champs à renvoyer, un par un." },
        { text: "Un adhérent connecté appelle DELETE /comptes/77, une route prévue pour les administrateurs. Elle répond.", bin: "bfla", why: "La fonction elle-même est réservée, quel que soit le compte visé. Le rôle n’a pas été vérifié." },
        { text: "Un appel demande un million de lignes d’un coup. Le serveur essaie, et tombe.", bin: "ressources", why: "Unrestricted resource consumption : on plafonne la page, le débit, le temps de calcul et la dépense." },
        { text: "La version 1, remplacée il y a deux ans, répond encore à une adresse que personne ne surveille.", bin: "inventaire", why: "Improper inventory management : chaque API a un propriétaire, une version et une date de retrait." },
        { text: "En modifiant son profil, un adhérent ajoute le champ « remise : 100 ». L’API l’enregistre.", bin: "bopla", why: "Le même défaut à l’écriture (mass assignment). Le profil est bien le sien, le champ non." },
        { text: "Un infirmier télécharge une pièce jointe en changeant la fin de son lien. Elle appartient au dossier d’un autre service.", bin: "bola", why: "Un fichier est un objet comme un autre : télécharger est permis, pas ce fichier-là." },
      ]}
    />
  </Box>
);

const WIDGETS: Record<string, () => ReactNode> = { licences: Licences, faille: Faille, requete: Requete, pile: Pile, voisin: Voisin, filtre: Filtre, api: Api };

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
