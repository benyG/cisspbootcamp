import type { Details } from "../types";

/** Domain 2, "Allons dans les détails", the strong room: from the DLP to the cloud. A specimen's `code` is shown as it is. */

export const DETAILS_END: Record<string, Details> = {
  dlp: {
    points: [
      { title: "Faire évoluer une règle sans interrompre le travail", text: "En mode observation, mesurez les transferts vraiment sensibles et les faux positifs. Choisissez ensuite des réponses adaptées au canal et à la destination. Gardez une procédure d’exception vérifiable pour les échanges légitimes." },
      { title: "Un motif seul se trompe beaucoup", text: "Une suite de neuf chiffres peut être un numéro de colis. Une carte bancaire porte une clé de contrôle (formule de Luhn), le numéro d’assurance sociale canadien aussi. Le SSN américain n’en a pas : on écarte les numéros jamais attribués, puis on exige un mot proche, comme « SSN ». Chaque condition retire des fausses alertes, et peut en laisser passer de vraies." },
      { title: "L’empreinte reconnaît un document connu", text: "On calcule des empreintes de morceaux d’un document, ou des lignes d’une base (exact data match). L’outil retrouve un extrait recopié dans un courriel, sans garder l’original. Il ne reconnaît que ce qu’on lui a montré, et l’index se met à jour à chaque nouvelle version." },
      { title: "Trois places, trois angles morts", text: "Sur le réseau, elle doit déchiffrer TLS et perd le poste qui travaille ailleurs. Sur le poste, elle voit la clé USB, l’impression, le presse-papiers, mais seulement là où l’agent est installé. Dans le cloud, elle lit les fichiers partagés, pas ceux d’un service inconnu. Beaucoup fouillent aussi les stockages existants (discovery)." },
      { title: "Compter avant de bloquer", text: "Sur 200 000 courriels par mois, un taux de fausses alertes de 0,5 % donne environ 1 000 messages arrêtés à tort. Deux mesures guident le réglage : la précision, part des alertes qui sont justes, et le rappel, part des vraies fuites qui sont vues. Gagner sur l’une coûte souvent sur l’autre." },
      { title: "Bloquer avec une issue", text: "Entre avertir et bloquer, il existe un étage utile : la personne peut passer outre, en écrivant pourquoi. Les erreurs s’arrêtent, le travail légitime continue, et chaque justification est relue. Une même personne qui passe outre dix fois par semaine est une information." },
      { title: "Surveiller ses propres employés", text: "Une DLP lit des messages. On l’annonce donc avant : une politique signée, un rappel à la connexion. L’employé sait alors que ces échanges ne sont pas privés. Au fédéral, l’accord d’une des parties suffit pour intercepter un échange. Certains États exigent celui de toutes. Peu de gens lisent le contenu des alertes, et la surveillance reste limitée au but." },
    ],
    specimen: { title: "Une règle pour les numéros de sécurité sociale", lines: [
      { code: "motif : \\b\\d{3}[- ]?\\d{2}[- ]?\\d{4}\\b", note: "Trois chiffres, deux, puis quatre : la forme AAA-GG-SSSS, avec tirets, espaces ou rien. Neuf chiffres à la suite, c’est très courant : ce motif seul sonne tout le temps." },
      { code: "écarter : début 000, 666 ou 900 à 999 | milieu 00 | fin 0000", note: "Ces numéros ne sont jamais attribués. Le SSN n’a pas de clé de contrôle : ce filtre est le seul calcul possible sur le numéro lui-même." },
      { code: "666-12-3456, 123-00-4567, 123-45-0000 : écartés tous les trois", note: "Un début, un milieu et une fin impossibles. Mais neuf chiffres pris au hasard ont encore près de neuf chances sur dix de passer. Il faut donc un autre indice." },
      { code: "proximité : \"SSN\" ou \"Social Security\" à moins de 300 caractères", note: "Le contexte fait ici le gros du travail. Mais un fichier brut sans titre de colonne peut passer à côté. L’empreinte de la vraie base (exact data match) le rattrape." },
      { code: "1 à 9 numéros : avertir | 10 et plus : bloquer, justification possible", note: "La réaction suit la gravité. Un adhérent qui écrit son propre numéro n’est pas une fuite de base." },
      { code: "exception : dépôt chiffré vers le prestataire de paie", note: "Le métier envoie ces numéros chaque mois par un canal prévu. Une exception vise un canal précis, pas une personne." },
      { code: "mode : simulation jusqu'au 2027-01-31", note: "Rien n’est arrêté avant cette date. La règle note ce qu’elle aurait fait, et l’on corrige les lignes du dessus." },
    ] },
    further: [
      { name: "Microsoft, reconnaître un SSN américain", url: "https://learn.microsoft.com/fr-fr/purview/sit-defn-us-social-security-number", why: "Le motif, les mots proches, et l’absence de somme de contrôle, tels qu’un vrai outil les emploie." },
      { name: "Microsoft, découvrir la prévention des pertes de données", url: "https://learn.microsoft.com/fr-fr/purview/dlp-learn-about-dlp", why: "Un exemple concret : conditions, actions, mode simulation." },
      { name: "MITRE ATT&CK, exfiltration par un service web", url: "https://attack.mitre.org/techniques/T1567/", why: "Comment les données sortent vraiment, et comment on le détecte." },
    ],
  },

  drm: {
    points: [
      { title: "Vérifier le comportement hors ligne", text: "Une application peut mettre une licence en cache. Examinez sa durée et la manière dont elle vérifie une révocation une fois reconnectée. Ce délai détermine quand une décision centrale peut se répercuter sur une copie déjà distribuée." },
      { title: "Deux clés, une enveloppe", text: "Le document est chiffré avec une clé symétrique à lui. Cette clé et la liste des droits sont enfermées dans une enveloppe que seul le serveur de droits peut ouvrir. Il ne reçoit donc pas forcément le document : pour accorder un accès, l’enveloppe lui suffit." },
      { title: "Le délai entre révoquer et couper", text: "Avec le service de gestion des droits de Microsoft, une licence d’utilisation dure trente jours par défaut. Après une première ouverture, le fichier s’ouvre donc sans connexion pendant ce délai. Plus la licence est courte, plus la révocation est rapide, et plus il faut être en ligne. On règle cette durée selon la sensibilité du document." },
      { title: "Des droits plus fins que lire et écrire", text: "Consulter, modifier, imprimer, copier un extrait, exporter vers un format libre : chaque droit a son nom technique. Interdire l’impression en laissant l’export ouvert ne protège guère. Lire la liste réelle des droits évite ce genre de trou." },
      { title: "La faille de l’écran", text: "Ce que l’œil voit, un téléphone le photographie : c’est l’analog hole. Un logiciel de lecture modifié peut aussi ignorer les règles, puisqu’il tient la clé au moment d’afficher. Un filigrane au nom du lecteur n’empêche rien, mais il aide à retrouver la source." },
      { title: "Et si le serveur disparaît ?", text: "Sans serveur, sans clé ou sans éditeur, les fichiers protégés deviennent illisibles, archives comprises. Il faut un compte de secours habilité à tout ouvrir (super user), surveillé de près, une copie des clés, et une déprotection avant l’archivage long." },
      { title: "Le droit, côté œuvres", text: "Aux États-Unis, la section 1201 du DMCA interdit de contourner la protection technique d’une œuvre. Des exceptions existent, et certaines sont revues tous les trois ans. Le Canada a une interdiction proche dans sa Loi sur le droit d’auteur (article 41.1). L’examen attend surtout le principe." },
    ],
    specimen: { title: "Une règle d’usage écrite en ODRL, la norme ouverte du W3C", lines: [
      { code: "\"@context\": \"http://www.w3.org/ns/odrl.jsonld\", \"@type\": \"Agreement\", \"uid\": \"https://tamarin.example/accords/118\"", note: "Le vocabulaire utilisé, la nature du texte (un accord entre deux parties nommées), et son identifiant, que la norme rend obligatoire." },
      { code: "\"assigner\": \"https://tamarin.example/archives\"", note: "Qui accorde les droits : le service de Fatou." },
      { code: "\"assignee\": \"https://tamarin.example/partenaires/cabinet-audit\"", note: "Qui les reçoit. Transférer le fichier à une autre personne ne lui transfère pas l’accord." },
      { code: "\"target\": \"https://tamarin.example/rapport-118\"", note: "Le document visé, et lui seul." },
      { code: "\"permission\": [{ \"action\": \"display\", \"constraint\": [ … ] }]", note: "Afficher est permis, sous condition. La condition est la ligne suivante." },
      { code: "{ \"leftOperand\": \"dateTime\", \"operator\": \"lteq\", \"rightOperand\": { \"@value\": \"2027-01-31\", \"@type\": \"xsd:date\" } }", note: "Tant que la date est inférieure ou égale (lteq) au 31 janvier 2027." },
      { code: "\"prohibition\": [{ \"action\": \"print\" }]", note: "Imprimer est interdit. ODRL exprime la règle : c’est le chiffrement et le logiciel de lecture qui la font respecter." },
    ] },
    further: [
      { name: "Microsoft, service de gestion des droits", url: "https://learn.microsoft.com/fr-fr/purview/azure-rights-management-learn-about", why: "Un IRM d’entreprise expliqué de bout en bout." },
      { name: "Microsoft, droits d’utilisation et licences", url: "https://learn.microsoft.com/fr-fr/purview/rights-management-usage-rights", why: "Le nom exact de chaque droit, et la durée de la licence." },
      { name: "W3C, modèle d’information ODRL", url: "https://www.w3.org/TR/odrl-model/", why: "La norme ouverte pour écrire permissions, interdictions et devoirs." },
    ],
  },

  masquage: {
    points: [
      { title: "Examiner les possibilités de rapprochement", text: "Pour un jeu destiné à être partagé, inventoriez les identifiants directs et les champs permettant un rapprochement. Évaluez aussi les données auxiliaires auxquelles le destinataire peut accéder et documentez le risque résiduel." },
      { title: "Jeton ou chiffrement ?", text: "Un texte chiffré se rouvre avec la clé. Un jeton tiré au hasard n’a aucun lien mathématique avec l’original : il faut interroger le coffre. Un système qui ne voit que des jetons peut sortir du périmètre PCI DSS, s’il est isolé du coffre et ne peut pas demander le vrai numéro. Le coffre, lui, y reste. Il existe aussi des jetons calculés, sans coffre, qui dépendent d’une clé." },
      { title: "Hacher un numéro ne l’anonymise pas", text: "Les numéros de téléphone ou de sécurité sociale sont en nombre limité. On peut tous les hacher, puis comparer. Une fonction à clé secrète (HMAC) empêche ce calcul à qui n’a pas la clé. C’est une bonne pseudonymisation, pas un anonymat." },
      { title: "HIPAA : deux voies pour désidentifier", text: "Safe Harbor : retirer dix-huit types d’identifiants, dont le nom, le téléphone, le SSN, l’adresse IP et les dates sauf l’année. Expert : une personne qualifiée montre que le risque de retrouver quelqu’un est très faible, et l’écrit. La première voie est simple, mais elle coûte en détail. La seconde garde plus de données utiles, mais elle se justifie." },
      { title: "Du k-anonymat au bruit calculé", text: "k-anonymat : chaque combinaison visible concerne au moins k personnes. Si elles ont toutes la même maladie, on l’apprend quand même : la l-diversité exige des valeurs variées. La confidentialité différentielle ajoute un bruit dosé par un budget, epsilon. Plus il est petit, plus la protection est forte, et moins le total est précis." },
      { title: "Trois colonnes suffisent souvent", text: "Code postal, sexe, date de naissance : Latanya Sweeney estimait en 2000 que ce trio désigne une seule personne pour 87 % des Américains. Une étude de 2006 a refait le calcul et trouve 63 %. Le chiffre se discute, la leçon non : ces colonnes ordinaires sont des quasi-identifiants." },
      { title: "Au Québec, trois questions", text: "Le règlement québécois sur l’anonymisation regarde trois risques. Peut-on isoler une personne (individualisation) ? Relier deux fichiers sur elle (corrélation) ? Déduire une information (inférence) ? On y répond en généralisant, par exemple avec une tranche d’âge, ou en ajoutant du bruit. Ces questions servent partout, même hors du Québec." },
    ],
    specimen: { title: "La même personne, cinq traitements", lines: [
      { code: "KABORE | Rose | 1988-03-14 | 05401 | 4111 1111 1111 1111", note: "L’original : une personne inventée et un numéro de carte de test. Tout est lisible." },
      { code: "4111 11** **** 1111", note: "Masquage à l’affichage, dit dynamique : la base contient encore tout. PCI DSS limite l’affichage courant au début de la carte (BIN) et aux quatre derniers chiffres. Le masquage statique, lui, modifie une copie, par exemple pour des tests." },
      { code: "carte = tok_9f27c1e4b0", note: "Jeton. Tiré au hasard, il ne dit rien. Le numéro réel n’existe plus que dans le coffre." },
      { code: "id = HMAC-SHA256(clé, \"kabore|rose|1988-03-14\") = 10ed46e2639c4755…", note: "Pseudonyme. La même personne donne toujours le même code, ce qui permet un suivi. Qui a la clé peut le recalculer. Calculé à partir du nom, ce code ne convient pas pour Safe Harbor, qui veut un code sans lien avec la personne." },
      { code: "35-39 ans | code postal 054", note: "Généralisation, calculée en 2026. On perd en détail pour ressembler à beaucoup d’autres. Safe Harbor admet ces trois premiers chiffres si la zone compte plus de 20 000 habitants." },
      { code: "SELECT age, zip3, COUNT(*) FROM export GROUP BY age, zip3 HAVING COUNT(*) < 5;", note: "Le contrôle avant publication : il sort les groupes de moins de cinq personnes, trop petits pour s’y fondre." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.514", url: "https://www.law.cornell.edu/cfr/text/45/164.514", why: "La liste des dix-huit identifiants, et la voie de l’expert. En anglais." },
      { name: "NIST SP 800-188", url: "https://csrc.nist.gov/pubs/sp/800/188/final", why: "Désidentifier des fichiers publics : méthodes, risques et gouvernance." },
      { name: "Québec, règlement sur l’anonymisation", url: "https://www.legisquebec.gouv.qc.ca/fr/document/rc/A-2.1,%20r.%200.1", why: "Les trois critères définis en une phrase chacun, et la démarche à suivre. En français." },
    ],
  },

  casb: {
    points: [
      { title: "Comparer maîtrise de session et inspection des fichiers", text: "Un contrôle dans le chemin de la connexion agit sur l’action immédiate de l’utilisateur. Un contrôle par API peut examiner des fichiers déjà présents et leurs permissions. Les deux modes répondent à des fenêtres de visibilité distinctes." },
      { title: "Proxy direct ou inverse", text: "Direct (forward) : un agent ou un réglage du poste envoie le trafic au CASB. Il couvre beaucoup de services, mais seulement sur les postes gérés. Inverse (reverse) : après l’authentification, la session du navigateur est renvoyée vers le CASB. Rien à installer, mais un service à la fois, et les applications installées suivent mal." },
      { title: "Le mode API a son rythme", text: "Le CASB lit le service avec les droits qu’on lui donne, souvent très larges : c’est un accès à protéger en premier. Le service limite le nombre d’appels. Le premier inventaire peut prendre des heures ou des jours, et l’alerte arrive après le partage, pas avant." },
      { title: "Découvrir sans rien brancher", text: "Les journaux du pare-feu, du proxy web ou de l’agent du poste suffisent pour un premier tableau : quels services, combien de personnes, quel volume envoyé. Le CASB les compare à un catalogue qui note chaque service. C’est le pilier visibilité, et souvent la première surprise." },
      { title: "Ce que recouvrent les quatre piliers", text: "Visibilité : quels services, par qui. Conformité : où sont les données, et sous quelles règles. Sécurité des données : DLP, chiffrement, partages. Protection contre les menaces : connexion depuis deux pays en une heure, fichier piégé, téléchargement massif." },
      { title: "Les applications qui se branchent entre elles", text: "Un module relié à la suite par OAuth lit les fichiers sans passer par votre réseau ni redemander un mot de passe. Un proxy ne le voit pas. En mode API, on liste ces autorisations et l’on retire celles que personne n’utilise." },
      { title: "Une brique, de moins en moins un produit seul", text: "Le CASB se vend souvent dans un ensemble : avec la passerelle web et l’accès réseau à confiance zéro (ZTNA), il forme le SSE, la partie sécurité du SASE. Son voisin, le SSPM, contrôle les réglages du service en ligne lui-même. L’examen attend le rôle de chacun." },
    ],
    specimen: { title: "Un événement de CASB, en mode API", lines: [
      { code: "\"time\": \"2026-12-23T02:14:09Z\", \"mode\": \"api\"", note: "Trouvé pendant une ronde de nuit. Personne n’ouvrait ce fichier : un proxy n’aurait rien vu passer." },
      { code: "\"app\": \"suite-bureautique\", \"object\": \"Suivi des arrêts.xlsx\"", note: "Le service relié et le fichier concerné. Son titre laisse déjà deviner des données de santé." },
      { code: "\"sharing\": \"anyone_with_link\", \"since\": \"2024-11-06\"", note: "Toute personne qui a le lien peut ouvrir. Le partage est ancien : l’API a trouvé un état, pas une action." },
      { code: "\"dlp_match\": { \"type\": \"ssn\", \"count\": 312 }", note: "Le contenu a été lu : 312 numéros de sécurité sociale (SSN). Ce n’est plus un simple défaut de réglage." },
      { code: "\"action\": \"remove_public_link\", \"result\": \"success\"", note: "La correction passe par la même interface. Le fichier reste en place, seul le lien public disparaît." },
      { code: "\"notify\": \"sena\", \"ticket\": \"INC-2291\"", note: "La propriétaire du fichier est prévenue et un dossier s’ouvre : il faut savoir qui a ouvert ce lien depuis 2024." },
    ] },
    further: [
      { name: "NIST SP 800-144", url: "https://csrc.nist.gov/pubs/sp/800/144/final", why: "Sécurité et vie privée dans le cloud public : ce que le client décide avant de choisir un outil. En anglais." },
      { name: "Microsoft, les connecteurs par API d’un CASB", url: "https://learn.microsoft.com/fr-fr/defender-cloud-apps/enable-instant-visibility-protection-and-governance-actions-for-your-apps", why: "Ce que l’API permet service par service, et ses délais." },
      { name: "CISA, projet SCuBA", url: "https://www.cisa.gov/resources-tools/services/secure-cloud-business-applications-scuba", why: "Des réglages de référence pour les suites en ligne, et des outils libres pour les vérifier." },
    ],
  },

  cnapp: {
    points: [
      { title: "Relier un constat à la charge de travail", text: "Un écart de configuration ou de permissions mérite d’être rapproché de la ressource et des données réellement exposées. Confirmez l’impact dans le service en fonctionnement avant de fixer la priorité de correction." },
      { title: "CSPM : lire les réglages par l’API", text: "L’outil interroge les interfaces du fournisseur et compare le résultat à des règles, souvent celles du CIS (Center for Internet Security). Aucun agent. Il voit un stockage public, un journal éteint, une clé jamais changée. Il ne voit pas ce qui se passe à l’intérieur d’une machine." },
      { title: "CWPP : avec ou sans agent", text: "Une sonde dans la machine ou sur le nœud voit les processus et les connexions, et réagit aussitôt. Une analyse sans agent lit une copie du disque : rien à installer, mais une photo périodique, aveugle à ce qui ne vit qu’en mémoire. Beaucoup d’équipes combinent les deux." },
      { title: "CIEM : l’écart entre accordé et utilisé", text: "Dans le cloud, un droit se cumule par groupe, rôle, ressource et compte. Le droit effectif devient vite impossible à calculer à la main. Le CIEM le compare avec les appels réellement faits, puis propose une version réduite. Il regarde aussi les identités de programmes, souvent plus nombreuses que les personnes." },
      { title: "Corriger à la source", text: "Un réglage corrigé à la main dans la console revient au prochain déploiement, si le modèle d’infrastructure (IaC) contient encore l’erreur. Le CNAPP cherche à relier l’alerte au fichier et à l’équipe d’origine. L’écart entre le modèle et le réel porte un nom : la dérive (drift)." },
      { title: "Un filtre avant le démarrage", text: "Entre l’image et l’exécution, un contrôle d’admission peut n’accepter que des images signées et déjà analysées. L’analyse seule ne bloque rien : une image notée « critique » démarre très bien si aucune règle ne la retient." },
      { title: "Ce que l’outil ne fait pas", text: "Il ne décide pas quelles données comptent, ne remplace ni la modélisation des menaces ni un test d’intrusion. Le terme vient du marché, et chaque éditeur y met des briques différentes. À l’achat comme à l’examen, on raisonne par fonction, pas par sigle." },
    ],
    specimen: { title: "Un même stockage, vu à chaque étape", lines: [
      { code: "resource \"aws_s3_bucket_public_access_block\" \"dossiers\" { block_public_policy = false … }", note: "Le code. Dans ce modèle Terraform, le verrou contre une règle publique est désactivé. C’est ici que la correction durera." },
      { code: "FROM python:3.9", note: "L’image. Cette version de Python n’est plus corrigée depuis octobre 2025 : une analyse d’image le signale." },
      { code: "FAIL  s3_bucket_level_public_access_block  dossiers", note: "Les réglages. L’outil libre Prowler, côté CSPM, constate dans le compte réel ce que le modèle annonçait. Affichage abrégé." },
      { code: "\"Effect\": \"Allow\", \"Action\": \"s3:*\", \"Resource\": \"*\"", note: "Les droits. L’application peut tout faire sur tous les stockages. Le CIEM constate qu’elle ne fait qu’en lire un seul." },
      { code: "Notice A shell was spawned in a container with an attached terminal", note: "L’exécution. La sonde libre Falco, côté CWPP, voit s’ouvrir un terminal dans un conteneur en service." },
      { code: "chemin : exposé + version sans correctif + droits larges -> dossiers", note: "Le croisement, propre au CNAPP. Des constats moyens, pris un par un, deviennent une seule urgence." },
    ] },
    further: [
      { name: "NIST SP 800-210", url: "https://csrc.nist.gov/pubs/sp/800/210/final", why: "Le contrôle d’accès dans le cloud, selon le modèle : IaaS, PaaS ou SaaS. En anglais." },
      { name: "NIST SP 800-190", url: "https://csrc.nist.gov/pubs/sp/800/190/final", why: "Les risques des conteneurs, de l’image à l’exécution, et les parades. En anglais." },
      { name: "CNCF, sécurité des applications cloud natives", url: "https://tag-security.cncf.io/community/resources/security-whitepaper/", why: "Développer, distribuer, déployer, exécuter : le même parcours, sans vendeur." },
    ],
  },
};
