import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";

import { Catalogue } from "@/components/ia/entreprises/Catalogue";
import { ProcessMap } from "@/components/ia/entreprises/ProcessMap";
import { HostingModes } from "@/components/ia/entreprises/Sovereign";
import { EnterpriseDiagnostic } from "@/components/ia/entreprises/EnterpriseDiagnostic";
import { Dock } from "@/components/ia/landing/Dock";
import { IaFooter, IaTopbar } from "@/components/ia/shell";
import { JsonLd } from "@/components/seo/JsonLd";
import { TrackView } from "@/components/tracking/TrackView";
import { loadOffer } from "@/lib/enterprise-server";
import { env } from "@/lib/env";
import { IA_COMPANY } from "@/lib/ia-brand";
import { iaOrigin, iaPath } from "@/lib/ia-domain";
import { COUNTRIES } from "@/lib/scanner/questions";
import { faqLd, iaMeta, serviceLd } from "@/lib/seo";

import "../landing.css";
import "./entreprises.css";

const TITLE = "Automatiser vos processus avec l’IA · Bâtisseur IA Entreprises";
const SHARE_TITLE = "Bâtisseur IA Entreprises | Automatisation intelligente des processus métiers";
const DESCRIPTION = "Identifiez ce qui peut être automatisé, puis mettez l’IA au travail dans vos outils : un processus après l’autre, mesuré, avec vos règles.";
export const metadata: Metadata = iaMeta({ title: TITLE, description: DESCRIPTION, path: iaPath("/ia/entreprises"), shareTitle: SHARE_TITLE });
export const dynamic = "force-dynamic";

const BENEFITS = [
  ["Augmentez votre capacité opérationnelle", "Traitez davantage de demandes et de dossiers sans augmenter proportionnellement vos ressources."],
  ["Optimisez vos coûts", "Réduisez les ressaisies, les erreurs et le temps consacré aux opérations répétitives."],
  ["Améliorez votre expérience client", "Accélérez les réponses, le suivi et le traitement des demandes."],
  ["Accélérez vos décisions", "Transformez vos données en indicateurs, alertes et analyses exploitables."],
  ["Libérez le potentiel de vos équipes", "Recentrez vos collaborateurs sur les activités à forte valeur ajoutée."],
  ["Fluidifiez vos opérations", "Coordonnez les tâches, les informations et les outils entre vos services."],
];

const SOLUTIONS = [
  ["Agents IA spécialisés", "Des agents qui analysent les demandes, consultent vos ressources et exécutent des actions autorisées dans vos outils."],
  ["Processus métiers automatisés", "Des workflows qui orchestrent plusieurs tâches et applications, de la demande initiale au résultat."],
  ["Assistants intelligents", "Des assistants connectés à vos documents et procédures pour rendre vos connaissances accessibles aux équipes."],
  ["Pilotage intelligent", "Des systèmes qui suivent vos objectifs opérationnels, mesurent les écarts et préparent les ajustements à valider."],
  ["Intégration à vos outils", "CRM, ERP, messagerie, comptabilité et bases documentaires : nous privilégions votre environnement existant lorsque les intégrations le permettent."],
];

const APPROACH = [
  ["Identifier", "Comprendre vos enjeux et cartographier les processus à fort potentiel.", "Des priorités métiers et des objectifs mesurables."],
  ["Concevoir", "Définir les solutions, les intégrations et les niveaux d’autonomie adaptés.", "Une solution cible et un périmètre validé."],
  ["Automatiser", "Développer, tester et déployer progressivement les solutions.", "Des processus opérationnels intégrés à vos outils."],
  ["Optimiser", "Former vos équipes, mesurer les résultats et améliorer les solutions.", "Des automatisations suivies et évolutives."],
];

const GUARDS = [
  ["Sécurité dès la conception", "Accès limités au nécessaire, protection des données et analyse des exigences de confidentialité."],
  ["Gouvernance et supervision", "Règles métiers, actions préautorisées et validation humaine pour les opérations sensibles."],
  ["Traçabilité et maîtrise des coûts", "Journalisation des actions, budgets d’usage et alertes adaptés au projet."],
  ["Maîtrise de vos solutions", "Documentation, transfert de compétences et modalités de réversibilité définies avec vous."],
  ["Contrôle opérationnel", "Mécanismes d’arrêt et de reprise adaptés aux processus déployés."],
];

const SWITCHES: Array<[string, string, boolean]> = [
  ["Agent WhatsApp", "Répond depuis vos documents", true],
  ["Relances de devis", "J+3 et J+7, au plus 2 par semaine", true],
  ["Lecture des factures", "Chaque ligne validée par la comptable", true],
  ["Rapport du lundi", "Envoyé à la direction", false],
];

const RUNS: Array<[string, "auto" | "assist" | "manual"]> = [
  ["Cohortes suivies face à leur objectif", "auto"],
  ["Paiements commencés relancés", "auto"],
  ["Reçus numérotés, export comptable", "auto"],
  ["Publications de la semaine", "assist"],
  ["Prix, dates, appels", "manual"],
];
const LEVEL = { auto: "Autonome", assist: "Assisté", manual: "Manuel" } as const;

const FAQ = [
  ["Par où commencer ?", "Nous identifions avec vous les processus dont l’amélioration aurait le plus d’impact. Un premier périmètre peut être testé avant un déploiement plus large."],
  ["Faut-il remplacer nos logiciels ?", "Non, lorsque vos outils disposent d’intégrations adaptées. Nous privilégions la connexion à votre environnement existant et évaluons les contraintes au diagnostic."],
  ["Combien coûte un projet ?", "Le budget dépend des processus, des intégrations, de l’hébergement et des objectifs. Une proposition personnalisée précise le périmètre, les livrables et les coûts."],
  ["Comment mesurez-vous les résultats ?", "Nous définissons ensemble les indicateurs pertinents avant le déploiement : délais de traitement, qualité, charge de travail ou coûts, selon le processus."],
  ["Nos données peuvent-elles rester chez nous ?", "Une architecture privée sur site peut être conçue pour maintenir les traitements concernés dans votre infrastructure. Les flux, accès et obligations applicables sont évalués pour chaque projet."],
  ["L’IA prend-elle des décisions à notre place ?", "Vous définissez les actions autorisées. Les décisions sensibles et les exceptions nécessitent une supervision adaptée ; nous ne proposons pas de décision automatisée sur les personnes en matière de recrutement ou de crédit."],
  ["Notre équipe doit-elle maîtriser l’IA ?", "Non. Un référent métier est utile pour définir les besoins et valider les résultats. Nous accompagnons les utilisateurs et les équipes techniques."],
  ["Quelle différence avec la formation Bâtisseur IA ?", "La formation vous apprend à concevoir et à tester un processus IA supervisé sur votre propre projet. L’offre Entreprises vous accompagne dans la conception, l’intégration et le déploiement de solutions adaptées à votre organisation."],
];

export default async function EntreprisesPage() {
  const country = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  const offer = await loadOffer();
  const known = COUNTRIES.some((c) => c.value === country) ? country : "";

  return (
    <div className="ial">
      <JsonLd data={[
        serviceLd({ name: "Automatisation des processus avec l’IA", description: DESCRIPTION, url: `${iaOrigin(env.NEXT_PUBLIC_APP_URL)}${iaPath("/ia/entreprises")}`, provider: { name: IA_COMPANY, url: iaOrigin(env.NEXT_PUBLIC_APP_URL) }, areaServed: "Afrique francophone" }),
        faqLd(FAQ.map(([q, a]) => ({ q, a }))),
      ]} />
      <TrackView name="enterprise_view" />
      <IaTopbar current="entreprises" />
      <main className="ent">
        <div className="hero">
          <div className="wrap hero-grid">
            <div>
              <div className="kicker"><span>Solutions IA pour les entreprises</span></div>
              <h1>Transformez vos processus. <em>Multipliez vos capacités.</em></h1>
              <p className="lede">Bâtisseur IA accompagne votre entreprise dans l’identification, la conception et l’automatisation de ses processus métiers grâce à des solutions d’intelligence artificielle adaptées à votre organisation. Gagnez en productivité, optimisez vos opérations et améliorez votre qualité de service.</p>
              <div className="hero-cta" id="cadrage">
                <a className="btn btn-go btn-big" href="#demande">Échangeons sur vos besoins</a>
                <a className="btn btn-line" href="#catalogue">Explorer les cas d’usage</a>
                <Link className="btn btn-line" href={iaPath("/ia/rdv?motif=entreprise")}>Parler 10 minutes</Link>
              </div>
              <p className="hero-note">Premier échange de 30 minutes, gratuit et sans engagement.</p>
            </div>
            <ProcessMap />
          </div>
        </div>

        <section className="block" aria-labelledby="benefices">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">La valeur pour votre entreprise</span>
              <h2 id="benefices">Une entreprise plus productive, plus agile, plus performante.</h2>
              <p>Au-delà des tâches répétitives, l’IA peut renforcer votre capacité à traiter, coordonner et piloter vos activités.</p>
            </div>
            <ul className="pains">{BENEFITS.map(([t, s]) => <li key={t}><b>{t}</b><span>{s}</span></li>)}</ul>
          </div>
        </section>

        <section className="block" id="catalogue" aria-labelledby="catalogue-title">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Applications métiers</span>
              <h2 id="catalogue-title">Imaginez ce que l’IA peut faire pour votre entreprise.</h2>
              <p>Explorez les possibilités par fonction. Les exemples sont indicatifs : nous adaptons le niveau d’autonomie et les intégrations à vos besoins.</p>
            </div>
            <Catalogue />
            <p className="hero-note"><b>Votre besoin est spécifique ?</b> <a href="#demande">Parlons de vos propres processus métiers.</a></p>
          </div>
        </section>

        <section className="block" aria-labelledby="solutions-title">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Nos solutions</span>
              <h2 id="solutions-title">Ce que nous construisons pour vous.</h2>
              <p>De l’assistance aux collaborateurs à l’orchestration de processus complets, nous concevons et intégrons les solutions adaptées à votre activité.</p>
            </div>
            <ul className="pains">{SOLUTIONS.map(([t, s]) => <li key={t}><b>{t}</b><span>{s}</span></li>)}</ul>
          </div>
        </section>

        <section className="block" id="parcours" aria-labelledby="parcours-title">
          <div className="wrap">
            <div className="sec-head">
              <span className="label">Notre accompagnement</span>
              <h2 id="parcours-title">De vos besoins à l’automatisation de vos processus.</h2>
              <p>Un accompagnement de bout en bout, adapté à votre maturité, à vos objectifs et à vos contraintes.</p>
            </div>
            <ol className="ladder ent-approach">
              {APPROACH.map(([title, text, outcome]) => <li className="step" key={title}><h3>{title}</h3><p>{text}</p><div className="meta"><b>{outcome}</b></div></li>)}
            </ol>
            <p className="hero-note">Nous définissons avec vous les indicateurs de réussite et le périmètre de chaque intervention. <a href="#demande">Discutons de votre projet.</a></p>
          </div>
        </section>

        {offer.showSovereign && (
          <section className="block sov" id="souverain" aria-labelledby="souverain-title">
            <div className="wrap">
              <div className="sec-head">
                <span className="label">IA privée et souveraine</span>
                <h2 id="souverain-title">Votre intelligence artificielle. Votre infrastructure. Vos règles.</h2>
                <p>Cloud, hybride ou sur site : nous concevons une architecture adaptée à vos exigences de confidentialité, de sécurité et de maîtrise des données.</p>
              </div>
              <HostingModes />
              <ul className="cases">
                <li><b>Santé</b> Assistance au traitement de dossiers dans un environnement maîtrisé.</li>
                <li><b>Finance et juridique</b> Analyse de documents selon les exigences de confidentialité.</li>
                <li><b>Administrations</b> Gestion documentaire et orientation des demandes internes.</li>
              </ul>
              <p className="sov-demo">Le choix de l’architecture et des modèles est validé selon vos usages, vos contraintes et les résultats des tests.</p>
            </div>
          </section>
        )}

        <section className="block control" aria-labelledby="main-title">
          <div className="wrap ctl-grid">
            <div>
              <div className="sec-head">
                <span className="label">Vous gardez la main</span>
                <h2 id="main-title">Une IA performante, sécurisée et maîtrisée.</h2>
                <p>La sécurité, la supervision et la maîtrise des solutions font partie de la conception de chaque projet.</p>
              </div>
              <ul className="guards">{GUARDS.map(([t, s]) => <li key={t}><span><b>{t}</b><span>{s}</span></span></li>)}</ul>
            </div>
            <div>
              <div className="console" aria-label="Exemple de tableau de garde-fous">
                <div className="console-bar"><span>Garde-fous · exemple</span><b>● En marche</b></div>
                {SWITCHES.map(([t, s, on]) => (
                  <div key={t} className="sw"><span>{t}<small>{s}</small></span><span className={"toggle" + (on ? "" : " off")} aria-label={`${t} : ${on ? "activé" : "désactivé"}`} role="img" /></div>
                ))}
                <div className="budget"><p><span>Budget IA du mois</span><span>62 / 100 USD</span></p><div className="bar"><i /></div></div>
              </div>
              <p className="console-note">Illustration des mécanismes de supervision et de maîtrise des coûts.</p>
            </div>
          </div>
        </section>

        <section className="block" aria-label="La preuve">
          <div className="wrap eproof">
            <div>
              <span className="label">La preuve</span>
              <blockquote>Nous appliquons <span>ce que nous proposons.</span></blockquote>
              <p>Nous utilisons également des automatisations dans nos propres activités commerciales et administratives. Découvrez leur fonctionnement et les niveaux de supervision lors d’un échange avec notre équipe.</p>
            </div>
            <ul className="eruns">{RUNS.map(([t, l]) => <li key={t}><span>{t}</span><span className={`pill ${l}`}>{LEVEL[l]}</span></li>)}</ul>
          </div>
        </section>

        <section className="block" aria-labelledby="questions">
          <div className="wrap">
            <div className="sec-head"><span className="label">Vos questions</span><h2 id="questions">Ce que vous devez savoir avant de démarrer.</h2></div>
            <div className="faq">{FAQ.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>

        <section className="block" id="demande" aria-labelledby="demande-title">
          <div className="wrap req">
            <div>
              <div className="sec-head">
                <span className="label">Diagnostic et devis</span>
                <h2 id="demande-title">Ce que l’IA peut rapporter à votre entreprise.</h2>
                <p>Six questions, deux minutes : vous voyez le temps en jeu dans votre équipe et ce que nous mettrions en place. Puis un échange de 30 minutes, gratuit et sans engagement, avant votre devis.</p>
              </div>
              <ol className="req-steps">
                <li>Répondez au diagnostic : vos priorités, votre équipe, vos outils.</li>
                <li>Vous choisissez un créneau de 30 minutes dans l’agenda, à votre heure locale.</li>
                <li>Si un projet se dessine, vous recevez un devis adapté à vos processus.</li>
              </ol>
            </div>
            <EnterpriseDiagnostic countries={COUNTRIES} defaultCountry={known} />
          </div>
        </section>
        <Dock href="#demande" watch="cadrage" title="Échangeons sur vos besoins" sub="30 min, gratuit" action="Échanger" />
      </main>
      <IaFooter />
    </div>
  );
}
