import { Ga4Fire } from "@/components/analytics/Ga4";
import { ga4Event } from "@/lib/analytics/ga4";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PracticeTestBox } from "@/components/examboot/PracticeTestBox";
import { formatWhen } from "@/lib/booking";
import { examBootEnabled } from "@/lib/examboot/client";
import { prisma } from "@/lib/db";
import { NOINDEX } from "@/lib/seo";

/** A confirmation step: kept out of search results (docs/AUDIT-SEO.md). */
export const metadata: Metadata = { title: "Rendez-vous confirmé — CISSP Bootcamp", robots: NOINDEX };

export const dynamic = "force-dynamic";

export default async function BookingConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const { t } = await searchParams;
  if (!t) notFound();

  const booking = await prisma.booking.findUnique({
    where: { rescheduleToken: t },
    include: { lead: { select: { firstName: true, _count: { select: { scannerResponses: true } } } }, serviceOrder: { select: { bookingToken: true } } },
  });
  if (!booking) notFound();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-5 py-16">
      <Ga4Fire onceKey={`booking:${booking.id}`} event={ga4Event("booking_done", { label: booking.kind })!} />
      <p className="text-sm font-semibold tracking-wide text-[var(--color-accent)] uppercase">{booking.kind === "consulting" ? "Séance de conseil réservée" : "C'est réservé"}</p>
      <h1 className="text-3xl font-bold text-balance">
        {booking.lead.firstName}, à {formatWhen(booking.startsAt, booking.timezone)}.
      </h1>
      <p className="text-lg text-[var(--color-muted)]">
        Heure de {booking.timezone}. L&apos;invitation et le lien vidéo arrivent par e-mail.
      </p>
      {booking.meetUrl && (
        <a href={booking.meetUrl} className="text-[var(--color-accent)] underline">
          Lien de la visio
        </a>
      )}
      <p className="text-sm text-[var(--color-muted)]">
        Un empêchement ? <Link href={`/rdv/${t}`} className="underline">Déplacer ou annuler</Link>.
      </p>
      {booking.serviceOrder && (
        <p className="text-sm text-[var(--color-muted)]">Vos autres séances : <Link href={`/conseil/rdv/${booking.serviceOrder.bookingToken}`} className="underline">votre page de réservation</Link>.</p>
      )}
      {booking.kind === "discovery" && examBootEnabled() && (
        <PracticeTestBox placement="rdv-confirme" bookingToken={t} title="Avant l’appel : 5 questions pour que Ben cale ses conseils" text="Dix minutes, cinq questions d’entraînement au niveau CISSP. Ben voit votre score et arrive à l’appel avec des conseils pour vous, pas des généralités." />
      )}
      {booking.kind === "discovery" && booking.lead._count.scannerResponses === 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 p-4">
          <p className="text-sm text-[var(--color-muted)]">Facultatif : votre rendez-vous est confirmé, sans rien de plus. Si vous avez une minute, l&apos;analyse de profil vous dit où vous en êtes pour le CISSP, et Ben l&apos;a sous les yeux pendant l&apos;appel.</p>
          <Link href="/scanner" className="mt-3 block rounded-lg border border-[var(--color-accent)] px-5 py-3 text-center font-semibold text-[var(--color-accent)]">
            Analyser mon profil (facultatif) →
          </Link>
        </div>
      )}
    </main>
  );
}
