import type { Metadata } from "next";
import Link from "next/link";

import { SlotPicker } from "@/components/booking/SlotPicker";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { IA_CALL_MINUTES, IA_MOTIVES, type IaMotive, listSlots } from "@/lib/booking";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { iaPath } from "@/lib/ia-domain";
import { NOINDEX, iaMeta } from "@/lib/seo";

import { bookIaDirect, bookIaWithDiagnostic } from "./actions";
import "../landing.css";
import "../entreprises/entreprises.css";
import "./rdv.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...iaMeta({ title: "Un échange de 10 minutes · Bâtisseur IA", description: "Dix minutes en visio avec l’équipe Bâtisseur IA : ce que la formation vous apprendra pour votre activité ou votre travail, ou ce que notre équipe peut mettre en place dans votre entreprise.", path: iaPath("/ia/rdv") }), robots: NOINDEX };

const HINT: Record<IaMotive, string> = { entreprise: "comprendre ce que l’IA peut prendre en charge", formation: "savoir ce que j’y apprendrai" };

/**
 * The Bâtisseur IA call (Ben, 13/12/2026): one choice, then the slots of
 * the discovery windows, in the visitor's time zone. From the diagnostic
 * (?d=token) the person is known and the reason is the training by default.
 */
export default async function IaCallPage({ searchParams }: { searchParams: Promise<{ d?: string; motif?: string }> }) {
  const { d, motif } = await searchParams;
  const diag = d && /^[A-Za-z0-9_-]{10,64}$/.test(d) ? await prisma.iaDiagnostic.findUnique({ where: { token: d }, select: { token: true, lead: { select: { firstName: true } } } }).catch(() => null) : null;
  const motive: IaMotive | null = motif === "entreprise" || motif === "formation" ? motif : null;
  const listing = motive ? await listSlots().catch(() => null) : null;
  const link = (m: IaMotive) => `${iaPath("/ia/rdv")}?motif=${m}${diag ? `&d=${diag.token}` : ""}`;
  const token = diag?.token;

  return (
    <div className="ial">
      <IaTopbar />
      <main className="ent rdv-ia">
        <section className="block">
          <div className="wrap" style={{ maxWidth: 760 }}>
            <div className="sec-head">
              <span className="label">{IA_CALL_MINUTES} minutes · visio · gratuit</span>
              <h2>{diag ? `${diag.lead.firstName}, parlons-en ${IA_CALL_MINUTES} minutes.` : `Un échange de ${IA_CALL_MINUTES} minutes.`}</h2>
              <p>Vous parlez à l’équipe Bâtisseur IA. Les horaires sont affichés à votre heure locale.</p>
            </div>
            <p style={{ fontWeight: 700, margin: "6px 0 0" }}>Vous venez pour…</p>
            <nav className="motives" aria-label="Motif de l’échange">
              {(Object.keys(IA_MOTIVES) as IaMotive[]).map((m) => (
                <Link key={m} href={link(m)} className="motive" aria-current={motive === m ? "true" : undefined}>
                  <b>{IA_MOTIVES[m]}</b>
                  <span>{HINT[m]}</span>
                </Link>
              ))}
            </nav>
            {motive &&
              (listing && listing.available ? (
                <div className="picker">
                  <SlotPicker
                    slots={listing.slots.map((s) => s.toISOString())}
                    coachTimeZone={listing.coachTimeZone}
                    askContact={!token}
                    askNote="Qu’aimeriez-vous savoir ? (facultatif)"
                    consentLabel={
                      <>
                        J’accepte que l’équipe Bâtisseur IA utilise ces informations pour organiser cet échange et me recontacter à ce sujet.{" "}
                        <a href={`${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/confidentialite`} className="underline" target="_blank" rel="noreferrer">Politique de confidentialité</a>
                      </>
                    }
                    submitLabel={`Réserver mes ${IA_CALL_MINUTES} minutes`}
                    emptyMessage="Aucun créneau libre dans les 14 prochains jours. Réessayez dans quelques jours."
                    doneHref={iaPath("/ia/rdv/{token}")}
                    onBook={async ({ start, timezone, contact }) => {
                      "use server";
                      if (token) return bookIaWithDiagnostic({ token, motive, note: contact?.note, start, timezone });
                      return bookIaDirect({ motive, note: contact?.note, firstName: contact?.firstName ?? "", lastName: contact?.lastName ?? "", email: contact?.email ?? "", consent: contact?.consent as true, start, timezone });
                    }}
                  />
                </div>
              ) : (
                <p className="ok">L’agenda est momentanément fermé. Réessayez un peu plus tard.</p>
              ))}
          </div>
        </section>
      </main>
      <IaFooter />
    </div>
  );
}
