import type { Metadata } from "next";
import { Ga4Fire } from "@/components/analytics/Ga4";
import { purchaseEvent } from "@/lib/analytics/ga4";
import { prisma } from "@/lib/db";
import { formatUsdCents } from "@/lib/pricing";
import { NOINDEX } from "@/lib/seo";

/** A confirmation step: kept out of search results (docs/AUDIT-SEO.md). */
export const metadata: Metadata = { title: "Merci pour votre inscription — CISSP Bootcamp", robots: NOINDEX };

export const dynamic = "force-dynamic";

/**
 * Stripe's return page. It never marks anything paid: the webhook does. If the
 * webhook has not landed yet, the page says so and refreshes.
 */
export default async function RegistrationThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; mobile?: string }>;
}) {
  const { ref, mobile } = await searchParams;
  const registration = ref
    ? await prisma.registration.findUnique({
        where: { reference: ref },
        include: { lead: { select: { firstName: true } }, cohort: { select: { name: true, program: true } } },
      })
    : null;

  const paid = registration?.status === "paid";

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-5 py-16">
      {!paid && <meta httpEquiv="refresh" content="5" />}
      <p className="text-sm font-semibold tracking-wide text-[var(--color-accent)] uppercase">
        {paid ? "C'est confirmé" : "Paiement en cours de confirmation"}
      </p>
      <h1 className="text-3xl font-bold text-balance">
        {paid
          ? `${registration?.lead.firstName}, votre place dans la ${registration?.cohort.name} est réservée.`
          : "Encore quelques secondes."}
      </h1>
      <p className="text-lg text-[var(--color-muted)]">
        {paid
          ? registration && registration.balanceUsd > 0
            ? `Votre premier versement est confirmé. Un e-mail avec votre reçu et le lien du second versement (${formatUsdCents(registration.balanceUsd)}, avant le premier jour) vient de partir.`
            : "Un e-mail de confirmation avec votre reçu vient de partir. Ben vous écrit avant le démarrage."
          : mobile
            ? "Confirmez le paiement sur votre téléphone (code USSD ou notification de l'opérateur). Cette page se met à jour toute seule ; vous recevrez aussi un e-mail."
            : "Nous attendons la confirmation de votre banque. Cette page se met à jour toute seule ; vous recevrez aussi un e-mail."}
      </p>
      {registration && <p className="text-sm text-[var(--color-muted)]">Référence : {registration.reference}</p>}
      {/* GA4 purchase: only once our database says paid (the webhook), never from the return itself. */}
      {paid && registration && (
        <Ga4Fire
          onceKey={`purchase:${registration.reference}`}
          event={purchaseEvent({ reference: registration.reference, amountUsdCents: registration.amountUsd - registration.balanceUsd, item: registration.cohort.name, brand: registration.cohort.program === "ia" ? "ia" : "cissp" })}
        />
      )}
    </main>
  );
}
