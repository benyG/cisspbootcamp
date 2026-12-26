import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OfficeScene, RoomScene } from "@/components/atlas/art";
import { MarkDot, Progress } from "@/components/atlas/controls";
import { Crumbs } from "@/components/atlas/crumbs";
import { SharePage } from "@/components/atlas/share-page";
import { DomainTest } from "@/components/examboot/DomainTest";
import { ATLAS_PATH, DEPARTMENTS, JOURNEYS, department, departmentPath, journeyPath, notionPath, notions, outline, rooms } from "@/lib/atlas";
import { shareImage } from "@/lib/atlas/share";
import { examBootEnabled } from "@/lib/examboot/client";
import { cisspMeta } from "@/lib/seo";

type Params = Promise<{ departement: string }>;

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => DEPARTMENTS.map((d) => ({ departement: d.id }));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = department((await params).departement);
  if (!d) return {};
  return cisspMeta({ title: `Domaine ${d.number} du CISSP : ${d.name}`, description: `${d.mission} Les objectifs du domaine ${d.number} du CISSP, expliqués en français.`.slice(0, 160), path: departmentPath(d.id), image: shareImage(d.id) });
}

/** The abbreviation the exam uses, when the English term gives one. */
const sigle = (en: string) => /\(([A-Za-z0-9+/]{2,8})\)/.exec(en)?.[1];
const percent = (n: number) => `${String(n).replace(".", ",")} %`;

export default async function DepartmentPage({ params }: { params: Params }) {
  const d = department((await params).departement);
  if (!d) notFound();
  const list = notions(d.id);
  const stories = JOURNEYS.filter((j) => j.steps.some((s) => s.department === d.id));
  const ask = examBootEnabled() && <DomainTest domain={d.number} />;
  return (
    <>
      <Crumbs path={[{ name: d.office, href: departmentPath(d.id) }]} />
      <header className="at-door">
        <div>
          <p className="at-kicker">Domaine {d.number} · {percent(d.weight)} de l’examen</p>
          <h1>{d.office}</h1>
          <p className="at-domain">{d.name}<span lang="en">{d.en}</span></p>
          <p className="at-mission">{d.mission}</p>
          <p className="at-lead">Votre interlocuteur · {d.lead}</p>
        </div>
        <div className="at-door-view"><OfficeScene id={d.id} /></div>
      </header>

      {d.open ? (
        <>
          <div className="at-tools">
            <Progress ids={list.map((n) => n.id)} />
            <Link href={`${departmentPath(d.id)}/reviser`} className="at-tool at-strong">Réviser avec les cartes</Link>
            <Link href={`${departmentPath(d.id)}/pense-bete`} className="at-tool">Pense-bête à imprimer</Link>
            {ask}
          </div>
          <SharePage page={d.id} />
          <h2 className="at-plan-title">Choisissez une salle à explorer</h2>
          <ol className="at-plan">
            {rooms(d.id).map((r, i) => (
              <li key={r.id} id={r.id}>
                <RoomScene id={r.id} />
                <div className="at-room">
                  <p className="at-kicker">{i + 1}. {r.name}</p><h3>{r.question}</h3><p>{r.intro}</p>
                  <ul>{list.filter((n) => n.room === r.id).map((n) => <li key={n.id}><Link href={notionPath(d.id, n.id)}><MarkDot id={n.id} /><span>{n.name}</span>{sigle(n.en) && <small>{sigle(n.en)}</small>}</Link></li>)}</ul>
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : <p className="at-soon">Ce bureau est encore fermé. Voici déjà ce qu’on y traite et ce qu’il doit aux autres.</p>}
      {!d.open && ask && <div className="at-tools">{ask}</div>}

      <div className="at-two">
        <section className="at-block">
          <h2>Au programme officiel</h2>
          <p className="at-intro">Cherchez un objectif du plan d’examen du 15 avril 2027. Chaque ligne vous indique quelles fiches lire pour le comprendre.</p>
          <div className="at-goals">{outline(d.id).map((o) => (
            <details key={o.code} id={`objectif-${o.code.replace(".", "-")}`}>
              <summary><b>{o.code}</b><span>{o.text}</span></summary>
              <ul>{o.lines.map((l) => (
                <li key={l.text}><span>{l.text}{l.tag && <em>{l.tag === "new" ? "nouveau" : "change de domaine"}</em>}</span>{l.notions.map((n) => <Link key={n.href} href={n.href}>{n.name}</Link>)}</li>
              ))}</ul>
            </details>
          ))}</div>
          <p className="at-source">« Nouveau » : le plan précédent ne le nommait pas ici. <Link href={`${ATLAS_PATH}#plan-2027`}>Tout ce qui change</Link></p>
        </section>
        <section className="at-block">
          <h2>Ce bureau et les autres</h2>
          <ul className="at-links">{d.links.map((l) => <li key={l.to}><Link href={departmentPath(l.to)}>{department(l.to)!.office}</Link><p>{l.why}</p></li>)}</ul>
          {stories.map((j) => <p key={j.id} className="at-go">Vu dans l’histoire : <Link href={journeyPath(j.id)}>{j.name}</Link></p>)}
        </section>
      </div>
    </>
  );
}
