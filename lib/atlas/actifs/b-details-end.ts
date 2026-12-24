import type { Details } from "../types";

/** Domain 2, "Allons dans les détails", the strong room: from the DLP to the cloud. A specimen's `code` is shown as it is. */

const ANSSI_CLOUD = { name: "ANSSI, hébergement des systèmes sensibles dans le cloud", url: "https://messervices.cyber.gouv.fr/guides/recommandations-pour-lhebergement-des-si-sensibles-dans-le-cloud" };

export const DETAILS_END: Record<string, Details> = {
  dlp: {
    points: [
      { title: "Un motif seul se trompe beaucoup", text: "Une suite de quinze chiffres peut être un numéro de colis. On ajoute un calcul : la clé 97 du numéro de sécurité sociale, la formule de Luhn pour une carte bancaire. Puis un mot proche, comme « sécurité sociale ». Chaque condition retire des fausses alertes, et peut en laisser passer de vraies." },
      { title: "L’empreinte reconnaît un document connu", text: "On calcule des empreintes de morceaux d’un document, ou des lignes d’une base (exact data match). L’outil retrouve un extrait recopié dans un courriel, sans garder l’original. Il ne reconnaît que ce qu’on lui a montré, et l’index se met à jour à chaque nouvelle version." },
      { title: "Trois places, trois angles morts", text: "Sur le réseau, elle doit déchiffrer TLS et perd le poste qui travaille ailleurs. Sur le poste, elle voit la clé USB, l’impression, le presse-papiers, mais seulement là où l’agent est installé. Dans le cloud, elle lit les fichiers partagés, pas ceux d’un service inconnu. Beaucoup fouillent aussi les stockages existants (discovery)." },
      { title: "Compter avant de bloquer", text: "Sur 200 000 courriels par mois, un taux de fausses alertes de 0,5 % donne environ 1 000 messages arrêtés à tort. Deux mesures guident le réglage : la précision, part des alertes qui sont justes, et le rappel, part des vraies fuites qui sont vues. Gagner sur l’une coûte souvent sur l’autre." },
      { title: "Bloquer avec une issue", text: "Entre avertir et bloquer, il existe un étage utile : la personne peut passer outre, en écrivant pourquoi. Les erreurs s’arrêtent, le travail légitime continue, et chaque justification est relue. Une même personne qui passe outre dix fois par semaine est une information." },
      { title: "Surveiller ses propres salariés", text: "Une DLP lit des messages. En France, on informe les personnes avant la mise en service, et l’on consulte le comité social et économique (CSE) dans les entreprises d’au moins cinquante salariés. La surveillance reste proportionnée au but, et peu de gens lisent le contenu des alertes. Un outil mal annoncé peut fragiliser la preuve qu’il apporte." },
    ],
    specimen: { title: "Une règle pour les numéros de sécurité sociale", lines: [
      { code: "motif : \\b[12]\\d{2}(0[1-9]|1[0-2])(\\d{2}|2[AB])\\d{6}\\d{2}\\b", note: "Sexe, année, mois, département (2A et 2B pour la Corse), commune et rang, clé. Version simplifiée : il existe des mois codés autrement, et des espaces à prévoir." },
      { code: "contrôle : clé = 97 - (13 premiers chiffres modulo 97)", note: "Au hasard, une suite n’a qu’une chance sur cent environ de porter la bonne clé. Pour la Corse, on remplace d’abord 2A par 19 et 2B par 18." },
      { code: "2880399999999 18 : conforme | 2880399999999 42 : écarté", note: "Un numéro inventé : 2880399999999 = 97 × 29694845360 + 79, et 97 - 79 = 18. Avec 42, la clé est fausse : c’est peut-être une référence de facture." },
      { code: "proximité : \"sécurité sociale\" ou \"NIR\" à moins de 300 caractères", note: "NIR est le nom officiel de ce numéro. Le contexte augmente la confiance, mais un fichier brut sans titre de colonne peut passer à côté." },
      { code: "1 à 9 numéros : avertir | 10 et plus : bloquer, justification possible", note: "La réaction suit la gravité. Un adhérent qui écrit son propre numéro n’est pas une fuite de base." },
      { code: "exception : dépôt chiffré vers l'assurance maladie", note: "Le métier envoie ces numéros tous les jours par un canal prévu. Une exception vise un canal précis, pas une personne." },
      { code: "mode : simulation jusqu'au 2027-01-31", note: "Rien n’est arrêté avant cette date. La règle note ce qu’elle aurait fait, et l’on corrige les lignes du dessus." },
    ] },
    further: [
      { name: "ANSSI, se protéger des fuites de données", url: "https://messervices.cyber.gouv.fr/guides/se-proteger-des-fuites-de-donnees", why: "L’essentiel en peu de pages, avec la place des outils de DLP." },
      { name: "Microsoft, découvrir la prévention des pertes de données", url: "https://learn.microsoft.com/fr-fr/purview/dlp-learn-about-dlp", why: "Un exemple concret : conditions, actions, mode simulation." },
      { name: "MITRE ATT&CK, exfiltration par un service web", url: "https://attack.mitre.org/techniques/T1567/", why: "Comment les données sortent vraiment, et comment on le détecte." },
    ],
  },

  drm: {
    points: [
      { title: "Deux clés, une enveloppe", text: "Le document est chiffré avec une clé symétrique à lui. Cette clé et la liste des droits sont enfermées dans une enveloppe que seul le serveur de droits peut ouvrir. Il ne reçoit donc pas forcément le document : pour accorder un accès, l’enveloppe lui suffit." },
      { title: "Le délai entre révoquer et couper", text: "Avec le service de gestion des droits de Microsoft, une licence d’utilisation dure trente jours par défaut. Après une première ouverture, le fichier s’ouvre donc sans connexion pendant ce délai. Plus la licence est courte, plus la révocation est rapide, et plus il faut être en ligne. On règle cette durée selon la sensibilité du document." },
      { title: "Des droits plus fins que lire et écrire", text: "Consulter, modifier, imprimer, copier un extrait, exporter vers un format libre : chaque droit a son nom technique. Interdire l’impression en laissant l’export ouvert ne protège guère. Lire la liste réelle des droits évite ce genre de trou." },
      { title: "La faille de l’écran", text: "Ce que l’œil voit, un téléphone le photographie : c’est l’analog hole. Un logiciel de lecture modifié peut aussi ignorer les règles, puisqu’il tient la clé au moment d’afficher. Un filigrane au nom du lecteur n’empêche rien, mais il aide à retrouver la source." },
      { title: "Et si le serveur disparaît ?", text: "Sans serveur, sans clé ou sans éditeur, les fichiers protégés deviennent illisibles, archives comprises. Il faut un compte de secours habilité à tout ouvrir (super user), surveillé de près, une copie des clés, et une déprotection avant l’archivage long." },
      { title: "Le droit, côté œuvres", text: "Contourner la protection technique d’une œuvre est interdit dans beaucoup de pays : section 1201 du DMCA aux États-Unis, article 6 de la directive 2001/29 dans l’Union européenne. Des exceptions existent, variables d’un pays à l’autre. L’examen attend surtout le principe." },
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
      { title: "Jeton ou chiffrement ?", text: "Un texte chiffré se rouvre avec la clé. Un jeton tiré au hasard n’a aucun lien mathématique avec l’original : il faut interroger le coffre. Un système qui ne voit que des jetons peut sortir du périmètre PCI DSS, s’il est isolé du coffre et ne peut pas demander le vrai numéro. Le coffre, lui, y reste. Il existe aussi des jetons calculés, sans coffre, qui dépendent d’une clé." },
      { title: "Hacher un numéro ne l’anonymise pas", text: "Les numéros de téléphone ou de sécurité sociale sont en nombre limité. On peut tous les hacher, puis comparer. Une fonction à clé secrète (HMAC) empêche ce calcul à qui n’a pas la clé. C’est une bonne pseudonymisation, pas un anonymat." },
      { title: "Trois épreuves pour l’anonymat", text: "Les autorités européennes regardent trois risques : isoler une personne (individualisation), relier deux enregistrements (corrélation), déduire une information (inférence). On y répond en généralisant, par exemple avec une tranche d’âge, ou en ajoutant du bruit. Un seul risque encore ouvert demande une analyse poussée. Un projet européen de lignes directrices (juillet 2026) reprend ces critères." },
      { title: "Du k-anonymat au bruit calculé", text: "k-anonymat : chaque combinaison visible concerne au moins k personnes. Si elles ont toutes la même maladie, on l’apprend quand même : la l-diversité exige des valeurs variées. La confidentialité différentielle ajoute un bruit dosé par un budget, epsilon. Plus il est petit, plus la protection est forte, et moins le total est précis." },
      { title: "Trois colonnes suffisent souvent", text: "Code postal, sexe, date de naissance : Latanya Sweeney estimait en 2000 que ce trio désigne une seule personne pour 87 % des Américains. Une étude de 2006 a refait le calcul et trouve 63 %. Le chiffre se discute, la leçon non : ces colonnes ordinaires sont des quasi-identifiants." },
      { title: "Personnelle pour qui ?", text: "En septembre 2025, la Cour de justice de l’Union européenne (affaire C-413/23 P) a précisé qu’une donnée pseudonymisée reste personnelle pour celui qui peut revenir au nom. Pour un destinataire qui n’en a pas les moyens, elle peut ne pas l’être. Cela s’apprécie au cas par cas." },
    ],
    specimen: { title: "La même personne, cinq traitements", lines: [
      { code: "KABORE | Rose | 1988-03-14 | 35042 | 4111 1111 1111 1111", note: "L’original : une personne inventée et un numéro de carte de test. Tout est lisible." },
      { code: "4111 11** **** 1111", note: "Masquage à l’affichage, dit dynamique : la base contient encore tout. PCI DSS limite l’affichage courant au début de la carte (BIN) et aux quatre derniers chiffres. Le masquage statique, lui, modifie une copie, par exemple pour des tests." },
      { code: "carte = tok_9f27c1e4b0", note: "Jeton. Tiré au hasard, il ne dit rien. Le numéro réel n’existe plus que dans le coffre." },
      { code: "id = HMAC-SHA256(clé, \"kabore|rose|1988-03-14\") = 10ed46e2639c4755…", note: "Pseudonyme. La même personne donne toujours le même code, ce qui permet un suivi. Qui a la clé peut le recalculer." },
      { code: "35-39 ans | département 35", note: "Généralisation, calculée en 2026. On perd en détail pour ressembler à beaucoup d’autres." },
      { code: "SELECT age, dept, COUNT(*) FROM export GROUP BY age, dept HAVING COUNT(*) < 5;", note: "Le contrôle avant publication : il sort les groupes de moins de cinq personnes, trop petits pour s’y fondre." },
    ] },
    further: [
      { name: "CNIL, l’anonymisation de données personnelles", url: "https://www.cnil.fr/fr/technologies/lanonymisation-de-donnees-personnelles", why: "Les trois critères et les deux familles de techniques, avec des exemples." },
      { name: "NIST SP 800-188", url: "https://csrc.nist.gov/pubs/sp/800/188/final", why: "Désidentifier des fichiers publics : méthodes, risques et gouvernance." },
      { name: "Golle, l’unicité des données démographiques", url: "https://crypto.stanford.edu/~pgolle/papers/census.html", why: "Le recalcul de 2006, court et lisible." },
    ],
  },

  casb: {
    points: [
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
      { code: "\"dlp_match\": { \"type\": \"nir\", \"count\": 312 }", note: "Le contenu a été lu : 312 numéros de sécurité sociale. Ce n’est plus un simple défaut de réglage." },
      { code: "\"action\": \"remove_public_link\", \"result\": \"success\"", note: "La correction passe par la même interface. Le fichier reste en place, seul le lien public disparaît." },
      { code: "\"notify\": \"sena\", \"ticket\": \"INC-2291\"", note: "La propriétaire du fichier est prévenue et un dossier s’ouvre : il faut savoir qui a ouvert ce lien depuis 2024." },
    ] },
    further: [
      { ...ANSSI_CLOUD, why: "Choisir un hébergement selon la sensibilité, avant de penser à l’outil." },
      { name: "Microsoft, les connecteurs par API d’un CASB", url: "https://learn.microsoft.com/fr-fr/defender-cloud-apps/enable-instant-visibility-protection-and-governance-actions-for-your-apps", why: "Ce que l’API permet service par service, et ses délais." },
      { name: "CISA, projet SCuBA", url: "https://www.cisa.gov/resources-tools/services/secure-cloud-business-applications-scuba", why: "Des réglages de référence pour les suites en ligne, et des outils libres pour les vérifier." },
    ],
  },

  cnapp: {
    points: [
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
      { ...ANSSI_CLOUD, why: "Le cadre en français, avant le choix des outils." },
      { name: "ANSSI, déploiement de conteneurs Docker", url: "https://messervices.cyber.gouv.fr/guides/recommandations-de-securite-relatives-au-deploiement-de-conteneurs-docker", why: "Droits, isolement et réglages d’un conteneur, point par point." },
      { name: "CNCF, sécurité des applications cloud natives", url: "https://tag-security.cncf.io/community/resources/security-whitepaper/", why: "Développer, distribuer, déployer, exécuter : le même parcours, sans vendeur." },
    ],
  },
};
