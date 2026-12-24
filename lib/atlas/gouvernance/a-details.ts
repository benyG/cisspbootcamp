import type { Details } from "../types";

/** Management, first half: council, library of rules, risk table. A specimen's `code` is shown as it is. */

const RGPD = { name: "RGPD, texte officiel", url: "https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=fr" };
const CSF_FR = { name: "NIST CSF 2.0, en français", url: "https://nvlpubs.nist.gov/nistpubs/CSWP/NIST.CSWP.29.fre.pdf" };
const EBIOS = { name: "ANSSI, méthode EBIOS Risk Manager", url: "https://messervices.cyber.gouv.fr/guides/la-methode-ebios-risk-manager-le-guide" };
const ATOUT = { name: "ANSSI, Maîtrise du risque numérique, l’atout confiance", url: "https://messervices.cyber.gouv.fr/guides/maitrise-du-risque-numerique-latout-confiance" };
const PCI = { name: "PCI SSC, la norme PCI DSS", url: "https://www.pcisecuritystandards.org/standards/pci-dss/" };

export const DETAILS: Record<string, Details> = {
  ethique: {
    points: [
      { title: "L’ordre compte à l’examen", text: "On enseigne depuis longtemps que l’ordre des quatre canons tranche les conflits. La page actuelle d’ISC2 ne le répète pas et rappelle que ces phrases, très générales, ne remplacent pas le jugement. Retenez l’ordre, et raisonnez sur le cas." },
      { title: "Qui peut se plaindre, et de quoi", text: "La plainte est écrite, faite sous serment, par quelqu’un qui s’estime lésé. Pour les canons 1 et 2 : toute personne. Pour le 3 : le client ou l’employeur. Pour le 4 : un professionnel certifié ou agréé, lui-même tenu par un code. La sanction peut aller jusqu’au retrait du titre. Et un membre qui voit un manquement est tenu de le signaler." },
      { title: "Trois devoirs à ne pas confondre", text: "La loi fixe un minimum et peut punir. Le code de l’organisation est une règle interne : cadeaux, conflits d’intérêts, usage du matériel. Le code de la profession suit la personne d’un employeur à l’autre. Un acte légal peut rester contraire à l’éthique." },
      { title: "L’IA entre au programme en avril 2027", text: "Le plan d’examen valable au 15 avril 2027 ajoute l’éthique de l’IA. Les questions tournent autour de l’équité des résultats, de l’explication donnée aux personnes, de la responsabilité et d’une supervision humaine réelle, capable d’arrêter le système." },
      { title: "En Europe, c’est aussi du droit", text: "Le règlement européen sur l’IA classe à haut risque les systèmes qui évaluent le risque ou fixent le prix en assurance santé et vie, pour des particuliers. Les obligations de ces systèmes, d’abord prévues en août 2026, s’appliquent à partir du 2 décembre 2027." },
    ],
    specimen: { title: "La fiche d’un outil d’IA, avant l’accord du comité", lines: [
      { code: "usage: tri des demandes urgentes, aide à la lecture", note: "Le but, en clair. L’outil propose un ordre. Il n’accorde et ne ferme aucun droit." },
      { code: "owner: Awa, médecin-conseil", note: "Une personne du métier répond de l’outil. « L’algorithme a décidé » n’est pas une réponse." },
      { code: "tested_on: 4 200 dossiers, résultats par âge et par région", note: "L’équité se mesure groupe par groupe. Une bonne moyenne peut cacher un groupe mal servi." },
      { code: "human_review: 100 % des demandes classées non urgentes", note: "La supervision porte sur l’erreur la plus grave : un cas urgent laissé de côté." },
      { code: "notice: \"Un outil automatique aide à classer votre demande\"", note: "La transparence : la personne sait qu’une machine intervient." },
      { code: "stop_rule: suspendu si écart > 5 points entre deux groupes", note: "Un seuil écrit d’avance. Le jour venu, personne n’a à négocier l’arrêt." },
    ] },
    further: [
      { name: "ISC2, Code of Ethics", url: "https://www.isc2.org/ethics", why: "Le texte d’origine, le préambule et la procédure de plainte." },
      { name: "Commission européenne, règlement sur l’IA", url: "https://digital-strategy.ec.europa.eu/fr/policies/regulatory-framework-ai", why: "Les niveaux de risque et le calendrier, en français." },
      { name: "NIST, AI Risk Management Framework", url: "https://www.nist.gov/itl/ai-risk-management-framework", why: "Une méthode pour traiter les risques de l’IA, au-delà de la technique." },
    ],
  },
  triade: {
    points: [
      { title: "Intégrité : deux sens", text: "Intégrité des données : personne ne les a changées sans droit. Intégrité du système : il fait ce qu’il doit, sans manipulation. Une empreinte seule repère une erreur de copie. Face à un attaquant, il faut un MAC ou une signature, car il recalculerait l’empreinte." },
      { title: "Authenticité sans non-répudiation", text: "Un code d’authentification (HMAC) prouve à Idriss que le message vient de Lina, car ils partagent une clé. Mais il ne le prouve pas à un juge : Idriss aurait pu le fabriquer. La signature numérique lève ce doute, si la clé privée est restée chez une seule personne." },
      { title: "La disponibilité se chiffre", text: "Un engagement de 99,9 % autorise environ 8 h 46 d’arrêt par an. À 99,99 %, il reste 53 minutes. Chaque « 9 » de plus coûte cher : c’est au métier de dire ce dont il a besoin." },
      { title: "La vie avant la triade", text: "Dans un système industriel ou médical, la sûreté des personnes passe devant. La disponibilité vient souvent ensuite, puis l’intégrité, puis la confidentialité. Appliquer l’ordre des bureaux à un automate peut être dangereux." },
      { title: "Un incident, plusieurs piliers", text: "Un rançongiciel bloque les fichiers : disponibilité. S’il les copie avant, la confidentialité tombe aussi. Et après restauration, il faut vérifier que rien n’a été modifié. Dites toujours quel effet vous traitez, car la parade n’est pas la même." },
    ],
    specimen: { title: "Classer un système, dans la notation du NIST (FIPS 199)", lines: [
      { code: "SC remboursements = {(confidentiality, MODERATE), …", note: "SC : security category. On juge chaque pilier à part. Ici, une fuite aurait un effet sérieux." },
      { code: "… (integrity, HIGH), …", note: "Un montant faussé toucherait des milliers de personnes : effet grave. C’est le pilier le plus exigeant ici." },
      { code: "… (availability, LOW)}", note: "Un jour de retard gêne, sans plus. Un avis du métier, pas de l’informatique." },
      { code: "Impact du système = HIGH", note: "FIPS 200 résume le système par la valeur la plus haute des trois piliers : c’est le high water mark." },
      { code: "baseline = SP 800-53B, HIGH", note: "Cette note choisit la liste de mesures de départ. On l’adapte ensuite, avec une justification." },
    ] },
    further: [
      { name: "NIST FIPS 199", url: "https://csrc.nist.gov/pubs/fips/199/final", why: "Confidentialité, intégrité, disponibilité, et les trois niveaux d’impact." },
      { name: "NIST, définition de la non-répudiation", url: "https://csrc.nist.gov/glossary/term/non_repudiation", why: "Les définitions officielles, avec leur source." },
      { name: "CNIL, guide de la sécurité des données personnelles", url: "https://www.cnil.fr/fr/guide-de-la-securite-des-donnees-personnelles", why: "Des mesures concrètes pour chaque besoin, en français." },
    ],
  },
  "alignement-metier": {
    points: [
      { title: "Trois plans, trois horizons", text: "À l’examen : le plan stratégique regarde environ cinq ans, le plan tactique environ un an, le plan opérationnel quelques semaines ou quelques mois. Le premier fixe la direction, le dernier dit qui fait quoi. Les durées varient selon les maisons, l’ordre non." },
      { title: "Acheter une société, c’est acheter ses failles", text: "Avant la signature : audit, incidents passés, contrats, licences, données détenues. Après : on ne relie pas les deux réseaux le premier jour. Un accès limité et surveillé d’abord, une intégration ensuite." },
      { title: "Vendre une activité est aussi risqué", text: "Lors d’une cession (divestiture), des accès, des copies et des secrets restent des deux côtés. On trie les données, on coupe les comptes à une date convenue, et un contrat de transition encadre les services encore partagés." },
      { title: "À qui rend compte le responsable de la sécurité ?", text: "S’il dépend du directeur informatique, ses alertes peuvent céder devant un délai de livraison. L’examen préfère un rattachement haut placé et indépendant de ceux qu’il contrôle. Dans les faits, un accès direct et régulier à la direction compte davantage que la case sur le schéma." },
      { title: "Le bon dossier compare", text: "Un business case présente plusieurs options, dont « ne rien faire », avec le coût complet sur plusieurs années (TCO) et le risque restant. Une option seule n’est pas un choix, c’est une facture." },
    ],
    specimen: { title: "Le dossier présenté au comité, en une page", lines: [
      { code: "Objectif métier : 60 % des demandes en ligne fin 2027", note: "La première ligne parle de l’activité. La sécurité vient en appui." },
      { code: "Option A : ne rien changer | coût 0 | risque : élevé", note: "Toujours présente. Elle sert de point de comparaison." },
      { code: "Option B : connexion renforcée | 45 000 €/an | risque : modéré", note: "Le coût est annuel et complet : licences, support, temps de l’accueil." },
      { code: "Option C : B + surveillance 24 h/24 | 140 000 €/an | risque : faible", note: "Plus sûre et trois fois plus chère. C’est au comité de dire si l’écart se justifie." },
      { code: "Recommandation : B, puis C si plus de 50 000 inscrits", note: "Un avis clair, avec la condition qui le ferait changer." },
      { code: "Décision : B. Responsable : Lina. Revue : juin 2027", note: "Un choix, un nom, une date. Sans ces trois mots, la réunion n’a rien décidé." },
    ] },
    further: [
      { ...CSF_FR, why: "La fonction « Gouverner » : contexte, stratégie, rôles, surveillance." },
      { name: "NCSC, Cyber Security Toolkit for Boards", url: "https://www.ncsc.gov.uk/collection/board-toolkit", why: "Les questions qu’une direction doit poser, et les bonnes réponses." },
      { ...ATOUT, why: "Construire une gouvernance du risque numérique avec les dirigeants." },
    ],
  },
  "responsabilite-direction": {
    points: [
      { title: "Un devoir désormais écrit dans la loi", text: "La directive européenne NIS 2 demande aux organes de direction des entités concernées d’approuver les mesures de cybersécurité, de surveiller leur mise en œuvre et de se former. Elle prévoit qu’ils puissent être tenus responsables. Chaque pays la transpose dans son droit ; en France, la loi a été votée le 15 décembre 2026 et ses décrets restent à venir." },
      { title: "Responsable ou redevable", text: "Responsible : celui qui fait. Accountable : celui qui en répond. Dans un tableau RACI, plusieurs personnes peuvent faire, mais une seule en répond pour chaque tâche. Deux noms dans cette case, et chacun compte sur l’autre." },
      { title: "Qui porte quoi", text: "La direction fixe le cap, donne les moyens et répond du résultat. Le responsable de la sécurité (CISO) bâtit le programme, conseille et rend compte. Le propriétaire d’un actif (owner), côté métier, le classe et décide des accès. Le dépositaire (custodian), souvent l’informatique, applique et sauvegarde. L’utilisateur suit les règles. L’auditeur vérifie sans gérer ce qu’il contrôle." },
      { title: "La diligence ne s’arrête pas à la signature", text: "Vérifier un fournisseur avant de signer, c’est le début. La diligence continue : attestations relues chaque année, incidents suivis, droit d’audit utilisé. Un rapport vieux de trois ans ne prouve plus rien." },
      { title: "La personne prudente", text: "Le droit américain parle de prudent person rule : agir avec le soin d’une personne raisonnable à la même place. On ne demande pas l’infaillibilité. Un incident peut arriver malgré un comportement prudent, et la trace écrite de vos choix devient votre défense." },
      { title: "Une nuance de vocabulaire", text: "Les livres se contredisent sur ces deux mots, et la frontière est floue. La lecture la plus sûre à l’examen : due diligence = enquêter, planifier, vérifier ; due care = appliquer au quotidien. Si une question décrit une inaction devant un risque connu, c’est le due care qui manque." },
    ],
    specimen: { title: "Extrait du compte rendu du comité des risques", lines: [
      { code: "Point 3. Rapport d'audit du 4 mars : portail adhérents", note: "La direction a été informée, à une date précise. La diligence est établie." },
      { code: "Constat : version non maintenue, 1 faille critique", note: "Le risque est désormais connu. À partir d’ici, l’inaction se retournera contre la maison." },
      { code: "Décision : mise à jour avant le 30 mars. Budget : 18 000 €", note: "Une action, un délai, des moyens. Une décision sans budget n’en est pas une." },
      { code: "D'ici là : dépôt de fichiers coupé, surveillance renforcée", note: "Mesures d’attente : on coupe la fonction visée par la faille. Elles montrent que l’on n’a pas laissé la porte ouverte." },
      { code: "En répond : N. (directrice générale). Réalise : Oumar", note: "Une personne répond, une autre fait. La délégation ne déplace que la tâche." },
      { code: "Preuve attendue : rapport de nouveau test, 2 avril", note: "Le due care se prouve par un résultat vérifié, pas par une promesse." },
    ] },
    further: [
      { name: "Directive NIS 2, texte officiel", url: "https://eur-lex.europa.eu/eli/dir/2022/2555/oj?locale=fr", why: "L’article 20 fixe les devoirs des organes de direction." },
      { ...ATOUT, why: "Le rôle des dirigeants, étape par étape." },
      { name: "NIST SP 800-100", url: "https://csrc.nist.gov/pubs/sp/800/100/upd1/final", why: "Le manuel de sécurité pour les responsables, ancien mais clair sur les rôles." },
    ],
  },
  referentiels: {
    points: [
      { title: "ISO 27001 : la gestion se certifie", text: "Les exigences portent sur le système de gestion : contexte, risques, audit interne, revue de direction, amélioration. L’annexe A de l’édition 2022 liste 93 mesures en 4 thèmes. La déclaration d’applicabilité (SoA) dit lesquelles sont retenues ou écartées, et pourquoi." },
      { title: "CSF 2.0 : profils et niveaux", text: "La version de 2024 ajoute « Gouverner » aux cinq fonctions d’origine. Un profil décrit l’état actuel ou visé. Les niveaux (tiers), de 1 partiel à 4 adaptatif, qualifient la rigueur de la gestion du risque. Le NIST ne les présente pas comme une échelle de maturité à gravir à tout prix." },
      { title: "SP 800-53 : un catalogue, pas une liste à cocher", text: "La révision 5 compte 20 familles et reçoit des mises à jour mineures, comme la 5.2.0 d’août 2025. SP 800-53B propose trois listes de départ, selon l’impact : faible, modéré, élevé. SP 800-53A explique comment vérifier chaque mesure." },
      { title: "PCI DSS : le périmètre fait tout", text: "Douze exigences, version 4.0.1 fin 2026. Elles visent tout ce qui stocke, traite ou transmet des données de cartes, ou peut agir sur leur sécurité. Confier le paiement à un prestataire et segmenter le réseau réduisent ce périmètre. La responsabilité de vérifier reste." },
      { title: "COBIT et SABSA partent du métier", text: "COBIT sépare gouverner et gérer. L’ISACA a publié COBIT 7 en novembre 2026, après COBIT 2019 : 5 domaines et 40 objectifs. SABSA descend par couches, du besoin métier jusqu’au composant, et garde la trace qui relie chaque mesure à ce besoin." },
    ],
    specimen: { title: "Six codes du CSF 2.0, un par fonction", lines: [
      { code: "GV.RM-02", note: "Gouverner : l’appétence et la tolérance au risque sont établies, communiquées, tenues à jour." },
      { code: "ID.AM-01", note: "Identifier : l’inventaire du matériel géré par l’organisation est maintenu." },
      { code: "PR.DS-11", note: "Protéger : les sauvegardes sont créées, protégées, maintenues et testées." },
      { code: "DE.CM-01", note: "Détecter : les réseaux sont surveillés pour y trouver des événements potentiellement néfastes." },
      { code: "RS.CO-02", note: "Répondre : les parties prenantes, internes et externes, sont informées des incidents." },
      { code: "RC.RP-03", note: "Rétablir : l’intégrité des sauvegardes est vérifiée avant de s’en servir." },
    ] },
    further: [
      { ...CSF_FR, why: "Le document complet, court, avec toutes les catégories." },
      { name: "NIST SP 800-53, révision 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final", why: "Le catalogue, téléchargeable en tableur, et ses dernières mises à jour." },
      { ...PCI, why: "La version en vigueur et les documents d’accompagnement." },
    ],
  },
  "familles-droit": {
    points: [
      { title: "L’ordinateur : cible, arme ou témoin", text: "Il peut être la cible (intrusion, déni de service), l’outil (escroquerie, chantage) ou un simple témoin qui garde des traces. La distinction aide à choisir l’enquête et les preuves à saisir." },
      { title: "Des infractions communes à plusieurs pays", text: "La directive européenne 2013/40 fait punir l’accès illégal, l’atteinte à un système ou à ses données, l’interception et la fourniture d’outils à ces fins. La convention de Budapest (2001) porte la même idée bien au-delà de l’Europe et organise l’entraide. Aux États-Unis, le texte de base est le CFAA. L’attaquant étant souvent à l’étranger, la coopération décide du résultat." },
      { title: "La preuve, ici et là-bas", text: "« Au-delà du doute raisonnable » et « prépondérance » viennent du droit anglo-saxon, que l’examen suit. En France, le juge pénal statue selon son intime conviction, et le doute profite à l’accusé. L’idée reste la même : on exige plus avant de punir que pour réparer." },
      { title: "Loi, règlement, contrat, norme", text: "La loi est votée. Le règlement la précise. Le contrat lie ses signataires. Une norme est volontaire, jusqu’au jour où une loi ou un contrat la rend obligatoire : c’est le chemin suivi par PCI DSS." },
      { title: "Un prestataire ne prend pas l’amende à votre place", text: "Une clause peut prévoir qu’il vous rembourse une partie des pertes. Elle n’éteint pas vos obligations envers le régulateur ni envers les victimes. Et un plafond de responsabilité bas rend la clause presque symbolique : on le lit avant de signer." },
    ],
    specimen: { title: "Une clause de sécurité dans un contrat de paiement", lines: [
      { code: "12.1 Le Commerçant respecte la norme PCI DSS en vigueur.", note: "« En vigueur » : la version change sans que l’on resigne le contrat. Il faut donc la suivre." },
      { code: "12.2 Il remet chaque année son attestation de conformité.", note: "La preuve attendue : l’AOC (attestation of compliance). La date se note au calendrier." },
      { code: "12.3 Il prévient la Banque sans délai de toute compromission.", note: "Un délai contractuel, en plus du RGPD. Les deux courent en même temps." },
      { code: "12.4 La Banque peut imposer une enquête par un tiers agréé.", note: "L’enquêteur PCI (PFI) est indépendant de vous, et souvent à vos frais." },
      { code: "12.5 Les pénalités des réseaux de cartes lui sont refacturées.", note: "Ce n’est pas une amende de l’État : c’est une somme prévue au contrat." },
      { code: "12.6 La Banque peut suspendre le service.", note: "Pour un commerce, la sanction la plus lourde : ne plus encaisser." },
    ] },
    further: [
      { name: "Ministère de la Justice, cours et tribunaux", url: "https://www.justice.gouv.fr/justice-france/cours-tribunaux", why: "Civil, pénal, administratif : qui juge quoi en France." },
      { name: "Directive 2013/40 sur les attaques informatiques", url: "https://eur-lex.europa.eu/eli/dir/2013/40/oj?locale=fr", why: "Les infractions communes à l’Union, définies une par une." },
      { ...PCI, why: "L’exemple type d’une obligation née d’un contrat." },
    ],
  },
  "propriete-intellectuelle": {
    points: [
      { title: "Trois conditions pour un secret d’affaires", text: "Selon la directive européenne 2016/943 : l’information n’est pas connue du milieu, elle a une valeur parce qu’elle est secrète, et son détenteur prend des mesures raisonnables pour la garder. Sans mesures de protection, un juge peut dire qu’il n’y a pas de secret." },
      { title: "Un secret ne protège pas contre tout", text: "Un concurrent qui trouve la même idée seul, ou qui démonte un produit acheté légalement, n’a en principe rien volé. Un brevet, lui, bloquerait en principe aussi l’inventeur indépendant. C’est le prix de la discrétion." },
      { title: "À qui appartient le code ?", text: "En France, les droits patrimoniaux sur un logiciel écrit par un salarié dans ses fonctions, ou sur instruction, reviennent à l’employeur, sauf accord contraire. Un prestataire garde les siens tant qu’il ne les cède pas par écrit : la facture payée ne suffit pas. Aux États-Unis, l’œuvre du salarié (work made for hire) est à l’employeur, pour 95 ans après publication ou 120 ans après création, au plus court." },
      { title: "Quatre façons d’accepter une licence", text: "Un contrat négocié et signé. Une licence sous emballage (shrink-wrap), acceptée en ouvrant la boîte. Une licence cliquée (click-through). Les conditions d’un service cloud, acceptées à l’inscription. Dans tous les cas, on lit le nombre de postes, les usages permis et le droit d’audit de l’éditeur. Une copie installée sans droit peut engager l’entreprise, pas seulement le salarié." },
      { title: "Licences libres : permissives ou réciproques", text: "MIT, BSD et Apache 2.0 demandent surtout de garder les mentions. La GPL exige que ce que vous distribuez à partir de son code reste sous GPL. L’AGPL étend cette idée à l’usage par le réseau. Le risque n’est pas de les utiliser, c’est de ne pas le savoir." },
      { title: "Le chiffrement passe la douane", text: "L’arrangement de Wassenaar coordonne le contrôle des biens à double usage, civil et militaire. L’Union l’applique par le règlement 2021/821, les États-Unis par les règles EAR, et par ITAR pour l’armement. Aux États-Unis, montrer une technologie contrôlée à un étranger, même sur place, peut compter comme une exportation." },
    ],
    specimen: { title: "Lire la licence d’un composant", lines: [
      { code: "SPDX-License-Identifier: Apache-2.0", note: "Un identifiant normalisé en tête de fichier. Licence permissive, avec une clause sur les brevets." },
      { code: "Copyright 2026 Mutuelle Tamarin", note: "Le titulaire des droits. Cette mention informe : le droit d’auteur existe même sans elle." },
      { code: "\"license\": \"UNLICENSED\"", note: "Dans un paquet npm : aucun droit d’usage n’est donné. À ne pas confondre avec « Unlicense », qui donne presque tout." },
      { code: "\"license\": \"GPL-3.0-only\"", note: "Licence réciproque. La distribuer dans un produit fermé demande un avis juridique avant, pas après." },
      { code: "\"license\": \"AGPL-3.0-only\"", note: "Même un simple service en ligne peut obliger à proposer le code modifié à ses utilisateurs." },
      { code: "\"license\": \"SEE LICENSE IN LICENSE.txt\"", note: "Licence sur mesure. L’outil automatique ne saura pas conclure : quelqu’un doit lire." },
    ] },
    further: [
      { name: "OMPI, la propriété intellectuelle", url: "https://www.wipo.int/fr/web/about-ip", why: "Les grandes familles, expliquées en français par l’organisation mondiale." },
      { name: "Directive 2016/943 sur les secrets d’affaires", url: "https://eur-lex.europa.eu/eli/dir/2016/943/oj?locale=fr", why: "La définition à trois conditions, et ce qui reste permis." },
      { name: "Arrangement de Wassenaar", url: "https://www.wassenaar.org/", why: "Les listes de biens contrôlés, chiffrement compris." },
    ],
  },
  "vie-privee": {
    points: [
      { title: "Les principes de l’article 5", text: "Licéité, loyauté et transparence. Limitation des finalités. Minimisation. Exactitude. Limitation de la conservation. Intégrité et confidentialité. S’y ajoute la responsabilité (accountability) : il faut pouvoir démontrer que l’on respecte les autres." },
      { title: "Santé : deux clés, pas une", text: "Les données de santé, l’origine, les opinions ou la biométrie d’identification sont des catégories particulières. Leur traitement est interdit par principe. Il faut une base légale (article 6) et, en plus, une exception de l’article 9, comme le consentement explicite ou l’intérêt public de santé." },
      { title: "Sortir d’Europe", text: "Trois voies principales : une décision d’adéquation, des clauses contractuelles types, des règles internes de groupe (BCR). Avec les clauses, on évalue aussi la loi du pays d’arrivée. Pour les États-Unis, l’accord de 2023 ne vaut que pour les entreprises qui y ont adhéré. Le Tribunal de l’Union a rejeté un recours en septembre 2025 ; un pourvoi est en cours." },
      { title: "Ailleurs, d’autres logiques", text: "CCPA (Californie) : savoir, corriger, effacer, et s’opposer à la vente ou au partage. PIPL (Chine) : consentement très présent, sortie de données encadrée. POPIA (Afrique du Sud) : couvre aussi, parfois, une personne morale. HIPAA (États-Unis, cité au plan d’avril 2027) : la santé chez les soignants, les assureurs santé et leurs sous-traitants, pas dans n’importe quelle application." },
      { title: "Quand faut-il une analyse d’impact ?", text: "Si le traitement risque d’engendrer un risque élevé, on mène une AIPD (DPIA) avant de commencer. Des données de santé à grande échelle en sont un cas typique. Si le risque reste élevé malgré les mesures, on consulte l’autorité avant de lancer." },
    ],
    specimen: { title: "Une fiche du registre des traitements (article 30)", lines: [
      { code: "Traitement : remboursement des soins", note: "Une fiche par finalité, pas par logiciel. Deux buts font deux fiches." },
      { code: "Base légale : exécution du contrat (art. 6.1.b)", note: "Le consentement serait un mauvais choix : l’adhérent ne peut pas le retirer et être remboursé." },
      { code: "Données sensibles : actes médicaux, exception art. 9.2", note: "La seconde clé. Le paragraphe exact se choisit avec le juridique." },
      { code: "Destinataires : hébergeur (sous-traitant, art. 28)", note: "Un contrat fixe ses instructions, sa sécurité et l’alerte en cas de fuite." },
      { code: "Transfert hors UE : non", note: "À revérifier à chaque changement : un support technique lointain qui consulte la donnée est aussi un transfert." },
      { code: "Durée : définie par type de document, puis archivage", note: "« Illimitée » n’est pas une durée. La purge doit exister dans le système, pas seulement sur la fiche." },
      { code: "Mesures : rôles, chiffrement, journal des consultations", note: "Une description générale suffit ici. Le détail reste dans le dossier de sécurité." },
    ] },
    further: [
      { name: "CNIL, les six grands principes", url: "https://www.cnil.fr/fr/comprendre-le-rgpd/les-six-grands-principes-du-rgpd", why: "L’essentiel en une page, avec des exemples." },
      { name: "CNIL, transférer des données hors de l’UE", url: "https://www.cnil.fr/fr/les-outils-de-la-conformite/transferer-des-donnees-hors-de-lue", why: "Les outils de transfert et les pays reconnus." },
      { ...RGPD, why: "Articles 5, 6, 9, 15 à 22, 30, 35 et 44 à 49." },
    ],
  },
  "notification-violation": {
    points: [
      { title: "Une violation n’est pas seulement une fuite", text: "Perte de confidentialité, mais aussi d’intégrité ou de disponibilité. Un rançongiciel qui rend des dossiers illisibles sans les copier est déjà une violation. Une panne programmée ne l’est pas." },
      { title: "Quand la montre démarre", text: "Le responsable « a connaissance » quand il a un degré de certitude raisonnable. Une courte enquête pour confirmer est admise, l’aveuglement volontaire non. Si la fuite est chez un sous-traitant, le délai part en général quand celui-ci prévient. On compte en heures, week-end compris." },
      { title: "Trois raisons de ne pas écrire aux personnes", text: "Article 34 : les données étaient illisibles pour un tiers, par exemple bien chiffrées ; des mesures prises après coup écartent le risque élevé ; ou l’effort serait disproportionné, et une annonce publique remplace alors les courriers. L’autorité peut quand même exiger que l’on prévienne." },
      { title: "D’autres horloges tournent", text: "NIS 2, pour un incident important : alerte précoce sous 24 h, notification sous 72 h, rapport final au plus tard un mois après celle-ci. HIPAA, aux États-Unis : les personnes sans retard, et 60 jours au plus après la découverte ; dès 500 personnes, le ministère dans le même délai. Contrats et assurances ont les leurs. Une même nuit peut en déclencher quatre." },
      { title: "Un délai en discussion", text: "En novembre 2025, la Commission a proposé 96 h au lieu de 72, et une notification à l’autorité seulement en cas de risque élevé. Le Conseil a pris position en ce sens en octobre 2026. Fin décembre, le Parlement n’a pas voté : la règle reste 72 h. Ne pas notifier expose à une amende allant jusqu’à 10 millions d’euros ou 2 % du chiffre d’affaires mondial, le plus élevé des deux." },
    ],
    specimen: { title: "La notification initiale, envoyée à la 49e heure", lines: [
      { code: "Type : notification initiale (à compléter)", note: "L’article 33 permet d’envoyer les informations en plusieurs fois. On n’attend pas la fin de l’enquête." },
      { code: "Prise de connaissance : lundi 09 h 00", note: "Le point de départ. L’heure se justifie avec le ticket ou le compte rendu." },
      { code: "Nature : perte d'un portable, disque non chiffré", note: "Ce qui s’est passé, sans jargon. « Non chiffré » change toute la suite." },
      { code: "Personnes : environ 1 200 adhérents", note: "Un ordre de grandeur suffit. On corrigera." },
      { code: "Données : identité, numéro d'adhérent, actes médicaux", note: "Les catégories. Le mot « médicaux » fait pencher vers un risque élevé." },
      { code: "Conséquences probables : chantage, usurpation d'identité", note: "Ce que risquent les personnes, pas ce que risque la mutuelle." },
      { code: "Mesures : compte fermé, plainte, parc chiffré cette semaine", note: "Ce qui est fait, et ce qui empêchera la répétition." },
      { code: "Contact : dpo@tamarin.example", note: "Le délégué, ou un autre point de contact capable de répondre." },
    ] },
    further: [
      { name: "CNIL, violations de données : les règles à suivre", url: "https://www.cnil.fr/fr/violations-de-donnees-personnelles-les-regles-suivre", why: "La marche à suivre et le service de notification." },
      { ...RGPD, why: "Les articles 33 et 34, courts et lisibles." },
      { name: "CEPD, lignes directrices 9/2022", url: "https://www.edpb.europa.eu/documents/guidelines/guidelines-92022-on-personal-data-breach-notification-under-gdpr_en", why: "Quand la montre démarre, et comment juger le risque." },
    ],
  },
  "types-enquetes": {
    points: [
      { title: "Une panne aussi s’enquête", text: "L’enquête administrative cherche souvent une cause : pourquoi le serveur est-il tombé ? La preuve n’a pas à convaincre un juge, il faut surtout aller vite et corriger. On passe à un régime plus strict dès qu’une faute ou une infraction apparaît." },
      { title: "Civil : figer avant de fournir", text: "Dès qu’un procès est prévisible, on suspend les suppressions automatiques sur les données concernées : c’est le legal hold. Vient ensuite la recherche et la remise des documents (eDiscovery, dans les pays de common law). Une purge qui continue de tourner peut passer pour une destruction de preuve." },
      { title: "Police et entreprise : deux régimes", text: "Aux États-Unis, la police a en général besoin d’un mandat, sauf consentement ou urgence. Un employeur qui agit sur son propre matériel, après avoir prévenu, a plus de latitude. S’il agit à la demande de la police, il peut être tenu aux mêmes règles qu’elle." },
      { title: "Surveiller un salarié a ses limites", text: "En Europe, il faut une information préalable, un but légitime et une mesure proportionnée. Le matériel professionnel n’autorise pas tout : ce qui est identifié comme privé reste protégé. Une charte signée à l’embauche prouve que l’on a prévenu ; elle ne permet pas tout." },
      { title: "La cinquième catégorie", text: "Le plan d’examen de 2024 cite aussi les normes du secteur. Exemple : après une fuite de cartes, les réseaux de paiement peuvent exiger un enquêteur PCI (PFI), que l’entreprise paie sans pouvoir le diriger. Le plan d’avril 2027 ne nomme plus que les quatre autres." },
    ],
    specimen: { title: "L’ordre de mission d’une enquête interne", lines: [
      { code: "Référence : ENQ-2026-07. Type : administrative", note: "Le cadre est écrit au départ. S’il change, on ouvre un nouveau document." },
      { code: "Demandeur : direction générale, avis du juridique", note: "Une enquête sur une personne ne se lance pas à l’initiative d’un technicien." },
      { code: "Objet : copies de dossiers, nuits du 3 au 6 mars", note: "Un fait et une période. « Surveiller Monsieur X » n’est pas un objet." },
      { code: "Périmètre : journaux du serveur, poste professionnel", note: "Ce que l’on peut regarder. Le téléphone personnel n’y est pas." },
      { code: "Méthode : copie bit à bit, SHA-256, registre de possession", note: "Une rigueur de niveau pénal, pour ne fermer aucune porte." },
      { code: "Informés : 3 personnes, liste jointe", note: "Le moins possible. On protège la preuve, et aussi une personne peut-être innocente." },
      { code: "Arrêt : au premier indice d'infraction, retour au juridique", note: "La limite est fixée d’avance. L’équipe sait quand elle doit poser le stylo." },
    ] },
    further: [
      { name: "CNIL, comment se passe un contrôle", url: "https://www.cnil.fr/fr/comment-se-passe-un-controle-de-la-cnil", why: "Une enquête réglementaire vue de l’intérieur, droits et devoirs compris." },
      { name: "NIST SP 800-86", url: "https://csrc.nist.gov/pubs/sp/800/86/final", why: "Collecter, examiner, analyser, rendre compte : la méthode technique." },
      { name: "PCI SSC, enquêteurs PFI", url: "https://www.pcisecuritystandards.org/program_training_and_qualification/pci_forensic_investigator/", why: "L’exemple d’une enquête exigée par un secteur." },
    ],
  },
  "hierarchie-documents": {
    points: [
      { title: "Trois portées, trois natures", text: "Une politique peut couvrir toute l’organisation, un sujet (messagerie, télétravail) ou un seul système. Les manuels distinguent aussi la politique réglementaire, imposée par une loi, la politique consultative, qui dit les conduites attendues et leurs suites, et la politique informative." },
      { title: "« Doit », « devrait », « peut »", text: "La RFC 2119 fixe ces mots dans les textes techniques. MUST : obligatoire. SHOULD : on s’en écarte avec une bonne raison, pesée. MAY : au choix. Dans une norme interne, choisissez un mot et gardez-le. « Il convient de » laisse place à la dispute." },
      { title: "Une référence s’adapte", text: "Une baseline externe, comme celles du CIS ou du NIST, se règle en deux temps : retirer ce qui ne concerne pas votre système (scoping), puis ajuster le reste (tailoring). Chaque écart est écrit. Sinon, personne ne sait plus si c’était un choix ou un oubli." },
      { title: "Un document vit", text: "Auteur, version, date de revue, public visé, et ce qu’il remplace. On le revoit à date fixe et après un événement : nouvelle loi, incident, réorganisation. Une politique que personne n’applique peut nuire en justice : elle prouve que l’on savait." },
      { title: "Lue, comprise, acceptée", text: "Une règle inconnue du salarié s’applique mal. On la diffuse, on forme, et l’on garde la preuve de l’accord : charte d’utilisation (AUP) signée à l’arrivée, puis rappelée. La politique prévoit aussi ce qui arrive en cas d’écart." },
    ],
    specimen: { title: "Le même sujet, de la politique au clavier", lines: [
      { code: "POL-01, 3 : L'administration des serveurs est protégée.", note: "Politique : l’intention. Aucune technologie, donc rien qui vieillisse." },
      { code: "NOR-07, 2.1 : Connexion par clé, jamais par mot de passe.", note: "Norme : une exigence que l’on peut vérifier par oui ou par non." },
      { code: "REF-LNX : PasswordAuthentication no", note: "Référence minimale : la ligne exacte du fichier sshd_config, identique sur tous les serveurs Linux. On y coupe aussi KbdInteractiveAuthentication, l’autre voie vers un mot de passe." },
      { code: "PRO-22, étape 4 : sudo sshd -t", note: "Procédure : on vérifie d’abord la syntaxe du fichier. La commande reste muette si tout va bien." },
      { code: "PRO-22, étape 5 : sudo systemctl reload ssh", note: "Puis on recharge (nom du service sous Debian et Ubuntu), en gardant une session ouverte au cas où." },
      { code: "GUI-03 : Une clé matérielle est conseillée.", note: "Guide : un conseil. Ne pas le suivre n’est pas un écart." },
      { code: "DER-2026-014 : serveur des badges, jusqu'au 30/06/2027", note: "Dérogation : un système, une date de fin, une signature. Pas une règle nouvelle." },
    ] },
    further: [
      { name: "ANSSI, élaborer une charte informatique", url: "https://messervices.cyber.gouv.fr/guides/guide-delaboration-dune-charte-dutilisation-des-moyens-informatiques-et-des-outils", why: "Un document que chaque salarié signe, expliqué article par article." },
      { name: "SANS, modèles de politiques", url: "https://www.sans.org/information-security-policy", why: "Des trames gratuites à adapter, sujet par sujet." },
      { name: "CIS Benchmarks", url: "https://www.cisecurity.org/cis-benchmarks", why: "Des références minimales prêtes, produit par produit." },
    ],
  },
  "analyse-risques": {
    points: [
      { title: "Des chiffres qui n’en sont pas", text: "Dans une matrice 5 × 5, « 4 » n’est pas le double de « 2 » : ce sont des rangs. Multiplier les notes aide à classer, sans donner une mesure. Deux risques notés 5 (rare et catastrophique, fréquent et bénin) appellent des réponses très différentes." },
      { title: "La carte du NIST penche", text: "SP 800-30 croise vraisemblance et impact sans multiplier. Un événement très probable à impact très faible reste « très faible ». Un événement très improbable à impact très élevé reste « faible ». La case est un choix de gouvernance : chaque organisation doit écrire la sienne." },
      { title: "Brut, puis net", text: "Le risque inhérent se juge sans les mesures, le risque résiduel avec elles. L’écart montre ce que valent vos mesures. Le noter permet de repérer une protection dont tout dépend, et qu’il faut surveiller de près." },
      { title: "Faire parler les experts sans les influencer", text: "Méthode Delphi : chacun répond seul et de façon anonyme, on partage les réponses, on recommence jusqu’à un accord. Le chef ou le plus bavard ne fait plus pencher la salle. C’est plus long, et l’examen aime la nommer." },
      { title: "Partir de l’actif, ou de l’événement", text: "L’approche par les actifs est précise mais longue. L’approche par les événements part d’un scénario, « nos dossiers sont vendus », et parle mieux à la direction. ISO 27005 décrit les deux et permet de les combiner. EBIOS RM pousse la seconde." },
    ],
    specimen: { title: "Un risque écrit pour être compris", lines: [
      { code: "Actif : salle des serveurs, sous-sol", note: "Un objet précis, avec un propriétaire. « L’informatique » serait trop vaste." },
      { code: "Menace : forte pluie, crue du ruisseau", note: "Un événement naturel. On ne peut pas agir sur lui." },
      { code: "Vulnérabilité : soupirail sans joint, pas de capteur d'eau", note: "Deux faiblesses, donc deux endroits où agir." },
      { code: "Vraisemblance : 4/5 (deux alertes en trois ans)", note: "La note s’appuie sur un fait. Sans la parenthèse, personne ne pourrait la discuter." },
      { code: "Impact : 4/5 (remboursements arrêtés 3 jours)", note: "Dit avec les mots du métier, pas « disques hors service »." },
      { code: "Risque brut : élevé. Après pompe et capteur : modéré", note: "Avant et après les mesures. C’est l’écart qui défend le budget." },
    ] },
    further: [
      { name: "NIST SP 800-30, révision 1", url: "https://csrc.nist.gov/pubs/sp/800/30/r1/final", why: "La démarche complète, avec toutes les échelles et la carte de croisement." },
      { ...EBIOS, why: "La méthode française, par ateliers et par scénarios." },
      { name: "NCSC, Risk management", url: "https://www.ncsc.gov.uk/collection/risk-management", why: "Un regard critique et pratique sur les méthodes et leurs limites." },
    ],
  },
  "calcul-pertes": {
    points: [
      { title: "Que vaut un actif ?", text: "Pas seulement son prix d’achat. On ajoute le remplacement, les données à refaire, l’activité perdue, les pénalités. Pour un serveur à 5 000 € qui porte la paie, le matériel est la plus petite ligne. C’est le métier qui donne le chiffre." },
      { title: "EF peut dépasser l’intuition", text: "Le facteur d’exposition est la part de valeur perdue lors d’un incident. Un incendie peut détruire 60 % d’un bâtiment, un vol de portable 100 % de ce portable. Une mesure peut réduire EF (un extincteur), ARO (une serrure), ou les deux." },
      { title: "Même ALE, deux mondes", text: "1 000 € perdus cent fois par an, ou 10 millions une fois par siècle : l’ALE est de 100 000 € dans les deux cas. Le premier s’absorbe, le second peut fermer la maison. L’ALE est une moyenne ; elle ne dit rien de la pire année." },
      { title: "Des fourchettes plutôt qu’un point", text: "Les méthodes plus fines, comme FAIR, demandent un minimum, un maximum et une valeur probable, puis simulent des milliers d’années (Monte-Carlo). On obtient : « une chance sur dix de perdre plus de 300 000 € ». C’est plus honnête qu’un chiffre rond." },
      { title: "Le coût caché d’une mesure", text: "Achat réparti sur sa durée de vie, maintenance, formation, temps perdu par les utilisateurs. À l’examen, prenez les chiffres donnés et rien d’autre. Dans la vraie vie, une mesure rentable sur le papier mais contournée chaque jour ne vaut rien." },
    ],
    specimen: { title: "Le calcul d’Idriss pour l’inondation", lines: [
      { code: "SLE = 200 000 × 0,40 = 80 000 €", note: "Une inondation abîmerait 40 % de la salle. Voilà le prix d’une seule." },
      { code: "ARO = 1 / 2 = 0,5", note: "Une fois tous les deux ans. On convertit toujours en « fois par an »." },
      { code: "ALE avant = 80 000 × 0,5 = 40 000 €", note: "Le coût moyen par an si l’on ne fait rien. Certaines années 0, d’autres 80 000." },
      { code: "ALE après = 80 000 × 0,1 = 8 000 €", note: "Avec la pompe, une inondation tous les dix ans. Ici, la mesure agit sur ARO, pas sur EF." },
      { code: "Coût annuel de la pompe = 12 000 €", note: "Achat réparti, entretien, essai deux fois par an." },
      { code: "Valeur = 40 000 - 8 000 - 12 000 = 20 000 €", note: "Positive : la pompe se justifie. Au-delà de 32 000 € par an, elle coûterait plus qu’elle ne rapporte." },
    ] },
    further: [
      { name: "NIST IR 8286A, révision 1", url: "https://csrc.nist.gov/pubs/ir/8286/a/r1/final", why: "SLE, ALE, estimation en trois points et simulation, avec des exemples." },
      { name: "The Open Group, Open FAIR", url: "https://www.opengroup.org/open-fair", why: "Le vocabulaire et la méthode pour chiffrer un risque en fourchettes." },
      { ...ATOUT, why: "En français : relier le risque numérique aux enjeux de l’organisation." },
    ],
  },
  "reponse-risque": {
    points: [
      { title: "Trois mots que l’on mélange", text: "Capacité : ce que l’organisation peut perdre sans disparaître. Appétence : ce qu’elle veut bien risquer pour atteindre ses buts. Tolérance : l’écart admis, sujet par sujet, et mesurable. Exemple : « aucune fuite de données de santé », puis « arrêt de 4 h par an au plus »." },
      { title: "Une formule à connaître", text: "Risque total = menaces × vulnérabilités × valeur de l’actif. Risque résiduel = risque total − ce que les contrôles couvrent. Ce ne sont pas de vrais calculs, mais des phrases. Le résiduel n’est jamais nul tant que l’activité continue." },
      { title: "Une assurance pose ses conditions", text: "Double authentification, sauvegardes testées, correctifs : la réponse au questionnaire engage. Une déclaration inexacte peut faire tomber la garantie. Lisez les exclusions, la franchise, le plafond, et les prestataires que l’assureur impose en cas de crise." },
      { title: "Le NIST en compte cinq, l’ISO davantage", text: "SP 800-39 cite accepter, éviter, réduire, partager et transférer. ISO 31000 ajoute l’idée de prendre un risque pour saisir une occasion. À l’examen, partager et transférer se confondent souvent. La dissuasion apparaît parfois comme une réponse à part ; ignorer reste toujours faux." },
      { title: "La réponse crée ses propres risques", text: "Externaliser réduit un risque et en ouvre un autre : la dépendance. Chiffrer protège du vol et crée le risque de perdre la clé. On réévalue donc après la mesure, avant de fermer la ligne." },
    ],
    specimen: { title: "Une acceptation de risque qui tient la route", lines: [
      { code: "R-031 : outil de planning sans mise à jour éditeur", note: "Le risque a un numéro. Il existe au registre avant et après la décision." },
      { code: "Niveau résiduel : modéré. Tolérance : faible", note: "Au-dessus de la tolérance : cela dit tout de suite à quel niveau la décision doit monter." },
      { code: "Raison : remplacement prévu en septembre 2027", note: "Pourquoi l’on n’agit pas tout de suite. « Trop cher » seul ne suffirait pas." },
      { code: "Mesures d'attente : réseau isolé, aucune donnée de santé", note: "Accepter ne veut pas dire laisser faire." },
      { code: "Valable jusqu'au : 30/09/2027, revue en mars", note: "Une acceptation sans date de fin devient un oubli." },
      { code: "Signé : Nadège. Avis sécurité : réservé, joint", note: "La direction décide, la sécurité écrit son avis. Un désaccord noté protège tout le monde." },
    ] },
    further: [
      { name: "NIST SP 800-39", url: "https://csrc.nist.gov/pubs/sp/800/39/final", why: "Cadrer, évaluer, répondre, surveiller, à trois niveaux de l’organisation." },
      { name: "NIST, définition de l’appétence", url: "https://csrc.nist.gov/glossary/term/risk_appetite", why: "Les définitions officielles, pour la distinguer de la tolérance." },
      { name: "ANSSI, l’homologation de sécurité", url: "https://messervices.cyber.gouv.fr/guides/lhomologation-de-securite-des-systemes-dinformation", why: "La façon française de faire signer le risque restant." },
    ],
  },
  "types-controles": {
    points: [
      { title: "Le but, pas l’objet", text: "Un chien de garde dissuade s’il se voit, empêche s’il barre la route, détecte s’il aboie. L’examen donne un indice dans la phrase : « pour décourager », « pour repérer », « pour rétablir ». C’est cet indice qui décide, pas le matériel." },
      { title: "IDS et IPS, à un fil près", text: "L’IDS regarde une copie du trafic et alerte : détectif. L’IPS est sur le passage et bloque : préventif. Un IDS qui fait ajouter une règle au pare-feu devient en partie correctif. Le même logiciel peut jouer les deux rôles selon son branchement." },
      { title: "Moins de types ailleurs", text: "ISO 27002, édition 2022, ne retient que trois types : préventif, détectif, correctif. Les sept de l’examen sont plus fins. La récupération y rejoint souvent le correctif : corriger arrête le problème, récupérer ramène le service à la normale." },
      { title: "Compenser n’est pas bricoler", text: "Dans PCI DSS, une mesure compensatoire doit répondre à l’intention de l’exigence, offrir une protection comparable, aller au-delà des autres exigences et couvrir le risque ajouté par l’écart. Elle est documentée et réexaminée chaque année. Elle ne rattrape pas une tâche oubliée hier, et « nous n’avons pas eu le temps » n’est pas une contrainte acceptable." },
      { title: "Un contrôle se vérifie de trois façons", text: "SP 800-53A : examiner (lire la règle, le réglage), interroger (demander aux personnes), tester (essayer pour de bon). Un contrôle peut être bien conçu et ne pas fonctionner. On juge donc la conception, puis l’efficacité dans la durée." },
    ],
    specimen: { title: "Une nuit sur le parking, contrôle par contrôle", lines: [
      { code: "22:14:03 LUM-01 projecteur allumé, présence", note: "Dissuasif : la lumière dit « on vous voit ». Son capteur est aussi un détecteur." },
      { code: "22:14:40 PORTE-B badge inconnu, porte fermée", note: "Préventif : la serrure n’a pas cédé. La ligne de journal, elle, est détective." },
      { code: "22:16:12 VIT-03 bris de vitre, alarme", note: "Détectif : l’intrus est entré, on le sait. Rien ne l’a encore arrêté." },
      { code: "22:19:55 RONDE gardien sur place, intrus parti", note: "Correctif : une personne met fin à l’incident. Sans elle, l’alarme aurait sonné dans le vide." },
      { code: "23:05:00 VIT-03 panneau provisoire posé", note: "Compensatoire : la vitre est absente, le panneau la remplace en attendant. On peut aussi y lire un correctif : le but écrit tranche." },
      { code: "08:30:00 POSTE-12 restauré depuis la sauvegarde", note: "Récupération : le poste emporté est remplacé, le service reprend." },
    ] },
    further: [
      { name: "NIST SP 800-53A, révision 5", url: "https://csrc.nist.gov/pubs/sp/800/53/a/r5/final", why: "Comment examiner, interroger et tester chaque contrôle." },
      { name: "ANSSI, guide d’hygiène informatique", url: "https://messervices.cyber.gouv.fr/guides/guide-dhygiene-informatique", why: "Des mesures de base, bon terrain pour s’exercer à les classer." },
      { ...PCI, why: "La norme, dont une annexe encadre les mesures compensatoires." },
    ],
  },
  "cadres-risque": {
    points: [
      { title: "Ce que l’on signe à la sixième étape", text: "Le responsable (authorizing official) lit le plan de sécurité (SP 800-18 Rev. 2), le rapport d’évaluation et le plan d’action (POA&M). Il peut autoriser l’exploitation (ATO), autoriser l’usage d’un service déjà évalué ailleurs (ATU), autoriser des mesures communes à plusieurs systèmes, ou dire non." },
      { title: "De la photo au film", text: "Une autorisation était jadis revue tous les trois ans. Avec une surveillance continue solide, le NIST décrit une autorisation permanente (ongoing authorization) : la décision est revue au fil des mesures et des événements, pas seulement à une date." },
      { title: "ISO 31000 et ISO 27005", text: "ISO 31000 (édition 2018, révision en cours) donne principes, cadre et processus pour tout risque. On ne s’y certifie pas. ISO 27005 (2022) l’applique à la sécurité de l’information et sert souvent à remplir l’exigence de gestion du risque d’ISO 27001." },
      { title: "EBIOS RM en cinq ateliers", text: "Cadrage et socle de sécurité, sources de risque, scénarios stratégiques, scénarios opérationnels, traitement du risque. L’idée : les règles de base traitent le courant, et l’on garde l’analyse fine pour les attaques ciblées, partenaires compris." },
      { title: "FAIR et OCTAVE", text: "FAIR découpe le risque en fréquence des pertes et ampleur des pertes, puis chiffre. OCTAVE est menée par les équipes de l’organisation, sans dépendre d’un cabinet. Sa version allégée, Allegro, se centre sur l’information et suit huit étapes. Ces méthodes se combinent avec un cadre comme le RMF." },
    ],
    specimen: { title: "Une décision d’autorisation, lue ligne à ligne", lines: [
      { code: "System: portail-adherents   Impact: MODERATE", note: "Le système et sa catégorie, venus de l’étape 2. Elle fixe la profondeur des contrôles." },
      { code: "Assessment: 112 controls, 4 findings open", note: "Le résultat de l’étape 5. Quatre écarts connus, donc à suivre." },
      { code: "POA&M: 4 items, last due 2027-03-31", note: "Le plan d’action : chaque écart a un responsable et une date." },
      { code: "Residual risk: acceptable for the mission", note: "Le jugement du responsable. Il se fonde sur les faits, il ne vient pas d’un calcul automatique." },
      { code: "Decision: ATO with conditions", note: "Autorisé, sous conditions. Si l’une tombe, l’autorisation peut être retirée." },
      { code: "Expires: 2027-12-31, or on major change", note: "Une date, ou un changement majeur : la première des deux remet le dossier sur la table." },
      { code: "Signed: authorizing official", note: "Un haut responsable. Ni l’administrateur, ni celui qui a fait l’évaluation." },
    ] },
    further: [
      { name: "NIST, les étapes du RMF", url: "https://csrc.nist.gov/projects/risk-management/about-rmf", why: "Les sept étapes, avec les documents utiles pour chacune." },
      { ...EBIOS, why: "Le guide français, complété par des fiches pratiques." },
      { name: "SEI, OCTAVE Allegro", url: "https://www.sei.cmu.edu/library/introducing-octave-allegro-improving-the-information-security-risk-assessment-process/", why: "La méthode allégée, avec ses fiches à remplir." },
    ],
  },
  "suivi-risque": {
    points: [
      { title: "Avancé ou retardé", text: "Un indicateur avancé (leading) bouge avant l’incident : correctifs en retard, comptes sans second facteur. Un indicateur retardé (lagging) le constate : incidents, pertes. Un KRI utile est surtout avancé. Il a une source, une fréquence, un seuil et quelqu’un qui réagit." },
      { title: "La surveillance continue selon le NIST", text: "SP 800-137 suit six étapes : définir la stratégie, établir le programme, le mettre en œuvre, analyser et rendre compte, répondre, revoir. « Continue » ne veut pas dire « chaque seconde » : chaque contrôle est vérifié à un rythme qui convient au risque." },
      { title: "Des niveaux de maturité", text: "Le CMMI les numérote de 1 à 5 : initial, géré, défini, géré quantitativement, optimisé, avec un niveau 0 dans ses versions récentes. Pour le risque (RMM), les noms varient ; on lit souvent : improvisé, préliminaire, défini, intégré, optimisé. Le bon niveau n’est pas forcément le cinquième : il dépend de l’enjeu." },
      { title: "Un même risque, deux lectures", text: "L’équipe suit le détail. La direction veut la tendance, le dépassement et la décision attendue. Le NIST IR 8286 décrit comment les registres de chaque système remontent vers le registre de l’organisation, sans se noyer dans mille lignes." },
      { title: "Quand rouvrir le dossier", text: "À date fixe, et sur événement : nouveau fournisseur, rachat, incident chez un concurrent, faille exploitée, changement de loi. Une ligne dont le niveau n’a pas bougé depuis trois ans est rarement stable : elle est plutôt oubliée." },
    ],
    specimen: { title: "Une ligne du registre, dépliée", lines: [
      { code: "ID : R-017   Catégorie : postes nomades", note: "Un numéro stable. Le titre peut changer, le numéro non." },
      { code: "Scénario : portable volé, faille connue, dossiers lus", note: "Une cause, un chemin, une conséquence. « Vol » seul ne dirait pas ce que l’on perd." },
      { code: "Propriétaire : Oumar   Réponse : réduire", note: "Une personne, pas un service. Et l’une des quatre réponses." },
      { code: "Résiduel : modéré   Tolérance : modérée", note: "Dans les limites pour l’instant. C’est le signal ci-dessous qui dira si cela change." },
      { code: "KRI : portables en retard de correctif > 30 jours", note: "Un signal avancé, mesuré sans interroger personne." },
      { code: "Seuils : orange 5 %, rouge 10 %   Mesure : 7 %", note: "Sept est entre les deux : orange. Le propriétaire est prévenu, la direction pas encore." },
      { code: "Prochaine revue : 15/03/2027, ou au rouge", note: "Une date et un déclencheur. Le premier des deux compte." },
    ] },
    further: [
      { name: "NIST SP 800-137", url: "https://csrc.nist.gov/pubs/sp/800/137/final", why: "Bâtir une surveillance continue, étape par étape." },
      { name: "NIST IR 8286, révision 1", url: "https://csrc.nist.gov/pubs/ir/8286/r1/final", why: "Relier le registre cyber à celui de toute l’organisation." },
      { name: "ANSSI, guide relatif à la maturité SSI", url: "https://messervices.cyber.gouv.fr/guides/guide-relatif-la-maturite-ssi", why: "Six niveaux, de 0 à 5, pour situer ses processus. Ancien, toujours pertinent selon l’ANSSI." },
    ],
  },
};
