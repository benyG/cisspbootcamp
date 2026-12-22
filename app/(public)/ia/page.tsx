import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import type { Metadata } from "next";
import Link from "next/link";

import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { BuildScrubber } from "@/components/ia/landing/BuildScrubber";
import { Dock } from "@/components/ia/landing/Dock";
import { IaQuote } from "@/components/ia/landing/IaQuote";
import { IaHero } from "@/components/ia/landing/IaHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { IA_DEFAULT_CAPACITY, IA_DEFAULT_START, IA_ZONE, JOURNEES, journeeSlot, shortDate } from "@/lib/ia-days";
import { openIaEntries } from "@/lib/ia-days-server";
import { IA_COMPANY } from "@/lib/ia-brand";
import { iaDomain, iaOrigin, iaPath } from "@/lib/ia-domain";
import { AUTONOMY_LEVELS, DAY_DEMO, DAY_PLAN, GARTNER, IA_FAQ, SITE_RUNS } from "@/lib/ia-landing";
import { PROGRAMS } from "@/lib/programs";
import { loadRates } from "@/lib/registration";
import { IA_SITE, courseLd, faqLd, iaMeta, organizationLd } from "@/lib/seo";

import "./landing.css";
import "./formation-commercial.css";

const TITLE = "Formation IA en français : construisez et pilotez un système IA";
const SHARE_TITLE = "Bâtisseur IA : construisez et pilotez un système IA";
const DESCRIPTION = "En 6 journées, construisez sur votre projet un système IA supervisé et mesurez ses résultats. En direct, en français, sans prérequis en programmation.";
// Not the CISSP card when the link is shared on WhatsApp or LinkedIn: the card is ./opengraph-image.
export const metadata: Metadata = iaMeta({ title: TITLE, description: DESCRIPTION, path: iaPath("/ia"), shareTitle: SHARE_TITLE });
export const dynamic = "force-dynamic";

const clock = (d: Date, timeZone: string) => d.toLocaleTimeString("fr-FR", { timeZone, hour: "numeric", minute: "2-digit", hourCycle: "h23" }).replace(":", " h ").replace(" h 00", " h");

/**
 * Bâtisseur IA (Ben, 05/11; repositioned 08/11 on the autonomous business,
 * from the validated prototype): a bootcamp where people build the system
 * that runs their business. Booking a seat is the main action everywhere;
 * the diagnostic is offered to those who hesitate. Then a day hour by hour,
 * the programme, what an autonomous business is, our own site as proof,
 * the price and the next entries.
 */
export default async function IaPage() {
  const program = PROGRAMS.ia;
  const [entries, tiers, prices, rates] = await Promise.all([
    openIaEntries().then((e) => e.slice(0, 3)).catch(() => []),
    prisma.pricingTier.findMany({ select: { code: true, countries: true } }).catch(() => []),
    prisma.programPrice.findMany({ where: { program: "ia" } }).catch(() => []),
    loadRates().catch(() => ({})),
  ]);
  // The day's timetable follows the next entry's start, or the usual start.
  const first = entries[0];
  const slot = journeeSlot(first?.date ?? "2027-01-23", first?.start ?? IA_DEFAULT_START);
  const at = (minutes: number) => clock(new Date(slot.startsAt.getTime() + minutes * 60_000), IA_ZONE);
  const diagnostic = iaPath("/ia/diagnostic");
  // The main action: book the next group; with no open date, hear about the next one through the diagnostic.
  const book = first ? iaPath(`/ia/inscription?entree=${first.cohortId}`) : diagnostic;
  const bookLabel = first ? "Réserver ma place" : "Recevoir la prochaine date";
  const firstDay = first ? shortDate(first.date) : "";
  const days = JOURNEES.map((j, i) => ({ ...j, ...DAY_DEMO[i] }));
  const origin = iaOrigin(env.NEXT_PUBLIC_APP_URL);
  const structured = [
    organizationLd({ name: IA_SITE, url: origin, logo: `${origin}/ia/apple-icon.png`, description: `${IA_SITE}, une formation ${IA_COMPANY}.` }),
    courseLd({
      name: "Bâtisseur IA : construire et piloter un système IA",
      description: DESCRIPTION,
      url: origin,
      provider: { name: IA_COMPANY, url: origin },
      next: first ? { startsAt: new Date(`${first.date}T00:00:00Z`) } : null,
      pricesUsdCents: prices.map((p) => p.amountUsd),
    }),
    faqLd(IA_FAQ),
  ];

  return (
    <div className="ial">
      <JsonLd data={structured} />
      <TrackView name="ia_view" />
      <IaTopbar />
      <main className="ia-training">
        <IaHero days={program.days} capacity={IA_DEFAULT_CAPACITY} book={book} bookLabel={bookLabel} next={first ? { day: firstDay, left: first.left, capacity: first.capacity } : null} diagnostic={diagnostic} />

        <section className="block" aria-labelledby="transformation"><div className="wrap"><div className="sec-head"><span className="label">Votre transformation</span><h2 id="transformation">Passez d’utilisateur à bâtisseur de solutions IA.</h2><p>Générer du contenu ou poser une question n’est qu’un début. Apprenez à créer des systèmes capables de travailler avec vos ressources et vos outils.</p></div><div className="training-compare"><div className="training-compare-head"><span>Utiliser l’IA</span><span>Construire avec l’IA</span></div><div className="training-compare-row"><span>Poser des questions à l’IA</span><span>Concevoir des assistants et agents adaptés à vos besoins</span></div><div className="training-compare-row"><span>Répéter les mêmes instructions</span><span>Créer des méthodes réutilisables avec des skills</span></div><div className="training-compare-row"><span>Copier des informations entre outils</span><span>Connecter vos données, documents et applications</span></div><div className="training-compare-row"><span>Exécuter chaque étape à la main</span><span>Automatiser des processus avec règles et validations</span></div><div className="training-compare-row"><span>Dépendre de solutions toutes faites</span><span>Tester, corriger et faire évoluer vos systèmes</span></div></div><div className="again"><Link className="btn btn-go" href={book}>{bookLabel}</Link><a className="btn btn-line" href="#programme">Découvrir le programme</a></div></div></section>
        <section className="block" aria-labelledby="autonome">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">L’entreprise autonome</span>
              <h2 id="autonome">Une activité qui gagne progressivement en autonomie.</h2>
            </div>
            <div className="autonomy">
              <div>
                <blockquote>{GARTNER.text}</blockquote>
                <cite>{GARTNER.source} · <a href={GARTNER.url} target="_blank" rel="noopener">gartner.com</a> · traduction libre</cite>
              </div>
              <div className="levels" aria-label="Trois niveaux d’autonomie">
                {AUTONOMY_LEVELS.map((l, i) => <div key={l.name} className={`l${i + 1}`}><b>{l.name}</b><span>{l.text}</span></div>)}
              </div>
            </div>
            <div className="hesitate" id="diagnostic">
              <p>Entreprise, travail ou processus : que pouvez-vous bâtir avec l’IA ?<span>6 questions, 3 minutes : ce que vous gagneriez et ce que vous construiriez en formation.</span></p>
              <Link className="btn btn-line" href={diagnostic}>Faire le diagnostic gratuit</Link>
              <Link className="btn btn-line" href={iaPath("/ia/rdv?motif=formation")}>Échanger 10 minutes</Link>
            </div>
          </div>
        </section>

        <section className="block training-tint" aria-labelledby="audiences-title"><div className="wrap"><div className="sec-head"><span className="label">À qui s’adresse cette formation ?</span><h2 id="audiences-title">Votre projet est votre terrain d’apprentissage.</h2><p>Pas besoin d’être développeur ni de posséder une entreprise. Venez avec une activité, votre travail, un projet personnel ou des processus à transformer.</p></div><ul className="training-cards"><li><h3>Entrepreneurs et porteurs de projets</h3><p>Intégrez l’IA dans votre activité, jusqu’à une entreprise qui gagne en autonomie, même en partant d’une idée.</p></li><li><h3>Professionnels, salariés et indépendants</h3><p>Gagnez en performance dans votre travail : rédaction, documents, analyses, tâches qui se répètent.</p></li><li><h3>Entreprises et équipes</h3><p>Transformez les processus que votre équipe fait déjà, avec un collaborateur formé ou un groupe réservé.</p></li></ul></div></section>
        <section className="block" aria-labelledby="skills-title"><div className="wrap"><div className="sec-head"><span className="label">Vos nouvelles compétences</span><h2 id="skills-title">Comprendre. Construire. Automatiser. Piloter.</h2><p>Apprenez à combiner les composantes de l’IA dans un système opérationnel.</p></div><ul className="training-cards"><li><h3>Comprendre</h3><p>Maîtrisez les modèles, le contexte, le RAG, les skills, les agents et les outils.</p></li><li><h3>Construire</h3><p>Créez une application, structurez ses données et connectez-la à vos ressources.</p></li><li><h3>Automatiser</h3><p>Développez des agents capables d’exécuter des actions selon vos règles.</p></li><li><h3>Piloter</h3><p>Testez vos systèmes, gérez les permissions et les coûts, diagnostiquez les erreurs et faites-les évoluer.</p></li></ul><figure className="training-system"><figcaption>Le système que vous apprenez à concevoir</figcaption><div className="training-system-layer training-owner"><b>Vous</b><span>Objectifs · règles métiers · décisions</span></div><div className="training-system-arrow" aria-hidden="true">↓</div><div className="training-system-layer training-agents"><b>Vos agents IA</b><span>Relation client · communication · opérations · analyse</span></div><div className="training-system-arrow" aria-hidden="true">↕</div><div className="training-system-layer"><b>Les capacités des agents</b><span>Skills · mémoire · RAG · outils · connecteurs MCP</span></div><div className="training-system-arrow" aria-hidden="true">↕</div><div className="training-system-layer"><b>Votre environnement</b><span>Documents · données · applications · services</span></div><p>Architecture illustrative : vous choisissez les agents et intégrations utiles à votre projet, avec les permissions et validations appropriées.</p></figure></div></section>
        <section className="block" aria-labelledby="programme-title" id="programme">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Le programme</span>
              <h2 id="programme-title">Six journées pour construire votre propre système IA.</h2>
              <p>Explorez deux projets fictifs et les réalisations visées à chaque journée. En bleu : les éléments à construire ; en blanc : les éléments déjà construits dans la simulation.</p>
            </div>
            <BuildScrubber days={days} />
            <p className="dayplan-note">L’objectif : présenter votre réalisation, comprendre ce qui fonctionne, identifier ce qui reste à faire et disposer d’une feuille de route pour les 30 jours de suivi.</p>
            <div className="again"><Link className="btn btn-go" href={book}>{bookLabel}</Link>{first && <span className="next-group">Démarrage le {firstDay}</span>}</div>
          </div>
        </section>

        <section className="block training-tint" aria-labelledby="difference-title"><div className="wrap"><div className="sec-head"><span className="label">La différence Bâtisseur IA</span><h2 id="difference-title">Une formation qui ne s’arrête pas aux prompts.</h2><p>Une démarche de construction complète, du besoin métier à la réalisation testée.</p></div><ul className="training-cards"><li><h3>Un projet qui vous appartient</h3><p>Appliquez chaque étape à votre activité, association ou projet professionnel.</p></li><li><h3>Une méthode, pas une collection d’outils</h3><p>Associez modèles, données, applications, agents et règles métiers.</p></li><li><h3>Une pratique accompagnée</h3><p>Démonstrations en direct, ateliers guidés, tests et revues collectives.</p></li><li><h3>Des réflexes pour continuer seul</h3><p>Planifiez, protégez vos secrets, vérifiez les changements et apprenez à revenir en arrière.</p></li></ul></div></section>
        <section className="block" aria-labelledby="journee-type">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Notre pédagogie en action</span>
              <h2 id="journee-type">Vous n’assistez pas simplement à une formation. Vous construisez.</h2>
              <p>Chaque journée alterne démonstration, réalisation sur votre projet et validation collective.</p>
            </div>
            <div className="dayplan">
              {DAY_PLAN.map((s) => (
                <div key={s.at} className={"slot" + (s.kind === "you" ? " you" : s.kind === "pause" ? " pause" : "")}>
                  <time>{at(s.at)}</time>
                  <b>{s.title}</b>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
            <p className="dayplan-note">Heure de Montréal ; de {clock(slot.startsAt, "Africa/Douala")} à {clock(slot.endsAt, "Africa/Douala")} à Douala, de {clock(slot.startsAt, "Africa/Dakar")} à {clock(slot.endsAt, "Africa/Dakar")} à Dakar.</p>
          </div>
        </section>

        <section className="block" aria-labelledby="team-title"><div className="wrap"><div className="sec-head"><span className="label">Votre accompagnement</span><h2 id="team-title">Apprenez avec l’équipe qui met ces systèmes en pratique.</h2><p>Une formation portée par ExamBoot et l’équipe Bâtisseur IA, organisée autour de votre propre projet.</p></div><ul className="training-cards"><li><h3>Avant la formation</h3><p>Une fiche projet pour préciser vos objectifs et préparer les ressources.</p></li><li><h3>Pendant les ateliers</h3><p>Un accompagnement en direct pour construire, tester et comprendre vos solutions.</p></li><li><h3>Après la formation</h3><p>30 jours de suivi pour faire mûrir votre réalisation selon votre feuille de route.</p></li></ul></div></section>
        <section className="block proof" aria-labelledby="preuve">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Notre preuve</span>
              <h2 id="preuve">Nous enseignons ce que nous mettons en pratique.</h2>
              <p>Notre propre activité utilise des automatisations pour suivre les inscriptions, les paiements et les objectifs, préparer les contenus et assister le pilotage.</p>
            </div>
            <div className="runs">
              <div><h3>Les systèmes prennent en charge</h3><ul>{SITE_RUNS.alone.map((t) => <li key={t}>{t}</li>)}</ul></div>
              <div className="hand"><h3>Notre équipe conserve la décision</h3><ul>{SITE_RUNS.ours.map((t) => <li key={t}>{t}</li>)}</ul></div>
            </div>
            <p className="proof-foot">Ces exemples concernent notre propre organisation et ne constituent pas une garantie de résultats pour chaque projet.</p>
          </div>
        </section>

        <section className="block" aria-labelledby="prix">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Prix et prochains groupes</span>
              <h2 id="prix">Investissez dans votre capacité à construire avec l’IA.</h2><p>{program.hours} heures en direct, un projet personnel, des supports et 30 jours de suivi. Consultez le tarif applicable à votre pays et choisissez votre prochaine session.</p>
            </div>
            <div className="quote-grid">
              <IaQuote
                tiers={tiers.map((t) => ({ code: t.code, countries: Array.isArray(t.countries) ? (t.countries as string[]) : [] }))}
                prices={Object.fromEntries(prices.map((p) => [p.tier, { amountUsd: p.amountUsd, installmentUsd: p.installmentUsd }]))}
                rates={rates}
                hours={program.hours}
                days={program.days}
                capacity={IA_DEFAULT_CAPACITY}
              />
              <div>
                <span className="label">Choisissez votre prochaine session</span>
                <div className="open-dates" style={{ marginTop: 10 }}>
                  {entries.length ? entries.map((e) => {
                    const d = new Date(`${e.date}T12:00:00Z`);
                    return (
                      <Link key={e.cohortId} href={iaPath(`/ia/inscription?entree=${e.cohortId}`)} className="date" style={{ textDecoration: "none" }}>
                        <div className="d"><b>{d.getUTCDate()}</b><span>{d.toLocaleDateString("fr-FR", { month: "short", timeZone: "UTC" })}</span></div>
                        <p><span className="first-letter:uppercase">{shortDate(e.date)}</span><small>puis choisissez les cinq journées suivantes selon les disponibilités</small></p>
                        <span className="left">{e.left} place{e.left > 1 ? "s" : ""}</span>
                      </Link>
                    );
                  }) : <p className="empty">Les prochaines dates arrivent. Faites le diagnostic : nous vous écrivons dès l’ouverture.</p>}
                </div>
                <div className="cta-stack">
                  <Link className="btn btn-go" href={entries.length ? iaPath("/ia/inscription") : diagnostic}>{bookLabel}</Link>
                </div>
                <p className="note">Carte bancaire Visa ou Mastercard. Reçu par e-mail.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="block" style={{ paddingTop: 0 }} aria-labelledby="questions">
          <div className="wrap">
            <div className="sec-head"><span className="label">Avant de vous inscrire</span><h2 id="questions">Vos questions avant de vous inscrire.</h2></div>
            <div className="faq">
              {IA_FAQ.map((f, i) => <details key={f.q} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
              <details>
                <summary>Et pour toute une équipe ?</summary>
                <p>Le Bâtisseur IA existe en groupe réservé, sur site ou en ligne, aux dates de votre entreprise. <Link className="underline" href={iaDomain() ? `${env.NEXT_PUBLIC_APP_URL}/entreprises?formation=ia` : "/entreprises?formation=ia"}>Demander un devis</Link>. Vous préférez que nous mettions l’IA au travail chez vous ? <Link className="underline" href={iaPath("/ia/entreprises")}>Bâtisseur IA Entreprises</Link>.</p>
              </details>
            </div>
            <div style={{ marginTop: 16 }}><AssistantPanel program="ia" /></div>
          </div>
        </section>
        <Dock href={book} watch="reserver" title={first ? `Groupe du ${firstDay.replace(/^\S+ /, "")}` : "Prochaine date"} sub={first ? `${first.left} place${first.left > 1 ? "s" : ""} sur ${first.capacity}` : "Annoncée par e-mail"} action={first ? "Réserver" : "Recevoir"} />
      </main>
      <IaFooter />
    </div>
  );
}
