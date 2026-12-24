import type { Details } from "../types";

const NIST_34 = { name: "NIST SP 800-34 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final" };
const SGDSN = { name: "SGDSN, guide pour réaliser un plan de continuité d’activité", url: "https://armement.defense.gouv.fr/sites/default/files/2022-04/20130612_NP_SGDSN_guide_pca.pdf" };
const EBIOS = { name: "ANSSI, la méthode EBIOS Risk Manager", url: "https://messervices.cyber.gouv.fr/guides/la-methode-ebios-risk-manager-le-guide" };
const NIST_53 = { name: "NIST SP 800-53 Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final" };

export const DETAILS: Record<string, Details> = {
  "modelisation-menaces": {
    points: [
      { title: "Cinq symboles suffisent", text: "Rectangle : une entité externe (personne, autre système). Cercle : un processus. Deux traits parallèles : un magasin de données. Flèche : un flux. Pointillé : une frontière de confiance. Une donnée ne saute pas seule d’une personne à une base : s’il n’y a pas de processus entre les deux, le dessin est incomplet." },
      { title: "Où passe la frontière", text: "Entre Internet et l’application, bien sûr. Mais aussi entre deux niveaux de droits sur la même machine, entre deux clients d’un même service, entre la maison et un partenaire. La règle : le côté qui reçoit vérifie, sans croire ce que l’autre dit avoir déjà contrôlé." },
      { title: "Jusqu’où détailler", text: "On commence par un schéma de contexte, avec le système en un seul cercle, puis on l’ouvre. Repère courant : inutile de descendre dans un processus qui ne contient plus aucune frontière de confiance." },
      { title: "Les hypothèses s’écrivent", text: "« Le chiffrement s’arrête au répartiteur. » « Le réseau d’administration est séparé. » Chaque hypothèse soutient une partie du modèle. Le jour où elle tombe, on sait quelles menaces rouvrir." },
      { title: "Trois points de départ", text: "Par les actifs : ce que l’on veut protéger. Par l’attaquant : qui, avec quels moyens. Par le système : son dessin, flux après flux. Partir du système est souvent le plus simple pour une équipe de développement, car elle le connaît mieux que ses adversaires." },
    ],
    specimen: { title: "Une entrée du modèle de menaces", lines: [
      { code: "flux F3 : navigateur -> API d'adhésion, HTTPS, port 443", note: "Un flux précis, avec son sens. « Le site web » serait trop vague pour y chercher une menace." },
      { code: "franchit : Internet | zone web", note: "La frontière de confiance traversée. Tout ce qui arrive du côté gauche se vérifie du côté droit." },
      { code: "données : identité, coordonnées bancaires, numéro d'adhérent", note: "Ce qui voyage. C’est ce qui permettra d’estimer l’impact." },
      { code: "hypothèse : TLS se termine sur le répartiteur de charge", note: "Donc le trajet entre le répartiteur et l’API n’est pas couvert par ce TLS-là : c’est un autre flux, à étudier à part." },
      { code: "menace T-07 : un adhérent lit le dossier d'un autre", note: "Écrite comme une phrase que le métier comprend. En STRIDE : divulgation d’information." },
      { code: "réponse : réduire ; droit vérifié à chaque dossier ; resp. Lina", note: "Une des quatre réponses au risque, une mesure, un nom. Sans nom, rien ne se fait." },
      { code: "preuve : test AUTHZ-12, réussi le 2026-12-18", note: "La quatrième question : la parade existe, et on l’a vérifiée." },
    ] },
    further: [
      { name: "Threat Modeling Manifesto", url: "https://www.threatmodelingmanifesto.org/", why: "Les quatre questions, avec les valeurs et les erreurs à éviter." },
      { name: "OWASP, Threat Modeling Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html", why: "Une démarche courte, du dessin à la vérification." },
      { ...EBIOS, why: "La méthode française : ses scénarios stratégiques puis opérationnels jouent le même rôle, à l’échelle d’une organisation." },
    ],
  },
  stride: {
    points: [
      { title: "STRIDE par élément", text: "Chaque symbole du dessin n’est pas exposé aux six menaces. Une entité externe : S et R. Un processus : les six. Un flux : T, I, D. Un magasin de données : T, I, D, et R quand il contient les journaux. Cette grille évite de poser des questions sans objet." },
      { title: "STRIDE par interaction", text: "Variante : on examine chaque trio origine, flux, destination, car une menace naît souvent de la rencontre de deux éléments. Elle est plus facile à raconter, mais la table à suivre est plus longue. L’outil gratuit de Microsoft propose ses menaces de cette façon, à partir des flux que l’on a tracés." },
      { title: "S ou E : le piège classique", text: "Usurper, c’est être pris pour un autre : la preuve d’identité a cédé. Élever ses droits, c’est rester soi-même et obtenir plus que prévu : le contrôle d’accès a cédé. Une attaque réelle enchaîne souvent les deux. L’examen demande celle que la phrase décrit." },
      { title: "La répudiation est un manque de preuve", text: "Un journal que l’auteur peut modifier ne prouve rien. Un code d’authentification (HMAC) non plus, face à un tiers : les deux parties ont la même clé, donc chacune a pu le produire. Il faut une signature à clé privée, ou un journal tenu hors de portée de l’auteur." },
      { title: "Ce que STRIDE ne voit pas", text: "Il vise la sécurité d’un système, pas la vie privée : une collecte excessive ne tombe dans aucune case. LINDDUN, né à l’université KU Leuven, reprend l’idée pour la vie privée. STRIDE ne dit rien non plus de la vraisemblance ni de l’impact." },
    ],
    specimen: { title: "La grille « par élément »", lines: [
      { code: "élément              S  T  R  I  D  E", note: "Six colonnes, une par menace. On coche avant de discuter." },
      { code: "entité externe       x  .  x  .  .  .", note: "On peut se faire passer pour elle, et elle peut nier. Ses faiblesses internes ne sont pas dans notre périmètre." },
      { code: "processus            x  x  x  x  x  x", note: "Le seul élément exposé aux six : il reçoit, transforme, décide, et tourne avec des droits." },
      { code: "flux de données      .  x  .  x  x  .", note: "Modifié en route, écouté, ou coupé. L’usurpation se traite aux deux bouts du flux." },
      { code: "magasin de données   .  x  *  x  x  .", note: "L’étoile : la répudiation s’ajoute si ce magasin garde les journaux. Les effacer, c’est effacer la preuve." },
    ] },
    further: [
      { name: "Microsoft, les menaces du Threat Modeling Tool", url: "https://learn.microsoft.com/fr-fr/azure/security/develop/threat-modeling-tool-threats", why: "La définition de chaque lettre, par l’éditeur qui a créé STRIDE. En français." },
      { name: "MSDN Magazine, STRIDE et les diagrammes de flux", url: "https://learn.microsoft.com/en-us/archive/msdn-magazine/2006/november/uncover-security-design-flaws-using-the-stride-approach", why: "L’article qui donne la grille par élément et déroule un exemple complet." },
      { name: "OWASP Threat Dragon", url: "https://owasp.org/projects/threat-dragon", why: "Un outil libre pour dessiner les flux et y accrocher des menaces." },
    ],
  },
  "priorite-menaces": {
    points: [
      { title: "Comment se calcule DREAD", text: "Cinq notes, souvent de 0 à 10, puis la moyenne : dommage, reproductibilité, facilité d’exploitation, personnes touchées, facilité de découverte. Exemple : (8 + 10 + 7 + 6 + 4) / 5 = 7. Rien ne dit ce qui sépare un 6 d’un 7, et une moyenne peut cacher un dommage à 10." },
      { title: "Pourquoi on s’en éloigne", text: "Le critère « découverte » récompense le secret : une faille discrète est moins bien notée, jusqu’au jour où elle est publiée. Chez Microsoft, où DREAD est né, on lui a préféré des critères écrits par type de faille (bug bar), pour que deux personnes arrivent au même résultat." },
      { title: "Calculer dans un arbre", text: "Avec un coût : un nœud OU prend le moins cher de ses enfants, un nœud ET fait la somme. Avec des probabilités indépendantes, un nœud ET multiplie. La racine donne alors l’attaque la moins chère, donc la première à traiter." },
      { title: "Arbre d’attaque, arbre de défaillance", text: "Le dessin est le même, la question diffère. L’arbre de défaillance (fault tree) vient de la sûreté : quelle combinaison de pannes mène à l’accident ? L’arbre d’attaque suppose quelqu’un qui choisit son chemin, et qui en change si on le ferme." },
      { title: "Gravité n’est pas risque", text: "CVSS mesure la gravité technique d’une vulnérabilité. EPSS estime la probabilité qu’elle soit exploitée dans les 30 jours. Aucun des deux ne connaît vos adhérents : l’impact pour l’activité vient de vous. PASTA l’exige dès sa première étape." },
      { title: "Le prix de PASTA", text: "Sept étapes, des ateliers avec le métier et la technique, des données de menace à jour : la méthode convient à une application critique. Pour un petit projet, les quatre questions et STRIDE donnent déjà beaucoup, pour bien moins d’effort." },
    ],
    specimen: { title: "Un arbre d’attaque chiffré, en jours d’effort", lines: [
      { code: "BUT  lire un dossier médical            OU   =  3", note: "Un nœud OU prend le plus petit de ses trois enfants : 3, 6 et 8." },
      { code: " 1   se connecter comme Awa             ET   =  3", note: "Il faut les deux étapes suivantes. On additionne : 1 + 2." },
      { code: " 1.1   obtenir son mot de passe              1", note: "Une feuille : une action, avec un effort estimé à plusieurs, pas par une seule personne." },
      { code: " 1.2   passer le code reçu par SMS           2", note: "Le maillon à renforcer : avec une clé liée au site, ce chiffre monterait nettement." },
      { code: " 2   voler une bande de sauvegarde      ET   =  6", note: "Prendre la bande, puis la lire. Chiffrée avec une clé gardée ailleurs, cette branche devient très chère." },
      { code: " 3   convaincre un employé d'exporter        8", note: "Aujourd’hui la plus chère. Si l’on ferme les deux autres, c’est par là que l’attaquant passera." },
    ] },
    further: [
      { name: "Bruce Schneier, Attack Trees", url: "https://www.schneier.com/academic/archives/1999/12/attack_trees.html", why: "L’article de 1999 qui a fait connaître la méthode : nœuds ET, OU, coûts." },
      { name: "VerSprite, PASTA et les autres référentiels", url: "https://versprite.com/resources/blog/understanding-7-stages-pasta-threat-modeling/", why: "Ce qui nourrit chacune des sept étapes (ATT&CK, CVSS, arbres d’attaque), par l’un des auteurs de la méthode." },
      { ...EBIOS, why: "Les scénarios opérationnels : des chemins d’attaque et leur vraisemblance, dans une méthode publique en français." },
    ],
  },
  "risque-fournisseur": {
    points: [
      { title: "Lire un rapport SOC 2", text: "Type 1 : la conception des contrôles à une date. Type 2 : leur fonctionnement sur une période. Regardez le périmètre, les écarts relevés, les sous-traitants exclus et les contrôles laissés au client (CUEC). Entre la fin de la période et aujourd’hui, une lettre du fournisseur fait le pont, mais ce n’est pas un avis d’auditeur." },
      { title: "Un questionnaire est une déclaration", text: "Il dit ce que le fournisseur veut bien dire. On demande donc des pièces pour les réponses qui comptent. Les notes de sécurité calculées de l’extérieur ne voient que ce qui est exposé sur Internet : utiles pour une alerte, insuffisantes pour décider." },
      { title: "Le rang n, côté loi", text: "Le RGPD (article 28) demande l’autorisation écrite du client, spécifique ou générale, avant tout sous-traitant de données. Les mêmes obligations doivent le suivre. Et si ce second rang échoue, le premier reste responsable devant le client." },
      { title: "DORA, pour la finance et l’assurance", text: "Ce règlement européen s’applique depuis le 17 janvier 2025. Il demande un registre des contrats informatiques, des clauses précises (articles 28 et 30) et, pour les fonctions critiques, une stratégie de sortie. Il vise notamment les assureurs. Les plus petits, hors du champ de Solvabilité II, en sont exclus (article 2), et les microentreprises ont des règles allégées." },
      { title: "La concentration", text: "Trois fournisseurs différents, un seul cloud en dessous : une panne les arrête ensemble. Le registre doit donc noter sur quoi chacun s’appuie. Certains risques ne se voient que quand on regarde tous les contrats en même temps." },
      { title: "La sortie, avant la dispute", text: "Format des données rendues, durée d’aide au transfert, preuve d’effacement, copies de sauvegarde comprises. Pour un logiciel vital, le code source peut être confié à un tiers (séquestre, escrow), qui le remet si l’éditeur disparaît." },
    ],
    specimen: { title: "Extraits d’un contrat d’hébergement", lines: [
      { code: "7.1  Disponibilité : 99,9 % par mois, hors maintenance annoncée", note: "Sur 30 jours, cela permet environ 43 minutes d’arrêt. La maintenance annoncée n’est pas comptée : demandez combien d’heures." },
      { code: "7.4  Avoir : 10 % de la mensualité par tranche de 0,1 % manquante", note: "L’avoir rembourse une part du prix, pas votre perte d’activité. C’est une incitation, pas une assurance." },
      { code: "9.2  Alerte : tout incident touchant nos données, sous 24 h", note: "Sous le RGPD, la mutuelle a 72 heures pour notifier l’autorité une fois qu’elle a connaissance de la violation. Un délai écrit évite de l’apprendre trop tard." },
      { code: "11   Audit : une fois par an, préavis 15 jours, et après incident", note: "Le droit d’audit. « Et après incident » compte autant que l’audit annuel." },
      { code: "12.3 Sous-traitance : accord écrit préalable, mêmes obligations", note: "Le rang n. Sans cette ligne, vos données peuvent changer de mains sans que vous le sachiez." },
      { code: "18   Fin : export CSV sous 30 jours, effacement attesté sous 60", note: "La sortie : un format lisible, une date, une preuve. L’effacement vient après la vérification de l’export." },
    ] },
    further: [
      { name: "NIST SP 800-161 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final", why: "La référence sur le risque de la chaîne d’approvisionnement, avec un questionnaire d’évaluation." },
      { name: "ANSSI, externalisation et sécurité", url: "https://messervices.cyber.gouv.fr/guides/externalisation-et-securite-des-systemes-dinformation-un-guide-pour-maitriser-les", why: "Un guide ancien mais clair : les risques de l’externalisation et les exigences à écrire." },
      { name: "CNIL, gérer la sous-traitance", url: "https://www.cnil.fr/fr/securite-gerer-la-sous-traitance", why: "Ce que le contrat doit prévoir quand des données personnelles sont confiées." },
    ],
  },
  "materiel-piege": {
    points: [
      { title: "Une chaîne qui commence dans le silicium", text: "Un petit code gravé dans la puce vérifie le micrologiciel, qui vérifie le chargeur, qui vérifie le système. Si le premier maillon peut être réécrit, les vérifications suivantes ne prouvent plus rien. C’est pour cela qu’on le veut immuable, dans le matériel." },
      { title: "Vérifié ou mesuré", text: "Démarrage vérifié (verified boot) : un maillon dont la signature est fausse ne démarre pas. Démarrage mesuré (measured boot) : chaque maillon est noté sous forme d’empreinte dans le TPM, et rien ne s’arrête. Un serveur distant demande ensuite ces mesures signées et décide : c’est l’attestation." },
      { title: "Protéger, détecter, rétablir", text: "Le NIST (SP 800-193) attend trois capacités d’un micrologiciel : n’accepter que des mises à jour authentifiées, repérer une altération, revenir à une version saine. Un poste qui détecte sans savoir se rétablir reste bloqué jusqu’à une réparation à la main." },
      { title: "La PUF, une empreinte de naissance", text: "Deux puces issues du même masque diffèrent un peu. Un circuit PUF en tire une réponse propre à chaque puce, donc une clé que l’on peut recalculer au lieu de la stocker. La réponse varie avec la température et l’âge : il faut une correction d’erreurs. Certaines PUF ont aussi été modélisées par des chercheurs." },
      { title: "SBOM, HBOM et leurs limites", text: "La SBOM liste les composants logiciels (formats SPDX ou CycloneDX), la HBOM les composants matériels. À la publication d’une faille, on sait vite où l’on est touché. Mais une liste n’est qu’une déclaration : sans signature ni preuve d’origine, elle ne montre pas un ajout malveillant." },
      { title: "Entre l’usine et vous", text: "Le trajet compte autant que l’usine : entrepôt, transport, réparation, revente. Mesures courantes : circuit autorisé, livraison suivie, contrôle d’un échantillon tiré au hasard, pièces de rechange suivies elles aussi. Le NIST SP 800-53 y consacre SR-9, SR-10 et SR-11." },
    ],
    specimen: { title: "La réception d’un poste, pas à pas", lines: [
      { code: "scellé 48213 : intact, identique au bon de livraison", note: "Utile, mais faible : un scellé s’imite. Le numéro doit venir du constructeur par un autre chemin que le carton." },
      { code: "$ openssl verify -CAfile racine-fabricant.pem ek.pem", note: "On vérifie le certificat de la puce (clé d’endossement, EK) avec l’autorité du fabricant, téléchargée sur son site. S’il existe une autorité intermédiaire, on l’ajoute avec -untrusted." },
      { code: "ek.pem: OK", note: "Le certificat est authentique. Un certificat se copie : reste à prouver que cette puce détient bien la clé privée, par un défi." },
      { code: "$ tpm2_pcrread sha256:0,7", note: "On lit deux registres de mesure du TPM. Pour décider à distance, on demanderait plutôt une copie signée par la puce (tpm2_quote)." },
      { code: "    0 : 0xA41E07C95B72D8F3…", note: "PCR 0 : le code du micrologiciel (valeur inventée, coupée ici). À comparer à la valeur attendue pour ce modèle et cette version." },
      { code: "    7 : 0x5F90B3E62C17A84D…", note: "PCR 7 : l’état de Secure Boot et les clés qu’il accepte. Il change si quelqu’un ajoute sa propre clé." },
    ] },
    further: [
      { name: "NIST SP 1800-34", url: "https://csrc.nist.gov/pubs/sp/1800/34/final", why: "Une mise en pratique complète : vérifier que les pièces d’un ordinateur livré sont authentiques." },
      { name: "NIST SP 800-193", url: "https://csrc.nist.gov/pubs/sp/800/193/final", why: "Racines de confiance, protection, détection et rétablissement du micrologiciel." },
      { name: "ANSSI, exigences de sécurité matérielles", url: "https://messervices.cyber.gouv.fr/guides/exigences-de-securite-materielles", why: "Ce qu’il faut demander dans un appel d’offres pour des postes et serveurs x86." },
    ],
  },

  recrutement: {
    points: [
      { title: "Le casier judiciaire, vu de France", text: "Selon la CNIL, sans texte qui le prévoit pour le poste, un recruteur ne peut en principe pas demander d’extrait. S’il peut justifier un lien direct et nécessaire avec l’emploi, il regarde le document papier, note « oui » ou « non », et ne garde aucune copie. Ailleurs, les règles changent : on demande au juridique." },
      { title: "Références et réseaux sociaux", text: "Un ancien employeur s’appelle si le candidat en est informé. La CNIL conseille de laisser de côté les réseaux sociaux non professionnels : on y lit la santé, la religion ou la vie de famille, des informations que l’on n’a pas à connaître et qui exposent à une accusation de discrimination." },
      { title: "Combien de temps garder", text: "Repères de la CNIL pour un candidat non retenu. Trois mois après la décision, pour pouvoir l’expliquer. Deux ans au plus après le dernier contact, pour le rappeler plus tard, s’il l’accepte ou s’il est prévenu et peut s’y opposer simplement. Cinq ans en archive, à accès restreint, pour se défendre en cas de litige." },
      { title: "La non-concurrence se mérite", text: "En France, elle doit protéger un intérêt légitime, être limitée dans le temps, l’espace et l’activité, et être payée. S’il manque une condition, elle n’est pas valable. La Californie, elle, l’écarte presque toujours. La confidentialité, plus facile à faire respecter, est donc la première protection." },
      { title: "Le candidat qui n’existe pas", text: "Un entretien en visioconférence peut être tenu par une autre personne, ou par un visage imité. Pour un poste à distance avec des droits étendus : pièce d’identité vérifiée sérieusement, une rencontre si possible, et l’ordinateur livré à une adresse contrôlée." },
      { title: "Vérifier n’est pas un acte unique", text: "Une promotion vers un poste sensible demande un nouvel examen, au niveau du nouveau poste. Le NIST SP 800-53 le prévoit : PS-2 classe les postes selon leur risque, PS-3 demande une vérification avant l’accès, puis à nouveau dans les cas définis." },
    ],
    specimen: { title: "La fiche de vérification d’un poste", lines: [
      { code: "poste : comptable, valide les virements ; sensibilité : élevée", note: "La justification de tout ce qui suit. Un poste sans accès aux paiements aurait une fiche plus courte." },
      { code: "identité : pièce vue en personne le 2026-11-30 ; copie : non", note: "On note que le contrôle a été fait. La copie n’est gardée que si une règle l’exige." },
      { code: "diplôme : confirmé par l'école, à la demande du candidat", note: "On vérifie à la source, pas sur le document fourni." },
      { code: "références : 2 appels, personnes indiquées par le candidat", note: "Il sait qui est appelé et pourquoi. Les questions portent sur le travail." },
      { code: "casier : non demandé, aucun texte ne le prévoit ici", note: "Ne pas demander est aussi une décision. L’écrire évite qu’un autre recruteur le fasse." },
      { code: "signés le 2026-12-01 : contrat, confidentialité, charte v4", note: "Avec la version de la charte : on saura quelle règle s’appliquait." },
      { code: "accès ouverts le 2026-12-01, après signature", note: "L’ordre compte. Un accès donné la veille aurait été donné sans engagement." },
    ] },
    further: [
      { name: "CNIL, le guide du recrutement", url: "https://www.cnil.fr/fr/le-guide-du-recrutement", why: "Dix-neuf fiches : données permises, casier, réseaux sociaux, durées de conservation." },
      { name: "Service Public, la clause de non-concurrence", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1910", why: "Les conditions de validité en France, tenues à jour." },
      { ...NIST_53, why: "La famille PS (Personnel Security) : classer les postes, vérifier, faire signer." },
    ],
  },
  "fin-contrat": {
    points: [
      { title: "Fermer le compte ne ferme pas tout", text: "Restent les sessions ouvertes, les jetons d’application, les clés SSH et d’API créées à son nom, le téléphone synchronisé, les comptes partagés dont elle connaît le secret. La liste se prépare avant, sinon on l’écrit de mémoire pendant l’entretien." },
      { title: "Garder avant d’effacer", text: "Boîte de courriel, fichiers, disque de l’ordinateur : on gèle d’abord. Un litige peut imposer de conserver (legal hold). Réinstaller le poste le jour même pour l’arrivant suivant détruit peut-être la seule preuve d’une fuite." },
      { title: "Le départ d’un administrateur", text: "Il connaît les comptes de secours, l’accès au bureau d’enregistrement des noms de domaine, la racine du cloud, la signature du code. On change ces secrets, et l’on cherche ce qui tourne sous son nom : tâches planifiées, scripts, certificats." },
      { title: "L’examen et le droit du travail", text: "L’examen imagine un départ annoncé et immédiat. En France, un licenciement passe par une convocation, puis un entretien, avec un délai légal entre les deux. La personne reste salariée pendant ce temps. L’accès se règle alors avec le juridique : réduction, dispense d’activité, mise à pied conservatoire." },
      { title: "Les jours d’avant", text: "Une copie massive de fichiers arrive souvent avant la démission, pas après. Une alerte sur les volumes inhabituels aide, à condition d’être proportionnée et annoncée aux salariés. L’entretien de départ, lui, sert aussi à apprendre pourquoi les gens partent." },
    ],
    specimen: { title: "La feuille de route d’un départ subi", lines: [
      { code: "J-1 17:00  RH -> accès : départ demain 10:00, confidentiel", note: "Une personne prévenue à l’avance, pas toute l’équipe : une rumeur suffit à tout compromettre." },
      { code: "10:00  entretien commencé : RH, responsable, salle 2", note: "Le signal de départ pour les accès. Quelqu’un doit donc le donner en direct." },
      { code: "10:02  compte désactivé, sessions et jetons révoqués", note: "Désactivé, pas supprimé : les fichiers et l’historique restent lisibles." },
      { code: "10:03  badge 0417 désactivé, accès distant fermé", note: "Le physique et le distant en même temps. Oublier l’un rend l’autre inutile." },
      { code: "10:40  rendus : PC 2231, téléphone, clé du bureau ; reçu signé", note: "La liste vient de l’inventaire, pas de la mémoire de chacun." },
      { code: "11:30  secrets partagés changés : banque, réseaux sociaux", note: "Ce que la fermeture du compte ne couvre pas." },
      { code: "J+30   boîte fermée ; dossiers remis au responsable", note: "Un délai fixé par la règle de la maison, avec une réponse automatique entre-temps." },
    ] },
    further: [
      { ...NIST_53, why: "PS-4 (fin de contrat) et PS-5 (mutation) : les gestes attendus, dont le délai de coupure à fixer soi-même." },
      { name: "CISA, prévention de la menace interne", url: "https://www.cisa.gov/topics/physical-security/insider-threat-mitigation", why: "Repérer et traiter un risque interne sans traiter tout le monde en suspect." },
      { name: "CNIL, la gestion du personnel", url: "https://www.cnil.fr/fr/les-regles-pour-la-gestion-du-personnel", why: "Ce que l’on garde du dossier d’un salarié parti, et ce que l’on doit lui dire." },
    ],
  },
  prestataires: {
    points: [
      { title: "Personne ne signale leur départ", text: "Un salarié qui part apparaît dans le logiciel des ressources humaines. Un prestataire, rarement. Sans registre à part, avec un référent et une date, son compte survit à la mission. C’est une source classique de comptes dormants." },
      { title: "Une date de fin a ses limites", text: "L’expiration empêche une nouvelle ouverture de session. Une session déjà ouverte, un ticket Kerberos (dix heures par défaut dans Active Directory) ou un jeton d’application peuvent durer un peu plus. Pour une fin immédiate, il faut aussi révoquer." },
      { title: "Accompagner, vraiment", text: "Un accompagnateur qui ne comprend pas ce que fait le technicien ne contrôle rien. En salle sensible, il connaît la tâche prévue et peut l’arrêter. À distance, l’équivalent est une session ouverte à la demande, enregistrée, par un point de passage unique." },
      { title: "Avec quel ordinateur ?", text: "Le poste du prestataire échappe à vos mises à jour. Trois réponses courantes : lui prêter un poste de la maison, lui donner un bureau virtuel d’où rien ne se copie, ou exiger par contrat un niveau minimal et le vérifier à la connexion." },
      { title: "Qui donne les ordres ?", text: "Le contrat achète un résultat ou un service. Diriger le consultant comme un salarié (horaires, congés, évaluation) peut faire requalifier la relation. La maison fixe donc les règles de sécurité et le résultat attendu. Son employeur garde l’autorité sur lui." },
      { title: "La confiance attire", text: "MITRE ATT&CK décrit l’entrée par une relation de confiance (T1199) : on pirate le petit prestataire pour entrer chez son gros client. Un accès permanent « pour dépanner plus vite » est exactement ce que l’attaquant espère trouver." },
    ],
    specimen: { title: "Le compte d’une consultante, dans Active Directory", lines: [
      { code: "New-ADUser -Name \"Lea Martin (ext)\" -SamAccountName \"ext-lmartin\" `", note: "Un compte à son nom. Le préfixe « ext- » permet de les retrouver tous. Sans mot de passe fourni, il est créé désactivé. L’accent grave continue la commande à la ligne." },
      { code: "  -Company \"Cabinet Baobab\" -Manager \"koffi\" `", note: "Sa société, et le référent interne qui répond de la mission." },
      { code: "  -AccountExpirationDate \"2027-02-01\"", note: "Sans heure, c’est minuit au début du 1er février : le dernier jour utilisable est le 31 janvier." },
      { code: "Add-ADGroupMember \"GG-Adhesion-Lecture\" -Members \"ext-lmartin\"", note: "Un seul groupe, en lecture : le périmètre écrit dans le contrat." },
      { code: "Search-ADAccount -AccountExpiring -TimeSpan 14.00:00:00", note: "Les comptes qui expirent dans les 14 jours. De quoi demander à chaque référent : on arrête ou on prolonge ?" },
      { code: "Get-ADUser -Filter 'SamAccountName -like \"ext-*\"' -Properties AccountExpirationDate |", note: "Le contrôle inverse, à lancer chaque mois : tous les comptes externes…" },
      { code: "  Where-Object { $null -eq $_.AccountExpirationDate }", note: "… qui n’ont aucune date de fin. La liste devrait être vide." },
    ] },
    further: [
      { name: "MITRE ATT&CK, Trusted Relationship (T1199)", url: "https://attack.mitre.org/techniques/T1199/", why: "Comment des attaquants sont entrés par un prestataire, et ce qui l’aurait limité." },
      { name: "CNIL, exemples de clauses de sous-traitance", url: "https://www.cnil.fr/fr/sous-traitance-exemple-de-clauses", why: "Des clauses à adapter : confidentialité des personnes, sort des données, audit." },
      { name: "ANSSI, administration sécurisée", url: "https://messervices.cyber.gouv.fr/guides/recommandations-relatives-ladministration-securisee-des-si", why: "Les principes d’un accès d’administration maîtrisé, à appliquer aussi à ceux qui viennent de l’extérieur." },
    ],
  },
  sensibilisation: {
    points: [
      { title: "Signaler vaut mieux que ne pas cliquer", text: "Faire tomber les clics à zéro est hors d’atteinte. Mais un seul signalement rapide permet de retirer le message de toutes les boîtes. Si les réactions arrivent dans un ordre au hasard, on attend en moyenne C / (S + 1) clics avant la première alerte, pour C personnes qui cliquent et S qui signalent." },
      { title: "Un taux de clic seul ne veut rien dire", text: "Il dépend surtout de la difficulté du message. L’échelle Phish Scale du NIST la mesure avec deux critères : le nombre d’indices visibles, et la ressemblance avec le travail réel de la cible. On compare ensuite des campagnes de même difficulté." },
      { title: "L’exercice ne doit pas blesser", text: "Pas de fausse prime, pas de faux plan social, pas de liste de noms affichée. On prévient les représentants du personnel et l’on explique le but. Une équipe humiliée cesse de signaler, et l’on perd le seul capteur qui comptait." },
      { title: "Trois niveaux, et un programme", text: "L’examen attend la distinction entre sensibilisation, formation et éducation. En 2024, le NIST a réécrit son guide (SP 800-50 Rev. 1) : il note que ces mots sont employés de façon variable, et parle d’un programme d’apprentissage unique, du premier jour au rôle le plus sensible." },
      { title: "Par rôle, et avant l’accès", text: "La formation liée au rôle précède les droits qui vont avec, puis se renouvelle (NIST SP 800-53, AT-3). Le comptable travaille la fraude au virement, le développeur les injections, la direction la communication de crise." },
      { title: "Quatre étages de mesure", text: "Le modèle de Kirkpatrick : ont-ils apprécié, ont-ils appris, ont-ils changé, la maison va-t-elle mieux ? Les deux premiers sont faciles à mesurer et peu parlants. Les deux derniers demandent de comparer avant et après." },
    ],
    specimen: { title: "Le bilan d’une campagne d’essai", lines: [
      { code: "cible : 400 personnes ; difficulté : moyenne (Phish Scale)", note: "Sans la difficulté, la suite ne se compare à rien." },
      { code: "liens ouverts : 36 (9,0 %)", note: "À nettoyer d’abord : certains filtres de courriel ouvrent les liens tout seuls pour les tester." },
      { code: "mots de passe saisis : 11 (2,8 %)", note: "Le geste le plus grave. La page d’essai compte la saisie, elle n’enregistre pas le mot de passe." },
      { code: "signalements : 140 (35,0 %), dont 9 après avoir cliqué", note: "Neuf personnes ont cliqué puis prévenu. C’est exactement ce que l’on veut : on les remercie." },
      { code: "premier signalement : 3 min après l'envoi", note: "Le chiffre qui compte pour la salle de veille. Plus il est court, moins il y a de victimes." },
      { code: "suite : atelier de 20 min avec l'équipe Achats", note: "Une action ciblée, là où le besoin se voit. Pas un module de plus pour tout le monde." },
    ] },
    further: [
      { name: "NIST SP 800-50 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/50/r1/final", why: "Construire, mesurer et améliorer un programme d’apprentissage." },
      { name: "NIST, Phish Scale User Guide", url: "https://www.nist.gov/publications/nist-phish-scale-user-guide", why: "Noter la difficulté d’un message d’essai, pour que les chiffres se comparent." },
      { name: "Cybermalveillance.gouv.fr, kit de sensibilisation", url: "https://www.cybermalveillance.gouv.fr/tous-nos-contenus/kit-de-sensibilisation", why: "Des fiches, des vidéos et des affiches en français, prêtes à distribuer." },
    ],
  },
  "ingenierie-sociale": {
    points: [
      { title: "Authentifié ne veut pas dire honnête", text: "DMARC, appuyé sur SPF et DKIM, vérifie que le message est autorisé par le domaine affiché. Un domaine presque identique, acheté par l’attaquant, passe les trois contrôles. Avec une politique stricte (quarantine ou reject), ils gênent l’usurpation exacte de votre domaine, pas sa ressemblance." },
      { title: "La vraie boîte, entre de mauvaises mains", text: "Dans la compromission de messagerie professionnelle (BEC), le message part parfois du vrai compte d’un fournisseur, au milieu d’un vrai échange. Seul le compte bancaire change. Aucun filtre n’a de raison de réagir : il reste le rappel à un numéro déjà connu." },
      { title: "L’image et la voix ne prouvent plus", text: "En 2024, à Hong Kong, un salarié du groupe Arup a payé environ 25 millions de dollars en quinze virements. Il s’était d’abord méfié d’un courriel. Une visioconférence avec de faux collègues, visages et voix imités, l’a rassuré. La parade est un contrôle hors de l’appel, pas un œil plus exercé." },
      { title: "Le vocabulaire de l’examen", text: "Baiting : un appât, comme une clé USB trouvée. Quid pro quo : un service contre une information. Watering hole : piéger un site que la cible fréquente. Shoulder surfing : lire par-dessus l’épaule. Dumpster diving : fouiller les poubelles. Tailgating : suivre à l’insu. Piggybacking : entrer avec l’accord de quelqu’un." },
      { title: "La fatigue des demandes", text: "L’attaquant a déjà le mot de passe et envoie des demandes de validation en série, parfois avec un appel du « support ». La personne finit par accepter. Une saisie de nombre affiché réduit ce risque. Une clé d’accès liée au site va plus loin : il n’y a plus de demande à accepter." },
      { title: "Après l’erreur, la vitesse", text: "Un virement signalé dans les heures qui suivent a plus de chances d’être bloqué. Un mot de passe donné se change tout de suite, et les sessions se ferment. Tout cela suppose que la personne ose le dire : la sanction automatique fait perdre ces heures." },
    ],
    specimen: { title: "Les en-têtes d’un courriel frauduleux", lines: [
      { code: "From: \"Nadège, direction\" <nadege@tamarln.example>", note: "Le nom affiché est libre : on y met ce que l’on veut. Dans l’adresse, un « l » a pris la place du « i » de tamarin." },
      { code: "Reply-To: direction@boite-libre.example", note: "Une réponse partirait vers une troisième adresse. Cela existe dans des envois honnêtes, mais pas d’une directrice à son comptable." },
      { code: "Received: from mail.tamarln.example (unknown [203.0.113.45])", note: "La ligne écrite par votre propre serveur : l’adresse qui s’est connectée. Les lignes Received plus anciennes peuvent être inventées." },
      { code: "Authentication-Results: mx.tamarin.example; spf=pass;", note: "Écrit par votre serveur à la réception. SPF réussit, car l’attaquant a autorisé son propre serveur." },
      { code: "  dkim=pass header.d=tamarln.example; dmarc=pass", note: "Tout est au vert, pour le mauvais domaine. C’est « header.d » qu’il faut lire, pas « pass »." },
      { code: "X-Tamarin-Externe: oui", note: "Une marque ajoutée par la maison à tout courriel venu de dehors. Un message de la vraie directrice n’en porterait pas." },
    ] },
    further: [
      { name: "CNIL, la fraude au président", url: "https://www.cnil.fr/fr/le-faux-ordre-de-virement-international-ou-fraude-au-president", why: "Le déroulement de l’attaque et les mesures à prendre, avant et après." },
      { name: "Cybermalveillance.gouv.fr, l’hameçonnage", url: "https://www.cybermalveillance.gouv.fr/tous-nos-contenus/fiches-reflexes/hameconnage-phishing", why: "Que faire si l’on a cliqué, donné un mot de passe ou un numéro de carte." },
      { name: "CISA, Phishing Guidance", url: "https://www.cisa.gov/resources-tools/resources/phishing-guidance-stopping-attack-cycle-phase-one", why: "Les mesures techniques qui réduisent ce qui repose sur les personnes." },
    ],
  },

  "analyse-impact": {
    points: [
      { title: "Les trois temps du NIST", text: "Le guide SP 800-34 résume la BIA en trois étapes : trouver les activités et la durée d’arrêt tolérable, recenser les ressources nécessaires, en déduire l’ordre de reprise. Il fournit un modèle en annexe B. Attention, plusieurs manuels de CISSP rangent aussi dans la BIA le repérage des risques et leur vraisemblance : si une question le fait, suivez son vocabulaire." },
      { title: "Chiffré, et pas seulement en argent", text: "Quantitatif : ventes perdues, pénalités, heures supplémentaires. Qualitatif : santé d’un adhérent, confiance, sanction d’une autorité. Une activité peu rentable peut être la première à reprendre parce que quelqu’un en dépend pour se soigner." },
      { title: "Le calendrier change la réponse", text: "La paie tolère trois jours d’arrêt le 5 du mois, et presque rien la veille du virement. On retient le pire moment réaliste, ou l’on note deux valeurs. Une BIA sans calendrier rassure à tort." },
      { title: "Un délai s’hérite", text: "Si les soins doivent revenir en 4 heures et passent par l’annuaire, l’annuaire doit revenir plus vite encore. Chaque dépendance reçoit le délai de l’activité la plus pressée. C’est ainsi qu’un petit serveur oublié devient critique." },
      { title: "Tout le monde se dit critique", text: "Chaque service défend le sien. On demande donc des faits : que se passe-t-il à 4 heures, qui appelle, quelle règle est enfreinte ? Puis on montre le prix d’un délai court. Beaucoup de RTO d’une heure deviennent alors une journée." },
      { title: "Reprendre à quel niveau ?", text: "On ne revient pas d’un coup à 100 %. La norme ISO 22301 parle d’un niveau minimal acceptable (MBCO) et d’une durée maximale tolérable de perturbation (MTPD), proche du MTD de l’examen. Exemple : une demande sur trois traitée, pendant deux jours." },
    ],
    specimen: { title: "Une fiche d’analyse d’impact", lines: [
      { code: "activité : prise en charge hospitalière ; resp. Awa", note: "Une activité rendue à l’adhérent, avec le nom de la personne qui répond aux questions." },
      { code: "arrêt de 2 h : gêne, 6 demandes en attente sur papier", note: "L’impact est décrit par des faits. À ce stade, le papier suffit." },
      { code: "arrêt de 8 h : des admissions retardées, risque pour la santé", note: "Le seuil. L’impact change de nature : c’est ici que se pose le MTD." },
      { code: "MTD 8 h ; RTO 5 h ; WRT 2 h ; RPO 1 h", note: "5 + 2 = 7, sous la limite de 8. Une heure de marge pour l’imprévu." },
      { code: "dépend de : application Soins, annuaire, Internet, 2 agents", note: "Technique et humain. Chacune de ces lignes hérite d’un délai plus court que 5 heures." },
      { code: "pire moment : lundi matin", note: "Le délai retenu doit tenir ce jour-là, pas un dimanche calme." },
      { code: "validé par la direction le 2026-11-12 ; revue : 2027-11", note: "La direction choisit l’ordre. Une date de revue évite qu’il vieillisse sans bruit." },
    ] },
    further: [
      { ...NIST_34, why: "La BIA pas à pas, avec un modèle à remplir en annexe B." },
      { ...SGDSN, why: "Le guide français : cartographier les activités et fixer la durée maximale d’interruption (DMIA)." },
      { name: "ANSSI, cartographie du système d’information", url: "https://messervices.cyber.gouv.fr/guides/cartographie-du-systeme-dinformation", why: "Relier les activités aux applications et aux serveurs, en cinq étapes." },
    ],
  },
  "delais-reprise": {
    points: [
      { title: "L’heure commence avant l’alerte", text: "Les délais courent depuis l’arrêt, pas depuis la réunion de crise. Une heure pour s’en rendre compte et une heure pour décider : un RTO de quatre heures n’en laisse plus que deux aux techniciens. Détecter vite et savoir qui déclenche font partie du délai." },
      { title: "La fréquence ne suffit pas pour le RPO", text: "Une copie démarre toutes les 4 heures et met une heure à finir. Si l’incident arrive juste avant la fin, la dernière copie utilisable date du début de la précédente : 5 heures perdues. Le pire cas est l’intervalle plus la durée de la copie." },
      { title: "Objectif et réalité", text: "RTO et RPO sont des cibles. Ce que l’on obtient se note souvent RTA et RPA (A pour actual), et se mesure pendant un exercice. Une cible jamais essayée est un souhait. Si l’essai échoue, on investit ou l’on fait revoir la cible par le métier." },
      { title: "La réplication copie aussi les erreurs", text: "Une réplication synchrone amène le RPO près de zéro, mais chaque écriture attend l’autre site : la distance ralentit tout. Et une suppression, ou un chiffrement par rançongiciel, part aussitôt de l’autre côté. Il faut en plus des copies datées, hors de portée." },
      { title: "Les mots changent, pas l’idée", text: "MTD, MTPD (ISO 22301), MAO, MTO : la durée d’arrêt au-delà de laquelle le dommage est inacceptable. En français : DMIA, et PDMA pour le RPO. Le WRT n’est pas nommé dans le SP 800-34, qui demande pourtant d’ajouter le temps de retraitement au RTO." },
      { title: "Le bon délai est un compromis", text: "Plus on attend, plus l’arrêt coûte. Plus on veut aller vite, plus la solution coûte. Le point raisonnable est là où la somme des deux est la plus basse, à condition de rester sous le MTD. C’est un choix de direction, pas un réglage technique." },
    ],
    specimen: { title: "La main courante d’un incident, relue après coup", lines: [
      { code: "04:00  copie de la base terminée et contrôlée", note: "Dernière copie utilisable. Elle contient l’état des données à 4 h." },
      { code: "09:30  serveur des virements arrêté, jour d'échéance", note: "L’incident, au pire moment du mois : le MTD est de 8 h ce jour-là. On remonte vers la gauche : 5 h 30 de saisies perdues. L’objectif (RPO 6 h) est tenu de peu." },
      { code: "09:50  incident déclaré par Oumar", note: "Vingt minutes déjà consommées. Elles comptent dans le délai." },
      { code: "14:30  application de nouveau en ligne", note: "Cinq heures après l’arrêt : le RTO de 6 h est tenu. L’activité, elle, n’a pas encore repris." },
      { code: "17:00  matinée ressaisie, totaux vérifiés par Idriss", note: "Le WRT : 2 h 30. C’est le métier qui déclare la reprise, pas l’informatique." },
      { code: "bilan  09:30 -> 17:00 = 7 h 30 ; MTD 8 h", note: "Tenu, avec trente minutes de marge. Un exercice devrait chercher où en gagner." },
    ] },
    further: [
      { ...NIST_34, why: "Les définitions de MTD, RTO et RPO, et leur lien (section 3.2)." },
      { name: "ANSSI, la sauvegarde des systèmes d’information", url: "https://messervices.cyber.gouv.fr/guides/fondamentaux-sauvegarde-systemes-dinformation", why: "Construire une sauvegarde à partir des délais du métier, et la protéger." },
      { ...SGDSN, why: "Les équivalents français, avec des exemples de durée maximale d’interruption." },
    ],
  },
  "plan-continuite": {
    points: [
      { title: "Une famille de plans", text: "BCP : les activités. DRP : les systèmes, sur un autre site si besoin. OEP : évacuer les personnes. Plan de communication de crise : qui parle, à qui. ISCP : un système précis. COOP : la continuité des fonctions essentielles d’une administration américaine. Ils doivent se citer entre eux, sans se contredire." },
      { title: "Qui déclenche, et sur quel signe", text: "Le plan donne des seuils simples (« siège inaccessible plus de 2 heures »), un décideur et deux suppléants. Une activation pour rien coûte une matinée. Une activation trop tardive peut coûter le délai entier." },
      { title: "Un plan que l’on peut encore lire", text: "Rangé sur le serveur qui vient de brûler, il ne sert plus. On garde des copies papier et hors ligne, à deux endroits, avec les numéros de téléphone. Et l’on prévoit de se parler autrement si la messagerie est coupée ou écoutée." },
      { title: "Une stratégie par ressource", text: "Locaux : site de repli, télétravail. Personnes : polyvalence, suppléants, ordre de succession. Fournisseurs : second contrat, stock. Un accord d’entraide avec une autre organisation est peu coûteux, mais difficile à faire respecter quand les deux sont touchées en même temps." },
      { title: "Le retour, dans l’ordre inverse", text: "En partant, on déplace d’abord le plus critique. En revenant au site d’origine, on commence par le moins critique : si la salle remise en état a un défaut, on l’apprend sans arrêter l’essentiel. La crise finit quand l’activité est revenue à la normale, pas à la relance." },
      { title: "Ce qui rend un plan vieux", text: "Un numéro changé, un logiciel remplacé, un fournisseur parti. La mise à jour s’accroche à la gestion des changements : pas de mise en service sans relecture de la fiche concernée. Les anciennes versions sont retirées, sinon chacun suit la sienne." },
    ],
    specimen: { title: "Une fiche réflexe du plan", lines: [
      { code: "FICHE 3  Siège inaccessible                    v7, 2026-10-02", note: "Un cas, une page. La version et la date évitent de suivre une ancienne fiche." },
      { code: "déclenche : Nadège ; sinon Samuel ; sinon Oumar", note: "Trois noms, dans l’ordre. On n’attend pas quelqu’un qui est injoignable." },
      { code: "si : accès impossible depuis 2 h, ou pour plus de 2 h", note: "Un seuil que l’on peut constater sans débat." },
      { code: "1. compter les personnes, appeler les absents", note: "Avant tout le reste. Le matériel peut attendre." },
      { code: "2. prise en charge : 2 agents, site de repli, formulaire P-12", note: "L’activité la plus critique, avec son mode dégradé sur papier." },
      { code: "3. message aux adhérents : modèle C-4, validé par Nadège", note: "Un texte prêt et une seule voix. Le silence laisse la place aux rumeurs." },
      { code: "fin : quand Nadège le déclare, après contrôle des dossiers", note: "Une crise qui n’a pas de fin déclarée épuise les équipes, et le mode dégradé s’installe." },
    ] },
    further: [
      { ...SGDSN, why: "La démarche complète en français : cadrage, stratégies, rédaction, exercices." },
      { name: "ANSSI, crise cyber, les clés d’une gestion", url: "https://messervices.cyber.gouv.fr/guides/crise-cyber-les-cles-dune-gestion-operationnelle-et-strategique", why: "S’organiser et décider quand la crise vient d’une attaque, avec des témoignages." },
      { ...NIST_34, why: "Le chapitre 2 distingue tous les plans et montre comment ils se complètent." },
    ],
  },
  "dependances-externes": {
    points: [
      { title: "Trois services en série", text: "Une demande passe par Internet, l’hébergeur et le service de connexion. Chacun est disponible 99,9 % du temps. Ensemble : 0,999 × 0,999 × 0,999, soit environ 99,7 %. À l’inverse, deux liaisons à 99 % vraiment indépendantes donnent 99,99 %. Tout est dans « vraiment indépendantes »." },
      { title: "La dépendance que personne n’a écrite", text: "Le service de noms (DNS), la connexion unique, l’autorité de certification, l’envoi de SMS, le serveur de licences. Ils n’apparaissent sur aucun schéma, et leur arrêt ferme tout. On les trouve en suivant une vraie demande, du clic à la réponse." },
      { title: "28 avril 2025 : l’électricité, puis le réseau", text: "Une panne générale a privé l’Espagne et le Portugal continentaux de courant. Le réseau de transport a été rétabli après environ 12 heures au Portugal et 16 en Espagne. Les antennes mobiles sont passées sur batterie, puis beaucoup se sont tues. Le téléphone portable n’est donc pas un secours durable quand la panne est celle du courant." },
      { title: "19 juillet 2024 : une mise à jour", text: "Un fichier défectueux d’un logiciel de protection, CrowdStrike, a bloqué environ 8,5 millions de machines Windows, selon Microsoft. Ni le courant ni le réseau n’étaient en cause. Une dépendance peut aussi être un même logiciel, présent partout, qui se met à jour partout à la fois." },
      { title: "Le carburant et la file d’attente", text: "Lors d’une panne régionale, tout le monde appelle le même livreur. Un contrat de priorité, une réserve calculée pour la durée visée et un essai en charge valent mieux qu’un groupe neuf avec un réservoir vide." },
      { title: "Accepter une concentration", text: "Deux clouds, c’est deux façons de déployer, de surveiller, de sécuriser, et des équipes à former aux deux. Rester chez un seul peut être raisonnable. Encore faut-il que la direction l’ait décidé, par écrit, avec le mode dégradé qui va avec." },
    ],
    specimen: { title: "Le registre des dépendances", lines: [
      { code: "Soins -> cloud A, région Paris ; secours : région Francfort", note: "Bien préparé, en apparence. Lisez la ligne suivante." },
      { code: "Connexion unique -> cloud A, région Paris ; secours : aucun", note: "Le vrai point faible : si Paris s’arrête, Soins redémarre à Francfort et personne ne peut s’y connecter." },
      { code: "Internet 1 -> opérateur X ; entrée rue des Palmiers", note: "La colonne qui manque dans la plupart des registres : par où le câble entre dans l’immeuble." },
      { code: "Internet 2 -> opérateur Y ; entrée rue des Palmiers", note: "Deux contrats, une seule rue. Une pelleteuse suffit. À corriger : une entrée de l’autre côté, ou une liaison radio." },
      { code: "groupe électrogène -> carburant 36 h ; 1 livreur, sans priorité", note: "Après 36 heures, on dépend d’un livreur que tout le quartier appelle." },
      { code: "paiements -> banque B ; dégradé : liste signée, remise au guichet", note: "Un fournisseur unique, accepté, avec une façon de faire sans lui. La direction l’a signé." },
    ] },
    further: [
      { name: "ENTSO-E, la panne du 28 avril 2025", url: "https://www.entsoe.eu/publications/blackout/28-april-2025-iberian-blackout/", why: "Le rapport final des experts : comment des causes multiples se sont enchaînées." },
      { name: "ANSSI, cartographie du système d’information", url: "https://messervices.cyber.gouv.fr/guides/cartographie-du-systeme-dinformation", why: "Dessiner ses liens avec l’extérieur, pour voir ce dont on dépend." },
      { ...SGDSN, why: "Raisonner par ressource qui manque : énergie, réseau, fournisseur, personnel." },
    ],
  },
};
