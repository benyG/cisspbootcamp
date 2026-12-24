import type { Details } from "../types";

/** Domain 7, "Allons dans les détails". Rooms: cellule, entretien. */

const NIST_61 = { name: "NIST SP 800-61 Rev. 3", url: "https://csrc.nist.gov/pubs/sp/800/61/r3/final" };
const CERTFR = { name: "CERT-FR, les bons réflexes en cas d’intrusion", url: "https://cert.cyber.gouv.fr/les-bons-reflexes-en-cas-dintrusion-sur-un-systeme-dinformation/" };
const ANSSI_ADMIN = { name: "ANSSI, administration sécurisée des systèmes d’information", url: "https://messervices.cyber.gouv.fr/guides/recommandations-relatives-ladministration-securisee-des-si" };
const ANSSI_INV = { name: "ANSSI, investigation et qualification d’incidents", url: "https://messervices.cyber.gouv.fr/guides/investigation-qualification-incidents" };
const NIST_86 = { name: "NIST SP 800-86", url: "https://csrc.nist.gov/pubs/sp/800/86/final" };
const NIST_128 = { name: "NIST SP 800-128", url: "https://csrc.nist.gov/pubs/sp/800/128/upd1/final" };

export const DETAILS: Record<string, Details> = {
  "reponse-incident": {
    points: [
      { title: "Événement, alerte, incident", text: "Un événement est tout fait observable : une connexion, un fichier créé. Une alerte est un événement qu’un outil juge suspect. Un incident menace réellement la confidentialité, l’intégrité ou la disponibilité, ou viole la politique. Le critère de passage s’écrit d’avance : à deux heures du matin, on applique, on ne débat pas." },
      { title: "Deux découpages, une même histoire", text: "La Rev. 2 du NIST comptait quatre phases : préparation ; détection et analyse ; confinement, éradication et reprise ; activité après l’incident. La Rev. 3 suit les six fonctions du CSF 2.0. Govern, Identify et Protect préparent. Detect, Respond et Recover agissent. L’amélioration se nourrit de toutes, en continu." },
      { title: "Contenir a un prix", text: "Isoler tôt limite les dégâts, mais alerte l’intrus et arrête un service. Attendre pour l’observer peut se défendre, avec un risque pour les données. L’ANSSI décrit l’isolement complet comme un arbitrage de décideurs, souvent favorable face à un rançongiciel, rarement tenable longtemps sur un grand périmètre." },
      { title: "Reprise et remédiation se chevauchent", text: "La liste d’examen place la reprise avant la remédiation. Sur le terrain, rouvrir une machine dont la faille est béante invite l’intrus à revenir. On ferme donc au moins la porte connue avant de rouvrir, puis on traite la cause de fond : architecture, comptes, procédure." },
      { title: "Des durées, avec leur définition", text: "MTTD : temps moyen pour détecter. MTTC : pour contenir. MTTR change de sens selon les auteurs : réparer, répondre, rétablir. Écrivez la définition à côté du chiffre, sinon deux équipes comparent des durées différentes. Regardez aussi la médiane : un seul incident très long fausse une moyenne." },
      { title: "Qui a le droit de couper ?", text: "Le plan donne l’autorité d’avance : qui isole un poste, qui arrête un service vital, qui remplace l’absent. Dans les rôles décrits par le NIST, la direction peut garder les décisions à fort impact, comme arrêter ou reconstruire un service critique. L’analyste ne doit pas chercher un accord pendant que les fichiers se chiffrent." },
    ],
    specimen: { title: "Le journal de bord d’une nuit (heures UTC)", lines: [
      { code: "02:07Z DET  alerte EDR : poste CPT-014, 312 fichiers renommés en 40 s", note: "Détection. Un fait mesuré, pas une interprétation. L’analyste vérifie avant de parler d’incident." },
      { code: "02:15Z RSP  INC-2026-031 ouvert, gravité 2, pilote : Oumar", note: "Réponse. Un numéro, une gravité, un seul pilote. Huit minutes depuis l’alerte." },
      { code: "02:21Z MIT  CPT-014 isolé par l'EDR, laissé allumé ; compte idriss suspendu", note: "Atténuation. L’isolement coupe le réseau. La mémoire, elle, reste disponible pour l’enquête." },
      { code: "02:48Z RPT  Nadège et le juriste prévenus par téléphone", note: "Rapport. Hors bande, puisque la messagerie est peut-être surveillée." },
      { code: "05:30Z RCV  partage Factures restauré, copie du 22/12 21:00Z, vérifiée", note: "Reprise. Ce qui a été écrit entre 21 h 00 et 2 h 07 est à ressaisir : c’est la perte de données réelle (RPO constaté)." },
      { code: "09:10Z RMD  CHG-1180 : macros venues d'Internet bloquées partout", note: "Remédiation. La porte d’entrée est fermée sur tous les postes, par une demande de changement." },
      { code: "J+6    LSN  revue : 5 actions, chacune avec un nom et une date", note: "Leçons. Une action sans responsable ni échéance ne se fera pas." },
    ] },
    further: [
      { ...NIST_61, why: "La version en vigueur : la réponse aux incidents rangée dans le CSF 2.0, avec les rôles de chacun." },
      { ...CERTFR, why: "La première heure en français : qualifier, endiguer, préserver les traces, demander de l’aide, déclarer." },
      { ...ANSSI_INV, why: "Un guide de septembre 2026 pour les décideurs : isoler, observer ou reconstruire, et ce que coûte chaque choix." },
    ],
  },
  "signalement-incident": {
    points: [
      { title: "Quand commence le compte à rebours ?", text: "Le RGPD parle de prise de connaissance. Le comité européen (CEPD) la situe au moment où l’on a un degré raisonnable de certitude que des données ont été compromises. Une courte vérification est admise. Fermer les yeux ne l’est pas. Passé 72 heures, la notification reste due, avec les raisons du retard." },
      { title: "NIS 2 : trois rendez-vous", text: "Pour un incident important, la directive prévoit une alerte précoce sous 24 heures, une notification sous 72 heures, puis un rapport final un mois au plus tard après cette notification. En France, la loi Résilience, votée le 15 décembre 2026, reprend ces délais, avec l’ANSSI comme autorité. À cette date, elle attend sa promulgation et ses décrets." },
      { title: "DORA : le secteur financier", text: "Pour les entités financières visées, première notification sous 4 heures après le classement en incident majeur, et au plus tard 24 heures après la prise de connaissance. Rapport intermédiaire au plus tard 72 heures après elle, rapport final au plus tard un mois après l’intermédiaire. Si le classement arrive après ces 24 heures, il reste 4 heures pour notifier." },
      { title: "Le sous-traitant a sa propre obligation", text: "Il prévient le responsable du traitement dans les meilleurs délais après avoir découvert la violation. Le RGPD ne donne pas de chiffre : c’est le contrat qui doit en donner un, 24 heures par exemple. La décision de notifier reste au responsable du traitement, même s’il délègue l’envoi." },
      { title: "La plainte et l’assurance", text: "En France, un professionnel n’est indemnisé que s’il dépose plainte au plus tard 72 heures après avoir eu connaissance de l’attaque (article L. 12-10-1 du Code des assurances, créé en 2023). Un changement a été demandé en 2026, mais la loi Résilience n’y touche pas. Le contrat fixe aussi un délai pour prévenir l’assureur : son numéro va dans la fiche d’urgence." },
      { title: "Ce que dit un bon premier message", text: "Ce que l’on sait, ce que l’on ne sait pas encore, ce que l’on fait, ce que chacun peut faire, et l’heure du prochain point. Pas de supposition sur l’auteur. Une phrase démentie le lendemain coûte plus cher qu’un « nous ne le savons pas encore »." },
    ],
    specimen: { title: "Une première notification, champ par champ", lines: [
      { code: "connaissance: 2026-12-23T06:40:00+01:00", note: "Le point de départ du délai de 72 heures, avec le fuseau. Il doit concorder avec le journal de bord." },
      { code: "nature: confidentialité", note: "Une violation peut toucher la confidentialité, l’intégrité ou la disponibilité, parfois plusieurs. Un chiffrement par rançongiciel en est une aussi." },
      { code: "personnes: environ 4200 adhérents", note: "Un ordre de grandeur suffit au départ. Il sera précisé." },
      { code: "données: nom, adresse, n° de contrat ; santé : en cours de vérification", note: "On distingue l’établi de l’incertain. Des données de santé feraient monter le niveau de risque." },
      { code: "conséquences: hameçonnage ciblé, usurpation d'identité", note: "Vu du côté des personnes, pas de l’entreprise. C’est ce qui décide s’il faut les prévenir." },
      { code: "mesures: compte suspendu, lien de partage fermé, copie retirée", note: "Ce qui est déjà fait pour arrêter la fuite et en limiter les effets." },
      { code: "contact: dpo@tamarin.example", note: "Un point de contact, en général le délégué à la protection des données." },
      { code: "étape: notification initiale, complément prévu le 2026-12-28", note: "La notification par étapes est prévue par le RGPD quand tout n’est pas encore connu." },
    ] },
    further: [
      { name: "CNIL, les règles à suivre en cas de violation", url: "https://www.cnil.fr/fr/violations-de-donnees-personnelles-les-regles-suivre", why: "Risque, risque élevé, registre, sous-traitant : qui doit faire quoi, et quand." },
      { name: "CEPD, lignes directrices 9/2022", url: "https://www.edpb.europa.eu/documents/guidelines/guidelines-92022-on-personal-data-breach-notification-under-gdpr_en", why: "La lecture européenne de la « prise de connaissance », avec des exemples." },
      { name: "ANSSI, communication de crise cyber", url: "https://messervices.cyber.gouv.fr/guides/anticiper-et-gerer-sa-communication-de-crise-cyber", why: "Dix fiches et une liste de contrôle pour préparer ses messages avant la crise." },
    ],
  },
  "collecte-preuves": {
    points: [
      { title: "Les types de preuve", text: "Réelle : l’objet lui-même, un disque. Documentaire : un journal, un contrat. Testimoniale : ce qu’un témoin a vu. Démonstrative : un schéma qui aide à comprendre. Une preuve directe établit le fait. Une preuve indirecte (circonstancielle) le laisse déduire. Une preuve corroborante en appuie une autre." },
      { title: "Meilleure preuve et ouï-dire", text: "Deux règles de common law que l’examen aime. Best evidence : on préfère l’original à une copie ou à un résumé. Hearsay : une parole rapportée est en principe écartée. Des journaux tenus dans la marche normale de l’activité entrent dans une exception, à condition que quelqu’un puisse en décrire la tenue." },
      { title: "L’empreinte devant un juge américain", text: "Depuis décembre 2017, les règles fédérales 902(13) et 902(14) admettent un certificat signé par une personne qualifiée à la place de son témoignage. Pour une copie, elle atteste en pratique que les empreintes concordent. Cela règle l’authenticité seulement : l’autre partie peut encore contester la pertinence ou le sens." },
      { title: "En France, une autre logique", text: "Au pénal, la preuve est libre et le juge l’apprécie, mais l’enquêteur public doit rester loyal. Au civil, depuis un arrêt du 22 décembre 2023, une preuve obtenue de façon déloyale peut être admise si elle est indispensable et l’atteinte proportionnée. Une preuve admise peut encore être jugée faible." },
      { title: "Quelle empreinte choisir ?", text: "On sait fabriquer deux fichiers différents de même empreinte MD5 ou SHA-1. Ces algorithmes figurent encore dans des outils anciens. Prenez SHA-256, éventuellement avec un second calcul. L’empreinte se note dans le registre, hors du support : rangée à côté du fichier, elle se remplace en même temps que lui." },
      { title: "Un scellé, cela se choisit", text: "Sachet antistatique pour un disque, enveloppe qui bloque les ondes pour un téléphone, étiquette à numéro unique qui se déchire à l’ouverture. On ouvre, on note l’ancien numéro, on pose un nouveau. Le local compte aussi : liste des entrées, température, humidité." },
    ],
    specimen: { title: "Un registre de possession", lines: [
      { code: "INC-031-P02 | SSD 512 Go, série S5X1-0042 | retiré du poste CPT-014", note: "Une pièce, un numéro. La série permet de reconnaître l’objet sans discussion." },
      { code: "23/12 08:05Z | saisi par Oumar | témoin : Samuel | scellé 004417", note: "Qui, quand, devant qui. Le scellé couvre le temps qui passe avant la copie." },
      { code: "23/12 08:40Z | Oumar -> coffre C2 | scellé 004417 intact | garde", note: "Chaque passage note l’état du scellé et le motif." },
      { code: "24/12 09:00Z | coffre C2 -> Paul, labo | scellé 004417 ouvert | copie", note: "L’ouverture est attendue, justifiée et datée." },
      { code: "24/12 10:55Z | image P02.dd, 512110190592 octets | SHA-256 9c1e...77b0", note: "L’empreinte entre au registre, pas seulement dans l’ordinateur. La taille, égale à celle qu’annonce le disque, confirme que la copie va jusqu’au bout." },
      { code: "24/12 11:20Z | Paul -> coffre C2 | nouveau scellé 004418 | garde", note: "L’original retourne au coffre. L’analyse portera sur une copie de l’image." },
    ] },
    further: [
      { name: "ENISA, guide des premiers intervenants", url: "https://www.enisa.europa.eu/publications/electronic-evidence-a-basic-guide-for-first-responders", why: "Recueillir une preuve numérique quand on n’est pas policier, étape par étape." },
      { name: "Règles fédérales américaines, article 902", url: "https://www.law.cornell.edu/rules/fre/rule_902", why: "Le texte et les notes sur les données certifiées par une empreinte." },
      { ...CERTFR, why: "Les traces à mettre en sécurité dès les premières heures, et le dépôt de plainte." },
    ],
  },
  "ordre-volatilite": {
    points: [
      { title: "Observer modifie ce que l’on observe", text: "Lancer un outil occupe de la mémoire et en écrase un peu. La copie n’est pas instantanée : le début et la fin du fichier ne datent pas du même moment. On l’accepte, on choisit un outil léger, et l’on note son nom, sa version et l’heure exacte." },
      { title: "Une machine virtuelle aide", text: "L’hyperviseur peut figer la machine et enregistrer sa mémoire depuis l’extérieur. L’intrus le remarque plus difficilement et l’image est cohérente. Attention : un instantané du disque seul ne contient pas la mémoire. Et une machine dont la mémoire est chiffrée par le processeur ne se lit pas ainsi." },
      { title: "Le disque chiffré change le calcul", text: "Avec BitLocker ou LUKS, la clé est en mémoire tant que le volume est ouvert. Éteindre sans posséder la clé de récupération peut rendre le disque illisible. Avant tout arrêt, on vérifie le chiffrement, puis on recueille la mémoire et, si besoin, les fichiers accessibles." },
      { title: "Un SSD continue de travailler", text: "Sous tension, un SSD peut effacer de lui-même les blocs que le système avait signalés comme libres (TRIM). Un bloqueur d’écriture ne l’en empêche pas : cela se passe dans le disque. Des fichiers supprimés peuvent donc disparaître pendant l’attente. On copie tôt, et l’on explique cette limite dans le rapport." },
      { title: "Quand couper quand même", text: "Un effacement en cours, un danger pour des personnes : on coupe. Retirer la prise évite les scripts d’arrêt, que l’intrus a pu modifier. Un arrêt normal protège mieux certaines bases, mais il écrit sur le disque. Couper le réseau peut aussi déclencher un effacement prévu par l’intrus : la RFC 3227 le signale." },
      { title: "Dans le cloud, la machine s’évapore", text: "Un conteneur supprimé emporte sa couche d’écriture. Une instance retirée par l’ajustement automatique disparaît avec sa mémoire. Le plan prévoit donc de la sortir du groupe, de bloquer sa suppression, d’isoler son réseau et de copier ses volumes. Les droits pour le faire s’obtiennent avant l’incident." },
    ],
    specimen: { title: "Une collecte sur un serveur Linux allumé (compte root)", lines: [
      { code: "date -u; cat /proc/uptime", note: "L’heure de la machine, à comparer à une horloge de référence, et le temps écoulé depuis son démarrage." },
      { code: "/mnt/outils/avml acquire /mnt/preuves/srv3.lime", note: "La mémoire d’abord. L’outil et la destination sont sur des supports à nous, pas sur le disque du serveur." },
      { code: "/mnt/outils/ss -tanp > /mnt/preuves/connexions.txt", note: "Les connexions TCP, en écoute ou établies (-a), en chiffres (-n), avec le programme (-p). L’outil est une copie saine, apportée." },
      { code: "/mnt/outils/ip neigh show > /mnt/preuves/arp.txt", note: "Les voisins récents sur le réseau local. Ces entrées expirent vite." },
      { code: "ls -l /proc/[0-9]*/exe > /mnt/preuves/programmes.txt", note: "Le fichier derrière chaque programme. La mention « (deleted) » signale un programme qui tourne alors que son fichier a été effacé. Ici, ls est celui du serveur : à recouper avec la mémoire." },
      { code: "findmnt -t tmpfs", note: "Les dossiers qui vivent en mémoire, comme /dev/shm. À copier avant de passer au disque." },
      { code: "sha256sum /mnt/preuves/srv3.lime", note: "L’empreinte, reportée aussitôt dans le registre." },
    ] },
    further: [
      { name: "RFC 3227", url: "https://www.rfc-editor.org/rfc/rfc3227", why: "Dix pages : l’ordre, ce qu’il faut éviter, et ce que l’on doit noter." },
      { name: "Volatility 3", url: "https://volatility3.readthedocs.io/en/latest/", why: "L’outil libre qui lit une image de mémoire : programmes, connexions, traces." },
      { ...CERTFR, why: "Préserver les journaux dès les premières heures, avec des mots simples." },
    ],
  },
  "analyse-forensique": {
    points: [
      { title: "Ce que les fichiers ne montrent pas", text: "Un disque range par blocs, souvent de 4 096 octets. Un fichier de 5 000 octets en occupe deux : 3 192 octets restent, et peuvent contenir la fin d’un ancien fichier. C’est le slack space. L’espace non alloué garde, lui, des fichiers supprimés tant que rien ne les recouvre. Seule une copie bit à bit les emporte." },
      { title: "Des dates en double", text: "NTFS garde deux jeux de dates par fichier, dans $STANDARD_INFORMATION et $FILE_NAME. Les outils courants de falsification modifient le premier. Un écart entre les deux attire l’œil, mais une copie ou un déplacement peut aussi le produire. C’est un indice à recouper, pas une preuve." },
      { title: "Le même fait, dans quatre endroits", text: "Un programme lancé laisse des traces dans le journal d’événements, le registre de Windows, le dossier Prefetch d’un poste de travail et la mémoire. On assemble tout dans une chronologie. Avant cela, on aligne les fuseaux et l’écart de chaque horloge, sinon l’histoire se raconte dans le désordre." },
      { title: "Du téléphone au laboratoire", text: "Le NIST classe les méthodes, de la plus simple à la plus lourde : manuelle, logique, lecture brute (hex dump, JTAG), puce retirée (chip-off), lecture au microscope. Sur un téléphone récent, la mémoire est chiffrée : retirer la puce donne souvent des données illisibles. On le garde allumé, coupé des ondes." },
      { title: "Un outil se défend aussi", text: "Aux États-Unis, le juge regarde si la méthode est testée, publiée, à taux d’erreur connu et admise par la profession : ce sont les critères Daubert. Le NIST publie des essais d’outils et de bloqueurs d’écriture (CFTT). Notez la version de l’outil, et recoupez un résultat décisif avec un second." },
      { title: "Le rapport, seul livrable qui compte", text: "Mandat, pièces reçues avec leurs empreintes, méthode, versions, résultats, limites. Une page de conclusion lisible par un juge ou une directrice. Les faits d’un côté, l’avis de l’expert de l’autre, avec son degré de confiance. Un confrère doit pouvoir refaire le chemin et trouver la même chose." },
    ],
    specimen: { title: "Copier le disque d’un serveur Linux, puis lire la copie", lines: [
      { code: "blockdev --setro /dev/sdb", note: "Le noyau met le disque en lecture seule. C’est un filet de sécurité : le bloqueur matériel, placé avant de brancher, reste la vraie protection." },
      { code: "blockdev --getsize64 /dev/sdb", note: "La taille en octets, à comparer plus tard à celle de l’image." },
      { code: "dc3dd if=/dev/sdb hof=/mnt/preuves/P05.dd hash=sha256 log=/mnt/preuves/P05.log", note: "Copie bit à bit. hof= écrit l’image, calcule son empreinte et la compare à celle du disque. Le journal garde le résultat." },
      { code: "cp /mnt/preuves/P05.dd /mnt/travail/ && sha256sum /mnt/travail/P05.dd", note: "On travaille sur une seconde copie, dont l’empreinte doit être la même que celle du registre." },
      { code: "mount -o ro,noload,loop,offset=1048576 /mnt/travail/P05.dd /mnt/lecture", note: "Montage en lecture seule d’une partition ext4 qui commence au secteur 2048 (2048 × 512 octets). noload évite de rejouer le journal du système de fichiers." },
      { code: "fls -r -d -o 2048 /mnt/travail/P05.dd", note: "Sleuth Kit liste les fichiers supprimés (-d), dans tous les dossiers (-r), de la partition qui commence au secteur 2048 (-o)." },
      { code: "log2timeline.py --storage-file P05.plaso /mnt/travail/P05.dd", note: "Plaso recueille les dates de dizaines de sources dans un seul fichier. Son outil psort.py en tire ensuite la chronologie à lire." },
    ] },
    further: [
      { ...NIST_86, why: "Les quatre temps de l’analyse, source par source : fichiers, système, réseau, applications." },
      { name: "NIST, essais d’outils forensiques (CFTT)", url: "https://www.nist.gov/itl/csd/secure-systems-and-applications/computer-forensics-tool-testing-program-cftt", why: "Les exigences et les rapports d’essai, dont ceux des bloqueurs d’écriture." },
      { ...ANSSI_INV, why: "Collecte et analyse qui s’enchaînent, stratégies possibles, et limites d’une investigation." },
    ],
  },
  "retour-experience": {
    points: [
      { title: "Une cause profonde, des causes contributives", text: "Un incident a rarement une seule cause. La pièce jointe a passé le filtre, la macro était permise, le compte avait trop de droits, la sauvegarde était en ligne. Corriger une seule de ces barrières aurait changé la suite. La revue les liste toutes, puis choisit où l’effort rapporte le plus." },
      { title: "Les cinq pourquoi, et leur limite", text: "Demander « pourquoi ? » plusieurs fois mène vite d’un geste à une décision. La méthode suit une seule ligne et dépend de celui qui répond. Pour un incident complexe, on la complète par un arbre des causes ou un diagramme d’Ishikawa, qui garde plusieurs branches." },
      { title: "Maintenant, ou à la fin ?", text: "La Rev. 2 du NIST conseillait une réunion dans les jours suivant la fin d’un incident majeur. La Rev. 3 ajoute que les leçons se partagent souvent dès qu’elles apparaissent, sans attendre la reprise : un gros incident dure des semaines. La réunion garde sa place, elle n’est plus le seul moment." },
      { title: "Toutes les actions ne se valent pas", text: "Supprimer le danger vaut mieux que le bloquer. Un blocage automatique vaut mieux qu’une procédure, et une procédure mieux qu’un rappel. Si la liste ne contient que des formations et des consignes, la revue s’est arrêtée trop tôt." },
      { title: "Un document sensible", text: "Le compte rendu décrit vos faiblesses. Il se classe, se diffuse à peu de gens, et peut être demandé dans un procès. Le juriste dit comment le rédiger. On n’efface ni n’arrange les faits pour autant : la chronologie s’appuie sur les journaux conservés." },
      { title: "Mesurer si l’on apprend", text: "Part des actions closes à la date prévue. Délai entre alerte et confinement, d’un incident à l’autre. Nombre d’incidents de même cause. Ce dernier chiffre est le plus parlant : s’il ne baisse pas, les leçons restent sur le papier." },
    ],
    specimen: { title: "Le compte rendu, réduit à l’essentiel", lines: [
      { code: "Fait       02:07Z premier fichier chiffré, 02:21Z poste isolé : 14 min", note: "Deux heures tirées des journaux, et la durée qui en découle. Aucun nom, aucun jugement." },
      { code: "Facteur 1  macros permises dans les fichiers reçus d'Internet", note: "Ce qui a rendu l’attaque possible : un réglage, que l’on peut changer." },
      { code: "Facteur 2  droit d'écriture du compte sur tout le partage Factures", note: "Ce qui a aggravé les dégâts. Un droit plus étroit aurait limité les fichiers touchés." },
      { code: "Bien fait  poste laissé allumé, mémoire recueillie", note: "On garde ce qui a marché. Sinon, la prochaine équipe risque de l’abandonner." },
      { code: "ACT-1  contrôler ce blocage chaque nuit | Paul | 15/01 | preuve : rapport", note: "Les macros ont été bloquées le jour même. L’action durable vérifie que le réglage tient. Un responsable, une date, une preuve." },
      { code: "ACT-2  réduire les droits du partage | Mariam | 31/01 | preuve : revue", note: "La deuxième barrière, confiée à une autre personne." },
      { code: "ACT-3  rejouer le scénario | Oumar | 15/03 | preuve : temps mesuré", note: "On vérifie par un exercice que les deux premières changent vraiment l’issue." },
    ] },
    further: [
      { name: "Google SRE, la culture du post-mortem", url: "https://sre.google/sre-book/postmortem-culture/", why: "Pourquoi une revue sans coupable apprend davantage, avec un exemple complet en annexe." },
      { name: "ANSSI, gérer une crise d’origine cyber", url: "https://messervices.cyber.gouv.fr/guides/crise-cyber-les-cles-dune-gestion-operationnelle-et-strategique", why: "La fiche 18 porte sur les leçons à tirer de la crise." },
      { ...NIST_61, why: "L’amélioration continue, nourrie par toutes les autres fonctions." },
    ],
  },
  "gestion-configuration": {
    points: [
      { title: "Trois mots à ne pas mélanger", text: "Élément de configuration (CI) : ce que l’on suit, un serveur, un logiciel, un document. Référence (baseline) : sa version approuvée à un moment donné. CMDB : la base qui range ces éléments et leurs liens. Sans les liens, on sait qu’un serveur existe, pas ce qui tombe avec lui." },
      { title: "Corriger ou remplacer", text: "Un outil comme Ansible ramène un serveur vers l’état décrit. On peut le relancer sans effet si tout est conforme : c’est l’idempotence. L’autre voie est l’infrastructure immuable : on ne retouche pas un serveur en service, on construit une image neuve et on remplace. La dérive ne survit pas au remplacement." },
      { title: "Partir d’une base reconnue", text: "Les CIS Benchmarks proposent deux niveaux : le premier gêne peu l’usage, le second durcit davantage. L’ANSSI gradue ses recommandations Linux de minimal à élevé. On adapte à ses besoins (scoping, tailoring), et chaque règle laissée de côté est écrite avec sa raison." },
      { title: "La référence devient une cible", text: "Qui modifie le dépôt modifie tous les serveurs à la prochaine exécution. On exige une relecture par une autre personne, on limite les comptes qui déploient, on trace, et l’on garde les secrets hors du dépôt. Le robot mérite la même protection qu’un administrateur." },
      { title: "Comparer à grande échelle", text: "SCAP est la famille de formats qui permet à un scanner de lire une liste de réglages (XCCDF), de les tester (OVAL) et de rendre un résultat comparable. Un contrôle d’intégrité de fichiers signale, lui, qu’un fichier surveillé a changé, sans dire si ce changement était permis." },
      { title: "L’arrivée d’une machine", text: "L’approvisionnement (provisioning) se fait dans cet ordre : entrée à l’inventaire avec un responsable, référence appliquée, mots de passe d’usine changés, correctifs, scan, puis raccordement à la production. Une machine branchée « juste pour voir » avant ces étapes est la dérive de demain." },
    ],
    specimen: { title: "Un écart vu par Ansible, sans rien modifier", lines: [
      { code: "ansible-playbook durcir.yml --check --diff --limit srv-web-03", note: "--check simule sans rien changer, --diff montre les différences, --limit vise un seul serveur." },
      { code: "TASK [SSH : pas de connexion directe de root] ****", note: "La règle vérifiée, avec un nom compréhensible par un auditeur." },
      { code: "--- before: /etc/ssh/sshd_config (content)", note: "Le fichier tel qu’il est aujourd’hui sur le serveur." },
      { code: "-PermitRootLogin yes", note: "La ligne présente. Le compte root peut se connecter directement : l’imputabilité est perdue." },
      { code: "+PermitRootLogin no", note: "La ligne attendue par la référence. Elle serait écrite sans --check." },
      { code: "changed: [srv-web-03]", note: "En simulation, « changed » se lit « changerait ». C’est le signal d’une dérive." },
      { code: "srv-web-03 : ok=14 changed=1 unreachable=0 failed=0 skipped=2 rescued=0 ignored=0", note: "Le bilan : 14 tâches passées, un écart. Il reviendra chaque nuit tant que l’on se contente de simuler. S’il revient après une correction, quelqu’un, ou quelque chose, défait le réglage." },
    ] },
    further: [
      { ...NIST_128, why: "La gestion de configuration tournée vers la sécurité : référence, changements, surveillance." },
      { name: "ANSSI, configuration d’un système GNU/Linux", url: "https://messervices.cyber.gouv.fr/guides/recommandations-de-securite-relatives-un-systeme-gnulinux", why: "Un exemple complet de référence, avec des niveaux de durcissement." },
      { name: "Ansible, modes check et diff", url: "https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_checkmode.html", why: "Comment simuler, et les tâches qui ne savent pas le faire." },
    ],
  },
  "gestion-changements": {
    points: [
      { title: "Essayer avant ou après l’accord ?", text: "Les livres ne donnent pas tous le même ordre. Le NIST (SP 800-128) essaie, puis approuve : le comité juge sur des résultats. D’autres demandent un premier accord avant de construire et d’essayer. Un gros changement reçoit souvent les deux. Hors urgence, rien n’entre en production sans essai. Et même en urgence, quelqu’un donne son accord." },
      { title: "L’impact comprend la sécurité", text: "La mesure CM-4 du NIST demande d’examiner les effets sur la sécurité et la vie privée avant de réaliser. Un nouveau flux ouvre-t-il un chemin ? Un journal cesse-t-il d’arriver ? Un compte technique gagne-t-il des droits ? Un changement réussi pour l’informatique peut créer une brèche." },
      { title: "L’heure limite de décision", text: "La fenêtre dure 60 minutes et le retour arrière en demande 15. Avec 5 minutes de marge, on décide au plus tard à la quarantième minute. Passé ce point, on n’a plus le temps de défaire. Cette heure se fixe avant, à tête reposée, et une seule personne la fait respecter." },
      { title: "Quand on ne peut pas revenir", text: "Une base transformée, puis enrichie de nouvelles données, ne revient pas à la veille sans pertes. On avance alors par étapes compatibles : ajouter la nouvelle colonne, écrire dans les deux, basculer, retirer l’ancienne plus tard. Si aucun retour n’est possible, le comité doit le savoir avant de dire oui." },
      { title: "Avec une chaîne automatisée", text: "La demande de fusion devient la demande de changement : une autre personne relit, les tests tournent, l’accord et le déploiement sont tracés. Un changement répétitif et sûr devient « standard ». Le comité garde les cas à risque, au lieu de voir passer cent petites lignes." },
      { title: "Trouver ce que personne n’a demandé", text: "On rapproche les écarts de configuration et les demandes closes. Un écart sans numéro est un changement non autorisé : dépannage oublié, ou intrus. Deux indicateurs suffisent souvent : la part de changements sans demande, et la part de changements qui ont échoué ou causé un incident." },
    ],
    specimen: { title: "Une demande de changement bien remplie", lines: [
      { code: "CHG-1204 | normal | demandeur : Théo | système : pare-feu de sortie", note: "Un numéro, une catégorie, une personne, un périmètre." },
      { code: "Motif   : fermer TCP 445 vers Internet (écart relevé par l'audit)", note: "Le pourquoi. 445 est le port du partage de fichiers Windows (SMB), qui n’a rien à faire vers Internet." },
      { code: "Impact  : 0 flux légitime vu en 30 jours ; agence nord à confirmer", note: "Une mesure, et une inconnue avouée. Le comité peut demander de la lever d’abord." },
      { code: "Essai   : préproduction, 21/12, 14 vérifications, 14 réussies", note: "Ce qui a été essayé, où et quand. Pas seulement « testé »." },
      { code: "Accord  : CAB du 22/12 | réalise : Théo | vérifie : Samuel", note: "Celui qui réalise n’est pas celui qui vérifie." },
      { code: "Fenêtre : 23/12 22:00-23:00Z | décision au plus tard 22:40Z", note: "Le retour prend 15 minutes. À 22 h 40, il reste encore le temps de défaire, avec 5 minutes de marge." },
      { code: "Retour  : recharger pf-v41.conf (essayé, 15 min)", note: "Le retour arrière a été essayé, avec sa durée réelle." },
      { code: "Clôture : flux vérifiés, référence pare-feu v41 -> v42", note: "La référence suit. Sinon, le contrôle de la nuit signalerait ce changement comme une dérive." },
    ] },
    further: [
      { name: "NIST SP 800-53, mesure CM-3", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final", why: "Le catalogue officiel. Dans la famille CM, la mesure CM-3 décrit la maîtrise des changements, avec ses compléments." },
      { name: "Google SRE, sorties par étapes", url: "https://sre.google/workbook/canarying-releases/", why: "Exposer un changement à une petite part du trafic, et décider sur des mesures." },
      { ...ANSSI_ADMIN, why: "Les postes, comptes et réseaux par lesquels un administrateur réalise ses changements." },
    ],
  },
  correctifs: {
    points: [
      { title: "Quatre situations, quatre plans", text: "Le NIST (SP 800-40 Rev. 4) demande un plan pour chacune. Correctif courant : cycle régulier. Correctif urgent : même chemin, très accéléré. Mesure d’urgence : le correctif n’existe pas encore, on désactive ou on filtre. Système que l’on ne peut pas corriger : on l’isole, durablement." },
      { title: "Des délais fondés sur quatre questions", text: "La directive BOD 26-04 de la CISA (10 juin 2026) remplace la BOD 22-01 pour les agences civiles américaines. Exposé ? Dans la liste KEV ? Attaque automatisable ? Contrôle total ? Selon les réponses : 3, 14 ou 60 jours, ou la prochaine mise à niveau majeure. Ces délais s’imposent depuis le 7 décembre 2026. Les autres n’y sont pas tenus, mais le modèle est utile." },
      { title: "Quand le remède fait tomber le malade", text: "En juillet 2024, une mise à jour de contenu d’un outil de sécurité a bloqué environ 8,5 millions de machines Windows, selon Microsoft. Les anneaux doivent couvrir aussi ces mises à jour-là : définitions, règles, réglages poussés par l’éditeur. On demande au fournisseur ce qui peut être retardé." },
      { title: "Le correctif virtuel achète du temps", text: "Une règle de pare-feu applicatif ou de détection d’intrusion bloque l’attaque connue devant le système. Elle ne supprime pas la faille : une variante peut passer, et un autre chemin peut exister. Elle porte donc une date de fin et reste liée au vrai correctif." },
      { title: "Installé n’est pas actif", text: "Une bibliothèque remplacée sur le disque reste en mémoire dans les programmes déjà lancés. Il faut les relancer. Autre retour en arrière classique : une vieille image ou une sauvegarde restaurée ramène la version vulnérable. On vérifie la version qui tourne, puis on recommence plus tard." },
      { title: "Mesurer sans se mentir", text: "« 98 % des postes corrigés » cache deux questions : 98 % de quoi, et où sont les autres ? On suit la couverture par rapport à l’inventaire, le délai médian selon l’importance du système, et l’âge des exceptions. Les machines absentes du parc visible sont souvent les plus anciennes." },
    ],
    specimen: { title: "Une fiche de décision", lines: [
      { code: "CVE-AAAA-NNNNN (exemple) | portail-adherents | version 4.8.1", note: "La faille, le système, la version en place. Sans inventaire, cette ligne n’existerait pas." },
      { code: "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N", note: "Par le réseau, sans difficulté, sans compte, sans clic de l’utilisateur, effet élevé sur les trois piliers : 9,3 sur 10. C’est une gravité, pas une probabilité." },
      { code: "EPSS 0.62", note: "Une probabilité estimée de 62 % que la faille soit exploitée quelque part dans les 30 jours. Le chiffre est recalculé chaque jour." },
      { code: "KEV : oui | exposé : oui | automatisable : oui | contrôle total : oui", note: "Les quatre réponses qui fixent l’urgence. Avec quatre oui, la grille de la CISA donne 3 jours et demande de chercher des traces d’intrusion." },
      { code: "Provisoire : règle WAF 9402, à retirer après correction", note: "Une protection immédiate, avec sa fin prévue." },
      { code: "Anneaux : 2 serveurs à 10 h, la moitié à 14 h, tous à 18 h", note: "Même en urgence, on commence petit. Quelques heures suffisent à voir un problème grossier." },
      { code: "Preuve : version active 4.8.2, nouveau scan sans la faille", note: "Deux vérifications différentes : ce qui tourne, et ce que voit le scanner." },
    ] },
    further: [
      { name: "NIST SP 800-40 Rev. 4", url: "https://csrc.nist.gov/pubs/sp/800/40/r4/final", why: "Le correctif comme entretien préventif, avec les groupes de machines et leurs plans." },
      { name: "CISA, directive BOD 26-04", url: "https://www.cisa.gov/news-events/directives/bod-26-04-prioritizing-security-updates-based-risk", why: "La grille complète des délais selon l’exposition, l’exploitation et l’effet." },
      { name: "ANSSI, guide d’hygiène informatique", url: "https://messervices.cyber.gouv.fr/guides/guide-dhygiene-informatique", why: "Une politique de mise à jour et l’anticipation des fins de maintenance, en mesures concrètes." },
    ],
  },
  "separation-taches": {
    points: [
      { title: "Statique ou dynamique", text: "Séparation statique : une même personne ne peut pas recevoir les deux rôles. Séparation dynamique : elle peut avoir les deux, mais pas les activer dans la même session. La seconde laisse plus de souplesse à une petite équipe. Les deux figurent dans la norme américaine du modèle RBAC." },
      { title: "Quatre fonctions à tenir séparées", text: "Autoriser l’opération, l’enregistrer, détenir le bien, et vérifier après coup. Une fraude discrète demande en général d’en réunir deux. En informatique : écrire le code et le mettre en production, administrer les comptes et gérer les journaux, demander un accès et l’accorder." },
      { title: "Trois idées voisines", text: "Séparation des tâches : des étapes différentes, par des gens différents. Double contrôle (dual control) : deux personnes agissent ensemble pour un même geste, comme ouvrir un coffre. Connaissance partagée (split knowledge) : chacun ne détient qu’une partie du secret. L’examen joue sur ces nuances." },
      { title: "Un compte puissant, cela se tient", text: "Deux comptes par administrateur : l’un pour le courrier, l’autre pour administrer, depuis un poste dédié. Les mots de passe forts vont dans un coffre qui les prête, les change et enregistre les sessions (PAM). Un compte de secours existe, sous scellé, et chaque usage déclenche une alerte." },
      { title: "Des congés qui servent de contrôle", text: "Depuis 1996, la Réserve fédérale américaine (lettre SR 96-37) attend des banques au moins deux semaines d’absence d’affilée aux postes sensibles, comme les virements. La mesure ne vaut que si quelqu’un d’autre fait le travail et si les accès de l’absent sont suspendus. Sinon, il entretient sa fraude à distance." },
      { title: "La rotation a un coût", text: "Elle découvre des fraudes et évite de dépendre d’une seule personne. Mais chaque passage laisse des droits derrière lui si personne ne les retire. Au bout de trois postes, le même employé peut réunir les deux moitiés d’une opération. Mutation veut donc dire retrait, puis attribution." },
    ],
    specimen: { title: "Des règles de conflit, et une dérogation", lines: [
      { code: "R-01  créer_fournisseur + payer            INTERDIT", note: "Réunis, ces deux droits permettent de payer un fournisseur inventé." },
      { code: "R-02  saisir_facture + approuver_facture   INTERDIT", note: "Approuver sa propre saisie annule l’approbation." },
      { code: "R-03  payer + rapprocher_banque            INTERDIT", note: "Celui qui paie ne doit pas être celui qui vérifie le compte : il pourrait masquer un écart." },
      { code: "R-04  administrer_comptes + gérer_journaux INTERDIT", note: "La même idée côté technique. Le NIST la cite dans la mesure AC-5." },
      { code: "DEROG-07  R-02 | agence nord, 2 personnes | jusqu'au 2027-01-31", note: "Une équipe trop petite. La dérogation a un périmètre et une date de fin." },
      { code: "  compensé par : relecture hebdomadaire de Nadège, journal hors d'atteinte", note: "Le contrôle compensatoire : quelqu’un d’autre regarde, sur une trace que l’équipe ne peut pas modifier." },
      { code: "Contrôle du 22/12 : 214 comptes, 1 conflit trouvé, retiré le jour même", note: "La règle se vérifie sur les droits réels, pas sur l’organigramme." },
    ] },
    further: [
      { name: "NIST SP 800-53, mesure AC-5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final", why: "Le catalogue officiel. Dans la famille AC, la mesure AC-5 porte sur la séparation des tâches." },
      { name: "NIST, le modèle RBAC", url: "https://csrc.nist.gov/projects/role-based-access-control", why: "D’où viennent la séparation statique et la séparation dynamique." },
      { ...ANSSI_ADMIN, why: "Comptes d’administration, postes dédiés et cloisonnement, en recommandations numérotées." },
    ],
  },
  "niveaux-service": {
    points: [
      { title: "Le calcul exact", text: "Une année de 365 jours compte 525 600 minutes. Arrêt permis : 5 256 min à 99 %, 525,6 à 99,9 %, 262,8 à 99,95 %, 52,56 à 99,99 %, 5,256 à 99,999 %. Une année bissextile en compte 527 040. À cinq neuf, aucun humain réveillé la nuit n’a le temps d’intervenir : tout doit basculer seul." },
      { title: "La période change la promesse", text: "99,9 % sur un mois de 30 jours permet 43,2 minutes. Un arrêt de cinq heures fait manquer le mois, mais tient encore dans une année à 99,9 % (525,6 minutes). Une mesure annuelle est donc plus douce pour le fournisseur. Lisez la période avant le pourcentage." },
      { title: "En série, les pannes s’ajoutent", text: "Un portail qui dépend d’un hébergeur et d’un service de connexion, à 99,9 % chacun, n’offre plus que 0,999 × 0,999 = 99,8001 %, soit environ 1 051 minutes par an. Deux exemplaires en parallèle feraient mieux, s’ils étaient vraiment indépendants. Une même mise à jour peut les arrêter tous les deux." },
      { title: "Le budget d’erreur", text: "Un SLO de 99,9 % laisse 0,1 % de droit à la panne. Tant qu’il en reste, on livre des nouveautés. Quand il est dépensé, on fiabilise. Ce budget règle une vieille querelle entre ceux qui veulent changer et ceux qui veulent la stabilité. Le SLO se fixe plus haut que le SLA, pour garder une marge." },
      { title: "Que veut dire « disponible » ?", text: "Un serveur qui répond au ping peut afficher une page d’erreur. L’indicateur (SLI) doit ressembler à l’usage : part des demandes réussies en moins de deux secondes, vues depuis l’extérieur. Précisez aussi qui mesure. Si c’est le fournisseur seul, demandez les données." },
      { title: "La sécurité dans le contrat", text: "Délai d’alerte en cas d’incident, délais de reprise (RTO, RPO), droit d’audit, lieu des données, sous-traitants, restitution et effacement à la fin. La responsabilité, elle, ne se délègue pas : devant vos clients et l’autorité, vous restez comptable de ce que fait votre fournisseur pour vous." },
    ],
    specimen: { title: "Un contrat de service, clause par clause", lines: [
      { code: "4.1 Disponibilité : 99,9 % par mois civil, sonde externe chaque minute", note: "Le chiffre, la période et la mesure. Sur 30 jours : 43,2 minutes." },
      { code: "4.2 Exclusion : maintenance annoncée 5 jours avant, 4 h par mois au plus", note: "Avec ces quatre heures, l’arrêt réel permis monte à environ 4 h 43 par mois de 30 jours." },
      { code: "4.3 Incident grave : prise en charge en 15 min, rétablissement visé en 4 h", note: "La prise en charge n’est pas la réparation. « Visé » décrit un effort, pas un engagement ferme." },
      { code: "4.4 Avoir : 10 % du mois sous 99,9 %, 25 % sous 99 %", note: "La conséquence. Elle porte sur la facture, pas sur votre perte d’activité." },
      { code: "4.5 L'avoir est accordé sur demande écrite, sous 30 jours", note: "Il n’est pas automatique. Quelqu’un chez vous doit suivre et réclamer." },
      { code: "7.2 Incident de sécurité : le client est alerté sous 24 heures", note: "Indispensable pour tenir ensuite vos propres délais, comme les 72 heures du RGPD." },
      { code: "9.1 Résiliation sans frais après 3 mois manqués sur 12", note: "La vraie sortie quand les avoirs ne changent rien. Elle va avec un plan pour récupérer les données." },
    ] },
    further: [
      { name: "Google SRE, table des disponibilités", url: "https://sre.google/sre-book/availability-table/", why: "L’arrêt permis par an, par mois et par jour pour chaque niveau." },
      { name: "Google SRE, objectifs de service", url: "https://sre.google/sre-book/service-level-objectives/", why: "La différence entre indicateur, objectif et accord, avec des exemples." },
      { name: "ANSSI, externalisation et sécurité", url: "https://messervices.cyber.gouv.fr/guides/externalisation-et-securite-des-systemes-dinformation-un-guide-pour-maitriser-les", why: "Les risques de l’infogérance et ce qu’il faut mettre au contrat. Un guide de 2010, dont la méthode reste utile." },
    ],
  },
  "supports-amovibles": {
    points: [
      { title: "Ce qui change avec la Rev. 2", text: "La NIST SP 800-88 Rev. 2 (septembre 2025) garde trois méthodes : effacer (clear), purger, détruire. Un support réutilisé dans la maison peut être effacé. S’il quitte votre contrôle, on purge ou l’on détruit, selon la sensibilité. Le détail par technologie est dans la norme IEEE 2883. On vérifie, on valide, on signe un certificat. La démagnétisation ne convient pas à la mémoire flash." },
      { title: "Un SSD débranché oublie", text: "La norme JEDEC JESD218 vérifie qu’un SSD grand public, arrivé au bout de son endurance, garde ses données un an sans courant à 30 °C. Pour un modèle de serveur : trois mois à 40 °C. Un SSD peu usé tient bien plus longtemps, mais ce n’est pas un support d’archive." },
      { title: "La bande dure, son lecteur moins", text: "Les fabricants annoncent jusqu’à 30 ans pour une bande LTO bien rangée, vers 16 à 25 °C et 20 à 50 % d’humidité. Mais un lecteur LTO-9 ne lit que les générations 8 et 9, et un LTO-10 seulement la sienne. Chaque passage use aussi la bande : on compte les utilisations. Et l’on recopie les archives avant la mort des lecteurs." },
      { title: "La clé de la bande", text: "Depuis LTO-4, le lecteur peut chiffrer lui-même en AES-256. La clé vient d’un logiciel ou d’un serveur de clés. La perdre revient à perdre toutes les bandes. La ranger dans le même camion revient à ne pas chiffrer. On la sauvegarde ailleurs, et l’on essaie une restauration avec cette copie." },
      { title: "Une clé USB peut mentir", text: "Un appareil peut se présenter comme un clavier et taper des commandes : on parle de BadUSB. Un antivirus qui lit les fichiers ne voit rien. On n’autorise que des modèles connus et des classes d’appareils choisies, et l’on passe les supports extérieurs par une station blanche, un poste isolé fait pour cela." },
      { title: "Le trajet est une étape à risque", text: "La mesure MP-5 du NIST demande de protéger le support hors des zones contrôlées, de savoir à tout moment qui en répond, de noter les opérations et de les réserver au personnel autorisé. Boîte fermée, scellé numéroté, signature à chaque main : la chaîne ressemble à celle d’une preuve." },
    ],
    specimen: { title: "Le registre des supports de Fatou", lines: [
      { code: "BND-0412 | LTO-9 | confidentiel | AES-256, clé n° K-2611", note: "Le registre cite le numéro de la clé, jamais la clé elle-même." },
      { code: "18/12 16:10 | sortie siège | remis au transporteur T-07 | scellé 88213", note: "Qui la prend, à quelle heure, sous quel scellé." },
      { code: "18/12 17:45 | entrée site de secours | reçu par l'accueil | scellé intact", note: "La même bande, le même scellé. Une bande qui n’arrive pas à l’heure prévue déclenche une alerte." },
      { code: "19/12 | relecture complète, 0 erreur | restauration d'essai réussie", note: "La bande est lisible, et ce qu’elle contient sert à quelque chose. Ce sont deux vérifications." },
      { code: "USB-118 | perdue le 20/12 | chiffrée | incident INC-2026-029", note: "La perte est un incident, même chiffrée. Le chiffrement en réduit les conséquences." },
      { code: "SSD-077 | réforme | purge, commande sanitize du disque | certificat 0093", note: "La commande intégrée agit sur tout le disque, cellules de réserve comprises. Une simple réécriture ne les atteint pas toutes." },
    ] },
    further: [
      { name: "NIST SP 800-88 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/88/r2/final", why: "La version en vigueur sur l’effacement des supports, avec un modèle de certificat." },
      { name: "ANSSI, sas et stations blanches", url: "https://messervices.cyber.gouv.fr/guides/profil-de-fonctionnalites-et-de-securite-sas-et-station-blanche-reseaux-non-classifies", why: "Ce que doit faire le poste qui contrôle les supports venus de l’extérieur." },
      { name: "CNIL, maintenance et fin de vie des matériels", url: "https://www.cnil.fr/fr/securite-encadrer-la-maintenance-et-la-fin-de-vie-des-materiels-et-logiciels", why: "Les précautions avant de jeter, de rendre ou d’envoyer en réparation." },
    ],
  },
};
