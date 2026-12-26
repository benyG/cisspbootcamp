import type { Details } from "../types";
import { DETAILS_END } from "./a-details-end";

/** Domain 8, "Allons dans les détails". Room etapes; the other two are in a-details-end.ts. */

const SSDF = { name: "NIST SP 800-218 (SSDF), version 1.1", url: "https://csrc.nist.gov/pubs/sp/800/218/final" };

export const DETAILS: Record<string, Details> = {
  "cycle-developpement": {
    points: [
      { title: "Relier l’exigence à une preuve", text: "Écrivez chaque exigence de sécurité avec un résultat vérifiable. Rattachez-lui les choix de conception, les tests et les décisions de livraison pour retrouver facilement ce qui doit être revu après un changement." },
      { title: "Une exigence se vérifie", text: "« L’application doit être sécurisée » ne se teste pas. « Un adhérent ne peut lire que son propre dossier » se teste. Chaque exigence porte un numéro, une source (loi, analyse de risque, politique) et la façon de la contrôler. L’ASVS de l’OWASP en propose une liste prête à trier." },
      { title: "Qui vérifie, qui valide ?", text: "L’équipe technique vérifie : le résultat correspond à la spécification. Le métier valide, souvent pendant la recette (user acceptance testing) : le résultat lui sert vraiment. Un logiciel peut réussir l’une et échouer à l’autre, quand la spécification elle-même était fausse." },
      { title: "Des points de passage", text: "Entre deux étapes, un point de passage (security gate) pose des questions fermées : les menaces sont-elles traitées, les défauts graves corrigés, l’archive prévue ? Les critères sont écrits d’avance. Sinon, la veille de la livraison, on négocie au lieu de contrôler." },
      { title: "Des noms qui varient", text: "Les listes d’examen comptent cinq, sept ou dix étapes selon les auteurs. L’ordre, lui, bouge peu. La SP 800-64 du NIST en comptait cinq : elle est retirée depuis mai 2019. Le SSDF n’impose aucun découpage : ses pratiques se placent dans le cycle que vous avez déjà." },
      { title: "La donnée a aussi son cycle", text: "Dès les besoins, on décide quelles données collecter, combien de temps les garder et comment les effacer. Une date de suppression qui n’est pas prévue dans le modèle de données coûte cher à ajouter ensuite. C’est la vie privée dès la conception (privacy by design). HIPAA va dans le même sens avec le minimum nécessaire (minimum necessary)." },
      { title: "Ce qui reste après les essais", text: "Au moment de livrer, on cherche les restes du chantier : comptes de test, messages d’erreur bavards, options de débogage, portes ajoutées pour gagner du temps. Un raccourci oublié par un développeur s’appelle une trappe de maintenance (maintenance hook)." },
    ],
    specimen: { title: "Une seule exigence, suivie d’un bout à l’autre", lines: [
      { code: "EX-12  Besoins      Un adhérent ne lit que son propre dossier.", note: "Une phrase, un sujet, un résultat observable. Elle vient de l’analyse de risque et de HIPAA." },
      { code: "EX-12  Conception   Menace M-04 : changer le numéro dans l'adresse", note: "La modélisation des menaces a trouvé comment on tricherait. L’exigence a maintenant un adversaire." },
      { code: "EX-12  Code         dossiers.ts : contrôle du propriétaire, côté serveur", note: "Le contrôle est à un seul endroit, là où l’utilisateur ne peut pas le modifier." },
      { code: "EX-12  Essais       T-31 : l'adhérent A demande le dossier de B, réponse 403", note: "Le test essaie ce qui doit être interdit. Il est rejoué à chaque modification." },
      { code: "EX-12  Livraison    T-31 réussi sur la version 1.0.0, aucun écart ouvert", note: "La preuve est attachée à une version précise, pas à l’application en général." },
      { code: "EX-12  Maintenance  Alerte au-delà de 20 réponses 403 par compte et par heure", note: "Le contrôle marche encore, et quelqu’un voit les tentatives." },
      { code: "EX-12  Retrait      Dossiers archivés, accès en ligne fermé, clés détruites", note: "L’exigence s’éteint avec l’application, une fois les données mises en lieu sûr." },
    ] },
    further: [
      { ...SSDF, why: "Les pratiques à placer dans votre cycle, sans imposer de méthode." },
      { name: "OWASP ASVS", url: "https://asvs.owasp.org/", why: "Des exigences de sécurité déjà rédigées pour être vérifiées. Version 5.0.0, de mai 2025." },
      { name: "CISA, Secure by Design", url: "https://www.cisa.gov/securebydesign", why: "L’idée portée par l’agence américaine : la sécurité est la charge du fabricant, dès le premier plan." },
    ],
  },
  "methodes-developpement": {
    points: [
      { title: "Adapter le contrôle au rythme du projet", text: "Identifiez quand la conception se stabilise et quand le produit est livré. Pour des livraisons fréquentes, automatisez les vérifications répétables et conservez les revues humaines pour les décisions de risque." },
      { title: "La cascade et son malentendu", text: "Le schéma vient d’un article de Winston Royce, en 1970. Il y dessinait les phases à la suite, puis jugeait cette version risquée, car les essais arrivent trop tard. Le cycle en V garde les phases, mais associe à chaque niveau de description un niveau d’essai préparé en même temps." },
      { title: "La spirale regarde le risque", text: "Barry Boehm l’a décrite en 1986. Chaque tour fixe des objectifs, évalue les risques, construit et essaie, puis prépare le tour suivant. Si le risque principal est un besoin flou, on fait un prototype. S’il est technique, on fait un essai. Un tour peut même ressembler à une cascade." },
      { title: "La sécurité dans un carnet agile", text: "Trois endroits suffisent pour commencer. Des besoins de sécurité dans le carnet de produit, classés avec les autres. Des cas d’abus : « en tant que curieux, je veux lire le dossier du voisin ». Et une définition de « terminé » qui inclut relecture, tests et composants à jour." },
      { title: "Scrum, les trois responsabilités", text: "Le Product Owner classe le carnet : il porte la valeur et arbitre les priorités. Les Developers construisent. Le Scrum Master veille à la méthode et lève les obstacles. Personne n’y porte le titre de responsable sécurité : il faut donc dire qui parle pour elle, souvent un référent dans l’équipe." },
      { title: "SAFe et l’équipe intégrée", text: "SAFe regroupe les équipes en « trains » de 50 à 125 personnes, qui planifient ensemble 8 à 12 semaines en général. L’équipe intégrée (integrated product team) réunit, elle, tous les métiers d’un même produit. Dans les deux cas, un spécialiste de la sécurité présent au départ évite un avis négatif à la fin." },
      { title: "DevOps et séparation des tâches", text: "Si l’équipe qui écrit met aussi en service, où passe la séparation des tâches ? Dans la chaîne : une autre personne relit, les contrôles décident, un compte technique installe, le journal garde la trace. Le développeur n’a plus besoin d’un accès direct à la production." },
    ],
    specimen: { title: "Un besoin du carnet, avec sa part de sécurité", lines: [
      { code: "HIST-204  En tant qu'adhérent, je télécharge mes reçus.", note: "Le besoin, du point de vue de la personne qui s’en sert." },
      { code: "ABUS-204  En tant que curieux, je télécharge les reçus d'un autre.", note: "Le cas d’abus, écrit en même temps. Il devient un test." },
      { code: "Critère 1  Un reçu d'un autre adhérent répond 404.", note: "404 plutôt que 403 : on ne confirme même pas que ce reçu existe." },
      { code: "Critère 2  Chaque téléchargement est journalisé, sans le contenu.", note: "Assez pour enquêter, sans recopier des données personnelles dans le journal." },
      { code: "Taille     3 points, dont 1 pour la sécurité", note: "L’effort est visible dans l’estimation. Un travail caché est le premier supprimé." },
      { code: "Terminé    relu, tests verts, composants sans faille critique connue", note: "La définition de « terminé » vaut pour toutes les lignes du carnet." },
      { code: "Priorité   sprint 7, choisie par Lina (Product Owner)", note: "Une seule personne ordonne le carnet, sécurité comprise." },
    ] },
    further: [
      { name: "Manifeste pour le développement agile", url: "https://agilemanifesto.org/iso/fr/manifesto.html", why: "Une page, en français : les quatre valeurs, avec les mots exacts." },
      { name: "Le guide Scrum", url: "https://scrumguides.org/scrum-guide.html", why: "La définition courte et officielle, écrite par ses créateurs." },
      { name: "NIST SP 800-204D", url: "https://csrc.nist.gov/pubs/sp/800/204/d/final", why: "Placer la sécurité de la chaîne logicielle dans un cycle DevSecOps, étape par étape." },
    ],
  },
  "maturite-logicielle": {
    points: [
      { title: "Choisir un résultat observable", text: "Vérifiez qu’une pratique est appliquée à des projets représentatifs et que ses écarts alimentent des améliorations. Une procédure publiée fournit une preuve différente d’un résultat mesuré dans la durée." },
      { title: "Du CMM au CMMI", text: "Le CMM est né au Software Engineering Institute (SEI), pour juger les fournisseurs de logiciels de la défense américaine. Le CMMI l’a remplacé et élargi à d’autres activités. ISACA a repris le CMMI Institute en 2016. La version 3.0 date d’avril 2023. L’examen peut citer les deux listes : lisez bien le sigle." },
      { title: "On ne saute pas de marche", text: "Un niveau suppose tous ceux d’en dessous. Une équipe qui mesure tout sans méthode commune n’est pas au niveau 4 : ses chiffres comparent des façons de faire différentes. Le CMMI permet aussi d’évaluer un domaine de pratique à la fois : ce sont les niveaux de capacité, de 0 à 3." },
      { title: "Le plan de SAMM", text: "Cinq fonctions : Governance, Design, Implementation, Verification, Operations. Chacune a trois pratiques, soit quinze. Chaque pratique a deux flux (streams) et trois niveaux. On ne vise pas 3 partout : on fixe une cible par pratique, puis on avance par petites étapes. Version 2.2, juillet 2026." },
      { title: "Le miroir de BSIMM", text: "BSIMM16 a observé 111 organisations. Le modèle compte 128 activités, rangées en 12 pratiques et 4 domaines : Governance, Intelligence, SSDL Touchpoints, Deployment. Il ne dit pas ce qu’il faut faire. Il dit ce que font les participants, qui ne représentent pas toutes les entreprises." },
      { title: "La méthode IDEAL", text: "Le SEI propose aussi un chemin pour s’améliorer. Initiating : obtenir l’appui de la direction. Diagnosing : mesurer l’écart. Establishing : choisir les priorités. Acting : essayer, puis étendre. Learning : tirer les leçons et recommencer. Le manuel de 1996 nommait cette dernière phase Leveraging : reconnaissez les deux noms. Le premier pas est un soutien, pas un outil." },
      { title: "Un niveau se prouve", text: "Une évaluation sérieuse demande des traces : règles écrites, comptes rendus, résultats, entretiens avec plusieurs équipes. Une réponse « oui, on le fait » sans trace vaut non. Et un niveau concerne un périmètre : celui d’une filiale ne dit rien du reste du groupe." },
    ],
    specimen: { title: "Une feuille de route SAMM sur un an (extrait)", lines: [
      { code: "Périmètre  équipe Lina, espace adhérent et API", note: "Un score sans périmètre ne veut rien dire." },
      { code: "Governance / Policy & Compliance          1,0 -> 1,5", note: "À gauche, le score mesuré. À droite, la cible à un an. L’effort demandé ici est faible." },
      { code: "Design / Threat Assessment                0,5 -> 2,0", note: "Le plus grand saut : l’équipe découvrait ses défauts de conception trop tard." },
      { code: "Implementation / Secure Build             1,5 -> 2,0", note: "La construction est déjà automatique. Reste à sécuriser les outils qui construisent." },
      { code: "Verification / Security Testing           1,0 -> 1,5", note: "Des outils tournent, sans être réglés pour l’application." },
      { code: "Operations / Incident Management          2,0 -> 2,0", note: "Rien à faire de plus cette année. Ne pas progresser partout est un choix, pas un oubli." },
      { code: "Prochaine mesure  dans 6 mois, mêmes questions, mêmes personnes", note: "Sans la même méthode, l’écart entre deux scores ne s’interprète pas." },
    ] },
    further: [
      { name: "CMMI, les niveaux de maturité et de capacité", url: "https://cmmiinstitute.com/learning/appraisals/levels", why: "Les noms officiels des niveaux, de 0 à 5." },
      { name: "OWASP SAMM, le modèle", url: "https://owaspsamm.org/model/", why: "Les quinze pratiques en accès libre, avec leurs questions d’évaluation." },
      { name: "BSIMM16, le rapport de 2026 (PDF, en anglais)", url: "https://assets.blackduck.com/image/upload/bsimm-report.pdf", why: "Qui a été observé, les 128 activités une par une, et ce qui a changé depuis l’édition précédente." },
    ],
  },
  "securite-au-plus-tot": {
    points: [
      { title: "Placer la vérification près de la décision", text: "Avant le code, vérifiez les exigences et les frontières de confiance. Pendant le développement, testez les règles d’accès et de validation. Les essais avant livraison aident à confirmer le comportement du produit intégré." },
      { title: "Pourquoi un défaut grossit", text: "Un défaut de plan est repris dans le code, puis dans les tests, la documentation, les données, les habitudes des utilisateurs. Le corriger tard oblige à tout reprendre dans l’ordre. Une simple faute de frappe, elle, coûte à peu près la même chose partout : ce sont les défauts de conception qui grossissent." },
      { title: "D’où vient « 100 fois »", text: "Boehm et Basili écrivaient en 2001 : souvent 100 fois, mais plutôt 5 fois pour un petit système peu critique, et moins aussi avec une bonne architecture. Une étude parue ensuite sur 171 projets, surtout petits et moyens, n’a pas trouvé d’effet systématique. Le principe reste celui de l’examen, le multiplicateur varie." },
      { title: "PO et PS, le socle", text: "PO : exigences, rôles, outils, critères de contrôle, environnements sûrs. PS : protéger toutes les formes du code, permettre de vérifier l’intégrité d’une version, archiver chaque version livrée. Sans eux, un code excellent peut être modifié entre le clavier et le client." },
      { title: "PW et RV, la fabrication et la suite", text: "PW : concevoir face aux risques, réutiliser des composants sûrs, coder proprement, relire, tester, livrer avec des réglages sûrs. RV : chercher les failles en continu, les classer, les corriger, puis remonter à la cause première pour que la même erreur ne revienne pas." },
      { title: "Pratique, tâche, exemple", text: "Le SSDF se lit sur trois niveaux. La pratique donne le résultat, comme PW.7. La tâche précise l’action, comme PW.7.1. Les exemples d’application ne sont que des exemples : le NIST demande de choisir selon le risque. Un complément, la SP 800-218A, couvre l’IA générative depuis juillet 2024." },
      { title: "À gauche, sans tout y déverser", text: "Avancer les contrôles ne veut pas dire envoyer 800 alertes au développeur. On lui montre peu, vite, et avec la correction. Et l’on garde l’autre bout : surveillance, réponse, test d’intrusion. Certaines failles n’apparaissent qu’en service, comme un composant dont le défaut est publié plus tard." },
    ],
    specimen: { title: "Où en est l’équipe de Lina avec le SSDF", lines: [
      { code: "PO.1  Define Security Requirements for Software Development       fait", note: "Les exigences existent, au niveau de l’organisation, et sont tenues à jour." },
      { code: "PS.1  Protect All Forms of Code from Unauthorized Access and Tampering  fait", note: "Toutes les formes : source, exécutable, et configuration écrite comme du code." },
      { code: "PS.3  Archive and Protect Each Software Release                    partiel", note: "Les versions sont gardées, mais pas la liste de leurs composants." },
      { code: "PW.1  Design Software to Meet Security Requirements and Mitigate Security Risks  fait", note: "C’est ici que se place la modélisation des menaces." },
      { code: "PW.8  Test Executable Code to Identify Vulnerabilities ...         partiel", note: "Le programme en marche est testé à la main, une fois par an. Trop peu pour des livraisons mensuelles." },
      { code: "RV.1  Identify and Confirm Vulnerabilities on an Ongoing Basis     à faire", note: "Aucune adresse ne reçoit les signalements venus du dehors. C’est la priorité du trimestre." },
      { code: "RV.3  Analyze Vulnerabilities to Identify Their Root Causes        à faire", note: "Sans cette pratique, on corrige la faille d’aujourd’hui et on attend la prochaine." },
    ] },
    further: [
      { ...SSDF, why: "Le texte en vigueur : quatre groupes, des pratiques, des tâches, des exemples." },
      { name: "SSDF version 1.2, projet de décembre 2025", url: "https://csrc.nist.gov/pubs/sp/800/218/r1/ipd", why: "Ce qui pourrait changer, dont deux pratiques ajoutées : PO.6 (améliorer en continu) et PS.4 (des mises à jour fiables). À lire comme un projet." },
      { name: "Menzies et autres, « Are Delayed Issues Harder to Resolve? »", url: "https://arxiv.org/abs/1609.04886", why: "L’étude sur 171 projets, qui invite à la prudence avec le chiffre de 100." },
    ],
  },
  "maintenance-application": {
    points: [
      { title: "Revoir les dépendances lors du changement", text: "Examinez les bibliothèques, les schémas et les configurations touchés par une mise à jour. Vérifiez les tests de régression et prévoyez les conditions d’un retour arrière compatible avec les données." },
      { title: "Classer selon le risque", text: "Une file unique, mais pas un seul rythme. On regarde l’effet sur les personnes, l’exposition, l’existence d’une exploitation connue, et le coût d’un retour arrière. Une faille exploitée passe en urgence. Un défaut d’affichage attend la prochaine livraison." },
      { title: "La non-régression s’entretient", text: "Chaque défaut corrigé laisse un test derrière lui : s’il revient, on le voit le jour même. Au fil des ans, ces tests deviennent la mémoire de l’application. Une équipe qui les désactive parce qu’ils sont lents perd cette mémoire sans s’en rendre compte." },
      { title: "Revenir en arrière, vraiment", text: "Remettre l’ancien programme est simple. Remettre l’ancienne base l’est moins, si la nouvelle version a déjà modifié ses colonnes. On prépare donc des changements de données que les deux versions savent lire, et l’on essaie le retour arrière avant d’en avoir besoin." },
      { title: "L’urgence laisse des traces", text: "Pour un correctif d’urgence, une personne désignée approuve, même par téléphone. On corrige, on teste l’essentiel, on livre. Puis on régularise vite : demande écrite, relecture, tests complets, report dans la branche principale. Sinon, la livraison suivante efface le correctif." },
      { title: "Qui corrige, et jusqu’à quand ?", text: "Le SSDF du NIST range ce travail dans le groupe RV : repérer les failles, les traiter selon le risque, en chercher la cause. Publiez la date de fin de support, et une adresse pour signaler une faille. Le contrat la rend exigible. Pour un dispositif médical connecté, la loi américaine impose un plan de suivi et des correctifs (FD&C Act, section 524B)." },
      { title: "Un retrait se planifie", text: "Qui l’utilise encore ? Quelles applications lui parlent ? Quelles données garder, et combien de temps ? On prévient, on coupe d’abord sans détruire, on attend, puis on retire. L’application oubliée sur un serveur que personne ne corrige est une porte d’entrée classique." },
    ],
    specimen: { title: "Une fiche de changement, du besoin à la clôture", lines: [
      { code: "CHG-318  origine : DEF-092, total du reçu faux d'un centime", note: "Le contrôle des demandes : l’origine est connue et numérotée." },
      { code: "Impact   1 200 reçus depuis le 3 mars ; aucun risque de fuite", note: "On mesure avant de décider. Le chiffre fixe la priorité." },
      { code: "Type     corrective ; priorité normale ; décidé par Lina", note: "Réparer un défaut : maintenance corrective. La personne qui décide est nommée." },
      { code: "Code     branche corr/318, relue par Koffi", note: "Le contrôle du changement. L’auteur ne valide pas seul son travail." },
      { code: "Tests    T-88 ajouté ; 412 anciens tests rejoués, 412 réussis", note: "T-88 prouve la correction. Les 412 autres cherchent la régression." },
      { code: "Version  1.4.2, approuvée par Oumar, installée le 18/03 à 21:10", note: "Le contrôle de la livraison : une version, un accord, une heure." },
      { code: "Retour   1.4.1 prête, essai du retour réussi en recette", note: "Un retour arrière qui n’a pas été essayé n’est qu’un espoir." },
      { code: "Suivi    7 jours sans erreur, reçus faux réédités, fiche close", note: "On répare aussi les conséquences, pas seulement le programme." },
    ] },
    further: [
      { name: "NIST SP 800-128", url: "https://csrc.nist.gov/pubs/sp/800/128/upd1/final", why: "La gestion de configuration vue par la sécurité : référence, changement, analyse d’impact." },
      { name: "NIST SP 800-218 (SSDF), version 1.1", url: "https://csrc.nist.gov/pubs/sp/800/218/final", why: "Le groupe RV : repérer une faille, la traiter, puis empêcher qu’elle revienne." },
      { name: "DevOps Research and Assessment, travailler par petits lots", url: "https://dora.dev/capabilities/working-in-small-batches/", why: "Pourquoi un petit changement est plus facile à relire, à tester et à annuler." },
    ],
  },
  ...DETAILS_END,
};
