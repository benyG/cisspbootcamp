import type { Details } from "../types";

const NIST_160 = { name: "NIST SP 800-160 vol. 1 rév. 1", url: "https://csrc.nist.gov/pubs/sp/800/160/v1/r1/final" };
const NIST_37 = { name: "NIST SP 800-37 rév. 2", url: "https://csrc.nist.gov/pubs/sp/800/37/r2/final" };

/** "Allons dans les détails" for the drawing table and the room of models. */
export const DETAILS: Record<string, Details> = {
  "defense-profondeur": {
    points: [
      { title: "Le calcul, et ce qui le casse", text: "Les couches se placent en série : l’attaque doit toutes les franchir. Deux barrières laissent chacune passer une attaque sur dix. Si leurs échecs n’ont rien à voir, il en passe une sur cent. S’ils ont la même cause, on reste près d’une sur dix. L’indépendance compte autant que le nombre." },
      { title: "La cause commune", text: "Même compte administrateur, même annuaire, même éditeur, même salle : autant de façons de perdre plusieurs couches d’un coup. On cherche ce que les barrières partagent, et l’on sort au moins la supervision et les sauvegardes de ce lot." },
      { title: "La diversité a un prix", text: "Deux marques de pare-feu évitent une faille commune. Elles demandent aussi deux savoir-faire, deux consoles et deux politiques à garder cohérentes. Une règle mal écrite est souvent plus probable qu’une faille du produit : la diversité se justifie au cas par cas." },
      { title: "Une couche qui cède doit se voir", text: "Une barrière arrière peut masquer la panne d’une barrière avant : rien ne casse, donc personne ne regarde. Le NIST signale ce danger. Chaque couche doit produire une trace, et quelqu’un doit la lire." },
      { title: "Trois natures, plusieurs moments", text: "Les mesures sont administratives, techniques et physiques. La règle de sécurité de HIPAA les range ainsi : 45 CFR 164.308, 164.310 et 164.312. Elles agissent aussi à des moments différents, et une liste faite seulement de protections est incomplète. À l’examen : préventif, détectif, correctif, et aussi dissuasif, compensatoire, restauration, directif." },
    ],
    specimen: { title: "La même attaque, vue par cinq couches (journaux simplifiés)", lines: [
      { code: "09:02 mail   from=facturation@fournisseur.example att=facture.zip verdict=clean", note: "Première couche : le filtre ne connaît pas ce fichier. Un verdict « clean » veut dire « rien trouvé », pas « sans danger »." },
      { code: "09:05 poste  host=PC-COMPTA-07 file=facture.exe action=allow reason=unknown", note: "Deuxième couche : l’exécution est permise faute d’avis. Une liste de programmes autorisés aurait fermé la porte ici." },
      { code: "09:06 proxy  src=10.20.7.31 dst=203.0.113.45:443 action=deny category=unknown", note: "Troisième couche : le programme appelle l’extérieur. Le mandataire n’ouvre pas les sites sans catégorie." },
      { code: "09:07 fw     src=10.20.7.31 dst=10.40.0.12 dport=445 action=drop", note: "Quatrième couche : du poste vers le partage de fichiers des serveurs. La cloison ne laisse pas passer." },
      { code: "09:07 siem   rule=poste-vers-serveurs-smb severity=high host=PC-COMPTA-07", note: "Cinquième couche : deux blocages en une minute deviennent une alerte. C’est elle qui fait agir quelqu’un." },
    ] },
    further: [
      { name: "Centre canadien, défense en profondeur dans le nuage (ITSP.50.104)", url: "https://www.cyber.gc.ca/fr/orientation/guide-sur-la-defense-en-profondeur-pour-les-services-fondes-sur-linfonuagique-itsp50104", why: "En français : le même principe, couche par couche, pour des services en ligne." },
      { ...NIST_160, why: "L’annexe E : la défense en profondeur parmi les autres principes de conception, et ses limites." },
      { name: "NIST, glossaire", url: "https://csrc.nist.gov/glossary/term/defense_in_depth", why: "Les définitions officielles, avec leurs sources." },
    ],
  },
  "echec-sur": {
    points: [
      { title: "Un mot, deux sens opposés", text: "Dans le monde physique, « safe » parle des personnes : fail safe rejoint fail open, et l’on sort. Dans le monde numérique, il parle de l’information : fail safe rejoint fail closed et fail secure, et l’on bloque. La RFC 4949 signale elle aussi ces deux sens. Même idée chez Saltzer et Schroeder (1975) : leurs « fail-safe defaults », c’est l’interdiction par défaut." },
      { title: "Côté serrures", text: "Les deux mots décrivent l’entrée. Sans courant, une gâche électrique « fail secure » reste verrouillée, une « fail safe » se libère. Une ventouse tient par le courant : elle est donc fail safe, et lâche quand l’alimentation, batterie comprise, s’arrête. La sortie se règle à part : poignée mécanique ou, avec une ventouse, commande de déverrouillage. L’OSHA veut qu’une issue s’ouvre de l’intérieur, sans clé ni outil." },
      { title: "Côté réseau", text: "Un IPS posé sur le câble peut avoir un contournement matériel : en panne, il laisse passer (fail open). On garde le service et on perd la protection. Un pare-feu fait d’ordinaire l’inverse. Pour un hôpital ou un site de vente, ce choix se décide avec le métier, par écrit." },
      { title: "Côté code", text: "Une exception non prévue est un état de panne. L’OWASP lui a donné une place dans son Top 10 de 2025 (A10). Le bon réflexe : partir de « non », ne passer à « oui » que sur une réponse claire, et annuler toute l’opération si une étape échoue." },
      { title: "Des réglages d’usine sûrs", text: "Sûr par défaut : pas de mot de passe commun à tous les appareils, services inutiles éteints, journal actif, chiffrement en place. Le client peut ouvrir ensuite, en connaissance de cause. L’effort revient au fabricant, pas à chaque acheteur." },
    ],
    specimen: { title: "Un contrôle d’accès qui échoue du bon côté (JavaScript)", lines: [
      { code: "let allowed = false;", note: "Le point de départ est « non ». Si tout ce qui suit s’effondre, c’est cette valeur qui reste." },
      { code: "try { allowed = (await policy.check(user, \"read\", file)) === true; }", note: "On demande au service des règles. La comparaison stricte écarte une réponse vide ou inattendue." },
      { code: "catch (err) { log.error(\"policy unavailable\", err.code); }", note: "Le service ne répond pas : on le note, et l’on ne touche pas à allowed. Écrire « allowed = true » ici, « pour dépanner », serait un fail open." },
      { code: "if (!allowed) return res.status(403).send(\"Accès non ouvert\");", note: "Le visiteur reçoit un message neutre. Le détail de la panne reste dans le journal." },
      { code: "return res.send(await files.read(file));", note: "On n’arrive ici que si la réponse a été un oui explicite." },
    ] },
    further: [
      { name: "RFC 4949, glossaire de la sécurité d’Internet", url: "https://www.rfc-editor.org/rfc/rfc4949", why: "Les définitions de fail-safe, fail-secure et fail-soft, et l’avertissement sur le premier." },
      { name: "NIH, Fail Safe vs. Fail Secure Electronic Locksets", url: "https://orf.od.nih.gov/technicalresources/documents/technical%20bulletins/20tb/fail%20safe%20vs.%20fail%20secure%20electronic%20locksets%20june%202020%20-%20technical%20bulletin%20updated_508.pdf", why: "Deux pages sur les gâches, les serrures et les ventouses : ce que chacune fait sans courant." },
      { name: "OSHA, 29 CFR 1910.36", url: "https://www.law.cornell.edu/cfr/text/29/1910.36", why: "La règle américaine pour les issues : ouvrables de l’intérieur en tout temps, sans clé, outil ni savoir particulier. Le code NFPA 101 traite le même sujet." },
    ],
  },
  "confiance-zero": {
    points: [
      { title: "Sept principes, en bref", text: "Le NIST (SP 800-207) demande : tout est une ressource, tout échange est protégé même en interne, l’accès vaut pour une session, la règle est dynamique, l’état des appareils est mesuré, authentification et autorisation passent avant tout accès, et l’on collecte de quoi améliorer les règles." },
      { title: "Un signal faux donne un accès faux", text: "La décision vaut ce que valent ses entrées. Un inventaire incomplet ou un appareil personnel qui se déclare « à jour » suffisent à la fausser. Ne bâtissez la règle que sur des attributs que vous savez tenir à jour." },
      { title: "Une nouvelle pièce critique", text: "Le point de décision concentre le pouvoir. S’il tombe, les accès s’arrêtent. S’il est compromis, tout peut s’ouvrir. On le double, on le surveille et on prévoit une procédure de secours. La confiance n’a pas disparu : elle a été déplacée et réduite." },
      { title: "Les vieilles applications", text: "Certaines ne connaissent que le mot de passe local ou l’adresse IP. On place devant elles une passerelle qui vérifie, puis on ferme tout autre chemin. Si un accès direct subsiste, la passerelle ne protège rien." },
      { title: "Ce qu’elle n’arrête pas", text: "Une personne autorisée, sur un appareil sain, qui abuse d’un droit légitime. La détection et la séparation des tâches restent nécessaires. Le NIST prévoit une migration par étapes, et une longue période où ce modèle vit à côté de la défense du périmètre." },
    ],
    specimen: { title: "Une matinée d’Awa, dans le journal des décisions", lines: [
      { code: "08:58 user=awa app=dossiers net=interne device=? decision=deny reason=device_unknown", note: "Elle est au bureau, sur le réseau interne. Cela ne suffit pas : l’appareil n’est pas dans l’inventaire." },
      { code: "09:01 user=awa app=dossiers net=interne device=PC-MED-12 decision=allow ttl=15m", note: "Même personne, appareil connu et sain. L’accès vaut pour cette application, quinze minutes." },
      { code: "09:16 user=awa app=dossiers net=interne device=PC-MED-12 decision=allow ttl=15m", note: "Le délai est passé, la question est reposée. Awa n’a rien vu : les signaux n’ont pas changé." },
      { code: "10:22 user=awa app=paie net=interne device=PC-MED-12 decision=deny reason=not_entitled", note: "Tout est en ordre, sauf le besoin. La paie n’est pas dans son travail." },
      { code: "11:40 user=awa app=dossiers net=externe device=PC-MED-12 decision=step_up method=fido2", note: "Elle travaille depuis un hôtel. L’accès reste possible, avec une preuve de plus." },
      { code: "11:52 user=awa app=dossiers net=externe device=PC-MED-12 decision=revoke reason=edr_alert", note: "Une alerte arrive sur son poste. L’accès déjà accordé est retiré en cours de route." },
    ] },
    further: [
      { name: "NIST SP 800-207", url: "https://csrc.nist.gov/pubs/sp/800/207/final", why: "La définition, les sept principes et les façons de migrer." },
      { name: "Centre canadien, modèle à vérification systématique (ITSAP.10.008)", url: "https://www.cyber.gc.ca/fr/orientation/modele-verification-systematique-ou-architecture-zero-confiance-itsap10008", why: "En français et en peu de pages : le principe et les cinq piliers. Un cadre, pas un produit." },
      { name: "CISA, page Zero Trust", url: "https://www.cisa.gov/topics/cybersecurity-best-practices/zero-trust", why: "Des guides récents, sur la microsegmentation ou les systèmes industriels. On y trouve aussi le modèle de maturité." },
    ],
  },
  "double-controle": {
    points: [
      { title: "Couper une clé en deux ne suffit pas", text: "Un code de 8 chiffres coupé en deux laisse 10 000 essais à celui qui en tient la moitié, au lieu de 100 millions. Un vrai partage ne donne rien : avec le schéma de Shamir, m − 1 parts n’apprennent rien sur le secret, hormis parfois sa longueur." },
      { title: "Shamir en une image", text: "Par deux points passe une seule droite. Par un seul point, il en passe une infinité. On cache le secret là où la droite coupe l’axe vertical, et chaque part est un point. Pour exiger m parts, on prend une courbe de degré m − 1. Les calculs se font dans un corps fini." },
      { title: "Choisir m et n", text: "m fixe le nombre de complices nécessaires. n − m fixe le nombre d’absents supportés. 2 sur 2 bloque tout au premier départ. 3 sur 5 est un choix courant. Notez qui détient quoi, et rejouez l’ouverture au moins une fois par an." },
      { title: "L’instant fragile : la réunion", text: "Une fois reconstituée, la clé existe entière quelque part. On fait donc l’opération dans un HSM ou sur une machine isolée, devant témoins, avec un procès-verbal. Des signatures à seuil évitent même de la reconstituer." },
      { title: "Deux personnes, pas deux comptes", text: "Une validation à deux dans un logiciel ne vaut rien si la même personne tient les deux comptes, ou si l’administrateur peut changer la règle. Le système doit comparer les identités réelles, et tracer toute modification du circuit." },
    ],
    specimen: { title: "Ouvrir un coffre à secrets à trois sur cinq (OpenBao)", lines: [
      { code: "$ bao operator init -key-shares=5 -key-threshold=3", note: "À faire une seule fois, à la création : cinq parts, trois pour ouvrir. Les parts s’affichent à cet instant seulement." },
      { code: "$ bao operator unseal", note: "Chaque détenteur lance cette commande à son tour, depuis son poste s’il le veut. La part est demandée ensuite, pour ne pas rester dans l’historique." },
      { code: "Sealed             true", note: "Après la première part, le coffre est encore fermé." },
      { code: "Threshold          3", note: "Le seuil m. Il a été fixé à la création." },
      { code: "Unseal Progress    1/3", note: "Une part reçue sur trois. Rien n’est lisible à ce stade." },
      { code: "Sealed             false", note: "Après la troisième part. Le coffre se referme à chaque redémarrage du service. À l’inverse, une seule personne assez habilitée peut le sceller : fermer doit rester rapide." },
    ] },
    further: [
      { name: "NIST, glossaire : split knowledge", url: "https://csrc.nist.gov/glossary/term/split_knowledge", why: "La définition précise : k − 1 parts ne donnent aucune connaissance de la clé." },
      { name: "NIST, glossaire : two-person control", url: "https://csrc.nist.gov/glossary/term/two_person_control", why: "Deux personnes capables, chacune, de repérer un geste anormal de l’autre." },
      { name: "OpenBao, Seal/Unseal", url: "https://openbao.org/docs/concepts/seal/", why: "Le partage de Shamir dans un outil libre, et ses variantes avec un HSM." },
    ],
  },
  "vie-privee-conception": {
    points: [
      { title: "Protégé par défaut, concrètement", text: "Le deuxième principe vise la personne qui ne règle rien. Quatre choses se fixent d’avance : la quantité de données collectées, leur usage, leur durée de garde et le nombre de personnes qui y accèdent. Au Québec, c’est aussi une règle : les paramètres d’un service offert au public doivent assurer, par défaut, le plus haut niveau de confidentialité (Loi 25, art. 9.1)." },
      { title: "Quand faire l’analyse d’impact", text: "Le plus tôt possible, avant de fixer les plans. Les agences fédérales américaines y sont tenues pour leurs nouveaux systèmes (E-Government Act de 2002, section 208). Ailleurs, c’est souvent une bonne pratique. Au Québec, une ÉFVP est exigée pour tout projet de système qui touche des renseignements personnels (art. 3.3). Elle est proportionnée à leur sensibilité." },
      { title: "Qui fait quoi", text: "L’équipe du projet mène l’analyse. Le responsable de la vie privée conseille et vérifie : HIPAA demande à la mutuelle d’en nommer un (privacy official, 45 CFR 164.530). Au Québec, il est consulté dès le début du projet. Le prestataire décrit sa partie. La direction décide du risque qui reste." },
      { title: "Un risque vu depuis la personne", text: "Une analyse de risque classique mesure la perte de l’entreprise. Ici, la gravité se mesure pour l’adhérent : honte, discrimination, perte d’un emploi. Une fuite peut être bénigne pour les comptes et grave pour lui." },
      { title: "« Tout le monde gagne »", text: "Le quatrième principe écarte l’idée qu’il faut choisir entre vie privée et sécurité. Exemple : prouver que l’on a plus de 18 ans sans donner sa date de naissance. Le service a sa réponse, et la donnée n’existe pas chez lui. On appelle ces techniques des privacy-enhancing technologies (PET)." },
      { title: "Quatre techniques à reconnaître (PET)", text: "Confidentialité différentielle : un bruit calculé cache chaque personne dans une statistique. Calcul multipartite : plusieurs organisations obtiennent un résultat commun sans se montrer leurs données. Preuve à divulgation nulle : on prouve un fait sans livrer la donnée. Chiffrement homomorphe : on calcule sur des données restées chiffrées." },
    ],
    specimen: { title: "Six lignes de l’analyse d’impact (PIA) de « Tamarin Marche »", lines: [
      { code: "Finalité        : remise annuelle si 6 000 pas par jour en moyenne", note: "Un but précis. « Améliorer nos services » ne permettrait de juger aucune donnée." },
      { code: "Donnée écartée  : position GPS (sans utilité pour la finalité)", note: "La décision de ne pas collecter est écrite elle aussi. Elle servira le jour où quelqu’un voudra la rajouter." },
      { code: "Donnée envoyée  : objectif atteint, oui ou non, une fois par an", note: "Le calcul se fait dans le téléphone. La mutuelle ne reçoit pas le détail des journées." },
      { code: "Risque R3       : un employeur déduit un état de santé ; gravité 3/4", note: "L’événement redouté, vu par l’adhérent. Même une absence de remise peut parler." },
      { code: "Mesure pour R3  : aucun partage avec l’employeur, accès limité à 4 personnes", note: "La mesure répond à ce risque précis. On réévalue ensuite la vraisemblance." },
      { code: "Révision        : à chaque nouvelle donnée, sinon chaque année", note: "L’analyse suit la vie de l’application. Un ajout discret dans une mise à jour doit la rouvrir." },
    ] },
    further: [
      { name: "NIST Privacy Framework", url: "https://www.nist.gov/privacy-framework", why: "Un cadre volontaire pour relier les choix de conception au risque pour les personnes." },
      { name: "LégisQuébec, Loi sur le secteur privé (P-39.1)", url: "https://www.legisquebec.gouv.qc.ca/fr/document/lc/p-39.1", why: "En français : les articles 3.3 (évaluation avant un projet) et 9.1 (réglages par défaut)." },
      { name: "IPC Ontario, Privacy by Design", url: "https://www.ipc.on.ca/sites/default/files/legacy/2018/01/pbd-1.pdf", why: "Les sept principes, par l’autorité où ils sont nés." },
    ],
  },
  "responsabilite-partagee": {
    points: [
      { title: "Déléguer n’est pas transférer", text: "Le fournisseur exécute (responsibility). La direction répond devant les adhérents et le régulateur (accountability). Pour des données de santé, HIPAA fait du fournisseur un associé d’affaires (business associate) : il a ses propres obligations, et un contrat écrit, le BAA, est exigé. La mutuelle reste responsable de ses données." },
      { title: "En PaaS, où passe la ligne ?", text: "Au fournisseur : le centre de données, le système, le middleware, les runtimes, et le réseau jusqu’à la plateforme. À vous : écrire une application sûre, décider qui y accède, protéger ses données. Une injection dans votre code reste donc votre affaire. Certains schémas, dont celui de Microsoft, marquent l’application « partagée » : le moteur est à lui, le code est à vous." },
      { title: "Les contrôles que l’on vous laisse", text: "Un rapport SOC 2 liste souvent des contrôles attendus du client (CUEC) : activer le second facteur, retirer les comptes, relire les journaux. Si vous ne les faites pas, la conclusion du rapport ne vaut pas pour votre cas." },
      { title: "Des fournisseurs derrière le fournisseur", text: "Un logiciel en ligne repose souvent sur un autre cloud. Demandez la liste de ses propres prestataires, le préavis de changement, le lieu des données et le délai d’alerte en cas d’incident. Un trou entre deux contrats est un risque pour vous." },
      { title: "Le crédit ne paie pas la perte", text: "Un engagement de service (SLA) manqué donne le plus souvent un avoir sur facture, sans rapport avec le dommage subi. La reprise d’activité, l’export des données et la sortie du contrat se préparent de votre côté." },
    ],
    specimen: { title: "Un réglage qui revient au client : le partage public d’un espace S3", lines: [
      { code: "$ aws s3api get-public-access-block --bucket tamarin-dossiers", note: "On interroge le réglage. AWS fournit le verrou, le client décide de le garder fermé." },
      { code: "\"BlockPublicAcls\": true,", note: "Une nouvelle liste d’accès (ACL) qui rendrait un objet public est rejetée. Les anciennes ne changent pas." },
      { code: "\"IgnorePublicAcls\": true,", note: "Les ACL publiques, y compris les anciennes, sont ignorées." },
      { code: "\"BlockPublicPolicy\": true,", note: "On ne peut plus poser une politique qui ouvrirait l’espace à tous." },
      { code: "\"RestrictPublicBuckets\": true", note: "Si une politique publique existait déjà, l’accès est ramené aux services AWS et aux utilisateurs autorisés du compte." },
    ] },
    further: [
      { name: "Microsoft, responsabilité partagée dans le cloud", url: "https://learn.microsoft.com/fr-fr/azure/security/fundamentals/shared-responsibility", why: "Un tableau couche par couche, en français, avec les cases partagées." },
      { name: "NIST SP 800-145", url: "https://csrc.nist.gov/pubs/sp/800/145/final", why: "La définition d’IaaS, PaaS et SaaS, par ce que le client contrôle." },
      { name: "Centre canadien, gestion des risques infonuagiques (ITSM.50.062)", url: "https://www.cyber.gc.ca/fr/orientation/gestion-des-risques-lies-la-securite-infonuagique-itsm50062", why: "En français : choisir un modèle de service selon la sensibilité des données, et savoir ce qui reste à votre charge." },
    ],
  },
  "cycle-systeme": {
    points: [
      { title: "Des processus, pas un calendrier", text: "ISO/IEC/IEEE 15288, révisée en 2023, décrit des processus que l’on applique plusieurs fois, en parallèle, et à chaque sous-système. Elle n’impose ni cascade ni agile. L’examen garde un ordre logique : connaissez-le, sans croire qu’on ne revient jamais en arrière." },
      { title: "Une exigence se vérifie", text: "« Le système doit être sûr » ne se teste pas. « Une session s’éteint après 15 minutes sans action » se teste. Chaque exigence a un numéro, une origine, une méthode de preuve : inspection, analyse, démonstration ou essai." },
      { title: "La matrice de traçabilité", text: "Elle relie besoin, exigence, élément de conception, essai et résultat. Une exigence sans essai n’est pas prouvée. Un élément sans exigence est peut-être inutile, donc une surface d’attaque offerte." },
      { title: "La porte avant la production", text: "Un dirigeant autorise la mise en service en connaissant le risque restant : c’est l’authorization to operate (ATO). Le mot vient des agences fédérales (FISMA, NIST SP 800-37). Une entreprise prend la même décision. L’accord a une durée ou une condition. Un changement important le remet en question." },
      { title: "Bien finir", text: "Le retrait oublie souvent ce qui n’est pas une machine : comptes de service, clés, certificats, noms DNS, flux ouverts dans le pare-feu, contrats, copies de sauvegarde. Un nom DNS qui pointe encore vers un service rendu peut être repris par un autre." },
    ],
    specimen: { title: "Une exigence suivie du besoin au retrait", lines: [
      { code: "BES-03  Un adhérent ne doit voir que ses propres demandes", note: "Le besoin, dans les mots de ceux qui l’expriment. Il dit pourquoi." },
      { code: "SEC-014 Chaque lecture vérifie que le dossier appartient au compte connecté", note: "L’exigence : un comportement observable, donc vérifiable." },
      { code: "ARC-07  Contrôle fait par le service Dossiers, jamais par le navigateur", note: "Le choix d’architecture : où se place le contrôle." },
      { code: "TST-141 Compte A demande un dossier de B : réponse 404. Résultat : conforme", note: "La vérification, contre l’exigence SEC-014. Répondre 404 évite de confirmer que le dossier existe." },
      { code: "VAL-02  Huit adhérents suivent une demande sans aide : 7 sur 8", note: "La validation, contre le besoin et avec de vrais utilisateurs. C’est une autre question que la précédente." },
      { code: "RET-05  Au retrait : export, effacement prouvé, compte svc-dossiers fermé", note: "La fin est prévue dès le départ. Elle se vérifie comme le reste." },
    ] },
    further: [
      { ...NIST_160, why: "La sécurité ajoutée à chaque processus d’ingénierie des systèmes, sur la base d’ISO 15288." },
      { name: "NIST, glossaire : authorization to operate", url: "https://csrc.nist.gov/glossary/term/authorization_to_operate", why: "La définition officielle : une décision de la direction, qui accepte le risque de façon explicite." },
      { ...NIST_37, why: "Le cadre RMF : sept étapes, dont l’autorisation et la surveillance continue." },
    ],
  },
  "bell-lapadula": {
    points: [
      { title: "Trois propriétés, pas deux", text: "Simple security (lire), étoile (écrire), et une propriété discrétionnaire (ds) : la matrice d’accès doit aussi dire oui. Les deux premières relèvent du contrôle obligatoire. Un accès doit satisfaire les trois." },
      { title: "L’étoile forte, à l’examen et ailleurs", text: "Réponse attendue : sous l’étoile forte, un sujet qui lit et écrit ne le fait qu’à son niveau. La nuance : la règle porte sur l’écriture, et ferme aussi celle vers le haut. La lecture seule vers le bas reste permise par la règle simple. Le rapport de 1976 n’emploie pas ce nom : il exige déjà l’égalité pour un accès qui lit et écrit à la fois, et laisse monter l’ajout à l’aveugle (append)." },
      { title: "Le niveau courant", text: "Le rapport de 1976 distingue l’habilitation maximale et le niveau courant de la session. Une personne Secret peut ouvrir une session Interne pour écrire à ses collègues. Elle n’y lit alors rien de secret. Un sujet de confiance (trusted subject) est dispensé de l’étoile." },
      { title: "La tranquillité", text: "Que devient la règle si une étiquette change pendant la lecture ? Tranquillité forte : les étiquettes ne changent pas pendant que le système fonctionne. Tranquillité faible : elles peuvent changer, mais jamais d’une façon qui viole la politique." },
      { title: "Ce que le modèle ne voit pas", text: "L’intégrité : écrire vers le haut peut abîmer un dossier secret. Les canaux cachés (covert channels), comme un disque qui se remplit pour envoyer un signal. Et la gestion des droits elle-même. C’est une machine à états : si l’on part d’un état sûr et que chaque pas reste sûr, tout reste sûr." },
    ],
    specimen: { title: "Les deux règles dans la politique MLS de SELinux (extrait allégé)", lines: [
      { code: "mlsconstrain file { read getattr execute }", note: "Une contrainte sur la lecture des fichiers. Elle s’ajoute aux autres règles de SELinux." },
      { code: "    ( l1 dom l2 );", note: "l1 est le niveau du processus, l2 celui du fichier. « dom » : le premier domine le second, en niveau et en catégories. C’est la règle simple." },
      { code: "mlsconstrain file { write create append unlink }", note: "La même chose pour l’écriture. L’ajout à la fin (append) est traité comme une écriture." },
      { code: "    (( l1 eq l2 ) or", note: "« eq » : les niveaux doivent être égaux. La politique de référence applique donc l’étoile forte, pas la simple étoile." },
      { code: "     ( t1 == mlsfilewrite ));", note: "L’exception : un type de processus désigné peut passer outre. C’est le sujet de confiance du modèle. Le vrai texte en prévoit d’autres." },
    ] },
    further: [
      { name: "Bell et LaPadula, 1976 (NIST, textes fondateurs)", url: "https://csrc.nist.gov/files/pubs/conference/1998/10/08/proceedings-of-the-21st-nissc-1998/final/docs/early-cs-papers/bell76.pdf", why: "Le rapport d’origine. Le scénario du programme piégé est aux pages 16 et 17 du rapport." },
      { name: "SELinux, politique de référence (mls)", url: "https://github.com/SELinuxProject/refpolicy/blob/main/policy/mls", why: "Les contraintes complètes, telles qu’un système réel les applique." },
      { name: "NIST, glossaire : cross domain solution", url: "https://csrc.nist.gov/glossary/term/cross_domain_solution", why: "La même question entre deux réseaux de niveaux différents : ce qui contrôle le passage d’une donnée." },
    ],
  },
  biba: {
    points: [
      { title: "Une famille de règles", text: "Biba a proposé plusieurs politiques. La « stricte » est celle de l’examen. Avec la « marque basse » (low-water mark), on peut lire plus bas, mais le niveau du sujet descend alors à celui de ce qu’il a lu. Avec l’« anneau » (ring), on lit tout, et seule l’écriture vers le haut reste fermée." },
      { title: "La propriété d’invocation", text: "Un sujet ne peut pas appeler un sujet d’intégrité supérieure. Sans elle, un programme douteux demanderait à un service fiable d’écrire à sa place, et contournerait la règle. C’est le problème du « serviteur trompé » (confused deputy)." },
      { title: "Windows s’en sert, à moitié", text: "Le contrôle d’intégrité de Windows donne un niveau à chaque processus : bas, moyen, élevé, système. Par défaut, il ferme l’écriture vers le haut. Il ne ferme pas la lecture vers le bas : c’est plus proche de la politique en anneau que de la stricte." },
      { title: "Avec Bell-LaPadula, ça se fige", text: "Si l’on applique les deux modèles avec la même étiquette, il ne reste que la lecture et l’écriture à niveau égal. En pratique, on sépare les deux notions : une étiquette de secret et une étiquette de fiabilité, qui ne varient pas ensemble." },
      { title: "Trois buts, un seul couvert", text: "L’intégrité a trois buts : écarter les modifications des personnes non autorisées, écarter les mauvaises modifications des personnes autorisées, garder la cohérence interne et externe. Biba répond surtout au premier. Clark-Wilson vise les trois." },
    ],
    specimen: { title: "Le niveau d’intégrité d’un fichier, sous Windows", lines: [
      { code: "C:\\> icacls C:\\Tamarin\\bareme.xml /setintegritylevel H", note: "Dans une invite lancée en administrateur : le barème reçoit le niveau élevé (High)." },
      { code: "C:\\> icacls C:\\Tamarin\\bareme.xml", note: "On relit les droits. Le niveau d’intégrité apparaît sous la liste d’accès habituelle." },
      { code: "Mandatory Label\\High Mandatory Level:(NW)", note: "NW : no write up. Un processus d’un niveau inférieur ne peut pas écrire ici. La lecture n’est pas visée." },
      { code: "C:\\> whoami /groups | findstr \"Mandatory\"", note: "Dans une invite ordinaire cette fois : à quel niveau tourne ma session ?" },
      { code: "Mandatory Label\\Medium Mandatory Level   Label   S-1-16-8192", note: "Niveau moyen. L’identifiant 8192 le désigne, 12288 désigne le niveau élevé." },
      { code: "C:\\> echo test >> C:\\Tamarin\\bareme.xml", note: "Une écriture vers le haut. Même si la liste d’accès accorde l’écriture, Windows répond « Access is denied » : l’intégrité est vérifiée avant." },
    ] },
    further: [
      { name: "Microsoft, contrôle d’intégrité obligatoire", url: "https://learn.microsoft.com/fr-fr/windows/win32/secauthz/mandatory-integrity-control", why: "Les niveaux, l’étiquette et la politique par défaut." },
      { name: "Université Purdue, cours sur l’intégrité (N. Li)", url: "https://www.cs.purdue.edu/homes/ninghui/courses/Spring18/handouts/06_integrity.pdf", why: "Les cinq politiques de Biba côte à côte, puis Clark-Wilson et Brewer-Nash." },
    ],
  },
  "clark-wilson": {
    points: [
      { title: "Neuf règles, deux familles", text: "Cinq règles de certification (C1 à C5), confiées à des personnes qui examinent les programmes. Quatre règles d’application (E1 à E4), confiées au système. Le modèle dit donc ce que la machine garantit, et ce qu’un humain doit avoir vérifié avant elle." },
      { title: "Le triplet, pas le couple", text: "Une liste d’accès classique dit : cet utilisateur, ce fichier. Ici, la règle E2 dit : cet utilisateur, par ce programme, sur ces données. Le même comptable peut lancer « Virement » sur le compte A, et rien d’autre. C’est une interface restreinte (restricted interface) : l’écran n’offre que ce que le droit permet." },
      { title: "Celui qui certifie n’exécute pas", text: "La règle E4 : la personne qui certifie un programme ou modifie la liste des triplets ne peut pas l’exécuter. La règle C3 : les triplets eux-mêmes doivent respecter la séparation des tâches. Le développeur ne valide donc pas son propre virement." },
      { title: "D’UDI à CDI", text: "Une saisie, un fichier reçu, un message : autant d’UDI. La règle C5 veut que le programme qui les lit les transforme en données valides ou les écarte, quelle que soit la valeur reçue. C’est la validation des entrées, écrite en 1987." },
      { title: "La cohérence externe", text: "Un stock peut être cohérent dans l’ordinateur et faux dans l’entrepôt. L’IVP compare aussi au monde réel : inventaire, rapprochement bancaire. Aucun contrôle interne ne remplace ce regard dehors." },
    ],
    specimen: { title: "Le modèle dans PostgreSQL", lines: [
      { code: "CREATE ROLE saisie;", note: "Le rôle des comptables. Il ne recevra aucun droit direct sur les tables." },
      { code: "REVOKE ALL ON compta.ecritures FROM PUBLIC, saisie;", note: "La table est le CDI. Personne ne l’ouvre à la main, sauf son propriétaire et le super-utilisateur, à surveiller à part." },
      { code: "CREATE FUNCTION compta.virer(…) … SECURITY DEFINER SET search_path = compta, pg_temp;", note: "Le TP : débit et crédit dans une seule fonction (corps abrégé). SECURITY DEFINER l’exécute avec les droits de son propriétaire. Fixer search_path évite qu’on lui glisse une fausse table." },
      { code: "REVOKE ALL ON FUNCTION compta.virer(int, int, numeric) FROM PUBLIC;", note: "Indispensable : PostgreSQL laisse par défaut tout le monde exécuter une fonction neuve. À faire dans la même transaction que la création." },
      { code: "GRANT USAGE ON SCHEMA compta TO saisie;", note: "Le droit d’entrer dans le schéma, pour y trouver la fonction. Il n’ouvre aucune table." },
      { code: "GRANT EXECUTE ON FUNCTION compta.virer(int, int, numeric) TO saisie;", note: "Le triplet est complet : ce rôle, ce programme, ces données." },
      { code: "SELECT sum(debit) = sum(credit) AS equilibre FROM compta.ecritures;", note: "Un IVP : le total des débits égale celui des crédits. On le lance à intervalles réguliers, avec un autre compte." },
    ] },
    further: [
      { name: "NIST SP 500-160, intégrité des systèmes", url: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication500-160.pdf", why: "Les actes de l’atelier de 1987 consacré au modèle, avec les neuf règles commentées." },
      { name: "PostgreSQL, CREATE FUNCTION", url: "https://docs.postgresql.fr/current/sql-createfunction.html", why: "En français : écrire une fonction SECURITY DEFINER sans ouvrir une faille." },
    ],
  },
  "muraille-chine": {
    points: [
      { title: "Trois étages", text: "En bas, l’objet : un fichier. Au milieu, le jeu de données d’une entreprise (company dataset). En haut, la classe de conflit, qui réunit les concurrents. La règle de lecture : même jeu de données que ce que j’ai déjà lu, ou classe où je n’ai encore rien lu." },
      { title: "La fuite à deux", text: "Samuel lit les Palmiers et le Labo Nord. Lina lit le Port et le Labo Nord. S’il écrit au Labo Nord, elle y lira des chiffres des Palmiers. D’où la règle d’écriture : elle se ferme dès que l’on peut lire un autre jeu de données non anonymisé." },
      { title: "Une conséquence sévère", text: "Appliquée telle quelle, la règle bloque l’écriture de toute personne qui suit deux clients. Sandhu a proposé en 1992 de distinguer l’utilisateur et ses sessions : une session par client. La personne garde ses deux dossiers, chaque session n’écrit que dans le sien." },
      { title: "Combien de personnes faut-il ?", text: "Pour traiter toutes les entreprises d’une classe, il faut au moins autant de personnes qu’il y a de concurrents dans la plus grande classe. Quatre banques concurrentes : quatre conseillers au minimum. C’est un argument de budget, pas seulement de sécurité." },
      { title: "La mémoire est le point faible", text: "Tout repose sur l’historique. S’il se perd à la migration, le mur tombe. S’il ignore le papier, les réunions et l’employeur précédent, il est incomplet. Le modèle d’origine ne prévoit pas d’oubli : une fin de conflit après un délai est une décision à écrire." },
    ],
    specimen: { title: "Le journal du mur, pour Samuel", lines: [
      { code: "id=1 op=read  set=palmiers  class=cliniques decision=allow history={}", note: "Aucun passé : tout choix est permis. C’est lui qui dressera le mur." },
      { code: "id=2 op=read  set=port      class=cliniques decision=deny  conflict=palmiers", note: "Même classe, autre entreprise. Le journal cite le dossier qui crée le conflit." },
      { code: "id=3 op=read  set=palmiers  class=cliniques decision=allow history={palmiers}", note: "Relire l’entreprise déjà choisie reste possible." },
      { code: "id=4 op=read  set=labo-nord class=labos     decision=allow history={palmiers}", note: "Autre classe : aucun conflit. À partir d’ici, le Labo Sud est fermé." },
      { code: "id=5 op=write set=labo-nord class=labos     decision=deny  readable=palmiers", note: "Il peut lire ce dossier, pas y écrire : il a accès à des données non anonymes d’une autre entreprise." },
      { code: "id=6 op=read  set=marche-2026 class=anonyme decision=allow sanitized=true", note: "Des moyennes où aucune entreprise ne se reconnaît. Encore faut-il qu’elles viennent d’assez d’entreprises." },
    ] },
    further: [
      { name: "R. Sandhu, un modèle en treillis de la muraille (1992)", url: "https://www.profsandhu.com/confrnc/ncsc/b92cwall.pdf", why: "Les règles d’origine, leur critique et la distinction entre utilisateur et session." },
      { name: "Securities Exchange Act, 15 USC 78o(g)", url: "https://www.law.cornell.edu/uscode/text/15/78o", why: "Le paragraphe (g) : un courtier doit tenir des procédures écrites contre l’usage abusif d’informations non publiques. C’est l’ancrage légal du mur." },
      { name: "Brewer-Nash Scrutinised, arXiv 2405.12187", url: "https://arxiv.org/abs/2405.12187", why: "Étude de 2024 : le droit d’écrire peut se perdre en route, ce que le texte d’origine précisait mal." },
    ],
  },
  "criteres-communs": {
    points: [
      { title: "Fonctions et assurance", text: "Deux listes distinctes. Les exigences fonctionnelles (SFR) disent ce que le produit fait : authentifier, journaliser, chiffrer. Les exigences d’assurance (SAR) disent comment on l’a vérifié. L’EAL n’est qu’un paquet tout prêt de la seconde liste." },
      { title: "Les sept paliers", text: "1 testé fonctionnellement ; 2 testé structurellement ; 3 testé et vérifié avec méthode ; 4 conçu, testé et revu avec méthode ; 5 semi-formellement conçu et testé ; 6 conception vérifiée semi-formellement ; 7 conception vérifiée formellement. Au-delà d’EAL4, adapter un produit déjà existant devient rarement rentable." },
      { title: "Le « + » et les petites lignes", text: "EAL4+ signifie : EAL4 augmenté de composants précis, à lire un par un. Le certificat suppose aussi un environnement : local fermé, administrateurs formés, configuration du guide. Ailleurs, ou après une mise à jour, il ne dit plus la même chose." },
      { title: "Qui reconnaît quoi", text: "L’accord mondial CCRA reconnaît les certificats jusqu’à EAL2, ou jusqu’à EAL4 s’ils suivent un profil collaboratif (cPP). Aux États-Unis, le NIAP pilote les évaluations. Ses profils exigent une conformité exacte, sans palier EAL au choix du vendeur. D’autres programmes ont un autre objet : CMVP (FIPS 140-3) pour les modules cryptographiques, FedRAMP pour le nuage des agences fédérales." },
      { title: "Certifier, accréditer, autoriser", text: "Certification : évaluation technique. Accréditation : acceptation formelle par la direction. Le NIST dit aujourd’hui « authorization », et l’accord s’appelle ATO. Ne confondez pas avec l’accréditation d’un laboratoire. Avant les critères communs : le TCSEC américain (Orange Book), centré sur la confidentialité, puis l’ITSEC, qui notait à part fonctions et assurance." },
    ],
    specimen: { title: "Lire une cible de sécurité (produit fictif)", lines: [
      { code: "TOE: Tamarin Gate 4.2, build 1187", note: "Le produit évalué, à la version près. La 4.3 n’est pas couverte sans maintien ou nouvelle évaluation." },
      { code: "CC conformance: CC:2022 Release 1, Part 2 and Part 3 conformant", note: "L’édition des critères. « Conformant » : toutes les exigences viennent du catalogue, aucune n’a été inventée." },
      { code: "Assurance: EAL4 augmented by ALC_FLR.2", note: "Ajout : une procédure pour recevoir les signalements de failles et les corriger. Aucun EAL ne la contient d’office." },
      { code: "FIA_UAU.2 User authentication before any action", note: "Une exigence fonctionnelle : rien n’est possible avant de s’être authentifié." },
      { code: "FAU_GEN.1 Audit data generation", note: "Une autre : le produit produit des traces. Regardez lesquelles, la liste est dans la cible." },
      { code: "OE.PHYSICAL The TOE is installed in a locked room", note: "Un objectif pour l’environnement : c’est à vous de le tenir. Sans local fermé, la conclusion ne vaut plus." },
    ] },
    further: [
      { name: "Portail des Critères communs", url: "https://www.commoncriteriaportal.org/cc/index.cfm", why: "Les textes de CC:2022, dont la partie 5 qui définit les EAL, et les règles de transition." },
      { name: "NIAP", url: "https://www.niap-ccevs.org/", why: "Le programme américain : profils de protection approuvés et liste des produits évalués." },
      { ...NIST_37, why: "L’autre moitié du sujet : la décision de la direction, avant la mise en service." },
    ],
  },
  "noyau-confiance": {
    points: [
      { title: "Une frontière à surveiller", text: "Autour de la TCB passe le périmètre de sécurité. Tout échange à travers lui suit un chemin de confiance (trusted path) : la preuve que l’on parle au vrai système. Exemple classique : Ctrl+Alt+Suppr sous Windows, qu’une application ordinaire ne peut pas intercepter." },
      { title: "Quatre anneaux, deux utilisés", text: "Le schéma d’examen : 0 noyau, 1 reste du système, 2 pilotes, 3 applications. En vrai, les systèmes courants sur x86 se servent surtout du 0, pilotes compris, et du 3. L’hyperviseur tourne dans un mode encore plus privilégié, surnommé « anneau -1 ». Un appel système change de mode, il n’élargit pas les droits de l’application." },
      { title: "DEP : une zone écrite ne s’exécute pas", text: "Le processeur marque chaque page mémoire (bit NX ou XD). La pile et les données sont lisibles et modifiables, pas exécutables. Cela arrête le code injecté. Cela n’arrête pas la réutilisation de morceaux de code déjà présents (ROP)." },
      { title: "ASLR : on tire les adresses au sort", text: "Pile, tas et bibliothèques changent de place à chaque lancement, et le programme aussi s’il est compilé pour cela (PIE). L’attaquant doit deviner. Une fuite d’adresse suffit à rendre le tirage inutile : ASLR et DEP valent ensemble, avec d’autres protections." },
      { title: "Réduire ce qu’il faut croire", text: "Un noyau monolithique fait tourner ses pilotes en anneau 0 : beaucoup de code, donc une grande TCB. Un micronoyau n’y garde que l’essentiel. seL4 est petit au point que sa conformité à sa spécification a été prouvée mathématiquement, sous des hypothèses écrites." },
    ],
    specimen: { title: "Trois vérifications sur un serveur Linux", lines: [
      { code: "$ sysctl kernel.randomize_va_space", note: "On interroge le réglage de l’ASLR." },
      { code: "kernel.randomize_va_space = 2", note: "2 : pile, bibliothèques et tas sont déplacés. 1 : tout, sauf le tas. 0 : désactivé." },
      { code: "$ grep stack /proc/self/maps", note: "La commande grep affiche la place de sa propre pile. On la lance deux fois." },
      { code: "7ffc2a1d3000-7ffc2a1f4000 rw-p 00000000 00:00 0    [stack]", note: "Premier lancement. « rw- » : lecture, écriture, pas d’exécution. C’est DEP." },
      { code: "7ffe81b0c000-7ffe81b2d000 rw-p 00000000 00:00 0    [stack]", note: "Second lancement : l’adresse a changé. C’est ASLR." },
      { code: "$ cat /sys/kernel/security/lsm", note: "Quels modules de sécurité le noyau consulte-t-il avant un accès ?" },
      { code: "lockdown,capability,yama,selinux", note: "SELinux est actif. Ces modules jouent le rôle du moniteur de référence, appelés depuis des points fixes du noyau. La liste varie selon la distribution." },
    ] },
    further: [
      { name: "NIST, glossaire : reference monitor", url: "https://csrc.nist.gov/glossary/term/reference_monitor", why: "Les trois exigences, dans leur formulation actuelle." },
      { name: "Noyau Linux, Kernel Self-Protection", url: "https://docs.kernel.org/security/self-protection.html", why: "Comment un noyau se protège lui-même : mémoire, adresses, surface d’attaque." },
      { name: "NIST SP 800-123", url: "https://csrc.nist.gov/pubs/sp/800/123/final", why: "Durcir le système d’un serveur, étape par étape. Le guide date de 2008, sa méthode tient." },
    ],
  },
  "tpm-hsm": {
    points: [
      { title: "Un registre que l’on ne peut qu’allonger", text: "Le TPM ne laisse pas écrire librement dans un PCR. Il calcule : nouvelle valeur = empreinte(ancienne valeur, mesure). L’ordre et chaque composant comptent. Pour les PCR du démarrage, on repart de zéro seulement en redémarrant. Un PC en a en général 24." },
      { title: "Bloquer ou constater", text: "Le démarrage sécurisé (Secure Boot) vérifie des signatures et n’exécute pas le reste. Le démarrage mesuré (Measured Boot) enregistre sans juger. L’attestation envoie ensuite les PCR signés par le TPM, avec un nombre à usage unique contre le rejeu, à un serveur qui décide." },
      { title: "Sceller, et prévoir la casse", text: "Une clé scellée ne sort que si les PCR choisis ont la valeur prévue. Changez le micrologiciel, et elle peut rester à l’intérieur. Il faut une clé de récupération, rangée ailleurs. Sans code PIN, un TPM séparé du processeur peut laisser lire la clé sur les pistes de la carte, si l’on a la machine en main." },
      { title: "Les niveaux d’un HSM", text: "FIPS 140-3 va de 1 à 4. Niveau 2 : une ouverture laisse des traces. Niveau 3 : ouvrir un capot ou une porte efface aussitôt les clés non protégées. Niveau 4 : toute l’enveloppe détecte l’intrusion, et le module réagit à une tension ou une température anormale. Depuis le 22 septembre 2026, les validations FIPS 140-2 sont sur la liste historique : pour des systèmes déjà en place seulement." },
      { title: "Exploiter un HSM", text: "La clé naît dedans et n’en sort que chiffrée par une autre. On en prévoit deux, une sauvegarde, des rôles séparés et une ouverture à m sur n. Il faut surtout surveiller les demandes : un serveur compromis peut faire signer sans voler la clé." },
      { title: "Deux clés du TPM, et l’enclave", text: "La clé d’endossement (EK) identifie la puce : sa partie privée n’en sort pas. La clé racine de stockage (SRK) protège les autres clés. Une enclave, ou TEE (trusted execution environment), isole un calcul même du système. Elle prouve son contenu par attestation, mais reste exposée aux canaux auxiliaires et aux défauts de son propre code." },
    ],
    specimen: { title: "Lier un disque Linux au TPM (systemd, en administrateur)", lines: [
      { code: "# systemd-cryptenroll --recovery-key /dev/nvme0n1p3", note: "D’abord la porte de secours : une clé de récupération, à imprimer et à garder ailleurs." },
      { code: "# systemd-cryptenroll --tpm2-device=auto --tpm2-pcrs=7 --tpm2-with-pin=yes /dev/nvme0n1p3", note: "Une clé est scellée dans le TPM. Le PCR 7 reflète l’état de Secure Boot et ses certificats. Le code PIN empêche la machine volée de s’ouvrir seule." },
      { code: "# systemd-cryptenroll /dev/nvme0n1p3", note: "Sans option, la commande liste les moyens d’ouvrir le disque." },
      { code: "SLOT TYPE", note: "Un emplacement par moyen. Un seul suffit pour ouvrir." },
      { code: "   0 password", note: "La phrase de passe posée à l’installation. À retirer une fois le reste testé, si la politique le veut." },
      { code: "   1 recovery", note: "La clé de récupération. Le jour où une mise à jour change le PCR 7, c’est elle qui sauve." },
      { code: "   2 tpm2", note: "Le TPM. Il ne livre la clé que si le PCR 7 a la même valeur qu’à l’enregistrement, et avec le bon code." },
    ] },
    further: [
      { name: "Microsoft, vue d’ensemble du TPM", url: "https://learn.microsoft.com/fr-fr/windows/security/hardware-security/tpm/trusted-platform-module-overview", why: "En français : mesures de démarrage, clés, et ce que Windows en fait." },
      { name: "NIST, FIPS 140-3", url: "https://csrc.nist.gov/pubs/fips/140-3/final", why: "Les exigences des modules cryptographiques, HSM compris." },
      { name: "systemd-cryptenroll", url: "https://www.freedesktop.org/software/systemd/man/latest/systemd-cryptenroll.html", why: "Le tableau des PCR et des conseils pour choisir les bons." },
    ],
  },
  "cadre-architecture": {
    points: [
      { title: "Des questions, puis une liste de travaux", text: "Chaque pilier contient quelques principes, puis des questions précises : comment donnez-vous un accès ? Comment savez-vous que le service va mal ? Une mauvaise réponse devient un risque, classé par gravité. Le résultat utile n’est pas une note. C’est une liste de corrections, chacune avec un responsable et une date." },
      { title: "La sécurité a un prix, et il se dit", text: "Microsoft publie ces compromis, pilier par pilier. Inspecter le trafic ajoute du temps de réponse. Un contrôle de plus est une pièce de plus qui peut tomber en panne. Déchiffrer une sauvegarde allonge la reprise. Ces effets sont normaux : on les mesure, on choisit, on note pourquoi." },
      { title: "Ce que le pilier sécurité demande", text: "Des identités solides, une trace de chaque action, une protection à chaque couche, des contrôles automatiques, des données chiffrées en transit et au repos, peu d’accès humains directs, et des incidents répétés d’avance. On reconnaît le moindre privilège et la défense en profondeur, appliqués au cloud." },
      { title: "Des compléments par métier", text: "Un cadre général ne dit pas tout. AWS ajoute des lentilles (lenses) : apprentissage automatique, sans serveur, calcul haute performance, services financiers. On répond d’abord aux questions communes, puis à celles du cas particulier." },
      { title: "Une conversation, pas un tribunal", text: "La revue marche quand l’équipe dit ce qui ne va pas. On invite quelqu’un d’extérieur au projet, on parle du système et pas des personnes. Faite trop tard, elle ne trouve que des problèmes trop chers à corriger. Le bon moment, c’est quand le plan est encore un dessin." },
      { title: "Hors du cloud, la même idée", text: "Ces cadres viennent de fournisseurs, et mènent souvent à leurs services. L’idée vaut partout. SABSA part des besoins de l’entreprise pour dessiner la sécurité. Le NIST SP 800-160 l’intègre à l’ingénierie des systèmes. À l’examen, retenez une méthode connue et répétable, plutôt que le goût de l’architecte." },
    ],
    specimen: { title: "Extrait du compte rendu de la revue", lines: [
      { code: "Revue : portail des adhérents | plan v3 | 2026-11-18", note: "Une version précise du plan. Sans elle, on ne sait plus ce qui a été relu." },
      { code: "SEC-03 | 4 personnes gardent un accès permanent à la base | risque élevé", note: "Un fait observé, puis sa gravité. Le numéro est celui de la maison." },
      { code: "FIA-02 | reprise essayée en 5 h 10, pour 4 h visées | risque élevé", note: "La fiabilité se prouve par un essai. Le chiffre visé vient de l’analyse d’impact." },
      { code: "COU-05 | essais allumés 24 h sur 24, utilisés 9 h | risque moyen", note: "Un défaut de coût est aussi un défaut d’architecture." },
      { code: "Compromis : journaux gardés 13 mois, stockage plus cher | accepté, Nadège", note: "Gagné en sécurité, perdu en coût. La direction signe, la revue garde la trace." },
      { code: "SEC-03 -> accès juste à temps | Mariam | 2027-01-15", note: "Le constat devient un travail : une solution, un nom, une date." },
      { code: "Prochaine revue : 2027-05, ou avant tout changement de région", note: "Une date et un déclencheur. Le premier des deux compte." },
    ] },
    further: [
      { name: "Microsoft, les piliers d’Azure Well-Architected", url: "https://learn.microsoft.com/fr-fr/azure/well-architected/pillars", why: "En français : les cinq piliers sur une page, avec leurs principes et leurs compromis." },
      { name: "AWS Well-Architected", url: "https://aws.amazon.com/architecture/well-architected/", why: "Les six piliers, et les compléments par métier." },
      { name: "Google Cloud, Well-Architected Framework", url: "https://docs.cloud.google.com/architecture/framework", why: "La troisième version de la même idée : utile pour voir ce qui est commun aux trois." },
    ],
  },
};
