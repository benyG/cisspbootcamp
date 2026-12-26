import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { RoomScene } from "@/components/atlas/art";
import { Cover, HideSwitch, MarkButtons, Quiz } from "@/components/atlas/controls";
import { Crumbs } from "@/components/atlas/crumbs";
import { DetailsView } from "@/components/atlas/details";
import { DiagramView } from "@/components/atlas/diagrams";
import { IllustrationView } from "@/components/atlas/illustration";
import { LabLink } from "@/components/atlas/lab";
import { SharePage } from "@/components/atlas/share-page";
import { DEPARTMENTS, LABS, department, departmentPath, neighbour, notion, notionPath, notions, rooms } from "@/lib/atlas";
import { shareImage } from "@/lib/atlas/share";
import { TITLE_MAX, cisspMeta } from "@/lib/seo";

type Params = Promise<{ departement: string; notion: string }>;

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => DEPARTMENTS.flatMap((d) => notions(d.id).map((n) => ({ departement: d.id, notion: n.id })));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { departement, notion: id } = await params;
  const n = notion(departement, id);
  if (!n) return {};
  const long = `${n.name} : l’essentiel pour le CISSP`;
  return cisspMeta({ title: long.length <= TITLE_MAX ? long : n.name, description: n.short, path: notionPath(departement, id), image: shareImage(`${departement}/${id}`) });
}

const HOW: Record<string, string> = { exchange: "L’échange, étape par étape", flow: "Le déroulement", compare: "La comparaison", crossover: "Réglez le lecteur", matrix: "Le tableau des droits", decision: "Essayez vous-même" };

const SHOW = { stage: "Comment ça se passe", factors: "Essayez vous-même", strength: "Combien de temps pour le deviner ?" };

export default async function NotionPage({ params }: { params: Params }) {
  const { departement, notion: id } = await params;
  const d = department(departement), n = notion(departement, id);
  if (!d || !n) notFound();
  const list = notions(d.id), at = list.indexOf(n), before = list[at - 1], after = list[at + 1];
  const lab = LABS[`${d.id}/${n.id}`];
  const room = rooms(d.id).find((r) => r.id === n.room)!;
  return (
    <article>
      <Crumbs path={[{ name: d.office, href: departmentPath(d.id) }, { name: n.name, href: notionPath(d.id, n.id) }]} />
      <header className="at-door at-notion-head">
        <div>
          <p className="at-kicker">Objectif {n.objective} · {room.name}</p>
          <h1>{n.name}</h1>
          {n.en !== n.name && <p className="at-domain"><span lang="en">{n.en}</span></p>}
          <p className="at-mission"><Cover>{n.short}</Cover></p>
        </div>
        <figure className="at-door-view"><RoomScene id={room.id} /><figcaption><b>Dans l’immeuble.</b> {n.scene}</figcaption></figure>
      </header>
      <div className="at-tools"><HideSwitch /><MarkButtons id={n.id} /></div>
      <SharePage page={`${d.id}/${n.id}`} />

      {n.illustration && <section className="at-block at-how"><h2>{n.illustration.kind === "widget" ? n.illustration.title : SHOW[n.illustration.kind]}</h2><IllustrationView illustration={n.illustration} /></section>}
      <section className="at-block at-how"><h2>{HOW[n.diagram.kind]}</h2><DiagramView diagram={n.diagram} base={departmentPath(d.id)} /></section>

      <DetailsView {...n.details} />

      <div className="at-three">
        <section className="at-keep"><h2>À retenir</h2><ul>{n.keep.map((k) => <li key={k}><Cover label="Voir">{k}</Cover></li>)}</ul></section>
        <section className="at-trap"><h2>Le piège</h2><p className="at-belief">«&nbsp;{n.trap.belief}&nbsp;»</p><p><Cover label="Pourquoi est-ce faux&nbsp;?">{n.trap.truth}</Cover></p></section>
        <section className="at-reflex"><h2>Le réflexe d’examen</h2><p><Cover>{n.reflex}</Cover></p></section>
      </div>

      <section className="at-block"><h2>À vous de décider</h2><Quiz {...n.question} /></section>

      <section className="at-block">
        <h2>Les notions voisines</h2>
        <ul className="at-links">{n.links.map((l) => { const next = neighbour(d.id, l.to); return next && <li key={l.to}><Link href={next.href}>{next.notion.name}</Link>{next.department && <small>{next.department.office}</small>}<p>{l.why}</p></li>; })}</ul>
      </section>

      {lab && <LabLink lab={lab} />}

      <nav className="at-next" aria-label="Notions précédente et suivante">
        {before ? <Link href={notionPath(d.id, before.id)}><small>Avant</small>{before.name}</Link> : <span />}
        {after ? <Link href={notionPath(d.id, after.id)}><small>Ensuite</small>{after.name}</Link> : <Link href={`${departmentPath(d.id)}/reviser`}><small>Ensuite</small>Réviser l’étage</Link>}
      </nav>
    </article>
  );
}
