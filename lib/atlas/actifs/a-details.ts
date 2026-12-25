import type { Details } from "../types";

/** Domain 2, first half: the register, the labels, who answers for the data. A specimen's `code` is shown as it is. */
export const DETAILS: Record<string, Details> = {
  "inventaire-actifs": {
    points: [
      { title: "Réconcilier plusieurs sources", text: "Comparez l’inventaire approuvé avec la découverte réseau, les comptes cloud et les achats. Lorsqu’un actif n’apparaît que dans une source, demandez qui le possède et confirmez son état avant de l’ajouter ou de le retirer." },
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
      { name: "CISA, directive BOD 23-01", url: "https://www.cisa.gov/news-events/directives/bod-23-01-improving-asset-visibility-and-vulnerability-detection-federal-networks", why: "Ce que les agences fédérales civiles doivent faire : découvrir leurs équipements tous les 7 jours, automatiquement. En anglais." },
      { name: "CIS Control 1", url: "https://www.cisecurity.org/controls/inventory-and-control-of-enterprise-assets", why: "Pourquoi l’inventaire des équipements est le premier contrôle de la liste." },
      { name: "NIST, Cybersecurity Framework 2.0", url: "https://www.nist.gov/cyberframework", why: "La catégorie ID.AM : matériels, logiciels, services, données, et leur priorité." },
    ],
  },

  "informatique-fantome": {
    points: [
      { title: "Distinguer découverte et régularisation", text: "Un inventaire ou les déclarations des équipes indiquent qu’un service existe. Évaluez ensuite les données, le contrat, les accès et les alternatives approuvées. Cela permet de traiter l’usage réel sans perdre de vue le besoin qui l’a déclenché." },
      { title: "Ce que le filtrage web ne voit pas", text: "Sans déchiffrer TLS, un filtre voit au mieux le nom du site, pas le compte utilisé. Un compte personnel ouvert sur un service approuvé passe donc inaperçu. Un téléphone en 4G aussi. Et deux services cloud reliés entre eux se parlent sans passer par votre réseau." },
      { title: "Accepter une application, c’est donner une clé", text: "« Autoriser l’accès à votre agenda » crée un consentement OAuth. Changer le mot de passe ne retire pas cet accord : chez Microsoft Entra, par exemple, le jeton d’une application serveur reste valable. Des attaquants publient de fausses applications pour cela (consent phishing). On limite ce que chacun peut accepter seul, on revoit la liste, on révoque." },
      { title: "L’IA générative : quatre questions", text: "Le fournisseur garde-t-il le texte ? Le réutilise-t-il pour entraîner un modèle ? Où est-il traité ? Quel contrat nous lie ? La version gratuite et la version d’entreprise d’un même outil ont rarement les mêmes réponses. La règle simple : aucune donnée sensible dans un outil grand public, sans contrat." },
      { title: "Une découverte peut être une fuite", text: "Des dossiers de santé copiés dans un service sans contrat : HIPAA présume une violation, sauf si une analyse montre un risque faible de compromission. On prévient le responsable de la vie privée, on demande l’effacement, on garde la preuve. S’il faut prévenir les personnes, c’est au plus tard 60 jours après la découverte." },
      { title: "Trois catégories, pas deux", text: "Approuvé, toléré, interdit (sanctioned, tolerated, unsanctioned). La catégorie du milieu évite de tout bloquer : service accepté pour des données publiques, avec une date de revue. Le choix revient aux métiers et à la gestion des risques. L’informatique l’applique." },
      { title: "La vitesse de la réponse est un contrôle", text: "Si faire approuver un outil prend six mois, chacun s’en passera. Une voie rapide pour les cas à faible risque, un catalogue visible et un délai annoncé réduisent l’informatique fantôme. Le centre britannique NCSC insiste sur un point : si l’on blâme celui qui en parle, les autres se tairont." },
    ],
    specimen: { title: "Cinq traces, quatre oublis du registre", lines: [
      { code: "1798016412.318  48211 10.4.7.21 TCP_TUNNEL/200 84126 CONNECT notes-ia.example:443 awa HIER_DIRECT/203.0.113.24 -", note: "Journal d’un proxy Squid. Un tunnel TLS de 48 secondes vers un assistant inconnu. 84126 octets ont été rendus au poste : ce format ne dit pas ce qui est parti." },
      { code: "dnsmasq[812]: query[A] notes-ia.example from 10.4.7.38", note: "Journal DNS : un deuxième poste cherche le même service. Rapide à collecter, muet sur ce qui a été fait ensuite." },
      { code: "\"consentType\": \"Principal\", \"scope\": \"Calendars.ReadWrite offline_access\"", note: "Une application autorisée par une seule personne. Elle lit et modifie son agenda, même quand cette personne n’est pas connectée (offline_access)." },
      { code: "2026-11-30;Carte achats;TABLEAUX-FACILES;9,00 USD;Idriss", note: "Une note de frais. Neuf dollars ne déclenchent aucune alerte, mais révèlent un service payé en dehors du circuit des achats." },
      { code: "dhcpd: DHCPACK on 10.4.9.77 to b8:27:eb:12:34:56 (raspberrypi) via eth0", note: "Une adresse attribuée à un petit ordinateur que personne n’a déclaré. Le début de l’adresse matérielle désigne le fabricant, mais il peut être falsifié." },
    ] },
    further: [
      { name: "NCSC, Shadow IT", url: "https://www.ncsc.gov.uk/guidance/shadow-it", why: "Les causes, les moyens de découverte, et pourquoi éviter le reproche. En anglais." },
      { name: "Centre canadien pour la cybersécurité, l’IA générative", url: "https://www.cyber.gc.ca/fr/orientation/lintelligence-artificielle-generative-itsap00041", why: "Les risques, dont les données sensibles glissées dans une requête, et les mesures à prendre. En français." },
      { name: "NIST, AI Risk Management Framework", url: "https://www.nist.gov/itl/ai-risk-management-framework", why: "Un cadre volontaire pour gérer le risque de l’IA, avec un profil consacré à l’IA générative. En anglais." },
    ],
  },

  "classification-donnees": {
    points: [
      { title: "Choisir un niveau à partir d’un effet", text: "Pour une donnée, estimez les conséquences de trois événements distincts. Elle est divulguée, elle est modifiée sans droit ou elle cesse d’être disponible. Gardez la justification du niveau retenu et revoyez-la si l’usage change." },
      { title: "« Confidential » change de sens selon la maison", text: "Aux États-Unis, l’État classe selon le dommage à la sécurité nationale : Top Secret (exceptionnellement grave), Secret (grave), Confidential (dommage). Confidential y est donc le plus bas des trois. En dessous : Unclassified, dont une partie reste contrôlée (CUI). Dans une entreprise, Confidential est souvent le plus haut. Lisez bien de qui parle la question." },
      { title: "Non classifié, mais contrôlé", text: "Le CUI (Controlled Unclassified Information) n’est pas classifié. Une loi ou une politique fédérale demande pourtant de le protéger. Une entreprise sous contrat avec l’État peut en détenir. Au Canada, le fédéral emploie Confidentiel, Secret, Très secret, et à part Protégé A, B, C. Une entreprise choisit ses propres noms, sauf si un contrat les impose." },
      { title: "Le tout vaut plus que ses parties", text: "Dix lignes anodines peuvent, réunies, révéler une fusion ou une maladie. La réunion se classe alors plus haut que chaque élément : c’est l’effet de compilation, proche de l’agrégation étudiée avec les bases de données. À l’inverse, retirer un paragraphe suffit parfois à faire redescendre un document." },
      { title: "Classer à la source, ou par héritage", text: "La classification d’origine est une décision, prise par quelqu’un qui en a le pouvoir. La classification dérivée (derivative) reprend le niveau des sources : un extrait garde le niveau de l’original, une synthèse prend le plus haut de ses sources. Résumer un document ne le déclasse pas." },
      { title: "Une fin prévue dès le début", text: "Baisser d’un niveau (downgrade) et déclassifier (declassify) sont deux décisions du propriétaire ou de l’autorité compétente. On inscrit une date ou un événement. Aux États-Unis, à défaut de date plus proche, le décret 13526 fixe dix ans, ou jusqu’à vingt-cinq si la sensibilité l’exige." },
      { title: "L’outil propose, l’humain confirme", text: "Un moteur repère bien un numéro de carte bancaire, parce que ce format a une clé de contrôle. Il comprend mal le sens : un projet de fusion ne suit aucun format. On combine donc une étiquette par défaut, une suggestion automatique et le choix de l’auteur, sous le contrôle du propriétaire." },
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
      { name: "Archives nationales des États-Unis, le CUI", url: "https://www.archives.gov/cui/about", why: "Ce qui est contrôlé sans être classifié, et le décret 13556 qui l’organise. En anglais." },
      { name: "Décret présidentiel 13526", url: "https://www.archives.gov/isoo/policy-documents/cnsi-eo.html", why: "Les trois niveaux américains, la classification dérivée, la compilation, les durées. En anglais." },
      { name: "NIST SP 800-60, volume 1", url: "https://csrc.nist.gov/pubs/sp/800/60/v1/r1/final", why: "Une méthode pour relier chaque type d’information à un niveau d’impact. En anglais." },
    ],
  },

  "classification-actifs": {
    points: [
      { title: "Remonter la protection vers les dépendances", text: "Un serveur de copies, un outil de supervision et un poste d’administration peuvent lire des données ou donner accès à une ressource sensible. Incluez ces chemins dans l’évaluation au lieu de regarder seulement l’emplacement principal." },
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
      { name: "NIST SP 800-53B", url: "https://csrc.nist.gov/pubs/sp/800/53/b/upd1/final", why: "Les mesures de départ pour chaque niveau : LOW, MODERATE, HIGH. En anglais." },
    ],
  },

  "manipulation-donnees": {
    points: [
      { title: "Conserver l’étiquette pendant les transferts", text: "Si un fichier change d’outil ou de format, vérifiez que son classement suit le transfert. Lorsque le destinataire ne peut pas interpréter l’étiquette d’origine, faites appliquer une règle équivalente à sa réception." },
      { title: "Pour l’œil, ou pour la machine", text: "Le NIST distingue le marquage de sécurité (marking), lisible par une personne, et l’étiquetage (labeling), attaché à la donnée pour qu’un système puisse décider. Beaucoup de textes, et des questions d’examen, emploient l’un pour l’autre. Regardez qui doit lire : un humain ou un logiciel." },
      { title: "L’étiquette à l’intérieur, le silence dehors", text: "Pour ses documents classifiés, l’État américain impose deux enveloppes. L’intérieure porte le niveau et les adresses. L’extérieure porte les adresses, et rien qui révèle un contenu classifié. La même logique vaut pour une bande : le niveau sur la cassette, un simple numéro sur le carton." },
      { title: "Tout étiqueter, même le public", text: "Si seules les données sensibles sont marquées, un support nu peut vouloir dire « public » ou « oubli ». Quand tout est marqué, l’absence d’étiquette devient un signal. En attendant l’examen, on traite le support comme sensible." },
      { title: "Ce que le fichier dit sans vous", text: "Une photo de téléphone peut contenir ses coordonnées GPS. Un document de bureau garde l’auteur, des commentaires, parfois d’anciennes versions. Un rectangle noir posé sur un PDF cache le texte à l’œil, pas au copier-coller. On retire le contenu, puis les métadonnées, puis on vérifie le fichier final." },
      { title: "Une étiquette peut se perdre", text: "Une capture d’écran, un copier-coller, une conversion de format : l’étiquette technique reste souvent derrière. Seul ce qui est lié à la donnée elle-même, comme un chiffrement assorti de droits, continue d’agir après la sortie. D’où l’usage combiné de l’étiquette, du DLP et du DRM." },
      { title: "Le partage a son propre code", text: "Le Traffic Light Protocol (TLP 2.0) dit jusqu’où un message peut être relayé : RED, AMBER+STRICT, AMBER, GREEN, CLEAR. C’est une consigne de diffusion entre équipes de sécurité, pas un niveau de classification. CLEAR a remplacé WHITE en 2022." },
      { title: "Le papier et le fichier, mêmes niveaux", text: "Chaque niveau a ses règles pour les deux mondes. Papier : armoire fermée, impression avec le badge, broyage. Numérique : chiffré au repos et en transit, partage nominatif, pas de copie sur un appareil personnel. La fiche imprimée garde son niveau. Une règle qui n’existe que pour les fichiers laisse le dossier sur l’imprimante." },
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
      { name: "HIPAA, 45 CFR 164.310", url: "https://www.law.cornell.edu/cfr/text/45/164.310", why: "Les mesures physiques : mise au rebut, réemploi des supports, trace de leurs déplacements. En anglais." },
      { name: "FIRST, Traffic Light Protocol", url: "https://www.first.org/tlp/", why: "La définition exacte de chaque couleur." },
    ],
  },

  "roles-donnees": {
    points: [
      { title: "Identifier qui peut autoriser un nouveau traitement", text: "Demandez qui choisit la finalité, qui approuve l’accès et qui exécute la tâche. Un prestataire peut administrer le service. La décision de réutiliser des données dans un autre but appartient au responsable du traitement." },
      { title: "Le propriétaire est une personne, le controller une organisation", text: "Le propriétaire de la donnée est un cadre désigné par la direction. Le controller est en général l’organisation entière : celle qui fixe le but et les moyens. HIPAA emploie un autre mot, entité couverte (covered entity) : un assureur santé, une clinique. Ici, c’est la mutuelle, pas sa directrice." },
      { title: "Le prestataire a ses propres devoirs", text: "L’hébergeur qui garde des données de santé pour la mutuelle est un associé d’affaires (business associate), même si tout est chiffré et qu’il n’a pas la clé. Il sécurise, il signale les violations, il impose les mêmes règles à ses propres prestataires. HIPAA permet de le sanctionner directement." },
      { title: "Répondre de, ou exécuter", text: "Accountable : une seule personne rend des comptes. Responsible : celles qui font le travail. Le propriétaire est accountable de la donnée, le dépositaire est responsible des sauvegardes. Si la sauvegarde n’a jamais été restaurée pour essai, les deux ont un problème, mais pas le même." },
      { title: "Donnée et système, deux propriétaires possibles", text: "Le propriétaire du système (system owner) répond de la plateforme : plan de sécurité, correctifs, mise en service. Le propriétaire de la donnée fixe les règles que cette plateforme doit respecter. Une même machine peut porter les données de plusieurs propriétaires. Le plus exigeant l’emporte." },
      { title: "Deux responsables à nommer", text: "HIPAA demande de désigner une personne pour la vie privée (privacy official) et une pour la sécurité (security official). Elles écrivent les règles et veillent à leur application. Elles ne deviennent pas propriétaires de chaque donnée. Au Québec, ce rôle revient par défaut à la personne la plus haut placée, qui peut le déléguer par écrit." },
      { title: "Le rôle dépend de la tâche", text: "Pour ses adhérents, la mutuelle est une entité couverte. Si elle gère aussi les remboursements d’un autre assureur, elle devient son associée d’affaires, pour cette tâche seulement. HIPAA prévoit ce double rôle. Demandez donc toujours : pour cette donnée, qui fixe le but, et qui suit l’instruction ?" },
    ],
    specimen: { title: "Un contrat d’associé d’affaires (BAA), clause par clause", lines: [
      { code: "Usages permis : héberger et sauvegarder la base des adhérents.", note: "HIPAA (45 CFR 164.504) exige que le contrat fixe les utilisations et les communications permises. Hors de cette liste, c’est non, sauf si la loi l’impose." },
      { code: "Le prestataire applique la règle de sécurité HIPAA.", note: "Mesures administratives, physiques et techniques. Il en répond lui aussi devant le HHS." },
      { code: "Ses propres prestataires acceptent les mêmes restrictions, par écrit.", note: "La chaîne continue : celui qui répare la base à distance est soumis aux mêmes règles que celui qui l’héberge." },
      { code: "Toute violation est signalée à la mutuelle sous 24 heures.", note: "La loi laisse jusqu’à 60 jours après la découverte. Le contrat met un chiffre bien plus court, pour que la mutuelle ait le temps de prévenir à son tour." },
      { code: "En fin de contrat : restitution ou destruction, sans copie gardée.", note: "Si c’est faisable. Sinon, les protections du contrat continuent tant que la donnée existe." },
      { code: "Registres ouverts au HHS. La mutuelle peut demander un audit.", note: "L’accès du HHS est une clause obligatoire. Le droit d’audit du client se négocie. Un grand fournisseur proposera souvent un rapport SOC 2 à la place." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.504", url: "https://www.law.cornell.edu/cfr/text/45/164.504", why: "Le paragraphe (e) : ce que le contrat d’associé d’affaires doit contenir. En anglais." },
      { name: "HIPAA, 45 CFR 160.103", url: "https://www.law.cornell.edu/cfr/text/45/160.103", why: "Les définitions exactes : entité couverte, associé d’affaires, données de santé protégées. En anglais." },
      { name: "NIST SP 800-18 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/18/r2/final", why: "Le plan de sécurité d’un système : qui l’écrit, qui l’approuve, ce qu’il dit du propriétaire de la donnée. Version de juin 2026, en anglais." },
    ],
  },

  "cycle-donnee": {
    points: [
      { title: "Repérer les copies créées en cours de route", text: "Les exports, pièces jointes et sauvegardes suivent parfois une chaîne différente de la donnée principale. Cartographiez-les avec leur responsable et leurs délais propres afin de pouvoir appliquer le classement et la suppression jusque dans ces copies." },
      { title: "Un modèle, plusieurs découpages", text: "Le plus répandu compte six phases : create, store, use, share, archive, destroy. Le programme de l’examen cite plutôt collecte, localisation, entretien, conservation, rémanence, destruction. Ce ne sont pas des cases obligatoires : une donnée peut être détruite sans avoir été archivée, ou revenir des archives pour un litige." },
      { title: "Entretenir, l’étape oubliée", text: "Une donnée gardée quinze ans doit rester lisible et juste. On vérifie son empreinte, on migre les vieux formats, on rechiffre quand l’algorithme faiblit, on conserve les clés aussi longtemps que les archives. Une archive chiffrée dont la clé est perdue est une destruction involontaire." },
      { title: "Archive et sauvegarde", text: "La sauvegarde est une copie récente, faite pour restaurer, qui tourne et s’efface. L’archive est l’exemplaire que l’on garde pour prouver ou répondre, sorti des outils quotidiens. Se servir des sauvegardes comme archives oblige à tout conserver, et rend une suppression ciblée presque impraticable." },
      { title: "Actif, inactif, gelé", text: "Dossier actif : il sert tous les jours. Dossier inactif : il ne sert plus, mais une loi ou un contrat demande encore de le garder, à part, avec un accès restreint. Dossier gelé (legal hold) : un procès est prévisible, toute destruction s’arrête. Passer d’un état à l’autre est une décision que l’on note, pas un automatisme." },
      { title: "Détruire toutes les copies", text: "Exports, pièces jointes, caches, jeux de test, prestataires : la liste se prépare à la collecte. Pour les sauvegardes, on laisse en général expirer la rotation, et l’on tient une liste des suppressions à rejouer après une restauration. Sinon, la donnée effacée revient." },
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
      { name: "NIST SP 800-122", url: "https://csrc.nist.gov/pubs/sp/800/122/final", why: "Protéger les données personnelles de la collecte à la destruction, selon le dommage possible. En anglais." },
      { name: "AWS, règles de cycle de vie S3", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html", why: "Chaque élément de la règle, et son effet quand les versions sont conservées. En anglais." },
      { name: "NIST SP 800-88 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/88/r2/final", why: "La dernière étape : effacer ou détruire un support, et le prouver. En anglais." },
    ],
  },

  "collecte-minimale": {
    points: [
      { title: "Vérifier si une donnée moins précise suffit", text: "Si vous avez besoin de savoir si une personne atteint un seuil d’âge, une réponse oui ou non peut parfois suffire. Comparez les besoins en traitement, preuve et vérification avant de conserver la date complète." },
      { title: "Le but verrouille la suite", text: "On annonce le but avant de demander la donnée. S’en servir pour autre chose est une nouvelle décision, avec un nouvel accord ou une loi. Un fichier d’adhérents ne devient pas une liste de prospection parce qu’il existe déjà : pour démarcher avec des données de santé, HIPAA demande en principe l’autorisation écrite de la personne." },
      { title: "Le minimum nécessaire", text: "HIPAA (45 CFR 164.502) demande de limiter au nécessaire ce que l’on utilise, communique ou réclame. Les soins font exception : un médecin doit voir le dossier. Le test se fait champ par champ, et la réponse s’écrit. Au Québec, la Loi 25 va dans le même sens : en cas de doute, un renseignement est réputé non nécessaire." },
      { title: "Moins précis suffit souvent", text: "Une année au lieu d’une date, une tranche au lieu d’un revenu, « majeur : oui » au lieu d’une copie du permis de conduire. Combinés, une date de naissance, un code postal et un sexe désignent fréquemment une seule personne. Baisser la précision protège même quand le nom a disparu." },
      { title: "Les collectes que personne n’a décidées", text: "Zone de commentaire libre où quelqu’un écrit une maladie, journaux qui gardent l’adresse complète des pages, outil de mesure d’audience, métadonnées d’une photo envoyée. On les cherche comme des champs à part entière. Un journal qui contient des dossiers doit être protégé comme eux." },
      { title: "L’exactitude est une exigence de sécurité", text: "Une donnée fausse et bien protégée reste dangereuse : un groupe sanguin erroné, le numéro de compte d’un homonyme. On contrôle à la saisie, on note la source et la date, on permet à la personne de corriger, et l’on transmet la correction à ceux qui avaient reçu la donnée." },
      { title: "Par défaut, le moins possible", text: "Sans aucun réglage de la personne, le système recueille le moins possible (privacy by default). Une case pré-cochée ne respecte pas cet esprit. Un champ facultatif s’annonce comme tel, avec ce qu’il apporte. Au Québec, la Loi 25 l’impose aux services en ligne : les réglages de départ sont les plus protecteurs." },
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
      { name: "HIPAA, 45 CFR 164.502", url: "https://www.law.cornell.edu/cfr/text/45/164.502", why: "Le paragraphe (b) : la règle du minimum nécessaire, et ses exceptions. En anglais." },
      { name: "Commissariat à la protection de la vie privée du Canada, les 10 principes", url: "https://www.priv.gc.ca/fr/sujets-lies-a-la-protection-de-la-vie-privee/lois-sur-la-protection-des-renseignements-personnels-au-canada/la-loi-sur-la-protection-des-renseignements-personnels-et-les-documents-electroniques-lprpde/p_principle/", why: "Buts annoncés, collecte limitée, exactitude : les principes de la LPRPDE, en français." },
      { name: "JSON Schema, les objets", url: "https://json-schema.org/understanding-json-schema/reference/object", why: "Comment déclarer les champs permis, et refermer la liste. En anglais." },
    ],
  },

  "localisation-donnees": {
    points: [
      { title: "Vérifier au-delà de la région principale", text: "Demandez où sont situés les sites de secours et les lieux depuis lesquels l’assistance peut accéder aux données. Notez aussi les sous-traitants et les possibilités de transfert prévues par le contrat." },
      { title: "Trois mots à ne pas mélanger", text: "Résidence (residency) : le lieu de stockage choisi. Souveraineté (sovereignty) : la donnée relève des lois du pays où elle se trouve, et parfois d’autres. Obligation de localisation (localization) : une règle impose le lieu. Exemple : par contrat type, le ministère américain de la Défense garde ses données en nuage sur le territoire des États-Unis, sauf accord écrit." },
      { title: "La loi suit aussi l’entreprise", text: "Le CLOUD Act américain (2018) vise les données qu’un fournisseur soumis au droit des États-Unis détient ou contrôle, où que soit le disque. Une copie rangée à Montréal chez un fournisseur américain reste donc à portée d’un ordre américain. L’inverse existe aussi : la maison mère étrangère d’un hébergeur local peut recevoir une demande de son propre pays." },
      { title: "Partager sans déplacer", text: "Un prestataire qui ouvre la base depuis un autre pays n’a rien copié. Il a pourtant reçu la donnée, sous les lois de l’endroit où il se trouve. Pour HIPAA, il lui faut un contrat d’associé d’affaires. On limite aussi ce qu’il voit : session accompagnée, données masquées, accès ouvert le temps de la panne." },
      { title: "Quand la donnée quitte le Québec", text: "La mutuelle a des adhérents au Québec. Avant d’envoyer leurs renseignements ailleurs, même chez un simple hébergeur, la Loi 25 (article 17) demande une évaluation des facteurs relatifs à la vie privée (ÉFVP). On y pèse la sensibilité, le but, les protections et le droit du lieu d’arrivée. Puis une entente écrite fixe les règles." },
      { title: "Les copies que l’on oublie de situer", text: "Réplique d’une autre région, sauvegarde, cache de diffusion, journaux, pièces jointes d’un ticket d’assistance, télémétrie. Chaque service a son propre réglage de lieu. On demande la liste par écrit, avec celle des prestataires, et l’on surveille leurs changements." },
      { title: "Qui tient la clé ?", text: "Si la mutuelle chiffre avant l’envoi et garde la clé hors du fournisseur, une copie saisie ou exigée reste illisible. Mais dès que le service doit chercher ou calculer sur la donnée, il la voit en clair. Demandez donc où la clé est rangée, qui peut s’en servir, et si votre fournisseur peut être obligé de la remettre." },
    ],
    specimen: { title: "Une règle qui n’ouvre que la région de Montréal (politique AWS)", lines: [
      { code: "\"Effect\": \"Deny\"", note: "Les dossiers du Québec ont leur propre compte. Cette politique d’organisation (SCP) ne donne aucun droit. Elle fixe une limite, au-dessus des droits de chaque compte membre. Le compte de gestion, lui, n’y est pas soumis." },
      { code: "\"NotAction\": [\"iam:*\", \"sts:*\", \"organizations:*\", \"support:*\"]", note: "Tout est visé, sauf ces services dits globaux, dont les appels sont souvent traités dans une autre région. La vraie liste est plus longue." },
      { code: "\"Resource\": \"*\"", note: "Sur toutes les ressources." },
      { code: "\"StringNotEquals\": { \"aws:RequestedRegion\": [\"ca-central-1\"] }", note: "La condition : l’appel vise une autre région que Montréal. Créer un serveur à Singapour n’aboutit plus. Mais la clé regarde la région appelée, pas l’effet : une réplication S3, réglée depuis Montréal, peut encore copier ailleurs. Elle se limite à part." },
      { code: "\"ArnNotLike\": { \"aws:PrincipalARN\": \"arn:aws:iam::*:role/secours\" }", note: "L’exception, pour le rôle d’urgence. Elle doit être rare, surveillée et connue du propriétaire." },
    ] },
    further: [
      { name: "CLOUD Act, 18 USC 2713", url: "https://www.law.cornell.edu/uscode/text/18/2713", why: "Une seule phrase : remettre la donnée, qu’elle soit dans le pays ou non. En anglais." },
      { name: "Québec, loi sur les renseignements personnels dans le secteur privé", url: "https://www.legisquebec.gouv.qc.ca/fr/document/lc/p-39.1", why: "L’article 17 : l’évaluation et l’entente écrite avant toute sortie du Québec. En français." },
      { name: "Centre canadien pour la cybersécurité, clauses pour l’infonuagique", url: "https://www.cyber.gc.ca/fr/orientation/clauses-contractuelles-recommandees-matiere-cybersecurite-pour-services-infonuagiques-itsm50104", why: "Des clauses prêtes à adapter pour un contrat de services en nuage. En français." },
    ],
  },
  "politique-actifs": {
    points: [
      { title: "Prouver la fin de vie", text: "Un registre de retrait rattache un identifiant d’actif à son dernier emplacement, à la méthode d’assainissement et au destinataire. Pour un service cloud, vérifiez aussi la fermeture des ressources, des identités et des moyens de facturation." },
      { title: "Ce qu’écrit une politique de données", text: "Son périmètre, les rôles (propriétaire, dépositaire, utilisateur), les niveaux de classification, les lieux permis, la qualité attendue, les durées, la destruction, les exceptions et la date de revue. Une page ou deux suffisent. Le détail par type de document va dans le calendrier de conservation." },
      { title: "Parfois, la loi demande de l’écrire", text: "HIPAA exige des politiques et des procédures pour la sortie définitive des données de santé et des supports qui les portent, et pour vider un support avant de le réutiliser (45 CFR 164.310(d)). Au Québec, l’article 3.2 de la loi sur le secteur privé demande des politiques de conservation et de destruction, avec les rôles du personnel." },
      { title: "Couper avant d’effacer", text: "On débranche d’abord le réseau, sans rien effacer, et l’on attend quelques jours. Si un service oublié en dépendait, il se plaint, et l’on revient en arrière en une minute. Les anglophones parlent de « scream test ». La base de configuration (CMDB) évite une partie de ces surprises." },
      { title: "Le retrait d’une machine qui n’existe pas", text: "Une machine virtuelle n’a pas de benne. Il reste ses disques détachés, ses copies instantanées (snapshots), son adresse réservée, ses clés, et sa facture. On les cherche un par un. Pour le contenu, détruire la clé de chiffrement est souvent le seul effacement à votre portée." },
      { title: "Loué, prêté, rendu", text: "Un copieur loué a souvent un disque, avec l’image de ce qu’il a copié. Un téléphone d’employé garde la messagerie de la maison. Le contrat doit donc dire, avant la signature, qui efface, avec quelle méthode, et qui remet la preuve. Une fois l’appareil reparti, on demande une faveur." },
      { title: "Mesurer si la politique vit", text: "Part des actifs qui ont un propriétaire. Nombre d’appareils encore branchés après leur date de fin. Nombre de sorties sans certificat. Écart entre l’inventaire et ce que le réseau voit. Une politique signée et jamais mesurée est une intention." },
    ],
    specimen: { title: "La fiche de retrait d’un serveur", lines: [
      { code: "SRV-PAIE-02 | propriétaire : Idriss | décision de retrait : 2026-11-03", note: "Le propriétaire décide et date. Ce n’est pas le technicien qui passe devant la machine." },
      { code: "Dépendances : aucune depuis 14 jours, réseau coupé le 2026-11-10", note: "La coupure d’essai, avant tout effacement. Personne ne s’est plaint." },
      { code: "Conservation : 1 204 dossiers copiés vers ARCH-01, empreintes comparées", note: "Ce qui doit être gardé part d’abord. Comparer les empreintes prouve que la copie est identique." },
      { code: "Disques : 4, purge, n° de série notés, vérifiés par Paul", note: "La méthode, les numéros et une personne : ce que demande un certificat d’effacement (NIST SP 800-88)." },
      { code: "Accès : 2 comptes fermés, certificat révoqué, nom DNS retiré", note: "Ce que l’on oublie le plus. Un nom qui reste peut être repris par quelqu’un d’autre." },
      { code: "Contrat : licence rendue, maintenance arrêtée au 2026-12-31", note: "Un actif oublié continue de coûter." },
      { code: "État au registre : RETIRÉ le 2026-11-28, certificat CD-0417", note: "La ligne reste. Dans trois ans, quelqu’un demandera où sont passés ces disques." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.310", url: "https://www.law.cornell.edu/cfr/text/45/164.310", why: "Le paragraphe (d) : sortie, réutilisation et suivi des supports, avec ce qui est obligatoire." },
      { name: "LégisQuébec, Loi sur le secteur privé (P-39.1)", url: "https://www.legisquebec.gouv.qc.ca/fr/document/lc/p-39.1", why: "L’article 3.2 : les politiques à établir, de la conservation à la destruction." },
      { name: "NIST SP 1800-5", url: "https://csrc.nist.gov/pubs/sp/1800/5/final", why: "Un exemple complet de gestion des actifs informatiques, dans le secteur financier." },
    ],
  },
};
