import type { Metadata } from "next";

import { ConsentChoice } from "@/components/tracking/GoogleAnalytics";
import { gaSite } from "@/lib/ga4/site";
import { cisspMeta } from "@/lib/seo";

export const metadata: Metadata = cisspMeta({
  title: "Politique de confidentialité — CISSP Bootcamp",
  description: "Ce que CISSP Bootcamp et Bâtisseur IA collectent, pourquoi, et comment le consulter ou le supprimer.",
  path: "/confidentialite",
});

/**
 * Written from what the application actually does. Ben should have it
 * reviewed before the first European or Canadian prospect signs up.
 */
export default function PrivacyPage() {
  // Described as soon as a property is set, and not before (docs/GOOGLE-ANALYTICS.md).
  const ga = gaSite();
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10 [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-1">
      <h1>Politique de confidentialité</h1>
      <p>
        Ce site est édité par Ben, coach CISSP, pour l&apos;inscription à ses
        bootcamps. Voici ce qui est collecté, pourquoi, et comment le retirer.
      </p>
      <p>
        Le Bâtisseur IA (batisseur-ia.com) est une formation d&apos;ExamBoot. Les
        informations que vous y donnez (diagnostic, inscription, fiche projet) sont
        traitées par l&apos;équipe ExamBoot, selon les mêmes règles que ci-dessous.
      </p>
      <h2>Ce qui est collecté</h2>
      <ul>
        <li>Vos réponses au questionnaire d&apos;analyse de profil ;</li>
        <li>Votre prénom, nom, e-mail et, si vous le donnez, votre numéro WhatsApp ;</li>
        <li>Le titre de votre poste et vos objectifs, si vous les renseignez ;</li>
        <li>La date de votre consentement ;</li>
        <li>Si vous réservez un appel : le créneau choisi et votre fuseau horaire ;</li>
        <li>Si vous vous inscrivez : le montant, le moyen de paiement et la référence de transaction. Aucun numéro de carte ne transite par ce site.</li>
        <li>Des statistiques de fréquentation anonymes (pages vues, pays, type d&apos;appareil) via Vercel Analytics. Cette mesure-là ne dépose aucun cookie.</li>
        <li>Une mesure du parcours sur ce site (page vue, questionnaire commencé, résultat consulté…) enregistrée sur nos propres serveurs, à l&apos;aide d&apos;un cookie technique aléatoire valable 90 jours qui ne contient aucune donnée personnelle. Il sert uniquement à améliorer le site.</li>
        {ga && (
          <li>
            {ga.ask ? "Seulement si vous acceptez, une" : "Une"} mesure d&apos;audience avec Google Analytics 4 sur nos pages publiques : pages
            vues, campagne qui vous a amené, type d&apos;appareil, localisation approximative, et les étapes franchies
            (diagnostic ou demande envoyés, rendez-vous réservé, paiement confirmé avec son montant). Google ne reçoit
            jamais de notre part votre nom, votre e-mail, vos réponses ni vos liens personnels, et rien ne sert à la publicité.
            Google dépose des cookies valables 13 mois au plus et traite ces données, y compris aux États-Unis ; elles y sont
            gardées 14 mois. Si vous commandez, deux identifiants de visite aléatoires restent avec votre commande jusqu&apos;à
            son paiement complet, puis sont effacés. Votre réponse est retenue 180 jours dans un cookie. Le signal « Global Privacy
            Control » d&apos;un navigateur vaut refus.
            {!ga.ask && " Vous pouvez refuser cette mesure à tout moment."}
            <ConsentChoice site={ga} />
          </li>
        )}
      </ul>
      <h2>Pourquoi</h2>
      <p>
        Pour vous envoyer votre analyse, organiser un appel de découverte, gérer
        votre inscription à une cohorte et vous recontacter à propos du bootcamp.
        Rien d&apos;autre. Vos données ne sont ni vendues ni partagées à des fins
        publicitaires.
      </p>
      <h2>Qui y a accès</h2>
      <p>
        Ben seul pour les bootcamps CISSP et CC, l&apos;équipe ExamBoot pour le
        Bâtisseur IA, et les prestataires techniques nécessaires au service : l&apos;hébergeur
        du site et de la base de données, le service d&apos;envoi d&apos;e-mails,
        Google Calendar pour les rendez-vous, Stripe pour les paiements par carte{ga ? `, et Google Analytics ${ga.ask ? "si vous avez accepté" : "pour"} la mesure d’audience` : ""}.
      </p>
      <h2>Combien de temps</h2>
      <p>
        Tant que vous êtes en contact avec Ben au sujet du bootcamp, et au plus
        trois ans après votre dernier échange. Vous pouvez demander la suppression
        à tout moment.
      </p>
      <h2>Vos droits</h2>
      <p>
        Chaque e-mail contient un lien de désinscription en un clic. Pour accéder
        à vos données, les corriger ou les faire supprimer entièrement, écrivez à
        l&apos;adresse indiquée dans chaque message : la suppression est faite à la main,
        sous quinze jours.
      </p>
    </main>
  );
}
