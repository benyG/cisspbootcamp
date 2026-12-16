import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DiagnosisCard } from "@/components/ia/DiagnosisCard";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { btnGhost, btnPrimary, eyebrow, shell } from "@/components/landing/sections";
import { openIaEntries } from "@/lib/ia-days-server";
import { diagnosticByToken } from "@/lib/ia-diagnostic-server";
import { iaPath } from "@/lib/ia-domain";

export const metadata: Metadata = { title: "Votre diagnostic · Bâtisseur IA", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The diagnostic result, addressed by its token (never indexed). */
export default async function IaResultPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [diag, entries] = await Promise.all([diagnosticByToken(token), openIaEntries().catch(() => [])]);
  const hasEntries = entries.length > 0;
  if (!diag) notFound();
  const { result: d, lead } = diag;

  return (
    <>
      <IaTopbar />
      <main className={shell + " grid max-w-[720px] grid-cols-[minmax(0,1fr)] gap-5 pt-2 pb-16"}>
        <div className={eyebrow + " w-fit"}>Votre résultat</div>
        <h1 className="display text-[clamp(1.8rem,4vw,2.8rem)] leading-[1.04] font-black tracking-[-.05em]">
          {lead.firstName ? `${lead.firstName}, v` : "V"}oici où en est l’autonomie de votre {d.project ? "projet" : "entreprise"}.
        </h1>
        <DiagnosisCard d={d} />
        <div className="flex flex-wrap gap-2">
          {hasEntries ? (
            <Link href={iaPath(`/ia/inscription?t=${token}`)} className={btnPrimary}>Réserver ma place</Link>
          ) : (
            <Link href={iaPath("/ia#programme")} className={btnPrimary}>Voir le programme et le prix</Link>
          )}
          <Link href={iaPath(`/ia/rdv?motif=formation&d=${token}`)} className={btnGhost}>Échanger 10 minutes avec nous</Link>
          <Link href={iaPath("/ia/diagnostic")} className={btnGhost}>Refaire le diagnostic</Link>
        </div>
        <p className="text-[.85rem] text-muted">Ce résultat vous a aussi été envoyé par e-mail.{hasEntries ? "" : " Nous vous écrivons dès l’ouverture des inscriptions."}</p>
      </main>
      <IaFooter />
    </>
  );
}
