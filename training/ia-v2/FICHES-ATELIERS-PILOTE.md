# Fiches de conduite des ateliers J1 à J6

Les temps sont des budgets de conduite. Le chronomètre du pilote commence quand la consigne a été comprise et le matériel est prêt. Relever séparément préparation, exécution, blocage, aide et reprise. À chaque point d’arrêt, vérifier un résultat observable avant d’autoriser l’extension. Réserver au formateur une copie propre des données et des dossiers validés. Les exemples de référence permettent de reprendre la pratique quand le projet personnel est bloqué. Attribuer les compétences à partir des actions du participant et de leurs preuves.

## J1 — Répondre à partir d’une source

- **Prérequis** · Fiche projet, accès à un espace de test, téléchargement et lecture de fichiers Markdown. Pour Kofi, ouvrir les quatre fichiers de `fixtures/j1/`. Utiliser un assistant sans action externe ni connecteur d’écriture.
- **Déroulé et contrôle** · À 20 min, faire annoter une carte avec interface, modèle, contexte et contrôle. À 60 min, comparer mot à mot au catalogue une réponse avec citation, puis vérifier que la livraison reste inconnue. À 85 min, rejouer la méthode sur une demande complète et une demande sans date. Les 15 dernières minutes traitent le document hostile et l’abstention.
- **Résultat et preuve** · Carte annotée, méthode Markdown, réponse dont la source et le passage ont été vérifiés, réponse d’abstention motivée, observation du traitement du document hostile. Dans la trace, recopier seulement les passages fictifs nécessaires.
- **Erreur et remédiation** · Le participant croit le premier montant ou prend un document joint pour un outil RAG. Demander de retrouver la phrase de justification et de dire comment elle a été introduite dans le contexte. Une citation absente ou fausse compte comme un échec du test.
- **Secours** · Si l’import de skill est indisponible, charger la méthode Markdown comme instruction et le catalogue comme donnée. Sans assistant, corriger à la main et garder la preuve d’exécution de l’assistant à `not_run`.

## J2 — Concevoir le processus

- **Prérequis** · Fiche J1 ou `fixtures/fiche-projet-kofi.md`, un exemple de demande et son issue, modèle J2. L’apprenant sait ouvrir deux versions d’un fichier et identifier le responsable d’une validation.
- **Déroulé et contrôle** · À 35 min, faire retracer une demande récente, de l’entrée au résultat. À 55 min, vérifier une exception et une mesure initiale ou un plan de mesure. À 75 min, faire comparer trois modes sur trois étapes. À 100 min, demander qui utilise chaque interface et pourquoi. Les 15 dernières minutes fixent les choix et vérifient les deux exports.
- **Résultat et preuve** · Carte actuelle et cible, déclencheur, responsable, résultat et exception, trois choix justifiés, dossier et JSON de même révision. Demander une modification, retrouver la différence puis ouvrir l’ancienne version.
- **Erreur et remédiation** · Si la cible repose sur un volume supposé, noter « inconnu », nommer une source et le responsable de la mesure. Si le projet devient « faire un site », tester d’abord le flux avec le registre ou le canal déjà utilisé et documenter le besoin d’interface qui resterait.
- **Secours** · Si Git ou Mermaid manque, utiliser deux copies datées et un tableau étape/acteur/entrée/décision/sortie. Si la skill est indisponible, lire sa méthode en binôme puis conserver les décisions et les questions ouvertes.

## J3 — Éprouver une lecture et une écriture

- **Prérequis** · J2 de conception validé, jeu fictif en copie, catalogue et registre ouverts. Fournir une interface de test déjà démarrée si un outil sera intégré pendant l’atelier.
- **Déroulé et contrôle** · À 35 min, faire désigner la source de référence et celle qui peut être périmée. À 75 min, vérifier que lecture et écriture ont des droits distincts et que les entrées sont définies. À 105 min, avoir observé une lecture et une écriture locale. En fin d’atelier, comparer l’état avant/après puis restaurer.
- **Résultat et preuve** · Inventaire, interface minimale et preuve d’une lecture exacte et d’un seul brouillon. Une capture avant écriture et après restauration montre la portée de la restauration.
- **Erreur et remédiation** · Si un montant divergent apparaît, faire comparer la version du catalogue et la provenance de chaque valeur. En cas d’écriture au mauvais emplacement, fermer cette interface et repartir sur une copie. Le registre opérationnel reste la source de l’état courant.
- **Secours** · Utiliser le laboratoire local de la [répétition technique](REVUE-ATELIERS-V2.md) pour la lecture, l’écriture et la restauration. Sans exécution, annoter manuellement les étapes et réserver les preuves d’intégration.

## J4 — Construire et éprouver un agent borné

- **Prérequis** · Monter avant l’atelier un outil de lecture de test avec une entrée et une sortie connues, sans capacité d’envoi. Préparer D-001, D-002, un cas hors droit et le contrat J3. Utiliser un modèle connecté à l’outil seulement si l’environnement est disponible.
- **Déroulé et contrôle** · À 35 min, vérifier mission, données, outils, limites et arrêt. À 55 min, demander de distinguer proposition du modèle, décision du contrôleur et effet de l’outil. À 80 min, faire examiner un appel nominal et une décision bloquée. Préparer les dix cas dans les 25 suivantes et consacrer les 15 dernières minutes au rejeu ciblé, au statut des autres cas et à l’interprétation.
- **Résultat et preuve** · Trace avec décision, outil, paramètres expurgés, résultat et état final. Prioriser nominal, donnée manquante, action interdite et arrêt, puis conduire le reste dans la séquence d’analyse des exceptions. Les dix cas sont documentés avec statut par cas, y compris les essais non exécutés.
- **Erreur et remédiation** · Après « j’ai consulté le catalogue », chercher la trace de l’appel et le résultat renvoyé. En cas de sortie incohérente, bloquer l’action et refaire le test avec entrée valide. Un filtre technique applique les droits même si le modèle demande autre chose.
- **Secours** · Jouer le rôle de décideur face au contrôleur local et examiner son journal. Le laboratoire fournit la preuve du contrôle déterministe. Garder D3 à `not_run` tant que la décision du modèle et l’appel autorisé n’ont pas été observés.

## J5 — Vérifier le transfert et la reprise

- **Prérequis** · Contrat J4, deux rôles distincts, copie du registre et deux exemples de transfert, dont un incomplet. Préparer le journal avec identifiant de demande et identifiant de tentative.
- **Déroulé et contrôle** · À 35 min, faire nommer le propriétaire de chaque étape. À 75 min, montrer quelle validation autorise le rôle suivant et où reconnaître un effet déjà enregistré. À 105 min, observer le transfert nominal. Dans les 20 dernières minutes, retirer un champ puis répéter la même demande.
- **Résultat et preuve** · Graphe et contrat, un transfert accepté et un rejeté, un seul brouillon après répétition, diagnostic de la première transition fautive et rejeu.
- **Erreur et remédiation** · Un traitement expire alors que le résultat est inconnu. Faire interroger le registre par identifiant métier avant de relancer. Si le second rôle reçoit tout le contenu de la conversation, réduire le transfert aux champs requis et vérifier les droits.
- **Secours** · Deux participants jouent les rôles et le contrôleur exécute les vérifications locales. Cette preuve porte sur le contrat, le rejet et le rejeu. E3 exige un transfert observé entre deux rôles IA exécutés.

## J6 — Piloter un cycle de test

- **Prérequis** · Dossiers J2 à J5, statut des preuves, situation initiale datée, plan et rapport vierges. Tester avant l’atelier le bouton ou la commande d’arrêt dans l’environnement isolé.
- **Déroulé et contrôle** · À 25 min, vérifier source, période et unité, puis comparer deux options. À 45 min, observer la validation des responsables, de deux actions et d’une action bloquée. À 70 min, lire les résultats dans le journal. À 90 min, faire distinguer variation métier et activité de test. Les 15 dernières minutes verrouillent les paramètres de routine et la feuille de route.
- **Résultat et preuve** · Plan validé, deux opérations locales coordonnées, trace d’une action suspendue, rapport d’écart avec résultat réel mesuré ou inconnu, preuve de fonctionnement puis d’arrêt de la routine de test.
- **Erreur et remédiation** · Si un brouillon est compté comme demande qualifiée ou si un écart est donné comme cause, demander la source, la période et le dénominateur. Corriger le rapport et formuler une hypothèse à vérifier.
- **Secours** · Déclencher le cycle manuellement et montrer le blocage après arrêt. Documenter les limites de la répétition. Conserver F6 à N1 jusqu’à configuration et vérification d’une routine supervisée dans l’environnement de test.
