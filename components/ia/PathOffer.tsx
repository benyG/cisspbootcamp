import Link from "next/link";

import { IA_COURSES, type IaDiagnosis, type IaPersonalDiagnosis, firstGoal, hoursPerYear } from "@/lib/ia-diagnostic";
import { iaPath } from "@/lib/ia-domain";

/**
 * What follows a diagnostic, in the order Ben set (22/12): first the gain
 * the person is after, from their own answers; then how the formation
 * answers it; then the course that fits; the price only last, on the
 * formation's page, set against the time at stake. Never a price here.
 * The time at stake comes from the hours they declared, over 48 weeks: a
 * fact of their answers, not a promised saving.
 */
export function PathOffer({ d, nextDay, token }: { d: IaDiagnosis | IaPersonalDiagnosis; nextDay?: string | null; token?: string }) {
  const course = IA_COURSES[d.kind ?? "entreprise"];
  const first = firstGoal(d);
  const year = hoursPerYear(d.hoursPhrase);
  const book = iaPath(token ? `/ia/inscription?t=${token}` : "/ia/inscription");
  const talk = iaPath(`/ia/rdv?motif=formation${token ? `&d=${token}` : ""}`);
  return (
    <div className="grid gap-4 rounded-[22px] border border-line bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="grid gap-2">
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Ce que vous cherchez</p>
        <p className="text-[1.05rem] font-bold">{course.gain(first)}</p>
        {year && <p className="text-ink-2">Le temps en jeu : <b>{d.hoursPhrase} par semaine</b>, soit <b>{year} sur une année</b> de travail.</p>}
      </div>
      <div className="grid gap-2 border-t border-line pt-4">
        <p className="text-[.8rem] font-extrabold tracking-[.08em] text-accent uppercase">Le parcours qui vous correspond</p>
        <h2 className="display text-[1.35rem] leading-tight font-black">Formation Bâtisseur IA · {course.name}</h2>
        <p className="text-ink-2">{course.text}</p>
        <ul className="grid gap-1 text-[.95rem] text-ink-2">
          <li>Chaque piste ci-dessus est construite pendant la journée indiquée, sur votre cas.</li>
          <li>Sans savoir coder : vous décrivez le besoin en français et vérifiez le résultat.</li>
          <li>En direct le week-end, avec l’équipe pour vous débloquer, puis 30 jours de suivi.</li>
          {nextDay && <li><b>Prochain groupe : {nextDay}</b></li>}
        </ul>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={book} className="inline-flex items-center justify-center rounded-[14px] bg-ink px-5 py-3.5 text-center font-extrabold text-white">Réserver ma place</Link>
        <Link href={talk} className="inline-flex items-center justify-center rounded-[14px] border border-line bg-white px-5 py-3.5 text-center font-extrabold">Échanger 10 minutes</Link>
      </div>
      {year && <p className="text-[.9rem] text-muted">Le tarif dépend de votre pays. Mettez-le en regard des {year} par an en jeu : <Link href={iaPath("/ia#prix")} className="font-bold underline underline-offset-4">voir le tarif</Link>.</p>}
      {d.kind === "processus" && (
        <p className="text-[.9rem] text-muted">
          Vous préférez que notre équipe mette ces processus en place chez vous ? C’est notre service d’accompagnement, sur diagnostic et devis : <Link href={iaPath("/ia/entreprises")} className="font-bold underline underline-offset-4">Bâtisseur IA Entreprises</Link>.
        </p>
      )}
    </div>
  );
}
