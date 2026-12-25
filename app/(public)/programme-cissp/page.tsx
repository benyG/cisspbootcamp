import type { Metadata } from "next";
import Link from "next/link";

import { Walker, Figure, OfficeScene, Roof } from "@/components/atlas/art";
import { Building } from "@/components/atlas/building";
import { Crumbs } from "@/components/atlas/crumbs";
import { People } from "@/components/atlas/people";
import { PlanChange } from "@/components/atlas/plan-change";
import { ATLAS_PATH, COMPANY, DEPARTMENTS, JOURNEYS, OUTLINE_DATE, OUTLINE_SOURCE, STAKEHOLDERS, byNumber, department, departmentPath, journeyPath, notions, outline } from "@/lib/atlas";
import { cisspMeta } from "@/lib/seo";

export const metadata: Metadata = cisspMeta({
  title: "Le programme CISSP en schéma : les 8 domaines illustrés",
  description: "Les 8 domaines du CISSP dessinés comme une entreprise : entrez dans un bureau, ouvrez une notion, révisez. En français, gratuit, sans compte.",
  path: ATLAS_PATH,
  shareTitle: "Comprendre la cybersécurité : les 8 domaines du CISSP, mis en scène",
});

export const revalidate = 3600;

const percent = (n: number) => `${String(n).replace(".", ",")} %`;

export default function AtlasPage() {
  const offices = DEPARTMENTS.map(({ id, number, name, office, weight, links, open }) => ({ id, number, name, office, weight, links, open, href: departmentPath(id), scene: <OfficeScene id={id} />, notions: notions(id).map((n) => n.id) }));
  const people = STAKEHOLDERS.map((s) => ({ ...s, figure: <Figure id={s.id} />, offices: s.departments.map((d) => ({ href: departmentPath(d), label: department(d)!.office })) }));
  return (
    <>
      <Crumbs path={[]} />
      <header className="at-head">
        <h1>Comprendre la cybersécurité&nbsp;: <span>Les 8 domaines du CISSP, mis en scène.</span></h1>
        <p>Vous voilà à la {COMPANY}. Derrière chaque porte, une équipe, des décisions à prendre et un domaine du CISSP à découvrir. Chaque bureau est un domaine du CISSP. <b>Choisissez un bureau et laissez les animations vous montrer comment tout ça fonctionne.</b></p>
        <PlanChange date={OUTLINE_DATE} title={`Le plan du ${OUTLINE_DATE}, déjà en place ici`}>
          <p className="at-intro">ISC2 change son plan d’examen le {OUTLINE_DATE}. Ces pages le suivent déjà. Les huit domaines restent, avec leurs numéros. Les poids bougent, et des sujets sont nommés pour la première fois.</p>
          <table className="at-change">
            <thead><tr><th scope="col">Domaine</th><th scope="col">Avant</th><th scope="col">Dès le {OUTLINE_DATE}</th><th scope="col">Ce qui s’ajoute</th></tr></thead>
            <tbody>{byNumber().map((d) => { const added = outline(d.id).flatMap((o) => o.lines).filter((l) => l.tag); return (
              <tr key={d.id}><th scope="row"><Link href={departmentPath(d.id)}>{d.number}. {d.name}</Link></th><td data-col="Avant">{percent(d.weightBefore)}</td><td data-col={`Dès le ${OUTLINE_DATE}`} data-up={d.weight > d.weightBefore || undefined}>{percent(d.weight)}</td>
                <td data-col="Ce qui s’ajoute"><ul>{added.map((l) => <li key={l.text}><Link href={l.notions[0].href}>{l.text}</Link>{l.tag === "moved" && <small> (vient d’un autre domaine)</small>}</li>)}</ul></td></tr>
            ); })}</tbody>
          </table>
          <div className="at-notes">
            <p><b>L’intelligence artificielle n’est pas une nouveauté.</b> Le plan précédent la citait déjà, dans la sensibilisation et dans les outils de détection. Le nouveau nomme en plus son éthique, et les attaques qui la visent ou qui s’en servent.</p>
            <p><b>Vous passez l’examen avant le {OUTLINE_DATE} ?</b> Ces pages vous servent aussi : presque rien n’a été retiré. Pour répartir votre temps, prenez les poids de la colonne « Avant ».</p>
          </div>
          <p className="at-source">Source : <a href={OUTLINE_SOURCE} rel="noopener" target="_blank">plans d’examen publiés par ISC2</a>, comparés ligne par ligne le 24 décembre 2026. Les textes de ces pages sont les nôtres.</p>
        </PlanChange>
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
    </>
  );
}
