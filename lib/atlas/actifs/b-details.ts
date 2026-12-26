import type { Details } from "../types";
import { DETAILS_END } from "./b-details-end";

/** Domain 2, "Allons dans les détails". Rooms: reserve, broyeur, and the start of salle-forte. A specimen's `code` is shown as it is. */

const CANADA_MEDIA = { name: "Centre canadien pour la cybersécurité, nettoyage des supports", url: "https://www.cyber.gc.ca/fr/orientation/nettoyage-des-supports-de-ti-itsp40006" };

export const DETAILS: Record<string, Details> = {
  conservation: {
    points: [
      { title: "Distinguer durée et événement de départ", text: "Une durée de cinq ans ne donne pas une date de destruction à elle seule. Elle peut courir depuis la fin d’un contrat, la clôture d’un dossier ou une autre étape. Écrivez cette règle avec les exceptions et le contrôle du gel juridique." },
      { title: "Actif, puis inactif", text: "Un dossier actif sert tous les jours. Un dossier inactif ne sert plus, mais une règle ou un contrat demande de le garder : accès ponctuel et motivé, par des personnes habilitées, avec une séparation physique ou logique. Quelques documents ont une valeur durable et restent pour toujours. La plupart finissent au broyeur." },
      { title: "Des durées qui n’ont pas la même source", text: "HIPAA fait garder six ans les politiques de sécurité, pas les dossiers médicaux : pour eux, chaque État fixe sa durée. Une règle fédérale demande un an pour les dossiers d’embauche. Les papiers d’audit d’une société cotée se gardent sept ans, depuis la loi SOX. Un calendrier cite sa source à chaque ligne, sinon personne ne saura s’il peut la changer." },
      { title: "Le point de départ compte autant que la durée", text: "Six ans à partir de quoi ? Pour une politique HIPAA, du jour où elle cesse de s’appliquer, si ce jour vient après sa création. Un outil réglé sur la date de création efface trop tôt. Les suites d’archivage appellent cela une conservation déclenchée par un événement (event-based retention)." },
      { title: "Un gel commence avant la plainte", text: "Le devoir de préserver naît quand le litige devient prévisible, pas au premier courrier du tribunal. La règle 37(e) de procédure civile fédérale (FRCP) demande des mesures raisonnables. Les sanctions les plus lourdes visent celui qui a voulu priver l’autre partie de la preuve." },
      { title: "Effacer une ligne dans une sauvegarde", text: "Retirer un seul dossier d’une sauvegarde est rarement faisable sans l’abîmer. La pratique courante : laisser les jeux expirer à leur rythme, assez court, et garder la liste des effacements. Si l’on restaure, on rejoue cette liste avant de rouvrir le service." },
      { title: "Un verrou trop long ne se corrige pas", text: "Un stockage à écriture unique (WORM) empêche d’effacer avant l’échéance, ce qui aide contre un rançongiciel. En mode conformité, le verrou d’objet d’Amazon S3 tient même face au compte racine, et sa durée ne peut plus être raccourcie. Une durée saisie trop longue oblige à garder, sauf à fermer tout le compte AWS." },
    ],
    specimen: { title: "Trois lignes d’un calendrier, puis un gel", lines: [
      { code: "SEC-02 | Politiques de sécurité HIPAA | 6 ans | départ : fin d'application", note: "Une obligation légale (45 CFR 164.316) : la durée est un minimum. Le départ est un événement, pas la date du fichier." },
      { code: "RH-02 | Candidature non retenue | 1 an | départ : décision", note: "Le minimum fédéral (29 CFR 1602.14). La mutuelle ne garde pas plus. Si une plainte pour discrimination est déposée, tout reste jusqu’à la fin de l’affaire." },
      { code: "SEC-07 | Images des caméras | 14 jours | départ : enregistrement", note: "Un choix de la maison, pas une loi. Le but est de vérifier un incident, et quelques jours y suffisent souvent." },
      { code: "sort final : destruction, certificat exigé, copies comprises", note: "Sans cette mention, la donnée disparaît de la base et survit dans les sauvegardes." },
      { code: "GEL-2026-03 | litige prestataire | portée : SEC-02, version 2020", note: "Le gel nomme son motif et son périmètre. Cette version a cessé de s’appliquer fin 2020 : elle devait partir fin 2026, elle reste. Les autres documents continuent leur vie normale." },
      { code: "destruction automatique : suspendue | levée : avis écrit de la juriste", note: "Le gel ne se périme pas tout seul. Une personne le lève, et cette décision laisse une trace." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.316", url: "https://www.law.cornell.edu/cfr/text/45/164.316", why: "Six ans pour la documentation de sécurité, et le point de départ exact. En anglais." },
      { name: "Dossiers d’embauche, 29 CFR 1602.14", url: "https://www.law.cornell.edu/cfr/text/29/1602.14", why: "Un an, et la prolongation quand une plainte est déposée. En anglais." },
      { name: "Règle 37 de procédure civile fédérale", url: "https://www.law.cornell.edu/rules/frcp/rule_37", why: "Ce que risque celui qui laisse disparaître une preuve numérique." },
    ],
  },

  "fin-support": {
    points: [
      { title: "Vérifier version et contrat", text: "La même famille de produits peut avoir plusieurs dates selon la version, la région ou le contrat. Conservez la référence de la page de support, le responsable de la mise à niveau et la mesure provisoire si le remplacement doit attendre." },
      { title: "Le vocabulaire varie d’un éditeur à l’autre", text: "À l’examen, EOL arrête la vente et EOS (ou EOSL) arrête les correctifs. Dans la vraie vie, beaucoup d’éditeurs écrivent « end of life » pour la fin des correctifs. Avant d’inscrire une date à l’inventaire, lisez la définition que donne la page de l’éditeur." },
      { title: "On peut parfois acheter du temps", text: "Windows Server 2016 sort du support étendu le 12 janvier 2027. Microsoft vend ensuite des mises à jour de sécurité, pour trois ans au plus. C’est un sursis pour finir une migration : pas de nouvelle fonction, et une facture qui rappelle l’échéance." },
      { title: "Quand un État fixe le délai", text: "En février 2026, la CISA a imposé aux agences civiles fédérales américaines de retirer de la bordure du réseau les équipements sans support, en dix-huit mois au plus. Pare-feu, routeurs et VPN sont visés : exposés à Internet, ils sont des cibles de choix." },
      { title: "Ce qu’une compensation change vraiment", text: "Une zone à part réduit qui peut atteindre la faille. Une règle d’IPS ou de pare-feu applicatif arrête des attaques déjà connues : c’est le correctif virtuel (virtual patching). Une liste d’applications autorisées limite ce qui s’exécute. La faille, elle, est toujours là." },
      { title: "Le support qui manque est parfois caché", text: "Le serveur est à jour, mais il embarque une bibliothèque abandonnée ou un micrologiciel que plus personne ne corrige. Une nomenclature logicielle (SBOM) aide à le voir. Un logiciel libre sans mainteneur actif n’annonce souvent aucune date : c’est à vous de repérer son silence." },
      { title: "Compter à rebours", text: "Budget, achat, migration, tests, formation : un remplacement prend des mois. Le plan part de la date de fin de support et remonte. Si ce compte à rebours commence déjà dans le passé, c’est un risque à déclarer, pas un détail du projet." },
    ],
    specimen: { title: "Lire une fiche de fin de support, sur endoflife.date", lines: [
      { code: "curl -s https://endoflife.date/api/windows-server/2016.json", note: "Un site communautaire libre, pratique pour alimenter un inventaire. La page de l’éditeur reste la référence." },
      { code: "\"releaseDate\":\"2016-10-15\"", note: "La sortie du produit. Un peu plus de dix ans séparent cette ligne de la fin des correctifs." },
      { code: "\"eol\":\"2027-01-12\"", note: "Le site écrit « eol ». C’est la fin des correctifs sans supplément : à l’examen, on dirait EOS." },
      { code: "\"support\":\"2022-01-11\"", note: "Fin du support standard. Après cette date, plus d’évolution, mais encore des correctifs de sécurité." },
      { code: "\"extendedSupport\":\"2030-01-08\"", note: "La fin des mises à jour payantes. Après, il ne reste que l’isolement ou le remplacement." },
    ] },
    further: [
      { name: "Microsoft, cycle de vie de Windows Server 2016", url: "https://learn.microsoft.com/fr-fr/lifecycle/products/windows-server-2016", why: "Les dates officielles, phase par phase." },
      { name: "CISA, directive BOD 26-02", url: "https://www.cisa.gov/news-events/directives/bod-26-02-mitigating-risk-end-support-edge-devices", why: "Une définition de la fin de support, et un calendrier de retrait en étapes." },
      { name: "NIST SP 800-40 Rev. 4", url: "https://csrc.nist.gov/pubs/sp/800/40/r4/final", why: "Le correctif comme entretien courant, et que faire d’un système que l’on ne peut plus corriger. En anglais." },
    ],
  },

  remanence: {
    points: [
      { title: "Vérifier le procédé sur le type de support", text: "Les supports diffèrent dans la gestion de l’espace et des blocs. Choisissez une méthode d’assainissement adaptée au type exact de matériel et demandez la preuve de sa réussite avant réutilisation ou sortie du parc." },
      { title: "La place perdue en bout de bloc", text: "Un fichier de 5 Ko occupe deux blocs de 4 Ko. Les 3 Ko restants forment le slack space. Selon le système, une partie est remise à zéro, l’autre peut garder des morceaux de l’ancien fichier. Un enquêteur y cherche des preuves, un curieux aussi." },
      { title: "Pourquoi le SSD complique tout", text: "Une cellule de mémoire flash s’use. Le contrôleur répartit donc les écritures (wear leveling) et garde des blocs en réserve (overprovisioning). Quand le système « réécrit » un fichier, la nouvelle version va ailleurs. En 2011, une étude présentée à USENIX a montré que les outils visant un seul fichier échouaient sur SSD." },
      { title: "TRIM aide, mais ne prouve rien", text: "La commande TRIM signale au SSD les blocs devenus libres. Souvent, leur lecture ne rend ensuite que des zéros. Mais c’est le contrôleur qui choisit quand effacer la cellule. Utile contre un curieux, insuffisant pour signer un certificat." },
      { title: "La mémoire vive n’oublie pas aussitôt", text: "Une barrette peut garder son contenu quelques secondes après la coupure, bien plus longtemps si elle est refroidie. Des chercheurs y ont retrouvé en 2008 des clés de chiffrement de disque : c’est l’attaque par démarrage à froid (cold boot). Un portable en veille est plus exposé qu’un portable éteint." },
      { title: "Réutiliser sans transmettre", text: "Mémoire, disque virtuel, tampon d’imprimante : avant de prêter la ressource au suivant, on la nettoie. L’examen parle de réutilisation d’objet (object reuse). Dans le cloud, le fournisseur s’en charge entre deux clients : on lit comment dans le contrat." },
      { title: "Les secteurs mis à l’écart", text: "Un disque dur retire de lui-même les secteurs qui faiblissent. La réécriture ordinaire ne les atteint plus, alors qu’ils peuvent garder un morceau de donnée. C’est une raison de plus de préférer la commande interne du disque quand la donnée compte." },
    ],
    specimen: { title: "Ce que The Sleuth Kit retrouve sur une copie de partition NTFS", lines: [
      { code: "fls -r -d -p poste.dd", note: "Liste les entrées supprimées (-d), en descendant dans les dossiers (-r), avec leur chemin (-p). On travaille sur une image, pas sur le disque d’origine." },
      { code: "r/r * 4821-128-4: paie/salaires-2025.xlsx", note: "L’astérisque signale un fichier supprimé, ici sans passer par la corbeille. Son nom, son chemin et son numéro dans l’index sont encore là." },
      { code: "r/r * 5017-128-1(realloc): paie/primes.docx", note: "« realloc » : ce numéro a été redonné à un autre fichier. Le nom survit, mais le contenu désigné n’est sans doute plus le sien." },
      { code: "icat -r poste.dd 4821-128-4 > retrouve.xlsx", note: "Relit les blocs du premier fichier par son numéro, avec les techniques de récupération (-r)." },
      { code: "file retrouve.xlsx", note: "Demande de quel type de fichier il s’agit d’après son contenu, pas d’après l’extension choisie à la ligne précédente." },
      { code: "retrouve.xlsx: Microsoft Excel 2007+", note: "La signature d’un classeur est là. Reste à l’ouvrir : des blocs déjà recouverts se verraient à ce moment." },
    ] },
    further: [
      { ...CANADA_MEDIA, why: "Pourquoi un support jeté peut encore parler, et comment l’éviter. En français." },
      { name: "USENIX FAST 2011, effacer les SSD", url: "https://www.usenix.org/conference/fast11/reliably-erasing-data-flash-based-solid-state-drives", why: "L’étude qui est allée lire ce qui reste sur les puces." },
      { name: "The Sleuth Kit, manuel de fls", url: "https://www.sleuthkit.org/sleuthkit/man/fls.html", why: "L’outil libre du spécimen, option par option." },
    ],
  },

  "effacement-support": {
    points: [
      { title: "Documenter et vérifier l’assainissement", text: "Gardez le numéro du support, la méthode choisie, son résultat et la personne qui l’a vérifié. Si la procédure échoue ou si le résultat est incertain, prévoyez le traitement de repli avant de transférer le support." },
      { title: "Quand effacer la clé suffit", text: "L’effacement cryptographique suppose que rien de sensible n’ait été écrit en clair avant, que le chiffrement offre au moins 128 bits de sécurité, et que toutes les copies de la clé disparaissent, sauvegarde comprise. Activer le chiffrement la veille du départ ne règle pas le sort des anciennes données." },
      { title: "Une donnée à très longue vie", text: "Après un effacement cryptographique, le texte chiffré est encore sur le support. Si la donnée doit rester secrète des dizaines d’années, un progrès de calcul ou une faille d’algorithme peut le rouvrir. Dans ce cas, le NIST prévient que cette technique peut ne pas convenir." },
      { title: "Démagnétiser, sans se tromper de niveau", text: "L’appareil doit être assez puissant pour la coercivité du support, c’est-à-dire sa résistance au champ. Un disque dur récent en sort souvent inutilisable. Le NIST classe pourtant la démagnétisation en Purge, pas en Destroy. Mémoire flash et disques optiques n’y réagissent pas." },
      { title: "Le broyage a perdu du terrain", text: "Une puce de mémoire flash est petite et dense : un fragment peut contenir beaucoup de données. La révision 2 déconseille le broyage et la pulvérisation, sauf pour les données les moins sensibles. Pour un SSD plus sensible, le NIST a précisé en juillet 2026 : incinérer ou fondre. Percer un disque peut ne le détruire qu’en partie." },
      { title: "Vérifier n’est pas valider", text: "Vérifier (verification) : la technique s’est terminée sans erreur. Valider (validation) : quelqu’un juge que le résultat suffit pour cette donnée et cette destination. Le premier peut être un journal d’outil. Le second est une décision, avec un nom." },
      { title: "Dans le cloud, sous garantie", text: "Chez un hébergeur, on ne touche pas le disque : effacer ses propres clés est souvent la seule purge possible. Un disque en panne renvoyé sous garantie sort lui aussi de votre contrôle. Certains contrats permettent de garder le disque défaillant : à négocier avant la panne." },
    ],
    specimen: { title: "Un certificat, et les commandes qui l’appuient", lines: [
      { code: "Support : SSD NVMe autochiffrant, série S4X-0193, inventaire POSTE-117", note: "Le support est identifié sans ambiguïté. Autochiffrant : ses puces n’ont reçu que du chiffré, donc effacer la clé est recevable." },
      { code: "Donnée : sensibilité modérée | Destination : don à une école", note: "Les deux entrées de la décision. Le support quitte la maison et sera réutilisé : niveau Purge." },
      { code: "nvme sanitize /dev/nvme0 --sanact=start-crypto-erase", note: "Demande au disque de changer ses clés internes. La commande lance l’opération, qui se poursuit dans le disque. Elle est irréversible et vise tout le disque." },
      { code: "nvme sanitize-log /dev/nvme0", note: "Lit l’état de l’opération. C’est lui qui compte, pas le retour de la commande précédente." },
      { code: "Sanitize Status                        (SSTAT) :  0x101", note: "Le dernier chiffre, 1 : terminé avec succès. Le bit 0x100 : aucune donnée écrite depuis." },
      { code: "Méthode : Purge | Technique : effacement cryptographique | Outil : nvme-cli", note: "Le niveau atteint, puis la façon d’y arriver. Un certificat complet donne aussi la version de l’outil." },
      { code: "Vérifié : Paul, 2026-12-18 | Validé : Fatou, 2026-12-18", note: "Deux gestes différents : l’opération a abouti, et le résultat convient à cette donnée." },
    ] },
    further: [
      { name: "NIST SP 800-88 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/88/r2/final", why: "Le texte de référence, avec l’arbre de décision et un modèle de certificat." },
      { name: "NIST, questions fréquentes sur la révision 2", url: "https://csrc.nist.gov/files/pubs/sp/800/88/r2/final/docs/sp800-88r2-faq.pdf", why: "Réécritures multiples, démagnétisation, broyage : des réponses nettes." },
      { ...CANADA_MEDIA, why: "La même démarche en français, support par support, avec la destruction de l’équipement." },
    ],
  },

  "etats-donnees": {
    points: [
      { title: "Examiner la transition vers le clair", text: "Une donnée chiffrée au repos doit souvent être lisible pour certaines opérations. Cherchez où elle est déchiffrée, qui peut accéder à la mémoire ou à l’écran et quelles copies temporaires sont produites." },
      { title: "À quel étage chiffre-t-on ?", text: "Chiffrer le disque protège du vol de la machine. Chiffrer la base (TDE) protège aussi la copie du fichier de données. Chiffrer un champ dans l’application peut le cacher même à l’administrateur de la base. Plus on monte, moins de monde voit le clair, et plus la recherche et le tri deviennent difficiles." },
      { title: "Lien par lien, ou de bout en bout", text: "Le chiffrement de lien protège chaque tronçon, en-têtes compris, mais chaque relais déchiffre. De bout en bout, les relais ne voient que de quoi acheminer, pas le contenu. TLS qui s’arrête sur un répartiteur de charge peut laisser un dernier tronçon en clair : à vérifier." },
      { title: "La donnée en usage déborde", text: "Mémoire d’échange (swap), veille prolongée, rapport d’erreur, fichier temporaire : ce qui était en mémoire se retrouve sur le disque. Chiffrer tout le disque règle la plupart de ces cas. Chiffrer un seul dossier les laisse dehors." },
      { title: "Le calcul confidentiel", text: "Le processeur isole un environnement de confiance (TEE) et chiffre sa mémoire. Intel SGX protège un morceau de programme, AMD SEV-SNP et Intel TDX une machine virtuelle entière. L’attestation est un rapport signé, qui dit quel code a été chargé. Sans la vérifier, on fait confiance à l’aveugle." },
      { title: "Ses limites", text: "Le calcul confidentiel réduit ce que l’hôte voit par défaut. Il ne met pas à l’abri de tout : un attaquant bien équipé, qui a la machine en main, garde des moyens d’attaque, comme les canaux auxiliaires. Il complète les protections au repos et en transit, sans les remplacer." },
      { title: "Calculer sans déchiffrer", text: "Le chiffrement homomorphe permet certains calculs directement sur le texte chiffré. Le calcul multipartite répartit la donnée entre plusieurs acteurs, dont aucun ne la voit entière. Les deux existent pour des usages étroits. Leur coût les écarte encore du travail courant." },
    ],
    specimen: { title: "Vérifier les trois états, sur un serveur Linux", lines: [
      { code: "lsblk -o NAME,TYPE,FSTYPE,MOUNTPOINT /dev/nvme0n1p3", note: "Au repos : on demande ce que contient cette partition, et ce qui est posé dessus." },
      { code: "nvme0n1p3  part  crypto_LUKS", note: "La partition est un conteneur chiffré. Volée, elle ne montre rien de lisible sans la clé." },
      { code: "└─dossiers crypt ext4        /srv/dossiers", note: "Mais elle est ouverte et montée : en ce moment, tout programme qui a les droits lit en clair." },
      { code: "openssl s_client -brief -connect dossiers.tamarin.example:443", note: "En transit : on ouvre une connexion et l’on demande un résumé." },
      { code: "Protocol version: TLSv1.3", note: "La version négociée pour cette connexion. Cela ne dit pas si le serveur accepte aussi de vieilles versions." },
      { code: "Ciphersuite: TLS_AES_256_GCM_SHA384", note: "AES-256 en mode GCM : le contenu est caché, et une modification en route se détecte." },
      { code: "dmesg | grep \"Memory Encryption\"", note: "En usage : on interroge le journal du noyau, avec les droits d’administrateur." },
      { code: "Memory Encryption Features active: AMD SEV SEV-ES SEV-SNP", note: "Cette machine virtuelle dit que sa mémoire est chiffrée. Pour s’en assurer vraiment, il faut vérifier l’attestation depuis l’extérieur." },
    ] },
    further: [
      { name: "NIST IR 8320", url: "https://csrc.nist.gov/pubs/ir/8320/final", why: "La sécurité portée par le matériel dans un centre de données, dont l’environnement de confiance. En anglais." },
      { name: "NIST SP 800-52 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/52/r2/final", why: "Choisir et régler TLS, version par version. En anglais." },
      { name: "Noyau Linux, chiffrement mémoire AMD", url: "https://docs.kernel.org/arch/x86/amd-memory-encryption.html", why: "Comment le processeur et le système se partagent le travail." },
    ],
  },

  "adaptation-controles": {
    points: [
      { title: "Justifier le retrait d’un contrôle", text: "Distinguez l’exigence hors périmètre de celle qui demande une autre mesure. Dans le second cas, documentez le contrôle compensatoire, la raison de l’écart et l’autorité qui accepte le résultat." },
      { title: "Trois listes de départ", text: "NIST SP 800-53B donne une base par niveau d’impact : 149 contrôles pour le niveau faible, 287 pour le modéré, 370 pour l’élevé, en comptant les renforcements. Le niveau retenu est le plus haut des trois notes : confidentialité, intégrité, disponibilité. C’est le high-water mark." },
      { title: "Ce que le NIST range sous « tailoring »", text: "Repérer les contrôles communs, appliquer le périmètre (scoping), choisir des compensations, fixer les paramètres, ajouter des contrôles, préciser la mise en œuvre. Le scoping est donc une étape du tailoring. L’examen les oppose souvent : l’un dit si le contrôle s’applique, l’autre comment." },
      { title: "Un contrôle commun ne se refait pas", text: "Le gardiennage du bâtiment ou la gestion des identités sert à tous les systèmes. On en hérite (inherited control) au lieu de le réécrire vingt fois. Il faut quand même nommer qui le tient : un contrôle que chacun croit géré par l’autre n’existe pas." },
      { title: "Choisir la norme", text: "Certaines s’imposent : PCI DSS par contrat dès que l’on traite des cartes, une loi sectorielle pour la santé. D’autres se choisissent, comme ISO/IEC 27001 : sa déclaration d’applicabilité explique, pour chacun des 93 contrôles de l’annexe A, s’il est retenu et pourquoi." },
      { title: "Ce qui fait une vraie compensation", text: "Elle vise le même risque et offre une protection comparable. « Nous sommes prudents » n’en est pas une. On écrit pourquoi le contrôle prévu n’est pas possible, ce qui le remplace, et qui accepte ce qui reste. On la revoit, car la raison peut disparaître." },
      { title: "Un ajustement réutilisable : l’overlay", text: "Quand tout un secteur a les mêmes besoins, il peut publier son adaptation une fois pour toutes : l’overlay. On part de la base et l’on applique ce calque, au lieu de refaire le travail système par système. L’écart restant se documente comme d’habitude." },
    ],
    specimen: { title: "Extrait du dossier d’adaptation de la paie", lines: [
      { code: "PAIE-2 | confidentialité : modéré, intégrité : modéré, disponibilité : faible", note: "La note la plus haute décide : c’est la base modérée qui sert de départ, malgré une disponibilité faible." },
      { code: "AC-18 Accès sans fil : hors périmètre | aucune interface radio, vérifié le 2026-11-04", note: "Du scoping. La raison est un fait vérifiable, avec une date. Si l’on ajoute du Wi-Fi, le contrôle revient." },
      { code: "AC-7 Échecs de connexion : 5 essais en 15 minutes, blocage 30 minutes", note: "Un paramètre. Le NIST laisse ces valeurs à l’organisation : les fixer fait partie du tailoring." },
      { code: "AC-5 Séparation des tâches : compensé | revue externe mensuelle des virements", note: "Équipe trop petite pour séparer. La mesure de remplacement vise le même risque : la fraude interne." },
      { code: "AU-10 Non-répudiation : ajouté | validation des virements", note: "La base ne demande ce contrôle qu’au niveau élevé. La mission le justifie ici : adapter peut aussi vouloir dire renforcer." },
      { code: "Approuvé : directrice générale, 2026-11-12 | prochaine revue : 2027-11", note: "Celle qui porte le risque signe les écarts. L’équipe technique les propose." },
    ] },
    further: [
      { name: "NIST SP 800-53B", url: "https://csrc.nist.gov/pubs/sp/800/53/b/upd1/final", why: "Les trois bases, et un chapitre entier sur la façon de les adapter." },
      { name: "NIST SP 800-37 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/37/r2/final", why: "Où se place cette étape dans la gestion du risque d’un système." },
      { name: "CISA, Cross-Sector Cybersecurity Performance Goals", url: "https://www.cisa.gov/cross-sector-cybersecurity-performance-goals", why: "Une base courte et volontaire, pour les petites équipes qui ne savent pas par où commencer. En anglais." },
    ],
  },

  ...DETAILS_END,
};
