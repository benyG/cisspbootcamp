import type { Details } from "../types";

const GRC = "https://grc.ca/fr/principal-organisme-responsable-securite-materielle/directives-et-publications";

export const DETAILS: Record<string, Details> = {
  sauvegardes: {
    points: [
      { title: "Le bit d’archive", text: "C’est un attribut du fichier : Windows le met à 1 à chaque modification. La complète et l’incrémentale le remettent à 0, la différentielle le laisse à 1. C’est pourquoi la différentielle reprend chaque soir les mêmes fichiers. Beaucoup d’outils récents suivent plutôt un journal des blocs modifiés, mais la logique de restauration reste la même." },
      { title: "Sauver vite ou restaurer vite", text: "L’incrémentale réduit la fenêtre de sauvegarde (backup window), au prix d’une restauration plus longue et plus fragile. La différentielle fait l’inverse. Mélanger les deux dans la même semaine sur le même bit fausse la chaîne : une incrémentale remet à 0 des fichiers que la différentielle suivante ne verra plus." },
      { title: "3-2-1, deux lectures", text: "La formule d’origine demande une copie hors du site (offsite). Depuis les rançongiciels, on demande aussi une copie hors ligne (offline) : c’est le conseil de la CISA et du Centre canadien pour la cybersécurité. Une bande rangée dans un autre bâtiment répond aux deux. On compte en général les données de production parmi les trois exemplaires : il reste donc deux sauvegardes à faire." },
      { title: "Quand 24 heures sont de trop", text: "Pour perdre moins d’une journée, on envoie les changements au fil de l’eau : journaux de transactions envoyés à distance (remote journaling), copies envoyées par lots (electronic vaulting), ou base tenue en double (remote mirroring). On garde les sauvegardes à côté, pour pouvoir revenir en arrière." },
      { title: "Faire tourner les supports", text: "Avec grand-père, père, fils (GFS), on garde par exemple les jeux de la semaine, une complète par semaine pendant un mois, et une par mois pendant un an. La durée vient de la politique de conservation et de la loi, pas de la place qui reste sur les bandes." },
    ],
    specimen: { title: "Le même dossier, trois façons de le copier (Windows)", lines: [
      { code: "attrib D:\\dossiers\\liste.xlsx   →   A   D:\\dossiers\\liste.xlsx", note: "La lettre A : le bit d’archive est à 1. Le fichier a changé depuis la dernière remise à 0." },
      { code: "robocopy D:\\dossiers E:\\dimanche /E", note: "Complète : tout le dossier, quel que soit le bit." },
      { code: "attrib -A D:\\dossiers\\* /S", note: "robocopy ne touche pas au bit ici : on le remet à 0 après la complète." },
      { code: "robocopy D:\\dossiers E:\\mardi-diff /E /A", note: "Différentielle : les fichiers marqués, sans effacer la marque. Demain, ils y seront encore." },
      { code: "robocopy D:\\dossiers E:\\mardi-incr /E /M", note: "Incrémentale : les fichiers marqués, puis la marque est effacée. Demain, seuls les nouveaux changements y seront." },
    ] },
    further: [
      { name: "Centre canadien pour la cybersécurité, sauvegarder et récupérer (ITSAP.40.002)", url: "https://www.cyber.gc.ca/fr/orientation/sauvegarder-et-recuperer-vos-donnees-itsap40002", why: "En français : les types de sauvegarde, et pourquoi garder une copie hors ligne." },
      { name: "NIST SP 800-34 rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final", why: "Les trois types de sauvegarde et leurs restaurations, dans le guide des plans de secours." },
      { name: "Microsoft, robocopy", url: "https://learn.microsoft.com/fr-fr/windows-server/administration/windows-commands/robocopy", why: "Les options /A et /M, qui montrent bien le rôle du bit d’archive." },
    ],
  },
  "sauvegardes-immuables": {
    points: [
      { title: "Deux modes de verrou", text: "Sur un stockage d’objets comme Amazon S3, le mode Governance laisse certains comptes lever le verrou. Le mode Compliance ne le permet à personne, pas même au compte principal (root), et la durée ne peut plus être raccourcie. Il tombe seulement si l’on ferme le compte entier : ce droit-là se protège donc aussi." },
      { title: "Conservation et gel juridique", text: "La durée de conservation (retention period) a une date de fin. Le gel juridique (legal hold) n’en a pas : il tient jusqu’à ce qu’une personne autorisée le lève, par exemple à la fin d’un procès. Les deux peuvent porter sur le même objet." },
      { title: "Hors ligne d’abord, si l’on peut", text: "Une copie débranchée ne reçoit aucun ordre du réseau. La CISA conseille des sauvegardes hors ligne, chiffrées, et testées régulièrement. Le compromis courant : une copie verrouillée chaque jour, et une copie débranchée moins souvent. Un disque qui reste branché en permanence n’est pas hors ligne." },
      { title: "Séparer les pouvoirs", text: "Le serveur de sauvegarde vit hors de l’annuaire de production, avec des comptes nominatifs réservés à cet usage. C’est lui qui va chercher les données : les serveurs de production n’ont aucun droit sur les copies. Ainsi, un poste compromis ne donne pas la clé du coffre." },
      { title: "La clé de chiffrement compte autant", text: "Une copie chiffrée dont la clé a brûlé avec le site est perdue. On garde la clé ailleurs que la copie, et on essaie de la retrouver pendant les tests. Il faut aussi garder les supports et les logiciels capables de relire l’ancien format." },
    ],
    specimen: { title: "Essayer d’effacer une copie verrouillée (Amazon S3, extraits)", lines: [
      { code: "aws s3api get-object-lock-configuration --bucket sauvegarde-tamarin", note: "On demande au stockage comment il protège ses objets." },
      { code: "\"Mode\": \"COMPLIANCE\", \"Days\": 35", note: "Le réglage par défaut : tout nouvel objet est verrouillé 35 jours. Une fois posé, ce verrou-là ne se lève pas avant la date." },
      { code: "aws s3api delete-object --bucket sauvegarde-tamarin --key vendredi.tar", note: "L’intrus demande l’effacement, sans préciser la version." },
      { code: "\"DeleteMarker\": true", note: "L’objet semble parti. Ce n’est qu’un marqueur posé dessus : la version est toujours là." },
      { code: "aws s3api delete-object … --key vendredi.tar --version-id 7hK2…", note: "Il vise cette fois la version elle-même." },
      { code: "An error occurred (AccessDenied)", note: "Le verrou a tenu. Cette erreur mérite une alerte : qui voulait effacer une sauvegarde ?" },
    ] },
    further: [
      { name: "Amazon S3, Object Lock", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html", why: "Les deux modes, le gel juridique et leurs limites exactes." },
      { name: "NCSC, principes pour des sauvegardes cloud résistantes", url: "https://www.ncsc.gov.uk/collection/ransomware-resistant-backups/principles-for-ransomware-resistant-cloud-backups", why: "Cinq principes courts, utiles pour questionner un fournisseur." },
      { name: "CISA, guide contre les rançongiciels (en anglais)", url: "https://www.cisa.gov/stopransomware/ransomware-guide", why: "Des sauvegardes hors ligne, chiffrées et testées : la première partie du guide." },
    ],
  },
  "sites-secours": {
    points: [
      { title: "Du froid au miroir", text: "Le NIST décrit cinq sites. Froid (cold) : un local avec courant, climatisation et arrivées télécom. Tiède (warm) : une partie du matériel. Chaud (hot) : tout le matériel, avec du personnel. Mobile : une salle transportable. Miroir (mirrored) : une copie complète, tenue à jour en temps réel. Le miroir coûte le plus cher et offre la meilleure disponibilité." },
      { title: "L’accord réciproque", text: "Chaque partenaire doit pouvoir porter les deux charges à la fois, et ses systèmes doivent rester compatibles malgré les mises à jour. En pratique, l’accord est rarement essayé, et l’hôte garde ses priorités. On écrit donc l’ordre de passage, la confidentialité et la durée d’accueil." },
      { title: "Le site commercial partagé", text: "Un prestataire loue souvent la même salle à plusieurs clients. Si toute la région est touchée, ils arrivent ensemble. Demandez combien de clients partagent la place, dans quel ordre ils sont servis, et si vous avez le droit d’y faire des essais. Le programme de l’examen parle d’accords de capacité (resource capacity agreements) : la place promise, par écrit." },
      { title: "Les quatre stratégies du cloud", text: "Sauvegarde et restauration (backup and restore), veilleuse (pilot light : les données copiées, les serveurs éteints), secours réduit (warm standby : un petit service qui tourne), puis plusieurs sites actifs (multi-site active/active). C’est la même échelle que froid, tiède, chaud, avec une facture qui suit l’usage." },
      { title: "Assez loin, mais atteignable", text: "Le secours ne doit pas subir la même crue, la même coupure ou la même grève. Mais les équipes doivent pouvoir s’y rendre, et une copie en temps réel supporte mal les longues distances. Il lui faut aussi la même protection : ce sont les mêmes données." },
    ],
    specimen: { title: "Fiche du site de secours, service des remboursements", lines: [
      { code: "Arrêt maximal (MTD) : 72 h · Reprise visée (RTO) : 48 h · Perte tolérée (RPO) : 24 h", note: "Ces chiffres viennent de l’analyse d’impact, pas du fournisseur." },
      { code: "Type : tiède · 140 km · autre rivière, autre poste électrique", note: "Assez loin pour ne pas subir le même sinistre." },
      { code: "Sur place : 6 serveurs sur 10, 2 liaisons actives", note: "C’est ce qui fait un site tiède : une partie du matériel attend déjà." },
      { code: "Les 4 autres : livrés en 24 h, pénalités au contrat", note: "Le délai de livraison entre dans les 48 heures. Il se vérifie." },
      { code: "Partage : 5 clients, ordre d’arrivée", note: "Le point faible : si la région entière est touchée, la place peut manquer." },
      { code: "Dernier essai : reprise en 41 h, copie de la veille", note: "La seule ligne qui prouve que le reste est vrai : sous 48 heures, et moins de 24 heures perdues." },
    ] },
    further: [
      { name: "NIST SP 800-34 rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final", why: "Le tableau qui compare les sites selon le coût, le matériel et le délai." },
      { name: "AWS, options de reprise dans le cloud (en anglais)", url: "https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html", why: "Les quatre stratégies, avec un schéma pour chacune." },
      { name: "Ready.gov, préparer son entreprise (en anglais)", url: "https://www.ready.gov/business", why: "Le site public américain : risques, continuité, reprise informatique, avec des modèles à remplir." },
    ],
  },
  "haute-disponibilite": {
    points: [
      { title: "Comment la parité sauve un disque", text: "En RAID 5, on calcule pour chaque bande la somme logique (XOR) des autres disques. S’il en manque un, on refait le calcul à l’envers. RAID 6 garde deux calculs différents, donc supporte deux absents. Il n’y a pas de disque réservé à la parité : elle est répartie sur tous." },
      { title: "Le moment dangereux : la reconstruction", text: "Tant que le disque neuf n’est pas rempli, un RAID 5 n’a plus de marge. Il faut relire tous les disques restants, parfois pendant des heures ou des jours. Avec de gros disques, on préfère RAID 6 ou RAID 10, et un disque de rechange déjà en place (hot spare)." },
      { title: "RAID 10 ou RAID 01", text: "RAID 10 : des miroirs, puis une répartition entre eux. RAID 01 : deux répartitions, puis un miroir entre elles. Même place utile, mais en RAID 01 une panne met hors jeu toute une moitié, et la suivante peut tout perdre plus facilement. Le premier chiffre est la couche du bas." },
      { title: "Grappe et répartition de charge", text: "Le répartiteur (load balancer) partage les demandes et retire un serveur qui ne répond plus. La grappe (cluster) surveille ses membres par un battement (heartbeat). Si ce lien casse, deux serveurs peuvent se croire seuls maîtres : c’est le split-brain. Un vote à la majorité (quorum), avec un nombre impair de votants, évite ce cas." },
      { title: "Les autres mots de l’objectif", text: "Résilience (system resilience) : le système tient ou se remet malgré le défaut. Qualité de service (QoS) : priorités, débit réservé, délai borné. Le répartiteur lui-même, l’alimentation et la liaison vers l’opérateur se doublent aussi, sinon le point unique a seulement changé de place." },
    ],
    specimen: { title: "Un RAID 5 de trois disques se reconstruit (Linux, /proc/mdstat)", lines: [
      { code: "md0 : active raid5 sde1[4] sdd1[3] sdc1[1](F) sdb1[0]", note: "(F) : sdc1 est en panne. sde1, le disque de rechange, a pris sa place." },
      { code: "7813770240 blocks super 1.2 level 5, 512k chunk, algorithm 2", note: "La place utile en blocs de 1 Kio : celle de deux disques sur trois, soit n − 1." },
      { code: "[3/2] [U_U]", note: "Trois disques prévus, deux à jour. Le tiret marque celui qui se remplit." },
      { code: "[=====>...............]  recovery = 27.4%", note: "La reconstruction en est au quart. Une autre panne maintenant, et tout est perdu." },
      { code: "finish=412.4min speed=114624K/sec", note: "Encore près de sept heures sans marge. C’est le moment de vérifier la dernière sauvegarde." },
    ] },
    further: [
      { name: "Noyau Linux, RAID arrays (md)", url: "https://docs.kernel.org/admin-guide/md.html", why: "Le fonctionnement réel d’un RAID logiciel, par ses auteurs." },
      { name: "Manuel Linux, md(4)", url: "https://man7.org/linux/man-pages/man4/md.4.html", why: "Chaque niveau : disques, place utile, pannes supportées." },
      { name: "NIST SP 800-34 rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final", why: "La place de la redondance dans un plan de secours." },
    ],
  },
  "mesures-panne": {
    points: [
      { title: "Une lettre, plusieurs sens", text: "Le R de MTTR veut dire réparer (repair), rétablir (recover) ou résoudre (resolve). Le programme officiel écrit « Mean Time to Resolve » et le range avec les mesures de la reprise après sinistre. Avant de signer un contrat, faites écrire où le chronomètre démarre et où il s’arrête." },
      { title: "MTBF et MTTF", text: "MTBF : pour ce que l’on répare. MTTF : pour ce que l’on jette. Certains auteurs comptent la réparation dans le MTBF : MTBF = MTTF + MTTR, et la disponibilité s’écrit alors MTTF ÷ MTBF. Le résultat est le même. À l’examen, prenez MTBF ÷ (MTBF + MTTR)." },
      { title: "Les neuf, en temps d’arrêt", text: "Sur un an : 99 % laisse 3,65 jours d’arrêt, 99,9 % laisse 8 h 46, 99,99 % laisse 53 minutes, 99,999 % laisse 5 minutes. Chaque neuf de plus divise l’arrêt par dix, et coûte souvent bien plus que le précédent. Vérifiez si le contrat compte l’entretien prévu." },
      { title: "En série, en parallèle", text: "Si tous les éléments sont nécessaires, on multiplie : trois éléments à 99 % donnent 97 %. Si un seul sur deux suffit, on multiplie les absences : 1 − (0,01 × 0,01) = 99,99 %. Ce calcul suppose des pannes indépendantes. Une prise commune suffit à le fausser." },
      { title: "Lire un million d’heures", text: "Un MTBF de 1 000 000 h correspond à environ 0,87 % de pannes par an sur un grand parc allumé en permanence. Il ne dit rien de l’usure en fin de vie. Les relevés publics de Backblaze donnent plutôt 1,36 % en 2025, et 1,41 % depuis 2013, tous modèles mêlés." },
    ],
    specimen: { title: "Le carnet de la climatisation", lines: [
      { code: "Marche 90 j · arrêt 0,5 j", note: "Premier cycle : la pièce était dans l’armoire." },
      { code: "Marche 110 j · arrêt 1,5 j", note: "Deuxième cycle : la panne a commencé un samedi, sans alerte." },
      { code: "Marche 100 j · arrêt 1 j", note: "Troisième cycle : il a fallu commander la pièce." },
      { code: "MTBF = (90 + 110 + 100) ÷ 3 = 100 j", note: "La moyenne des temps de marche." },
      { code: "MTTR = (0,5 + 1,5 + 1) ÷ 3 = 1 j", note: "La moyenne des arrêts, attente comprise." },
      { code: "Disponibilité = 100 ÷ 101 = 99,01 %", note: "Environ 3,6 jours d’arrêt par an. Trois cycles, c’est peu : le chiffre reste une indication." },
      { code: "Avec 6 h d’arrêt au lieu d’un jour : 100 ÷ 100,25 = 99,75 %", note: "Même machine. Une alerte et une pièce en stock divisent l’arrêt par quatre." },
    ] },
    further: [
      { name: "AWS, Comprendre la disponibilité", url: "https://docs.aws.amazon.com/fr_fr/whitepapers/latest/availability-and-beyond-improving-resilience/understanding-availability.html", why: "MTBF, MTTR, MTTD et la formule, avec un exemple chiffré." },
      { name: "Google SRE, table de disponibilité (en anglais)", url: "https://sre.google/sre-book/availability-table/", why: "Le temps d’arrêt permis pour chaque niveau, en une page." },
      { name: "Backblaze, statistiques de disques (en anglais)", url: "https://www.backblaze.com/cloud-storage/resources/hard-drive-test-data", why: "Des pannes réelles, à comparer aux chiffres des fabricants." },
    ],
  },
  "plan-reprise": {
    points: [
      { title: "Trois phases chez le NIST", text: "Activation et notification, reprise (recovery), puis reconstitution. La dernière valide le site : traitement en double pendant un temps, contrôle des données, essai des fonctions. Ensuite seulement, on prévient, on range, on refait une sauvegarde complète et on écrit le bilan." },
      { title: "Qui déclenche", text: "Une personne nommée, avec un suppléant. Elle s’appuie sur des critères écrits : sécurité des gens, étendue des dégâts, arrêt prévu plus long que le délai de reprise visé. Déclencher trop tard coûte des heures. Déclencher pour rien coûte aussi : le site de secours se paie souvent dès l’appel." },
      { title: "Équipe de reprise, équipe de remise en état", text: "La première (recovery team) part au site de secours et relance le plus critique. La seconde (salvage team) reste au site d’origine : assurance, photos, séchage, remplacement, contrôle. Quand la zone peut contenir des preuves ou un danger, elle attend l’accord des enquêteurs ou des pompiers." },
      { title: "Les fondations avant les étages", text: "Une application ne démarre pas sans réseau, noms (DNS), heure et annuaire. On les remonte d’abord, au secours comme au retour. « Le moins critique d’abord » concerne les services que l’on ramène, une fois ce socle vérifié sur le site réparé." },
      { title: "Un plan que l’on trouve le jour même", text: "Exemplaire papier et copie hors du site, pour chaque responsable. Il contient des données sensibles : on numérote les exemplaires et on détruit les anciens. On le met à jour après un changement de système, un départ ou un essai, et on forme les nouveaux dès leur arrivée." },
      { title: "Prévenir, dans l’ordre", text: "Les personnes d’abord : sont-elles en sécurité ? Puis l’équipe de reprise, la direction, les clients touchés, l’autorité quand la loi le demande, et la presse par une seule voix. L’ordre et les messages sont écrits d’avance, avec un canal qui ne dépend pas des systèmes arrêtés. Une liste d’appel rangée sur le serveur en panne ne sert à personne." },
      { title: "Mesurer la reprise", text: "Une référence (baseline) dit à quoi ressemble un service en bonne santé. Sans elle, personne ne peut déclarer la reprise terminée. On suit ensuite le temps de rétablissement (MTTR) et le temps entre deux pannes (MTBF), d’un essai à l’autre. Un chiffre qui se dégrade se voit alors avant le prochain sinistre." },
    ],
    specimen: { title: "Une page du classeur rouge", lines: [
      { code: "Déclencher si : salle inutilisable, ou arrêt estimé à plus de 48 h", note: "48 h, c’est le délai de reprise visé (RTO). Un critère que l’on peut vérifier à trois heures du matin." },
      { code: "Décide : directrice générale. Absente : directeur des opérations", note: "Une personne, et une seule à la fois. Pas un comité." },
      { code: "Appels : liste papier, téléphones personnels, confirmation sous 15 min", note: "La messagerie est peut-être en panne : on ne compte pas dessus." },
      { code: "Socle : réseau, DNS, heure, annuaire", note: "Avant tout le reste, sur chaque site." },
      { code: "Aller : 1 remboursements · 2 messagerie · 3 intranet et archives", note: "Le plus critique d’abord : c’est l’ordre de l’analyse d’impact." },
      { code: "Retour : 3 intranet et archives · 2 messagerie · 1 remboursements", note: "L’ordre s’inverse : le site réparé fait ses preuves avec ce qui compte le moins." },
      { code: "Fin : sauvegarde complète, bilan sous 10 jours", note: "Une fois rentré : une copie du nouveau départ, puis les leçons à tirer (lessons learned), pendant que chacun s’en souvient." },
    ] },
    further: [
      { name: "NIST SP 800-34 rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final", why: "Les phases, les rôles et des modèles de plan à remplir." },
      { name: "HIPAA, 45 CFR 164.308 (en anglais)", url: "https://www.law.cornell.edu/cfr/text/45/164.308", why: "Le point (a)(7) : sauvegarde, plan de reprise et mode d’urgence, exigés d’un assureur santé." },
      { name: "Ready.gov, préparer son entreprise (en anglais)", url: "https://www.ready.gov/business", why: "Le plan de reprise informatique, à côté du plan d’urgence et du plan de continuité." },
    ],
  },
  "tests-reprise": {
    points: [
      { title: "Des noms qui bougent", text: "Beaucoup de manuels disent « structured walk-through » pour la réunion sur table (tabletop) : c’est l’ordre suivi ici. Le programme officiel regroupe autrement : lecture et essai sur table (read-through/tabletop), puis revue pas à pas (walkthrough). Dans une question, fiez-vous à ce qui est fait : lire, parler, jouer, démarrer ailleurs, ou couper." },
      { title: "Ce que chaque essai prouve", text: "La lecture : le document est à jour. La réunion : les rôles se comprennent. La simulation : les gestes sont possibles. Le parallèle : le secours démarre et donne les bons résultats. L’interruption complète : il porte la vraie charge, et l’on sait en revenir." },
      { title: "Comparer, en parallèle", text: "On rejoue au secours des opérations de la veille, puis on compare les résultats avec ceux du site principal. On isole aussi la copie : sans cela, elle peut envoyer de vrais courriers aux adhérents ou de vrais virements à la banque." },
      { title: "Mesurer, pas seulement réussir", text: "Notez l’heure de chaque étape : temps réel de reprise contre RTO, âge des données restaurées contre RPO. Un essai réussi en neuf heures pour un objectif de quatre est un constat à corriger." },
      { title: "À quel rythme", text: "Au moins une fois par an est un repère courant, et le NIST le demande aux agences américaines pour leurs systèmes. On rejoue aussi après un changement important. On garde le compte rendu : auditeurs, assureurs et régulateurs le demandent." },
    ],
    specimen: { title: "Le calendrier des essais de l’année", lines: [
      { code: "Janvier · lecture · 14 exemplaires rendus, 3 numéros faux", note: "Peu coûteux, et déjà utile : trois personnes n’auraient pas répondu." },
      { code: "Mars · sur table · l’équipe réseau attend une décision de l’équipe serveurs", note: "La réunion révèle un trou entre deux rôles." },
      { code: "Mai · simulation · badges du site de secours périmés", note: "En jouant le trajet, on découvre que la porte ne s’ouvre pas." },
      { code: "Septembre · parallèle · reprise en 52 h pour un RTO de 48 h", note: "Les systèmes démarrent, mais trop tard. Le constat a un responsable et une date." },
      { code: "Octobre · parallèle · reprise en 41 h", note: "Le même essai, rejoué après correction." },
      { code: "Interruption complète · envisagée l’an prochain, accord écrit de la direction attendu", note: "On n’y vient qu’après les autres, et ce n’est pas l’informatique seule qui décide." },
    ] },
    further: [
      { name: "NIST SP 800-84", url: "https://csrc.nist.gov/pubs/sp/800/84/final", why: "Concevoir, mener et évaluer essais, exercices et formations." },
      { name: "CISA, kits d’exercice sur table (en anglais)", url: "https://www.cisa.gov/resources-tools/services/cisa-tabletop-exercise-packages", why: "Des scénarios gratuits, prêts à adapter." },
      { name: "HIPAA, 45 CFR 164.308 (en anglais)", url: "https://www.law.cornell.edu/cfr/text/45/164.308", why: "Le point (a)(7)(ii)(D) : essayer et réviser périodiquement les plans de secours." },
    ],
  },
  "exercices-continuite": {
    points: [
      { title: "Les rôles", text: "Celui qui prépare écrit le scénario. L’animateur (facilitator) envoie les événements et règle le rythme. Les joueurs décident, comme le jour venu. L’observateur note sans aider : le NIST l’appelle data collector. Un joueur ne connaît pas le scénario : celui qui l’a écrit ne joue pas." },
      { title: "Le chronogramme", text: "Chaque ligne donne une heure, un émetteur, un message et la réaction attendue. C’est cette dernière colonne qui permet d’évaluer. Si les joueurs vont trop vite, on ajoute un événement. S’ils se perdent, on leur donne une information." },
      { title: "Protéger le vrai travail", text: "Le mot EXERCICE ouvre et ferme chaque message, même à l’oral. On prévient le standard, la surveillance et les partenaires. On convient d’un mot qui arrête tout, pour le cas où un vrai incident survient au même moment." },
      { title: "Ce que joue le métier", text: "Travailler sans écran, choisir qui l’on sert d’abord, parler aux adhérents et à la presse, remplacer une personne absente. Le test du plan de reprise dit si les machines repartent. L’exercice de continuité dit si la maison sait tenir en attendant." },
      { title: "Du bilan au plan corrigé", text: "À chaud, juste après : les ressentis et les faits encore frais. À froid, deux semaines à un mois plus tard : les causes et les décisions. Le rapport (after-action report) finit en liste d’actions, chacune avec un responsable, une date et une vérification." },
    ],
    specimen: { title: "Extrait du chronogramme", lines: [
      { code: "Objectif 2 : décider d’une solution de repli en moins de 60 min", note: "Écrit avant l’exercice, et mesurable après." },
      { code: "09:00 · animateur → tous · « EXERCICE EXERCICE EXERCICE. Début. »", note: "Personne ne doit croire à un vrai sinistre." },
      { code: "09:10 · animateur → cellule · plus aucun remboursement ne part", note: "Le premier événement. Attendu : ouvrir la cellule et la main courante." },
      { code: "09:25 · cellule → prestataire · appel d’astreinte", note: "Attendu : une réponse en moins de 15 minutes. Constaté : le numéro a changé." },
      { code: "09:50 · un faux journaliste appelle l’accueil", note: "Attendu : l’accueil transmet au porte-parole, sans commenter." },
      { code: "10:05 · cellule · saisie sur papier décidée", note: "55 minutes après le premier événement : l’objectif 2 est tenu, de peu." },
      { code: "Constat 1 · numéro d’astreinte faux · Nadège · 15 du mois", note: "Un responsable, une date. Sans cette ligne, l’erreur reviendra l’an prochain." },
    ] },
    further: [
      { name: "CISA, kits d’exercice sur table (en anglais)", url: "https://www.cisa.gov/resources-tools/services/cisa-tabletop-exercise-packages", why: "Des scénarios gratuits, avec guide d’animation, questions et modèle de bilan." },
      { name: "NIST SP 800-84", url: "https://csrc.nist.gov/pubs/sp/800/84/final", why: "La différence entre exercice sur table (tabletop) et exercice fonctionnel (functional), où l’on fait les gestes." },
      { name: "Ready.gov, préparer son entreprise (en anglais)", url: "https://www.ready.gov/business", why: "Construire le plan que l’exercice viendra éprouver, puis former et tester." },
    ],
  },
  "perimetre-physique": {
    points: [
      { title: "Hauteurs de clôture", text: "Dans les manuels d’examen : environ 1 m (3 à 4 pieds) contre le passant, 2 m (6 à 7 pieds) contre l’escalade facile, 2,4 m (8 pieds) et trois rangs de barbelé pour ralentir un intrus décidé. Ce sont des repères, pas une norme. La police canadienne fixe à 2,4 m le minimum d’une clôture de sécurité, et conseille d’envisager 3,6 m pour la haute sécurité." },
      { title: "Un éclairage régulier", text: "Le repère des manuels d’examen : 2 pieds-bougies (foot-candles), soit environ 20 lux. Le guide canadien donne aussi 20 lux en moyenne pour une zone filmée. L’uniformité compte autant : pas de trous noirs. Une lampe tournée vers l’extérieur gêne celui qui approche et laisse le garde dans l’ombre. Prévoyez un courant de secours." },
      { title: "Ce que voit une caméra", text: "La norme IEC 62676-4 compte en pixels par mètre. Dans son édition de 2025 : 20 pour une vue d’ensemble (overview), 1 500 pour établir l’identité de quelqu’un avec une grande certitude (scrutinize). Choisissez donc le besoin d’abord, l’objectif ensuite. Un panneau annonce les caméras, et la politique dit combien de temps on garde les images." },
      { title: "Capteurs du dehors", text: "Vibration sur le grillage, câble enterré, faisceau infrarouge entre deux poteaux, hyperfréquences, analyse d’image. Vent, animaux et feuillage causent des alarmes inutiles. Une clôture double, avec capteurs et levée de doute (souvent appelée PIDAS), les réduit : l’animal passe rarement la première." },
      { title: "Véhicules et abords", text: "Des bornes (bollards), des bacs lourds ou un fossé arrêtent une voiture, pas un piéton. On dégage aussi le terrain des deux côtés : un arbre, une benne ou un camion garé contre la clôture sert d’échelle. C’est l’aménagement des lieux au service de la sécurité (CPTED)." },
      { title: "Humains et animaux", text: "Le garde décide, accueille, rassure, mais se fatigue et peut être trompé. Il lui faut des consignes écrites, des rondes contrôlées et un moyen d’appeler. Le chien entend et sent très bien, mais coûte cher, demande un maître et pose des questions d’assurance." },
    ],
    specimen: { title: "Le compte des secondes, clôture jusqu’à la salle", lines: [
      { code: "Alarme sur la clôture : 0 s", note: "Le chronomètre ne part qu’ici. Le retard pris avant l’alarme ne sert à rien." },
      { code: "Levée de doute par caméra : 40 s", note: "Une personne, pas un chat." },
      { code: "Arrivée du garde : 180 s de plus, soit 220 s", note: "Mesurée de nuit, sous la pluie, plusieurs fois." },
      { code: "Retard : clôture 15 s + cour 40 s + porte 120 s + salle 90 s = 265 s", note: "Ce que l’intrus doit encore franchir après l’alarme." },
      { code: "265 − 220 = 45 s de marge", note: "Le garde arrive avant. De peu : une porte plus solide ou un garde plus proche aiderait." },
      { code: "Si l’alarme était sur la porte : 120 + 90 = 210 s", note: "Moins que 220 : il arriverait trop tard. Détecter plus tôt vaut autant que retarder plus." },
    ] },
    further: [
      { name: "GRC, guide sur les clôtures de sécurité", url: `${GRC}/gsmgc-009-2022-guide-sur-considerations-liees-clotures-securite`, why: "Hauteurs, zones dégagées, détection : un guide public en français." },
      { name: "GRC, guide sur l’éclairage de sécurité", url: `${GRC}/gsmgc-004-2020-guide-sur-considerations-liees-leclairage`, why: "Niveaux en lux, uniformité, éblouissement." },
      { name: "Commissariat à la protection de la vie privée du Canada, vidéosurveillance", url: "https://www.priv.gc.ca/fr/sujets-lies-a-la-protection-de-la-vie-privee/surveillance/videosurveillance-par-les-entreprises/", why: "En français : où placer une caméra, comment l’annoncer, et quand elle devient de trop." },
    ],
  },
  "controles-interieurs": {
    points: [
      { title: "Cinq zones", text: "Le guide canadien les nomme : accès public, accueil, travail, sécurité, haute sécurité. On ne passe pas directement de la première à la dernière. Les deux dernières sont surveillées en continu, la zone de travail par contrôles réguliers. Chaque passage est une porte où l’on vérifie quelque chose." },
      { title: "Actifs, passifs, doubles", text: "L’infrarouge passif (PIR) reçoit la chaleur et n’émet rien. Hyperfréquences et ultrasons émettent une onde et écoutent l’écho. Un détecteur double (dual technology) ne sonne que si les deux méthodes sont d’accord : moins d’alarmes inutiles, mais on perd un peu en sensibilité." },
      { title: "Où sonne l’alarme", text: "Locale (local) : du bruit sur place, il faut que quelqu’un l’entende. Télésurveillance (central station) : un prestataire veille et appelle. Interne (proprietary) : vos propres agents veillent. Reliée (auxiliary) : elle prévient directement la police ou les pompiers. On surveille aussi la ligne et la batterie : une alarme coupée doit alerter." },
      { title: "Les clés", text: "Registre, armoire fermée, signature, inventaire régulier. Le passe (master key) ouvre beaucoup : peu d’exemplaires, jamais emporté à la maison. Au départ d’une personne, la clé se rend le jour même. Une serrure électronique évite de tout changer : on retire un droit au lieu d’un cylindre." },
      { title: "Les visiteurs qui reviennent", text: "Livreurs, ménage, maintenance : on finit par ne plus les voir. Une société extérieure annonce les noms à l’avance, et un agent inattendu attend à l’accueil pendant que l’on rappelle le numéro du contrat, pas celui qu’il propose. Le registre contient des données personnelles : on le protège et on l’efface à terme." },
    ],
    specimen: { title: "Registre de l’accueil, mardi", lines: [
      { code: "09:12 · technicien ascenseur · carte vérifiée · badge V-07 · avec Paul", note: "Tout y est : qui, pourquoi, quel badge, et qui l’accompagne." },
      { code: "10:48 · V-07 rendu", note: "La visite est close. Le badge est désactivé." },
      { code: "11:05 · livreur · badge V-03 · avec : (vide)", note: "Personne ne l’accompagne. Il doit rester à l’accueil." },
      { code: "18:30 · V-03 non rendu", note: "On désactive le badge tout de suite, puis on cherche où est passée la personne." },
      { code: "Passe étage 2 · pris 08:00 (ménage) · rendu : (vide)", note: "À 18 h 30, un passe dehors est une alerte. On appelle avant de fermer." },
    ] },
    further: [
      { name: "GRC, guide sur les zones de sécurité matérielle", url: `${GRC}/gsmgc-015-2024-guide-pour-letablissement-zones-securite-materielle`, why: "Définition, limites et surveillance de chaque zone." },
      { name: "GRC, systèmes de détection", url: `${GRC}/gsmgc-021-2025-principes-fondamentaux-systemes-detection-en-securite-physique`, why: "Comment choisir et placer les détecteurs." },
      { name: "HIPAA, 45 CFR 164.310 (en anglais)", url: "https://www.law.cornell.edu/cfr/text/45/164.310", why: "Le point (a) : plan de sécurité des locaux, contrôle des visiteurs, trace des travaux sur portes et serrures." },
    ],
  },
  "securite-personnes": {
    points: [
      { title: "Évacuer, ou s’abriter", text: "Le plan d’urgence (emergency management) prévoit les deux, avec deux signaux différents. Incendie : on sort. Nuage toxique, tempête, agresseur dehors : on peut devoir rester à l’abri (shelter in place). En cas d’attaque armée, la consigne publique américaine est « Run, Hide, Fight » : fuir, sinon se cacher, se défendre en dernier recours. On appelle le 911 une fois à l’abri." },
      { title: "Compter les gens", text: "Le guide-file ouvre la marche, le serre-file vérifie qu’il ne reste personne, sans se mettre en danger. Une personne en fauteuil peut attendre les secours dans une zone protégée : on le leur signale. Dehors, on fait l’appel, visiteurs compris. La règle OSHA 1910.38 demande que le plan prévoie ce décompte. Et une issue s’ouvre toujours de l’intérieur, sans clé ni outil (1910.36)." },
      { title: "La contrainte (duress)", text: "Un mot convenu, un bouton sous le comptoir, ou un code d’alarme spécial : l’alarme semble coupée, mais le centre de surveillance reçoit un appel silencieux. Le mot doit pouvoir se dire sans surprendre, se change de temps en temps, et chacun doit savoir y répondre." },
      { title: "Voyager", text: "Avant : avis officiels sur le pays, assurance, matériel prêté et chiffré, données réduites au nécessaire. Pendant : appareil gardé sur soi, partage de connexion plutôt que Wi-Fi inconnu, heure d’appel convenue. Au retour : on fait contrôler l’appareil et on change les mots de passe utilisés." },
      { title: "Les gens que l’on oublie", text: "Personne seule la nuit en salle des machines, agent en télétravail, salarié menacé par un proche. Un dispositif d’alarme pour travailleur isolé aide, mais ne suffit pas : il faut quelqu’un qui réponde, et d’abord éviter les tâches dangereuses faites seul." },
      { title: "Former, sans soupçonner", text: "Le programme cite les menaces internes, l’effet des réseaux sociaux et la fatigue MFA. Annoncer son voyage en ligne aide un voleur. Une demande de connexion que l’on n’a pas faite se signale. Et un collègue en difficulté se soutient tôt : c’est aussi ce qui prévient beaucoup d’incidents internes." },
    ],
    specimen: { title: "Feuille d’évacuation, exercice du 2e étage", lines: [
      { code: "10:02 · alarme", note: "L’heure de départ. Personne n’a été prévenu qu’il s’agissait d’un exercice, sauf la direction et le poste de garde." },
      { code: "Guide : Nadège · Serre-file : Idriss", note: "Deux rôles, et des suppléants connus : l’un des deux peut être absent." },
      { code: "10:06 · étage vide, portes fermées", note: "Quatre minutes. Fermer les portes ralentit le feu et la fumée." },
      { code: "Appel : 41 présents sur 43", note: "On compte des noms, pas des têtes." },
      { code: "2 manquants : signalés aux secours avec leur bureau", note: "C’est la bonne réaction : on informe, on ne remonte pas." },
      { code: "10:15 · retrouvés au mauvais point de rassemblement", note: "Le constat de l’exercice : le panneau du parking prête à confusion." },
      { code: "10:20 · fin, retour autorisé par le responsable", note: "On ne rentre pas parce que la sonnerie s’arrête, mais parce qu’on y est autorisé." },
    ] },
    further: [
      { name: "OSHA, 29 CFR 1910.38 (en anglais)", url: "https://www.law.cornell.edu/cfr/text/29/1910.38", why: "Ce que doit contenir un plan d’urgence : alerte, évacuation, décompte des personnes, rôles." },
      { name: "CCHST, le travail en isolement", url: "https://www.cchst.ca/oshanswers/hsprograms/alone/workingalone.html", why: "En français, du Canada : protéger ceux qui travaillent hors de vue et de voix." },
      { name: "Centre canadien pour la cybersécurité, dispositifs mobiles et voyages d’affaires (ITSAP.00.087)", url: "https://www.cyber.gc.ca/fr/orientation/dispositifs-mobiles-et-voyages-daffaires-itsap00087", why: "En français : avant, pendant et après un voyage professionnel." },
    ],
  },
};
