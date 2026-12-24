import type { Details } from "../types";

/** Domain 2, first half: the register, the labels, who answers for the data. A specimen's `code` is shown as it is. */
export const DETAILS: Record<string, Details> = {
  "inventaire-actifs": {
    points: [
      { title: "Tangible et intangible", text: "Un serveur se touche. Un brevet, une marque, une base d’adhérents ou un savoir-faire, non, et ils valent souvent plus cher. L’examen attend les deux. Pensez aussi à ce qui naît et meurt en quelques minutes : machines virtuelles, conteneurs, clés, certificats. Un comptage annuel ne les verra pas." },
      { title: "Interroger ou écouter", text: "La découverte active interroge chaque adresse : elle trouve ce qui répond, mais peut perturber un automate industriel. La découverte passive écoute le trafic et les journaux DHCP : elle ne gêne personne, mais ne voit que ce qui parle. Un agent installé donne le plus de détails, sur les seules machines qui l’ont reçu." },
      { title: "Des rythmes pour se repérer", text: "Les CIS Controls (version 8.1) proposent : découverte active chaque jour, lecture des journaux DHCP chaque semaine, traitement des équipements non autorisés chaque semaine, revue de tout l’inventaire tous les six mois. C’est un repère largement utilisé, pas une obligation légale." },
      { title: "Inventaire et CMDB", text: "L’inventaire dit ce que l’on possède et qui en répond. La base de gestion des configurations (CMDB) ajoute les réglages et les liens : cette application dépend de cette base, qui tourne sur ce serveur. C’est elle qui permet de prévoir l’effet d’une panne ou d’un changement. Remplie à la main, elle vieillit vite." },
      { title: "Un propriétaire, pas une boîte aux lettres", text: "Le propriétaire de l’actif approuve les accès, finance les protections et décide de la fin de vie. On désigne une fonction en plus d’un nom, sinon la fiche devient orpheline au premier départ. Un actif sans propriétaire se traite comme une anomalie : quelqu’un doit le reprendre, ou l’arrêter." },
      { title: "Sortir proprement", text: "Retirer un serveur ne finit pas à la benne. Il reste le support à purger, les comptes et les certificats à révoquer, la licence à reprendre, les règles de pare-feu à fermer. Et le nom DNS : s’il pointe vers une ressource cloud rendue au fournisseur, un inconnu peut parfois la reprendre et répondre à votre place." },
    ],
    specimen: { title: "Comparer le registre au réseau, en quelques commandes", lines: [
      { code: "export LC_ALL=C", note: "Un seul ordre de tri pour toute la suite. La commande comm exige deux listes triées de la même façon." },
      { code: "sudo nmap -sn 10.4.7.0/24 -oG - | awk '/Status: Up/{print $2}' | sort > vus.txt", note: "Qui répond sur ce réseau, sans balayer les ports (-sn). La deuxième colonne est l’adresse. À lancer seulement là où l’on en a l’autorisation." },
      { code: "tail -n +2 registre.csv | cut -d';' -f3 | sort > attendus.txt", note: "Ce que le registre annonce : on saute la ligne de titres, puis on garde la troisième colonne, l’adresse." },
      { code: "comm -13 attendus.txt vus.txt     # 10.4.7.77", note: "Présent sur le réseau, absent du registre. C’est l’inconnu à identifier d’abord." },
      { code: "comm -23 attendus.txt vus.txt     # 10.4.7.30", note: "Inscrit au registre, muet sur le réseau : éteint, déplacé, volé, ou protégé par un pare-feu qui ne répond pas." },
      { code: "comm -12 attendus.txt vus.txt | wc -l     # 41", note: "Vu et inscrit. Si les adresses sont distribuées par DHCP, comparez plutôt l’adresse matérielle ou un identifiant d’agent." },
    ] },
    further: [
      { name: "ANSSI, Cartographie du système d’information", url: "https://messervices.cyber.gouv.fr/guides/cartographie-du-systeme-dinformation", why: "Une méthode en cinq étapes et six vues, du métier jusqu’aux salles." },
      { name: "CIS Control 1", url: "https://www.cisecurity.org/controls/inventory-and-control-of-enterprise-assets", why: "Pourquoi l’inventaire des équipements est le premier contrôle de la liste." },
      { name: "NIST, Cybersecurity Framework 2.0", url: "https://www.nist.gov/cyberframework", why: "La catégorie ID.AM : matériels, logiciels, services, données, et leur priorité." },
    ],
  },

  "informatique-fantome": {
    points: [
      { title: "Ce que le filtrage web ne voit pas", text: "Sans déchiffrer TLS, un filtre voit au mieux le nom du site, pas le compte utilisé. Un compte personnel ouvert sur un service approuvé passe donc inaperçu. Un téléphone en 4G aussi. Et deux services cloud reliés entre eux se parlent sans passer par votre réseau." },
      { title: "Accepter une application, c’est donner une clé", text: "« Autoriser l’accès à votre agenda » crée un consentement OAuth. Changer le mot de passe ne retire pas cet accord : chez Microsoft Entra, par exemple, le jeton d’une application serveur reste valable. Des attaquants publient de fausses applications pour cela (consent phishing). On limite ce que chacun peut accepter seul, on revoit la liste, on révoque." },
      { title: "L’IA générative : quatre questions", text: "Le fournisseur garde-t-il le texte ? Le réutilise-t-il pour entraîner un modèle ? Où est-il traité ? Quel contrat nous lie ? La version gratuite et la version d’entreprise d’un même outil ont rarement les mêmes réponses. Pour l’ANSSI, l’envoi de données sensibles à des outils grand public sur Internet est à proscrire." },
      { title: "Une découverte peut être une fuite", text: "Des dossiers copiés dans un service inconnu peuvent constituer une violation de données personnelles. On prévient le délégué à la protection des données, on évalue le risque, on demande l’effacement. Si la notification s’impose, le responsable de traitement dispose de 72 heures après en avoir pris connaissance." },
      { title: "Trois catégories, pas deux", text: "Approuvé, toléré, interdit (sanctioned, tolerated, unsanctioned). La catégorie du milieu évite de tout bloquer : service accepté pour des données publiques, avec une date de revue. Le choix revient aux métiers et à la gestion des risques. L’informatique l’applique." },
      { title: "La vitesse de la réponse est un contrôle", text: "Si faire approuver un outil prend six mois, chacun s’en passera. Une voie rapide pour les cas à faible risque, un catalogue visible et un délai annoncé réduisent l’informatique fantôme. Le centre britannique NCSC insiste sur un point : si l’on blâme celui qui en parle, les autres se tairont." },
    ],
    specimen: { title: "Cinq traces, quatre oublis du registre", lines: [
      { code: "1798016412.318  48211 10.4.7.21 TCP_TUNNEL/200 84126 CONNECT notes-ia.example:443 awa HIER_DIRECT/203.0.113.24 -", note: "Journal d’un proxy Squid. Un tunnel TLS de 48 secondes vers un assistant inconnu. 84126 octets ont été rendus au poste : ce format ne dit pas ce qui est parti." },
      { code: "dnsmasq[812]: query[A] notes-ia.example from 10.4.7.38", note: "Journal DNS : un deuxième poste cherche le même service. Rapide à collecter, muet sur ce qui a été fait ensuite." },
      { code: "\"consentType\": \"Principal\", \"scope\": \"Calendars.ReadWrite offline_access\"", note: "Une application autorisée par une seule personne. Elle lit et modifie son agenda, même quand cette personne n’est pas connectée (offline_access)." },
      { code: "2026-11-30;Carte achats;TABLEAUX-FACILES;9,00 EUR;Idriss", note: "Une note de frais. Neuf euros ne déclenchent aucune alerte, mais révèlent un service payé en dehors du circuit des achats." },
      { code: "dhcpd: DHCPACK on 10.4.9.77 to b8:27:eb:12:34:56 (raspberrypi) via eth0", note: "Une adresse attribuée à un petit ordinateur que personne n’a déclaré. Le début de l’adresse matérielle désigne le fabricant, mais il peut être falsifié." },
    ] },
    further: [
      { name: "NCSC, Shadow IT", url: "https://www.ncsc.gov.uk/guidance/shadow-it", why: "Les causes, les moyens de découverte, et pourquoi éviter le reproche. En anglais." },
      { name: "CNIL, questions-réponses sur l’IA générative", url: "https://www.cnil.fr/fr/les-questions-reponses-de-la-cnil-sur-lutilisation-dun-systeme-dia-generative", why: "Choisir un outil, encadrer les usages, former les équipes." },
      { name: "ANSSI, sécurité d’un système d’IA générative", url: "https://messervices.cyber.gouv.fr/guides/recommandations-de-securite-pour-un-systeme-dia-generative", why: "Les recommandations techniques, dont celles sur les outils grand public." },
    ],
  },

  "classification-donnees": {
    points: [
      { title: "« Confidential » change de sens selon la maison", text: "Aux États-Unis, l’État classe selon le dommage à la sécurité nationale : Top Secret (exceptionnellement grave), Secret (grave), Confidential (dommage). Confidential y est donc le plus bas des trois. En dessous : Unclassified, dont une partie reste contrôlée (CUI). Dans une entreprise, Confidential est souvent le plus haut. Lisez bien de qui parle la question." },
      { title: "En France, deux niveaux d’État", text: "Depuis le 1er juillet 2021, le secret de la défense nationale compte deux niveaux : Secret et Très Secret. « Diffusion Restreinte » est une mention de protection, pas un niveau de classification. Une entreprise choisit librement ses propres noms, sauf si un client ou un contrat les impose." },
      { title: "Le tout vaut plus que ses parties", text: "Dix lignes anodines peuvent, réunies, révéler une fusion ou une maladie. La réunion se classe alors plus haut que chaque élément : c’est l’effet de compilation, proche de l’agrégation étudiée avec les bases de données. À l’inverse, retirer un paragraphe suffit parfois à faire redescendre un document." },
      { title: "Classer à la source, ou par héritage", text: "La classification d’origine est une décision, prise par quelqu’un qui en a le pouvoir. La classification dérivée (derivative) reprend le niveau des sources : un extrait garde le niveau de l’original, une synthèse prend le plus haut de ses sources. Résumer un document ne le déclasse pas." },
      { title: "Une fin prévue dès le début", text: "Baisser d’un niveau (downgrade) et déclassifier (declassify) sont deux décisions du propriétaire ou de l’autorité compétente. On inscrit une date ou un événement. Aux États-Unis, à défaut de date plus proche, le décret 13526 fixe dix ans, ou jusqu’à vingt-cinq si la sensibilité l’exige." },
      { title: "L’outil propose, l’humain confirme", text: "Un moteur repère bien un IBAN ou un numéro de carte, parce que ces formats ont une clé de contrôle. Il comprend mal le sens : un projet de fusion ne suit aucun format. On combine donc une étiquette par défaut, une suggestion automatique et le choix de l’auteur, sous le contrôle du propriétaire." },
    ],
    specimen: { title: "Extrait d’un guide de classification", lines: [
      { code: "Confidentiel : la divulgation causerait un dommage grave à une personne ou à la mutuelle.", note: "Le niveau est défini par une conséquence, pas par une liste de fichiers. Un cas nouveau peut donc être tranché." },
      { code: "Dossiers médicaux. Propriétaire : direction médicale. Niveau : Confidentiel.", note: "Une famille de données, une fonction qui décide, un niveau. L’auteur d’un document applique ce choix, il ne le réinvente pas." },
      { code: "Sans étiquette, un document est traité comme Interne.", note: "La règle par défaut. Elle évite qu’un oubli rende un document public." },
      { code: "Toute liste de plus de 500 adhérents passe Confidentiel, même sans donnée de santé.", note: "L’effet de compilation, rendu applicable par un seuil simple. Ce chiffre est un choix de la maison." },
      { code: "Comptes annuels : Confidentiel jusqu’à publication, puis Public.", note: "Une déclassification attachée à un événement. Personne n’a besoin d’y repenser." },
      { code: "Revue du guide : chaque année, et à chaque changement de loi.", note: "La sensibilité évolue. Le guide aussi, sous la responsabilité des propriétaires." },
    ] },
    further: [
      { name: "SGDSN, secret de la défense nationale", url: "https://www.sgdsn.gouv.fr/nos-missions/proteger/proteger-le-secret-de-la-defense-nationale", why: "Les deux niveaux français, leur définition, et le sort des anciens marquages." },
      { name: "Décret présidentiel 13526", url: "https://www.archives.gov/isoo/policy-documents/cnsi-eo.html", why: "Les trois niveaux américains, la classification dérivée, la compilation, les durées. En anglais." },
      { name: "NIST SP 800-60, volume 1", url: "https://csrc.nist.gov/pubs/sp/800/60/v1/r1/final", why: "Une méthode pour relier chaque type d’information à un niveau d’impact. En anglais." },
    ],
  },

  "classification-actifs": {
    points: [
      { title: "Deux maximums successifs", text: "FIPS 199 retient, pour chaque objectif (confidentialité, intégrité, disponibilité), la valeur la plus haute parmi les données portées. FIPS 200 prend ensuite la plus haute des trois : c’est le niveau global du système, qui oriente le choix des mesures de départ. La raison : perdre un objectif finit souvent par toucher les autres." },
      { title: "Sensibilité et criticité", text: "La sensibilité regarde surtout le dommage d’une divulgation. La criticité regarde ce qui s’arrête si l’actif manque. Un site d’information public est peu sensible, mais peut être critique. La liste des médecins de garde l’est aussi : presque publique, et indispensable à trois heures du matin." },
      { title: "L’héritage suit les copies", text: "Une sauvegarde, un instantané, une copie de test ou un fichier de vidage mémoire portent la même donnée, donc le même niveau. Un hyperviseur prend au moins celui de sa machine virtuelle la plus sensible. La console qui administre l’ensemble aussi : qui la tient tient le reste." },
      { title: "Monter est facile, redescendre se prouve", text: "Supprimer le fichier ne rend pas l’ancien niveau : des traces restent sur le support, dans les journaux, dans les sauvegardes. On purge selon une méthode adaptée au support, on garde la preuve, et le propriétaire fait modifier la fiche. Certaines organisations interdisent simplement tout retour en arrière." },
      { title: "Séparer coûte moins cher que surclasser", text: "Un seul fichier très sensible impose ses règles à toute la machine : journaux renforcés, accès restreints, support plus coûteux. Le déplacer sur un système dédié, isolé du reste, garde les autres au niveau ordinaire. C’est aussi ce qui réduit le périmètre d’un audit." },
      { title: "Chiffrer ne déclasse pas", text: "Le chiffrement protège la donnée au repos si le portable est volé éteint. Il ne change ni la valeur de la donnée, ni le niveau de la machine qui l’ouvre en clair. Il peut en revanche alléger certaines règles de transport, si la clé voyage ailleurs et si la politique le prévoit." },
    ],
    specimen: { title: "Le calcul d’un niveau, à la façon de FIPS 199", lines: [
      { code: "SC planning    = {(confidentiality, LOW), (integrity, LOW), (availability, MODERATE)}", note: "SC : security category. Une donnée peu sensible, mais dont l’absence désorganise l’accueil." },
      { code: "SC cotisations = {(confidentiality, MODERATE), (integrity, MODERATE), (availability, LOW)}", note: "Une fuite ou une erreur coûte. Une journée d’arrêt se rattrape." },
      { code: "SC dossiers    = {(confidentiality, HIGH), (integrity, HIGH), (availability, MODERATE)}", note: "Divulgué ou modifié, un dossier médical peut nuire gravement à une personne." },
      { code: "SC serveur     = {(confidentiality, HIGH), (integrity, HIGH), (availability, MODERATE)}", note: "Colonne par colonne, la valeur la plus haute des trois lignes précédentes. Ni somme, ni moyenne." },
      { code: "niveau global  = max(HIGH, HIGH, MODERATE) = HIGH", note: "La règle de FIPS 200 : un seul HIGH, et le système est « high-impact »." },
      { code: "sans dossiers  = max(MODERATE, MODERATE, MODERATE) = MODERATE", note: "Ce que l’on gagne en déplaçant les dossiers sur un autre serveur : tout un ensemble de mesures en moins. Après purge, bien sûr." },
    ] },
    further: [
      { name: "FIPS 199", url: "https://csrc.nist.gov/pubs/fips/199/final", why: "La définition des trois niveaux d’impact et la formule du calcul. En anglais." },
      { name: "FIPS 200", url: "https://csrc.nist.gov/pubs/fips/200/final", why: "Le passage au niveau global, et ce qu’il déclenche." },
      { name: "ANSSI, architectures des SI sensibles", url: "https://messervices.cyber.gouv.fr/guides/recommandations-pour-les-architectures-des-si-sensibles-ou-dr", why: "Comment isoler un système dont les données demandent plus." },
    ],
  },

  "manipulation-donnees": {
    points: [
      { title: "Pour l’œil, ou pour la machine", text: "Le NIST distingue le marquage de sécurité (marking), lisible par une personne, et l’étiquetage (labeling), attaché à la donnée pour qu’un système puisse décider. Beaucoup de textes, et des questions d’examen, emploient l’un pour l’autre. Regardez qui doit lire : un humain ou un logiciel." },
      { title: "L’étiquette à l’intérieur, le silence dehors", text: "Pour ses documents classifiés, l’État américain impose deux enveloppes. L’intérieure porte le niveau et les adresses. L’extérieure porte les adresses, et rien qui révèle un contenu classifié. La même logique vaut pour une bande : le niveau sur la cassette, un simple numéro sur le carton." },
      { title: "Tout étiqueter, même le public", text: "Si seules les données sensibles sont marquées, un support nu peut vouloir dire « public » ou « oubli ». Quand tout est marqué, l’absence d’étiquette devient un signal. En attendant l’examen, on traite le support comme sensible." },
      { title: "Ce que le fichier dit sans vous", text: "Une photo de téléphone peut contenir ses coordonnées GPS. Un document de bureau garde l’auteur, des commentaires, parfois d’anciennes versions. Un rectangle noir posé sur un PDF cache le texte à l’œil, pas au copier-coller. On retire le contenu, puis les métadonnées, puis on vérifie le fichier final." },
      { title: "Une étiquette peut se perdre", text: "Une capture d’écran, un copier-coller, une conversion de format : l’étiquette technique reste souvent derrière. Seul ce qui est lié à la donnée elle-même, comme un chiffrement assorti de droits, continue d’agir après la sortie. D’où l’usage combiné de l’étiquette, du DLP et du DRM." },
      { title: "Le partage a son propre code", text: "Le Traffic Light Protocol (TLP 2.0) dit jusqu’où un message peut être relayé : RED, AMBER+STRICT, AMBER, GREEN, CLEAR. C’est une consigne de diffusion entre équipes de sécurité, pas un niveau de classification. CLEAR a remplacé WHITE en 2022." },
    ],
    specimen: { title: "L’étiquette cachée dans un document de bureau", lines: [
      { code: "MSIP_Label_2f9c…_Enabled = true", note: "Une étiquette Microsoft Purview est posée. L’identifiant au milieu la désigne dans l’organisation. Les outils anti-fuite cherchent souvent cette ligne. Si la coédition des fichiers chiffrés est activée, Office la range ailleurs dans le fichier." },
      { code: "MSIP_Label_2f9c…_Name = Confidentiel-Medical", note: "Le nom interne de l’étiquette. Il peut différer de celui que l’utilisateur voit." },
      { code: "MSIP_Label_2f9c…_Method = Privileged", note: "Posée à la main par une personne. « Standard » voudrait dire par défaut ou automatiquement." },
      { code: "MSIP_Label_2f9c…_SetDate = 2026-12-23T09:12:04Z", note: "Quand elle a été posée. Utile pour savoir si le document a circulé sans étiquette auparavant." },
      { code: "MSIP_Label_2f9c…_ContentBits = 11", note: "Une somme : 1 pour l’en-tête, 2 pour le pied de page, 8 pour le chiffrement. Il manque 4, le filigrane." },
      { code: "MSIP_Label_2f9c…_SiteId = 71e0…", note: "L’organisation qui a posé l’étiquette. Celle d’un partenaire peut ne rien vouloir dire chez vous." },
    ] },
    further: [
      { name: "NIST SP 800-53 Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final", why: "La famille MP : MP-3 marquage, MP-4 stockage, MP-5 transport, MP-6 effacement et destruction. En anglais." },
      { name: "CNIL, guide de la sécurité des données personnelles", url: "https://www.cnil.fr/fr/guide-de-la-securite-des-donnees-personnelles", why: "Les gestes attendus, fiche par fiche, dont l’informatique mobile et les échanges avec l’extérieur." },
      { name: "FIRST, Traffic Light Protocol", url: "https://www.first.org/tlp/", why: "La définition exacte de chaque couleur." },
    ],
  },

  "roles-donnees": {
    points: [
      { title: "Le propriétaire est une personne, le responsable une organisation", text: "Le propriétaire de la donnée est un cadre désigné par la direction. Le responsable de traitement est, dans la plupart des cas, l’organisme lui-même : celui qui fixe les finalités et les moyens. Le comité européen le précise : c’est en général l’organisation, pas le directeur ou l’employé qui agit pour elle." },
      { title: "Le sous-traitant a ses propres devoirs", text: "Il agit sur instruction documentée, sécurise, tient son registre, et demande une autorisation écrite avant de recruter un autre sous-traitant. S’il décide lui-même du but, il devient responsable pour ce traitement (article 28.10 du RGPD). Il peut aussi être sanctionné directement." },
      { title: "Répondre de, ou exécuter", text: "Accountable : une seule personne rend des comptes. Responsible : celles qui font le travail. Le propriétaire est accountable de la donnée, le dépositaire est responsible des sauvegardes. Si la sauvegarde n’a jamais été restaurée pour essai, les deux ont un problème, mais pas le même." },
      { title: "Donnée et système, deux propriétaires possibles", text: "Le propriétaire du système (system owner) répond de la plateforme : plan de sécurité, correctifs, mise en service. Le propriétaire de la donnée fixe les règles que cette plateforme doit respecter. Une même machine peut porter les données de plusieurs propriétaires. Le plus exigeant l’emporte." },
      { title: "Le délégué conseille, il ne décide pas", text: "Le délégué à la protection des données (DPO) informe, contrôle et sert de contact à l’autorité. Il ne reçoit pas d’ordre sur ses missions et ne doit pas fixer lui-même les finalités ou les moyens : ce serait un conflit d’intérêts. La conformité reste l’affaire du responsable de traitement, et du sous-traitant pour ses propres devoirs." },
      { title: "Deux responsables pour un même but", text: "Quand la mutuelle et une clinique décident ensemble d’un dossier partagé, elles sont responsables conjoints (article 26). Un accord répartit les tâches. La personne concernée peut toutefois s’adresser à l’une ou à l’autre, quelle que soit cette répartition." },
    ],
    specimen: { title: "Un contrat de sous-traitance, clause par clause", lines: [
      { code: "Objet : hébergement de la base des adhérents, jusqu’au 31/12/2028.", note: "L’article 28 du RGPD exige l’objet, la durée, la nature et le but du traitement, les types de données et de personnes." },
      { code: "Le prestataire n’agit que sur instruction écrite de la mutuelle.", note: "C’est le cœur du rôle de sous-traitant. Réutiliser les données pour son propre compte le ferait changer de rôle." },
      { code: "Aucun autre prestataire n’intervient sans accord écrit préalable.", note: "L’accord peut être donné au cas par cas, ou de façon générale avec un droit d’opposition à chaque ajout." },
      { code: "Toute violation est signalée à la mutuelle sous 24 heures.", note: "La loi dit « dans les meilleurs délais ». Le contrat met un chiffre, pour laisser à la mutuelle le temps de tenir ses 72 heures." },
      { code: "En fin de contrat : restitution, puis suppression des copies.", note: "Au choix du responsable de traitement. Sauf si une loi oblige le prestataire à conserver." },
      { code: "La mutuelle peut faire auditer le service, sur pièces ou sur place.", note: "Sans droit d’audit écrit, la confiance ne se vérifie pas. Un grand fournisseur proposera souvent un rapport SOC 2 à la place." },
    ] },
    further: [
      { name: "CNIL, le RGPD, chapitre IV", url: "https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre4", why: "Les articles 24 à 39 : responsable, sous-traitant, violation, délégué." },
      { name: "EDPB, lignes directrices 07/2020", url: "https://www.edpb.europa.eu/documents/guideline/guidelines-072020-on-the-concepts-of-controller-and-processor-in-the-gdpr_en", why: "Des exemples concrets pour savoir qui est responsable, conjoint ou sous-traitant." },
      { name: "NIST SP 800-18 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/18/r2/final", why: "Le plan de sécurité d’un système : qui l’écrit, qui l’approuve, ce qu’il dit du propriétaire de la donnée. Version de juin 2026, en anglais." },
    ],
  },

  "cycle-donnee": {
    points: [
      { title: "Un modèle, plusieurs découpages", text: "Le plus répandu compte six phases : create, store, use, share, archive, destroy. Le programme de l’examen cite plutôt collecte, localisation, entretien, conservation, rémanence, destruction. Ce ne sont pas des cases obligatoires : une donnée peut être détruite sans avoir été archivée, ou revenir des archives pour un litige." },
      { title: "Entretenir, l’étape oubliée", text: "Une donnée gardée quinze ans doit rester lisible et juste. On vérifie son empreinte, on migre les vieux formats, on rechiffre quand l’algorithme faiblit, on conserve les clés aussi longtemps que les archives. Une archive chiffrée dont la clé est perdue est une destruction involontaire." },
      { title: "Archive et sauvegarde", text: "La sauvegarde est une copie récente, faite pour restaurer, qui tourne et s’efface. L’archive est l’exemplaire que l’on garde pour prouver ou répondre, sorti des outils quotidiens. Se servir des sauvegardes comme archives oblige à tout conserver, et rend une suppression ciblée presque impraticable." },
      { title: "La vision de la CNIL", text: "Base active : la donnée sert tous les jours. Archivage intermédiaire : elle ne sert plus, mais une obligation ou un litige possible justifie de la garder, à part, avec un accès restreint. Archivage définitif : un intérêt public. Les deux dernières phases ne sont pas automatiques, elles se justifient." },
      { title: "Détruire toutes les copies", text: "Exports, pièces jointes, caches, jeux de test, sous-traitants : la liste se prépare à la collecte. Pour les sauvegardes, on laisse en général expirer la rotation, et l’on tient une liste des suppressions à rejouer après une restauration. Sinon, la donnée effacée revient." },
      { title: "Détruire la clé", text: "Si chaque dossier est chiffré avec sa propre clé, effacer cette clé rend illisibles toutes les copies à la fois, même celles que l’on ne peut pas atteindre. C’est l’effacement cryptographique (crypto-shredding). Il suppose un chiffrement solide depuis le début, et aucune copie de la clé ailleurs." },
    ],
    specimen: { title: "Une règle de fin de vie dans un stockage cloud (Amazon S3)", lines: [
      { code: "\"ID\": \"pieces-adhesion\", \"Status\": \"Enabled\"", note: "La règle a un nom et elle est active. « Disabled » la laisserait en place sans effet." },
      { code: "\"Filter\": { \"Prefix\": \"adhesion/\" }", note: "Seuls les objets rangés sous ce préfixe sont concernés. Mal rangé, un document échappe à la règle." },
      { code: "\"Transitions\": [{ \"Days\": 90, \"StorageClass\": \"GLACIER_IR\" }]", note: "Après 90 jours, passage à un stockage moins cher. C’est une économie. L’accès ne devient pas plus restreint pour autant." },
      { code: "\"Expiration\": { \"Days\": 1825 }", note: "Environ cinq ans après la création de l’objet, pas après la fin du contrat. Si la durée légale part d’un événement, l’application doit s’en charger." },
      { code: "\"NoncurrentVersionExpiration\": { \"NoncurrentDays\": 30 }", note: "Avec le versionnage, l’expiration ne fait que masquer l’objet. Cette ligne supprime vraiment l’ancienne version, 30 jours plus tard." },
    ] },
    further: [
      { name: "CNIL, les durées de conservation", url: "https://www.cnil.fr/fr/passer-laction/les-durees-de-conservation-des-donnees", why: "Les trois phases, et la façon de fixer une durée." },
      { name: "AWS, règles de cycle de vie S3", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html", why: "Chaque élément de la règle, et son effet quand les versions sont conservées. En anglais." },
      { name: "CNIL, guide de la sécurité des données personnelles", url: "https://www.cnil.fr/fr/guide-de-la-securite-des-donnees-personnelles", why: "Sauvegardes, sous-traitance, fin de vie des matériels : les précautions de base." },
    ],
  },

  "collecte-minimale": {
    points: [
      { title: "Le but verrouille la suite", text: "L’article 5 du RGPD exige des finalités déterminées, explicites et légitimes. Réutiliser la donnée pour autre chose demande un but compatible, un nouveau consentement ou une loi. Un fichier d’adhérents ne devient donc pas une liste de prospection parce qu’il existe déjà." },
      { title: "Trois adjectifs à vérifier", text: "Adéquate : la donnée répond-elle vraiment à la question ? Pertinente : a-t-elle un lien avec le but ? Limitée : peut-on faire aussi bien avec moins ? Le test se fait champ par champ, et la réponse s’écrit. C’est aussi ce qu’un contrôle demandera en premier." },
      { title: "Moins précis suffit souvent", text: "Une année au lieu d’une date, une tranche au lieu d’un revenu, « majeur : oui » au lieu d’une copie de pièce d’identité. Combinées, une date de naissance, une commune et un sexe désignent fréquemment une seule personne. Baisser la précision protège même quand le nom a disparu." },
      { title: "Les collectes que personne n’a décidées", text: "Zone de commentaire libre où quelqu’un écrit une maladie, journaux qui gardent l’adresse complète des pages, outil de mesure d’audience, métadonnées d’une photo envoyée. On les cherche comme des champs à part entière. Un journal qui contient des dossiers doit être protégé comme eux." },
      { title: "L’exactitude est une exigence de sécurité", text: "Une donnée fausse et bien protégée reste dangereuse : un groupe sanguin erroné, un IBAN d’homonyme. On contrôle à la saisie, on note la source et la date, on permet à la personne de corriger, et l’on transmet la correction à ceux qui avaient reçu la donnée." },
      { title: "Par défaut, le moins possible", text: "L’article 25 demande que, sans aucun réglage de la personne, seules les données nécessaires soient traitées. Une case pré-cochée ne respecte pas cet esprit. Un champ facultatif doit être annoncé comme tel, avec ce qu’il apporte." },
    ],
    specimen: { title: "Un formulaire de devis qui n’accepte rien de trop (JSON Schema)", lines: [
      { code: "\"additionalProperties\": false", note: "Un champ qui n’est pas prévu fait échouer la validation. Sans cette ligne, un champ ajouté un jour par erreur entrerait en silence." },
      { code: "\"required\": [\"annee_naissance\", \"courriel\", \"personnes\"]", note: "Trois informations pour chiffrer un devis. Le nom viendra si la personne adhère." },
      { code: "\"annee_naissance\": { \"type\": \"integer\", \"minimum\": 1900, \"maximum\": 2026 }", note: "L’année suffit au tarif. Le jour et le mois ne serviraient qu’à identifier la personne." },
      { code: "\"personnes\": { \"type\": \"integer\", \"minimum\": 1, \"maximum\": 12 }", note: "Un nombre, pas la liste des enfants et leurs prénoms." },
      { code: "\"courriel\": { \"type\": \"string\", \"format\": \"email\", \"maxLength\": 254 }", note: "Attention : par défaut, « format » est une simple indication. Il faut activer le contrôle dans l’outil de validation." },
      { code: "\"telephone\": { \"type\": \"string\", \"description\": \"facultatif, pour etre rappele\" }", note: "Absent de « required », donc facultatif. L’écran doit le dire avec les mêmes mots." },
    ] },
    further: [
      { name: "CNIL, minimiser les données collectées", url: "https://www.cnil.fr/fr/minimiser-les-donnees-collectees", why: "Des conseils concrets pour celui qui conçoit le formulaire." },
      { name: "CNIL, le RGPD, chapitre II", url: "https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre2", why: "Le texte de l’article 5 : finalité, minimisation, exactitude." },
      { name: "JSON Schema, les objets", url: "https://json-schema.org/understanding-json-schema/reference/object", why: "Comment déclarer les champs permis, et refermer la liste. En anglais." },
    ],
  },

  "localisation-donnees": {
    points: [
      { title: "Trois mots à ne pas mélanger", text: "Résidence (residency) : le lieu de stockage choisi. Souveraineté (sovereignty) : la donnée relève des lois du pays où elle se trouve, et parfois d’autres. Obligation de localisation (localization) : une loi impose le lieu. Exemple : depuis fin septembre 2026, le code de la santé publique français impose aux hébergeurs de données de santé un stockage dans l’Espace économique européen." },
      { title: "La loi suit aussi l’entreprise", text: "Le CLOUD Act américain (2018) vise les données qu’un fournisseur soumis au droit des États-Unis détient ou contrôle, où que soit le disque. De son côté, l’article 48 du RGPD ne reconnaît une demande étrangère que si elle repose sur un accord international, sans fermer les autres motifs légaux de transfert. L’hébergeur peut se trouver pris entre les deux." },
      { title: "Transférer sans déplacer", text: "Pour le comité européen, un prestataire situé hors de l’Union qui consulte la base à distance reçoit un transfert. Un employé en voyage qui ouvre les dossiers de sa propre entreprise, non : la donnée reste chez le même responsable. Le risque, lui, existe dans les deux cas, et se traite." },
      { title: "Encadrer un transfert", text: "D’abord une décision d’adéquation. À défaut, des garanties : clauses contractuelles types ou règles internes de groupe, avec une analyse de la loi du pays d’arrivée (arrêt Schrems II, 2020). Vers les États-Unis, l’adéquation couvre les seules entreprises certifiées. Le Tribunal de l’Union l’a validée en septembre 2025. Un pourvoi est en cours (C-703/25 P)." },
      { title: "Les copies que l’on oublie de situer", text: "Réplique d’une autre région, sauvegarde, cache de diffusion, journaux, pièces jointes d’un ticket d’assistance, télémétrie. Chaque service a son propre réglage de lieu. On demande la liste par écrit, avec celle des sous-traitants, et l’on surveille leurs changements." },
      { title: "Qui tient la clé ?", text: "Si la mutuelle chiffre avant l’envoi et garde la clé hors du fournisseur, une copie saisie ou exigée reste illisible. Mais dès que le service doit chercher ou calculer sur la donnée, il la voit en clair. L’ANSSI préconise des offres qualifiées SecNumCloud pour les systèmes sensibles, notamment face aux lois extraterritoriales." },
    ],
    specimen: { title: "Une règle qui n’ouvre que la région de Paris (politique AWS)", lines: [
      { code: "\"Effect\": \"Deny\"", note: "Cette politique d’organisation (SCP) ne donne aucun droit. Elle fixe une limite, au-dessus des droits de chaque compte membre. Le compte de gestion, lui, n’y est pas soumis." },
      { code: "\"NotAction\": [\"iam:*\", \"sts:*\", \"organizations:*\", \"support:*\"]", note: "Tout est visé, sauf ces services dits globaux, dont les appels sont souvent traités dans une autre région. La vraie liste est plus longue." },
      { code: "\"Resource\": \"*\"", note: "Sur toutes les ressources." },
      { code: "\"StringNotEquals\": { \"aws:RequestedRegion\": [\"eu-west-3\"] }", note: "La condition : l’appel vise une autre région que Paris. Créer un serveur à Singapour n’aboutit plus. Mais la clé regarde la région appelée, pas l’effet : une réplication S3, réglée depuis Paris, peut encore copier ailleurs. Elle se limite à part." },
      { code: "\"ArnNotLike\": { \"aws:PrincipalARN\": \"arn:aws:iam::*:role/secours\" }", note: "L’exception, pour le rôle d’urgence. Elle doit être rare, surveillée et connue du propriétaire." },
    ] },
    further: [
      { name: "CNIL, transférer des données hors de l’UE", url: "https://www.cnil.fr/fr/les-outils-de-la-conformite/transferer-des-donnees-hors-de-lue", why: "Les outils juridiques disponibles, du plus simple au plus exceptionnel." },
      { name: "EDPB, lignes directrices 05/2021", url: "https://www.edpb.europa.eu/documents/guideline/guidelines-052021-on-the-interplay-between-the-application-of-article-3-and-the_en", why: "Douze exemples pour savoir ce qui est un transfert, dont l’accès à distance et le voyage." },
      { name: "ANSSI, hébergement des SI sensibles dans le cloud", url: "https://messervices.cyber.gouv.fr/guides/recommandations-pour-lhebergement-des-si-sensibles-dans-le-cloud", why: "Quel type d’offre pour quel niveau de sensibilité, lois étrangères comprises." },
    ],
  },
};
