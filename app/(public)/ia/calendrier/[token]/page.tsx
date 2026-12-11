import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "next/link";

import { BriefForm } from "@/components/ia/BriefForm";
import { Planner } from "@/components/ia/Planner";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { eyebrow, shell } from "@/components/landing/sections";
import { storedBrief } from "@/lib/ia-brief-schema";
import { canDownloadIaSkills, planByToken } from "@/lib/ia-plan-server";
import { iaPath } from "@/lib/ia-domain";
import manifest from "@/training/ia-v2/skills-manifest.json";
import { IA_JOURNEES, JOURNEES } from "@/lib/ia-days";

export const metadata: Metadata = { title: "Mon calendrier · Bâtisseur IA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** A participant's calendar (Ben, 03/11): J1 comes with the entry; J2 to J6 are picked here, in order. */
export default async function IaCalendarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await planByToken(token);
  if (!data) notFound();
  const done = [1, 2, 3, 4, 5, 6].every((n) => data.held[n]);
  const showSkills = await canDownloadIaSkills(token);

  return (
    <>
      <IaTopbar />
      <main className={shell + " grid max-w-[640px] grid-cols-[minmax(0,1fr)] gap-4 pt-2 pb-16"}>
        <div className={eyebrow + " w-fit"}>Mon calendrier</div>
        <h1 className="display text-[clamp(1.8rem,4vw,2.6rem)] leading-[1.04] font-black tracking-[-.05em]">{done ? `${data.plan.lead.firstName}, vos ${IA_JOURNEES} journées sont réservées.` : `${data.plan.lead.firstName}, choisissez vos journées.`}</h1>
        <p className="-mt-1 text-ink-2">Chaque samedi ou dimanche ouvert porte une journée. Prenez la prochaine J2, puis J3, et ainsi de suite jusqu’à la J6, dans l’ordre. Les heures s’affichent dans votre fuseau.</p>
        <section className="rounded-[18px] border border-ink bg-white p-4">
          <h2 className="font-extrabold">Avant la J1</h2>
          <p className="mt-1 text-[.92rem] text-ink-2">Deux ou trois jours avant, préparez un objectif, un processus et des documents de test. <Link href={iaPath("/ia/guide")} className="font-bold underline underline-offset-4">Le guide de préparation →</Link></p>
        </section>
        <BriefForm token={token} initial={storedBrief(data.plan.brief)} savedAt={data.plan.briefAt?.toISOString() ?? null} />
        {showSkills && (
          <section aria-labelledby="ia-skills-title" className="grid gap-3 rounded-[18px] border border-ink bg-white p-4">
            <h2 id="ia-skills-title" className="font-extrabold">Skills des ateliers J2 à J6</h2>
            <p className="text-[.92rem] text-ink-2">Téléchargez le ZIP de la journée et importez-le dans la rubrique Skills de votre environnement IA, si elle est disponible. Sinon, décompressez l’archive, ouvrez SKILL.md et joignez les références demandées. Conservez les dossiers et fichiers JSON de chaque journée pour la suivante.</p>
            <ul className="grid gap-3">
              {manifest.map((skill) => (
                <li key={skill.day}>
                  <a href={iaPath(`/ia/calendrier/${token}/skill/${skill.day}`)} className="font-bold underline underline-offset-4">
                    Télécharger la skill J{skill.day} · {JOURNEES[skill.day - 1]?.title}
                  </a>
                  <div className="text-sm text-ink-2">Version pilote {skill.version} · ZIP</div>
                  <details className="text-sm text-ink-2">
                    <summary>Empreinte SHA-256</summary>
                    <code className="break-all">{skill.sha256}</code>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="mt-2 text-[1.1rem] font-extrabold">Mes journées</h2>
        <Planner token={token} days={data.days} held={data.held} heldStarts={Object.fromEntries(data.seats.map((seat) => [seat.day.date, seat.day.start]))} nowIso={new Date().toISOString()} />
      </main>
      <IaFooter />
    </>
  );
}
