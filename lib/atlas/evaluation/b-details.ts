import type { Details } from "../types";

/** Domain 6, "Allons dans les détails". Rooms: mesures, rapport, visite. */

const ANSSI_TDB = { name: "ANSSI, guide des tableaux de bord de sécurité", url: "https://messervices.cyber.gouv.fr/guides/tdbssi-guide-delaboration-de-tableaux-de-bord-de-securite-des-systemes-dinformation" };
const ANSSI_RISQUE = { name: "ANSSI, maîtrise du risque numérique", url: "https://messervices.cyber.gouv.fr/guides/maitrise-du-risque-numerique-latout-confiance" };
const ANSSI_HYGIENE = { name: "ANSSI, guide d’hygiène informatique", url: "https://messervices.cyber.gouv.fr/guides/guide-dhygiene-informatique" };
const ANSSI_SAUV = { name: "ANSSI, sauvegarde des systèmes d’information", url: "https://messervices.cyber.gouv.fr/guides/sauvegarde-des-systemes-dinformation" };
const ANSSI_EXO = { name: "ANSSI, organiser un exercice de gestion de crise cyber", url: "https://messervices.cyber.gouv.fr/guides/organiser-un-exercice-de-gestion-de-crise-cyber" };
const ANSSI_HOMOLOG = { name: "ANSSI, l’homologation de sécurité", url: "https://messervices.cyber.gouv.fr/guides/lhomologation-de-securite-des-systemes-dinformation" };
const CNIL_HAB = { name: "CNIL, gérer les habilitations", url: "https://www.cnil.fr/fr/securite-gerer-les-habilitations" };
const CNIL_SAUV = { name: "CNIL, sauvegarder", url: "https://www.cnil.fr/fr/securite-sauvegarder" };
const NIST_55 = { name: "NIST SP 800-55 Vol. 1, choisir ses mesures", url: "https://csrc.nist.gov/pubs/sp/800/55/v1/final" };
const NIST_53A = { name: "NIST SP 800-53A Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/a/r5/final" };
const NIST_53 = { name: "NIST SP 800-53 Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final" };
const NIST_34 = { name: "NIST SP 800-34 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final" };

export const DETAILS: Record<string, Details> = {
  "indicateurs": {
    points: [
      { title: "Quatre familles de mesures", text: "Le NIST (SP 800-55, volume 1, décembre 2024) range les mesures en quatre familles. Mise en œuvre : est-ce en place ? Efficacité : cela marche-t-il ? Efficience : est-ce fait assez vite ? Impact : qu’est-ce que cela change pour l’activité ? Un programme jeune commence souvent par la première, puis monte." },
      { title: "Régler un seuil", text: "Un seuil trop bas sonne sans cesse, et plus personne ne lève la tête : c’est la fatigue d’alerte. Un seuil trop haut sonne quand il est trop tard. Partez du délai pour agir : s’il faut trois mois pour remplacer un serveur, l’alerte doit venir au moins trois mois avant le niveau que l’on veut éviter." },
      { title: "En avance ou en retard", text: "Un indicateur avancé (leading) bouge avant l’incident : serveurs sans support, comptes sans revue. Un indicateur retardé (lagging) compte ce qui est déjà arrivé : incidents du trimestre. Le KRI utile est le plus souvent avancé. Le retardé garde sa place pour juger une année." },
      { title: "Un taux sans son dénominateur trompe", text: "« 96 % des serveurs à jour » : 96 % de quoi ? Si l’inventaire oublie quarante machines, le taux ne les voit pas. Affichez les deux nombres, 480 sur 500, et la date de l’inventaire. Une moyenne cache aussi les extrêmes : le délai médian et le plus long en disent davantage." },
      { title: "Quand la mesure devient le but", text: "Récompensez le nombre de tickets clos, et l’on clora vite, pas bien. C’est la loi de Goodhart : une mesure qui devient un objectif cesse d’être une bonne mesure. On la double d’un contrôle de qualité : ici, la part des tickets rouverts." },
      { title: "D’autres sigles proches", text: "KGI (key goal indicator) : le but est-il atteint, une fois le travail fini ? KCI (key control indicator) : tel contrôle fonctionne-t-il encore ? Les définitions varient selon les auteurs. Écrivez la vôtre dans la fiche de l’indicateur, avec la formule. À l’examen, retenez surtout le couple KPI et KRI." },
    ],
    specimen: { title: "La fiche d’un indicateur", lines: [
      { code: "nom        : serveurs hors support éditeur", note: "Un nom que Nadège comprend sans traduction." },
      { code: "type       : KRI, propriétaire du risque : directrice générale", note: "La personne qui décidera si le seuil est franchi. Un indicateur sans propriétaire n’a pas de lecteur." },
      { code: "calcul     : serveurs en production sans correctif éditeur", note: "Écrit une fois, appliqué de la même façon chaque mois. Sinon la courbe compare des choses différentes." },
      { code: "source     : inventaire, extrait le 1er du mois, 500 serveurs", note: "L’origine et le total. Un inventaire incomplet donnerait un chiffre rassurant et faux." },
      { code: "seuils     : 10 = attention ; 15 = décision à la revue", note: "Deux marches. La première laisse le temps de préparer, la seconde oblige à trancher." },
      { code: "délai      : 3 mois pour remplacer un serveur", note: "C’est ce délai qui justifie le seuil, pas une habitude." },
      { code: "valeur     : 22 (mois précédent : 20)", note: "Le niveau et la tendance. La pente alerte plus tôt que le chiffre seul : ici, le seuil de décision est franchi depuis octobre." },
      { code: "décision   : budget de 8 serveurs, revue du 10/12", note: "La raison d’être de la fiche. Si cette ligne reste vide un an, l’indicateur ne sert à rien." },
    ] },
    further: [
      { ...NIST_55, why: "Choisir et classer ses mesures. Le volume 2, paru en même temps (décembre 2024), décrit le programme qui les fait vivre." },
      { ...ANSSI_TDB, why: "La méthode française, de 2009 mais toujours utile : partir des objectifs, puis choisir peu d’indicateurs." },
      { name: "NIST IR 8286C Rev. 1", url: "https://csrc.nist.gov/pubs/ir/8286/c/r1/final", why: "Version de décembre 2025 : KPI et KRI face à l’appétence et à la tolérance au risque, avec des exemples." },
    ],
  },
  "revue-comptes": {
    points: [
      { title: "La liste est-elle complète ?", text: "Avant de tester une liste fournie par l’audité, l’auditeur vérifie qu’elle est complète et exacte. Les auditeurs parlent d’IPE (information produced by the entity). En pratique : voir la requête, assister à l’extraction, comparer le nombre de lignes à celui de l’écran d’administration, noter la date." },
      { title: "Les faux orphelins", text: "Un compte absent de la liste RH n’est pas forcément une faute : prestataire, stagiaire, compte de service, compte de secours. Chacun a son propre registre, avec un responsable interne. Un compte qui n’est dans aucun registre est un vrai constat." },
      { title: "Dormant, mais selon quelle date ?", text: "La dernière connexion n’est pas toujours exacte. Dans un annuaire Active Directory, l’attribut lastLogonTimestamp n’est pas mis à jour à chaque connexion : avec le réglage d’origine, il peut avoir jusqu’à deux semaines de retard. Il convient pour repérer 90 jours d’absence, pas pour dire qui était là hier." },
      { title: "Tout vérifier, ou un échantillon ?", text: "Rapprocher deux listes se fait par programme : on compare tous les comptes, sans tirer au sort. L’échantillon sert pour ce qu’une machine lit mal : l’accord signé, la raison d’un droit. Vingt-cinq dossiers bien choisis apprennent plus que mille lignes survolées." },
      { title: "La donnée qui juge le processus", text: "Le délai entre le départ et la désactivation du compte dit si le processus marche. Regardez la médiane et le pire cas. Un seul compte resté ouvert soixante jours peut peser plus que cinquante comptes fermés en une heure, surtout s’il ouvre un accès de l’extérieur." },
      { title: "Qui fait quoi", text: "Samuel mesure et décrit. Le responsable métier dit si le droit est justifié. L’équipe des accès retire. S’il retirait lui-même les droits, Samuel devrait ensuite contrôler son propre travail. La CNIL recommande une revue au moins annuelle des habilitations." },
    ],
    specimen: { title: "Un rapprochement, compte par compte", lines: [
      { code: "awa        RH: présente   accord: oui   dernière: 22/12", note: "Tout concorde : une personne, un accord, un usage. Rien à dire." },
      { code: "jules      RH: parti 30/09  accord: oui   dernière: 02/11", note: "Orphelin, et utilisé après le départ. Ce n’est plus un simple oubli : on ouvre un incident." },
      { code: "sena       RH: présente   accord: oui   dernière: 22/05", note: "Dormant. Sept mois sans usage : en a-t-elle encore besoin ? Le responsable répond." },
      { code: "idriss     RH: présent    accord: NON   droit: export", note: "La personne est connue, pas le droit. Personne ne retrouve qui a dit oui." },
      { code: "svc-export RH: inconnu    registre: Paul, revu 03/12", note: "Un faux orphelin. Il figure au registre des comptes de service, avec un responsable." },
      { code: "svc-old    RH: inconnu    registre: absent", note: "Un vrai constat : un compte technique que personne ne réclame. On cherche son usage avant de le couper." },
      { code: "total      412 comptes extraits, 412 à l'écran d'admin", note: "La preuve que la liste est complète. Sans cette ligne, le reste vaut moins." },
    ] },
    further: [
      { ...CNIL_HAB, why: "Ce que l’autorité française attend : comptes individuels, retrait au départ, revue régulière." },
      { name: "CIS Controls, gestion des comptes", url: "https://www.cisecurity.org/controls/account-management", why: "Le contrôle 5 : inventaire des comptes, comptes dormants, comptes de service." },
      { ...NIST_53, why: "La mesure AC-2, pour voir tout ce que recouvre la gestion d’un compte." },
    ],
  },
  "revue-direction": {
    points: [
      { title: "Ce que la norme demande d’examiner", text: "ISO/IEC 27001:2022, article 9.3 : les actions décidées la fois précédente, les changements du contexte, ceux des attentes des parties intéressées, les résultats (non-conformités, mesures, audits, objectifs), les retours reçus, l’état des risques et de leur traitement, les pistes d’amélioration." },
      { title: "Ce qui doit en sortir", text: "Des décisions sur l’amélioration et sur les changements du système, conservées comme preuves. « Le comité a pris connaissance » n’est pas une décision. « Le comité retient l’option B, 40 000 euros, Paul, avant le 30 juin » en est une." },
      { title: "À quel rythme ?", text: "La norme dit « à intervalles planifiés », sans chiffre. Une revue annuelle est courante, avec un point plus court chaque trimestre. Un incident grave, une fusion ou une loi nouvelle justifient une revue de plus. L’important est de fixer le rythme, puis de le tenir." },
      { title: "Parler à une direction", text: "Une page par sujet : la situation, la conséquence pour l’activité, deux ou trois options avec leur coût, une recommandation. Les détails techniques vont en annexe. Un tableau de quarante indicateurs donne surtout envie de passer au point suivant." },
      { title: "Approuver, c’est endosser", text: "La signature engage celui qui a le pouvoir et le budget. Le responsable de la sécurité peut préparer et conseiller. S’il accepte lui-même un risque qui appartient à un métier, la décision ne tient pas : il n’en portera pas les conséquences." },
      { title: "La boucle PDCA", text: "Planifier, faire, vérifier, agir (Plan, Do, Check, Act). La revue de direction clôt la vérification et lance l’action. Sans elle, les audits s’empilent et les mêmes constats reviennent d’une année à l’autre." },
    ],
    specimen: { title: "Extrait du relevé de décisions", lines: [
      { code: "REVUE DE DIRECTION SMSI  2026-12-10  présents : NB, SK, OT", note: "La date et les présents. Si la direction n’est pas là, ce n’est pas une revue de direction." },
      { code: "1. Actions de juin : 7 closes, 2 en retard", note: "Le premier point : ce que l’on avait promis. Les retards sont dits, pas effacés." },
      { code: "2. KRI serveurs hors support : 22, seuil 15", note: "Un écart et sa mesure. Une phrase suffit pour comprendre qu’il faut trancher." },
      { code: "   DÉCISION : budget de 8 serveurs, Paul, 31/03/2027", note: "Quoi, qui, quand. C’est la ligne que l’auditeur cherchera." },
      { code: "3. Audit interne : 1 non-conformité majeure, 4 mineures", note: "Le résultat de l’audit interne est une entrée de la revue." },
      { code: "   DÉCISION : cause à présenter le 15/01, Idriss", note: "La direction ne règle pas la technique. Elle exige une cause et une date." },
      { code: "4. Risque R-14 accepté jusqu'au 30/06/2027, signé NB", note: "Une acceptation datée, par celle qui porte le risque." },
      { code: "Prochaine revue : 2027-06-10", note: "L’intervalle est planifié, comme le demande la norme." },
    ] },
    further: [
      { ...ANSSI_RISQUE, why: "Écrit pour les dirigeants : la place de la direction, le pilotage, l’amélioration continue." },
      { name: "NIST IR 8286 Rev. 1", url: "https://csrc.nist.gov/pubs/ir/8286/r1/final", why: "Faire remonter le risque numérique jusqu’à la direction, dans son propre registre." },
      { name: "NIST SP 800-39", url: "https://csrc.nist.gov/pubs/sp/800/39/final", why: "Le risque géré à trois étages : l’organisation, les processus, les systèmes." },
    ],
  },
  "verification-sauvegardes": {
    points: [
      { title: "Trois niveaux de preuve", text: "Le contrôle d’intégrité compare des empreintes : la copie n’a pas changé. La restauration d’un fichier montre qu’on sait le relire. La restauration d’un service entier, avec ses droits et ses dépendances, montre qu’on saurait repartir. Seul le troisième niveau répond à la question de Nadège." },
      { title: "Le calcul que l’on oublie", text: "4 To à 120 Mo par seconde demandent un peu plus de 9 heures de copie, avant même de préparer la machine et de vérifier. Si le RTO est de 4 heures, la sauvegarde peut être parfaite et le délai intenable. On le découvre avec une division, avant l’incident." },
      { title: "Ce qui manque le jour venu", text: "La clé de chiffrement rangée sur le serveur détruit. Le catalogue qui dit où est chaque copie. Le compte d’administration de l’outil. La licence. Le mode d’emploi, resté sur l’intranet en panne. Un essai qui part d’une salle vide fait apparaître ces absences." },
      { title: "Choisir quoi essayer", text: "Tout essayer chaque mois est rarement possible. Les systèmes vitaux ont leur date fixe. Pour les autres, on tire au sort : personne ne peut préparer la bonne copie. On varie aussi l’âge : la copie d’hier, celle d’il y a six mois." },
      { title: "Restaurer sans se blesser", text: "Une copie peut contenir le logiciel malveillant qui a causé la panne. On restaure dans un réseau isolé, on analyse, puis on ouvre. Les données restaurées sont de vraies données personnelles : l’environnement d’essai se protège comme la production, puis il est effacé." },
      { title: "Quelle fréquence ?", text: "Un essai mensuel sur échantillon et un essai complet par an sur le vital : c’est une pratique courante, pas une règle. La CNIL recommande de tester régulièrement, et le NIST (CP-9) laisse chaque organisation fixer sa fréquence. Elle dépend de l’importance du service et du rythme de ses changements." },
    ],
    specimen: { title: "Le procès-verbal d’un essai", lines: [
      { code: "essai      : R-2026-11, tirage au sort par Samuel", note: "Celui qui choisit n’est pas celui qui fabrique la copie." },
      { code: "copie      : base adhérents, 17/11 21:00, 4 To", note: "Quelle copie, de quand, de quelle taille." },
      { code: "lieu       : réseau isolé, serveur vierge", note: "Un serveur vierge oblige à tout retrouver : clés, outil, réglages." },
      { code: "copie finie: 9 h 16", note: "4 To à 120 Mo/s. C’est le moment où l’outil affiche « réussi »." },
      { code: "service OK : 11 h 40, ouverture de 3 dossiers par Awa", note: "Le vrai moment d’arrivée : une utilisatrice travaille." },
      { code: "RTO        : 8 h, NON TENU (écart 3 h 40)", note: "L’essai a servi : on l’apprend un mardi, sans adhérent qui attend." },
      { code: "lignes     : 1 204 311 attendues, 1 204 311 lues", note: "Un compte simple qui repère une base tronquée." },
      { code: "action     : copie locale rapide, Paul, 31/01", note: "Un écart sans action n’est qu’une mauvaise nouvelle." },
    ] },
    further: [
      { ...CNIL_SAUV, why: "Une page : ce qu’il faut faire, dont tester l’intégrité et la restauration." },
      { ...ANSSI_SAUV, why: "Construire une sauvegarde qui résiste à une attaque, et la vérifier." },
      { ...NIST_34, why: "Le guide de continuité du NIST : stratégie, essais, entretien du plan." },
    ],
  },
  "donnees-formation-reprise": {
    points: [
      { title: "Quatre étages de résultats", text: "Le modèle de Kirkpatrick range l’évaluation d’une formation en quatre niveaux : la réaction (cela a plu), l’apprentissage (c’est su), le comportement (c’est fait au travail), les résultats (cela sert les objectifs de la maison). Plus on monte, plus la mesure est parlante, et plus elle demande du temps. Le NIST le reprend dans son SP 800-50." },
      { title: "Lire un test d’hameçonnage", text: "Un taux de clic de 3 % ne dit rien sans la difficulté du message. Le NIST propose une échelle (Phish Scale) pour la noter. Suivez aussi la part des signalements et le délai du premier : c’est lui qui permet de retirer le message chez les autres." },
      { title: "Ne pas punir le clic", text: "Si cliquer coûte un reproche, on se tait la fois suivante, et l’alerte arrive tard. On remercie ceux qui signalent, même après avoir cliqué. Les résultats se présentent par équipe. Un suivi nominatif demande une finalité claire et l’information des personnes." },
      { title: "La preuve d’un exercice", text: "Un compte rendu : la date, le scénario, les présents, l’heure de chaque étape, ce qui a tenu, ce qui a manqué, les actions avec un nom et une date. Le terme anglais est after action report (NIST SP 800-84). Sans lui, l’exercice n’a laissé que des souvenirs." },
      { title: "Des chiffres pour la reprise", text: "Durée de reprise obtenue face au RTO, perte de données obtenue face au RPO, part des services vitaux essayés dans l’année, part des actions closes à temps, part des numéros d’urgence encore justes. Ce dernier surprend : les gens changent de poste et de téléphone." },
      { title: "Le bon public", text: "Tout le monde reçoit la sensibilisation. Ceux qui ont un rôle particulier (administrateurs, développeurs, cellule de crise) reçoivent une formation à leurs gestes. Un taux global de 97 % peut cacher que des administrateurs figurent parmi les absents. Mesurez par rôle." },
    ],
    specimen: { title: "Le tableau du trimestre", lines: [
      { code: "module suivi          : 291 / 300 (97 %)", note: "Une présence. Nécessaire pour prouver l’obligation, pas pour prouver l’effet." },
      { code: "dont administrateurs  : 5 / 8", note: "Le même chiffre, lu par rôle. Voilà les absents qui comptent." },
      { code: "message piégé, difficulté élevée : 300 envois", note: "La difficulté est notée d’avance. Sans elle, deux campagnes ne se comparent pas." },
      { code: "clics                 : 27 (9 %)", note: "Plus haut qu’au printemps, où le piège était grossier. Ce n’est pas forcément un recul." },
      { code: "signalements          : 126 (42 %), le premier à 3 min", note: "La mesure la plus utile : en trois minutes, Oumar peut agir pour tous." },
      { code: "reprise du planning   : 14/10, service rendu en 6 h 20", note: "Une durée obtenue, pas une durée espérée." },
      { code: "RTO                   : 8 h, tenu ; 4 écarts trouvés", note: "Réussi et utile à la fois : le délai tient, et l’on sait quoi corriger." },
      { code: "écarts clos           : 3 / 4, le dernier le 31/01", note: "La preuve que l’exercice a changé quelque chose." },
    ] },
    further: [
      { name: "NIST SP 800-50 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/50/r1/final", why: "Construire un programme de formation et l’évaluer, avec les quatre niveaux de Kirkpatrick. Version de septembre 2024." },
      { ...ANSSI_EXO, why: "Préparer, jouer et dépouiller un exercice de crise, avec des fiches prêtes à remplir." },
      { name: "NIST, Phish Scale User Guide", url: "https://www.nist.gov/publications/nist-phish-scale-user-guide", why: "Noter la difficulté d’un message piégé avant de comparer deux taux de clic." },
    ],
  },
  "tri-resultats": {
    points: [
      { title: "Lire une note CVSS 4.0", text: "La note de base (CVSS-B) décrit la faille en général. On y ajoute la menace, avec la maturité de l’exploitation, et l’environnement, le vôtre : la note complète s’écrit CVSS-BTE. Une même faille peut passer de 9,3 à 4,3 quand personne ne l’exploite et que la machine est isolée et peu importante." },
      { title: "EPSS, une probabilité qui bouge", text: "FIRST publie chaque jour, pour chaque CVE, la probabilité d’observer une exploitation dans les trente jours. Le chiffre ne dit rien de l’impact. Il change avec l’actualité, et aussi quand le modèle change de version : on relit, on ne grave pas." },
      { title: "KEV, un constat", text: "Le catalogue de la CISA américaine retient les failles qui ont un numéro CVE, une exploitation avérée et une action de remédiation claire. Être absent de la liste ne prouve rien : la faille peut être exploitée sans que personne l’ait encore signalé." },
      { title: "Un exemple de règle de tri", text: "En juin 2026, la directive BOD 26-04 a remplacé les délais fixes des agences civiles américaines par quatre questions : l’actif est-il exposé, la faille est-elle dans KEV, l’attaque s’automatise-t-elle, que donne-t-elle à l’attaquant ? Les délais vont de 3 jours à la prochaine grande mise à niveau. Elle ne s’impose qu’à ces agences." },
      { title: "Regrouper avant de trier", text: "1 300 lignes ne font pas 1 300 travaux. Une seule image de serveur ancienne peut en produire 400. Groupez par correctif, par propriétaire, par cause. Une mise à jour en ferme parfois des centaines, et le rapport devient lisible." },
      { title: "Vrai, faux, oublié", text: "Un faux positif coûte du temps. Un faux négatif coûte plus cher, car personne ne le voit. Un scan sans identifiants devine les versions depuis l’extérieur. Un scan avec identifiants lit ce qui est installé : il trouve davantage et se trompe moins." },
    ],
    specimen: { title: "Une ligne du rapport, enrichie", lines: [
      { code: "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N", note: "Le vecteur de base : par le réseau, sans compte ni action de l’utilisateur, effet élevé sur le système. Note : 9,3 (CVSS-B)." },
      { code: ".../E:A", note: "La menace : exploitation constatée. La note reste à 9,3, car la note de base supposait déjà le pire." },
      { code: ".../E:U/MAV:L/CR:L/IR:L/AR:L", note: "La même faille, sans exploitation connue, sur une machine accessible seulement en local et peu importante : 4,3 (CVSS-BTE)." },
      { code: "EPSS 0.91 (2026-12-22)", note: "91 % de chances d’observer une exploitation dans les trente jours. La date compte : le score change chaque jour." },
      { code: "KEV: yes", note: "Déjà exploitée quelque part. La question n’est plus « si », mais « quand chez nous »." },
      { code: "actif: portail adhérents, exposé, vital", note: "La seule ligne que vous seul pouvez écrire. Elle vient de l’inventaire." },
      { code: "décision: 72 h, Lina ; règle WAF ce soir", note: "Un délai, un nom, et une protection en attendant." },
    ] },
    further: [
      { name: "FIRST, CVSS v4.0", url: "https://www.first.org/cvss/v4.0/specification-document", why: "La spécification : ce que mesure chaque lettre du vecteur." },
      { name: "CISA, catalogue KEV", url: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog", why: "Les failles dont l’exploitation est avérée, avec l’action attendue." },
      { name: "CERT-FR, alertes de sécurité", url: "https://cert.cyber.gouv.fr/alerte/", why: "En français : les failles graves qui demandent d’agir sans attendre." },
    ],
  },
  "remediation": {
    points: [
      { title: "Remédier, atténuer, accepter", text: "Remédier supprime la faille : un correctif, un composant retiré. Atténuer (mitigate) la rend plus difficile à exploiter : un filtre, un accès réduit. Accepter la laisse, avec une signature. Un rapport honnête dit laquelle des trois a été choisie : atténué n’est pas corrigé." },
      { title: "Chercher la cause", text: "Demandez pourquoi plusieurs fois. Le serveur n’était pas à jour. Pourquoi ? Il n’était pas dans l’outil. Pourquoi ? Sa création est passée hors du circuit. La correction durable porte sur le circuit, pas sur ce seul serveur. Sinon le prochain naîtra avec la même faille." },
      { title: "Qui refait le test ?", text: "Une personne différente de celle qui a corrigé, avec la même méthode que la première fois. Un test différent peut passer à côté. On vérifie aussi que la correction n’a rien cassé autour : c’est le test de non-régression." },
      { title: "Le POA&M vu par le NIST", text: "La mesure CA-5 du SP 800-53 demande un plan d’action avec étapes : les faiblesses relevées, les corrections prévues, et une mise à jour régulière à partir des audits et de la surveillance. PM-4 l’étend à toute l’organisation. On y suit aussi ce qui dépend d’un fournisseur." },
      { title: "Que faire d’une date dépassée ?", text: "On ne la déplace pas en silence. On note la raison, le risque pendant le retard, la nouvelle date, et qui l’accepte. Au-delà d’un certain âge, le constat remonte d’un niveau. Une date repoussée trois fois est une exception qui n’ose pas dire son nom." },
      { title: "Mesurer la correction", text: "Le délai médian de correction par gravité, la part des constats clos à temps, l’âge du plus vieux constat ouvert, la part des constats rouverts. Ce dernier taux dit si l’on corrige pour de bon." },
    ],
    specimen: { title: "Une ligne du plan d’action (POA&M)", lines: [
      { code: "id         : C-2026-047, audit interne du 02/12", note: "Un numéro, et d’où vient le constat." },
      { code: "faiblesse  : 3 serveurs acceptent encore TLS 1.0", note: "Un fait vérifiable, sans jugement sur les personnes." },
      { code: "risque     : échanges avec l'API moins bien protégés", note: "Ce que cela veut dire pour l’activité, en une ligne." },
      { code: "cause      : modèle de serveur jamais mis à jour", note: "La vraie cible. Corriger trois serveurs ne suffit pas." },
      { code: "actions    : 1. trois serveurs, 15/12  2. le modèle, 20/01", note: "Deux étapes datées : l’écart, puis la cause." },
      { code: "responsable: Paul ; moyens : 2 jours", note: "Un seul nom. « L’équipe » ne dit pas à qui poser la question." },
      { code: "nouveau test: 16/12, par Samuel : TLS 1.0 non proposé", note: "La même vérification qu’au départ, par quelqu’un d’autre." },
      { code: "état       : étape 1 close, étape 2 ouverte", note: "Le constat reste ouvert tant que la cause demeure." },
    ] },
    further: [
      { ...NIST_53, why: "Les mesures CA-5 et PM-4 (plan d’action), CA-7 (surveillance), SI-2 (correction des failles)." },
      { ...ANSSI_HYGIENE, why: "La mesure 38 : des audits réguliers, suivis d’actions correctives." },
      { name: "NIST SP 800-40 Rev. 4", url: "https://csrc.nist.gov/pubs/sp/800/40/r4/final", why: "Organiser les correctifs comme un entretien prévu, avec toutes les réponses possibles." },
    ],
  },
  "exceptions": {
    points: [
      { title: "Exception, compensation, faux positif", text: "Trois sorties pour un constat. Faux positif : il n’y a pas d’écart. Mesure compensatoire : l’objectif est atteint autrement. Exception : il ne l’est pas tout à fait, et quelqu’un l’accepte pour un temps. Attention, dans un rapport d’audit, le mot « exception » a un autre sens : un cas testé où le contrôle n’a pas fonctionné." },
      { title: "Une bonne compensation", text: "Elle vise le même risque que la règle absente, elle est en place avant la signature, et quelqu’un la vérifie. Interdire l’accès depuis Internet compense une faille atteignable par le réseau. Rappeler à tous d’être prudents ne compense rien." },
      { title: "Qui peut signer ?", text: "Cela dépend de la taille du risque. Un écart mineur : le responsable du service. Un écart qui peut arrêter les remboursements : la direction. L’échelle s’écrit d’avance, dans la politique. Personne ne signe pour son propre confort, ni pour un risque qui pèse sur le voisin." },
      { title: "Additionner les exceptions", text: "Chacune semble petite. Ensemble, elles peuvent ouvrir un chemin : un serveur sans correctif, un compte sans second facteur, un réseau mal séparé. On relit le registre d’un seul regard, au moins à chaque revue de direction, et après tout changement important." },
      { title: "La fin prévue", text: "La date déclenche un rappel, pas une prolongation automatique. Si la raison existe encore, on refait la demande avec les faits du jour. Une faille devenue activement exploitée met fin au calme : l’exception est revue tout de suite, sans attendre son terme." },
      { title: "On ne déroge pas ainsi à une loi", text: "La direction peut accepter un écart à sa propre politique. Elle ne peut pas s’exempter d’une loi, ni d’un contrat, par une signature interne. Il faut alors l’accord de l’autorité ou du client, quand le texte le prévoit." },
    ],
    specimen: { title: "Une fiche du registre des exceptions", lines: [
      { code: "EXC-2026-009   règle : correctif critique sous 14 jours", note: "Un numéro, et la règle exacte dont on s’écarte." },
      { code: "périmètre : serveur de planning, lui seul", note: "Étroit. Une exception « pour tous les serveurs anciens » serait une nouvelle politique." },
      { code: "raison    : l'éditeur livre la version compatible en avril", note: "Un fait vérifiable, avec une fin." },
      { code: "risque    : lecture des plannings par un poste interne", note: "Ce qui reste possible, dit simplement." },
      { code: "compensé  : accès depuis 3 postes ; journaux lus chaque jour", note: "En place et essayé avant la signature." },
      { code: "accepté   : Nadège, le 18/12/2026", note: "La propriétaire du risque, pas l’équipe technique." },
      { code: "fin       : 30/04/2027, rappel le 31/03", note: "Le rappel laisse un mois pour agir. Passé la date, l’écart redevient un constat ouvert." },
      { code: "à revoir  : si la faille entre au catalogue KEV", note: "Une condition qui rouvre la question avant le terme." },
    ] },
    further: [
      { ...ANSSI_HOMOLOG, why: "La forme française la plus aboutie : une autorité accepte les risques restants, par écrit et pour une durée." },
      { name: "NIST SP 800-37 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/37/r2/final", why: "L’autorisation d’un système : qui accepte le risque, et comment on la revoit." },
      { name: "NIST SP 800-39", url: "https://csrc.nist.gov/pubs/sp/800/39/final", why: "Accepter, éviter, réduire, partager ou transférer : répondre au risque à l’échelle de l’organisation." },
    ],
  },
  "divulgation-ethique": {
    points: [
      { title: "Trois façons de parler", text: "Divulgation privée : seul l’éditeur sait, et le public n’en saura peut-être rien. Divulgation complète (full disclosure) : tout est publié d’emblée. Divulgation coordonnée : l’éditeur d’abord, puis le public à une date connue. La troisième est celle que recommandent les CERT et la norme ISO/IEC 29147." },
      { title: "Combien de temps attendre ?", text: "Pas de délai légal universel. Le CERT/CC publie en principe 45 jours après le premier signalement, correctif ou non. Project Zero (Google) publie à 90 jours, corrigé ou non, et à 7 si la faille est déjà exploitée. En décembre 2026, l’équipe annonce 60 jours dès le 2 février 2027. Retenez l’idée plus que les chiffres : un délai annoncé dès le premier message." },
      { title: "Le fichier security.txt", text: "Le RFC 9116 (avril 2022) fixe l’adresse : /.well-known/security.txt, en https. Deux champs sont obligatoires, Contact et Expires. La politique, la clé de chiffrement et la langue sont facultatives. Le fichier ne vaut que pour le domaine qui le porte, pas pour ses sous-domaines." },
      { title: "Une prime n’est pas une permission générale", text: "Un programme de primes (bug bounty) fixe un périmètre, des méthodes interdites et un barème. Une politique de divulgation (VDP) fait la même chose sans argent. Hors de ce cadre, tester le système d’autrui peut être une infraction, même avec de bonnes intentions." },
      { title: "En France et en Europe", text: "L’article L. 2321-4 du code de la défense vise la personne de bonne foi qui transmet une faille à l’ANSSI seule. L’agence garde son identité confidentielle et n’est pas tenue de prévenir la justice. Ce n’est pas une immunité générale. NIS 2 prévoit dans chaque pays un CSIRT coordinateur, qui peut faire l’intermédiaire." },
      { title: "Et si c’est notre produit ?", text: "ISO/IEC 30111 décrit le traitement interne : recevoir, vérifier, corriger, publier. Depuis le 11 septembre 2026, le règlement européen CRA oblige les fabricants à signaler une vulnérabilité activement exploitée : alerte sous 24 heures, notification sous 72 heures, puis rapport final." },
    ],
    specimen: { title: "Un fichier security.txt", lines: [
      { code: "Contact: https://tamarin.example/signaler", note: "Obligatoire. Une adresse complète : https, mailto ou tel. S’il y en a plusieurs, la première est préférée." },
      { code: "Contact: mailto:securite@tamarin.example", note: "Une seconde voie. Une adresse d’équipe survit aux départs, pas une adresse personnelle." },
      { code: "Expires: 2027-06-30T23:00:00Z", note: "Obligatoire, une seule fois. Le RFC conseille moins d’un an : un contact périmé est pire que rien." },
      { code: "Encryption: https://tamarin.example/cle-pgp.txt", note: "Facultatif. L’adresse de la clé publique, pas la clé elle-même." },
      { code: "Policy: https://tamarin.example/politique-signalement", note: "Facultatif, mais précieux : ce qui est permis, et les délais de réponse." },
      { code: "Preferred-Languages: fr, en", note: "Facultatif, une seule fois. Les langues que l’équipe lit." },
      { code: "Canonical: https://tamarin.example/.well-known/security.txt", note: "Facultatif. L’adresse officielle du fichier : on repère ainsi une copie." },
    ] },
    further: [
      { name: "RFC 9116", url: "https://www.rfc-editor.org/rfc/rfc9116", why: "Le format de security.txt, court et lisible, avec ses limites." },
      { name: "CERT/CC, guide de la divulgation coordonnée", url: "https://certcc.github.io/CERT-Guide-to-CVD/", why: "Les rôles, les étapes, et ce qu’on fait quand l’éditeur se tait." },
      { name: "ENISA, politiques de divulgation dans l’Union", url: "https://www.enisa.europa.eu/publications/coordinated-vulnerability-disclosure-policies-in-the-eu", why: "Pays par pays, ce que les États européens ont mis en place." },
    ],
  },
  "types-audits": {
    points: [
      { title: "Deux vocabulaires", text: "L’examen dit interne, externe et tiers. ISO 19011 (édition 2026) dit première partie : soi-même, ou un cabinet pour son compte ; seconde partie : un client ; tierce partie : un certificateur ou une autorité. Un client qui vient auditer est donc un « tiers » à l’examen, et une seconde partie pour l’ISO. Dans le doute, regardez qui commande et pour qui." },
      { title: "L’indépendance, concrètement", text: "L’auditeur interne rend compte de ses travaux au conseil ou au comité d’audit, pas au directeur informatique qu’il contrôle. Il ne contrôle pas ce qu’il a construit ou dirigé récemment. Dans une petite maison, on peut croiser les services, ou faire appel à quelqu’un d’extérieur." },
      { title: "Trois lignes", text: "La première fait et maîtrise ses risques : l’équipe de Paul. La deuxième aide et surveille : la sécurité, la conformité. La troisième vérifie avec indépendance : l’audit interne. Le modèle de l’IIA, revu en juillet 2026, insiste sur leur coopération : indépendant ne veut pas dire isolé." },
      { title: "Sur site, dans le cloud, entre les deux", text: "Sur site, l’auditeur peut tout voir, de la porte au serveur. Dans le cloud, le client contrôle ce qu’il règle (comptes, droits, journaux), et le fournisseur montre des rapports pour le reste. En hybride, les écarts se logent souvent à la jointure : qui surveille le lien entre les deux ?" },
      { title: "Le droit d’audit se négocie avant", text: "Une clause de droit d’audit (right to audit) s’écrit dans le contrat, avec le préavis, la fréquence et le coût. Un grand fournisseur ne fait pas visiter ses salles à chaque client. Il propose souvent ses rapports SOC ou ses certificats à la place : c’est au client de dire si cela suffit." },
      { title: "Constater, recommander, corriger", text: "L’auditeur décrit un écart face à un critère, avec une preuve. Il peut recommander. Il ne corrige pas : il jugerait ensuite son propre travail. Un auditeur de certification va plus loin dans la retenue : il ne donne pas de conseil à celui qu’il certifie." },
    ],
    specimen: { title: "Le programme d’audit de l’année", lines: [
      { code: "mars  INTERNE   accès au portail        auditeur : Samuel", note: "Commandé par la direction, mené par la maison." },
      { code: "mai   INTERNE   outil de contrôle       auditrice : cabinet A", note: "Samuel a choisi cet outil : quelqu’un d’autre l’audite. L’audit reste interne, même confié à un cabinet." },
      { code: "juin  EXTERNE   revue de la sécurité    cabinet B", note: "Un regard neuf, commandé et payé par la mutuelle. Externe pour l’examen." },
      { code: "sept. SECONDE PARTIE   hébergeur        droit : contrat art. 14", note: "Le mot d’ISO 19011 : cette fois, la mutuelle est la cliente qui contrôle son fournisseur." },
      { code: "oct.  TIERS     visite d'un grand client préavis : 30 jours", note: "Les rôles s’inversent : la mutuelle est auditée par son client. Tiers pour l’examen, seconde partie pour l’ISO." },
      { code: "nov.  TIERCE PARTIE   ISO 27001, surveillance", note: "L’organisme de certification, indépendant des deux côtés." },
      { code: "suivi constats ouverts : revue mensuelle", note: "Un programme sans suivi des constats ne sert qu’à remplir un calendrier." },
    ] },
    further: [
      { name: "IIA, Global Internal Audit Standards", url: "https://www.theiia.org/en/standards/2024-standards/global-internal-audit-standards/", why: "Les normes mondiales de l’audit interne : objectivité, indépendance, suivi des plans d’action." },
      { name: "ISSAI 100, principes du contrôle public", url: "https://www.intosai.org/fileadmin/downloads/documents/open_access/ISSAI_100_to_400/issai_100/ISSAI_100_FR.pdf", why: "En français : les trois parties d’un audit (auditeur, responsable, lecteurs) et l’indépendance." },
      { name: "CSA, programme STAR", url: "https://cloudsecurityalliance.org/star", why: "Les questionnaires et preuves que publient les fournisseurs de cloud." },
    ],
  },
  "rapports-soc": {
    points: [
      { title: "Lire un rapport dans l’ordre", text: "L’avis d’abord : sans réserve (unqualified), avec réserve (qualified : bon, sauf sur un point qui compte), défavorable (adverse), ou impossibilité de conclure (disclaimer). Puis la période, le périmètre, la description. Enfin les tests et leurs exceptions, avec la réponse du fournisseur. Une exception ne condamne pas le rapport : elle se compare à vos besoins." },
      { title: "Les cinq critères de SOC 2", text: "Les Trust Services Criteria couvrent la sécurité, la disponibilité, l’intégrité du traitement, la confidentialité et la vie privée. Seule la sécurité est toujours présente. Un SOC 2 peut donc ne rien dire de la disponibilité. En décembre 2026, l’édition 2017 (précisions revues en 2022) sert toujours de base ; un projet de nouvelle édition est en consultation." },
      { title: "La lettre de transition", text: "Le rapport s’arrête au 30 septembre, et vous lisez en décembre. La lettre de transition (bridge ou gap letter) dit ce qui a changé depuis. La direction du fournisseur la signe : l’auditeur ne s’engage pas dessus. Environ trois mois au plus, c’est un usage, pas une règle de l’AICPA. Au-delà, demandez le rapport suivant." },
      { title: "Vos contrôles à vous", text: "Les CUEC (complementary user entity controls) sont les contrôles que le fournisseur suppose en place chez vous : retirer les comptes de vos partants, protéger vos clés. Copiez-les dans votre propre liste, avec un responsable. C’est la partie du rapport que l’on saute le plus." },
      { title: "Les sous-traitants du fournisseur", text: "Méthode inclusive : leurs contrôles sont dans le rapport. Méthode d’exclusion (carve-out) : ils sont laissés dehors, et il faut lire leur propre rapport. Un service hébergé chez un grand fournisseur de cloud exclut presque toujours ce dernier." },
      { title: "D’où vient le nom", text: "SOC veut dire ici System and Organization Controls, pas le centre qui surveille les alertes. L’AICPA, l’institut américain des comptables, en fixe les règles : la norme d’attestation SSAE 18, que l’on cite encore, modifiée depuis par d’autres (SSAE 21, SSAE 23). Hors des États-Unis, ISAE 3402 correspond à SOC 1, pas à SOC 2." },
    ],
    specimen: { title: "Ce que Samuel note en lisant", lines: [
      { code: "type       : SOC 2, type II", note: "Sécurité, et fonctionnement dans la durée. C’est ce qui était demandé." },
      { code: "période    : 01/10/2025 au 30/09/2026", note: "Douze mois. Presque trois mois se sont écoulés depuis." },
      { code: "critères   : sécurité, disponibilité, confidentialité", note: "La vie privée n’est pas couverte. Pour des données de santé, il faudra une autre preuve." },
      { code: "avis       : sans réserve", note: "Bon signe. Il n’empêche pas des exceptions dans le détail." },
      { code: "exception  : 2 départs sur 40 traités après 9 jours", note: "La même faiblesse que l’on cherche chez soi. On lit la réponse du fournisseur." },
      { code: "exclu      : fournisseur de cloud (carve-out)", note: "Un second rapport à demander." },
      { code: "CUEC 4     : le client retire ses propres comptes", note: "À la charge de la mutuelle. Responsable : Mariam." },
      { code: "transition : lettre du 15/12/2026, signée du fournisseur", note: "Elle parle d’octobre à mi-décembre. Une déclaration utile, pas une preuve vérifiée." },
    ] },
    further: [
      { name: "AICPA, la famille des rapports SOC", url: "https://www.aicpa-cima.com/resources/landing/system-and-organization-controls-soc-suite-of-services", why: "La source : ce que couvre chaque rapport et à qui il s’adresse." },
      { name: "AWS, questions sur les rapports SOC", url: "https://aws.amazon.com/fr/compliance/soc-faqs/", why: "Un cas réel : quels rapports, quelles périodes, et une lettre de transition mise à jour chaque mois." },
      { name: "AICPA, Trust Services Criteria", url: "https://www.aicpa-cima.com/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022", why: "Les critères de SOC 2 en vigueur : édition 2017, points d’attention revus en 2022." },
    ],
  },
  "certification-iso": {
    points: [
      { title: "L’étape 1 n’est pas une formalité", text: "L’auditeur lit le périmètre, l’analyse de risques, la déclaration d’applicabilité. Il vérifie que l’audit interne et la revue de direction sont planifiés et menés. Il signale ce qui deviendrait une non-conformité à l’étape 2. L’organisation a le temps de corriger entre les deux." },
      { title: "Majeure ou mineure", text: "Une non-conformité majeure met en doute la capacité du système à atteindre ses résultats. Une mineure, non. Plusieurs mineures sur la même exigence peuvent former une majeure. Avant la décision, une majeure doit être corrigée et la correction vérifiée ; pour une mineure, un plan accepté suffit. Si la majeure n’est pas levée six mois après l’étape 2, on refait l’étape 2." },
      { title: "La déclaration d’applicabilité", text: "La SoA relie l’analyse de risques aux mesures. Pour chaque mesure de l’Annexe A (93 dans l’édition 2022), elle dit si elle est retenue, pourquoi, et si elle est en place. Exclure est permis, avec une raison. « Pas de budget » n’en est pas une ; « aucun développement chez nous » peut l’être." },
      { title: "Trois ans, comptés comment ?", text: "Le premier cycle de trois ans part de la décision de certification. Les visites de surveillance ont lieu au moins une fois par année civile, sauf l’année du renouvellement. Elles regardent une partie du système, plus les points sensibles. Le renouvellement se termine avant l’expiration." },
      { title: "Qui contrôle le certificateur ?", text: "L’organisme de certification suit ISO/IEC 17021-1, complétée par ISO/IEC 27006-1 pour la sécurité de l’information. Un accréditeur national vérifie sa compétence et son impartialité : en France, le Cofrac. Un certificat sans accréditation existe, mais il vaut surtout ce que vaut la réputation de celui qui l’a signé." },
      { title: "Ni conseil, ni correction", text: "L’organisme qui certifie ne peut pas conseiller le même client sur son système de management. S’il a mené ses audits internes, il doit attendre au moins deux ans avant de le certifier. Il constate les écarts, l’organisation trouve et met en œuvre ses corrections." },
    ],
    specimen: { title: "Quatre lignes d’une SoA, puis le certificat", lines: [
      { code: "A.5.18 Droits d'accès     retenue   R-03   en place", note: "La mesure, le risque qui la justifie, son état. La norme demande ces trois informations." },
      { code: "A.8.13 Sauvegarde         retenue   R-07   en place", note: "L’auditrice demandera un essai de restauration, pas seulement la procédure." },
      { code: "A.8.24 Cryptographie      retenue   R-11   partielle", note: "Dire « partielle » est permis : le plan de traitement donne la suite et la date." },
      { code: "A.8.30 Dév. externalisé   exclue    aucun contrat de ce type", note: "Une exclusion avec sa raison. Si la mutuelle signe un tel contrat, la ligne change." },
      { code: "Périmètre : gestion des adhérents, siège et agence nord", note: "Ce que couvre le certificat. Le site d’archives n’y est pas." },
      { code: "Délivré le 12/01/2026, valable jusqu'au 11/01/2029", note: "Trois ans, si les visites de surveillance confirment." },
      { code: "Organisme accrédité, n° d'accréditation indiqué", note: "Le numéro se vérifie chez l’accréditeur. Une base mondiale, IAF CertSearch, recense aussi des certificats accrédités." },
    ] },
    further: [
      { name: "Cofrac, qu’est-ce que l’accréditation ?", url: "https://www.cofrac.fr/laccreditation/tout-savoir-sur-laccreditation/accreditation-cofrac-cest-quoi", why: "En français : la différence entre certifier et accréditer." },
      { name: "Global Accreditation Cooperation", url: "https://global-aci.org/", why: "L’organisation mondiale des accréditeurs, qui succède à l’IAF et à l’ILAC depuis janvier 2026. On y trouve l’accès à CertSearch." },
      { name: "AFNOR Certification, ISO/IEC 27001", url: "https://certification.afnor.org/numerique/certification-iso-27001", why: "Le parcours vu par un organisme qui certifie." },
    ],
  },
  "preuves-audit": {
    points: [
      { title: "Les deux mots exacts", text: "Suffisante (sufficient) : la quantité, qui grandit avec le risque. Appropriée (appropriate) : la qualité, c’est-à-dire pertinente et fiable. Pertinente : elle parle bien du contrôle testé. Fiable : on peut croire sa source. Une capture d’écran sans date peut être pertinente sans être fiable." },
      { title: "L’échelle de fiabilité", text: "En règle générale : une source indépendante vaut mieux qu’une source interne, ce que l’auditeur obtient lui-même vaut mieux que ce qu’on lui remet, un original vaut mieux qu’une copie, un écrit vaut mieux qu’une parole. Une donnée tirée d’un système mal contrôlé perd sa valeur." },
      { title: "Tirer au sort, ou choisir", text: "Échantillon statistique : chaque dossier a une chance connue d’être tiré, et l’on peut étendre le résultat à l’ensemble. Échantillon au jugement : l’auditeur choisit les cas risqués. Il apprend souvent plus, mais il ne peut pas en déduire un taux pour l’ensemble." },
      { title: "Combien de dossiers ?", text: "Avec 59 dossiers tirés au sort sans aucune erreur, on peut dire avec 95 % de confiance que le taux d’erreur est inférieur à 5 %. Avec 25 dossiers, cette confiance tombe à 72 %. La taille dépend du risque accepté bien plus que de la taille de la population, dès qu’elle est grande." },
      { title: "Partir du bon côté", text: "Pour savoir si chaque départ a fermé un compte, tirez dans la liste des départs, puis allez voir le système. Tirer dans la liste des comptes fermés ne montrerait que les départs traités. Le sens du test décide de ce qu’il peut trouver." },
      { title: "Un constat en cinq parties", text: "Le critère (criteria : ce qui était attendu), le constat (condition : ce que l’on a vu), la cause (cause), la conséquence (effect), et souvent la recommandation. Un autre auditeur, avec les mêmes papiers de travail, devrait arriver à la même conclusion : c’est le bon test d’un dossier." },
    ],
    specimen: { title: "Une feuille de travail", lines: [
      { code: "contrôle   : compte fermé le jour du départ", note: "Le critère, tel que la procédure l’écrit." },
      { code: "population : 212 départs en 2026, liste RH du 02/12", note: "Une source indépendante de l’équipe des accès, avec sa date et son total." },
      { code: "échantillon: 25, tirage aléatoire, graine 4471", note: "La graine permet à un autre de refaire le même tirage." },
      { code: "test       : date de départ / date de fermeture dans l'annuaire", note: "Un examen de traces, pas une question posée." },
      { code: "résultat   : 23 conformes, 2 écarts (n° 87 : 9 j, n° 140 : 21 j)", note: "Des faits, avec leur référence. N’importe qui peut les retrouver." },
      { code: "extension  : 2 écarts du même service, 100 % testé là", note: "Le jugement prend le relais : les deux cas ont un point commun." },
      { code: "cause      : départs annoncés par courriel, pas par le formulaire", note: "Ce que la correction devra viser. Le responsable la choisira." },
      { code: "revu par   : S.K., 09/12", note: "Une seconde personne relit. L’auditeur aussi est contrôlé." },
    ] },
    further: [
      { ...NIST_53A, why: "Examiner, interroger, tester : la méthode du NIST pour évaluer chaque mesure." },
      { name: "PCAOB AS 1105, Audit Evidence", url: "https://pcaobus.org/oversight/standards/auditing-standards/details/AS1105", why: "La définition précise de suffisant et approprié, dans l’audit financier." },
      { name: "ISSAI 100, principes du contrôle public", url: "https://www.intosai.org/fileadmin/downloads/documents/open_access/ISSAI_100_to_400/issai_100/ISSAI_100_FR.pdf", why: "En français : des éléments probants suffisants et appropriés, et comment l’auditeur les réunit." },
    ],
  },
};
