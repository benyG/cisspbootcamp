import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { HideSwitch, Cover, PrintButton } from "@/components/atlas/controls";
import { Crumbs } from "@/components/atlas/crumbs";
import { DEPARTMENTS, department, departmentPath, notionPath, notions, rooms } from "@/lib/atlas";
import { NOINDEX, cisspMeta } from "@/lib/seo";

type Params = Promise<{ departement: string }>;

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => DEPARTMENTS.filter((d) => d.open).map((d) => ({ departement: d.id }));

/** The same text as the notions, in another shape: useful to a reader, a duplicate to Google (NOINDEX). */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = department((await params).departement);
  return d ? { ...cisspMeta({ title: `Pense-bête CISSP : domaine ${d.number}`, description: `L’essentiel du domaine ${d.number} du CISSP sur une fiche à imprimer : ${d.name}.`, path: `${departmentPath(d.id)}/pense-bete` }), robots: NOINDEX } : {};
}

export default async function SheetPage({ params }: { params: Params }) {
  const d = department((await params).departement);
  if (!d?.open) notFound();
  return (
    <>
      <Crumbs path={[{ name: d.office, href: departmentPath(d.id) }, { name: "Pense-bête", href: `${departmentPath(d.id)}/pense-bete` }]} />
      <header className="at-head"><h1>Pense-bête du domaine {d.number}</h1><p>{d.name}. Pour chaque notion, retrouvez l’idée à retenir et une idée reçue à repérer à l’examen.</p></header>
      <div className="at-tools"><HideSwitch /><PrintButton /></div>
      <div className="at-sheet">
        {rooms(d.id).map((r) => (
          <section key={r.id}><h2>{r.question}</h2>
            <dl>{notions(d.id).filter((n) => n.room === r.id).map((n) => (
              <div key={n.id}><dt><Link href={notionPath(d.id, n.id)}>{n.name}</Link></dt><dd><Cover label="Voir">{n.short}</Cover></dd><dd className="at-sheet-trap"><b>Faux :</b> {n.trap.belief}</dd></div>
            ))}</dl>
          </section>
        ))}
      </div>
    </>
  );
}
