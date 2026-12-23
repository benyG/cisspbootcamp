import type { Metadata } from "next";

import { Diagnostic } from "@/components/ia/Diagnostic";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { eyebrow, shell } from "@/components/landing/sections";
import { COUNTRIES } from "@/lib/scanner/questions";
import { shortDate } from "@/lib/ia-days";
import { openIaEntries } from "@/lib/ia-days-server";
import { iaPath } from "@/lib/ia-domain";
import { iaMeta } from "@/lib/seo";

const DESCRIPTION = "Six questions, trois minutes : ce que l’IA peut changer dans votre activité, votre travail ou les processus de votre entreprise, et ce que vous construiriez en formation.";

export const metadata: Metadata = iaMeta({ title: "Diagnostic IA gratuit · Bâtisseur IA", description: DESCRIPTION, path: iaPath("/ia/diagnostic"), shareTitle: "Que pouvez-vous bâtir avec l’IA ? · Bâtisseur IA" });

/** The diagnostic (Ben, 03/11; 08/11; 22/12: three profiles): rules only, result on screen and by e-mail. */
export default async function IaDiagnosticPage() {
  const next = (await openIaEntries().catch(() => []))[0];
  return (
    <>
      <IaTopbar />
      <main className={shell + " grid max-w-[640px] grid-cols-[minmax(0,1fr)] gap-5 pt-2 pb-16"}>
        <div className={eyebrow + " w-fit"}>Diagnostic gratuit · 3 min</div>
        <h1 className="display text-[clamp(1.9rem,4vw,3rem)] leading-[1.02] font-black tracking-[-.05em]">Que pouvez-vous bâtir avec l’IA ?</h1>
        <p className="-mt-2 text-ink-2">Six questions, pour votre entreprise, votre travail ou les processus de votre équipe. Voyez ce que vous gagneriez et ce que vous construiriez en formation.</p>
        <Diagnostic countries={COUNTRIES} nextDay={next ? shortDate(next.date) : null} />
      </main>
      <IaFooter />
    </>
  );
}
