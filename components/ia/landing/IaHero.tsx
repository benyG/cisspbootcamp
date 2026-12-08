import { CalendarDays, Code2, TrendingUp, Users } from "lucide-react";
import Link from "next/link";

import { AutopilotConsole } from "@/components/ia/landing/AutopilotConsole";
import { IA_COMPANY, IA_HERO_PHOTO } from "@/lib/ia-brand";

/**
 * The Bâtisseur IA hero (Ben, 30/11: as close as possible to his visual):
 * the headline, one sentence, four facts with their icons, the booking
 * button; on the right the autopilot card over a photo. Every figure comes
 * from the program (days, capacity) or from what the offer already says
 * (5 h days, 30 days of follow-up); no « most requested » badge, which
 * nothing could back up.
 */
export function IaHero({ days, capacity, book, bookLabel, next, diagnostic }: { days: number; capacity: number; book: string; bookLabel: string; next: { day: string; left: number; capacity: number } | null; diagnostic: string }) {
  const facts = [
    { Icon: CalendarDays, text: <span><b>{days}</b> journées de 5 h</span> },
    { Icon: Users, text: <span><b>{capacity}</b> places par groupe</span> },
    { Icon: TrendingUp, text: <span><b>30 jours</b> de suivi</span> },
    { Icon: Code2, text: <span>Sans <b>savoir coder</b></span> },
  ];
  return (
    <div className="hero">
      <div className={"wrap hero-grid" + (IA_HERO_PHOTO ? " with-photo" : "")}>
        <div>
          <div className="kicker"><span>Formation intensive</span><span>en direct</span><span>en français</span></div>
          <h1>Apprenez à bâtir une entreprise <em>autonome</em> avec l’IA.</h1>
          <p className="lede">Ne vous contentez plus d’utiliser l’IA. <b>Apprenez à construire avec elle.</b> Concevez vos propres agents IA, automatisez vos processus métiers et développez un système intelligent adapté à votre activité ou à votre projet. Une formation pratique {IA_COMPANY}, en direct le week-end.</p>
          <ul className="facts">
            {facts.map(({ Icon, text }, i) => <li key={i}><Icon className="fact-icon" aria-hidden />{text}</li>)}
          </ul>
          <div className="hero-cta" id="reserver">
            <Link className="btn btn-go btn-big" href={book}>{bookLabel} →</Link>
            {next && <span className="next-group">Prochain groupe : {next.day} · <b>{next.left} place{next.left > 1 ? "s" : ""} sur {next.capacity}</b></span>}
            <p className="soft">Vous hésitez encore ? <Link href={diagnostic}>Évaluez le potentiel d’automatisation de votre activité ou projet</Link> en 3 minutes.</p>
          </div>
        </div>
        <div className={"hero-visual" + (IA_HERO_PHOTO ? " has-photo" : "")}>
          {IA_HERO_PHOTO && (
            // A decorative picture of a fictional person: never presented as a participant or a testimonial.
            // eslint-disable-next-line @next/next/no-img-element
            <img className="hero-photo" src={IA_HERO_PHOTO.src} srcSet={`${IA_HERO_PHOTO.small} 720w, ${IA_HERO_PHOTO.src} 1200w`} sizes="(min-width: 980px) 50vw, 100vw" alt="" width={IA_HERO_PHOTO.width} height={IA_HERO_PHOTO.height} fetchPriority="high" />
          )}
          <AutopilotConsole />
        </div>
      </div>
    </div>
  );
}
