"use client";

import { type ReactNode, useState } from "react";

import { AMBER, CORAL, GREEN, INK, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read, Slider } from "./kit";
import { type Check as Proof, dmarc, handshake, packet, type Policy, type TlsVersion } from "./reseau-c-rules";

const RED = "#a83f29", DARK = "#0d6d5b";
const octets = (n: number) => n.toLocaleString("fr-FR");

/* TLS: the agreed version, and how long one waits before the first useful word. */

const CLIENTS: { id: string; name: string; max: TlsVersion; resumed: boolean }[] = [
  { id: "vieux", name: "Vieux terminal", max: 10, resumed: false },
  { id: "ancien", name: "Navigateur de 2016", max: 12, resumed: false },
  { id: "recent", name: "Navigateur récent", max: 13, resumed: false },
  { id: "revient", name: "Le même, déjà venu", max: 13, resumed: true },
];
const SERVERS: { id: string; name: string; min: TlsVersion; early: boolean }[] = [
  { id: "tout", name: "1.0 à 1.3", min: 10, early: false },
  { id: "bien", name: "1.2 et 1.3", min: 12, early: false },
  { id: "strict", name: "1.3 seulement", min: 13, early: false },
  { id: "early", name: "1.2 et 1.3, avec 0-RTT", min: 12, early: true },
];
const VERSION = { 10: "TLS 1.0", 11: "TLS 1.1", 12: "TLS 1.2", 13: "TLS 1.3" };

function AllersRetours() {
  const [client, setClient] = useState("recent");
  const [server, setServer] = useState("bien");
  const [ms, setMs] = useState(80);
  const c = CLIENTS.find((x) => x.id === client)!, s = SERVERS.find((x) => x.id === server)!;
  const deal = handshake(c.max, s.min, c.resumed, s.early);
  const zero = deal?.tls === 0;
  const trips = !deal ? [] : [{ name: "TCP", tone: STEEL }, ...(deal.tls === 2 ? [{ name: "TLS, 1", tone: AMBER }, { name: "TLS, 2", tone: AMBER }] : deal.tls === 1 ? [{ name: "TLS", tone: AMBER }] : []), { name: zero ? "TLS + demande" : "Demande", tone: GREEN }];
  const h = 30 + 4 * 44;
  return (
    <Box note="Connexion TCP neuve, sans calcul ni perte. L’aller-retour est le temps d’un paquet jusqu’au serveur et de sa réponse.">
      <Choice label="Qui se connecte ?" options={CLIENTS} value={client} onChange={setClient} />
      <Choice label="Le serveur accepte TLS" options={SERVERS} value={server} onChange={setServer} />
      <Slider label="Un aller-retour" value={ms} show={`${ms} ms`} min={10} max={300} step={10} onChange={setMs} />
      <svg viewBox={`0 0 330 ${h}`} role="img" aria-label={deal ? `${VERSION[deal.version]} : la demande part après ${deal.before * ms} millisecondes, soit ${deal.before} aller${deal.before > 1 ? "s" : ""}-retour${deal.before > 1 ? "s" : ""}.` : "Aucune version commune : la connexion ne s’ouvre pas."}>
        <path d={`M112 24 V${h - 6} M236 24 V${h - 6}`} stroke={INK} strokeWidth="3" />
        <text x="112" y="14" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>Client</text><text x="236" y="14" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>Serveur</text>
        {trips.map((t, i) => { const y = 28 + i * 44; return (
          <g key={t.name}>
            <rect x="113.5" y={y} width="121" height="42" fill={t.tone} opacity=".28" />
            <path d={`M114 ${y + 2} L232 ${y + 20} M224 ${y + 14} L232 ${y + 20} L222 ${y + 23}`} fill="none" stroke={INK} strokeWidth="2" /><path d={`M234 ${y + 22} L116 ${y + 40} M124 ${y + 34} L116 ${y + 40} L126 ${y + 43}`} fill="none" stroke={INK} strokeWidth="2" />
            <text x="104" y={y + 26} textAnchor="end" fontSize="13" fontWeight="700" fill={INK}>{t.name}</text>
            <text x="246" y={y + 41} fontSize="13" fill={INK}>{octets((i + 1) * ms)} ms</text>
          </g>
        ); })}
        {!deal && <g><path d="M114 40 L232 60" stroke={RED} strokeWidth="3" /><path d="M232 66 L116 86" stroke={RED} strokeWidth="3" strokeDasharray="6 4" /><circle cx="174" cy="118" r="17" fill="#fbe6df" stroke={RED} strokeWidth="2.5" /><path d="M167 111 l14 14 M181 111 l-14 14" stroke={RED} strokeWidth="3.5" strokeLinecap="round" /></g>}
      </svg>
      {!deal ? (
        <Read title="Aucune version commune." tone="warn">Le serveur répond par une alerte et la connexion s’arrête. C’est voulu : le client ancien se remplace ou s’isole, le serveur ne baisse pas son niveau pour lui.</Read>
      ) : deal.version < 12 ? (
        <Read title={`${VERSION[deal.version]} : la connexion s’ouvre, et c’est le problème.`} tone="bad">Cette version est retirée depuis 2021 (RFC 8996). Tant que le serveur l’accepte, un client ancien circule avec une protection dépassée.</Read>
      ) : zero ? (
        <Read title={`TLS 1.3, reprise : la demande part après ${deal.before * ms} ms.`} tone="warn">Elle voyage avec le premier message TLS. Mais elle peut être rejouée par un tiers : à réserver aux lectures sans effet.</Read>
      ) : (
        <Read title={`${VERSION[deal.version]} : la demande part après ${deal.before * ms} ms.`}>{deal.version === 13 ? `Un aller-retour pour TCP, un seul pour TLS. ${c.resumed ? `Ce serveur n’accepte pas la demande anticipée (0-RTT), qui en épargnerait un, soit ${ms} ms.` : `La version 1.2 en demanderait un de plus, soit ${ms} ms.`}` : "Un aller-retour pour TCP, deux pour TLS. La version reste admise, si les suites sont bien choisies."}</Read>
      )}
    </Box>
  );
}

/* IPsec: the packet, field by field. */

function Paquet() {
  const [proto, setProto] = useState<"ah" | "esp">("esp");
  const [mode, setMode] = useState<"transport" | "tunnel">("tunnel");
  const [nat, setNat] = useState(false);
  const [data, setData] = useState(1000);
  const fields = packet(proto, mode, nat, data), total = fields.reduce((n, f) => n + f.bytes, 0), extra = total - data - 40;
  const broken = nat && proto === "ah", big = total > 1500;
  return (
    <Box note="ESP avec AES-GCM, AH avec HMAC-SHA-256 sur 128 bits, en IPv4. D’autres algorithmes changent un peu les tailles.">
      <Choice<"ah" | "esp"> label="Protocole" options={[{ id: "esp", name: "ESP" }, { id: "ah", name: "AH" }]} value={proto} onChange={setProto} />
      <Choice<"transport" | "tunnel"> label="Mode" options={[{ id: "transport", name: "Transport" }, { id: "tunnel", name: "Tunnel" }]} value={mode} onChange={setMode} />
      <Check label="Un NAT se trouve sur le chemin" checked={nat} onChange={setNat} />
      <Slider label="Données utiles" value={data} show={`${octets(data)} octets`} min={100} max={1460} step={20} onChange={setData} />
      <ol style={{ display: "grid", gap: 5, listStyle: "none", padding: 0 }}>
        {fields.map((f) => (
          <li key={f.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8, alignItems: "center", padding: "7px 10px", borderRadius: 8, border: `2px solid ${f.secret ? INK : STEEL}`, background: f.secret ? INK : WHITE, color: f.secret ? WHITE : INK }}>
            <span><b>{f.name}</b> <span style={{ whiteSpace: "nowrap" }}>({octets(f.bytes)} o)</span><small style={{ display: "block", color: "inherit" }}>{f.note}</small></span>
            <span style={{ display: "grid", gap: 3, justifyItems: "end", fontSize: ".82rem", fontWeight: 700, textAlign: "right" }}>
              <span>{f.secret ? "chiffré" : "lisible"}</span>
              <span style={{ background: f.signed === "oui" ? SOFT : f.signed === "partie" ? "#fdeec8" : f.id === "icv" ? PALE : "#fbe6df", color: f.signed === "oui" ? DARK : f.signed === "partie" || f.id === "icv" ? INK : RED, borderRadius: 5, padding: "1px 6px" }}>{f.signed === "oui" ? "✓ contrôlé" : f.signed === "partie" ? "≈ contrôlé" : f.id === "icv" ? "la preuve" : "× non contrôlé"}</span>
            </span>
          </li>
        ))}
      </ol>
      {fields.some((f) => f.signed === "partie") && <p className="at-hint">« ≈ contrôlé » : sauf les champs qui changent en route, comme le TTL. Les adresses, elles, sont contrôlées.</p>}
      {broken ? <Read title="Le paquet est écarté à l’arrivée." tone="bad">Le NAT a réécrit l’adresse source, qui fait partie du calcul. Pour AH, c’est une falsification. Il faut passer à ESP.</Read>
        : proto === "ah" ? <Read title="Authentifié, mais lisible par tous." tone="warn">{mode === "tunnel" ? "Le tunnel ajoute un en-tête sans rien cacher : les adresses d’origine se lisent toujours." : "AH prouve la source et l’intégrité. Le contenu voyage en clair."}</Read>
          : <Read title={mode === "tunnel" ? "Contenu et adresses d’origine cachés." : "Contenu caché, adresses visibles."}>{mode === "tunnel" ? "Un observateur voit les deux passerelles, l’heure et la taille des paquets, pas les machines. C’est le choix courant entre deux sites." : "On sait encore quelles machines se parlent. Ce mode convient entre deux machines qui font elles-mêmes IPsec."}{nat ? " Le NAT réécrit le premier en-tête IP, qui n’est pas contrôlé, et se sert des ports UDP." : ""}</Read>}
      <Read title={`${octets(total)} octets, dont ${extra} ajoutés par IPsec.`} tone={big ? "warn" : undefined}>{big ? "Au-delà des 1 500 octets habituels d’Ethernet. Le paquet sera découpé ou perdu : on réduit la taille maximale des segments TCP." : "Le paquet tient dans les 1 500 octets habituels d’Ethernet."}</Read>
    </Box>
  );
}

/* Mail: SPF, DKIM, alignment, DMARC. */

const HOUSE = "tamarin.example";
const SENDERS: { id: string; name: string; from: string; spf: Proof; dkim: Proof; what: string }[] = [
  { id: "maison", name: "Notre serveur", from: HOUSE, spf: { result: "pass", domain: HOUSE }, dkim: { result: "pass", domain: HOUSE }, what: "Le cas simple : tout porte le même nom." },
  { id: "brut", name: "Prestataire, sans réglage", from: HOUSE, spf: { result: "pass", domain: "envois.example" }, dkim: { result: "pass", domain: "envois.example" }, what: "Deux réussites, mais pour le domaine du prestataire." },
  { id: "regle", name: "Prestataire, bien réglé", from: HOUSE, spf: { result: "pass", domain: "retours.tamarin.example" }, dkim: { result: "pass", domain: "news.tamarin.example" }, what: "Le prestataire utilise des sous-domaines de la mutuelle." },
  { id: "transfert", name: "Transfert automatique", from: HOUSE, spf: { result: "fail", domain: HOUSE }, dkim: { result: "pass", domain: HOUSE }, what: "Le message arrive d’un autre serveur, sans avoir été modifié." },
  { id: "liste", name: "Liste de diffusion", from: HOUSE, spf: { result: "pass", domain: "liste.example" }, dkim: { result: "fail", domain: HOUSE }, what: "La liste a changé l’enveloppe et ajouté un pied de page." },
  { id: "imposteur", name: "Imposteur", from: HOUSE, spf: { result: "pass", domain: "intrus.example" }, dkim: { result: "none", domain: "" }, what: "SPF réussit pour son propre domaine. Le lecteur ne voit que le nôtre." },
  { id: "jumeau", name: "Nom ressemblant", from: "tamarln.example", spf: { result: "pass", domain: "tamarln.example" }, dkim: { result: "pass", domain: "tamarln.example" }, what: "Le « i » est devenu un « l ». Ce domaine appartient à l’intrus." },
];
const RESULT = { pass: "réussi", fail: "échoué", none: "absent" };
const ACTION: Record<Policy, string> = { none: "ne rien faire de spécial, observer", quarantine: "mettre à part, ou traiter comme suspect", reject: "rejeter le message" };

function Verdict() {
  const [id, setId] = useState("brut");
  const [strict, setStrict] = useState(false);
  const [policy, setPolicy] = useState<Policy>("quarantine");
  const [testing, setTesting] = useState(false);
  const s = SENDERS.find((x) => x.id === id)!, twin = id === "jumeau";
  const v = dmarc(s.from, s.spf, s.dkim, strict, policy, testing);
  const honest = id !== "imposteur" && !twin;
  const line = (name: string, where: string, c: Proof, ok: boolean) => (
    <li style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 8px", alignItems: "center", border: `2px solid ${ok ? GREEN : CORAL}`, background: ok ? SOFT : "#fbe6df", borderRadius: 10, padding: "8px 10px" }}>
      <span style={{ minWidth: 0 }}><b>{name} {RESULT[c.result]}</b><small style={{ display: "block", overflowWrap: "anywhere" }}>{c.domain ? `${where} : ${c.domain}` : "Aucune signature dans le message"}</small></span>
      <b style={{ color: ok ? DARK : RED, textAlign: "right" }}>{c.result !== "pass" ? "× ne compte pas" : ok ? "✓ aligné" : "× pas aligné"}</b>
    </li>
  );
  return (
    <Box note="Règles de la RFC 9989 (mai 2026). La consigne est un souhait du domaine : le destinataire garde le dernier mot et applique aussi ses autres filtres.">
      <Choice label="D’où vient le message ?" options={SENDERS} value={id} onChange={setId} />
      <Choice label="Alignement demandé" options={[{ id: "r", name: "Souple (relaxed)" }, { id: "s", name: "Strict" }]} value={strict ? "s" : "r"} onChange={(x) => setStrict(x === "s")} />
      <Choice<Policy> label={twin ? "Consigne publiée par l’intrus pour son domaine" : "Consigne publiée par la mutuelle"} options={[{ id: "none", name: "p=none" }, { id: "quarantine", name: "p=quarantine" }, { id: "reject", name: "p=reject" }]} value={policy} onChange={setPolicy} />
      <Check label="Période d’essai (t=y)" checked={testing} onChange={setTesting} />
      <ul style={{ display: "grid", gap: 8, listStyle: "none", padding: 0 }} aria-live="polite">
        <li style={{ border: `2px solid ${INK}`, borderRadius: 10, padding: "8px 10px", background: WHITE }}><b style={{ overflowWrap: "anywhere" }}>De : {s.from}</b><small style={{ display: "block" }}>{s.what}</small></li>
        {line("SPF", "Domaine de l’enveloppe", s.spf, v.spf)}
        {line("DKIM", "Domaine de la signature (d=)", s.dkim, v.dkim)}
      </ul>
      <Read title={v.pass ? "DMARC : réussite." : `DMARC : échec. Consigne : ${ACTION[v.applied]}.`} tone={v.pass ? (twin ? "warn" : undefined) : "bad"}>
        {twin ? "Tout est en règle, pour un autre nom que le nôtre. DMARC protège notre domaine, pas ceux qui lui ressemblent."
          : v.pass ? `${v.spf && v.dkim ? "Les deux mécanismes correspondent" : `${v.dkim ? "DKIM" : "SPF"} correspond, et cela suffit`} : le domaine affiché répond de ce message.`
            : id === "regle" ? "En mode strict, un sous-domaine n’est pas le même nom. Le prestataire doit signer avec « tamarin.example », ou l’alignement redevenir souple."
              : id === "imposteur" ? (v.applied === "none" ? "L’usurpation est vue et notée dans les rapports, mais rien ne l’arrête encore." : "L’adresse affichée n’est pas prouvée. C’est exactement le cas visé.")
                : id === "liste" ? "Un message honnête est touché. C’est pourquoi « reject » est déconseillé aux domaines dont les personnes écrivent à des listes."
                  : "Ce message est honnête, mais mal réglé. Les rapports le montrent : on répare, puis on durcit la consigne."}
        {!v.pass && testing && policy !== "none" ? " La période d’essai abaisse la consigne d’un cran." : ""}
        {!v.pass && honest && v.applied === "reject" ? " Avec cette consigne, beaucoup de destinataires ne le remettraient pas." : ""}
      </Read>
    </Box>
  );
}

export const LIAISONS: Record<string, () => ReactNode> = { "allers-retours": AllersRetours, paquet: Paquet, verdict: Verdict };
