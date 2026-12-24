import type { Details } from "../types";
import { RULES } from "./b-details-rules";

/** Domain 8, "Allons dans les détails". Rooms quai and failles here, regles next door. */

const EXTERNAL = { name: "ANSSI, externalisation et sécurité des systèmes d’information", url: "https://messervices.cyber.gouv.fr/guides/externalisation-et-securite-des-systemes-dinformation-un-guide-pour-maitriser-les" };
const ANSSI_WEB = { name: "ANSSI, sécuriser un site web", url: "https://messervices.cyber.gouv.fr/guides/securiser-un-site-web" };

export const DETAILS: Record<string, Details> = {
  "logiciel-commerce": {
    points: [
      { title: "Des preuves de force inégale", text: "Un questionnaire rempli par l’éditeur est une déclaration. Un rapport de test indépendant, un rapport SOC 2 de type 2 ou un certificat selon les Critères communs en disent davantage. Regardez chaque fois la date, la version et le périmètre : une évaluation de la version 6 ne porte pas sur la version 8." },
      { title: "Un séquestre qui sert vraiment", text: "Le dépôt contient le code de la version installée, les outils pour le compiler, les dépendances et la documentation. Quelqu’un a déjà reconstruit le produit à partir de lui. Le contrat liste les cas de remise (release conditions) : faillite, arrêt du support, manquement grave. Il donne aussi le droit de modifier le code." },
      { title: "EOL et EOS", text: "À l’examen : fin de vie (end of life), l’éditeur ne vend plus le produit ; fin de support (end of support), il ne le corrige plus. Les éditeurs emploient ces sigles chacun à leur façon. Faites donc écrire une seule chose : la date du dernier correctif de sécurité." },
      { title: "Le règlement européen", text: "Cyber Resilience Act, (UE) 2024/2847 : le fabricant traite les failles pendant une période d’assistance d’au moins cinq ans, sauf usage attendu plus court. La date de fin est indiquée à l’achat. Signalement des failles exploitées depuis le 11 septembre 2026, application complète le 11 décembre 2027. Exceptions, dont dispositifs médicaux, véhicules, aviation, libre non commercial, certains services en ligne." },
      { title: "Diligence, puis soin", text: "Se renseigner sur l’éditeur avant de signer relève de la due diligence. Appliquer ses correctifs, suivre ses alertes et tenir le contrat relèvent du due care. L’évaluation d’avant la signature ne dispense donc pas d’une revue chaque année, plus tôt si l’éditeur est racheté ou attaqué." },
      { title: "Adapter, c’est s’engager", text: "Un paramétrage survit en général aux mises à jour. Un code modifié pour vous, beaucoup moins : il faut le reprendre à chaque version, et le support peut cesser de s’appliquer. Face à un développement sur mesure, comparez le coût sur toute la vie du produit, pas le prix d’achat." },
    ],
    specimen: { title: "Sept clauses d’un contrat d’édition", lines: [
      { code: "7.1 Correctifs de sécurité fournis jusqu'au 31/12/2032", note: "Une date, pas une formule comme « durée raisonnable ». Elle va dans l’inventaire, et le remplacement se prépare avant elle." },
      { code: "7.2 Faille critique : contournement sous 72 h, correctif sous 14 jours", note: "Deux délais, car le correctif demande des essais. Le contrat précise ce que « critique » veut dire, et quand le délai commence." },
      { code: "7.3 Faille exploitée : le client est prévenu sous 48 h", note: "Sans cette ligne, on l’apprend parfois par la presse." },
      { code: "9.1 Séquestre : dépôt à chaque version majeure, reconstruit une fois par an", note: "Un dépôt jamais reconstruit est une promesse. L’essai annuel la vérifie." },
      { code: "9.2 Remise du dépôt : liquidation, ou support arrêté avant terme", note: "Les cas de remise. Le juriste vérifie que la clause tient dans le droit des faillites du pays." },
      { code: "11 Audit : une fois par an, ou rapport SOC 2 type 2 de moins de 12 mois", note: "Un gros éditeur ouvre rarement ses portes à chaque client. Le rapport d’un auditeur indépendant remplace la visite." },
      { code: "14 Sortie : export CSV et JSON sous 30 jours, puis attestation d'effacement", note: "Le format compte autant que le délai : un export illisible ailleurs ne sert à rien." },
    ] },
    further: [
      { name: "NIST SP 800-161 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final", why: "Gérer le risque de la chaîne d’approvisionnement : questions, rôles, clauses." },
      { name: "ANSSI, solutions certifiées et qualifiées", url: "https://cyber.gouv.fr/offre-de-service/solutions-certifiees-et-qualifiees/", why: "Ce que vaut un visa de sécurité, et la liste des produits qui en ont un." },
      { name: "Règlement (UE) 2024/2847, dit Cyber Resilience Act", url: "https://eur-lex.europa.eu/eli/reg/2024/2847/oj/fra", why: "En français. Article 2 : les exceptions. Article 13 : la période d’assistance. Article 69 : les produits déjà vendus." },
    ],
  },
  "logiciel-libre": {
    points: [
      { title: "Quatre familles de licences", text: "Permissive (MIT, BSD, Apache 2.0) : garder les mentions. Copyleft faible (MPL 2.0, LGPL) : partager les changements faits à la bibliothèque. Copyleft fort (GPL) : l’œuvre dérivée que l’on distribue passe sous GPL. AGPL : offrir une version modifiée à travers un réseau oblige aussi à en proposer les sources." },
      { title: "Distribuer, le mot qui change tout", text: "Avec la GPL, un usage interne ou un service en ligne n’oblige pas à publier. Livrer un programme ou une application mobile, si. Deux licences peuvent aussi ne pas se combiner : selon la FSF, du code sous Apache 2.0 et du code sous GPL version 2 seulement ne peuvent pas être livrés ensemble dans un même programme." },
      { title: "Prendre le pouls d’un projet", text: "Contact de sécurité, revue du code, versions signées, activité récente, nombre de mainteneurs. L’outil libre OpenSSF Scorecard note ces signes de 0 à 10. Ce sont des indices, pas un verdict : un petit projet stable et fini peut être peu actif et sain." },
      { title: "Figer, vérifier, patienter", text: "Un fichier de verrouillage garde la version exacte et l’empreinte de chaque paquet. Depuis npm 12, en juillet 2026, les scripts d’installation des dépendances ne tournent plus sans accord. Attendre quelques jours avant de prendre une version toute neuve aide aussi : beaucoup de paquets piégés sont repérés et retirés vite." },
      { title: "Trois entrées différentes", text: "Un nom presque juste (typosquatting). Le nom d’un paquet interne, publié dehors (dependency confusion). Le compte volé d’un vrai mainteneur : le nom est le bon, le code ne l’est plus. Fixer le registre arrête la deuxième. Contre la troisième, il faut le verrouillage, le délai et la preuve de provenance." },
      { title: "Une faille au troisième étage", text: "Elle est dans la bibliothèque de votre bibliothèque. Vous attendez que l’intermédiaire publie, vous imposez une version corrigée, ou vous vous passez de la fonction. Corriger une copie chez vous (fork) est possible, mais vous en devenez le mainteneur : chaque version suivante sera à reprendre." },
    ],
    specimen: { title: "Installer sans se tromper de source", lines: [
      { code: ".npmrc            @tamarin:registry=https://npm.tamarin.example/", note: "Tout paquet du groupe @tamarin se cherche dans ce registre, et là seulement. C’est la réponse directe à l’homonyme public." },
      { code: ".npmrc            min-release-age=7", note: "npm écarte les versions publiées depuis moins de sept jours. Un correctif urgent demandera une exception." },
      { code: "package-lock.json \"version\": \"4.2.1\", \"integrity\": \"sha512-9f3K...Tg==\"", note: "La version exacte et son empreinte. Un paquet au contenu différent ne s’installe pas." },
      { code: "npm ci", note: "Installe ce que dit le fichier de verrouillage, et s’arrête s’il ne correspond plus à package.json. « npm install », lui, peut le modifier." },
      { code: "npm audit signatures", note: "Vérifie la signature du registre et, quand elles existent, les attestations de provenance : quel dépôt et quelle chaîne ont produit le paquet." },
      { code: "pip install --index-url https://pypi.tamarin.example/simple/ -r exigences.txt", note: "Remplace le registre public. Avec --extra-index-url, il s’ajouterait : pip prendrait alors la version la plus haute des deux, et c’est ainsi que la confusion arrive." },
    ] },
    further: [
      { name: "ANSSI, sélection d’un logiciel libre", url: "https://messervices.cyber.gouv.fr/guides/selection-dun-logiciel-libre", why: "Deux pages de critères : activité, traitement des failles, dépendances, soutien." },
      { name: "OpenSSF, évaluer un logiciel libre", url: "https://best.openssf.org/Concise-Guide-for-Evaluating-Open-Source-Software", why: "Une liste de questions à se poser avant d’ajouter une dépendance." },
      { name: "SPDX, liste des licences", url: "https://spdx.org/licenses/", why: "Le nom court et le texte exact de chaque licence, tels qu’on les écrit dans une SBOM." },
    ],
  },
  "nomenclature-logicielle": {
    points: [
      { title: "Dix-sept champs depuis 2026", text: "En juillet 2026, la CISA, l’ANSSI et d’autres agences ont publié un nouveau socle, qui remplace les sept champs de la NTIA (2021). Neuf champs décrivent la liste : auteur, signature, outil, date, contexte de production… Huit décrivent chaque composant, dont l’empreinte et la licence, qui sont nouvelles." },
      { title: "Tirée du code, de la construction ou du binaire", text: "Avant la construction, la liste montre ce que l’on a demandé. Pendant, ce qui a été assemblé. Après, ce qu’un outil a su reconnaître dans le programme. Les trois diffèrent souvent. Le champ « generation context » dit laquelle vous lisez." },
      { title: "Tout tient à l’identifiant", text: "« log4j » ne suffit pas à une machine. Un purl (package URL) ou un CPE relie le composant aux bases de failles. Un nom mal choisi donne de fausses alertes, ou pire, un silence : le composant est bien là, et personne ne fait le rapprochement." },
      { title: "VEX : quatre réponses", text: "Not affected, affected, fixed, under investigation. « Not affected » doit être justifié : le code en cause est absent, ou jamais appelé. C’est l’affirmation de celui qui l’écrit. On vérifie donc qui l’a signée, et l’on garde un œil sur les « under investigation »." },
      { title: "Ce que la liste ne voit pas", text: "Une faille encore inconnue, un mauvais réglage, un service appelé à distance, un bout de code recopié sans être déclaré. Quand une information manque, le socle de 2026 demande de l’écrire : « inconnu », ou « non communiqué ». Un trou signalé vaut mieux qu’une liste qui a l’air complète." },
      { title: "Obligatoire ?", text: "Le socle de 2026 ne crée pas d’obligation. Le règlement (UE) 2024/2847, oui : à partir du 11 décembre 2027, le fabricant tient une SBOM lisible par une machine, avec au moins les dépendances de premier niveau, dans sa documentation technique. Il n’est pas tenu de la publier. À vous de la demander au contrat." },
    ],
    specimen: { title: "Une SBOM CycloneDX, en extraits", lines: [
      { code: "\"bomFormat\": \"CycloneDX\", \"specVersion\": \"1.7\", \"version\": 3", note: "Le format, sa version, puis la version de cette liste : la troisième pour le même produit." },
      { code: "\"metadata\": { \"timestamp\": \"2026-12-23T08:15:00Z\", \"lifecycles\": [{ \"phase\": \"build\" }] }", note: "Produite pendant la construction : elle montre ce qui a été assemblé." },
      { code: "\"purl\": \"pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1\"", note: "L’identifiant complet : écosystème Maven, groupe, nom, version. C’est lui que l’on compare aux avis de sécurité." },
      { code: "\"licenses\": [{ \"license\": { \"id\": \"Apache-2.0\" } }]", note: "Le nom court vient de la liste SPDX, même dans un fichier CycloneDX." },
      { code: "{ \"ref\": \"rapports@5.2.0\", \"dependsOn\": [\"log4j-core@2.14.1\"] }", note: "Le portail utilise « rapports », qui utilise log4j-core. Une dépendance indirecte, que personne n’a choisie." },
      { code: "\"id\": \"CVE-2021-44228\", \"analysis\": { \"state\": \"not_affected\",", note: "Un avis VEX, placé ici dans le même fichier. La faille Log4Shell touche bien la version 2.14.1, mais ce produit se déclare non atteint." },
      { code: "  \"justification\": \"code_not_reachable\" }", note: "La raison : le code en cause n’est jamais appelé. À confirmer avec l’éditeur, et à revoir à chaque version." },
    ] },
    further: [
      { name: "CISA, ANSSI et partenaires, éléments minimaux d’une SBOM (2026)", url: "https://www.cisa.gov/resources-tools/resources/2026-minimum-elements-software-bill-materials-sbom", why: "Les dix-sept champs, leur définition, et ce qui a changé depuis 2021." },
      { name: "CycloneDX, la spécification", url: "https://cyclonedx.org/specification/overview/", why: "Le modèle complet : composants, services, dépendances, failles." },
      { name: "OpenVEX", url: "https://github.com/openvex/spec", why: "Les quatre états et les justifications admises, en quelques pages." },
    ],
  },
  "services-heberges": {
    points: [
      { title: "Ce que le contrat nomme", text: "Les pays où dorment les données, les sous-traitants du prestataire, le délai d’alerte en cas d’incident, les journaux que vous pourrez lire, le droit d’audit ou le rapport qui le remplace, la réversibilité, l’effacement. Le niveau de service (SLA) parle surtout de disponibilité. La sécurité s’écrit à côté." },
      { title: "SOC 2, type 1 ou type 2", text: "Type 1 : les contrôles sont bien conçus, à une date. Type 2 : ils ont fonctionné pendant une période, souvent de six à douze mois. Lisez l’avis, les exceptions, puis la liste des contrôles que le rapport suppose faits par le client (complementary user entity controls) : ceux-là sont à vous." },
      { title: "Partir, selon le Data Act", text: "Dans l’Union, le règlement (UE) 2023/2854 s’applique depuis le 12 septembre 2025. Changer de fournisseur cloud : préavis de deux mois au plus, transition de 30 jours au plus (sept mois si la technique l’impose), puis 30 jours au moins pour récupérer ses données. Plus de frais de changement à partir du 12 janvier 2027. Il existe des exceptions, et une réforme, encore en discussion, pourrait en ajouter." },
      { title: "L’intégration oubliée", text: "Un employé relie un outil à la messagerie et clique sur « autoriser ». L’outil reçoit un jeton OAuth, qui peut survivre à un changement de mot de passe, selon le service. Limitez qui peut donner cet accord, relisez la liste des applications autorisées, révoquez ce qui ne sert plus." },
      { title: "Un développement confié à d’autres", text: "Au contrat : un référentiel précis (ASVS, niveau 2), l’accès au dépôt, des tests par un tiers, une règle sur les composants libres, les droits sur le code. Le code reçu passe les mêmes contrôles que celui de la maison. Les données de test sont fictives." },
      { title: "Le risque de concentration", text: "Dix services de dix marques peuvent dormir chez le même hébergeur, dans la même région. Notez l’hébergeur derrière chaque service. Une seule panne pourrait en arrêter plusieurs, y compris celui qui devait servir de secours." },
    ],
    specimen: { title: "La fiche d’un service, dans le registre de Lina", lines: [
      { code: "service: planning.example | type: SaaS | propriétaire: Sena", note: "Un propriétaire du métier, qui répond des accès et du renouvellement." },
      { code: "données: noms, horaires | santé: non | pays: FR, DE", note: "Ce qui s’y trouve décide des exigences. Si une donnée de santé y entre un jour, la fiche doit changer." },
      { code: "connexion: SSO obligatoire | comptes locaux: 1 (secours, au coffre)", note: "Un départ se traite à un seul endroit. Le compte de secours sert si le SSO tombe, et son usage déclenche une alerte." },
      { code: "intégration: messagerie, calendar.readonly, revue le 14/11/2026", note: "Le droit accordé au service : lire l’agenda, pas écrire de courriels. La date dit quand on l’a relu." },
      { code: "preuve: SOC 2 type 2, du 01/07/2025 au 30/06/2026, 1 exception", note: "Une période complète, et une exception à suivre : on demande au fournisseur ce qu’il a corrigé." },
      { code: "incident: alerte sous 24 h | contact: securite@planning.example", note: "Vous restez responsable du traitement : ce délai vous laisse le temps de tenir les 72 heures du RGPD." },
      { code: "sortie: export CSV essayé le 03/10/2026 | effacement sous 30 jours", note: "Un export essayé vaut mieux qu’un export promis." },
    ] },
    further: [
      { ...EXTERNAL, why: "Les risques de l’infogérance et des clauses types. Le guide date de 2010, la démarche reste bonne." },
      { name: "CNIL, gérer la sous-traitance", url: "https://www.cnil.fr/fr/securite-gerer-la-sous-traitance", why: "Ce que le contrat doit prévoir quand des données personnelles partent chez un prestataire." },
      { name: "Règlement (UE) 2023/2854, dit Data Act", url: "https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=OJ:L_202302854", why: "Les articles 23 à 31 : changer de fournisseur, délais, frais, exceptions." },
    ],
  },
  "injection-sql": {
    points: [
      { title: "Préparer, ce qui se passe vraiment", text: "La base reçoit d’abord le modèle et l’analyse. Les valeurs arrivent ensuite, dans un champ séparé du protocole : elles ne repassent pas par l’analyseur SQL. Certains pilotes imitent ce fonctionnement en échappant eux-mêmes les valeurs avant l’envoi. Bien fait, c’est sûr, mais la garantie tient alors au pilote et à son réglage." },
      { title: "Là où un paramètre ne va pas", text: "Un nom de table, de colonne ou le mot DESC ne peuvent pas être des paramètres. On compare le choix du visiteur à une liste fixe, et l’on écrit dans la requête la valeur de la liste, pas la sienne." },
      { title: "Un ORM n’est pas un vaccin", text: "Les outils qui écrivent le SQL à votre place préparent en général les requêtes. Presque tous gardent une porte vers le SQL brut, et le défaut revient par là. Même chose pour une procédure stockée : si elle assemble du texte puis l’exécute, elle est aussi vulnérable que le reste." },
      { title: "À l’aveugle", text: "Sans message d’erreur ni résultat à l’écran, un attaquant peut encore poser des questions auxquelles la page répond par oui ou par non, en changeant un peu ou en tardant (blind SQL injection). Masquer les erreurs est utile, mais ne fait que le ralentir." },
      { title: "En deux temps", text: "Un nom est enregistré proprement, par une requête préparée. La nuit, un autre programme le relit et le colle dans une requête (second-order injection). Une donnée de votre propre base mérite la même prudence que celle d’un visiteur." },
      { title: "Toute une famille", text: "L’injection est 5e du Top 10 de l’OWASP de 2025, qui y range aussi la XSS. L’injection SQL est 3e du CWE Top 25 de 2026, la commande système 2e. LDAP, XPath, NoSQL, ligne de commande : partout, la parade est de séparer l’ordre de la donnée." },
    ],
    specimen: { title: "La même recherche, mal puis bien écrite (Python, PostgreSQL)", lines: [
      { code: "sql = \"SELECT nom, offre FROM adherent WHERE nom = '\" + saisie + \"'\"", note: "À proscrire. Le texte du visiteur devient un morceau de la commande." },
      { code: "SELECT nom, offre FROM adherent WHERE nom = 'D'Almeida'", note: "Ce que la base reçoit pour un nom tout à fait honnête. L’apostrophe ferme le texte trop tôt." },
      { code: "ERROR:  syntax error at or near \"Almeida\"", note: "Dans le journal de PostgreSQL. Une erreur de ce genre dit qu’une requête est assemblée à la main quelque part : à corriger avant qu’un autre la trouve." },
      { code: "cur.execute(\"SELECT nom, offre FROM adherent WHERE nom = %s\", (saisie,))", note: "La valeur part à part. Ici %s est un emplacement pour le pilote, pas un formatage Python : pas de guillemets autour." },
      { code: "cur.execute(f\"SELECT nom, offre FROM adherent WHERE nom = '{saisie}'\")", note: "À proscrire aussi. La fonction est la bonne, mais Python a collé le texte avant qu’elle le reçoive." },
      { code: "colonne = {\"nom\": \"nom\", \"date\": \"cree_le\"}.get(tri, \"nom\")", note: "Pour trier : le visiteur choisit une clé, le programme fournit le nom de la colonne. Une clé inconnue donne le tri par défaut." },
      { code: "GRANT SELECT (nom, offre, cree_le) ON adherent TO portail_lecture;", note: "Le compte du portail lit trois colonnes et n’écrit rien. Par lui, une faille oubliée ne pourra ni modifier la table ni lire le reste." },
    ] },
    further: [
      { name: "OWASP, prévenir l’injection SQL", url: "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html", why: "Les parades classées, avec un exemple par langage." },
      { name: "ANSSI, bases de données relationnelles", url: "https://messervices.cyber.gouv.fr/guides/bases-de-donnees-relationnelles", why: "L’essentiel en français : comptes, cloisonnement, journaux." },
      { name: "PostgreSQL, la commande PREPARE", url: "https://docs.postgresql.fr/current/sql-prepare.html", why: "Ce que fait la base d’une requête préparée, dans la documentation traduite." },
    ],
  },
  "injection-script": {
    points: [
      { title: "À chaque endroit son encodage", text: "Dans le texte d’une page, < devient &lt;. Dans un attribut, toujours entre guillemets, on encode aussi les guillemets. Dans un script, la donnée passe en JSON, et < y est encodé. Dans un lien, on vérifie en plus que l’adresse commence par https. Un encodage juste au mauvais endroit ne protège pas." },
      { title: "Ce que font les cadres modernes", text: "React, Angular et Vue encodent par défaut ce qu’ils affichent comme du texte. Leurs portes de sortie ont des noms : dangerouslySetInnerHTML, bypassSecurityTrustHtml, v-html. On les cherche à chaque revue de code. Un lien fourni par un visiteur reste aussi à contrôler." },
      { title: "Quand il faut vraiment du HTML", text: "Un éditeur de texte doit garder le gras et les listes. On nettoie alors le HTML avec une bibliothèque tenue à jour, comme DOMPurify, qui garde ce qui est permis et retire le reste. Un filtre écrit à la maison oublie des cas." },
      { title: "Une CSP stricte", text: "Une liste de domaines permis se contourne souvent. La forme conseillée donne à chaque réponse un nonce, un nombre imprévisible que portent les scripts légitimes. Autoriser 'unsafe-inline' sans nonce ni empreinte vide la politique de son intérêt. On commence en mode « Report-Only », qui signale sans bloquer." },
      { title: "Trusted Types, contre la forme DOM", text: "Le navigateur n’accepte plus un simple texte dans innerHTML : il faut un objet produit par une règle déclarée, qui nettoie. Tous les grands navigateurs le comprennent depuis février 2026. Le code à relire se réduit alors à quelques fonctions." },
      { title: "Jusqu’où va un script injecté", text: "Il lit la page, agit avec la session, affiche un faux formulaire, appelle votre API depuis le bon site. Le jeton anti-CSRF ne l’arrête pas, puisqu’il peut le lire. HttpOnly lui cache le cookie, rien de plus. La XSS est au 1er rang du CWE Top 25 de 2026, comme en 2025." },
    ],
    specimen: { title: "De la page dangereuse aux en-têtes qui la gardent", lines: [
      { code: "zone.innerHTML = message;", note: "À proscrire avec un texte venu d’ailleurs : le navigateur y lit des balises." },
      { code: "zone.textContent = message;", note: "Le même texte, affiché comme du texte. Rien n’est interprété." },
      { code: "&lt;script&gt;alert(1)&lt;/script&gt;", note: "Le cas d’école de tous les manuels, une fois encodé. Le lecteur voit ces signes à l’écran, rien ne s’exécute." },
      { code: "Content-Security-Policy: script-src 'nonce-b7Qm...x2w=' 'strict-dynamic'; object-src 'none'; base-uri 'none'", note: "Seuls les scripts qui portent ce nonce tournent, et ceux qu’ils chargent eux-mêmes ('strict-dynamic'). Pas de greffon, pas de changement de l’adresse de base." },
      { code: "<script nonce=\"b7Qm...x2w=\" src=\"/portail.js\"></script>", note: "Un script de la maison. Le nonce change à chaque réponse : un script injecté ne peut pas le connaître d’avance." },
      { code: "Set-Cookie: __Host-sid=8f2c...; Path=/; Secure; HttpOnly; SameSite=Lax", note: "HttpOnly : le cookie de session est invisible pour JavaScript." },
      { code: "Content-Security-Policy-Report-Only: require-trusted-types-for 'script'", note: "Mode d’essai de Trusted Types : les écarts s’affichent dans la console du navigateur, rien n’est bloqué. Pour les recevoir, on ajoute une adresse de rapport." },
    ] },
    further: [
      { name: "OWASP, prévenir la XSS", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html", why: "La règle d’encodage de chaque endroit, et les endroits où ne jamais rien écrire." },
      { ...ANSSI_WEB, why: "Un guide complet en français : CSP, cookies, textContent, isolation." },
      { name: "MDN, Content Security Policy", url: "https://developer.mozilla.org/fr/docs/Web/HTTP/Guides/CSP", why: "Chaque directive, avec des exemples et la façon de la mettre en service." },
    ],
  },
  "falsification-requete": {
    points: [
      { title: "Pourquoi le jeton marche", text: "Le serveur crée un nombre imprévisible, le lie à la session et le place dans le formulaire (synchronizer token). L’autre site peut faire partir une requête, mais la règle de même origine l’empêche de lire la page, donc le jeton. Sans mémoire côté serveur, on utilise un cookie doublé, signé et lié à la session." },
      { title: "SameSite, utile et incomplet", text: "Strict : le cookie ne part jamais depuis un autre site. Lax : il part si l’on suit un lien, pas avec un formulaire POST. None : il part aussi depuis les autres sites, et exige Secure. Lax ne protège pas une action faite en GET, et un sous-domaine compromis compte comme le même site. Tous les navigateurs n’ont pas Lax par défaut : écrivez-le." },
      { title: "Ce que le navigateur annonce", text: "L’en-tête Sec-Fetch-Site dit si la demande vient du même site ou d’ailleurs. Tous les grands navigateurs l’envoient depuis mars 2023, et une page ne peut pas le falsifier. Le serveur écarte les demandes « cross-site » qui modifient quelque chose. On garde le contrôle d’Origin pour les anciens navigateurs." },
      { title: "SSRF : le nom peut mentir", text: "On vérifie le nom, puis la bibliothèque le résout une seconde fois : entre les deux, il peut désigner une adresse interne (DNS rebinding). On résout une fois, on vérifie que l’adresse n’est ni privée ni locale, on se connecte à celle-là. Les redirections sont coupées, ou vérifiées à leur tour." },
      { title: "Les identifiants d’une machine cloud", text: "Sur AWS, la version 2 du service de métadonnées (IMDSv2) demande d’abord un jeton par une requête PUT, puis l’exige dans un en-tête. Une SSRF ordinaire, qui ne choisit que l’adresse, n’y arrive pas. Encore faut-il rendre cette version obligatoire : sinon la première peut encore répondre." },
      { title: "Isoler ce qui sort", text: "Le service d’aperçu tourne à part, sans droits cloud, derrière un relais sortant (egress proxy) qui ne connaît que les destinations utiles. Dans son Top 10 de 2025, l’OWASP range CSRF et SSRF dans la première catégorie, le contrôle d’accès défaillant. Pour les API, la SSRF est le risque API7 de 2023." },
    ],
    specimen: { title: "Deux demandes forgées, et ce qui les arrête", lines: [
      { code: "<input type=\"hidden\" name=\"csrf\" value=\"q7Vd...K2s\">", note: "CSRF. Le jeton attendu dans le formulaire de virement. Un autre site ne peut pas le deviner." },
      { code: "Sec-Fetch-Site: cross-site", note: "Ajouté par le navigateur : ce POST part d’un autre site. Pour une action qui modifie, le serveur s’arrête là." },
      { code: "HTTP/1.1 403 Forbidden", note: "Pas de jeton valable, pas de virement. L’essai est noté au journal." },
      { code: "GET http://169.254.169.254/latest/meta-data/ -> 401 Unauthorized", note: "SSRF. Le service de métadonnées, réglé sur IMDSv2, ne répond pas à une demande sans jeton." },
      { code: "aws ec2 modify-instance-metadata-options --instance-id i-0123456789abcdef0 --http-tokens required --http-put-response-hop-limit 1", note: "Le réglage qui rend la version 2 obligatoire. Avec une portée d’un seul saut, la réponse au PUT ne va pas plus loin que la machine." },
      { code: "iptables -A OUTPUT -d 169.254.169.254 -m owner --uid-owner apercu -j DROP", note: "Une couche de plus : le compte système « apercu » ne peut pas joindre cette adresse, quoi que demande l’application." },
    ] },
    further: [
      { name: "OWASP, prévenir le CSRF", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html", why: "Jeton, Sec-Fetch-Site, SameSite et ses limites, avec du code." },
      { name: "OWASP, prévenir la SSRF", url: "https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html", why: "Deux cas bien distincts : destinations connues, ou n’importe quelle adresse." },
      { ...ANSSI_WEB, why: "Les cookies, SameSite et la règle de même origine, en français." },
    ],
  },
  "debordement-tampon": {
    points: [
      { title: "La pile et le tas", text: "La pile (stack) range les variables locales et les adresses de retour. Le tas (heap) range ce que l’on réserve à la demande. Déborder sur la pile vise l’adresse de retour ; sur le tas, les objets voisins et leurs pointeurs. Le canari de pile ne surveille pas le tas." },
      { title: "Comment vit un canari", text: "Une valeur tirée au hasard au lancement, posée à l’entrée de la fonction, comparée à la sortie. Sous Linux, son premier octet vaut zéro, ce qui gêne les copies de texte. Il est contourné si une autre faille en révèle la valeur, ou si l’écriture saute par-dessus. Et la comparaison n’a lieu qu’à la fin : entre-temps, une variable voisine a pu être modifiée." },
      { title: "ASLR a besoin d’aide", text: "Un programme compilé sans PIE garde son propre code à une adresse fixe. En 32 bits, les positions possibles sont peu nombreuses. Et une seule adresse révélée permet souvent de retrouver toutes celles du même bloc. Un service qui crée des enfants par fork leur donne à tous la même disposition." },
      { title: "DEP, et la réponse des attaquants", text: "DEP, ou bit NX, interdit d’exécuter une zone de données. On a donc appris à enchaîner des bouts de code déjà présents dans le programme : return-oriented programming (ROP). La riposte est une seconde pile tenue par le processeur (shadow stack) et la vérification des points d’arrivée (CFI)." },
      { title: "Les cousins", text: "Lecture hors limites : rien n’est écrit, des secrets sortent, comme avec Heartbleed en 2014. Entier qui déborde : la taille calculée devient minuscule, et la copie reste énorme. Décalage d’un seul octet (off by one). Usage après libération (use after free), 9e du CWE Top 25 de 2026." },
      { title: "Le trouver avant les autres", text: "Le fuzzing envoie des entrées absurdes. AddressSanitizer arrête le programme, pendant les essais, dès le premier accès hors limites. L’analyse statique repère strcpy, sprintf, gets. Rust, Go ou Java contrôlent les limites, sauf dans les zones « unsafe » et dans les bibliothèques en C qu’ils appellent." },
    ],
    specimen: { title: "Un nom trop long, en C, sur Linux", lines: [
      { code: "char nom[16];", note: "Seize octets sur la pile, zéro final compris : quinze lettres sans accent au plus." },
      { code: "strcpy(nom, saisie);", note: "À proscrire. La copie s’arrête au zéro final de la saisie, pas à la fin de la case." },
      { code: "int n = snprintf(nom, sizeof nom, \"%s\", saisie);", note: "Écrit seize octets au plus, zéro final compris. Si n vaut 16 ou plus, le texte a été coupé : il faut le tester." },
      { code: "gcc -O2 -fstack-protector-strong -U_FORTIFY_SOURCE -D_FORTIFY_SOURCE=3 -fPIE -pie -Wl,-z,noexecstack,-z,relro,-z,now nom.c -o nom", note: "Canari, contrôles ajoutés à certaines copies, code déplaçable pour l’ASLR, pile non exécutable, table des fonctions en lecture seule." },
      { code: "*** stack smashing detected ***: terminated", note: "Le canari a changé. Le programme s’arrête avant de sauter à l’adresse abîmée." },
      { code: "cat /proc/sys/kernel/randomize_va_space  ->  2", note: "ASLR complet sous Linux : pile, bibliothèques et tas changent de place. La valeur 0 le coupe." },
      { code: "readelf -lW nom | grep GNU_STACK  ->  GNU_STACK ... RW  0x10", note: "RW, sans E : la pile se lit et s’écrit, elle ne s’exécute pas. C’est DEP vu dans le fichier." },
    ] },
    further: [
      { name: "ANSSI, développement sécurisé en langage C", url: "https://messervices.cyber.gouv.fr/guides/regles-de-programmation-pour-le-developpement-securise-de-logiciels-en-langage-c", why: "Des règles précises, chacune avec un bon et un mauvais exemple." },
      { name: "OpenSSF, options de durcissement du compilateur", url: "https://best.openssf.org/Compiler-Hardening-Guides/Compiler-Options-Hardening-Guide-for-C-and-C++.html", why: "Ce que fait chaque option, depuis quelle version, et son coût." },
      { name: "MITRE, CWE-121", url: "https://cwe.mitre.org/data/definitions/121.html", why: "La fiche du débordement sur la pile : exemples, conséquences, mesures." },
    ],
  },
  "acces-objet": {
    points: [
      { title: "Trois niveaux, trois sigles", text: "BOLA : l’objet d’un autre (API1 du Top 10 des API de 2023). BOPLA : un champ de trop, lu ou modifié (API3). BFLA : une fonction réservée, par exemple un écran d’administration (API5). Le premier est une élévation horizontale : même niveau, autre personne. Le dernier est une élévation verticale." },
      { title: "Le propriétaire dans la requête", text: "Chercher le contrat, puis comparer son propriétaire : cela marche tant que personne n’oublie la seconde étape. Mettre la condition dans la requête rend l’oubli plus difficile. PostgreSQL sait même l’imposer à toute la table (row-level security) : le filtre s’applique aussi à une requête écrite trop vite." },
      { title: "Un seul endroit décide", text: "Une fonction commune, appelée par chaque route : qui, quelle action, quel objet. Sans règle, la réponse est non. Un test automatique parcourt toutes les routes et échoue si l’une d’elles ne l’appelle pas. Des contrôles recopiés dans quarante fichiers finissent par diverger." },
      { title: "Tester à deux comptes", text: "A crée un objet. B essaie de le lire, de le modifier, de le supprimer, sur chaque point d’entrée. L’ANSSI recommande ces cas « non passants » en plus des essais ordinaires. Un scanner classique voit une réponse 200 et passe : il ne sait pas à qui est l’objet." },
      { title: "403 ou 404 ?", text: "403 dit : cela existe, mais pas pour vous. 404 ne confirme rien, et la RFC 9110 admet cet usage. Choisissez une règle et tenez-la partout. Une réponse qui tarde un peu plus quand l’objet existe raconte la même chose qu’un code différent." },
      { title: "Les objets auxquels on ne pense pas", text: "Pièces jointes, exports, factures en PDF, fichiers dans un stockage cloud, numéros glissés dans le corps d’une demande. Un lien signé, valable quelques minutes, ouvre un seul fichier sans exposer les autres. Le contrôle d’accès défaillant est au 1er rang du Top 10 de l’OWASP de 2025." },
    ],
    specimen: { title: "Une demande de trop, et la requête qui y répond", lines: [
      { code: "GET /api/contrats/1043 HTTP/1.1", note: "Le numéro vient du client. Il a suffi de changer un chiffre." },
      { code: "Authorization: Bearer eyJhbGci...  (sub = 318)", note: "Un jeton valable, celui de l’adhérent 318. L’authentification n’a rien à redire." },
      { code: "SELECT * FROM contrat WHERE id = 1043;", note: "La faille. La question « est-ce le sien ? » n’est posée nulle part." },
      { code: "SELECT id, offre, debut FROM contrat WHERE id = $1 AND adherent_id = $2;", note: "La correction. $2 vient de la session, pas de la demande. Le contrat d’un autre donne zéro ligne." },
      { code: "HTTP/1.1 404 Not Found", note: "Zéro ligne, donc introuvable. Même réponse que pour un numéro inventé." },
      { code: "CREATE POLICY le_sien ON contrat USING (adherent_id = current_setting('app.adherent')::int);", note: "Le même filtre, tenu par PostgreSQL. L’application indique l’adhérent au début de chaque transaction." },
      { code: "ALTER TABLE contrat ENABLE ROW LEVEL SECURITY;", note: "Sans cette ligne, la règle ne s’applique pas. Le propriétaire de la table y échappe : l’application doit utiliser un autre compte." },
      { code: "WARN authz sub=318 GET /api/contrats/* 404 x41 en 60 s", note: "Quarante et un numéros en une minute depuis un même compte. Quelqu’un essaie la série." },
    ] },
    further: [
      { name: "ANSSI, se protéger des failles de type IDOR", url: "https://messervices.cyber.gouv.fr/guides/essentiels-idor", why: "Deux pages d’octobre 2026 : concevoir, tester, surveiller." },
      { name: "OWASP API Top 10, BOLA", url: "https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/", why: "Des scénarios concrets, et les parades." },
      { name: "OWASP, autorisation", url: "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html", why: "Moindre privilège, fermé par défaut, contrôle à chaque requête : comment l’écrire." },
    ],
  },
  concurrence: {
    points: [
      { title: "Une ligne pour les deux gestes", text: "La base sait faire le contrôle et le retrait ensemble : retirer 100 à condition que le solde le permette. On regarde ensuite combien de lignes ont changé. Zéro veut dire que la condition n’était plus vraie. C’est souvent plus simple, et plus rapide, qu’un verrou géré par l’application." },
      { title: "Verrou pessimiste ou optimiste", text: "Pessimiste : on bloque la ligne dès la lecture, les autres attendent. Optimiste : on lit un numéro de version, et l’on n’écrit que s’il n’a pas bougé, sinon on recommence. Sur le web, c’est le rôle de l’en-tête If-Match, avec une réponse 412 quand la version a changé." },
      { title: "Une transaction ne suffit pas", text: "PostgreSQL travaille par défaut en « read committed » : deux transactions peuvent lire le même solde, puis écrire chacune leur calcul. En mode « serializable », la base arrête l’une des deux, et l’application doit la rejouer. Le niveau d’isolation est un choix, pas un détail." },
      { title: "Le nom et le fichier", text: "Contrôler les droits d’un chemin, puis l’ouvrir, laisse le temps de remplacer le fichier par un lien. On ouvre d’abord, puis on contrôle le fichier ouvert (fstat). Sous Linux, O_NOFOLLOW ne suit pas un lien au bout du chemin, et O_CREAT avec O_EXCL garantit que l’on crée bien le fichier soi-même." },
      { title: "Le verrou a son propre risque", text: "Deux demandes prennent deux verrous dans l’ordre inverse, et chacune attend l’autre : interblocage (deadlock). On prend toujours les verrous dans le même ordre, avec une attente limitée. Ici, c’est la disponibilité qui souffre." },
      { title: "Les demandes répétées", text: "Un réseau instable fait partir deux fois le même paiement. Le client joint une clé unique (idempotency key), et une contrainte d’unicité en base garantit qu’elle ne sert qu’une fois. L’ASVS 5.0 demande au niveau 3 que contrôle et action forment une seule opération atomique (exigence 15.4.2)." },
    ],
    specimen: { title: "Le même retrait, écrit de plusieurs façons", lines: [
      { code: "SELECT solde FROM cagnotte WHERE id = 7;   -- 100", note: "Le contrôle, seul. La réponse était vraie au moment de la lecture." },
      { code: "UPDATE cagnotte SET solde = 0 WHERE id = 7;", note: "L’usage, plus tard, avec un résultat calculé dans l’application. Deux demandes simultanées écrivent toutes les deux 0, et 200 € sont sortis." },
      { code: "UPDATE cagnotte SET solde = solde - 100 WHERE id = 7 AND solde >= 100;", note: "Contrôle et usage dans une seule instruction. La première demande obtient « UPDATE 1 », la seconde « UPDATE 0 »." },
      { code: "BEGIN; SELECT solde FROM cagnotte WHERE id = 7 FOR UPDATE;", note: "L’autre façon : la ligne reste verrouillée jusqu’à la fin de la transaction. Une seconde demande identique attend ici." },
      { code: "ALTER TABLE cagnotte ADD CHECK (solde >= 0);", note: "Un filet de plus : la base n’enregistre pas un solde négatif. Il n’arrête pas la deuxième ligne, qui écrit 0 : l’opération atomique reste nécessaire." },
      { code: "int fd = open(\"/depot/releve.pdf\", O_RDONLY | O_NOFOLLOW);", note: "Côté fichiers : on ouvre d’abord. Si le dernier élément du chemin est un lien, l’ouverture échoue." },
      { code: "fstat(fd, &infos);", note: "On contrôle le propriétaire et les droits du fichier ouvert, plus ceux d’un nom qui a pu changer." },
    ] },
    further: [
      { name: "MITRE, CWE-367", url: "https://cwe.mitre.org/data/definitions/367.html", why: "La fiche TOCTOU : exemples de code et mesures." },
      { name: "PostgreSQL, verrouillage explicite", url: "https://docs.postgresql.fr/current/explicit-locking.html", why: "En français : verrous de table et de ligne, interblocages." },
      { name: "Linux, open(2)", url: "https://man7.org/linux/man-pages/man2/open.2.html", why: "Le sens exact de O_NOFOLLOW, O_CREAT et O_EXCL." },
    ],
  },
  ...RULES,
};
