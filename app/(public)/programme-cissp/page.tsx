import type { Metadata } from "next";
import Link from "next/link";

import { Walker, Figure, OfficeScene, Roof } from "@/components/atlas/art";
import { Building } from "@/components/atlas/building";
import { ByOutline, OutlineSwitch } from "@/components/atlas/controls";
import { Crumbs } from "@/components/atlas/crumbs";
import { People } from "@/components/atlas/people";
import { ATLAS_PATH, COMPANY, DEPARTMENTS, JOURNEYS, OUTLINE_SOURCE, STAKEHOLDERS, byNumber, department, departmentPath, journeyPath, notions } from "@/lib/atlas";
import { NOINDEX, cisspMeta } from "@/lib/seo";

/** Hidden from search engines until the eight departments are written. */
export const metadata: Metadata = {
  ...cisspMeta({
    title: "Le programme CISSP en schéma : les 8 domaines illustrés",
    description: "Les 8 domaines du CISSP dessinés comme une entreprise : entrez dans un bureau, ouvrez une notion, révisez. En français, gratuit, sans compte.",
    path: ATLAS_PATH,
    shareTitle: "Le CISSP, vu comme une entreprise",
  }),
  robots: NOINDEX,
};

export const revalidate = 3600;

export default function AtlasPage() {
  const offices = DEPARTMENTS.map(({ id, number, name, office, weights, links, open }) => ({ id, number, name, office, weights, links, open, href: departmentPath(id), scene: <OfficeScene id={id} />, notions: notions(id).map((n) => n.id) }));
  const people = STAKEHOLDERS.map((s) => ({ ...s, figure: <Figure id={s.id} />, offices: s.departments.map((d) => ({ href: departmentPath(d), label: department(d)!.office })) }));
  return (
    <>
      <Crumbs path={[]} />
      <header className="at-head">
        <h1>Le CISSP, vu comme une entreprise</h1>
        <p>Huit domaines, huit bureaux, un seul immeuble. Voici la {COMPANY}, une mutuelle de santé inventée. <b>Entrez dans un bureau.</b></p>
        <OutlineSwitch />
      </header>

      <Building offices={offices} roof={<Roof name={COMPANY} />} lift={<Walker who="awa" />} />

      <section className="at-block" id="qui-est-qui">
        <h2>Qui décide, qui applique, qui répond ?</h2>
        <p className="at-intro">L’examen teste rarement un réglage. Il demande surtout qui doit agir, et dans quel ordre.</p>
        <People people={people} />
      </section>

      <section className="at-block">
        <h2>Suivre une histoire</h2>
        {JOURNEYS.map((j) => (
          <Link key={j.id} href={journeyPath(j.id)} className="at-story"><Walker who={j.who} /><span><strong>{j.name}</strong><small>{j.intro}</small></span><em>{j.steps.length} étapes</em></Link>
        ))}
      </section>

      <section className="at-block">
        <h2>Ce qui change le 15 avril 2027</h2>
        <p className="at-intro">Les huit domaines et leur numérotation restent. Les poids bougent, et des mentions s’ajoutent.</p>
        <table className="at-change">
          <thead><tr><th scope="col">Domaine</th><th scope="col">Avant</th><th scope="col">Après</th><th scope="col">Mentions ajoutées</th></tr></thead>
          <tbody>{byNumber().map((d) => { const up = d.weights["2027"] - d.weights["2024"]; return (
            <tr key={d.id}><th scope="row"><Link href={departmentPath(d.id)}>{d.number}. {d.name}</Link></th><td data-col="Avant">{d.weights["2024"]} %</td><td data-col="Après" data-up={up > 0 || undefined}>{String(d.weights["2027"]).replace(".", ",")} %</td><td data-col="Ajouts">{d.added2027.join(" · ") || "Rien de notable"}</td></tr>
          ); })}</tbody>
        </table>
        <p className="at-source"><ByOutline before="Vous passez l’examen avant le 15 avril 2027 : c’est la colonne « Avant » qui compte." after="Vous passez l’examen à partir du 15 avril 2027 : c’est la colonne « Après » qui compte." /> Source : <a href={OUTLINE_SOURCE} rel="noopener" target="_blank">plans d’examen publiés par ISC2</a>, comparés le 23 décembre 2026.</p>
      </section>
    </>
  );
}
