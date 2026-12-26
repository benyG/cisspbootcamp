import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Crumbs } from "@/components/atlas/crumbs";
import { Deck } from "@/components/atlas/deck";
import { DEPARTMENTS, department, departmentPath, notionPath, notions, rooms } from "@/lib/atlas";
import { NOINDEX, cisspMeta } from "@/lib/seo";

type Params = Promise<{ departement: string }>;

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => DEPARTMENTS.filter((d) => d.open).map((d) => ({ departement: d.id }));

/** The same text as the notions, in another shape: useful to a reader, a duplicate to Google (NOINDEX). */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = department((await params).departement);
  return d ? { ...cisspMeta({ title: `Cartes de révision CISSP : domaine ${d.number}`, description: `Révisez le domaine ${d.number} du CISSP avec des cartes : ${d.name}.`, path: `${departmentPath(d.id)}/reviser` }), robots: NOINDEX } : {};
}

export default async function DeckPage({ params }: { params: Params }) {
  const d = department((await params).departement);
  if (!d?.open) notFound();
  const names = new Map(rooms(d.id).map((r) => [r.id, r.name]));
  return (
    <>
      <Crumbs path={[{ name: d.office, href: departmentPath(d.id) }, { name: "Réviser", href: `${departmentPath(d.id)}/reviser` }]} />
      <header className="at-head"><h1>Réviser le domaine {d.number} avec les cartes</h1><p>{d.name}. Essayez de répondre à voix haute avant de retourner la carte. Vous retrouverez ensuite l’essentiel et le lien vers la fiche.</p></header>
      <Deck cards={notions(d.id).map((n) => ({ id: n.id, room: names.get(n.room)!, front: n.front, name: n.name, short: n.short, keep: n.keep, href: notionPath(d.id, n.id) }))} />
    </>
  );
}
