"use client";

import { useState } from "react";

import { AMBER, BRIGHT, CORAL, INK, PALE, SOFT, STEEL, WHITE } from "../person";
import { Box, Check, Choice, Read } from "./kit";

/** An asset is retired when nothing of it is left alive; the order of the first two steps matters. */

type Asset = "serveur" | "telephone" | "virtuelle" | "copieur";
const STEPS = ["garder", "effacer", "acces", "contrat", "registre"] as const;
type Step = (typeof STEPS)[number];
const SHORT = ["Données", "Support", "Accès", "Contrat", "Registre"];
const ASSETS: { id: Asset; name: string; steps: Record<Step, { label: string; left: string }> }[] = [
  { id: "serveur", name: "Serveur de paie", steps: {
    garder: { label: "Copier les dossiers à garder", left: "La loi demande encore ces dossiers, et ils n’existent que là." },
    effacer: { label: "Purger les quatre disques", left: "Les salaires de tous partent chez le recycleur." },
    acces: { label: "Fermer ses comptes, son certificat, son nom", left: "Son nom sur le réseau peut être repris par un inconnu, avec un certificat encore valable." },
    contrat: { label: "Rendre la licence, arrêter la maintenance", left: "La mutuelle paie encore un serveur qui n’existe plus." },
    registre: { label: "Noter la date et la preuve", left: "Dans trois ans, personne ne saura dire où sont passés ces disques." },
  } },
  { id: "telephone", name: "Téléphone d’Awa", steps: {
    garder: { label: "Récupérer ce qui n’est que là", left: "Des photos de chantier et des notes n’existent que sur cet appareil." },
    effacer: { label: "Effacer, puis retirer le compte d’activation", left: "La messagerie de la mutuelle s’ouvre dans la main du suivant." },
    acces: { label: "Révoquer ses jetons et son second facteur", left: "Ce téléphone peut encore approuver une connexion au nom d’Awa." },
    contrat: { label: "Arrêter la ligne", left: "La ligne court toujours, et reçoit encore des codes par SMS." },
    registre: { label: "Noter la date et la preuve", left: "Le prochain inventaire cherchera un téléphone que personne n’a." },
  } },
  { id: "virtuelle", name: "Machine virtuelle", steps: {
    garder: { label: "Copier les données utiles", left: "Un rapport à garder cinq ans ne vit que sur ce disque virtuel." },
    effacer: { label: "Supprimer disques, copies et clé", left: "Le disque détaché et trois copies instantanées restent lisibles, et facturés." },
    acces: { label: "Retirer son rôle, son adresse, son nom", left: "Une règle de pare-feu ouvre encore la porte à cette adresse. Le prochain locataire en profitera." },
    contrat: { label: "Vérifier la facture du mois suivant", left: "La facture montrerait ce que l’on a oublié. Encore faut-il la lire." },
    registre: { label: "Noter la date et la preuve", left: "La base de configuration annonce une machine qui ne répond plus." },
  } },
  { id: "copieur", name: "Copieur loué", steps: {
    garder: { label: "Sortir les documents en attente", left: "Des numérisations attendent encore dans la boîte de l’appareil." },
    effacer: { label: "Effacer son disque, avec le loueur", left: "Son disque garde l’image de ce qu’il a copié, dossiers médicaux compris." },
    acces: { label: "Retirer le compte qui envoie les courriels", left: "Le mot de passe de ce compte repart avec le copieur." },
    contrat: { label: "Signer la reprise avec le loueur", left: "Rien ne dit qui répond du disque pendant le transport." },
    registre: { label: "Noter la date et la preuve", left: "Sans certificat au dossier, l’effacement est une promesse." },
  } },
];

export function Retrait() {
  const [asset, setAsset] = useState<Asset>("serveur");
  const [done, setDone] = useState<Step[]>([]);
  const [lost, setLost] = useState(false);
  const { steps } = ASSETS.find((a) => a.id === asset)!;
  const left = STEPS.filter((s) => !done.includes(s));
  const tick = (step: Step, on: boolean) => {
    if (step === "effacer") setLost(on && !done.includes("garder"));
    setDone(on ? [...done, step] : done.filter((s) => s !== step));
  };
  const restart = (a: Asset) => { setAsset(a); setDone([]); setLost(false); };
  return (
    <Box note="Cinq familles d’étapes, à adapter. Avant tout effacement réel, une coupure d’essai de quelques jours évite les surprises.">
      <Choice label="On retire" options={ASSETS.map(({ id, name }) => ({ id, name }))} value={asset} onChange={restart} />
      <svg viewBox="0 0 330 90" role="img" aria-label={lost ? "Des données à garder sont perdues." : left.length ? `Encore ${left.length} sur 5 : l’actif vit toujours.` : "L’actif est retiré, avec sa preuve."} style={{ display: "block", width: "100%", maxWidth: 460 }}>
        {STEPS.map((s, i) => { const ok = done.includes(s), bad = lost && s === "garder"; return (
          <g key={s} transform={`translate(${6 + i * 65} 8)`}>
            <rect width="57" height="58" rx="8" fill={bad ? CORAL : ok ? SOFT : PALE} stroke={bad ? INK : ok ? BRIGHT : STEEL} strokeWidth="2.5" strokeDasharray={ok || bad ? undefined : "6 4"} />
            {bad ? <path d="M18 18 l21 21 M39 18 l-21 21" stroke={WHITE} strokeWidth="5" strokeLinecap="round" /> : ok ? <path d="M16 30 l9 10 l17 -21" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="28.5" cy="29" r="9" fill={AMBER} stroke={INK} strokeWidth="2" />}
            <text x="28.5" y="76" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>{SHORT[i]}</text>
          </g>
        ); })}
      </svg>
      <div>{STEPS.map((s) => <Check key={`${asset}-${s}`} label={steps[s].label} checked={done.includes(s)} onChange={(v) => tick(s, v)} />)}</div>
      {lost ? <Read title="Trop tôt." tone="bad">{`Vous avez effacé avant de copier. ${steps.garder.left} Décochez l’effacement, et commencez par la copie.`}</Read>
        : left.length ? <Read title={done.length ? `Il reste ${left.length} ${left.length > 1 ? "choses vivantes" : "chose vivante"}.` : "Il est éteint. C’est tout."} tone="warn">{steps[left[0]].left}</Read>
          : <Read title="Retiré, et prouvé.">Plus rien de lui ne vit : ni donnée, ni accès, ni facture. La ligne reste au registre, avec sa date et sa preuve.</Read>}
    </Box>
  );
}
