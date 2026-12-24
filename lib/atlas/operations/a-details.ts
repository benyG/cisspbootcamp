import type { Details } from "../types";

/** Domain 7, "Allons dans les détails". Rooms: ecrans, pieges. */

const ANSSI = "https://messervices.cyber.gouv.fr/guides";
const ANSSI_CLES = { name: "ANSSI, la supervision de sécurité : les clés de décision", url: `${ANSSI}/la-supervision-de-securite-les-cles-de-decision` };
const ANSSI_PROJET = { name: "ANSSI, piloter un projet de supervision", url: `${ANSSI}/la-supervision-de-securite-piloter-un-projet-de-supervision` };
const CISA_SIEM = { name: "CISA et ses partenaires, SIEM et SOAR", url: "https://www.cisa.gov/resources-tools/resources/guidance-siem-and-soar-implementation" };

export const DETAILS: Record<string, Details> = {
  "journaux-centralises": {
    points: [
      { title: "La priorité tient en un nombre", text: "Un message syslog commence par <PRI> = canal × 8 + gravité. La gravité va de 0 (urgence) à 7 (débogage) : plus le chiffre est petit, plus c’est grave. <86> se lit donc 10 × 8 + 6 : canal d’authentification, simple information. L’ancien format (RFC 3164) ne porte ni l’année ni le fuseau : préférez RFC 5424." },
      { title: "Perdre une ligne sans le savoir", text: "UDP n’annonce pas une perte. TCP la rend rare, mais une coupure peut encore avaler les dernières lignes envoyées. TLS (RFC 5425, port 6514) ajoute le chiffrement et l’authentification. Une file d’attente sur disque, côté émetteur, garde les lignes pendant une panne du collecteur." },
      { title: "Deux heures valent mieux qu’une", text: "On garde l’heure écrite par la machine et l’heure de réception. Leur écart révèle une horloge qui dérive, et permet de corriger après coup s’il est stable. NTS (RFC 8915) authentifie la source de temps. Un intrus qui dérègle une horloge brouille l’enquête sans effacer une seule ligne." },
      { title: "Normaliser sans perdre l’original", text: "Les champs communs servent à chercher et à corréler. La ligne brute, gardée à côté, sert de preuve. Le danger discret : après une mise à jour, le format change, le champ « utilisateur » arrive vide, et la règle qui l’attend ne se déclenche plus. Comptez les lignes mal lues." },
      { title: "Le silence est un signal", text: "Une source muette depuis une heure mérite une alerte autant qu’une source bavarde. Panne, réseau coupé, ou agent arrêté par quelqu’un ? Vider le journal laisse souvent sa propre trace : sous Windows, l’événement 1102 dit que le journal de sécurité a été effacé, et par quel compte." },
      { title: "Combien de temps ?", text: "La CNIL retient six mois à un an en règle générale, et jusqu’à trois ans dans les cas courants de contrôle interne, si on le justifie. Une loi ou un secteur peut fixer autre chose. En pratique : quelques semaines en accès rapide, le reste en archive. Une procédure en cours suspend l’effacement (legal hold)." },
    ],
    specimen: { title: "Un message syslog (RFC 5424), morceau par morceau", lines: [
      { code: "<86>", note: "10 × 8 + 6. Canal 10 (sécurité, authentification), gravité 6 (information)." },
      { code: "1", note: "La version du format. Sa présence distingue RFC 5424 de l’ancien syslog." },
      { code: "2026-12-23T22:02:14.318Z", note: "L’heure vue par l’émetteur. Le Z veut dire UTC : aucun doute sur le fuseau." },
      { code: "bastion01.tamarin.example", note: "La machine qui parle. Un nom complet évite de confondre deux « srv01 »." },
      { code: "sshd 4121", note: "Le programme, puis son numéro de processus. Il relie cette ligne aux autres lignes de la même session." },
      { code: "- -", note: "Deux champs vides : le type de message et les données structurées. Le tiret veut dire « rien ici », pas « erreur »." },
      { code: "Accepted publickey for paul from 10.0.8.21 port 50122 ssh2: ED25519 SHA256:…", note: "Le texte libre, propre à OpenSSH : qui, d’où, avec quel type de clé. C’est ici que la normalisation travaille." },
    ] },
    further: [
      { name: "ANSSI, architecture d’un système de journalisation", url: `${ANSSI}/recommandations-de-securite-pour-larchitecture-dun-systeme-de-journalisation`, why: "Collecte, transport, horloge, stockage : le guide français de 2022, qui remplace celui de 2015." },
      { name: "CNIL, recommandation sur la journalisation", url: "https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation", why: "Les durées, les exceptions, et ce qu’un journal ne doit pas contenir." },
      { name: "RFC 5424, The Syslog Protocol", url: "https://www.rfc-editor.org/rfc/rfc5424", why: "Le format exact d’un message, les canaux et les niveaux de gravité." },
    ],
  },
  siem: {
    points: [
      { title: "Quatre façons de corréler", text: "Compter : dix échecs en cinq minutes. Compter ce qui diffère : un échec sur vingt comptes. Ordonner : des échecs, puis une réussite. Rapprocher d’une liste : cette adresse figure dans un flux de renseignement, ce serveur est classé vital. Beaucoup de règles combinent deux de ces formes." },
      { title: "La clé de groupement change tout", text: "Grouper par compte montre l’acharnement sur une personne (force brute). Grouper par adresse source montre un essai sur chaque compte (pulvérisation). La même attaque est criante d’un côté et invisible de l’autre. L’attaquant qui change aussi d’adresse à chaque essai échappe aux deux." },
      { title: "La fenêtre de temps", text: "Courte, elle rate celui qui essaie une fois par heure. Longue, elle rapproche des faits sans rapport, et coûte en calcul. On garde donc plusieurs règles : une rapide pour alerter, une lente, sur plusieurs jours, pour la revue du matin." },
      { title: "Régler, c’est accepter un risque", text: "Ce réglage fait partie de la surveillance continue (continuous monitoring). Une exception a un auteur, une raison et une date de fin. Exclure un scanner interne est légitime. L’exclure pour toujours, avec tous ses comptes, ouvre un angle mort dont l’intrus peut se servir. La fatigue d’alerte (alert fatigue) se soigne par moins de règles, mieux réglées." },
      { title: "Quelles sources d’abord ?", text: "Identités et annuaire, postes et serveurs (EDR), accès distants, DNS et navigation, cloud, puis les applications vitales. Le guide de la CISA et de ses partenaires (mai 2025) consacre un document entier à cet ordre. Le prix dépend souvent du volume : on filtre par utilité, pas au hasard." },
      { title: "Une règle peut mourir en silence", text: "Une source qui change de format, un champ renommé, et elle ne se déclenche plus. Rien ne le dit. On rejoue donc régulièrement l’action qu’elle doit voir. Colorier une case d’ATT&CK prouve qu’une règle existe, pas qu’elle marche." },
    ],
    specimen: { title: "Une règle de corrélation au format Sigma", lines: [
      { code: "title: Dix échecs de connexion depuis une même adresse", note: "Sigma décrit une détection sans dépendre d’un produit. Un convertisseur la traduit pour votre SIEM." },
      { code: "correlation:\n  type: event_count", note: "La forme : on compte des événements. « value_count » compterait des valeurs différentes, « temporal_ordered » imposerait un ordre." },
      { code: "  rules: [failed_logon]", note: "Le nom de la règle de base (son champ « name »), écrite à part. Ici : événement Windows 4625, échec d’ouverture de session." },
      { code: "  group-by: [IpAddress]", note: "La clé de groupement. Par adresse, on voit aussi la pulvérisation sur plusieurs comptes. Le mot s’écrit avec un trait d’union." },
      { code: "  timespan: 5m", note: "La fenêtre : cinq minutes. La spécification prévoit quatre unités, en minuscules : s, m, h et d, pour secondes, minutes, heures et jours." },
      { code: "  condition: { gte: 10 }", note: "Le seuil : supérieur ou égal à dix (greater than or equal)." },
      { code: "level: medium", note: "Le niveau de l’alerte. Dix échecs méritent un regard. Une réussite juste après ferait monter d’un cran." },
    ] },
    further: [
      { ...CISA_SIEM, why: "Trois documents : pour la direction, pour l’équipe, et la liste des journaux à envoyer d’abord." },
      { name: "Sigma, règles de corrélation", url: "https://sigmahq.io/docs/meta/correlations.html", why: "Toutes les formes de corrélation, avec des exemples à lire." },
      { ...ANSSI_CLES, why: "En français : à quoi sert une supervision, et ce que la direction doit trancher." },
    ],
  },
  soar: {
    points: [
      { title: "Trois mots, trois métiers", text: "Orchestrer : faire parler des outils entre eux, par leurs interfaces (API). Automatiser : exécuter une étape sans personne. Répondre : tenir le dossier, les rôles, les délais. Beaucoup de SIEM intègrent aujourd’hui ces trois fonctions. L’examen interroge la fonction, pas le logo." },
      { title: "Un MTTA qui ment", text: "Si le robot marque l’alerte « prise en charge » dès son arrivée, le MTTA tombe à zéro et personne n’a rien regardé. Définissez-le jusqu’à la première décision réelle. Suivez aussi la médiane : une alerte oubliée tout un week-end déforme une moyenne." },
      { title: "Réversible, et pour combien de gens ?", text: "Retirer un courriel se défait en un clic. Isoler un poste gêne une personne. Isoler un contrôleur de domaine arrête la maison. Effacer ne se défait pas. Croisez ces deux axes : l’action part seule si elle est réversible et de faible portée, elle attend un accord dans les autres cas." },
      { title: "Et si personne ne répond ?", text: "Toute demande d’accord a un délai et une suite prévue : relancer un second nom, agir, ou ne rien faire. Pour un rançongiciel sur un poste, agir par défaut se défend. Pour un serveur vital, non. Ce choix revient au métier, pas à celui qui écrit le scénario." },
      { title: "Des disjoncteurs", text: "Un plafond (dix isolements par heure, puis on demande), une liste de machines que le robot ne touche pas seul, un bouton d’arrêt. Une règle fausse peut viser cinq cents postes en une minute. Prévoyez aussi l’outil qui ne répond pas : une étape sautée doit se voir." },
      { title: "Retourner l’automate contre vous", text: "Si chaque adresse « attaquante » est bloquée d’office, il suffit de provoquer des alertes au nom d’un partenaire pour vous couper de lui. Et celui qui vole les clés du SOAR commande tous vos outils : une clé par usage, des droits réduits, un coffre, une surveillance à part." },
    ],
    specimen: { title: "Le journal d’un scénario, une nuit (heures UTC)", lines: [
      { code: "23:14:10Z RECEVOIR   EDR : programme suspect, poste PAI-006, score 82", note: "Le point de départ de toutes les durées." },
      { code: "23:14:12Z ENRICHIR   PAI-006 : poste, service paie, criticité moyenne", note: "L’inventaire répond. Sans lui, le robot ignore ce qu’il s’apprête à couper." },
      { code: "23:14:15Z ENRICHIR   203.0.113.45 : signalée par 2 sources sur 5", note: "Un indice, pas une preuve. Le score en tient compte sans décider seul." },
      { code: "23:14:16Z DISJONCTEUR 1 isolement cette heure (limite 10), poste non protégé", note: "Les garde-fous : le plafond, et la liste des machines auxquelles il ne touche pas seul." },
      { code: "23:14:16Z DEMANDER   astreinte ; sans réponse sous 5 min : isoler", note: "Une question, un délai, et ce qui se passe si personne ne répond." },
      { code: "23:16:40Z ACCORD     oumar, second facteur vérifié", note: "Première décision humaine : 2 min 30 s après l’alerte. C’est cette durée qui entre dans le MTTA." },
      { code: "23:16:43Z AGIR       PAI-006 isolé ; retour arrière : lever l'isolement", note: "Le résultat, et la façon de le défaire, sur la même ligne." },
    ] },
    further: [
      { ...CISA_SIEM, why: "Ce que chaque outil apporte à la réponse, avec un document pour la direction et un autre pour l’équipe." },
      { name: "OASIS, CACAO Security Playbooks 2.0", url: "https://docs.oasis-open.org/cacao/security-playbooks/v2.0/security-playbooks-v2.0.html", why: "Un format commun pour écrire et échanger des scénarios de réponse." },
      { ...ANSSI_PROJET, why: "Ce que l’on attend d’une supervision, réaction comprise, et comment l’éprouver." },
    ],
  },
  "filtrage-sortant": {
    points: [
      { title: "Un serveur n’a pas à naviguer", text: "Un serveur de paie parle à sa base, à ses mises à jour, à l’horloge. Rien d’autre. On écrit donc une liste courte de destinations, et tout le reste s’arrête. Les postes, eux, sortent par un serveur mandataire (proxy) qui connaît l’utilisateur. Une intrusion qui ne peut pas télécharger la suite avance beaucoup moins bien." },
      { title: "Combien tient dans un nom ?", text: "Une étiquette DNS fait 63 octets au plus, un nom entier 255 (RFC 1035). En base32, un caractère porte 5 bits : un nom transporte au mieux 150 octets environ. Un fichier d’un million d’octets demande donc près de 7 000 requêtes. C’est lent, et c’est ce nombre qui se remarque." },
      { title: "Le rythme d’une balise", text: "Un programme appelle son serveur toutes les 60 secondes. Pour brouiller, il ajoute un hasard (jitter) : 60 s, plus ou moins 20 %. Sur une journée, la régularité reste visible. Mais un antivirus, une horloge et une sonde de supervision sont réguliers aussi : on retire d’abord ce que l’on connaît." },
      { title: "Chiffré ne veut pas dire invisible", text: "Avec TLS, il reste l’adresse, le volume, les heures, et souvent le nom du site demandé (SNI). Encrypted Client Hello (RFC 9849, mars 2026) peut cacher ce nom à son tour. L’observation se déplace alors vers le résolveur, le poste et le proxy." },
      { title: "Ouvrir le trafic chiffré", text: "Un proxy peut déchiffrer pour inspecter. Il devient alors un point très sensible, et il casse certaines applications. La CNIL (janvier 2026) recommande de prévoir des exceptions, par exemple les banques et la santé, et rappelle qu’il faut informer les personnes. Déchiffrer se justifie, usage par usage." },
      { title: "Le DNS qui passe à côté", text: "Un navigateur peut poser ses questions en HTTPS à un résolveur public (DoH, port 443). Le journal DNS de la maison devient muet. On fixe le résolveur par la politique des postes, on bloque les résolveurs publics connus, et le port 53 sortant n’est ouvert qu’au résolveur interne." },
    ],
    specimen: { title: "Une heure de DNS, résumée pour un seul poste", lines: [
      { code: "client 10.0.4.17        fenêtre 22:00Z-23:00Z", note: "Un poste de bureau, le soir. L’heure est déjà un premier indice." },
      { code: "cdn-maj.example         3412 requêtes, 3409 noms différents", note: "Un site normal réutilise ses noms. Ici, presque chaque question est neuve : le cache ne sert à rien." },
      { code: "longueur moyenne 187, étiquette la plus longue 63", note: "63 est le maximum permis. Un humain ne choisit pas un nom pareil. Des réseaux de diffusion en génèrent parfois : on vérifie." },
      { code: "types : TXT 96 %, A 4 %", note: "TXT porte du texte libre, commode pour renvoyer des ordres. Un poste en demande rarement." },
      { code: "durée de vie des réponses : 0 s", note: "Rien ne reste en mémoire dans le résolveur : chaque question remonte jusqu’au serveur du domaine." },
      { code: "domaine créé il y a 6 jours, vu sur 1 poste de la maison", note: "Récent et rare. Aucun de ces deux signes ne suffit seul. Ensemble, avec le reste, ils pèsent." },
      { code: "volume estimé : 3412 x 105 = 358 260 octets", note: "Environ 105 octets utiles par nom : près de 360 ko sortis en une heure, sans une seule connexion directe." },
    ] },
    further: [
      { name: "ANSSI, architectures des services DNS", url: `${ANSSI}/recommandations-relatives-aux-architectures-des-services-dns`, why: "Séparer le résolveur interne de ce qui parle à l’extérieur, et surveiller les deux." },
      { name: "CNIL, serveur mandataire web filtrant", url: "https://www.cnil.fr/sites/default/files/2026-03/recommandation_serveur_mandataire_web_filtrant.pdf", why: "La recommandation de 2026 : filtrer, déchiffrer, journaliser, sans surveiller les personnes plus que nécessaire." },
      { name: "MITRE ATT&CK, Exfiltration", url: "https://attack.mitre.org/tactics/TA0010/", why: "Les techniques de sortie observées, chacune avec ses moyens de détection." },
    ],
  },
  "renseignement-menaces": {
    points: [
      { title: "Quatre lecteurs, quatre renseignements", text: "Stratégique, pour la direction : qui vise notre secteur, et pourquoi ? Opérationnel : quelle campagne est en cours ? Tactique : quelles façons de faire ? Technique : quelles adresses, quelles empreintes ? Les noms varient selon les auteurs. La question reste : qui décide quoi grâce à cette information ?" },
      { title: "Un indicateur périme", text: "La RFC 9424 range les indicateurs selon leur fragilité et leur précision. Une empreinte désigne exactement un fichier, et tombe au premier octet modifié. Une adresse peut héberger cent sites honnêtes. Donnez à chaque indicateur une confiance, une source et une date de fin. Sinon, vous bloquerez un innocent dans six mois." },
      { title: "STIX parle, TAXII livre", text: "STIX 2.1 décrit en JSON 18 types d’objets principaux (indicateur, programme malveillant, campagne, groupe...) et les relations entre eux. TAXII 2.1 les met à disposition par HTTPS, dans des collections que l’on interroge. Les deux sont des standards OASIS de juin 2021, toujours en vigueur. L’un marche sans l’autre." },
      { title: "ATT&CK bouge au moins deux fois par an", text: "La version 20 (octobre 2026) compte 15 tactiques pour les systèmes d’entreprise. Depuis la 19 (avril 2026), Defense Evasion est scindée en Stealth et Defense Impairment : beaucoup de livres en comptent encore 14. Une tactique dit pourquoi, une technique dit comment, une procédure donne l’exemple observé. L’ordre des colonnes n’est pas un scénario imposé." },
      { title: "Une chasse réussie sans rien trouver", text: "On écrit une hypothèse : « si quelqu’un volait des mots de passe en mémoire, je verrais tel accès ». On cherche dans les données gardées. Le plus souvent, on trouve une mauvaise configuration, ou une source manquante. La chasse finit bien quand elle laisse une nouvelle règle de détection." },
      { title: "Partager sans se découvrir", text: "Le marquage TLP 2.0 dit jusqu’où un document peut circuler : CLEAR (tout le monde), GREEN (la communauté), AMBER (votre organisation et ses clients), AMBER+STRICT (votre organisation seule), RED (les destinataires seuls). Ce n’est ni une classification ni une protection : c’est une consigne. On retire les noms des victimes avant l’envoi." },
    ],
    specimen: { title: "Extrait d’un indicateur au format STIX 2.1", lines: [
      { code: "\"type\": \"indicator\", \"spec_version\": \"2.1\"", note: "Un objet parmi 18 types. La version est obligatoire : un outil prévu pour la 2.0 peut le lire de travers." },
      { code: "\"pattern\": \"[ipv4-addr:value = '203.0.113.45']\"", note: "Ce qu’il faut reconnaître : ici, une adresse. Le bas de la pyramide, donc une valeur fragile." },
      { code: "\"pattern_type\": \"stix\"", note: "Le langage du motif. Il peut aussi être celui d’un IDS ou de YARA." },
      { code: "\"indicator_types\": [\"malicious-activity\"]", note: "Le genre d’activité. « anomalous-activity » serait plus prudent quand on doute." },
      { code: "\"valid_from\": \"2026-12-20T00:00:00Z\", \"valid_until\": \"2027-01-19T00:00:00Z\"", note: "Trente jours de validité. La fin est facultative dans le format, indispensable dans la pratique." },
      { code: "\"confidence\": 60", note: "De 0 à 100. De quoi alerter, sans doute pas de quoi bloquer d’office." },
      { code: "\"object_marking_refs\": [\"marking-definition--f88d31f6-486f-44da-b317-01333bde0b82\"]", note: "Le marquage de partage. Cet identifiant, fixé par la norme STIX 2.1, veut dire TLP:AMBER au sens de TLP 1.0. Une extension donne d’autres identifiants pour TLP 2.0." },
    ] },
    further: [
      { name: "CERT-FR, rapports sur la menace", url: "https://cert.cyber.gouv.fr/cti/", why: "En français : les façons de faire observées en France, groupe par groupe et secteur par secteur." },
      { name: "RFC 9424, Indicators of Compromise", url: "https://www.rfc-editor.org/rfc/rfc9424", why: "La pyramide de la douleur, la vie d’un indicateur et ses limites, sans parti pris commercial." },
      { name: "NIST SP 800-150", url: "https://csrc.nist.gov/pubs/sp/800/150/final", why: "Le guide de 2016 sur le partage du renseignement : choisir ses sources, fixer ses règles, entrer dans une communauté." },
    ],
  },
  "comportement-ueba": {
    points: [
      { title: "Un écart, mesuré", text: "Le calcul le plus simple : (valeur du jour − moyenne) ÷ écart-type. Awa ouvre 40 dossiers en moyenne, avec un écart-type de 10. Un jour à 150 donne 11 : très loin. Mais l’activité humaine a des pics. La médiane et les centiles résistent mieux à une journée folle glissée dans le passé." },
      { title: "Se comparer à qui ?", text: "À soi-même : on voit le changement. À ses collègues : on voit celui qui n’a jamais ressemblé aux autres. Un nouvel arrivant n’a pas de passé (cold start) : on part du groupe. Si les groupes viennent d’un fichier du personnel périmé, tout le calcul est faux avec assurance." },
      { title: "Ce que « intelligence artificielle » recouvre", text: "Supervisé : on apprend sur des exemples étiquetés, bon ou mauvais. Il en faut beaucoup, et ils vieillissent. Non supervisé : on cherche ce qui sort du lot, sans étiquette. Un modèle de langage peut résumer une alerte. Il peut aussi inventer un détail : gardez le lien vers les lignes d’origine, et quelqu’un pour conclure." },
      { title: "Dérive, et empoisonnement", text: "La vie change : nouveau logiciel, nouvelle équipe. Le modèle vieillit (drift) et doit réapprendre. L’adversaire peut en profiter et l’habituer doucement : c’est un empoisonnement. Parades : une référence figée gardée à côté, un plafond absolu, une revue avant d’accepter la nouvelle normale." },
      { title: "Surveiller sans épier", text: "Pour la CNIL, un traitement qui surveille de manière constante l’activité des employés demande une analyse d’impact (AIPD). On informe les salariés et leurs représentants, on limite les données et les lecteurs. Un score ne sanctionne pas seul : le RGPD encadre les décisions entièrement automatisées (article 22)." },
      { title: "Un score se décompose", text: "« 87 sur 100 » n’aide personne. L’analyste a besoin des écarts, de leur poids et du contexte. Sans raisons lisibles, il classe tout sans suite, ou croit tout. Mesurez ce que deviennent les alertes : si une sur cent mène à une vraie enquête, c’est le réglage qu’il faut revoir." },
    ],
    specimen: { title: "Un score, ligne par ligne", lines: [
      { code: "compte : awa | pairs : médecins-conseils (14)", note: "Deux points de comparaison : elle-même, et ses quatorze collègues." },
      { code: "+35  dossiers ouverts : 612 (moyenne 41, écart-type 9)", note: "(612 − 41) ÷ 9 = 63 écarts-types. Le poids est plafonné : un seul signal ne doit pas décider." },
      { code: "+20  première connexion depuis ce pays", note: "Un fait nouveau pour ce compte. Un congé ou un VPN l’expliquent parfois." },
      { code: "+15  heure : 03:12 (habitude 08:00-18:30)", note: "Faible seul, plus parlant avec les deux lignes du dessus." },
      { code: "+10  dossiers jamais ouverts par ses pairs ce mois-ci", note: "La comparaison au groupe : même un collègue zélé ne va pas là." },
      { code: "-10  second facteur validé", note: "Un signe rassurant retire des points. Il ne les efface pas : une session volée garde sa validation." },
      { code: "score 70 (seuil 60) -> analyste, rappel par téléphone", note: "35 + 20 + 15 + 10 − 10 = 70. Le résultat appelle une personne, pas une sanction. On téléphone, car sa messagerie est peut-être lue." },
    ] },
    further: [
      { name: "CNIL, traitements soumis à une analyse d’impact", url: "https://www.cnil.fr/fr/analyse-dimpact-relative-la-protection-des-donnees-publication-dune-liste-des-traitements-pour", why: "La liste officielle, où figure la surveillance constante des employés." },
      { name: "NIST AI 100-2 (2025)", url: "https://csrc.nist.gov/pubs/ai/100/2/e2025/final", why: "Le vocabulaire des attaques contre l’apprentissage automatique : empoisonnement, évasion, et ce que l’on sait y faire." },
      { ...ANSSI_PROJET, why: "Où placer ce genre d’outil dans une supervision, et comment en juger les résultats." },
    ],
  },
  "ids-ips": {
    points: [
      { title: "Trois méthodes de détection", text: "Le NIST (SP 800-94) distingue la signature, l’anomalie et l’analyse du protocole avec état (stateful protocol analysis). Cette dernière compare l’échange à ce que le protocole prévoit : une commande avant l’authentification, un champ trop long. Elle voit des écarts de grammaire, pas une attaque qui parle correctement." },
      { title: "SPAN ou TAP ?", text: "Un port miroir (SPAN) se configure en une minute, mais il peut perdre des paquets quand le commutateur est chargé. Une prise réseau (TAP) copie le signal sans dépendre de cette charge, mais il en faut une par lien. Dans les deux cas, un trafic chiffré reste opaque : on place la sonde après le déchiffrement, ou on complète par un agent sur la machine." },
      { title: "Un IDS peut réagir, un peu tard", text: "Certains demandent au pare-feu de bloquer l’adresse, ou envoient un RST pour couper une connexion TCP. L’examen parle d’IDS actif. Mais le premier paquet est déjà passé : une attaque qui tient en un seul message UDP a eu le temps d’agir. Pour arrêter le paquet avant qu’il n’arrive, il faut être en ligne." },
      { title: "Le taux de base, en chiffres", text: "Un million d’événements normaux, 100 attaques, un détecteur qui voit 99 % des attaques et se trompe sur 1 % du normal. Il lève 99 alertes justes et 10 000 fausses. Une alerte sur cent environ est vraie. Pour en sortir : baisser les fausses alertes, ou ne regarder qu’un trafic où l’attaque est moins rare." },
      { title: "En panne : ouvert ou fermé ?", text: "Une carte de contournement (bypass) relie les deux ports quand le boîtier s’éteint. Suricata, en mode IPS, jette par défaut les flux qu’il ne peut plus analyser correctement : il échoue fermé. Pour un site vital, deux boîtiers valent mieux que ce dilemme. Quand la vie dépend de ce qui passe, on choisit en général l’ouverture." },
      { title: "Passer sous le radar", text: "Fragmenter, encoder, ralentir, chiffrer, ou noyer la vraie attaque sous mille fausses. L’équipement doit réassembler comme le fera la cible, sinon ils ne lisent pas la même chose. Une nouvelle signature commence en alerte, sur du trafic réel, puis passe en blocage quand on connaît ses erreurs." },
    ],
    specimen: { title: "Une règle Suricata", lines: [
      { code: "alert", note: "L’action. En mode IPS, « drop » jetterait le paquet. On commence par « alert »." },
      { code: "dns $HOME_NET any -> any any", note: "Le protocole, la source, le sens, la destination. $HOME_NET est votre réseau, défini une fois dans la configuration." },
      { code: "(msg:\"Question vers un domaine leurre\";", note: "Le texte que lira l’analyste. Il doit dire ce qui a été vu, pas ce que l’on suppose." },
      { code: "dns.query; content:\"leurre.tamarin.example\"; nocase; endswith;", note: "On regarde seulement le nom demandé, sans tenir compte des majuscules, et on exige qu’il finisse ainsi." },
      { code: "threshold:type limit, track by_src, count 1, seconds 3600;", note: "Une alerte par poste et par heure au plus. Le même fait répété mille fois n’apprend rien de plus." },
      { code: "classtype:bad-unknown; sid:1000001; rev:2;)", note: "La famille, un numéro dans la plage réservée aux règles locales, et la version : on saura laquelle a sonné." },
    ] },
    further: [
      { name: "ANSSI, doctrine de détection pour les systèmes industriels", url: `${ANSSI}/doctrine-de-detection-pour-les-systemes-industriels`, why: "Détecter sans gêner ce qui tourne : le cas où l’IDS en dérivation s’impose souvent." },
      { name: "NIST SP 800-94", url: "https://csrc.nist.gov/pubs/sp/800/94/final", why: "Le guide de référence sur les IDS et les IPS. Il date de 2007, ses principes servent encore." },
      { name: "Suricata, écrire une règle", url: "https://docs.suricata.io/en/latest/rules/intro.html", why: "La grammaire exacte, action par action et champ par champ." },
    ],
  },
  "edr-xdr": {
    points: [
      { title: "Ce que l’agent note", text: "Chaque programme lancé, par qui, avec quels paramètres, ses connexions, les fichiers écrits, les accès à la mémoire des autres. La console en garde un historique, souvent quelques semaines : à vérifier au contrat. Au-delà, il faut exporter. Une intrusion découverte après trois mois commence hors du champ." },
      { title: "La filiation parle", text: "Un interpréteur de commandes est normal. Lancé par un traitement de texte, il l’est beaucoup moins. L’arbre des processus montre qui a lancé qui. C’est pourquoi l’EDR voit des attaques qui n’utilisent que des outils du système, là où un antivirus ne trouve aucun fichier à reconnaître." },
      { title: "Ce qu’isoler veut dire", text: "L’agent coupe toutes les connexions, sauf celles de la console et de quelques exceptions choisies. La mémoire reste disponible pour l’enquête. Un poste éteint recevra l’ordre à son réveil. Une machine sans agent se contient autrement : sur le commutateur, ou en demandant aux autres postes de ne plus lui parler." },
      { title: "La première cible, c’est lui", text: "Un intrus qui devient administrateur cherche à le couper, parfois en chargeant un pilote signé mais vulnérable (BYOVD). ATT&CK range ce geste dans la tactique Defense Impairment. Parades : protection contre l’altération, retrait impossible sans code, et une alerte quand un agent se tait." },
      { title: "Un gardien au cœur du système", text: "Le 19 juillet 2024, un fichier de contenu défectueux, poussé par CrowdStrike, a fait lire à son agent une donnée absente. Environ 8,5 millions de machines Windows sont tombées en panne, selon la première estimation de Microsoft. Ce n’était pas une attaque. Un agent aussi profond se déploie par vagues, contenus compris si l’éditeur le permet. Et l’on garde hors ligne les clés de récupération des disques." },
      { title: "XDR natif ou ouvert", text: "Natif : tous les capteurs viennent d’un même éditeur, tout s’emboîte, et partir coûte cher. Ouvert : il relie des outils de plusieurs marques, avec plus de travail. Dans les deux cas, demandez la durée de conservation, le format d’export et ce que deviennent vos données à la fin." },
    ],
    specimen: { title: "Ce que l’EDR a vu sur un poste", lines: [
      { code: "14:31:02Z  WINWORD.EXE (5120)  Facture_1182.docm  utilisateur idriss", note: "Le point de départ : un document avec macros, ouvert par une personne réelle." },
      { code: "14:31:06Z   └ powershell.exe (6644)  -EncodedCommand (masquée)", note: "Le programme fils. Un document qui lance un interpréteur avec une commande encodée : c’est ce lien qui alerte." },
      { code: "14:31:09Z      réseau  203.0.113.45:443  jamais vue dans la maison", note: "Il appelle dehors. HTTPS n’a rien d’étrange, l’auteur de l’appel si." },
      { code: "14:31:20Z      accès à lsass.exe  bloqué", note: "lsass.exe garde des secrets de connexion. Essayer de lire sa mémoire, c’est chercher des mots de passe." },
      { code: "ATT&CK  T1059.001, T1003.001", note: "PowerShell, puis mémoire de LSASS. Des noms communs, que tous les outils comprennent." },
      { code: "14:32:08Z  ISOLEMENT  demandé par oumar, console joignable", note: "Une minute et six secondes après l’ouverture. Le poste ne parle plus qu’à la console, et il reste allumé." },
    ] },
    further: [
      { name: "Microsoft, actions de réponse sur un appareil", url: "https://learn.microsoft.com/fr-fr/defender-endpoint/respond-machine-alerts", why: "En français : ce que font exactement l’isolement et le confinement dans un EDR répandu." },
      { name: "Sysmon, liste des événements", url: "https://learn.microsoft.com/fr-fr/sysinternals/downloads/sysmon", why: "En français : un outil gratuit qui montre, événement par événement, le genre de traces qu’un agent recueille." },
      { name: "MITRE ATT&CK, Disable or Modify Tools", url: "https://attack.mitre.org/techniques/T1685/", why: "Comment les intrus font taire les défenses, et comment on s’en aperçoit." },
    ],
  },
  "pots-de-miel": {
    points: [
      { title: "Faible ou forte interaction", text: "Faible : le leurre imite quelques réponses. Il coûte peu, risque peu, et un intrus habile le démasque vite. Forte : un vrai système, que l’on observe. Il apprend beaucoup plus, et il peut être pris pour de bon. Entre les deux, des outils comme Cowrie imitent une session entière, sans exécuter vraiment les commandes." },
      { title: "Dedans ou dehors ?", text: "Face à Internet, il est touché en quelques minutes par des robots : utile pour étudier, bruyant pour alerter. À l’intérieur, presque personne ne devrait le trouver. Une seule connexion y vaut donc un vrai regard. C’est là qu’il rend le plus service à une équipe réduite." },
      { title: "Le jeton piégé", text: "Une ligne inventée dans une base, un compte jamais utilisé, une clé d’accès cloud, un document qui appelle quand on l’ouvre. Pas de machine à entretenir. Chaque jeton est unique : celui qui sonne dit aussi où l’intrus a fouillé. Notez-les, sinon un collègue les prendra un jour pour de vrais comptes." },
      { title: "Les fausses alertes existent", text: "Le scanner de vulnérabilités, la sauvegarde, l’inventaire et l’indexation touchent à tout, leurres compris. On les connaît d’avance et on les écarte, chacun par son adresse et son horaire. Exclure « tout le réseau d’administration » serait offrir un couloir à l’intrus." },
      { title: "Un leurre pris ne doit pas nuire", text: "Réseau à part, sorties limitées, aucune vraie donnée, aucun mot de passe réutilisé, une surveillance placée hors du leurre. S’il sert à attaquer un tiers, on pourra vous demander des comptes. La cellule capitonnée (padded cell) va plus loin : l’IDS y détourne l’intrus déjà détecté." },
      { title: "Le droit derrière les mots", text: "Entrapment est un moyen de défense du droit américain : il vise surtout l’État, quand un agent a créé l’envie du délit. L’examen l’étend à l’entreprise. En France, les juges font une distinction voisine pour les agents publics : provoquer l’infraction n’est pas admis, une ruse pour la constater peut l’être. Le parallèle s’arrête là : consultez un juriste. Les adresses captées peuvent être des données personnelles." },
    ],
    specimen: { title: "Un leurre Cowrie a parlé (extrait du journal JSON)", lines: [
      { code: "\"eventid\": \"cowrie.login.success\"", note: "Une connexion réussie, dans le décor. Le leurre a accepté exprès." },
      { code: "\"timestamp\": \"2026-12-23T02:41:07.512803Z\"", note: "Deux heures quarante du matin, en UTC : trois heures quarante à Paris." },
      { code: "\"src_ip\": \"10.0.4.17\"", note: "Le détail qui réveille : une adresse interne. L’intrus est déjà dans la maison." },
      { code: "\"username\": \"svc-archives\"", note: "Ce compte est inventé. Son nom n’existe que dans un fichier piégé du serveur de partage." },
      { code: "\"password\": \"(jeton J-07)\"", note: "Le mot de passe déposé dans ce fichier, masqué ici. On sait donc quel dossier l’intrus a lu avant de venir." },
      { code: "\"sensor\": \"leurre-compta-02\", \"session\": \"a3f91c0b72de\"", note: "Quel leurre, et quelle session : de quoi retrouver tout ce qu’il a tapé ensuite." },
    ] },
    further: [
      { name: "NCSC (Royaume-Uni), la tromperie en cyberdéfense", url: "https://www.ncsc.gov.uk/blog-post/building-a-nation-scale-evidence-base-for-cyber-deception", why: "Jetons piégés pour alerter, leurres pour apprendre : ce que l’agence britannique attend de chacun, et de qui." },
      { name: "Cowrie, documentation", url: "https://docs.cowrie.org/en/latest/OUTPUT.html", why: "Un leurre libre pour SSH et Telnet, et la liste de tout ce qu’il enregistre." },
      { name: "Canarytokens, documentation", url: "https://docs.canarytokens.org/", why: "Des jetons piégés prêts à poser, pour comprendre l’idée en quelques minutes." },
    ],
  },
  "bac-a-sable": {
    points: [
      { title: "Ce que la vitre laisse voir", text: "Programmes lancés, fichiers et clés de registre créés, mémoire, appels au réseau. Internet est souvent simulé : le programme croit parler à son serveur. Laisser une vraie sortie montre la suite de l’attaque, mais l’adversaire apprend qu’on l’étudie. On la fait alors passer par une adresse sans lien avec la maison." },
      { title: "Trois façons de se taire", text: "ATT&CK (T1497) les range ainsi : contrôler le système (peu de mémoire, noms de matériel virtuel), chercher un humain (souris, historique, documents récents), jouer avec le temps (attendre une date, dormir). Réponses : un décor crédible, un faux utilisateur, une horloge que l’on accélère." },
      { title: "Retenir ou livrer ?", text: "Retenir protège mieux, et retarde chaque message de quelques minutes. Livrer puis retirer ne gêne personne, mais quelqu’un aura peut-être déjà ouvert. Le bon choix dépend du type de fichier : on retient ce qui peut s’exécuter, on laisse passer une image. Et quelqu’un peut débloquer une urgence." },
      { title: "Attention à ce que l’on y envoie", text: "Un site d’analyse ouvert à tous partage souvent les fichiers reçus avec ses abonnés. Y déposer un contrat ou un dossier médical, c’est le divulguer. L’adversaire surveille aussi ces services, et peut y découvrir que son outil est repéré. On cherche d’abord par l’empreinte, qui n’expose pas le contenu." },
      { title: "La pièce peut avoir une fuite", text: "Le bac repose sur l’isolement de la machine virtuelle. Des failles d’évasion d’hyperviseur ont existé. On l’installe donc à part, sans lien avec l’administration, à jour, et l’on détruit la machine après chaque essai. Un bac hébergé chez un tiers déplace ce risque, et vos fichiers avec lui." },
      { title: "Deux sens du même mot", text: "Le bac d’analyse sert à observer un moment, puis à jeter. Le bac d’exécution enferme une application en permanence : un onglet de navigateur ou une application de téléphone n’atteint que ce qu’on lui accorde. L’examen utilise aussi le mot pour un environnement d’essai, séparé de la production." },
    ],
    specimen: { title: "Le rapport d’une détonation", lines: [
      { code: "fichier   Facture_1182.docm   SHA-256 5f1c...a9e2", note: "L’empreinte est la clé de recherche : l’a-t-on déjà reçu, et qui l’a ouvert ?" },
      { code: "décor     Windows 11, Office, français, 12 documents récents", note: "Un décor proche des vrais postes. Un bureau vide trahirait le laboratoire." },
      { code: "00:04     WINWORD.EXE lance un interpréteur de commandes", note: "Quatre secondes après l’ouverture. Un document de facture n’en a pas besoin." },
      { code: "00:09     écrit dans le dossier Démarrage de l'utilisateur", note: "Il veut revenir à chaque ouverture de session : c’est la persistance (T1547.001)." },
      { code: "00:12     attente demandée : 600 000 ms, raccourcie à 0", note: "Dix minutes de sommeil, plus que la durée de l’analyse. Le bac a avancé l’horloge (T1497.003)." },
      { code: "00:13     question DNS : maj-bureau.example", note: "Caché derrière l’attente. Sans l’accélération, on n’aurait pas vu ce domaine." },
      { code: "verdict   malveillant   à chercher : empreinte, domaine", note: "Le résultat le plus utile n’est pas le mot « malveillant » : ce sont les traces à chercher dans toute la maison." },
    ] },
    further: [
      { name: "ANSSI, sas et station blanche", url: `${ANSSI}/profil-de-fonctionnalites-et-de-securite-sas-et-station-blanche-reseaux-non-classifies`, why: "Contrôler un fichier avant qu’il n’entre : les fonctions attendues d’un point de passage." },
      { name: "MITRE ATT&CK, Virtualization/Sandbox Evasion", url: "https://attack.mitre.org/techniques/T1497/", why: "Les façons connues de reconnaître un laboratoire, avec des exemples réels et datés." },
      { name: "CAPE, documentation", url: "https://capev2.readthedocs.io/en/latest/", why: "Un bac à sable libre : comment il est construit, isolé et remis à neuf." },
    ],
  },
  antimaliciel: {
    points: [
      { title: "Changer de visage", text: "Polymorphe : le programme chiffre son corps avec une clé nouvelle à chaque copie. Métamorphe : il réécrit son propre code. L’empreinte change, la signature simple échoue. Mais une fois déchiffré en mémoire, ou par ce qu’il fait, le premier se reconnaît encore. Le second demande surtout l’étude du comportement." },
      { title: "Sans fichier, pas sans trace", text: "Le programme vit dans la mémoire et se sert des outils du système (living off the land). Pour survivre au redémarrage, il se cache dans le registre, une tâche planifiée ou WMI. On le voit par les journaux de commandes, par l’interface AMSI, qui montre un script à l’antivirus juste avant son exécution, et par l’EDR." },
      { title: "Le rootkit ment au système", text: "Il modifie les réponses : le fichier n’apparaît pas, le processus non plus. Plus il est profond (noyau, démarrage, micrologiciel), moins un outil lancé sur la même machine est crédible. On compare avec une lecture faite de l’extérieur, depuis un support sain. Et en général, on réinstalle au lieu de nettoyer." },
      { title: "Trois façons d’écrire la liste", text: "Par chemin : simple, et sans valeur si l’utilisateur peut écrire dans le dossier. Par empreinte : exact, mais à refaire à chaque mise à jour. Par éditeur (signature) : tient dans la durée, et autorise tout ce que cet éditeur signe. On observe d’abord sans bloquer (mode audit), puis on applique." },
      { title: "Ce que la liste ne voit pas", text: "Un interpréteur autorisé exécute un script qui ne l’est pas. Une macro s’ouvre dans un logiciel permis. Une faille détourne un programme de confiance. La liste d’autorisation réduit beaucoup la surface, elle ne remplace ni les correctifs, ni les droits limités. Pensez aussi aux scripts et aux pilotes." },
      { title: "Le reste de la famille", text: "Bombe logique : attend une condition, comme le départ d’un nom de la paie. Porte dérobée : un accès caché. Réseau de zombies (botnet) : des machines aux ordres. Virus multipartite : plusieurs voies d’infection. Injecteur (dropper) : il dépose les autres. Canular (hoax) : pas de code, seulement un message qui fait agir." },
    ],
    specimen: { title: "Une règle YARA, écrite après l’analyse", lines: [
      { code: "rule Tamarin_Facture_1182 {", note: "YARA cherche des motifs dans des fichiers ou dans la mémoire. Cette règle vise le programme que la fausse facture a déposé, pas le document." },
      { code: "  meta: auteur = \"oumar\" date = \"2026-12-23\"", note: "Pour les humains. Sans effet sur la recherche." },
      { code: "  strings: $dom = \"maj-bureau.example\" ascii wide nocase", note: "Le domaine vu dans le bac à sable, dans les deux encodages courants, majuscules ou non." },
      { code: "           $nom = \"Global\\\\tam-1182\" ascii wide", note: "Un nom de verrou propre à ce programme. La double barre est la façon d’écrire une seule barre dans YARA." },
      { code: "  condition: uint16(0) == 0x5A4D and filesize < 2MB and all of them", note: "Le fichier commence par « MZ » (un programme Windows), pèse moins de 2 Mo et contient les deux textes." },
      { code: "}", note: "Trop stricte, la règle rate la variante suivante. Trop large, elle signale la moitié des logiciels." },
      { code: "$ yara -r facture.yar /mnt/logiciels-sains", note: "Premier essai, sur des logiciels sains : la bonne réponse est le silence. Ensuite seulement, on cherche dans la maison. L’option -r parcourt les sous-dossiers." },
    ] },
    further: [
      { name: "ANSSI, restrictions logicielles sous Windows", url: `${ANSSI}/mettre-en-oeuvre-une-politique-de-restrictions-logicielles-sous-windows`, why: "Construire une liste d’autorisation, étape par étape. Le guide date de 2017 : la méthode reste, les outils ont changé." },
      { name: "NIST SP 800-83 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/83/r1/final", why: "Les familles de programmes malveillants, la prévention et la conduite à tenir sur un poste." },
      { name: "YARA, écrire des règles", url: "https://yara.readthedocs.io/en/stable/writingrules.html", why: "Chaque mot de la règle ci-dessus, avec ses variantes." },
    ],
  },
  "services-surveillance": {
    points: [
      { title: "Des offres à ne pas mélanger", text: "MSSP : il administre des équipements et transmet des alertes. MDR : il enquête et réagit, souvent avec ses propres outils. Centre partagé : lui la nuit, vous le jour. Contrat de réponse (retainer) : des enquêteurs réservés d’avance pour le jour de la crise. Filtrage des attaques par saturation (DDoS scrubbing) : le trafic passe chez lui et revient trié. Lisez ce qui est promis, pas le sigle de la brochure." },
      { title: "Un délai de quoi ?", text: "« Réponse en 15 minutes » peut vouloir dire une lecture automatique, un analyste qui regarde, ou quelqu’un qui vous appelle. Le contrat nomme le début, la fin et la gravité visée. Aucun prestataire sérieux ne garantit de tout détecter. Il peut garantir des délais, une couverture, et des tests réguliers." },
      { title: "Qui a le droit de couper ?", text: "Une matrice RACI, écrite avant : ce qu’il fait seul (isoler un poste), ce qui demande un accord (un serveur vital), ce qu’il ne touche pas. Avec deux numéros à appeler la nuit, et ce qui se passe si aucun ne répond. Sans cela, il regarde l’attaque avancer en cherchant qui réveiller." },
      { title: "Vos journaux partent chez lui", text: "Ils contiennent des noms, des adresses, parfois plus. Il est donc sous-traitant au sens du RGPD : contrat de l’article 28, pays d’hébergement, sous-traitants suivants, durée, cloisonnement entre clients, restitution puis effacement. On filtre avant l’envoi ce dont il n’a pas besoin." },
      { title: "Une porte de plus", text: "Il a des accès étendus chez des dizaines de clients : une cible de choix. Comptes nominatifs, second facteur, passage par votre bastion, droits ouverts pour la durée d’une tâche. Et vos propres journaux de ses actions, qu’il ne peut pas effacer. La directive NIS 2 vise d’ailleurs ces prestataires." },
      { title: "Choisir et vérifier", text: "En France, l’ANSSI qualifie des prestataires de détection (PDIS) et de réponse (PRIS). Un rapport SOC 2 de type 2 dit si ses contrôles ont fonctionné sur une période. Ensuite, éprouvez-le : un exercice surprise, et vous mesurez le temps réel entre l’action simulée et l’appel. Le papier ne sonne pas la nuit." },
    ],
    specimen: { title: "Des clauses qui comptent", lines: [
      { code: "4.1  Alerte critique : appel téléphonique sous 15 minutes, 24 h/24, 7 j/7.", note: "Un canal, un délai, une gravité. « Dans les meilleurs délais » ne se mesure pas." },
      { code: "4.2  Le délai court dès la création de l'alerte par l'outil.", note: "Sans cette phrase, le compteur pourrait partir quand un analyste ouvre enfin l’alerte." },
      { code: "5.3  Le Prestataire isole seul un poste. Pour un serveur de l'annexe B : accord du Client.", note: "Le droit d’agir, réglé d’avance, avec la liste des exceptions." },
      { code: "7.1  Violation de données chez le Prestataire : information sous 24 heures.", note: "Il vous faut ce temps : votre propre délai vers la CNIL, 72 heures, part en principe quand il vous informe (CEPD, lignes directrices 9/2022)." },
      { code: "8.2  Accès par comptes nominatifs, second facteur et bastion du Client.", note: "On saura quelle personne a agi. Le journal reste chez vous." },
      { code: "9.4  Fin de contrat : journaux et règles rendus en format ouvert sous 30 jours, puis effacés.", note: "La sortie se négocie à l’entrée. Sans vos règles de détection, vous repartiriez de zéro." },
      { code: "11.  Un test non annoncé par an, choisi par le Client.", note: "La seule clause qui vérifie toutes les autres d’un coup." },
    ] },
    further: [
      { name: "ANSSI, maîtriser les risques de l’infogérance", url: `${ANSSI}/externalisation-et-securite-des-systemes-dinformation-un-guide-pour-maitriser-les`, why: "Le guide de 2010 : perte de maîtrise, accès à distance, clauses à prévoir. Il reste une bonne liste de départ." },
      { name: "CNIL, gérer la sous-traitance", url: "https://www.cnil.fr/fr/securite-gerer-la-sous-traitance", why: "Ce que le contrat doit dire quand un tiers voit des données personnelles." },
      { ...ANSSI_CLES, why: "Faire soi-même, confier ou partager : les questions à trancher par la direction." },
    ],
  },
};
