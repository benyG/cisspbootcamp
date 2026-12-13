import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { SlotPicker } from "@/components/booking/SlotPicker";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { describeBooking, familyOf, formatWhen, isIaKind, listSlots } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { iaPath } from "@/lib/ia-domain";

import { cancelIa, rescheduleIa } from "../actions";
import "../../landing.css";
import "../../entreprises/entreprises.css";
import "../rdv.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Votre échange · Bâtisseur IA", robots: { index: false, follow: false } };

/** After booking, and from every e-mail: the call, its link, and how to move or cancel it. */
export default async function IaCallBookedPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ annule?: string; deplacer?: string }> }) {
  const { token } = await params;
  const { annule, deplacer } = await searchParams;
  const booking = await prisma.booking.findUnique({ where: { rescheduleToken: token }, include: { lead: { select: { firstName: true } } } });
  if (!booking || !isIaKind(booking.kind)) notFound();
  const live = booking.status === "scheduled" && booking.startsAt > new Date() && annule !== "1";
  const listing = live && deplacer === "1" ? await listSlots(new Date(), familyOf(booking)).catch(() => null) : null;
  const here = iaPath(`/ia/rdv/${token}`);
  const what = describeBooking(booking);

  return (
    <div className="ial">
      <IaTopbar />
      <main className="ent rdv-ia">
        <section className="block">
          <div className="wrap" style={{ maxWidth: 760 }}>
            {!live ? (
              <div className="sec-head">
                <h2>{booking.status === "cancelled" || annule ? "Échange annulé." : "Cet échange est passé."}</h2>
                <p>Pour reprendre un créneau : <Link href={iaPath("/ia/rdv")} className="underline">réserver 10 minutes</Link>.</p>
              </div>
            ) : (
              <>
                <div className="sec-head">
                  <span className="label">C’est noté</span>
                  <h2>{`À bientôt, ${booking.lead.firstName}.`}</h2>
                  <p>{`${what.charAt(0).toUpperCase()}${what.slice(1)}, en visio. La confirmation et le lien sont aussi dans votre boîte e-mail.`}</p>
                </div>
                <div className="card">
                  <dl>
                    <dt>Quand</dt><dd>{formatWhen(booking.startsAt, booking.timezone)} ({booking.timezone})</dd>
                    {booking.meetUrl && <><dt>Visio</dt><dd><a href={booking.meetUrl}>{booking.meetUrl.replace(/^https:\/\//, "")}</a></dd></>}
                    {deplacer !== "1" && <><dt>Déplacer</dt><dd><Link href={`${here}?deplacer=1`}>Choisir un autre créneau</Link></dd></>}
                  </dl>
                </div>
                {listing && (listing.available ? (
                  <div className="picker" style={{ marginTop: 18 }}>
                    <SlotPicker
                      slots={listing.slots.map((s) => s.toISOString())}
                      coachTimeZone={listing.coachTimeZone}
                      submitLabel="Déplacer à ce créneau"
                      doneHref={here}
                      onBook={async ({ start, timezone }) => {
                        "use server";
                        return rescheduleIa({ rescheduleToken: token, start, timezone });
                      }}
                    />
                  </div>
                ) : <p className="ok">Le déplacement est momentanément indisponible.</p>)}
                <form
                  className="cancel"
                  action={async () => {
                    "use server";
                    await cancelIa(token);
                    redirect(`${here}?annule=1`);
                  }}
                >
                  <button type="submit">Annuler cet échange</button>
                </form>
              </>
            )}
          </div>
        </section>
      </main>
      <IaFooter />
    </div>
  );
}
