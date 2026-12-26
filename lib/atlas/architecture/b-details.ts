import type { Details } from "../types";

/** Domain 3, rooms "machines" and "chantier", for someone who runs it. */
export const DETAILS: Record<string, Details> = {
  "virtualisation-conteneurs": {
    points: [
      { title: "Vérifier ce qui reste partagé", text: "Pour évaluer l’isolation, inventoriez le noyau, le réseau, les volumes et les identités d’administration communs. Les protections de l’hôte comptent particulièrement si plusieurs charges de travail partagent les mêmes ressources." },
      { title: "De quoi est faite la cloison d’un conteneur", text: "Les espaces de noms (namespaces) limitent ce qu’il voit : processus, réseau, fichiers. Les cgroups limitent ce qu’il consomme. Un filtre d’appels système (seccomp) réduit ce qu’il peut demander au noyau : celui de Docker en bloque environ 44 sur plus de 300. Ce sont trois réglages du même noyau, pas un mur." },
      { title: "Type 1 ou type 2, une frontière qui bouge", text: "À l’examen, le type 1 tourne sur le matériel et offre moins de surface à attaquer. Dans la pratique, la limite se brouille : KVM fait du noyau Linux lui-même un hyperviseur, et on le range le plus souvent en type 1. Retenez la question utile : combien de code y a-t-il sous la machine virtuelle ?" },
      { title: "Par où l’on s’évade", text: "Souvent par le matériel imité : carte réseau, contrôleur de disque, carte graphique, dossier partagé, presse-papiers commun. On retire donc les périphériques inutiles, on corrige l’hyperviseur vite et l’on évite de poser sur le même hôte une machine exposée à Internet et une machine sensible." },
      { title: "La console vaut toutes les machines", text: "Qui administre l’hyperviseur peut éteindre, copier ou chiffrer d’un coup tous les disques virtuels, sans entrer dans une seule machine. La console va sur un réseau d’administration séparé, avec plusieurs facteurs. Les sauvegardes restent hors de sa portée." },
      { title: "Les instantanés gardent tout", text: "Un instantané (snapshot) pris en marche contient la mémoire, donc parfois des clés et des mots de passe. Et revenir à un instantané de mars ramène les failles de mars. On le protège comme la machine, on lui donne une durée de vie et l’on corrige avant de remettre en service." },
      { title: "Une image n’est pas figée par son étiquette", text: "L’étiquette « latest », ou même « 2.4 », peut désigner demain un autre contenu. L’empreinte sha256 désigne un contenu précis. Une image saine le jour de sa construction vieillit : on l’analyse aussi après, et l’on reconstruit au lieu de corriger en place. L’option --privileged annule presque toute l’isolation." },
    ],
    specimen: { title: "Lancer un conteneur en serrant les réglages", lines: [
      { code: "docker run --read-only \\", note: "Le système de fichiers du conteneur est en lecture seule. Un intrus ne peut pas y déposer ses outils." },
      { code: "  --user 10001:10001 \\", note: "Le programme tourne sous un compte ordinaire. Par défaut, ce serait souvent root." },
      { code: "  --cap-drop ALL \\", note: "On retire toutes les capacités, ces morceaux du pouvoir de root. On n’en rend une que si le programme en a besoin." },
      { code: "  --security-opt no-new-privileges=true \\", note: "Aucun programme lancé ensuite ne peut gagner de droits, même avec le bit setuid." },
      { code: "  --memory 256m --pids-limit 100 \\", note: "Un plafond de mémoire et de processus. Un conteneur emballé n’étouffe pas ses voisins." },
      { code: "  --tmpfs /tmp:rw,noexec,nosuid,size=16m \\", note: "Un petit espace temporaire, en mémoire. On peut y écrire, pas y exécuter." },
      { code: "  registry.tamarin.example/rembours@sha256:9f2c…41e7", note: "L’image vient du registre de la maison et se désigne par son empreinte, pas par une étiquette." },
    ] },
    further: [
      { name: "NIST SP 800-190", url: "https://csrc.nist.gov/pubs/sp/800/190/final", why: "Le guide de la sécurité des conteneurs : images, registres, orchestrateur, hôte." },
      { name: "OWASP, Docker Security Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html", why: "Les réglages du spécimen, expliqués un par un." },
      { name: "NIST SP 800-125A rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/125/a/r1/final", why: "Les fonctions de base d’un hyperviseur, ce qui les menace et comment les régler." },
    ],
  },

  "modeles-cloud": {
    points: [
      { title: "Vérifier le service réellement acheté", text: "Un nom comme PaaS est un point de repère. Comparez ensuite le contrat, la console et la documentation pour savoir qui vérifie les correctifs de chaque couche et qui doit répondre d’une mauvaise configuration." },
      { title: "Partager sans se voir", text: "Dans un cloud public, votre machine côtoie celle d’un inconnu. On craint trois choses : une évasion, une fuite par le matériel partagé, des restes de données sur un disque réattribué. Réponses : chiffrer avec sa propre clé, demander des hôtes réservés pour le plus sensible, vérifier comment le fournisseur efface." },
      { title: "La console, première cible", text: "Tout se crée et se détruit par une API. Une clé d’administration volée permet de copier un disque ou de supprimer une région, sans toucher à un serveur. Plusieurs facteurs, droits réduits, clés de courte durée, et un journal envoyé vers un compte que l’administrateur du quotidien ne peut pas effacer." },
      { title: "L’élasticité a un prix", text: "Le service grandit tout seul pour absorber la demande, y compris une demande malveillante. La facture monte alors au lieu du service qui tombe : on parle de déni de portefeuille (denial of wallet). On fixe des plafonds, des alertes de dépense et une limite d’appels par client." },
      { title: "Privé ne veut pas dire chez soi", text: "Pour le NIST, un cloud privé sert une seule organisation. Il peut être tenu par un tiers, et se trouver hors de ses murs. À l’inverse, un réseau privé virtuel (VPC) est une portion isolée d’un cloud public : ses machines restent, sauf option, sur du matériel partagé." },
      { title: "Hybride et multicloud", text: "L’hybride relie au moins deux infrastructures distinctes, par une technique qui permet de déplacer données ou applications. Le multicloud, c’est employer plusieurs fournisseurs. Ce mot est courant, mais il ne figure pas parmi les quatre modèles de déploiement du NIST." },
      { title: "Penser à la sortie dès l’entrée", text: "Plus le service est complet, plus il est difficile à quitter. Le contrat dit dans quel format on récupère ses données, en combien de temps, et quand le fournisseur les efface. Si l’on tient soi-même la clé, la détruire rend les copies restantes illisibles (crypto-shredding)." },
    ],
    specimen: { title: "La fiche d’un service loué", lines: [
      { code: "service_model: PaaS (managed database)", note: "Une base prête à l’emploi. On n’a pas accès au système qui la porte." },
      { code: "deployment_model: public, region us-east-1", note: "Infrastructure partagée avec d’autres clients, dans une région choisie." },
      { code: "provider_patches: operating system, database engine", note: "Le fournisseur corrige ces deux couches. À vérifier dans le contrat, avec les délais." },
      { code: "customer_manages: accounts, network rules, data", note: "Ce qui reste à la mutuelle. Une base ouverte à tout Internet serait donc son erreur." },
      { code: "encryption_key: customer-managed", note: "La mutuelle crée la clé et peut la retirer. Le fournisseur l’utilise tant qu’elle l’y autorise." },
      { code: "audit_evidence: SOC 2 Type II, yearly", note: "On ne visite pas le centre de données. On lit le rapport d’un auditeur, qui couvre une période." },
      { code: "exit: SQL export, deletion within 30 days", note: "Un format lisible ailleurs, et un délai d’effacement après le départ." },
    ] },
    further: [
      { name: "NIST SP 800-145", url: "https://csrc.nist.gov/pubs/sp/800/145/final", why: "La définition officielle, en quelques pages : cinq caractéristiques, trois services, quatre déploiements." },
      { name: "NIST SP 800-210", url: "https://csrc.nist.gov/pubs/sp/800/210/final", why: "Le contrôle d’accès à prévoir en IaaS, en PaaS et en SaaS." },
      { name: "Centre canadien, évaluer et autoriser un service en nuage (ITSP.50.105)", url: "https://www.cyber.gc.ca/fr/orientation/guide-sur-levaluation-et-lautorisation-de-la-securite-infonuagique-itsp50105", why: "En français : quoi vérifier avant de choisir, selon le modèle de service et de déploiement." },
    ],
  },

  "systemes-industriels": {
    points: [
      { title: "Coordonner les protections avec l’exploitation", text: "Avant de changer un réglage ou de segmenter un équipement, vérifiez les effets sur le procédé, les contraintes de délai et les alarmes nécessaires à la sûreté. Testez la réaction en cas de perte de liaison dans un cadre prévu." },
      { title: "Des protocoles qui croient tout le monde", text: "Modbus/TCP (port 502) ne connaît ni compte, ni signature, ni chiffrement : une demande bien formée est exécutée. Une version protégée existe (Modbus/TCP Security, port 802) avec TLS et certificats, mais il faut du matériel qui la prend en charge. À défaut, un pare-feu industriel ne laisse passer que les fonctions utiles." },
      { title: "Un scan peut arrêter une machine", text: "Un vieil automate a peu de mémoire. Un balayage de ports, banal dans les bureaux, peut le bloquer. On préfère l’écoute passive : une copie du trafic, analysée à part. Un test actif se fait sur un banc d’essai, ou pendant un arrêt, avec l’accord de l’exploitant." },
      { title: "Qui a le droit de parler à qui", text: "Dans le modèle de Purdue, un équipement du niveau 4 ne joint pas directement le niveau 3, ni ceux du dessous. Les échanges passent par la DMZ : copie des mesures, relais des mises à jour, rebond pour le prestataire. Une diode de données va plus loin : le trafic ne peut circuler que dans un sens." },
      { title: "Le système de sûreté reste à part", text: "Un système instrumenté de sûreté (SIS) met l’installation à l’arrêt si un seuil est franchi. Il est indépendant de la conduite, pour marcher même quand elle est compromise. En 2017, le programme malveillant Triton a visé précisément un tel système : le séparer du réseau est une mesure de survie." },
      { title: "IEC 62443, le langage commun", text: "La série couvre l’exploitant, l’intégrateur et le fabricant. Chaque zone vise un niveau, de SL 1 (violation accidentelle) à SL 4 (attaquant très motivé, avec de grands moyens), sur sept exigences de base : identification, usage, intégrité, confidentialité, flux limités, réaction, disponibilité." },
      { title: "Une bonne règle de bureau peut être mauvaise ici", text: "Un écran qui se verrouille ou un compte bloqué après trois essais peut empêcher un opérateur d’agir pendant un incident. On compense : salle fermée, présence permanente, journal. Un équipement vit souvent dix à quinze ans, parfois plus de vingt : ce type de compensation s’écrit et se relit." },
    ],
    specimen: { title: "Une demande Modbus/TCP, octet par octet", lines: [
      { code: "00 1A", note: "Numéro de transaction. Il relie la réponse à la demande, rien de plus." },
      { code: "00 00", note: "Identifiant du protocole : zéro, pour Modbus." },
      { code: "00 06", note: "Longueur : six octets suivent." },
      { code: "11", note: "L’équipement visé : 0x11, soit le numéro 17." },
      { code: "03", note: "La fonction : lire des registres. D’autres numéros écrivent, sans contrôle supplémentaire." },
      { code: "00 6B", note: "L’adresse du premier registre : 0x6B, soit 107." },
      { code: "00 03", note: "Trois registres à lire. La trame finit ici : aucun champ ne dit qui demande, ni ne le prouve." },
    ] },
    further: [
      { name: "NIST SP 800-82 Rev. 3", url: "https://csrc.nist.gov/pubs/sp/800/82/r3/final", why: "La référence sur la sécurité OT : architectures, risques, mesures. La révision 4 n’est qu’un projet." },
      { name: "Centre canadien, systèmes de contrôle industriels (ITSAP.00.050)", url: "https://www.cyber.gc.ca/fr/orientation/facteurs-relatifs-la-securite-considerer-pour-les-systemes-de-controle-industriels", why: "En français et en peu de pages : les menaces, puis les mesures, à commencer par l’isolement." },
      { name: "ISA/IEC 62443", url: "https://www.isa.org/standards/isa-62443-series-of-standards", why: "La carte de la série : quelle partie pour quel métier." },
    ],
  },

  "objets-connectes": {
    points: [
      { title: "Vérifier la capacité de maintenance", text: "À l’achat, demandez combien de temps le fabricant fournit des mises à jour et comment elles sont authentifiées. Pendant l’exploitation, reliez les appareils à un inventaire et à une procédure de retrait." },
      { title: "Un mot de passe par objet", text: "Le Centre canadien pour la cybersécurité recommande de changer les mots de passe par défaut, et de préférer une phrase de passe. À l’achat, demandez un secret propre à chaque appareil. S’il se déduit du numéro de série, il reste devinable. En 2016, Mirai a enrôlé des centaines de milliers d’objets avec une soixantaine de couples d’usine." },
      { title: "Une mise à jour qui se vérifie", text: "Le fabricant signe le micrologiciel. L’objet contrôle la signature avec une clé publique qu’on ne peut pas remplacer, puis vérifie que la version n’est pas plus ancienne : sinon, on pourrait lui rendre une faille corrigée. Deux emplacements en mémoire permettent de revenir en arrière si l’installation échoue." },
      { title: "L’attaquant peut acheter le même", text: "Il démonte l’objet, trouve le port de mise au point (UART, JTAG) et lit la mémoire. Si une clé est commune à toute la série, tous les objets tombent avec le sien. D’où une clé différente par objet, gardée dans un composant protégé, et les ports de mise au point fermés avant la vente." },
      { title: "Peu de paroles, donc peu de règles", text: "Un thermostat parle à deux ou trois adresses. Il est donc facile d’écrire ce qui est permis et de laisser tomber le reste. La RFC 8520 (MUD) va plus loin : le fabricant publie la liste des échanges utiles, et le réseau en tire ses règles." },
      { title: "Temps réel et mémoire commune", text: "Un système temps réel (RTOS) garantit un délai de réponse. Sur un petit processeur, tous les programmes partagent souvent la même mémoire, sans cloison : une erreur dans l’un touche les autres. Un chien de garde (watchdog) relance l’objet s’il se fige, sans corriger la cause." },
      { title: "L’objet est au fabricant, les données sont sous votre garde", text: "Au Québec, la Loi 25 demande à l’entreprise des mesures de sécurité raisonnables pour les renseignements personnels (art. 10). Les images d’une caméra en font partie. Au fédéral, la LPRPDE va dans le même sens. Aux États-Unis, la section 524B de la loi FD&C encadre les dispositifs médicaux connectés. Au contrat, faites écrire la durée du support et le délai des correctifs." },
    ],
    specimen: { title: "Ce qu’un fabricant déclare de son objet (MUD, extrait)", lines: [
      { code: "\"mud-version\": 1,", note: "La version du format décrit par la RFC 8520." },
      { code: "\"mud-url\": \"https://mud.tamarin.example/badge-v3\",", note: "L’adresse de cette fiche. L’objet la donne au réseau en se branchant." },
      { code: "\"cache-validity\": 48,", note: "Le réseau peut garder la fiche 48 heures avant de la redemander." },
      { code: "\"is-supported\": true,", note: "Le fabricant suit encore ce modèle. Le jour où la valeur devient false, on prépare le remplacement." },
      { code: "\"ietf-acldns:dst-dnsname\": \"maj.tamarin.example\",", note: "La seule destination prévue par cette règle : le serveur de mises à jour." },
      { code: "\"destination-port\": { \"operator\": \"eq\", \"port\": 443 }", note: "Et un seul port. Une caméra qui en appellerait un autre se remarquerait." },
      { code: "\"actions\": { \"forwarding\": \"accept\" }", note: "Ce flux passe. Ce qui n’est pas décrit n’a pas de raison de passer." },
    ] },
    further: [
      { name: "NIST IR 8425", url: "https://csrc.nist.gov/pubs/ir/8425/final", why: "Ce qu’un objet grand public devrait savoir faire : identité, réglages, protection des données, mises à jour." },
      { name: "Centre canadien pour la cybersécurité, ITSAP.00.012", url: "https://www.cyber.gc.ca/fr/orientation/securite-de-linternet-des-objets-ido-itsap00012", why: "En français : les risques des objets connectés, et les gestes à faire avant de les brancher." },
      { name: "RFC 8520, Manufacturer Usage Description", url: "https://www.rfc-editor.org/rfc/rfc8520", why: "Le format du spécimen, avec un exemple complet." },
    ],
  },

  microservices: {
    points: [
      { title: "Donner une identité à chaque service", text: "Pour valider un appel interne, le service destinataire doit établir l’identité de l’appelant et son droit sur l’opération demandée. Définissez les autorisations par service pour faciliter la révocation ciblée." },
      { title: "Le maillage de services", text: "Un relais placé à côté de chaque service (service mesh) chiffre, authentifie et applique les règles à sa place. Les certificats durent souvent une journée ou moins et se renouvellent seuls. L’avantage : une même règle partout, sans la réécrire dans douze programmes. Le risque : son tableau de commande devient une cible de choix." },
      { title: "Deux identités dans chaque appel", text: "Le certificat dit quel service appelle. Le jeton dit pour quelle personne. Il faut les deux : sinon un service puissant peut agir pour quelqu’un qui n’a pas ce droit (confused deputy). Plutôt que de faire suivre le même jeton partout, on l’échange contre un jeton limité au service suivant (RFC 8693)." },
      { title: "Une fonction n’est pas toujours neuve", text: "Le fournisseur réutilise souvent le même environnement pour plusieurs appels. Ce qui reste en mémoire ou dans /tmp peut donc se retrouver dans l’appel d’après. On n’y laisse pas de secret, on n’y suppose rien. Et le journal part tout de suite ailleurs, car la fonction disparaît." },
      { title: "L’entrée n’est pas que la passerelle", text: "Une fonction se réveille aussi pour un fichier déposé, un message dans une file, une heure donnée. Aucune passerelle ne filtre ces entrées. La fonction valide donc elle-même ce qu’elle reçoit : un nom de fichier est une donnée venue de l’extérieur." },
      { title: "Distribué, donc parfois en désaccord", text: "Quand le réseau se coupe en deux, un système distribué doit choisir entre répondre avec une donnée peut-être ancienne, ou ne pas répondre (théorème CAP). Et un appel sans réponse sera rejoué : payer deux fois le même remboursement s’évite avec un numéro unique par demande (idempotence)." },
      { title: "La périphérie est loin du gardien", text: "Un serveur de périphérie vit dans une agence, un pylône ou un magasin. On suppose qu’il peut être volé : disque chiffré, démarrage vérifié, clé révocable à distance, peu de données sur place. Il doit aussi savoir quoi faire quand la liaison avec le centre tombe." },
    ],
    specimen: { title: "Une règle entre deux services (Istio, extrait)", lines: [
      { code: "kind: AuthorizationPolicy", note: "Le type d’objet : qui peut appeler ce service, et comment." },
      { code: "selector: { matchLabels: { app: dossiers } }", note: "La règle s’applique aux copies du service « dossiers », et à elles seules." },
      { code: "action: ALLOW", note: "Une règle qui permet. Dès qu’il en existe une, un appel qu’aucune ne décrit ne passe pas." },
      { code: "principals: [\"cluster.local/ns/rembours/sa/api\"]", note: "L’appelant, lu dans son certificat mTLS : le compte de service « api » de l’espace « rembours »." },
      { code: "methods: [\"GET\"]", note: "Lecture seulement. Ce service n’a pas à modifier un dossier." },
      { code: "paths: [\"/dossiers/*\"]", note: "Et sur ce chemin seulement. Le chemin d’administration reste fermé." },
      { code: "when: [{ key: request.auth.audiences, values: [\"dossiers\"] }]", note: "Le jeton de l’adhérent doit avoir été émis pour ce service. Reste au service à vérifier que le dossier est bien le sien." },
    ] },
    further: [
      { name: "NIST SP 800-204", url: "https://csrc.nist.gov/pubs/sp/800/204/final", why: "Les menaces propres aux microservices, et les stratégies qui y répondent." },
      { name: "OWASP, Microservices Security Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html", why: "Où placer l’autorisation, comment faire voyager l’identité." },
      { name: "NIST SP 800-204A", url: "https://csrc.nist.gov/pubs/sp/800/204/a/final", why: "Bâtir des microservices avec un maillage de services : identité, chiffrement, règles d’accès." },
    ],
  },

  "bases-donnees": {
    points: [
      { title: "Contrôler ce que les restitutions révèlent", text: "Évaluez les résultats agrégés, les croisements autorisés et les groupes très peu nombreux. Adaptez les seuils et l’accès aux exports selon la possibilité de relier des résultats à des personnes." },
      { title: "Une taille minimale ne suffit pas", text: "On décide de ne répondre que pour des groupes d’au moins cinq personnes. Mais deux groupes permis, l’un de six, l’autre des mêmes moins une, donnent par soustraction la valeur de la sixième. Il faut donc aussi regarder comment les demandes se recouvrent, et garder l’historique de chacun." },
      { title: "Le bruit se compte", text: "La confidentialité différentielle ajoute un écart tiré au sort, réglé par un paramètre, epsilon. Plus il est petit, plus la personne est cachée et moins le résultat est précis. Chaque réponse dépense une part du budget : sans cette limite, poser cent fois la même question ferait disparaître le bruit dans la moyenne." },
      { title: "Une clé qui contient le niveau", text: "Avec la polyinstanciation, la clé de la ligne comprend son niveau de classification. Le vol 217 existe donc deux fois : « secret, vers la zone Nord » et « public, vol d’entraînement ». Cette seconde version est une couverture. Le coût : des lignes en double, et des décisions prises sur une donnée volontairement fausse." },
      { title: "Vues et droits à la ligne", text: "Une vue donne accès à un calcul sans donner accès à la table. La sécurité au niveau des lignes (row-level security) ajoute un filtre que la requête ne peut pas ôter. Deux fuites restent possibles : un message d’erreur qui cite une valeur cachée, et un temps de réponse qui change si la ligne existe." },
      { title: "L’ensemble a sa propre classification", text: "Une adresse d’agence est publique, un planning est interne. Réunis avec les congés de la direction, ils peuvent annoncer une fusion. Un entrepôt de données se classe selon ce qu’il permet de comprendre, pas selon la plus sensible de ses colonnes. On surveille les gros exports, même légitimes." },
    ],
    specimen: { title: "Deux totaux permis, un salaire connu", lines: [
      { code: "SELECT salary FROM staff WHERE name = 'Lina';", note: "La demande directe. Le rôle « comptabilité » n’a pas le droit de lire cette table." },
      { code: "ERROR:  permission denied for table staff", note: "Le contrôle d’accès fonctionne. Beaucoup s’arrêtent là." },
      { code: "SELECT count(*), sum(salary) FROM pay_stats WHERE team = 'produit';", note: "L’outil de rapports, lui, accepte cette vue, à condition de n’y demander que des totaux. Résultat : 6 personnes, 18 300 $." },
      { code: "SELECT count(*), sum(salary) FROM pay_stats WHERE team = 'produit' AND hired < '2026-03-01';", note: "Les mêmes, moins la dernière arrivée. Résultat : 5 personnes, 14 900 $." },
      { code: "18300 - 14900 = 3400", note: "Une soustraction, et le salaire de Lina est connu. Les deux groupes comptaient pourtant au moins cinq personnes." },
      { code: "noise: laplace, epsilon = 0.5, budget = 2.0 per analyst", note: "La parade : des totaux un peu faux, et quatre réponses au plus pour chaque analyste (2,0 divisé par 0,5)." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.514", url: "https://www.law.cornell.edu/cfr/text/45/164.514", why: "Les deux méthodes pour retirer l’identité de données de santé : l’expert, ou la liste de 18 identifiants." },
      { name: "NIST SP 800-226", url: "https://csrc.nist.gov/pubs/sp/800/226/final", why: "Évaluer une promesse de confidentialité différentielle, avec ses pièges." },
      { name: "LégisQuébec, règlement sur l’anonymisation", url: "https://www.legisquebec.gouv.qc.ca/fr/document/rc/A-2.1,%20r.%200.1", why: "En français : les trois tests d’un jeu anonyme, isoler, relier, déduire." },
    ],
  },

  "systemes-autonomes": {
    points: [
      { title: "Tester la reprise en main", text: "Définissez la condition qui oblige le système à s’arrêter et qui peut reprendre la commande. Vérifiez en exercice que les personnes reconnaissent le signal et disposent du temps et du moyen nécessaires." },
      { title: "Leurrer un signal", text: "Un faux signal de satellite, un peu plus fort que le vrai, déplace un drone sur la carte sans qu’il s’en aperçoive (spoofing). On compare donc avec les roues ou la centrale inertielle. Le brouillage (jamming), lui, fait taire le signal : le système doit savoir s’arrêter sans lui. Aux États-Unis, brouiller des communications radio autorisées est interdit (47 USC 333)." },
      { title: "Un gardien plus simple que l’IA", text: "Un modèle appris ne se prouve pas comme un circuit. On place donc entre lui et les moteurs un automate de sécurité, court et vérifié, qui impose la vitesse maximale et la zone permise. Le modèle propose, l’automate limite. Même compromis, le premier ne peut pas lever les bornes du second." },
      { title: "Trois façons de s’arrêter", text: "Catégorie 0 : on coupe l’énergie aussitôt. Catégorie 1 : on freine, puis on coupe. Catégorie 2 : on freine en gardant l’énergie. Un arrêt d’urgence est de catégorie 0 ou 1. Déverrouiller le bouton ne doit pas faire repartir la machine : il faut un second geste volontaire." },
      { title: "Qui conduit, au juste ?", text: "La norme SAE J3016 compte six niveaux, de 0 à 5. Au niveau 2, le conducteur surveille sans cesse. Au niveau 3, le système conduit dans certaines conditions et demande à être relayé. Le moment fragile est là : reprendre la main demande du temps à quelqu’un qui pensait à autre chose." },
      { title: "Une personne peut reprendre la main", text: "Le cadre du NIST pour l’IA (AI RMF), volontaire, demande deux choses utiles ici. La supervision humaine est définie, évaluée et écrite. Et un moyen existe pour écarter ou arrêter un système dont les résultats ne correspondent plus à l’usage prévu, avec un responsable désigné. Sans ce rôle, le bouton existe et personne n’appuie." },
      { title: "Perdre la liaison est un cas prévu", text: "Un ordre à distance se signe et ne peut pas être rejoué. Si la liaison tombe, le système passe dans un état défini d’avance : finir le geste, se garer, se poser. Un enregistreur garde ce que les capteurs ont vu et ce qui a été décidé. Sans lui, un accident reste inexpliqué." },
    ],
    specimen: { title: "Le journal du chariot, sept lignes", lines: [
      { code: "10:42:07.120 camera=clear lidar=obstacle dist=2.1m", note: "Les deux capteurs se contredisent. Le reflet trompe la caméra, pas le laser." },
      { code: "10:42:07.125 fusion=disagree action=slow limit=0.3m/s", note: "On ne tranche pas entre les deux : on ralentit, le temps d’y voir clair." },
      { code: "10:42:09.410 safety_scanner zone=protective state=entered", note: "Un second laser, relié à l’automate de sécurité, voit quelqu’un dans la zone proche." },
      { code: "10:42:09.420 stop category=1 source=safety_plc", note: "L’automate demande un arrêt : freiner, puis couper. Le logiciel de navigation n’est pas consulté." },
      { code: "10:42:09.930 speed=0.0 brake=on drive_power=off", note: "Une demi-seconde plus tard, le chariot est immobile et sans énergie." },
      { code: "10:44:30.000 reset by=badge:4417 motion=inhibited", note: "Quelqu’un déverrouille, après avoir regardé. Le chariot ne repart pas encore." },
      { code: "10:44:52.000 start by=badge:4417 zone=clear", note: "Un second geste, volontaire, le remet en route. On sait qui l’a fait." },
    ] },
    further: [
      { name: "CCHST, robots et robots collaboratifs", url: "https://www.cchst.ca/oshanswers/safety_haz/robots_cobots.html", why: "Source canadienne, en français : faire travailler une personne et un robot dans le même espace." },
      { name: "NIST IR 8323 rév. 1", url: "https://csrc.nist.gov/pubs/ir/8323/r1/final", why: "Dépendre moins d’un signal de position et de temps, et prévoir sa perte ou sa falsification." },
      { name: "NIST AI Risk Management Framework", url: "https://www.nist.gov/itl/ai-risk-management-framework", why: "Le cadre américain, volontaire : gouverner, situer, mesurer et traiter le risque d’un système d’IA." },
    ],
  },

  "menaces-ia": {
    points: [
      { title: "Limiter les actions de l’outil", text: "Vérifiez les ressources que le système peut lire et les opérations qu’il peut déclencher. Pour une action sensible, imposez une validation indépendante et journalisez les données et décisions nécessaires à l’enquête." },
      { title: "Pourquoi l’injection résiste", text: "Contre l’injection SQL, on sépare la commande et la donnée dans deux canaux. Un modèle de langage n’a qu’un canal : tout est texte. Filtrer aide, mais reste contournable. On évite donc surtout de réunir trois choses : des données sensibles, un contenu venu d’ailleurs, et un moyen d’envoyer vers l’extérieur." },
      { title: "L’agent et ses trois excès", text: "L’OWASP nomme ce risque Excessive Agency (LLM03 en 2026). Trop de fonctions : il peut supprimer alors qu’il devait lire. Trop de droits : il agit avec un compte général. Trop d’autonomie : personne ne valide. Chaque excès se retire séparément, et chacun réduit la portée d’une injection." },
      { title: "La porte dérobée passe les tests", text: "Un modèle empoisonné peut répondre juste à tout, sauf quand un signe précis apparaît. Un test général ne le voit pas. On agit donc en amont : origine des données, versions, empreinte du modèle téléchargé. Le NIST distingue l’empoisonnement qui dégrade tout, celui qui vise un cas et la porte dérobée." },
      { title: "Ce que les réponses laissent fuir", text: "Beaucoup de questions bien choisies permettent d’imiter le modèle (model extraction). D’autres disent si une personne figurait dans les données d’apprentissage (membership inference). On limite les appels, on rend moins de détails, on ajoute du bruit à l’apprentissage. Le plus sûr : ne pas entraîner avec ce dont on n’a pas besoin." },
      { title: "Une erreur fabriquée", text: "Quelques pixels modifiés, et un panneau de stop devient une limitation de vitesse : c’est l’évasion (evasion), ou exemple adverse. S’entraîner avec de tels exemples aide, au prix d’un peu de précision. Selon le NIST, les parades connues restent partielles. Un second contrôle, d’une autre nature, garde donc sa place." },
      { title: "Deux documents, deux usages", text: "L’OWASP LLM Top 10 classe les risques d’une application : injection, fuite d’informations, excès de pouvoir, puis chaîne d’approvisionnement et empoisonnement. NIST AI 100-2 (mars 2025) donne le vocabulaire des attaques. Une suite, SP 2400-102, est encore un projet. À l’examen, retenez les notions, pas les rangs." },
    ],
    specimen: { title: "Le cadre donné à un assistant", lines: [
      { code: "tools: [read_mail, search_case]", note: "Deux outils, en lecture. Ce qui n’est pas dans la liste ne peut pas être appelé." },
      { code: "send_mail: requires_human_approval", note: "L’assistant rédige, une personne envoie. C’est la barrière la plus utile contre une injection." },
      { code: "run_as: requesting_user", note: "Il agit avec les droits de Sena, pas avec un compte qui voit tout." },
      { code: "untrusted_sources: [mail_body, attachments, web]", note: "Ces textes sont marqués comme venus d’ailleurs. Cela aide à les surveiller, sans les rendre inoffensifs." },
      { code: "egress: deny except api.tamarin.example", note: "Le programme ne peut joindre qu’une adresse. Une donnée volée n’a pas de sortie facile." },
      { code: "secrets_in_system_prompt: none", note: "On suppose que la consigne cachée sera lue un jour. Elle ne contient donc ni clé ni mot de passe." },
      { code: "log: [prompt_id, tool_calls, approver]", note: "De quoi retrouver quelle entrée a mené à quel geste, et qui a dit oui." },
    ] },
    further: [
      { name: "OWASP Top 10 for LLM Applications 2026", url: "https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/", why: "Les dix risques d’une application bâtie sur un modèle, avec les parades." },
      { name: "NIST AI 100-2 E2025", url: "https://csrc.nist.gov/pubs/ai/100/2/e2025/final", why: "Le vocabulaire des attaques et l’état réel des défenses." },
      { name: "Centre canadien, l’IA générative (ITSAP.00.041)", url: "https://www.cyber.gc.ca/fr/orientation/lintelligence-artificielle-generative-itsap00041", why: "En français : les risques pour une organisation et les mesures à prendre avant de s’en servir." },
    ],
  },

  "choix-site": {
    points: [
      { title: "Revoir les risques qui partagent une cause", text: "Deux bâtiments proches peuvent partager le même réseau électrique ou la même zone inondable. Identifiez ces causes communes avant de traiter un second site comme une solution de secours indépendante." },
      { title: "Lire une carte de crue", text: "Une crue « centennale » n’arrive pas une fois par siècle. Elle a une chance sur cent d’arriver chaque année. Sur les trente ans d’un bâtiment, cela fait 26 % : 1 moins 0,99 à la puissance 30. On demande aussi par où passeront les secours et le carburant ce jour-là." },
      { title: "Trois leviers, et un quatrième", text: "Surveillance naturelle : des fenêtres et de la lumière là où l’on passe. Contrôle naturel des accès : un seul chemin évident. Marquage du territoire : un muret, un sol différent qui disent « ici, vous entrez chez quelqu’un ». On y ajoute l’entretien : un lieu soigné montre qu’il est suivi." },
      { title: "Retarder plus longtemps que l’alerte", text: "Une barrière ne vaut que si elle tient jusqu’à l’arrivée de quelqu’un. Si le capteur sonne à la clôture et que le gardien met trois minutes, porte et serrure doivent résister plus de trois minutes après l’alerte. Détecter après la dernière porte ne sert qu’à constater." },
      { title: "La distance protège de la rue", text: "Un véhicule est dangereux par sa vitesse et par ce qu’il transporte. On éloigne le stationnement, on casse les lignes droites, on pose des bornes. Doubler la distance réduit bien plus que de moitié la pression d’une explosion. En ville, sans recul, on renforce façade et vitrages." },
      { title: "Deux câbles, une seule tranchée", text: "Deux opérateurs ne font pas deux chemins si leurs fibres passent sous le même trottoir. On demande les plans : entrées opposées, rues différentes, deux postes électriques si possible. Un seul coup de pelleteuse ne doit pas suffire." },
      { title: "Murs pleins, du sol au plafond", text: "Un mur qui s’arrête au faux plafond se franchit par-dessus. Celui d’une salle sensible va de dalle à dalle, sans fenêtre, et sa porte résiste autant que lui. Pour le feu, on lit sa durée en minutes. À l’examen, une durée d’une heure au moins est la réponse habituelle." },
    ],
    specimen: { title: "Comparer un terrain, chiffres en main", lines: [
      { code: "Crue centennale : 1 % par an", note: "Le terrain est dans la zone d’une crue qui a une chance sur cent d’arriver chaque année." },
      { code: "Sur 30 ans : 1 - 0,99^30 = 26 %", note: "Le même risque, sur la vie du bâtiment. Une chance sur quatre : on ne parle plus d’un cas rare." },
      { code: "Caserne : 6 min ; poteau incendie : 80 m", note: "Le temps d’arrivée et l’eau disponible. L’assureur le demandera aussi." },
      { code: "Voies d'accès : 2, dont 1 inondable", note: "Le jour de la crue, il n’en reste qu’une. Le camion de carburant doit pouvoir passer." },
      { code: "Voisin : dépôt de carburant à 250 m", note: "Un danger venu d’ailleurs : incendie, fumée, évacuation ordonnée par les autorités." },
      { code: "Télécom : 2 opérateurs, même tranchée", note: "Deux contrats, mais un seul point de rupture. À corriger avant de signer." },
    ] },
    further: [
      { name: "Ready.gov, les inondations", url: "https://www.ready.gov/floods", why: "Le site fédéral américain. Il mène aux cartes de crue de la FEMA, adresse par adresse." },
      { name: "Québec, mesure PE-23, emplacement de l’installation", url: "https://www.cyber.gouv.qc.ca/publications/referentiel/pe-23/ref-pe-23.pdf", why: "La mesure du NIST SP 800-53 sur le choix du site, expliquée en français." },
      { name: "International CPTED Association", url: "https://www.cpted.net/Primer-in-CPTED", why: "L’histoire et les principes, y compris la part sociale." },
    ],
  },

  "salles-sensibles": {
    points: [
      { title: "Tracer les interventions temporaires", text: "Précisez les accès nécessaires à l’intervention, le nom de l’accompagnateur et l’heure de fin. À la sortie, vérifiez le retrait des droits temporaires et l’état attendu de la salle." },
      { title: "Un coffre pour chaque support", text: "Le papier supporte environ 177 °C à l’intérieur du coffre, une bande magnétique 66 °C, une disquette 52 °C. La norme américaine UL 72 nomme ses classes d’après ces limites, en degrés Fahrenheit : 350, 150, 125. Un coffre à papier peut donc sortir intact d’un feu avec des bandes perdues." },
      { title: "La prise oubliée", text: "Un boîtier de la taille d’une boîte d’allumettes, branché dans un local de câblage, donne un accès durable au réseau. On coupe les ports inutilisés, on authentifie ce qui se branche (802.1X), on verrouille les armoires. L’étiquette porte un numéro, pas « coffre-fort » ni « direction »." },
      { title: "Travailler sur une copie", text: "Le disque saisi est lu une fois, à travers un bloqueur d’écriture. On calcule l’empreinte de l’original et celle de la copie : elles doivent être égales. L’original retourne sous scellé, l’analyse se fait sur la copie. Une empreinte refaite un an plus tard montre que rien n’a changé." },
      { title: "Un trou dans la chaîne", text: "Une heure sans responsable connu, un scellé recollé, une armoire ouverte par une clé commune : l’autre partie s’en servira. La preuve n’est pas toujours écartée, mais elle pèse moins. La règle : une seule personne responsable à chaque instant, et chaque passage de main écrit." },
      { title: "Prêter, rendre, compter", text: "Une médiathèque fonctionne comme une bibliothèque : prêt nominatif, date de retour, inventaire comparé aux étagères. Une bande craint aussi les changements brusques. Les recommandations de l’ASHRAE limitent sa variation à 5 °C par heure : on la laisse s’acclimater avant de la lire." },
      { title: "La zone de travail compte aussi", text: "Un écran visible depuis la rue, un tableau blanc non effacé, une impression oubliée : la fuite n’a pas besoin de la salle des serveurs. Bureau net, écrans détournés des vitres, broyeur à portée. Et la caméra filme la porte, pas le clavier où se tape un code." },
    ],
    specimen: { title: "La fiche qui suit une preuve", lines: [
      { code: "Scellé 2026-014 : SSD 1 To, n° de série 7K2-9911", note: "Un numéro unique et une description. On ne peut pas confondre avec un autre disque." },
      { code: "Saisi le 2026-12-21 à 14:05, bureau 212, par Oumar ; témoin : Samuel", note: "Où, quand, par qui, devant qui. L’écart entre l’incident et cette heure sera examiné." },
      { code: "SHA-256 de l'original : 5b1e…c07a", note: "L’empreinte prise à travers un bloqueur d’écriture. Elle servira de référence." },
      { code: "Déposé à 14:40, armoire P-2, clé remise à Fatou", note: "Le lieu et la nouvelle responsable. À partir de cette minute, c’est elle qui répond du disque." },
      { code: "Sorti le 2026-12-22 à 09:10, remis à Samuel, motif : copie", note: "Chaque sortie a une raison. « Pour voir » n’en est pas une." },
      { code: "Copie : SHA-256 identique, 5b1e…c07a", note: "La copie est fidèle. L’analyse se fera sur elle." },
      { code: "Rendu à 11:40, nouveau scellé 2026-015, deux signatures", note: "L’ancien scellé a été ouvert : on en pose un autre et l’on note son numéro." },
    ] },
    further: [
      { name: "RFC 3227", url: "https://www.rfc-editor.org/rfc/rfc3227", why: "Collecter et conserver des preuves numériques, dont la chaîne de possession." },
      { name: "HIPAA, 45 CFR 164.310", url: "https://www.law.cornell.edu/cfr/text/45/164.310", why: "Les mesures physiques demandées à un assureur santé : accès aux locaux, postes de travail, supports." },
      { name: "Québec, mesure PE-04, lignes de transmission", url: "https://www.cyber.gouv.qc.ca/publications/referentiel/pe-04/ref-pe-04.pdf", why: "Armoires de câblage, conduits et prises inutilisées, en français." },
    ],
  },

  "courant-secours": {
    points: [
      { title: "Essayer l’installation sous charge", text: "Mesurez le temps de bascule, la charge réellement fournie et l’autonomie. Vérifiez la transition dans les deux sens afin de repérer un problème qui n’apparaît que lors du retour au réseau normal." },
      { title: "Trois familles d’onduleurs", text: "Standby : le réseau alimente les serveurs, la batterie prend le relais en quelques millisecondes. Line-interactive : il corrige en plus les baisses et les hausses modérées. Online, ou double conversion : l’électricité passe en permanence par l’onduleur, sans bascule. L’IEC 62040-3 les nomme VFD, VI et VFI." },
      { title: "La chaîne complète", text: "Arrivée du réseau, inverseur de source (ATS) qui bascule vers le groupe, onduleur, armoire de distribution (PDU), prise du serveur. Un serveur a souvent deux alimentations. Les brancher toutes deux sur la même armoire annule la redondance : c’est l’erreur la plus simple à trouver, et à corriger." },
      { title: "2N, à moitié vide", text: "Avec deux chaînes, chacune doit pouvoir porter toute la charge. En temps normal, aucune ne dépasse donc 50 %. À 60 % de chaque côté, la panne de l’une surcharge l’autre et tout s’arrête. N+1 coûte moins, mais ses modules partagent souvent la même arrivée et la même distribution." },
      { title: "Les mots de l’examen, et ceux des électriciens", text: "La norme IEEE 1159 chiffre : un creux (sag) descend entre 10 et 90 % de la tension, d’un demi-cycle à une minute. Sous 10 %, c’est une interruption. Elle évite brownout, surge et spike, jugés ambigus. L’examen, lui, les emploie : apprenez le couple bref ou prolongé." },
      { title: "Un groupe qui ne démarre pas", text: "Batterie de démarrage morte, carburant vieilli, filtre bouché : on l’apprend le jour de la panne si l’on n’a rien testé. On essaie en charge à intervalle fixe, on renouvelle le carburant. Un contrat de livraison prioritaire ne vaut que si les autres clients du quartier n’ont pas le même." },
      { title: "La batterie s’use avec la chaleur", text: "Une batterie au plomb perd environ la moitié de sa durée de vie pour 10 °C de plus que la température prévue. Son autonomie baisse aussi plus vite que la charge ne monte. Après quelques années, les « dix minutes » de la fiche ne sont plus que sur la fiche : on mesure." },
    ],
    specimen: { title: "Ce que dit l’onduleur pendant la panne (upsc, outil NUT)", lines: [
      { code: "ups.status: OB DISCHRG", note: "OB (on battery) : il est sur batterie, et elle se décharge. En temps normal, on lirait OL (on line)." },
      { code: "input.voltage: 0.0", note: "Rien n’arrive du réseau. Vers 90 V, on aurait parlé d’un creux ou d’un brownout, selon la durée." },
      { code: "output.voltage: 120.1", note: "Les serveurs reçoivent leur tension habituelle. Ils n’ont rien vu." },
      { code: "ups.load: 48", note: "La charge, en pour cent. En 2N, chaque onduleur doit rester sous 50 : ici, la marge est mince." },
      { code: "battery.charge: 62", note: "Il reste 62 % de la batterie." },
      { code: "battery.runtime: 540", note: "L’autonomie estimée, en secondes : neuf minutes. Le groupe doit avoir pris le relais avant." },
      { code: "battery.charge.low: 20", note: "À 20 %, l’onduleur signale une batterie faible (LB). C’est le moment prévu pour arrêter les serveurs proprement." },
    ] },
    further: [
      { name: "Québec, mesure PE-11, alimentation d’urgence", url: "https://www.cyber.gouv.qc.ca/publications/referentiel/pe-11/ref-pe-11.pdf", why: "La mesure du NIST SP 800-53 sur l’onduleur et la source de secours, expliquée en français." },
      { name: "Uptime Institute, les niveaux Tier", url: "https://uptimeinstitute.com/tiers", why: "De la simple capacité (I) à la tolérance aux pannes (IV)." },
      { name: "Comprendre les définitions d’IEEE 1159", url: "https://powermonitors.com/whitepapers/understanding-ieee-1159-definitions/", why: "Les seuils et les durées, expliqués par un fabricant d’appareils de mesure." },
    ],
  },

  "climat-salle": {
    points: [
      { title: "Placer les capteurs aux points utiles", text: "Un capteur dans le couloir peut manquer une entrée d’air trop chaude. Mesurez près des équipements, associez les alertes à un seuil et vérifiez qui interviendra si le risque persiste." },
      { title: "Recommandé et admissible", text: "L’ASHRAE donne deux plages. La recommandée, 18 à 27 °C, est celle où l’on vit. L’admissible (allowable) est celle où l’on tolère de passer : 15 à 32 °C pour la classe A1, plus large pour A2 à A4. Les baies à très forte densité ont leur classe, H1 : 18 à 22 °C." },
      { title: "Pourquoi parler de point de rosée", text: "L’humidité relative change avec la température, à eau égale. Le point de rosée dit à quelle température l’eau se dépose. À 24 °C et 50 %, il est proche de 13 °C : un tuyau à 10 °C ruisselle. L’ASHRAE recommande un point de rosée entre -9 et 15 °C, et 70 % d’humidité au plus, 50 % si l’air est corrosif." },
      { title: "Changer doucement", text: "Une variation rapide fatigue le matériel autant que la chaleur. L’ASHRAE limite à 20 °C par heure et à 5 °C par quart d’heure, et à 5 °C par heure pour les bandes. Après une panne de climatisation, on ne remet donc pas tout à fond en ouvrant la porte sur l’hiver." },
      { title: "L’air prend le chemin le plus court", text: "Un emplacement vide dans une baie laisse l’air chaud revenir devant. Le serveur du haut respire alors l’air de son voisin. Des plaques d’obturation à quelques dollars règlent souvent le problème mieux qu’un climatiseur de plus. Si l’on ferme une allée, on revoit aussi la place des détecteurs et des sprinklers." },
      { title: "Combien de temps sans froid ?", text: "Presque toute l’électricité d’un serveur devient de la chaleur. Dans une salle de 100 m³, 10 kW réchauffent l’air d’environ un degré toutes les 12 secondes, au calcul. Murs et matériel ralentissent la montée, mais on compte en minutes. Le froid doit donc repartir avec le groupe." },
      { title: "L’eau vient de partout", text: "Condensats, tuyau de l’étage, sprinkler, refroidissement liquide des baies. Un câble détecteur court sous le faux plancher, la vanne d’arrêt est repérée et accessible, plusieurs personnes savent la fermer. En cas de fumée à l’extérieur, on ferme aussi la prise d’air neuf." },
    ],
    specimen: { title: "Le relevé d’une baie à 14 h", lines: [
      { code: "inlet_bottom = 21.4 C", note: "L’air pris en bas de la baie : dans la plage de 18 à 27 °C." },
      { code: "inlet_top = 28.6 C", note: "En haut, trop chaud. L’air de l’allée chaude passe par-dessus : il manque des plaques, ou de l’air froid." },
      { code: "outlet = 36.9 C", note: "La sortie est chaude, c’est attendu. Ce n’est pas elle qui déclenche une alerte." },
      { code: "dew_point = 11.2 C", note: "Entre -9 et 15 °C : pas de souci d’humidité. Une surface à 10 °C ruissellerait quand même." },
      { code: "room_pressure = +6 Pa", note: "La salle est en légère surpression. L’air sort quand la porte s’ouvre." },
      { code: "leak_zone_3 = dry", note: "Le détecteur d’eau, sous le faux plancher. On le teste avec un verre d’eau, pas avec une vraie fuite." },
    ] },
    further: [
      { name: "ENERGY STAR, équipements de centre de données", url: "https://www.energystar.gov/products/data_center_equipment/5-simple-ways-avoid-energy-waste-your-data-center", why: "Le programme fédéral américain. Son premier conseil pour consommer moins : laisser monter la température." },
      { name: "ASHRAE, carte de référence 2021", url: "https://www.ashrae.org/file%20library/technical%20resources/bookstore/supplemental%20files/therm-gdlns-5th-r-e-refcard.pdf", why: "Toutes les plages officielles en deux tableaux, avec les notes sur l’humidité et les bandes. En anglais." },
      { name: "Québec, mesure PE-15, dégâts d’eau", url: "https://www.cyber.gouv.qc.ca/publications/referentiel/pe-15/ref-pe-15.pdf", why: "La vanne d’arrêt, son accès et ceux qui doivent la connaître." },
    ],
  },

  "protection-incendie": {
    points: [
      { title: "Coordonner les protections et l’évacuation", text: "Vérifiez que les alarmes sont audibles et compréhensibles, que les issues restent utilisables et que l’installation d’extinction est adaptée à la salle. Les exercices doivent donner la priorité à la sûreté des occupants." },
      { title: "Choisir son détecteur", text: "Le détecteur par ionisation voit un peu plus tôt un feu à flammes vives. Le photoélectrique voit bien plus tôt un feu qui couve, le cas d’un câble qui chauffe. Le détecteur de chaleur est lent, mais tolère la poussière. L’aspiration analyse l’air en continu et alerte dès les premières particules." },
      { title: "Comment un agent éteint", text: "L’eau refroidit. Le CO2 et les gaz inertes font baisser l’oxygène. La poudre et les agents halogénés cassent surtout la réaction, ou absorbent la chaleur. Une poudre éteint bien, mais elle corrode et encrasse l’électronique : le remède peut coûter plus que le feu." },
      { title: "Tous les gaz ne se valent pas pour nous", text: "Le CO2 éteint vers 34 % du volume, et cette concentration tue. Les gaz inertes (IG-541, argon, azote) laissent en général 12 % d’oxygène environ : on a le temps de sortir. Les agents dits propres (HFC-227ea, FK-5-1-12) s’emploient sous leur seuil de danger. Dans tous les cas, on évacue d’abord." },
      { title: "Le halon et ses remplaçants", text: "Le halon éteignait très bien, mais détruisait la couche d’ozone. Le protocole de Montréal a mis fin à sa production dans les pays développés au 1er janvier 1994. À l’examen, on le remplace par un gaz inerte ou un agent propre. La marque Novec s’est arrêtée fin 2025, l’agent FK-5-1-12 existe ailleurs." },
      { title: "Une, deux ou trois conditions", text: "La préaction existe en plusieurs réglages. Single interlock : la détection remplit les tuyaux, la chaleur ouvre ensuite la tête. Double interlock : l’eau n’entre dans les tuyaux que si un détecteur alerte et qu’une tête s’ouvre. Plus de conditions, c’est moins d’eau par erreur, et quelques secondes de plus." },
      { title: "Les batteries au lithium-ion, un feu à part", text: "Une cellule en emballement fournit sa propre chaleur et peut se rallumer des heures après. Il faut surtout refroidir, avec beaucoup d’eau, et surveiller. Aucune des classes A, B, C, D ou K ne les décrit bien. Ne comptez donc pas sur l’extincteur du couloir : on évacue, et on laisse faire les pompiers." },
    ],
    specimen: { title: "Le journal de la centrale incendie", lines: [
      { code: "14:02:11 zone=R2 detector=D14 smoke state=prealarm", note: "Un premier détecteur sent la fumée. L’équipe est prévenue, rien ne se déclenche encore." },
      { code: "14:02:38 zone=R2 detector=D17 smoke state=alarm", note: "Un second, sur une autre boucle, confirme. Une poussière sur un seul capteur n’aurait pas suffi." },
      { code: "14:02:38 output siren=on exit_doors=released", note: "Les personnes d’abord : la sirène sonne et les portes de sortie se libèrent." },
      { code: "14:02:39 output hvac=stop dampers=closed", note: "La ventilation s’arrête et les clapets se ferment. Le feu reçoit moins d’air, et le gaz restera dans la salle." },
      { code: "14:02:39 agent=IG-541 countdown=30s", note: "Trente secondes pour sortir avant le gaz inerte." },
      { code: "14:02:52 input hold_button=pressed", note: "Quelqu’un est encore dedans. Il tient le bouton d’attente, et le compte se suspend." },
      { code: "14:03:20 agent=IG-541 discharged", note: "Le bouton relâché à 14:03:03, les 17 secondes restantes ont couru. D’autres centrales recommencent le compte à zéro." },
    ] },
    further: [
      { name: "OSHA, 29 CFR 1910.157", url: "https://www.law.cornell.edu/cfr/text/29/1910.157", why: "Les extincteurs au travail : choix selon la classe de feu, distance, contrôle et formation." },
      { name: "OSHA, 29 CFR 1910.162", url: "https://www.law.cornell.edu/cfr/text/29/1910.162", why: "L’extinction par gaz : alarme avant le départ, temps de sortie, exposition des personnes." },
      { name: "U.S. Fire Administration, les extincteurs", url: "https://www.usfa.fema.gov/prevention/home-fires/prepare-for-fire/fire-extinguishers/", why: "Les classes américaines, à la source, telles que l’examen les emploie." },
    ],
  },
  "poste-serveur-calcul": {
    points: [
      { title: "Attribuer la protection de chaque environnement", text: "Repérez qui administre les postes d’exécution, qui voit les données temporaires et comment une tâche interrompue est reprise. Dans une grappe partagée, vérifiez aussi l’isolation des travaux et des files." },
      { title: "Ce que le poste garde sans le dire", text: "Un cache de navigateur, des fichiers temporaires, un export oublié, un jeton de session, parfois une clé rangée dans un programme installé. Un poste volé ou réparé les emporte. On chiffre le disque, on limite la durée des sessions et l’on ne place dans une application aucun secret commun à tous ses utilisateurs." },
      { title: "Un serveur, un rôle", text: "Le guide SP 800-123 du NIST demande de retirer ce qui ne sert pas, de fermer les services inutiles et de séparer les fonctions. Un serveur qui fait le courriel, le web et la base donne les trois à celui qui entre par le plus faible. On part d’une configuration connue, puis on corrige et l’on relit les journaux." },
      { title: "Quatre zones pour une grappe", text: "Le NIST (SP 800-223, février 2024) décrit une grappe en quatre zones : l’accès, où l’on se connecte ; la gestion, réservée aux administrateurs ; le calcul ; le stockage. On n’entre que par l’accès. Un nœud de calcul ne parle pas à Internet, et la gestion ne se joint pas depuis un travail d’utilisateur." },
      { title: "Des contrôles qui tiennent compte de la vitesse", text: "Un agent sur chaque nœud vole du temps à tous les travaux. La SP 800-234 (mai 2026) reprend 60 contrôles de la SP 800-53 et les adapte à ces systèmes. L’idée : choisir l’endroit du contrôle. Analyser les fichiers au stockage coûte moins cher que surveiller chaque calcul." },
      { title: "Pourquoi une grappe attire", text: "Elle offre de la puissance à qui veut fabriquer de la cryptomonnaie, des données de recherche, des modèles d’IA. Et ses utilisateurs lancent leur propre code : c’est l’usage normal. On ne peut donc pas tout interdire. On limite la durée et la mémoire, on isole les projets et l’on regarde les consommations étranges." },
      { title: "Une grille, un résultat à vérifier", text: "Dans une grille, des machines que vous ne possédez pas font une partie du calcul. L’une peut lire ce qu’on lui confie ou rendre un résultat faux. On ne lui envoie rien de confidentiel, et l’on donne le même morceau à deux machines pour comparer. Intégrité et confidentialité se traitent à part." },
    ],
    specimen: { title: "Un travail lancé sur la grappe (Slurm)", lines: [
      { code: "$ ssh idriss@acces.calcul.tamarin.example", note: "Idriss arrive dans la zone d’accès. Les nœuds de calcul n’ont pas d’adresse joignable de l’extérieur." },
      { code: "#SBATCH --account=tarifs", note: "Dans le fichier du travail : le projet qui consomme. Sans lui, une dépense anormale n’a pas de propriétaire." },
      { code: "#SBATCH --time=02:00:00", note: "Deux heures au plus. Au-delà, le travail est arrêté : un calcul fou ou caché ne dure pas." },
      { code: "#SBATCH --mem=64G", note: "La mémoire demandée sur chaque nœud. Un travail ne peut pas affamer ses voisins si la limite est appliquée." },
      { code: "srun ./tarifs --entree /projets/tarifs/2026", note: "Le programme d’Idriss tourne avec les droits d’Idriss, sur les données de son projet." },
      { code: "drwxrws--- 8 root recherche 4096 /projets/recherche", note: "Le dossier d’un autre projet : rien pour les autres (---). Le « s » donne aux nouveaux fichiers le groupe du dossier." },
      { code: "PrivateData=jobs", note: "Réglage de Slurm : un utilisateur ordinaire ne voit que ses propres travaux dans la file. Un nom de travail peut déjà en dire trop." },
    ] },
    further: [
      { name: "NIST SP 800-223", url: "https://csrc.nist.gov/pubs/sp/800/223/final", why: "L’architecture de référence d’une grappe, ses quatre zones et ses menaces." },
      { name: "NIST SP 800-234", url: "https://csrc.nist.gov/pubs/sp/800/234/final", why: "Les contrôles de la SP 800-53 adaptés au calcul haute performance. Version de mai 2026." },
      { name: "NIST SP 800-123", url: "https://csrc.nist.gov/pubs/sp/800/123/final", why: "Installer et entretenir un serveur : un guide ancien, dont la liste reste bonne." },
    ],
  },
};
