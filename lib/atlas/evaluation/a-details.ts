import type { Details } from "../types";

/** Domain 6, "Allons dans les détails". Rooms: programme, essais, relecture. */

const HIPAA_308 = { name: "HIPAA, 45 CFR 164.308 (en anglais)", url: "https://www.law.cornell.edu/cfr/text/45/164.308" };
const NIST_53A = { name: "NIST SP 800-53A Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/a/r5/final" };
const NIST_115 = { name: "NIST SP 800-115", url: "https://csrc.nist.gov/pubs/sp/800/115/final" };
const ATTACK = { name: "MITRE ATT&CK", url: "https://attack.mitre.org/" };
const CCCS_LOGS = { name: "Centre canadien pour la cybersécurité, journalisation (ITSAP.80.085)", url: "https://www.cyber.gc.ca/fr/orientation/journalisation-surveillance-securite-reseau-itsap80085" };
const SSDF = { name: "NIST SP 800-218 (SSDF)", url: "https://csrc.nist.gov/pubs/sp/800/218/final" };

export const DETAILS: Record<string, Details> = {
  "strategie-evaluation": {
    points: [
      { title: "Trois méthodes, une même fiche", text: "Le NIST (SP 800-53A) range tout contrôle sous trois verbes. Examiner : lire un document, un réglage, une liste. Interroger : demander à ceux qui font. Tester : faire fonctionner et observer. Chacune se règle en profondeur (jusqu’où l’on creuse) et en couverture (combien d’objets). Plus on monte, plus la confiance augmente, et le coût aussi." },
      { title: "Le mot « test » n’a pas partout le même rang", text: "Pour le NIST, l’évaluation est l’ensemble, et le test une de ses trois méthodes. Le langage courant met souvent les trois mots côte à côte. À l’examen, repérez l’indice : regard indépendant, critères et rapport destiné à d’autres désignent l’audit. Un résultat réussi ou échoué désigne le test." },
      { title: "Des rythmes imposés", text: "PCI DSS 4.0.1, un contrat, demande des scans internes et externes au moins tous les trois mois, et un test d’intrusion au moins tous les douze mois. Les deux se refont après un changement important. HIPAA demande une évaluation périodique, sans donner de chiffre. À New York, le NYDFS impose aux assureurs sous licence un test d’intrusion au moins une fois par an." },
      { title: "L’indépendance a des degrés", text: "Un collègue d’une autre équipe est déjà plus neutre que l’auteur. L’audit interne gagne à rendre compte au comité d’audit ou au conseil, pas au directeur informatique qu’il contrôle. Un cabinet externe reste payé par son client : on change d’équipe de temps en temps, et l’on déclare les liens d’intérêt." },
      { title: "Un échantillon ne dit pas tout", text: "Si 10 % des dossiers d’une grande population sont en défaut, en tirer 25 au hasard laisse encore environ 7 % de chances de n’en voir aucun (0,9 puissance 25). On tire donc au sort, on note la taille et la méthode. On n’écrit pas « tout est conforme », mais « aucun écart sur 25 »." },
      { title: "Tester une fois, servir plusieurs fois", text: "Une même preuve peut répondre à l’ISO 27001, à un client et à une politique interne. On dresse une table des exigences et des contrôles, puis on collecte une seule fois. Cela évite de demander quatre fois la même capture à Paul, et fait voir les exigences que personne ne vérifie." },
    ],
    specimen: { title: "Une fiche de contrôle, du but à la conclusion", lines: [
      { code: "OBJECTIF    compte fermé dans les 24 h suivant un départ", note: "Le critère, mesurable, fixé avant de regarder. Sans lui, chacun jugerait à sa façon." },
      { code: "EXAMINER    procédure v3, registre des 112 départs, liste des comptes", note: "Méthode 1. On lit ce qui est écrit, et l’on connaît la taille de la population : 112." },
      { code: "INTERROGER  Mariam, puis deux responsables d'équipe", note: "Méthode 2. On compare ce qui est écrit à ce que les gens disent faire." },
      { code: "TESTER      25 départs tirés au sort, heure de départ contre fermeture", note: "Méthode 3. On vérifie des faits. Le tirage au sort évite de ne voir que les bons exemples." },
      { code: "CONSTAT     23 dans le délai, 2 fermés après 3 et 9 jours", note: "Des nombres, sans adjectif. 23 sur 25 font 92 %, pour cet échantillon." },
      { code: "RÉSULTAT    autre que satisfait (other than satisfied)", note: "Le NIST ne connaît que deux résultats : satisfait, ou autre que satisfait. Le détail va dans le constat." },
      { code: "ÉVALUATEUR  Samuel, sans rôle dans la gestion des comptes", note: "L’indépendance s’écrit. Le lecteur sait pourquoi il peut croire cette fiche." },
    ] },
    further: [
      { ...HIPAA_308, why: "Le point (a)(8) : une évaluation périodique, technique et non technique, refaite quand l’environnement change." },
      { ...NIST_53A, why: "Examiner, interroger, tester : une procédure prête pour chaque contrôle du catalogue 800-53." },
      { ...NIST_115, why: "Bâtir une politique d’évaluation technique, choisir les méthodes, organiser les rôles." },
    ],
  },
  "perimetre-test": {
    points: [
      { title: "Des règles publiques, à relire chaque fois", text: "Fin 2026, AWS laisse tester ses propres ressources sans accord préalable pour une liste de services. La saturation relève d’une procédure à part, et un essai avec serveur de commande (C2) demande un accord. Microsoft Azure n’exige plus de prévenir, mais impose ses règles d’engagement et interdit le déni de service. Ces textes changent." },
      { title: "En SaaS, vous ne testez presque rien vous-même", text: "L’application appartient à l’éditeur. Vous vérifiez vos réglages, vos comptes et vos partages. Pour le reste, vous demandez un rapport : SOC 2, résumé de test d’intrusion, certificat ISO 27001 avec son périmètre. Un essai direct demande l’accord écrit de l’éditeur, à négocier avant la signature." },
      { title: "Une adresse IP est une mauvaise frontière", text: "Dans le cloud, une adresse libérée peut passer à un autre client entre la signature et le test. On délimite par compte, abonnement ou projet, et par nom de service. Les adresses sont relevées à nouveau le jour même. Une plage reprise d’un vieux tableau envoie l’essai chez un inconnu." },
      { title: "Hybride : la passerelle avant tout", text: "Annuaire synchronisé, lien privé, comptes d’administration valables des deux côtés : un intrus traverse par là. Deux tests séparés, un par équipe, laissent ce passage sans propriétaire. Le périmètre doit nommer le lien et suivre au moins un scénario qui part d’un côté et finit de l’autre." },
      { title: "Production ou copie ?", text: "La copie permet de casser sans gêner, mais elle ment dès que ses réglages diffèrent. La production dit vrai, avec un risque réel pour les adhérents. Un choix fréquent : l’essai poussé sur une copie fidèle, puis des vérifications douces en production. Une copie remplie de vraies données de santé se protège autant que l’original." },
      { title: "Ce que l’exclusion coûte", text: "Écarter un vieux serveur « parce qu’il est fragile » est parfois raisonnable. C’est aussi le premier endroit où un intrus ira. L’exclusion porte donc un motif, un responsable et une autre mesure : revue de configuration, isolement, surveillance. Le rapport répète la liste, sinon « rien trouvé » trompe la direction." },
    ],
    specimen: { title: "Une fiche de périmètre", lines: [
      { code: "DEDANS       portail.tamarin.example ; 203.0.113.16/29 ; compte cloud « prod-portail »", note: "Un nom, une plage de huit adresses (.16 à .23) et un compte cloud. Trois façons de dire la même frontière, pour les recouper." },
      { code: "DEHORS       203.0.113.20 : machine du partenaire, pas d'accord écrit", note: "L’adresse est dans la plage, mais la machine n’est pas à nous. L’exception se note avec sa raison." },
      { code: "INTERDIT     saturation, ingénierie sociale, lecture de dossiers réels", note: "Des méthodes, pas des cibles. Une méthode qui n’est pas citée se demande avant de l’utiliser." },
      { code: "COMPTES      adherent-essai-1, adherent-essai-2, agent-essai-1", note: "Trois comptes fictifs. Deux adhérents, pour vérifier que l’un ne voit pas les données de l’autre." },
      { code: "FENÊTRE      du 11 au 22/01/2027, 20:00-06:00 America/New_York", note: "Des dates, des heures et un fuseau. Hors de cette fenêtre, une attaque observée est une vraie attaque." },
      { code: "ORIGINE      198.51.100.40, 198.51.100.41", note: "Les adresses des testeurs. La veille peut ainsi distinguer l’essai d’un inconnu qui agirait la même nuit." },
      { code: "FOURNISSEUR  règles d'essai relues le 04/01/2027, captures jointes", note: "La date compte : les règles peuvent changer entre deux tests." },
      { code: "ARRÊT        Samuel, 24 h/24, mot convenu : « rideau »", note: "Un seul contact et un mot clair pour suspendre. Le mot évite qu’un inconnu se fasse passer pour lui." },
    ] },
    further: [
      { name: "AWS, politique de test d’intrusion", url: "https://aws.amazon.com/security/penetration-testing/", why: "Les services permis, ce qui est interdit, et la demande à faire pour une simulation." },
      { name: "Microsoft, test d’intrusion sur Azure", url: "https://learn.microsoft.com/en-us/azure/security/fundamentals/pen-testing", why: "Qui peut tester, avec quel accord écrit, et le lien vers les règles d’engagement." },
      { name: "Centre canadien pour la cybersécurité, clauses pour l’infonuagique (ITSM.50.104)", url: "https://www.cyber.gc.ca/fr/orientation/clauses-contractuelles-recommandees-matiere-cybersecurite-pour-services-infonuagiques-itsm50104", why: "En français : ce qu’il faut écrire au contrat avec un fournisseur de cloud, avant de vouloir le tester." },
    ],
  },
  "analyse-vulnerabilites": {
    points: [
      { title: "Quatre groupes dans CVSS 4.0", text: "Base : ce qui ne change pas, dont l’effet sur le système touché (VC, VI, VA) et sur ceux qui en dépendent (SC, SI, SA). Menace : l’exploitation observée (E). Environnement : votre contexte. Supplémentaire : des informations sans effet sur la note. Le sigle dit ce qui est compté : CVSS-B, CVSS-BT, CVSS-BE, CVSS-BTE." },
      { title: "Une note de base suppose le pire", text: "Sans valeur pour E, le calcul fait comme si la faille était attaquée. L’éditeur donne la note de base ; c’est à vous d’ajouter menace et environnement. Exemple publié par le FIRST : une faille notée 7,7 descend à 5,2 dès que l’on indique qu’aucune exploitation n’est connue. Faible jusqu’à 3,9, moyen dès 4, élevé dès 7, critique dès 9." },
      { title: "Les notes ne viennent plus toutes du NIST", text: "Depuis le 15 avril 2026, la base NVD complète en priorité les failles déjà exploitées, les logiciels de l’administration fédérale américaine et les logiciels jugés critiques. Les autres sont enregistrées sans enrichissement immédiat. En général, la note est celle de l’organisme qui a publié la CVE : regardez la source." },
      { title: "SCAP, une famille", text: "XCCDF décrit une liste de règles, OVAL la façon de tester l’état d’un système, OCIL les questions posées à un humain. CPE nomme un produit, CCE un réglage, CVE une faille, CVSS sa gravité. La version 1.4 est finale depuis juin 2026 et préfère CVSS 4.0. Beaucoup d’outils et de contenus en sont encore à la 1.3." },
      { title: "Le compte du scanner est une cible", text: "Un compte qui se connecte partout ouvre tout s’il est volé. On lui donne les droits de lecture utiles, un coffre pour son secret, une rotation, et une origine unique : l’adresse du scanner. Un agent installé sur la machine évite ce compte, mais ajoute un logiciel privilégié de plus." },
      { title: "Un scan peut faire tomber", text: "Une vieille imprimante, un automate ou un appareil médical peut se bloquer sur une demande inattendue. Pour ces réseaux, on préfère l’écoute passive, l’inventaire et la revue de configuration. Ailleurs, on règle le débit, on évite les contrôles dits dangereux, et l’on prévient la veille : un scan ressemble à une attaque." },
    ],
    specimen: { title: "Un constat, de l’alerte à la décision", lines: [
      { code: "10.0.4.12  tcp/22  OpenSSH, version annoncée jugée vulnérable", note: "La cible, le port, et surtout la méthode : l’outil a lu la version que le service annonce." },
      { code: "Réf. CVE-AAAA-NNNNN (exemple)   QoD 30 %", note: "OpenVAS donne une qualité de détection (QoD). 30 % : bannière peu fiable. Par défaut, il ne montre que les résultats à 70 % ou plus." },
      { code: "CVSS-B  7.7  AV:N/AC:L/AT:P/PR:N/UI:P/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N", note: "La base : par le réseau, sans compte, mais avec une condition préalable (AT:P) et une action passive de l’utilisateur (UI:P)." },
      { code: "CVSS-BT 5.2  .../E:U", note: "Même faille, menace ajoutée : ni attaque ni code d’exploitation connus (E:U). La gravité passe d’élevée à moyenne." },
      { code: "rpm -q --changelog openssh-server | grep CVE-AAAA-NNNNN", note: "Vérification sur la machine : le journal du paquet cite-t-il la correction de cette CVE ?" },
      { code: "- backport fix for CVE-AAAA-NNNNN (exemple)", note: "Oui. Le distributeur a reporté la correction sans changer de version principale. L’alerte venait du numéro affiché." },
      { code: "Décision : faux positif, preuve jointe, à revoir le 30/06/2027", note: "On écarte avec une preuve et une date de relecture, pas avec un clic." },
    ] },
    further: [
      { name: "FIRST, spécification CVSS 4.0", url: "https://www.first.org/cvss/v4.0/specification-document", why: "Chaque lettre du vecteur, et ce que la note ne mesure pas." },
      { name: "NIST, SCAP 1.4", url: "https://csrc.nist.gov/projects/security-content-automation-protocol/scap-releases/scap-1-4", why: "La liste des composants de la version en vigueur, avec leurs numéros." },
      { name: "Centre canadien pour la cybersécurité, alertes et avis", url: "https://www.cyber.gc.ca/fr/alertes-avis", why: "En français, pour savoir ce qui est attaqué ou corrigé en ce moment." },
    ],
  },
  "test-intrusion": {
    points: [
      { title: "Quatre phases, dont deux en boucle", text: "Le NIST (SP 800-115) compte planification, découverte, attaque et rapport. Chaque accès obtenu montre de nouvelles cibles : on revient de l’attaque à la découverte. D’autres méthodes découpent en cinq, six ou sept étapes. L’examen teste l’ordre : autorisation d’abord, collecte avant scan, scan avant exploitation, rapport à la fin." },
      { title: "Ce que dit la loi", text: "Aux États-Unis, le CFAA (18 USC 1030) vise l’accès à un ordinateur sans autorisation, ou au-delà de l’autorisation reçue. Au Canada, l’article 342.1 du Code criminel punit l’utilisation non autorisée d’un ordinateur. Dans les deux cas, tout repose sur l’accord écrit. Il vient de quelqu’un qui a pouvoir sur ce système, et couvre ces gestes, à ces dates." },
      { title: "Qui sait quoi ?", text: "Essai annoncé (overt) : l’informatique est prévenue. Discret (covert) : seule la direction l’est. Aveugle (blind) : le testeur ne reçoit presque rien. Double aveugle (double blind) : la défense, elle, n’est pas prévenue non plus. Ce dernier mesure la réaction autant que les failles, et demande un contact capable d’arrêter le malentendu." },
      { title: "La preuve la plus petite possible", text: "Pour montrer qu’une base s’ouvre, un nombre de lignes ou un dossier fictif suffit. Copier de vraies données créerait la fuite que l’on veut éviter. Si le testeur tombe sur des données personnelles, ou sur les traces d’un vrai intrus, il s’arrête et prévient : ce n’est plus un test, c’est peut-être un incident." },
      { title: "Un rapport qui vaut cher", text: "Il décrit comment entrer. On le chiffre, on le donne à peu de gens, on fixe la date de destruction des captures chez le prestataire. Il contient une page pour la direction, puis chaque constat avec sa preuve, sa cause et sa correction. La liste des scans, sans analyse, n’est pas un rapport de test d’intrusion." },
      { title: "Choisir les testeurs", text: "Références, méthode écrite, assurance, clause de confidentialité, noms des personnes. S’ils risquent de voir des renseignements personnels, la Loi 25 du Québec donne le modèle (art. 18.3) : un contrat écrit, des mesures de protection, un usage limité au mandat, rien de gardé après, et une violation signalée sans délai. Changer d’équipe parfois apporte un regard neuf. Garder la même aide à comparer deux années." },
    ],
    specimen: { title: "Un constat dans le rapport", lines: [
      { code: "C-03  Gravité : élevée   Confirmé le 14/01/2027 à 22:41", note: "Un numéro et un horodatage. « Confirmé » : un humain l’a reproduit, ce n’est pas une ligne d’outil." },
      { code: "OÙ       portail.tamarin.example, page « mes factures »", note: "L’endroit exact, dans le périmètre signé." },
      { code: "FAIT     adherent-essai-1 ouvre une facture d'adherent-essai-2", note: "Ce qui s’est passé, en une phrase que la direction comprend." },
      { code: "PREUVE   requête 7f3a-22, capture 3, comptes fictifs seulement", note: "De quoi retrouver la trace dans les journaux. Aucun dossier réel n’a été lu." },
      { code: "CAUSE    le serveur vérifie la connexion, pas le propriétaire du document", note: "La cause est un contrôle manquant. Corriger cette seule page laisserait les autres ouvertes." },
      { code: "ACTION   vérifier le propriétaire à chaque demande ; Lina ; 31/01/2027", note: "Une correction, un nom, une date. Le testeur propose, le client décide." },
      { code: "MÉNAGE   3 comptes d'essai et 1 fichier retirés le 22/01, vérifié par Paul", note: "Ce que le test a laissé derrière lui a disparu, et quelqu’un d’autre l’a constaté." },
      { code: "CONTRE-TEST  05/02/2027 : accès impossible, 12 pages voisines vérifiées", note: "On refait l’essai, puis on cherche la même faiblesse à côté. Le constat peut se fermer." },
    ] },
    further: [
      { ...NIST_115, why: "Les phases, la logistique, et un modèle de règles d’engagement en annexe B." },
      { name: "Québec, Loi sur le secteur privé (P-39.1)", url: "https://www.legisquebec.gouv.qc.ca/fr/document/lc/p-39.1", why: "L’article 18.3 : ce que doit contenir le contrat d’un prestataire qui voit des renseignements personnels." },
      { name: "CFAA, 18 USC 1030 (en anglais)", url: "https://www.law.cornell.edu/uscode/text/18/1030", why: "Le texte fédéral : « sans autorisation » et « au-delà de l’autorisation ». Tout l’intérêt de l’accord écrit est là." },
    ],
  },
  "equipes-couleurs": {
    points: [
      { title: "ATT&CK, une carte qui bouge", text: "La matrice Enterprise de la version 20 (octobre 2026) compte 15 tactiques et 227 techniques. Une tactique est un but : accéder aux identifiants. Une technique est un moyen. En avril 2026, « Defense Evasion » a été coupée en deux : Stealth (se cacher) et Defense Impairment (abîmer la défense). Notez la version dans vos rapports." },
      { title: "Un exercice de grande taille, guidé par la menace", text: "On part d’un renseignement sur la menace propre à l’organisation : qui l’attaquerait, et comment. L’équipe rouge reprend ces façons de faire, pendant des semaines, sur des systèmes en production. Ensuite les équipes rejouent l’histoire, puis travaillent en violet. Une petite équipe de contrôle suit le tout. Au Canada, le BSIF a publié un cadre de ce type pour les institutions financières : I-CRT." },
      { title: "Et si c’était une vraie attaque ?", text: "Pendant l’exercice, un vrai intrus peut passer. L’équipe rouge tient un journal précis : heure, machine, compte, empreinte des fichiers. La veille signale un fait, l’équipe blanche répond « c’est nous » ou « ce n’est pas nous ». Cette vérification s’appelle deconfliction. Elle doit répondre en quelques minutes." },
      { title: "Partir de l’intérieur", text: "Dans un essai « assumed breach », on donne d’emblée à l’équipe rouge un poste ou un compte ordinaire. Quelqu’un finira bien par ouvrir une pièce jointe : autant consacrer le budget à la suite. On mesure alors ce que le réseau, les droits et la veille arrêtent." },
      { title: "Compter ce qui sert", text: "Temps entre un geste et sa détection. Temps jusqu’à l’isolement. Part des gestes vus, et part de ceux qui n’ont laissé aucune trace. Au second exercice, on compare. Le nombre de failles trouvées mesure mal un exercice rouge : ce n’est pas son but." },
      { title: "Quatre pièges d’organisation", text: "Une équipe rouge interne qui cherche à humilier. Une veille prévenue par un couloir bavard. Un rapport sans séance commune. Des limites floues, puis une production à l’arrêt. L’équipe blanche existe pour ces quatre-là : elle protège l’activité, les personnes et l’honnêteté du résultat." },
    ],
    specimen: { title: "Une ligne d’exercice violet, du geste à l’alerte", lines: [
      { code: "GESTE    T1110.003 Password Spraying   TACTIQUE  TA0006 Credential Access", note: "Peu de mots de passe, essayés sur beaucoup de comptes. Le numéro évite les malentendus entre les équipes." },
      { code: "ROUGE    10:20 à 10:35, 40 comptes fictifs, un essai chacun, depuis 10.0.9.5", note: "Un essai par compte : aucun ne se verrouille. L’heure et l’adresse permettront de retrouver les traces." },
      { code: "TRACE    40 échecs présents dans le journal de l'annuaire", note: "L’information existait. Le journal est donc bien activé et bien envoyé." },
      { code: "ALERTE   aucune : le seuil est de 5 échecs pour un même compte", note: "La règle regarde chaque compte séparément. Aucun n’a dépassé 1. L’angle est mauvais, pas la donnée." },
      { code: "RÉGLAGE  une même adresse échoue sur plus de 15 comptes en 10 minutes", note: "On change d’angle : on compte les comptes par adresse. Le seuil se choisit d’après l’activité normale." },
      { code: "REJEU    début 11:10, alerte à 11:17", note: "Au rythme de 40 essais en 15 minutes, le seizième compte arrive après six minutes environ. L’alerte suit." },
      { code: "RESTE    essai réparti sur 20 adresses : non vu, à traiter avant le 15/02", note: "Deux comptes par adresse : la nouvelle règle ne suffit pas. On l’écrit au lieu de crier victoire." },
    ] },
    further: [
      { ...ATTACK, why: "Tactiques, techniques et, pour chacune, des pistes de détection. La source commune aux deux équipes." },
      { ...NIST_115, why: "Essai annoncé ou discret, rôles, règles d’engagement : les bases à fixer avant un exercice rouge." },
      { name: "CISA, kits d’exercice sur table (en anglais)", url: "https://www.cisa.gov/resources-tools/services/cisa-tabletop-exercise-packages", why: "Le côté décision : des scénarios gratuits, avec de quoi animer, observer et tirer un bilan." },
    ],
  },
  "attack-red-team": {
    points: [
      { title: "Du but au geste, quatre étages", text: "Tactique : accéder aux identifiants (TA0006). Technique : extraire les secrets du système (T1003, OS Credential Dumping). Sous-technique : les lire dans la mémoire du service LSASS (T1003.001). Procédure : l’outil, le compte et l’heure observés chez vous. Une règle de détection vise un geste précis, donc les étages du bas." },
      { title: "Une technique peut servir plusieurs buts", text: "Un compte valide (T1078, Valid Accounts) figure dans quatre tactiques : Initial Access, Persistence, Privilege Escalation et Stealth. Le même compte permet d’entrer, de rester, d’obtenir des droits et de passer pour normal. Classez selon le but du moment, et notez-le dans le rapport." },
      { title: "ATT&CK et la kill chain se complètent", text: "La kill chain de Lockheed Martin raconte sept phases dans l’ordre : utile pour expliquer où l’on a coupé l’attaque. ATT&CK détaille les gestes, sans ordre imposé, surtout ce qui se passe après l’entrée. MITRE présente les deux comme complémentaires. L’examen peut citer l’une ou l’autre." },
      { title: "Imiter quelqu’un, ou jouer un intrus plausible", text: "Émuler (adversary emulation), c’est reprendre les gestes connus d’un groupe précis, d’après des rapports publiés. Simuler, c’est jouer un adversaire vraisemblable sans en copier un. Le premier répond à « tiendrions-nous contre ce groupe ? », le second à « que verrait notre veille ? »." },
      { title: "Pourquoi le poste appelle, et non l’inverse", text: "Le pare-feu bloque les connexions qui arrivent, et laisse souvent sortir le web. Le programme prend donc l’initiative : il appelle le serveur C2 à intervalles, avec un peu de hasard pour ne pas paraître régulier. Une règle de sortie par défaut fermée, un proxy et les journaux DNS sont les meilleurs témoins." },
      { title: "Ce que l’équipe rouge ne fait pas", text: "Elle ne copie pas de vrais dossiers, ne chiffre pas la production, ne laisse pas d’accès derrière elle. Elle utilise des fichiers témoins, note chaque outil déposé et le retire. L’équipe blanche connaît l’heure et l’adresse de chaque geste : elle peut dire aussitôt si une alerte vient de l’exercice." },
    ],
    specimen: { title: "Extrait du journal d’une équipe rouge, relu avec la veille", lines: [
      { code: "09:02  poste-awa     TA0001  T1566 Phishing                VU", note: "Awa a signalé le courriel. Onze copies auraient pu être retirées aussitôt." },
      { code: "09:05  poste-awa     TA0002  T1204 User Execution          NON VU", note: "Le programme a démarré sans alerte : l’agent du poste n’avait pas la bonne règle." },
      { code: "09:06  poste-awa     TA0011  T1071 Application Layer Protocol  NON VU", note: "Un appel par minute, noté dans les journaux du proxy. Personne ne les lisait." },
      { code: "10:41  poste-awa     TA0006  T1003.001 LSASS Memory        VU", note: "L’alerte a sonné, puis elle a attendu quarante minutes dans la file." },
      { code: "11:20  poste-paul    TA0008  T1021 Remote Services         NON VU", note: "Une session ouverte de poste à poste. Le réseau la permettait, rien ne la signalait." },
      { code: "14:10  srv-fichiers  TA0010  T1041 Exfiltration Over C2 Channel  VU", note: "Le volume a surpris. Trop tard : le dossier fictif était sorti." },
      { code: "14:30  srv-fichiers  TA0040  T1486 1 fichier témoin        NON VU", note: "Un seul fichier, créé pour l’essai. Une règle sur le nombre de fichiers ne pouvait pas sonner." },
    ] },
    further: [
      { name: "MITRE ATT&CK, les tactiques", url: "https://attack.mitre.org/tactics/enterprise/", why: "La liste à jour des quinze tactiques, chacune résumée par ce que cherche l’adversaire." },
      { name: "Bibliothèque de plans d’émulation (MITRE CTID)", url: "https://github.com/center-for-threat-informed-defense/adversary_emulation_library", why: "Des opérations complètes inspirées de groupes réels, étape par étape. À réserver à un laboratoire autorisé." },
      { name: "CISA, bien rattacher un geste à ATT&CK", url: "https://www.cisa.gov/news-events/news/best-practices-mitre-attckr-mapping", why: "Le guide américain : partir du geste observé, trouver le but, puis la technique, et éviter les erreurs courantes." },
    ],
  },
  "simulation-attaque": {
    points: [
      { title: "Ce que l’outil fait vraiment", text: "Un petit programme, l’agent, tourne sur quelques machines représentatives. Il exécute un geste inoffensif qui laisse les mêmes traces qu’une technique d’attaque. D’autres outils envoient un échange simulé entre deux de leurs propres agents, à travers le pare-feu. Le but est d’éprouver les défenses placées sur la route, sans abîmer un vrai système." },
      { title: "Une technique, mille façons", text: "Cocher une technique d’ATT&CK veut dire « une variante a été détectée ». La même technique peut se faire autrement et passer. Une carte toute verte montre donc les cases essayées. On note la variante, la machine et la date, et l’on ajoute de nouvelles variantes au fil des mois." },
      { title: "Le faux succès de l’exception", text: "Pour éviter le bruit, quelqu’un ajoute l’agent à la liste des programmes de confiance. Désormais l’antivirus ne le regarde plus, et l’essai ne mesure plus rien. À l’inverse, une règle qui reconnaît l’outil lui-même donne un beau score sans protéger de personne. On détecte le geste, pas la marque de l’outil." },
      { title: "Où le lancer", text: "En production, parce que c’est là que les vrais réglages se trouvent. Avec prudence : pas de compte verrouillé, pas de système vital au début, une étiquette pour que la veille reconnaisse l’essai après coup. Et un accord écrit, comme pour tout essai. Les hébergeurs ont aussi leurs règles." },
      { title: "La place parmi les autres", text: "Scan : quelles faiblesses connues ? Simulation : mes défenses réagissent-elles à des gestes connus ? Test d’intrusion : jusqu’où irait une personne habile ? Équipe rouge : la maison voit-elle, et réagit-elle ? Les questions diffèrent, et les rythmes aussi : du quotidien à l’annuel." },
      { title: "Mesurer sans se tromper", text: "Séparez les colonnes : empêché, alerté, noté, invisible. Un geste empêché peut n’avoir donné aucune alerte, et la veille ignore qu’un intrus insiste. Suivez le temps jusqu’à l’alerte et les reculs après un changement. Le total « bloqué » seul cache les deux informations." },
    ],
    specimen: { title: "Le rapport du matin : cinq gestes, un seul poste", lines: [
      { code: "T1566.001  pièce jointe inoffensive     EMPÊCHÉ  journal oui  alerte oui", note: "Spearphishing Attachment. Le filtre du courriel l’a arrêtée, et la veille l’a su." },
      { code: "T1003.001  lecture simulée de LSASS     EMPÊCHÉ  journal oui  alerte non", note: "Le geste a échoué, mais personne n’a été prévenu. Un intrus aurait pu essayer autre chose en silence." },
      { code: "T1136.001  compte local créé            RÉUSSI   journal oui  alerte en 6 min", note: "Create Account: Local Account. Non bloqué, et c’est normal pour un administrateur. L’alerte est la bonne réponse." },
      { code: "T1053.005  tâche planifiée              RÉUSSI   journal oui  alerte non", note: "Scheduled Task. La trace existe, aucune règle ne la lit. C’est la correction la moins chère de la liste." },
      { code: "T1048      envoi vers un serveur témoin RÉUSSI   journal non  alerte non", note: "Exfiltration Over Alternative Protocol. Rien nulle part : il faut d’abord produire un journal, puis une règle." },
      { code: "BILAN  2 empêchés, 2 alertes, 4 traces, 1 invisible, sur 5 gestes", note: "Quatre chiffres au lieu d’un. « 40 % bloqués » n’aurait pas dit où agir." },
    ] },
    further: [
      { name: "Apache Caldera (créé par MITRE)", url: "https://caldera.apache.org/", why: "Une plateforme libre qui enchaîne des techniques d’ATT&CK de façon automatique, à réserver à un laboratoire autorisé." },
      { name: "Atomic Red Team", url: "https://www.atomicredteam.io/", why: "Une bibliothèque libre de petits essais, un par technique, avec leur nettoyage." },
      { ...CCCS_LOGS, why: "Un geste invisible commence souvent par un journal absent : quoi enregistrer, et quoi surveiller." },
    ],
  },
  "revue-journaux": {
    points: [
      { title: "L’heure, avec ses détails", text: "Une bonne date porte le jour, l’heure, la seconde et l’écart au temps universel : 02:14:40-05:00, l’heure de l’Est en hiver. En été, l’écart passe à −04:00. Gardez des horloges d’accord à la seconde près. La RFC 8633 conseille au moins quatre sources NTP : avec moins, il est difficile de repérer celle qui ment." },
      { title: "L’heure s’attaque aussi", text: "NTP a longtemps circulé sans preuve d’origine. Décaler une horloge brouille l’enquête, fait refuser des certificats valides et gêne Kerberos, qui tolère cinq minutes par défaut. On sert l’heure depuis l’intérieur, on filtre NTP vers le dehors. NTS (RFC 8915) ajoute une authentification fondée sur TLS." },
      { title: "Des journaux que l’on peut croire", text: "Envoi immédiat vers un collecteur séparé. Droits d’ajout sans droit d’effacement, ou support non réinscriptible. Empreintes enchaînées : chaque bloc contient celle du précédent, si bien qu’un retrait casse la suite. Et l’accès en lecture est limité et noté, car un journal contient des données personnelles." },
      { title: "Seuil et échantillon", text: "Le seuil (clipping level) ignore les petites erreurs jusqu’à un certain nombre : trois mots de passe ratés ne valent pas une enquête. Un intrus patient reste dessous. L’échantillon complète : quelques lignes tirées au hasard, même sans alerte. Un tirage choisi par l’administrateur n’en est pas un." },
      { title: "Combien de temps garder", text: "Aucune durée ne vaut pour tous : elle vient de la politique, de la loi du secteur et des contrats. Attention à HIPAA : ses six ans visent la documentation de sécurité, pas les journaux eux-mêmes. Avant tout, la durée doit dépasser le temps qu’il vous faut pour découvrir une intrusion, sinon la première page de l’histoire aura disparu." },
      { title: "La revue laisse sa propre trace", text: "Qui a relu, quand, quelle période, quels journaux, quelles questions, quelle suite. Sans ce compte rendu, l’auditeur ne peut pas voir que le contrôle existe. « Rien à signaler » cinquante-deux semaines de suite est aussi un signal : cherche-t-on au bon endroit ?" },
    ],
    specimen: { title: "Une nuit sur srv4 (Linux)", lines: [
      { code: "2026-12-21T02:11:08-05:00 srv4 sshd[4121]: Failed password for mariam from 203.0.113.77 port 51514 ssh2", note: "Une connexion à distance manquée. Une seule n’a rien d’étrange. L’heure et l’adresse, si." },
      { code: "2026-12-21T02:12:20-05:00 srv4 sshd[4121]: Accepted password for mariam from 203.0.113.77 port 51514 ssh2", note: "Même processus, même port : la même connexion finit par réussir. À rapprocher des habitudes de Mariam." },
      { code: "2026-12-21T02:14:40-05:00 srv4 sudo[4188]:   mariam : TTY=pts/0 ; PWD=/home/mariam ; USER=root ; COMMAND=/usr/sbin/useradd svc-sav", note: "sudo note qui a demandé, et la commande exacte lancée au nom de root. C’est ce qui relie le geste à une personne." },
      { code: "2026-12-21T02:14:40-05:00 srv4 useradd[4190]: new user: name=svc-sav, UID=1007, GID=1007, home=/home/svc-sav, shell=/bin/bash, from=/dev/pts/0", note: "Un compte au nom de service, mais avec un interpréteur de commandes. On cherche le ticket correspondant." },
      { code: "collecteur : srv4, dernier message 02:16:02, message suivant 06:30:11", note: "Quatre heures de silence. Panne, ou journal arrêté exprès ? Un collecteur doit alerter quand une machine se tait." },
      { code: "chronyc tracking | grep 'System time'", note: "Avant de conclure sur l’ordre des faits, on vérifie l’horloge de la machine." },
      { code: "System time     : 0.000021304 seconds fast of NTP time", note: "Elle avance d’environ 21 millionièmes de seconde, au moment où l’on regarde. Même contrôle sur les autres serveurs, puis on peut comparer leurs heures." },
    ] },
    further: [
      { ...CCCS_LOGS, why: "En français et en quelques pages : pourquoi journaliser, quoi surveiller, et comment s’en servir pour détecter." },
      { ...HIPAA_308, why: "Le point (a)(1)(ii)(D) : relire régulièrement les journaux d’audit, les rapports d’accès et le suivi des incidents." },
      { name: "NIST SP 800-92", url: "https://csrc.nist.gov/pubs/sp/800/92/final", why: "Le guide de référence sur la gestion des journaux : rôles, infrastructure, analyse." },
    ],
  },
  "transactions-synthetiques": {
    points: [
      { title: "Combien de temps avant de le savoir ?", text: "Un essai toutes les cinq minutes laisse passer jusqu’à cinq minutes avant de voir la panne. Si l’on attend un second échec pour confirmer, comptez jusqu’à dix. Une coupure plus courte que l’intervalle peut rester invisible. L’intervalle se choisit donc à partir de l’arrêt que l’on a promis de ne pas dépasser." },
      { title: "Depuis où regarde le robot ?", text: "Placé dans la salle des serveurs, il ne voit ni une panne de l’opérateur ni une erreur de DNS. On le place dehors, à plusieurs endroits. Une règle courante : alerter quand deux lieux sur trois échouent. Un seul en échec signale plutôt un souci local." },
      { title: "La moyenne ment, le percentile parle", text: "Neuf pages en une seconde et une en vingt et une : moyenne de trois secondes, que personne n’a vécue. On suit la valeur que 75 % ou 95 % des visites respectent. Google juge bonne une page dont, au 75e percentile, l’affichage principal (LCP) prend 2,5 s au plus, la réaction (INP) 200 ms, le décalage (CLS) 0,1." },
      { title: "Le compte du robot est un vrai compte", text: "Droits réduits au parcours, données fictives, mot de passe au coffre, origine limitée. On ne coupe pas la double authentification pour tout le monde parce que le robot ne sait pas la passer : on lui prévoit une clé à lui. Ses visites sont marquées, sinon elles gonflent les statistiques." },
      { title: "RUM : utile, et à encadrer", text: "Un script dans la page envoie des temps d’affichage, des erreurs, un type d’appareil. Il peut aussi envoyer trop : adresse complète, texte saisi, enregistrement d’écran. Sur le portail d’un assureur santé, ces traces peuvent révéler un soin. On retire ce qui ne sert pas, on informe les visiteurs, et le fournisseur de l’outil signe un contrat." },
      { title: "« Benchmark », deux sens", text: "Performance : un point de référence, mesuré dans des conditions fixes, pour comparer deux versions ou deux produits. Configuration : les CIS Benchmarks sont des listes de réglages recommandés, système par système. Le programme de l’examen range les benchmarks à côté des transactions synthétiques : lisez le contexte de la question." },
    ],
    specimen: { title: "Trois heures du matin, puis dix-huit heures (heure de l’Est)", lines: [
      { code: "02:55:00-05:00 boston   connexion=ok  recherche=ok        total=1.9s", note: "L’état normal, qui sert de référence. Deux étapes, un résultat attendu à chacune." },
      { code: "03:00:00-05:00 boston   connexion=ok  recherche=http_503  total=0.4s", note: "La connexion marche, la recherche non. Une page d’accueil surveillée seule serait restée au vert. La réponse est rapide : c’est une erreur, pas une lenteur." },
      { code: "03:00:20-05:00 chicago  connexion=ok  recherche=http_503  total=0.4s", note: "Un deuxième endroit dit la même chose. Le problème n’est pas local à Boston." },
      { code: "03:00:20-05:00 ALERTE   recherche en échec, 2 lieux sur 3 -> Oumar", note: "La règle de confirmation est remplie. L’alerte nomme l’étape, donc l’équipe à réveiller." },
      { code: "de 03:00 à 04:00  RUM pages vues : 0", note: "Au même moment, le suivi des vrais utilisateurs ne dit rien : personne n’était là." },
      { code: "de 18:00 à 19:00  RUM p75 LCP : ordinateur 1.8s, mobile 4.3s", note: "Le soir, c’est l’inverse. Le robot, sur une bonne ligne, voit tout au vert. Les adhérents en mobile attendent : au-delà de 4 s, la valeur est jugée mauvaise." },
    ] },
    further: [
      { name: "web.dev, données de laboratoire et de terrain", url: "https://web.dev/articles/lab-and-field-data-differences", why: "Pourquoi un essai contrôlé et la mesure des vrais utilisateurs ne donnent pas le même chiffre." },
      { name: "Google SRE, surveiller des systèmes répartis", url: "https://sre.google/sre-book/monitoring-distributed-systems/", why: "Symptômes contre causes, et les quatre signaux à suivre en priorité." },
      { name: "NIST, Privacy Framework (en anglais)", url: "https://www.nist.gov/privacy-framework", why: "Une méthode pour repérer ce qu’une mesure sur les visiteurs révèle d’eux, et décider quoi garder." },
    ],
  },
  "revue-code": {
    points: [
      { title: "Des rôles, pour que cela marche", text: "Le modérateur conduit et reste neutre. Le lecteur dit le code à voix haute, avec ses mots : le malentendu s’entend. Le secrétaire note. Le testeur pense aux essais. L’auteur répond, sans défendre. Dans la version publiée par Michael Fagan chez IBM en 1976, quatre rôles suffisaient : modérateur, concepteur, programmeur, testeur." },
      { title: "Lire lentement", text: "Pour la séance, Fagan donnait environ 150 lignes de code par heure en 1976, puis 125 au plus en 1986, et deux heures d’affilée au maximum. Au-delà, l’attention tombe et l’on trouve moins. Si la préparation a été bâclée, le modérateur reporte la séance : la réunion ne sert pas à découvrir le code. Ce débit réserve la méthode aux morceaux critiques." },
      { title: "Quatre formes, de la plus stricte à la plus légère", text: "Inspection : rôles, critères d’entrée et de sortie, suivi. Présentation guidée (walkthrough) : l’auteur promène le groupe dans son code. Revue par les pairs : un collègue lit une modification et l’approuve. Programmation à deux : la relecture se fait pendant l’écriture. À l’examen, « formel » et « modérateur » désignent Fagan." },
      { title: "Statique et dynamique se manquent l’un l’autre", text: "L’analyse statique peut examiner toutes les lignes, même celles qui tournent rarement. Elle ignore les réglages réels et crie parfois pour rien. L’analyse dynamique voit le comportement véritable, mais seulement là où un essai passe. L’humain, lui, voit l’absence : un droit jamais vérifié, une erreur avalée en silence." },
      { title: "La revue quotidienne a ses failles", text: "Deux mille lignes approuvées en une minute, c’est une signature, pas une revue. Quelques règles : changements petits, auteur différent de l’approbateur, approbation annulée si le code change ensuite, pas de fusion si les essais échouent. Un code proposé par une IA suit le même chemin, et quelqu’un en répond." },
      { title: "Où regarder en premier", text: "L’entrée des données, la vérification des droits, la sortie vers une base ou un écran, la gestion des erreurs, les secrets, la cryptographie. On demande aussi ce que le changement retire : un contrôle supprimé attire moins l’œil qu’un ajout. Une courte liste, nourrie par vos propres incidents, vaut mieux qu’un catalogue." },
    ],
    specimen: { title: "Le compte rendu d’une inspection", lines: [
      { code: "OBJET        calcul_remboursement, 240 lignes, version 3f9c", note: "Une version précise. Si le code change, le compte rendu ne vaut plus pour lui." },
      { code: "RÔLES        Samuel modérateur, Koffi lecteur, Paul testeur, Lina auteur", note: "L’auteur est présent, mais ne modère pas et ne lit pas." },
      { code: "PRÉPARATION  Koffi 2 h 10, Paul 1 h 45", note: "On relève le temps. Dix minutes de préparation auraient suffi à reporter la séance." },
      { code: "SÉANCE       1 h 40, soit 144 lignes par heure", note: "240 lignes en 100 minutes. C’est proche du repère de 1976, et sous les deux heures." },
      { code: "D-07 MAJEUR  ligne 88 : le plafond est lu avant le changement d'année", note: "Un défaut de règle métier. L’outil n’avait rien dit : la syntaxe est parfaite." },
      { code: "D-08 MINEUR  ligne 112 : le commentaire contredit le code", note: "Sans effet aujourd’hui. Il trompera la prochaine personne qui lira." },
      { code: "TOTAL        3 majeurs, 11 mineurs ; correction par Lina avant le 08/01", note: "Aucune solution dans le compte rendu : c’est l’affaire de l’auteur, à l’étape suivante." },
      { code: "SUIVI        14 corrections vérifiées par Samuel le 11/01, sortie accordée", note: "Le modérateur contrôle chaque point. L’inspection est finie seulement ici." },
    ] },
    further: [
      { name: "Google, pratiques de revue de code", url: "https://google.github.io/eng-practices/review/", why: "La revue moderne, côté auteur et côté relecteur : quoi regarder, à quelle vitesse, comment le dire." },
      { name: "OWASP, fiche sur la revue de code sécurisée", url: "https://cheatsheetseries.owasp.org/cheatsheets/Secure_Code_Review_Cheat_Sheet.html", why: "La même lecture, avec les yeux de la sécurité : préparer, lire, vérifier point par point." },
      { ...SSDF, why: "La pratique PW.7 : relire ou analyser le code lisible par un humain, pour y trouver les failles avant la mise en service." },
    ],
  },
  "cas-abus": {
    points: [
      { title: "Misuse ou abuse ?", text: "Des auteurs distinguent le mauvais usage, parfois involontaire, et l’abus, volontaire et nuisible. L’examen emploie surtout « misuse case testing » pour l’ensemble : un test qui se place du point de vue de quelqu’un qui détourne la fonction. Dans les deux cas, le résultat attendu est que cela n’aboutisse pas." },
      { title: "Un petit dessin utile", text: "On reprend le schéma des cas d’usage et l’on ajoute un acteur hostile. Une flèche dit « menace » : payer deux fois menace le remboursement. Une autre dit « atténue » : le contrôle des doublons atténue cette menace. Un cas d’abus sans flèche « atténue » est un travail à faire." },
      { title: "Six questions pour trouver", text: "Et si je le fais deux fois ? Dix mille fois ? Dans un autre ordre ? En sautant une étape ? En même temps qu’un autre ? À la place d’un autre ? Ces questions s’appliquent à presque toutes les fonctions. Les réponses viennent mieux avec quelqu’un du métier et quelqu’un du service client autour de la table." },
      { title: "Test négatif et cas d’abus", text: "Le test négatif envoie une entrée fausse et attend une erreur propre : une lettre dans un montant. Le cas d’abus part d’une intention : gagner, nuire, observer. Il peut n’utiliser que des entrées justes. Le premier se génère en partie tout seul. Le second demande de connaître le métier." },
      { title: "Des réponses qui ne sont pas toujours du code", text: "Une clé unique empêche le doublon. Une limite par heure freine la répétition. Mais un délai avant paiement, un second regard au-delà d’un montant ou une clause de contrat protègent parfois mieux. La détection compte aussi : l’abus qui passe doit au moins se voir." },
      { title: "Les limites de la méthode", text: "La liste n’a pas de fin, et l’imagination de l’équipe est son plafond. On traite d’abord les fonctions qui touchent l’argent, la santé et les droits. L’OWASP a placé sa fiche sur le sujet en archive : la démarche complète y est jugée lourde et peu suivie. Quelques bonnes questions par fonction suffisent souvent." },
    ],
    specimen: { title: "Une carte d’abus, jusqu’au test automatique", lines: [
      { code: "USAGE    l'adhérente envoie une facture et reçoit son remboursement", note: "Le point de départ. On ne cherche pas l’abus dans le vide, mais derrière une fonction." },
      { code: "ABUS     un adhérent envoie la même facture, en photo puis en PDF", note: "Deux fichiers différents, une seule dépense. Comparer les fichiers entre eux ne suffirait pas." },
      { code: "EFFET    double paiement, 50 $ en moyenne, difficile à récupérer", note: "Ce que l’on perd. C’est ce qui fixe la priorité face aux autres cartes." },
      { code: "CONTRÔLE praticien + numéro + date : combinaison unique, vérifiée au serveur", note: "On compare ce que dit la facture, pas son fichier." },
      { code: "TEST     second envoi -> « déjà traitée », aucun paiement, trace créée", note: "Trois résultats attendus. Le test échoue si un seul manque." },
      { code: "TEST     deux envois au même instant -> un seul paiement", note: "La variante la plus sournoise : les deux demandes sont vérifiées avant que l’une soit enregistrée." },
      { code: "ALERTE   plus de 3 factures en double par mois et par adhérent -> Idriss", note: "Une erreur arrive à tout le monde. La répétition demande un regard humain." },
    ] },
    further: [
      { name: "OWASP WSTG 4.2, logique métier", url: "https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/10-Business_Logic_Testing/", why: "Des essais décrits un par un : limites d’utilisation, étapes sautées, demandes forgées." },
      { name: "MITRE, CWE-840", url: "https://cwe.mitre.org/data/definitions/840.html", why: "La famille des erreurs de logique métier, avec les faiblesses qu’elle regroupe." },
      { name: "OWASP, modélisation des menaces (en anglais)", url: "https://community.owasp.org/Threat_Modeling", why: "Qu’est-ce qui pourrait mal tourner, et qu’en fait-on ? La même idée, à l’échelle d’un système entier." },
    ],
  },
  "couverture-tests": {
    points: [
      { title: "Branches contre conditions", text: "Prenez « si A ou B », avec A et B lus à chaque fois. Deux essais, (A vrai, B faux) puis (A faux, B vrai) : chaque condition a été vraie et fausse, mais la décision a été vraie les deux fois. La couverture des conditions n’entraîne donc pas celle des branches. Certains auteurs exigent les deux ensemble : condition/décision." },
      { title: "MC/DC, pour les avions", text: "Chaque condition doit montrer qu’elle change le résultat à elle seule. Il faut au moins n + 1 essais pour n conditions, contre 2 puissance n pour toutes les combinaisons. En aéronautique, la norme DO-178C demande les instructions au niveau C, les décisions en plus au niveau B, MC/DC en plus au niveau A, le plus critique." },
      { title: "Le court-circuit", text: "Dans la plupart des langages, « A ou B » n’évalue pas B quand A est vrai. B n’a donc été ni vrai ni faux pendant cet essai. L’illustration de cette fiche compte ainsi. Un outil de couverture de lignes ou de branches ne vous le dira pas toujours : il voit la ligne, pas le détail de la condition." },
      { title: "Pourquoi pas tous les chemins ?", text: "Une boucle qui peut tourner de zéro à cent fois a déjà cent un chemins. On se contente d’un jeu de chemins indépendants. Leur nombre est la complexité cyclomatique de McCabe : le nombre de décisions plus un. Avec deux « si », cela fait trois, alors qu’il existe quatre chemins complets." },
      { title: "Tester les tests", text: "Le test par mutation abîme le code exprès : un « moins » devient un « plus ». Si tous les essais passent encore, le mutant survit, et c’est que personne ne vérifie ce calcul. Le procédé est long, mais il montre ce que la couverture ne voit pas : la qualité des comparaisons." },
      { title: "L’autre couverture", text: "On compte aussi les exigences : cas d’usage testés ÷ cas d’usage existants. C’est la formule que donnent plusieurs manuels de préparation. Quarante exigences, trente testées : 75 %. Elle voit la règle oubliée dans le code, à condition que quelqu’un ait écrit cette règle quelque part." },
    ],
    specimen: { title: "Un petit programme et ses deux rapports (coverage.py)", lines: [
      { code: "def rembourser(montant, hopital, urgence, plafond):", note: "Ligne 1 de tarif.py. Le fichier compte huit instructions." },
      { code: "    taux = 70\n    if hopital or urgence:\n        taux = 100", note: "Lignes 2 à 4. Première décision, avec deux conditions et sans « sinon »." },
      { code: "    reste = montant * taux / 100\n    if reste > plafond:\n        reste = plafond\n    return reste - 2", note: "Lignes 5 à 8. Seconde décision, puis un forfait de 2 $. Avec un montant de 1 $, le résultat devient négatif." },
      { code: "coverage run --branch -m pytest && coverage report -m", note: "On lance les essais en mesurant aussi les branches, puis on affiche le bilan. Sans --branch, seules les lignes comptent. -m ajoute la colonne de ce qui manque." },
      { code: "tarif.py       8      0      4      2    83%   3->5, 6->8", note: "Un seul essai : hôpital, plafond atteint. Dans l’ordre : 8 instructions, 0 manquée, 4 branches, 2 « si » suivis d’un seul côté. (8 + 2) ÷ (8 + 4) = 83 %. « 3->5 » : le « si » de la ligne 3 n’a jamais été faux." },
      { code: "tarif.py       8      0      4      0   100%", note: "Avec un second essai, en ville et sous le plafond. 100 %, et pourtant le remboursement de 1 $ reste faux." },
    ] },
    further: [
      { name: "SQLite, comment SQLite est testé", url: "https://sqlite.org/testing.html", why: "Un logiciel couvert à 100 % des branches, qui explique pourquoi cela ne lui suffit pas." },
      { name: "NASA, tutoriel sur MC/DC", url: "https://ntrs.nasa.gov/citations/20010057789", why: "La méthode pas à pas, avec des portes logiques et des exercices. Écrit en 2001, pour la version B de la norme." },
      { ...SSDF, why: "La pratique PW.8 : tester le code qui s’exécute, décider de la portée des essais, noter les résultats." },
    ],
  },
  "tests-interfaces": {
    points: [
      { title: "L’écran : ce qui est caché ne l’est pas", text: "Un champ masqué, un bouton grisé, un prix envoyé dans la page : tout cela se lit et se modifie dans le navigateur. On teste donc que le serveur recalcule le prix et ignore le bouton. La faiblesse a un nom : CWE-602, une protection appliquée du côté du client alors qu’elle appartient au serveur." },
      { title: "Le réseau : qui répond, et à qui", text: "On vérifie depuis plusieurs zones les ports ouverts, les versions de TLS acceptées, le certificat, et ce qui se passe si la ligne est lente ou coupée. Une interface prévue pour l’intérieur qui répond depuis l’extérieur est un constat fréquent. On vérifie aussi que l’équipement filtre dans les deux sens." },
      { title: "L’API : le contrat, puis au-delà", text: "Le contrat (souvent OpenAPI) dit ce qui est attendu : types, bornes, champs obligatoires. On teste le conforme, puis le reste : champ en trop, champ absent, valeur géante, mauvais compte, objet d’un autre. Une réponse 200 avec un message d’erreur dedans trompe les machines : le code de statut fait partie du contrat." },
      { title: "La prise physique", text: "Port USB d’une borne d’accueil, prise réseau d’une salle d’attente, connecteur de maintenance d’un automate. On essaie de brancher, et l’on regarde ce qui se passe. Un clavier inconnu ne devrait pas pouvoir quitter l’application d’une borne. Les ports inutiles se désactivent, puis se ferment avec un cache." },
      { title: "Quand l’autre ne répond pas", text: "La moitié des surprises vient des pannes : réponse tardive, coupée, reçue deux fois. Si l’API répète une demande de paiement restée sans réponse, paie-t-on deux fois ? Une clé d’idempotence permet de rejouer sans refaire. On teste aussi l’échec sûr : sans réponse du service des droits, la porte reste fermée." },
      { title: "Entre deux entreprises", text: "Le contrat d’interface précise format, sécurité, contacts et délai de prévenance avant un changement. Des tests de contrat, lancés chez chacun, montrent qu’une version casse l’accord avant la mise en service. Une donnée reçue d’un partenaire se vérifie comme les autres : il peut se tromper, ou être compromis." },
    ],
    specimen: { title: "La même demande, sans passer par l’écran", lines: [
      { code: "POST /v1/remboursements HTTP/1.1", note: "Le testeur parle directement à l’API. L’écran et ses contrôles ne sont pas sur la route." },
      { code: "Authorization: Bearer <jeton du compte adherent-essai-1>", note: "Un compte d’essai, avec un jeton valable. On teste la règle métier, pas la connexion." },
      { code: '{"contrat": "C-2041", "montant": -50.00}', note: "Une demande bien formée, avec une valeur interdite. C’est un nombre : un simple contrôle de type la laisserait passer." },
      { code: "HTTP/1.1 422 Unprocessable Content", note: "Le serveur a compris la demande et ne la traite pas. 400 se rencontre aussi ; l’important est de choisir et de s’y tenir." },
      { code: "Content-Type: application/problem+json", note: "Le format d’erreur de la RFC 9457. Chaque client sait le lire, sans deviner." },
      { code: '{"title": "Montant hors limites", "status": 422}', note: "Assez pour corriger. Aucun nom de table, aucune version, aucune trace interne." },
      { code: "10:02:14Z api alerte regle=montant_min compte=adherent-essai-1 req=8c1f", note: "Côté serveur, le détail est dans le journal. L’écran empêche cette saisie : la voir ici veut dire que quelqu’un l’a contourné." },
    ] },
    further: [
      { name: "MITRE, CWE-602", url: "https://cwe.mitre.org/data/definitions/602.html", why: "La protection placée du mauvais côté : exemples, conséquences, correction." },
      { name: "OWASP, dix risques des API (2023)", url: "https://api-security.owasp.org/editions/2023/en/0x11-t10/", why: "Quoi essayer en premier sur une API : objet d’un autre, champ en trop, consommation sans limite." },
      { name: "NIST SP 800-228", url: "https://csrc.nist.gov/pubs/sp/800/228/final", why: "Protéger les API d’un système dans le cloud, de la conception à l’exploitation." },
    ],
  },
  "controles-conformite": {
    points: [
      { title: "Qui fait quoi dans SCAP", text: "XCCDF porte la liste lisible par un humain : titre, raison, gravité, remède. OVAL porte le test : quel fichier, quelle valeur. CCE donne un numéro stable au réglage, pour comparer deux outils. ARF emballe les résultats avec l’identité de la machine. OpenSCAP est un outil libre qui lit le tout." },
      { title: "Neuf réponses, pas deux", text: "Réussi (pass) et écart (fail), bien sûr. Mais aussi non applicable, non vérifié, inconnu, erreur, information, non sélectionné, corrigé pendant l’examen. Un pourcentage honnête dit ce qu’il compte. Sur 100 règles, 80 réussies, 3 écarts et 17 sans réponse, on peut écrire 80 % ou 96 %. Le lecteur mérite tous les nombres." },
      { title: "Adapter sans abîmer", text: "On ne modifie pas le contenu publié : on écrit à côté un fichier d’adaptation (tailoring) qui retire une règle ou change une valeur. La mise à jour du guide reste possible, et la liste des écarts choisis est lisible d’un coup d’œil. Chaque retrait a sa raison et son accord." },
      { title: "Réparer automatiquement ?", text: "OpenSCAP sait appliquer les corrections pendant l’examen (--remediate). Sur un serveur en service, c’est un changement sans demande, sans essai et sans retour prévu. On l’utilise plutôt pour préparer une image neuve. En production, l’écart devient une demande de changement." },
      { title: "« Continu » ne veut pas dire « à chaque seconde »", text: "Le NIST (SP 800-137) parle d’une surveillance dont la fréquence suffit à soutenir une décision de risque. Un réglage critique se vérifie chaque jour ou à chaque changement, une procédure une fois par an. Trop de mesures que personne ne lit coûtent autant que pas de mesure." },
      { title: "Une preuve qui tient", text: "Un résultat brut de l’outil, pas une capture recadrée. La machine, la date, la version de la règle, la personne ou le robot qui a lancé l’examen. Stocké là où l’équipe contrôlée ne peut pas le retoucher. OSCAL, du NIST, propose un format commun pour échanger contrôles, évaluations et plans d’action." },
    ],
    specimen: { title: "Un contrôle avec OpenSCAP sur un serveur RHEL 9 (compte root)", lines: [
      { code: "oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_stig \\\n  --results-arf arf.xml --report rapport.html \\\n  /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml", note: "On compare la machine au STIG de RHEL 9, le guide de réglages du ministère américain de la Défense. L’outil écrit un résultat pour les machines (ARF) et un rapport pour les humains." },
      { code: "Title   Ensure PAM Enforces Password Requirements - Minimum Length", note: "Le nom de la règle : le système impose une longueur minimale aux mots de passe. Ce profil attend 15 caractères." },
      { code: "Rule    xccdf_org.ssgproject.content_rule_accounts_password_pam_minlen", note: "Son identifiant dans la liste XCCDF. C’est lui que l’on cite dans une demande de changement ou une exception." },
      { code: "Ident   CCE-83579-3", note: "Le numéro CCE du réglage : un autre outil désignera ainsi la même chose." },
      { code: "Result  fail", note: "Un écart : la longueur exigée est plus courte, ou n’est pas réglée. L’outil ne sait pas si quelqu’un a accepté cette exception." },
      { code: "echo $?", note: "On lit le code de retour. Il se lit juste après la commande oscap." },
      { code: "2", note: "Au moins une règle en écart ou inconnue. 0 : tout est réussi. 1 : l’examen lui-même a échoué. Un script qui confond 1 et 2 se trompe de problème." },
    ] },
    further: [
      { name: "OpenSCAP, guide STIG pour RHEL 9 (en anglais)", url: "https://static.open-scap.org/ssg-guides/ssg-rhel9-guide-stig.html", why: "La liste complète du profil : chaque règle, sa raison, son numéro CCE et sa correction. Page très longue." },
      { name: "OpenSCAP, manuel de l’utilisateur", url: "https://static.open-scap.org/openscap-1.3/oscap_user_manual.html", why: "Lancer un examen, lire chaque résultat possible, adapter un profil." },
      { name: "NIST SP 800-137", url: "https://csrc.nist.gov/pubs/sp/800/137/final", why: "Bâtir une surveillance continue : quoi mesurer, à quel rythme, pour quelle décision." },
    ],
  },
};
