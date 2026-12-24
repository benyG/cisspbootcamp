import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Walker } from "@/components/atlas/art";
import { Crumbs } from "@/components/atlas/crumbs";
import { JourneyView } from "@/components/atlas/journey";
import { DEPARTMENTS, JOURNEYS, department, journey, journeyPath, notion, notionHome, notionPath } from "@/lib/atlas";
import { NOINDEX, cisspMeta } from "@/lib/seo";

type Params = Promise<{ parcours: string }>;

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => JOURNEYS.map((j) => ({ parcours: j.id }));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const j = journey((await params).parcours);
  return j ? { ...cisspMeta({ title: j.name, description: `${j.intro} Une histoire pour relier les domaines du CISSP.`, path: journeyPath(j.id) }), robots: NOINDEX } : {};
}

export default async function JourneyPage({ params }: { params: Params }) {
  const j = journey((await params).parcours);
  if (!j) notFound();
  const steps = j.steps.map((s) => {
    const d = department(s.department)!;
    return { ...s, office: d.office, domain: d.name, notions: s.notions.map((id) => { const home = notionHome(id)!; return { href: notionPath(home, id), label: notion(home, id)!.name }; }) };
  });
  return (
    <>
      <Crumbs path={[{ name: "Histoire", href: journeyPath(j.id) }]} />
      <header className="at-head"><h1>{j.name}</h1><p>{j.intro}</p></header>
      <JourneyView steps={steps} plan={DEPARTMENTS.map(({ id, number, office }) => ({ id, number, office }))} walker={<Walker who={j.who} />} lesson={j.lesson} />
    </>
  );
}
