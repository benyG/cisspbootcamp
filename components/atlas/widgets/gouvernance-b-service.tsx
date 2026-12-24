"use client";

import { useState } from "react";

import { Bars, Box, Choice, Read, Slider } from "./kit";

const minutes = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: v < 1 ? 4 : v < 100 ? 2 : 1 });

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

export function Neufs() {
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
