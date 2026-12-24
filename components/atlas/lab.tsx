import { type Lab, labUrl } from "@/lib/atlas/labs";

const DOOR = { free: "Compte gratuit", learner: "Forfait Apprenant, payant", read: "Sans compte" };

/** The last stop of a notion, when an exercise fits it. The price and the language are said before the click. */
export function LabLink({ lab }: { lab: Lab }) {
  return (
    <aside className="at-lab" aria-label="Exercice sur CTFFactory">
      <h2>Pour aller techniquement plus loin&nbsp;:</h2>
      <a href={labUrl(lab)} rel="noopener" target="_blank">
        {/* eslint-disable-next-line @next/next/no-img-element -- a 6 KB drawing: nothing to resize */}
        <img src="/images/ctffactory-icon.svg" alt="" width={34} height={34} loading="lazy" />
        {lab.access === "read" ? "Lire la leçon sur CTFFactory" : "Générer un lab pratique sur CTFFactory"}<span className="sr-only"> (nouvel onglet)</span>
      </a>
      <p>{lab.does}. <small>{DOOR[lab.access]} · leçon en {lab.french ? "français" : "anglais"}</small></p>
    </aside>
  );
}
