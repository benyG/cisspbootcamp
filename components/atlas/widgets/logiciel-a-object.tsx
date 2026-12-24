"use client";

import { useState } from "react";

import { BRIGHT, CORAL, GREEN, INK, INK2, PALE, SOFT, WHITE } from "../person";
import { Box, Check, Choice, Read } from "./kit";

/** One object, three ways round its check, one lock for each. */

type Try = "champ" | "fille" | "octets";
const TRIES: Record<Try, { name: string; code: string; open: string; shut: string }> = {
  champ: { name: "Écrire le solde directement", code: "contrat.solde = 9000", open: "Le champ est ouvert. Le solde change sans passer par « rembourser », donc sans plafond et sans trace.", shut: "Le compilateur s’arrête : ce champ est privé. Il faut appeler « rembourser », qui vérifie le plafond et note l’opération." },
  fille: { name: "Créer une classe qui dit toujours oui", code: "class Faux extends Contrat", open: "La classe fille remplace la vérification par la sienne. Le reste du programme l’appelle sans rien remarquer : c’est le polymorphisme, retourné contre vous.", shut: "La classe est finale : personne ne peut en hériter. La vérification écrite est celle qui s’exécute." },
  octets: { name: "Envoyer un objet tout fait", code: "POST /contrats  (octets)", open: "Le serveur recrée l’objet reçu, avec un solde choisi par l’expéditeur. Selon la bibliothèque, cela peut même lancer son code.", shut: "Le serveur n’accepte que des données simples. Il valide chaque champ, puis construit lui-même l’objet : le constructeur garde la main." },
};

export function Objet() {
  const [attempt, setAttempt] = useState<Try>("champ");
  const [locks, setLocks] = useState<Record<Try, boolean>>({ champ: false, fille: true, octets: false });
  const shut = locks[attempt], t = TRIES[attempt];
  const set = (id: Try) => (v: boolean) => setLocks({ ...locks, [id]: v });
  const all = Object.values(locks).every(Boolean);
  return (
    <Box note="Un exemple proche de Java. D’autres langages posent moins de barrières : en Python, « privé » est une convention.">
      <Choice<Try> label="On essaie de" options={(Object.keys(TRIES) as Try[]).map((id) => ({ id, name: TRIES[id].name }))} value={attempt} onChange={setAttempt} />
      <svg viewBox="0 0 330 142" role="img" aria-label={shut ? "La tentative s’arrête au bord de l’objet." : "La tentative atteint le solde sans passer par la vérification."} style={{ display: "block", width: "100%", maxWidth: 460 }}>
        <rect x="150" y="6" width="174" height="130" rx="12" fill={shut ? SOFT : PALE} stroke={shut ? GREEN : CORAL} strokeWidth="4" strokeDasharray={shut ? undefined : "9 7"} />
        <text x="237" y="28" textAnchor="middle" fontSize="14" fontWeight="700" fill={INK}>Contrat</text>
        <rect x="170" y="40" width="134" height="34" rx="6" fill={WHITE} stroke={INK} strokeWidth="2" /><text x="237" y="62" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>rembourser()</text>
        <rect x="170" y="88" width="134" height="36" rx="6" fill={shut ? BRIGHT : CORAL} stroke={INK} strokeWidth="2" /><text x="237" y="111" textAnchor="middle" fontSize="13.5" fontWeight="700" fill={INK}>{shut ? "solde : 120" : "solde : 9000"}</text>
        <text x="4" y="82" fontSize="13" fontWeight="700" fill={INK2}>Tentative</text>
        <path d={`M6 106 H${shut ? 138 : 162}`} stroke={shut ? INK : CORAL} strokeWidth="5" strokeLinecap="round" />
        {shut ? <path d="M138 92 v28" stroke={GREEN} strokeWidth="7" strokeLinecap="round" /> : <path d="M152 97 l12 9 l-12 9" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <p><code>{t.code}</code></p>
      <div>
        <Check label="Champ privé (encapsulation)" checked={locks.champ} onChange={set("champ")} />
        <Check label="Classe finale (pas d’héritage)" checked={locks.fille} onChange={set("fille")} />
        <Check label="Données simples, validées à l’arrivée" checked={locks.octets} onChange={set("octets")} />
      </div>
      <Read title={shut ? (all ? "Les trois chemins passent par le contrôle." : "Arrêté.") : "Le contrôle est contourné."} tone={shut ? undefined : "bad"}>{shut ? t.shut : t.open}</Read>
    </Box>
  );
}
