import type { Details } from "../types";

/** Domain 8, "Allons dans les détails". Rooms: outils, epreuve. */

const SLSA = { name: "SLSA, version 1.2", url: "https://slsa.dev/spec/v1.2/" };
const DEVSECOPS = { name: "ANSSI, les essentiels du DevSecOps", url: "https://messervices.cyber.gouv.fr/guides/devsecops" };

export const DETAILS_END: Record<string, Details> = {
  "langages-memoire": {
    points: [
      { title: "Compilé, interprété, entre les deux", text: "C et Rust sont traduits d’avance en instructions du processeur. Un langage interprété, comme le shell, est lu au fur et à mesure. Java et C# passent par un code intermédiaire (bytecode) qu’une machine virtuelle vérifie et exécute. Livrer un programme compilé ne cache pas ses secrets : il se désassemble." },
      { title: "Erreur dans l’espace, erreur dans le temps", text: "Dans l’espace : lire ou écrire à côté de la zone prévue. Dans le temps : utiliser une zone déjà rendue, ou la rendre deux fois. Les langages à mémoire sûre traitent les deux. Un débordement y provoque en principe une erreur, pas une prise de contrôle. Si rien ne la traite, le programme s’arrête : cela reste une panne." },
      { title: "Les portes de service", text: "Rust a le mot « unsafe », pour ce que le compilateur ne sait pas vérifier. Python, Java et les autres appellent souvent des bibliothèques écrites en C : la garantie s’arrête à cette frontière. En Go, deux tâches qui écrivent la même donnée sans se coordonner peuvent corrompre la mémoire." },
      { title: "En attendant, blinder le C", text: "Options du compilateur, canaris de pile, zones non exécutables, adresses placées au hasard (ASLR), analyse statique, fuzzing. Ces mesures gênent l’attaquant sans supprimer l’erreur. Elles restent nécessaires pour le code qui ne sera pas réécrit avant des années." },
      { title: "L’objet et ses mots d’examen", text: "Encapsulation : l’objet cache ses données et n’offre que des méthodes. Héritage : une classe reprend celles d’une autre. Polymorphisme : une même demande, des réponses différentes. On cherche une forte cohésion (un module fait une seule chose) et un faible couplage (il dépend peu des autres)." },
      { title: "Un résultat mesuré", text: "Google a écrit le code neuf d’Android dans des langages à mémoire sûre, sans tout traduire. En 2025, la part des failles de mémoire y est passée pour la première fois sous 20 %. L’explication : les failles se concentrent dans le code récent, et le vieux code se corrige avec le temps." },
    ],
    specimen: { title: "Le compilateur Rust s’arrête sur une valeur déjà donnée", lines: [
      { code: "2 |     let dossier = String::from(\"Sena\");", note: "La variable dossier possède ce texte. En Rust, une valeur a un seul propriétaire." },
      { code: "3 |     let archive = dossier;", note: "La propriété passe à archive. Le compilateur note que dossier ne vaut plus rien." },
      { code: "4 |     println!(\"{dossier}\");", note: "Le programme tente quand même de lire dossier. En C, l’équivalent compile souvent." },
      { code: "error[E0382]: borrow of moved value: `dossier`", note: "Le message : on emprunte une valeur déjà déplacée. Aucun programme n’est produit." },
      { code: " --> src/main.rs:4:16", note: "Fichier, ligne 4, colonne 16 : l’endroit exact de l’usage fautif." },
      { code: "help: consider cloning the value if the performance cost is acceptable", note: "Le compilateur propose une issue : faire une vraie copie, si son coût est acceptable." },
    ] },
    further: [
      { name: "CISA et NSA, Memory Safe Languages (juin 2025)", url: "https://www.cisa.gov/resources-tools/resources/memory-safe-languages-reducing-vulnerabilities-modern-software-development", why: "Les bénéfices, les limites et la façon d’avancer sans tout réécrire." },
      { name: "CISA et partenaires, The Case for Memory Safe Roadmaps", url: "https://www.cisa.gov/resources-tools/resources/case-memory-safe-roadmaps", why: "Ce que doit contenir une feuille de route, avec la liste des langages cités." },
      { name: "ANSSI, règles de programmation sécurisée en Rust", url: "https://messervices.cyber.gouv.fr/guides/regles-de-programmation-pour-le-developpement-dapplications-securisees-en-rust", why: "En français : comment garder la garantie, et comment encadrer « unsafe »." },
    ],
  },
  "environnement-developpement": {
    points: [
      { title: "Ce que voit une extension", text: "Dans VS Code, une extension a les mêmes droits que l’éditeur : lire les fichiers, ouvrir une connexion, lancer un programme. Une extension honnête peut changer de main après son rachat. On limite donc la liste à des extensions choisies, et une nouvelle version n’est pas installée le jour même partout." },
      { title: "Ouvrir un projet, c’est déjà exécuter", text: "Un dossier reçu peut contenir des tâches qui se lancent toutes seules. Les éditeurs récents l’ouvrent en mode restreint tant que l’on ne lui fait pas confiance. Pour un code inconnu, on préfère une machine jetable, sans clés ni accès au réseau interne." },
      { title: "L’assistant qui invente", text: "Une étude de 2024 a fait écrire 576 000 morceaux de code à 16 modèles. En moyenne, au moins 5 % des paquets conseillés par les modèles commerciaux n’existaient pas, et près de 22 % pour les modèles ouverts. Un attaquant peut publier un paquet sous ce nom inventé. On vérifie donc avant d’installer." },
      { title: "Ce que l’on confie à l’assistant", text: "Le code envoyé quitte le poste. Le contrat dit-il où il va, combien de temps il est gardé, et s’il sert à l’entraînement ? On interdit les secrets et les données personnelles dans les questions. Le code généré passe par la même relecture et les mêmes tests que le reste." },
      { title: "Le moteur d’exécution compte aussi", text: "Le runtime est ce qui fait tourner le programme : machine virtuelle Java, Node.js, interpréteur Python. Il a ses propres failles et sa propre date de fin de support. On utilise la même version du poste à la production, sinon un test réussi ne prouve pas grand-chose." },
      { title: "Des droits à la mesure", text: "Le développeur a souvent besoin de droits élevés sur son poste. Raison de plus pour ne pas y laisser de clé de production, ni sa messagerie d’administrateur. Un environnement de développement en conteneur ou à distance limite les dégâts, et un nouveau collègue démarre le jour même." },
    ],
    specimen: { title: "devcontainer.json : un atelier jetable et identique pour tous", lines: [
      { code: "\"image\": \"registre.tamarin.example/atelier-node:22.4\"", note: "L’image vient du registre de la maison, avec une version précise. Tout le monde a les mêmes outils." },
      { code: "\"remoteUser\": \"node\"", note: "Les outils et le terminal tournent sous un compte ordinaire, pas en « root »." },
      { code: "\"runArgs\": [\"--cap-drop=ALL\"]", note: "Le conteneur démarre sans les privilèges particuliers du noyau. On ajoute au besoin." },
      { code: "\"containerEnv\": { \"BASE_URL\": \"postgres://essai@bdd-fictive/adherents\" }", note: "L’adresse vise une base de données inventées, propre au développement. Aucun mot de passe ici." },
      { code: "\"postCreateCommand\": \"npm ci\"", note: "À la création, installation des versions exactes du fichier de verrouillage." },
      { code: "\"customizations\": { \"vscode\": { \"extensions\": [\"dbaeumer.vscode-eslint\"] } }", note: "Les extensions voulues sont écrites dans le projet, donc relues comme du code." },
      { code: "\"forwardPorts\": [3000]", note: "Le port 3000 de l’application est rendu accessible depuis le poste, pour l’essayer dans le navigateur." },
    ] },
    further: [
      { name: "CNIL, encadrer les développements informatiques", url: "https://www.cnil.fr/fr/securite-encadrer-les-developpements-informatiques", why: "En français : séparer les environnements, travailler sur des données fictives, écarter les secrets." },
      { name: "VS Code, sécurité des extensions", url: "https://code.visualstudio.com/docs/configure/extensions/extension-runtime-security", why: "Ce que peut faire une extension, et comment limiter celles qui sont autorisées." },
      { name: "BSI et ANSSI, AI Coding Assistants", url: "https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/KI/ANSSI_BSI_AI_Coding_Assistants.html", why: "Rapport franco-allemand d’octobre 2024, en anglais : bénéfices, risques et recommandations." },
    ],
  },
  "depot-code": {
    points: [
      { title: "Dépôt, SCM, versions", text: "Un outil comme Git garde l’historique. La gestion de configuration logicielle (SCM) va plus loin, en quatre activités : identifier les éléments suivis (identification), maîtriser leurs changements (control), savoir quelle version est où (status accounting), vérifier que le réel correspond (audit). Le dépôt en est l’outil principal, pas la totalité." },
      { title: "Qui a vraiment écrit ?", text: "Dans Git, le nom et l’adresse de l’auteur sont un simple réglage local. N’importe qui peut taper ceux de Koffi. Un commit signé relie la modification à une clé. La signature ne dit pas que le code est bon, et une clé volée signe aussi bien que son propriétaire." },
      { title: "Les trous d’une règle de branche", text: "Trois oublis fréquents. Les administrateurs en sont dispensés par défaut chez certains hébergeurs. L’approbation reste valable alors que l’auteur a ajouté du code après. Le fichier qui décrit la chaîne de livraison se modifie sans relecture particulière. Chacun a son réglage." },
      { title: "Un secret déjà parti", text: "Ordre des gestes : révoquer, remplacer, chercher un usage anormal, puis nettoyer. Réécrire l’historique ne rattrape ni les copies faites sur les postes, ni les dérivations (forks), ni les pages gardées en cache. Pour la suite : une détection à l’envoi et un coffre facile à utiliser." },
      { title: "Lire un historique", text: "Un bon message explique pourquoi, avec le numéro de la demande. Des modifications petites et séparées se relisent mieux et s’annulent une par une. Le jour d’un incident, on retrouve en quelques minutes la version qui a introduit le défaut, et qui l’a approuvée." },
      { title: "Protéger le dépôt lui-même", text: "Plusieurs facteurs pour tous. Droits par équipe, revus à chaque départ. Jetons courts et limités à un dépôt. Une sauvegarde gardée ailleurs : si le compte de l’organisation est pris, l’intrus peut tout effacer. Et un journal d’audit que quelqu’un regarde." },
    ],
    specimen: { title: "Les règles de la branche principale, à la façon de l’API GitHub", lines: [
      { code: "\"required_approving_review_count\": 1", note: "Il faut au moins un avis favorable pour fusionner." },
      { code: "\"require_code_owner_reviews\": true", note: "Si un fichier a un responsable désigné, c’est son accord qui compte." },
      { code: "\"dismiss_stale_reviews\": true", note: "Du code ajouté après l’approbation annule celle-ci." },
      { code: "\"require_last_push_approval\": true", note: "Le dernier envoi doit être approuvé par une autre personne que celle qui l’a fait." },
      { code: "\"required_status_checks\": { \"strict\": true, \"contexts\": [\"tests\"] }", note: "Le contrôle « tests » doit réussir, sur une branche à jour avec la principale." },
      { code: "\"enforce_admins\": true", note: "La règle vaut aussi pour les administrateurs du dépôt." },
      { code: "\"allow_force_pushes\": false", note: "Personne ne réécrit l’historique de cette branche." },
    ] },
    further: [
      { name: "GitHub, à propos des branches protégées", url: "https://docs.github.com/fr/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches", why: "En français : chaque réglage, et ce qu’il laisse passer par défaut." },
      { name: "GitHub, supprimer des données sensibles d’un dépôt", url: "https://docs.github.com/fr/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository", why: "Pourquoi la révocation passe avant le nettoyage." },
      { name: "Pro Git, signer votre travail", url: "https://git-scm.com/book/fr/v2/Utilitaires-Git-Signer-votre-travail", why: "Le chapitre en français sur les commits et les versions signés." },
    ],
  },
  "chaine-livraison": {
    points: [
      { title: "Lire les niveaux de SLSA", text: "Build L1 aide contre les erreurs : la provenance existe, mais on peut la falsifier. L2 révèle une modification faite après la construction. L3 rend difficile une modification pendant la construction : chaque exécution est isolée et ne peut pas atteindre la clé de signature. Ce sont des niveaux par paquet." },
      { title: "Une seconde piste, pour le code", text: "Depuis la version 1.2, SLSA a aussi une piste Source. L1 : le code est sous gestion de versions. L2 : l’historique est conservé, avec une preuve. L3 : des contrôles techniques s’appliquent en continu. L4 : deux personnes de confiance approuvent, l’auteur et un relecteur par exemple. Les anciens niveaux uniques de 1 à 4 ne sont plus en vigueur." },
      { title: "La recette empoisonnée", text: "La chaîne exécute un fichier rangé dans le dépôt. Si un inconnu propose une modification de ce fichier, et que la chaîne l’exécute avec ses secrets, il a gagné. On sépare donc : les propositions extérieures tournent sans secret, et la recette elle-même exige une relecture." },
      { title: "Ce que l’on emprunte", text: "Une chaîne réutilise des actions écrites par d’autres. Une étiquette comme « v4 » peut changer de contenu. L’empreinte complète du commit, non. En mars 2025, un intrus a fait pointer les étiquettes de l’action tj-actions/changed-files vers un code piégé, qui écrivait les secrets des projets dans leurs journaux." },
      { title: "Des clés qui expirent", text: "Une clé longue durée rangée dans la chaîne finit par fuir. Avec OpenID Connect, la plateforme prouve quel dépôt et quelle branche s’exécutent, et le fournisseur cloud donne un jeton valable le temps de l’opération. Rien à voler le lendemain." },
      { title: "Installer sans tout risquer", text: "Canari : une petite part des utilisateurs d’abord. Bleu et vert : deux environnements complets, on bascule de l’un à l’autre. Interrupteur (feature flag) : le code est installé, mais éteint. Dans chaque cas, on fixe d’avance le signal qui déclenche le retour arrière." },
    ],
    specimen: { title: "Une chaîne GitHub Actions, lue par la sécurité", lines: [
      { code: "permissions: { contents: read, id-token: write }", note: "Le jeton de la tâche lit le code et peut demander une identité. Il ne peut pas modifier le dépôt." },
      { code: "runs-on: ubuntu-24.04", note: "Une machine neuve fournie par la plateforme, détruite à la fin." },
      { code: "- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1", note: "L’action est désignée par l’empreinte complète du commit. L’étiquette n’est qu’un commentaire." },
      { code: "- run: npm ci", note: "Installe exactement les versions du fichier de verrouillage, et s’arrête s’il ne correspond pas." },
      { code: "- run: npm test", note: "Un test en échec arrête la tâche : les étapes suivantes ne partent pas." },
      { code: "- run: npm pack", note: "Fabrique le paquet une seule fois. C’est lui qui sera signé, puis installé." },
      { code: "- run: cosign sign-blob --yes --bundle app.sigstore.json app-1.4.2.tgz", note: "Signe le paquet avec l’identité de la chaîne, sans clé à garder. La preuve va dans le fichier indiqué." },
      { code: "environment: production", note: "La tâche d’installation vise un environnement protégé, où l’on peut exiger l’accord d’une personne." },
    ] },
    further: [
      { ...SLSA, why: "La version en vigueur : pistes Build et Source, avec ce que chaque niveau garantit." },
      { name: "OWASP, dix risques des chaînes CI/CD", url: "https://owasp.org/projects/top-10-cicd-security-risks", why: "Les attaques les plus courantes, du compte trop puissant à la recette empoisonnée." },
      { ...DEVSECOPS, why: "En français : traiter la chaîne de production comme de l’administration." },
    ],
  },
  "tests-applicatifs": {
    points: [
      { title: "Comment SAST trouve", text: "Il suit une donnée depuis son entrée, la source, jusqu’à un point dangereux, le puits (sink). Si rien ne la nettoie en chemin, il alerte. D’où ses faux positifs : il ne reconnaît pas toujours un nettoyage écrit par vos soins. On le règle, on écarte ce qui ne s’applique pas, on garde la raison." },
      { title: "DAST a besoin d’un guide", text: "Sans compte, il s’arrête à la page de connexion et rend un rapport rassurant. On lui donne un compte d’essai, la description de l’API, la liste des pages. Il envoie de vraies requêtes : on le lance sur la recette, pas sur la production, car il peut créer des données ou bloquer des comptes." },
      { title: "SCA et la question de l’usage", text: "Une bibliothèque vulnérable n’est pas forcément appelée au mauvais endroit. Certains outils cherchent si la fonction en cause est atteignable. Cela aide à classer, pas à ignorer. SCA surveille aussi après la livraison : une faille publiée demain touche la version installée hier." },
      { title: "IAST et RASP, voisins différents", text: "Les deux placent un agent dans l’application. IAST observe pendant les essais et renseigne le développeur. RASP agit en production : il bloque un appel suspect. RASP protège en attendant, il ne corrige pas. Et un agent en production demande de l’attention : performance, compatibilité, droits." },
      { title: "Où les placer dans la chaîne", text: "Dans l’éditeur : les règles rapides. À chaque proposition : SAST sur le code modifié, SCA, recherche de secrets. Chaque nuit : DAST sur la recette. Avant une grande version : une personne. On ne bloque que sur des règles fiables, sinon l’équipe apprend à contourner." },
      { title: "Le socle du NIST", text: "Le rapport NIST IR 8397, d’octobre 2021, recommande onze techniques au minimum. On y trouve la modélisation des menaces, l’analyse statique, la recherche de secrets, les tests en boîte noire, le fuzzing et l’examen des composants inclus. Aucune ne remplace les autres." },
    ],
    specimen: { title: "Quatre rapports sur la même application (présentation simplifiée)", lines: [
      { code: "SAST  src/recherche.ts:42  injection SQL : req.query.nom -> db.query()", note: "Le fichier, la ligne, l’entrée et le point dangereux. Il reste à vérifier qu’aucun nettoyage n’existe." },
      { code: "SAST  src/outils/couleurs.ts:7  aléa faible : Math.random()", note: "Fausse alerte : ce hasard choisit une couleur, pas un jeton. On l’écarte en écrivant pourquoi." },
      { code: "DAST  Missing Anti-clickjacking Header [10020] x 3", note: "Alerte de l’outil ZAP : sur trois pages, rien n’interdit l’affichage dans le cadre d’un autre site. Ici, c’est un réglage du serveur, absent du code." },
      { code: "IAST  GET /recherche?nom=  requête SQL construite avec la saisie (l. 42)", note: "Même défaut que la première ligne, vu en marche. Deux outils d’accord : la priorité monte." },
      { code: "SCA   lodash 4.17.20  CVE-2021-23337  élevée  corrigée en 4.17.21", note: "La faille est dans un composant. Le remède est une mise à jour, pas une ligne de votre code." },
      { code: "Aucun outil : un code promo s'applique deux fois", note: "Le programme fait ce qui est écrit. La règle métier est fausse : Lina l’a trouvée en essayant." },
    ] },
    further: [
      { name: "NIST IR 8397", url: "https://csrc.nist.gov/pubs/ir/8397/final", why: "Les techniques de vérification à prévoir au minimum, expliquées une par une." },
      { name: "OWASP, outils d’analyse du code source", url: "https://community.owasp.org/Source_Code_Analysis_Tools", why: "Forces et faiblesses de SAST, sans promesse commerciale." },
      { name: "OWASP, guide de test des applications web", url: "https://owasp.org/projects/web-security-testing-guide", why: "Ce qu’une personne vérifie, y compris la logique métier." },
    ],
  },
  "fuzzing": {
    points: [
      { title: "D’où vient l’idée", text: "Barton Miller en fait un sujet de cours à l’université du Wisconsin fin 1988 : envoyer des caractères au hasard à des commandes Unix. L’article paraît en 1990 : 24 à 33 % des commandes tombent ou se figent. OSS-Fuzz, lancé par Google en 2016, teste des logiciels libres : plus de 13 000 vulnérabilités dans 1 000 projets en mai 2025." },
      { title: "Voir une erreur silencieuse", text: "Écrire un octet trop loin ne fait pas toujours tomber le programme. On compile donc une version d’essai avec des détecteurs (sanitizers). AddressSanitizer s’arrête au premier accès mémoire fautif qu’il détecte. Sans eux, le fuzzer passe à côté d’une partie de ce qu’il provoque." },
      { title: "Un bon point d’entrée", text: "On écrit une petite fonction, le harnais, qui donne l’entrée au code à tester et rien d’autre. Rapide, sans réseau, sans état gardé d’un essai à l’autre. Lancer toute l’application pour chaque essai donne dix essais par seconde au lieu de dix mille." },
      { title: "Au-delà du plantage", text: "Le fuzzer sait reconnaître une chute. Pour trouver une mauvaise réponse, il lui faut une règle : lire puis réécrire doit redonner le même fichier, deux bibliothèques doivent être d’accord, un montant n’est jamais négatif. C’est le même problème d’oracle que dans tous les tests." },
      { title: "Mesurer, puis s’arrêter", text: "Une courbe de couverture qui ne monte plus dit que l’outil tourne en rond : il faut d’autres graines, un dictionnaire de mots du format, ou contourner une vérification. Un essai court à chaque modification et un essai long chaque nuit forment un bon rythme." },
      { title: "Sur quoi le lancer", text: "Lecteurs d’images et de documents, décompression, protocoles, interfaces d’API, imports de fichiers. En priorité ce qui est écrit en C ou en C++ et reçoit des données inconnues. Jamais sur la production, ni sur le système d’un tiers sans accord écrit." },
    ],
    specimen: { title: "Une séance de fuzzing en Go (sortie abrégée)", lines: [
      { code: "$ go test -fuzz=FuzzLireDossier -fuzztime=10m", note: "Passe d’abord les tests ordinaires, puis déforme des entrées pour FuzzLireDossier, dix minutes au plus." },
      { code: "fuzz: elapsed: 0s, gathering baseline coverage: 0/192 completed", note: "L’outil rejoue d’abord les 192 exemples connus, pour savoir quels chemins ils touchent." },
      { code: "fuzz: elapsed: 3s, execs: 41280 (13759/sec), new interesting: 9 (total: 201)", note: "41 280 essais. Neuf entrées ont ouvert un nouveau chemin : elles rejoignent les 192 premières." },
      { code: "--- FAIL: FuzzLireDossier (7.42s)", note: "Un défaut, en moins de huit secondes. Avant de le montrer, l’outil a essayé de réduire l’entrée qui le provoque." },
      { code: "panic: runtime error: slice bounds out of range [:65535] with capacity 312", note: "Le fichier annonce une longueur de 65 535, la zone en compte 312. Go arrête le programme au lieu de lire à côté." },
      { code: "Failing input written to testdata/fuzz/FuzzLireDossier/a878c3134fe0404d", note: "L’entrée fautive est gardée dans le projet. Un simple « go test » la rejouera désormais." },
      { code: "go test -run=FuzzLireDossier/a878c3134fe0404d", note: "La commande pour rejouer ce seul cas, avant puis après la correction." },
    ] },
    further: [
      { name: "OWASP, le fuzzing", url: "https://community.owasp.org/Fuzzing", why: "Une introduction courte : origine, techniques, limites." },
      { name: "Go, le fuzzing intégré", url: "https://go.dev/doc/security/fuzz/", why: "Le meilleur point de départ pour essayer : l’outil est livré avec le langage." },
      { name: "OSS-Fuzz", url: "https://github.com/google/oss-fuzz", why: "Le fuzzing en continu des logiciels libres, avec son bilan chiffré." },
    ],
  },
  "efficacite-logicielle": {
    points: [
      { title: "Trois questions pour un contrôle", text: "Est-il mis en place correctement ? Fonctionne-t-il comme prévu ? Produit-il le résultat attendu ? Un filtre de saisie peut être installé, marcher, et laisser passer l’attaque qu’il devait arrêter. La troisième question est la plus oubliée, et c’est elle qui mesure l’efficacité." },
      { title: "Qui évalue ?", text: "Plus l’enjeu est fort, plus l’évaluateur doit être indépendant de l’équipe qui a construit. L’auto-évaluation sert au quotidien. Pour une décision d’ouverture, on demande un regard extérieur au projet, qui n’est pas payé à la réussite du calendrier." },
      { title: "Du sigle C&A à l’autorisation", text: "« Certification and accreditation » est l’ancien vocabulaire fédéral américain. Depuis 2010, le NIST parle d’évaluation puis d’autorisation d’exploiter (authorization to operate, ATO). La décision peut être oui, oui sous conditions, ou non. En France, l’homologation joue ce rôle." },
      { title: "Auditer un journal des changements", text: "On tire dans les deux sens. Du journal vers la production : ce changement approuvé est-il installé ? De la production vers le journal : ce fichier modifié a-t-il une demande ? Le second sens est celui qui révèle un changement clandestin. La preuve la plus simple : comparer des empreintes." },
      { title: "Traiter, puis revérifier", text: "Une mesure d’atténuation a un responsable, une échéance et un test qui prouve son effet. Fermer un écart parce que la date est passée n’est pas le corriger. Quand le risque reste, il est accepté par la bonne personne, pour une durée écrite, avec une date de réexamen." },
      { title: "Quand faut-il recommencer ?", text: "Nouvelle donnée sensible, nouvel accès depuis Internet, changement d’hébergeur, incident grave, ou date d’expiration atteinte. Avec une surveillance continue, on garde l’autorisation à jour par petites évaluations, au lieu d’un gros dossier tous les trois ans." },
    ],
    specimen: { title: "La décision d’autorisation signée par Nadège", lines: [
      { code: "Système     Espace adhérent, version 1.0, hébergé en interne", note: "Le périmètre. Une autre version ou un autre hébergement sort de la décision." },
      { code: "Fondée sur  Rapport d'évaluation E-07, par Samuel, 15 contrôles", note: "L’évaluation technique, faite par quelqu’un d’extérieur au projet." },
      { code: "Écart 1     Corrigé, vérifié par un nouvel essai le 9 mars", note: "Le risque est réduit, et la réduction est prouvée." },
      { code: "Écart 2     Compensé : accès limité au réseau interne jusqu'en juin", note: "Une mesure provisoire, avec une fin prévue." },
      { code: "Écart 3     Accepté : journaux gardés 6 mois au lieu de 12", note: "Le risque restant est nommé. Il sera inscrit au registre des risques." },
      { code: "Conditions  Test d'intrusion avant le 30 juin", note: "Une autorisation peut être donnée sous condition. Quelqu’un devra la suivre." },
      { code: "Valable     Jusqu'au 11 mars de l'an prochain, ou changement important", note: "Une date et un événement : le premier des deux rouvre le dossier." },
      { code: "Signé       Nadège, directrice générale", note: "La personne qui répond de l’activité, pas celle qui a fait les mesures." },
    ] },
    further: [
      { name: "NIST SP 800-37 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/37/r2/final", why: "Les étapes « Assess » et « Authorize », et le rôle de la personne qui autorise." },
      { name: "ANSSI, l’homologation de sécurité", url: "https://messervices.cyber.gouv.fr/guides/lhomologation-de-securite-des-systemes-dinformation", why: "La démarche française, dans sa version de décembre 2026." },
      { name: "NIST SP 800-53 Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final", why: "Voir la famille CM pour les changements, et SA-11 pour les essais du développeur." },
    ],
  },
};
