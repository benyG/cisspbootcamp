import type { Details } from "./types";

/**
 * Domain 5, "Allons dans les détails", second half.
 * Rooms: controle, mouvements, loge. A specimen's `code` is shown as it is.
 */

const NIST_53 = { name: "NIST SP 800-53, révision 5", url: "https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final" };
const NIST_AC = { name: "NIST IR 7316", url: "https://csrc.nist.gov/pubs/ir/7316/final" };
const NIST_ZT = { name: "NIST SP 800-207", url: "https://csrc.nist.gov/pubs/sp/800/207/final" };
const OWASP_AUTHZ = { name: "OWASP, Authorization", url: "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html" };

export const ACCESS_DETAILS_B: Record<string, Details> = {
  "moindre-privilege": {
    points: [
      { title: "Vérifier les droits effectifs", text: "Des droits directs, un groupe et un rôle peuvent se cumuler. Évaluez l’ensemble des permissions effectives et comparez-le aux actions nécessaires, puis retirez les droits qui n’ont plus de justification." },
      { title: "Droit accordé, droit utilisé", text: "On compare les droits donnés aux droits réellement exercés sur 90 jours. L’écart est souvent énorme, surtout dans le cloud. C’est cette mesure, et non l’intuition, qui permet de réduire avec peu de risque. Attention aux tâches annuelles, invisibles sur 90 jours." },
      { title: "Séparation statique ou dynamique", text: "Statique : une personne ne peut jamais détenir les deux rôles. Dynamique : elle peut avoir les deux, mais pas les exercer dans la même session ou sur le même dossier. La seconde convient aux petites équipes." },
      { title: "Double contrôle et connaissance partagée", text: "Double contrôle : deux personnes doivent agir ensemble. Connaissance partagée : chacune détient une partie du secret, inutile seule. La cérémonie d’une clé racine utilise les deux." },
      { title: "Le compte technique d’abord", text: "Une application qui se connecte à sa base en propriétaire transforme une injection SQL en perte totale. Un compte pour lire, un autre pour écrire, un troisième pour faire évoluer le schéma : la même faille devient un incident limité." },
    ],
    specimen: { title: "Le moindre privilège, écrit en SQL", lines: [
      { code: "CREATE ROLE comptable;", note: "On donne les droits à un rôle, jamais à une personne." },
      { code: "GRANT SELECT, INSERT ON factures TO comptable;", note: "Lire et ajouter. Ni modifier, ni supprimer : une facture s’annule par une autre écriture." },
      { code: "GRANT SELECT (id, nom) ON adherents TO comptable;", note: "Deux colonnes seulement. Le besoin d’en connaître descend jusqu’à la colonne." },
      { code: "REVOKE CREATE ON SCHEMA public FROM PUBLIC;", note: "Personne ne crée de table ici sans autorisation. C’est le réglage d’origine depuis PostgreSQL 15, à poser à la main avant." },
      { code: "GRANT comptable TO idriss;", note: "La personne reçoit le rôle. Une ligne à défaire le jour de son départ." },
    ] },
    further: [
      { ...NIST_53, why: "AC-6 (moindre privilège, avec ses variantes) et AC-5 (séparation des tâches)." },
      { ...OWASP_AUTHZ, why: "La mise en œuvre dans une application." },
      { name: "Saltzer et Schroeder, 1975", url: "https://web.mit.edu/Saltzer/www/publications/protection/", why: "L’article fondateur : huit principes toujours à l’examen." },
    ],
  },
  matrice: {
    points: [
      { title: "Revoir la ligne et la colonne", text: "Pour vérifier l’accès à un objet, lisez sa colonne. Pour vérifier les permissions d’une personne sur l’ensemble du système, lisez sa ligne. Les deux lectures répondent à des responsabilités distinctes." },
      { title: "Personne ne stocke la matrice entière", text: "Mille personnes et un million de fichiers font un milliard de cases, presque toutes vides. On range donc les colonnes (listes d’accès) ou les lignes (capacités). Ce choix décide de ce qui sera facile ensuite." },
      { title: "Révoquer : facile d’un côté, dur de l’autre", text: "Avec des listes, fermer un fichier à tous prend un instant ; retrouver tout ce qu’Awa peut ouvrir demande de lire chaque fichier. Avec des capacités, c’est l’inverse. D’où l’importance des outils d’inventaire des droits." },
      { title: "L’ordre d’évaluation compte", text: "Sous Windows, un refus explicite passe avant une autorisation, et une règle directe passe avant une règle héritée. Avec les listes POSIX, l’entrée la plus précise gagne, limitée par un masque. Mêmes lignes, résultats différents." },
      { title: "L’adjoint confus", text: "Un programme puissant agit pour un utilisateur qui l’est moins, et utilise ses propres droits par erreur : c’est le « confused deputy ». Une capacité l’évite, car elle porte ensemble l’objet et le droit de l’appelant." },
    ],
    specimen: { title: "Une liste d’accès POSIX (getfacl)", lines: [
      { code: "# owner: awa   # group: medical", note: "Le propriétaire et le groupe du dossier." },
      { code: "user::rwx", note: "Le propriétaire : lire, écrire, traverser." },
      { code: "user:idriss:rw-", note: "Une entrée nommée. C’est ce qui dépasse le simple rwx d’Unix." },
      { code: "group::r-x", note: "Le groupe propriétaire." },
      { code: "mask::r-x", note: "Le plafond des entrées nommées et des groupes. Idriss a rw-, mais n’obtient que r--." },
      { code: "other::---", note: "Tous les autres : rien. Le refus par défaut." },
    ] },
    further: [
      { ...NIST_AC, why: "Listes, capacités et modèles comparés, avec leurs limites." },
      { name: "Manuel Linux, acl(5)", url: "https://man7.org/linux/man-pages/man5/acl.5.html", why: "L’algorithme exact d’évaluation, masque compris." },
      { name: "Microsoft, listes de contrôle d’accès", url: "https://learn.microsoft.com/fr-fr/windows/win32/secauthz/access-control-lists", why: "DACL pour les droits, SACL pour les traces." },
    ],
  },
  dac: {
    points: [
      { title: "Fixer des limites de délégation", text: "Documentez les droits transmissibles et la façon dont le propriétaire peut annuler une délégation. Vérifiez que la perte ou le départ du propriétaire laisse une personne responsable de l’objet." },
      { title: "Le défaut de fond : le cheval de Troie", text: "Un programme lancé par Awa a tous les droits d’Awa. S’il est malveillant, il copie ses dossiers ailleurs et leur donne une liste d’accès plus ouverte. Aucune règle n’est violée. C’est la raison d’être du contrôle obligatoire." },
      { title: "Le propriétaire a un droit caché", text: "Sous Windows, le propriétaire peut modifier la liste d’accès même si elle ne lui donne rien. Prendre possession d’un objet revient donc à en prendre le contrôle : ce privilège se surveille." },
      { title: "Deux listes se superposent", text: "Un dossier partagé a des droits de partage et des droits NTFS. Par le réseau, c’est le plus restrictif des deux qui s’applique. Sur place, seuls les droits NTFS comptent." },
      { title: "Le lien de partage est du DAC", text: "« Toute personne disposant du lien » est une décision du propriétaire, sans limite ni suivi. Dans le cloud, l’organisation pose un cadre au-dessus : durée maximale, domaines permis, inventaire des liens." },
    ],
    specimen: { title: "Les droits d’un dossier Windows (icacls)", lines: [
      { code: "TAMARIN\\stagiaires:(DENY)(WD,AD)", note: "Un refus explicite d’écrire et d’ajouter. Il est rangé en tête : il passe avant les autorisations." },
      { code: "TAMARIN\\awa:(OI)(CI)(F)", note: "Contrôle total. OI et CI : les fichiers et les sous-dossiers en héritent." },
      { code: "TAMARIN\\idriss:(OI)(CI)(R)", note: "Lecture seule, ajoutée par Awa. Personne d’autre n’a eu à l’approuver." },
      { code: "Tout le monde:(RX)", note: "La ligne oubliée. « Tout le monde » comprend beaucoup plus de gens qu’on ne croit." },
      { code: "BUILTIN\\Administrateurs:(I)(F)", note: "I : hérité du dossier parent, pas posé ici." },
    ] },
    further: [
      { ...NIST_AC, why: "Le DAC et ses faiblesses, expliqués en quelques pages." },
      { name: "Microsoft, icacls", url: "https://learn.microsoft.com/fr-fr/windows-server/administration/windows-commands/icacls", why: "Lire et modifier ces droits en ligne de commande." },
    ],
  },
  mac: {
    points: [
      { title: "Vérifier les décisions liées aux étiquettes", text: "Testez les cas où le niveau ou la catégorie d’un objet ne correspond pas à l’habilitation. Vérifiez aussi que les acteurs ordinaires ne peuvent pas modifier les étiquettes qui les concernent." },
      { title: "Dominer une étiquette", text: "Une étiquette a un niveau et des catégories. Awa domine un document si son niveau est au moins égal et si elle possède toutes ses catégories. « Secret, {santé} » ne domine pas « Confidentiel, {finance} » : on ne peut pas les comparer. C’est un treillis." },
      { title: "Bell-LaPadula protège le secret", text: "Ne pas lire vers le haut (simple security), ne pas écrire vers le bas (star property). La seconde règle surprend : elle empêche un programme piégé de recopier du secret dans un fichier public." },
      { title: "Biba protège l’exactitude", text: "Tout s’inverse : ne pas lire vers le bas, ne pas écrire vers le haut. Une donnée fiable ne doit pas être salie par une source douteuse. À l’examen, demandez-vous d’abord : confidentialité ou intégrité ?" },
      { title: "On s’en sert tous les jours", text: "SELinux et AppArmor confinent les programmes de millions de serveurs et de téléphones. Un serveur web compromis, même en root, ne lit pas les fichiers dont le type ne lui est pas ouvert. C’est du MAC, sans habilitation militaire." },
    ],
    specimen: { title: "Une étiquette SELinux (ls -Z), puis une trace d’audit", lines: [
      { code: "system_u", note: "L’utilisateur SELinux, distinct du compte Linux." },
      { code: ":object_r", note: "Le rôle. Pour un fichier, toujours object_r." },
      { code: ":httpd_sys_content_t", note: "Le type : le cœur du système. Le serveur web peut lire ce type, et pas celui des mots de passe." },
      { code: ":s0", note: "Le niveau. Les fichiers d’un conteneur ont un autre type et deux catégories, comme s0:c12,c40 : un autre conteneur ne peut pas les ouvrir." },
      { code: "avc: denied { read } … tclass=file", note: "La trace d’une demande que la règle n’autorise pas. On corrige l’étiquette ou la règle, on ne coupe pas SELinux." },
    ] },
    further: [
      { ...NIST_AC, why: "MAC, Bell-LaPadula et Biba replacés dans l’ensemble." },
      { name: "Red Hat, utiliser SELinux", url: "https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/using_selinux/index", why: "La pratique : types, étiquettes, diagnostic." },
      { name: "NIST, glossaire : MAC", url: "https://csrc.nist.gov/glossary/term/mandatory_access_control", why: "Les définitions officielles, avec leurs sources." },
    ],
  },
  rbac: {
    points: [
      { title: "Séparer définition et attribution des rôles", text: "Un responsable définit le contenu du rôle et une autre décision associe ce rôle à une personne. Gardez une preuve de ces deux opérations pour savoir si un excès vient du rôle ou de son attribution." },
      { title: "Un groupe n’est pas un rôle", text: "Un groupe réunit des personnes. Un rôle réunit des permissions, et une permission est une opération sur un objet. En pratique, on construit souvent un rôle avec un groupe. La confusion commence quand un groupe sert à dix usages." },
      { title: "Quatre composants dans la norme", text: "RBAC de base ; RBAC hiérarchique, où un rôle hérite d’un autre ; séparation statique des tâches ; séparation dynamique. La norme ANSI INCITS 359 les définit. L’examen aime la différence entre les deux dernières." },
      { title: "Descendre du métier, remonter des droits", text: "Par le haut : on part des fiches de poste. Par le bas (role mining) : on cherche des motifs dans les droits existants, au risque de figer de vieilles erreurs. On fait les deux, puis le métier tranche." },
      { title: "Quand les rôles explosent", text: "« Comptable-Nord-Lecture-Trimestre » : le rôle essaie de décrire un contexte. C’est le signe qu’il faut sortir la région ou la période du nom, et les traiter comme des attributs. RBAC pour le métier, ABAC pour le contexte." },
    ],
    specimen: { title: "Un rôle Kubernetes", lines: [
      { code: "kind: Role", note: "Un rôle limité à un espace. Un ClusterRole se définit pour tout le système, et c’est le ClusterRoleBinding qui l’ouvre partout : à réserver." },
      { code: "metadata: { name: lecteur-journaux, namespace: paie }", note: "Le nom dit le travail, l’espace dit où." },
      { code: "apiGroups: [\"\"], resources: [\"pods\", \"pods/log\"]", note: "Les objets, dans le groupe d’API de base (« \"\" »). Pas « * », qui donnerait aussi les secrets." },
      { code: "verbs: [\"get\", \"list\"]", note: "Les opérations. Lire, sans créer ni supprimer." },
      { code: "kind: RoleBinding → subjects: [equipe-support]", note: "Le lien entre le rôle et l’équipe, dans un objet à part. On retire le lien sans toucher au rôle." },
    ] },
    further: [
      { name: "NIST, projet RBAC", url: "https://csrc.nist.gov/projects/role-based-access-control", why: "L’histoire, le modèle et la norme, par leurs auteurs." },
      { name: "Kubernetes, RBAC", url: "https://kubernetes.io/docs/reference/access-authn-authz/rbac/", why: "Un RBAC complet, que l’on peut essayer chez soi." },
      { ...OWASP_AUTHZ, why: "Quand préférer les attributs aux rôles." },
    ],
  },
  rubac: {
    points: [
      { title: "Contrôler les priorités entre règles", text: "Deux règles peuvent correspondre à la même demande. Écrivez la priorité ou la règle par défaut, puis testez le cas de chevauchement pour rendre le résultat prévisible." },
      { title: "La première règle qui correspond gagne", text: "Beaucoup de pare-feu lisent de haut en bas et s’arrêtent à la première correspondance. Une règle large placée trop haut rend muettes toutes celles du dessous. On parle de règles masquées (shadowed)." },
      { title: "La dernière ligne : tout le reste est fermé", text: "Le refus implicite existe souvent sans être visible. On l’écrit quand même, avec une trace : c’est elle qui montre ce qui a été tenté." },
      { title: "Avec ou sans mémoire", text: "Un filtre sans état juge chaque paquet seul : il faut ouvrir l’aller et le retour. Un filtre à états retient les connexions et laisse revenir la réponse. Moins de règles, moins de trous, mais une table que l’on peut saturer." },
      { title: "Une règle a une vie", text: "Un propriétaire, une raison, une date de fin. Sans cela, personne n’ose supprimer. Une revue utile commence par les règles que rien n’a utilisées depuis un an." },
    ],
    specimen: { title: "Un petit pare-feu (nftables)", lines: [
      { code: "type filter hook input priority 0; policy drop;", note: "Ce qui entre dans la machine. Par défaut, on jette." },
      { code: "iif lo accept", note: "La machine se parle à elle-même. Sans cette ligne, des services locaux s’arrêtent." },
      { code: "ct state established,related accept", note: "La suite d’une connexion déjà acceptée, ouverte par nous ou par un visiteur. C’est la mémoire du filtre." },
      { code: "ct state invalid drop", note: "Un paquet qui ne correspond à rien de connu." },
      { code: "tcp dport 443 accept", note: "Le site web, pour tout le monde. La règle ne regarde pas qui." },
      { code: "ip saddr 10.9.0.0/24 tcp dport 22 accept", note: "L’administration, depuis un seul réseau. Une règle sur le lieu, pas sur la personne." },
      { code: "log prefix \"non prévu : \" counter", note: "On note et on compte le reste, avant que la politique le jette." },
    ] },
    further: [
      { name: "NIST SP 800-41, révision 1", url: "https://csrc.nist.gov/pubs/sp/800/41/r1/final", why: "Choisir, écrire et tenir une politique de pare-feu." },
      { name: "nftables, manuel", url: "https://www.netfilter.org/projects/nftables/manpage.html", why: "Chaque mot de ces règles, expliqué par ses auteurs." },
    ],
  },
  abac: {
    points: [
      { title: "Vérifier la fraîcheur des attributs", text: "La politique dépend de ses données d’entrée. Vérifiez la source de chaque attribut, le délai de mise à jour et le comportement retenu si un attribut requis est absent." },
      { title: "Quatre points dans l’architecture", text: "PAP : où l’on écrit la politique. PDP : où l’on décide. PEP : où l’on applique. PIP : où l’on va chercher les attributs manquants, comme l’annuaire ou l’inventaire des appareils. Le PIP est l’oublié des révisions." },
      { title: "Quand deux règles se contredisent", text: "Il faut un algorithme de combinaison : le refus l’emporte, l’autorisation l’emporte, ou la première règle applicable. « Deny overrides » est le choix prudent. Sans ce choix écrit, le résultat dépend de l’ordre des fichiers." },
      { title: "La qualité de l’attribut fait la sécurité", text: "Qui l’a écrit, quand, et peut-on le falsifier ? Un attribut que l’utilisateur modifie dans son profil ne doit rien ouvrir. Un attribut absent vaut un refus, jamais une valeur supposée." },
      { title: "La question difficile de l’auditeur", text: "« Qui peut lire ce dossier ? » En RBAC, on liste. En ABAC, la réponse dépend de l’heure et du lieu : on ne peut que simuler. On garde donc des tests automatiques, avec des cas qui doivent passer et d’autres qui doivent échouer." },
    ],
    specimen: { title: "Une politique, dans le langage Rego", lines: [
      { code: "default allow := false", note: "Le refus par défaut. Une règle qui échoue ou un attribut absent ramène ici." },
      { code: "allow if {", note: "Toutes les lignes qui suivent doivent être vraies : c’est un ET." },
      { code: "  input.subject.job == \"medecin-conseil\"", note: "Attribut de la personne." },
      { code: "  input.subject.region == input.object.region", note: "Une comparaison entre deux attributs. Une seule règle pour toutes les régions, là où RBAC demanderait un rôle par région." },
      { code: "  input.action == \"read\"", note: "Attribut de l’action." },
      { code: "  input.context.device_managed == true }", note: "Attribut du contexte. À fournir par l’inventaire, pas par le navigateur." },
    ] },
    further: [
      { name: "NIST SP 800-162", url: "https://csrc.nist.gov/pubs/sp/800/162/upd2/final", why: "La définition de référence de l’ABAC." },
      { name: "OASIS, XACML 3.0", url: "https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html", why: "PAP, PDP, PEP, PIP et les algorithmes de combinaison." },
      { name: "Open Policy Agent", url: "https://www.openpolicyagent.org/docs/policy-language", why: "Le langage de l’exemple, avec un bac à sable en ligne." },
    ],
  },
  radac: {
    points: [
      { title: "Rendre la décision de risque explicable", text: "Conservez les signaux qui ont influencé la décision et les règles qui ont été appliquées. Cela aide à examiner un refus injustifié et à vérifier que des demandes comparables sont traitées de façon cohérente." },
      { title: "Un score, puis des seuils", text: "Lieu, appareil, heure, rareté du geste, sensibilité de la donnée : chaque signal pèse. Sous un seuil on ouvre, entre deux on demande une preuve, au-dessus on ferme. Les seuils sont une décision de direction, pas un réglage d’éditeur." },
      { title: "Critères ou score, isolé ou en contexte", text: "Le NIST distingue deux axes. Une décision par critères exige une liste de conditions ; par score, elle additionne. Une décision isolée oublie le passé ; en contexte, elle compare aux habitudes de la personne." },
      { title: "La décision continue après l’entrée", text: "Le risque peut monter pendant la session : l’appareil devient non conforme, le compte apparaît dans une fuite. L’évaluation continue permet alors de couper ou de redemander une preuve sans attendre." },
      { title: "Le modèle peut se tromper", text: "Trop de demandes inutiles, et les gens acceptent tout. Un signal faussé, et l’on bloque une urgence médicale. Prévoyez une voie d’exception tracée, et mesurez les faux positifs comme pour la biométrie." },
    ],
    specimen: { title: "« Il me faut une preuve plus forte » (RFC 9470)", lines: [
      { code: "HTTP/1.1 401 Unauthorized", note: "L’API ne ferme pas la porte. Elle dit que la preuve ne suffit pas." },
      { code: "WWW-Authenticate: Bearer", note: "Le jeton est valable, mais la connexion qui l’a produit est trop faible ou trop ancienne pour cette action." },
      { code: "  error=\"insufficient_user_authentication\",", note: "Le code d’erreur normalisé : l’application sait quoi faire." },
      { code: "  acr_values=\"phishing-resistant\",", note: "Le niveau demandé pour continuer." },
      { code: "  max_age=\"300\"", note: "Et une preuve de moins de cinq minutes." },
    ] },
    further: [
      { ...NIST_ZT, why: "L’algorithme de confiance, à la section 3.3." },
      { name: "RFC 9470", url: "https://www.rfc-editor.org/rfc/rfc9470", why: "La demande de preuve supplémentaire, normalisée." },
      { name: "NIST, glossaire : RAdAC", url: "https://csrc.nist.gov/glossary/term/risk_adaptive_adaptable_access_control", why: "Les définitions officielles, avec leurs sources." },
    ],
  },
  "pdp-pep": {
    points: [
      { title: "Prévoir un calcul de décision indisponible", text: "Définissez la réaction du point d’application si le service de décision cesse de répondre. Vérifiez les accès qui doivent être refusés, la validité d’un éventuel cache et le signal attendu pour l’astreinte." },
      { title: "Deux plans séparés", text: "Le plan de contrôle décide : moteur de politique et administrateur de politique. Le plan de données transporte. Tant que la décision n’est pas prise, aucun paquet de données ne passe. Un utilisateur ne parle jamais directement au moteur." },
      { title: "Le moniteur de référence, cinquante ans plus tôt", text: "Trois exigences : toujours appelé, impossible à modifier, assez petit pour être vérifié. Le noyau de sécurité (security kernel) en est la réalisation. Dans une architecture zéro confiance, le PDP et le PEP doivent les satisfaire ensemble." },
      { title: "Si le PDP ne répond plus", text: "Fermer protège les données et arrête le travail. Ouvrir fait l’inverse. On garde souvent les dernières décisions en mémoire pour quelques minutes : un compromis à écrire, avec la durée pendant laquelle un droit retiré survit." },
      { title: "La zone implicite, à réduire", text: "Après le PEP, tout ce que l’on atteint sans nouveau contrôle est une zone de confiance implicite. Un pare-feu à l’entrée du réseau en crée une immense. Un PEP devant chaque service la ramène à ce service." },
    ],
    specimen: { title: "La question de la porte au bureau des règles", lines: [
      { code: "\"subject\": { \"type\": \"user\", \"id\": \"awa\" }", note: "Qui demande. Ce peut être un programme." },
      { code: "\"action\": { \"name\": \"can_read\" }", note: "Pour faire quoi." },
      { code: "\"resource\": { \"type\": \"dossier\", \"id\": \"4821\" }", note: "Sur quel objet précis." },
      { code: "\"context\": { \"device\": \"managed\" }", note: "Dans quelles conditions." },
      { code: "→ { \"decision\": true }", note: "La réponse du PDP. Le PEP applique, sans interpréter. Ce format vient de la norme AuthZEN." },
    ] },
    further: [
      { ...NIST_ZT, why: "Le texte de référence : PE, PA, PEP et modèles de déploiement." },
      { name: "NIST SP 1800-35", url: "https://csrc.nist.gov/pubs/sp/1800/35/final", why: "Des architectures zéro confiance réellement construites." },
      { name: "OpenID, AuthZEN", url: "https://openid.net/wg/authzen/", why: "Le langage commun entre PEP et PDP." },
    ],
  },
  "cycle-de-vie": {
    points: [
      { title: "Synchroniser les changements avec la source de référence", text: "Reliez l’état du compte au registre fiable du personnel et des prestataires. Vérifiez ensuite que les changements se répercutent dans les applications raccordées." },
      { title: "Une source qui fait foi", text: "Le logiciel des ressources humaines dit qui travaille ici. L’annuaire en découle, et les applications suivent. Sans cette source unique, chaque administrateur tient sa liste, et les départs s’y perdent. Les prestataires ont besoin de leur propre source." },
      { title: "Désactiver, puis supprimer", text: "Supprimer un compte efface son identifiant technique. Le recréer sous le même nom en produit un autre : les anciens droits ne reviennent pas, et des fichiers chiffrés peuvent devenir illisibles. D’où un délai, fixé par la politique de conservation." },
      { title: "Fermer le compte ne suffit pas", text: "Il reste les sessions ouvertes, les jetons de renouvellement, les clés d’API, les clés SSH, les mots de passe partagés que la personne connaissait et l’appareil lui-même. La liste de sortie les nomme un par un." },
      { title: "Chercher les orphelins", text: "On rapproche chaque nuit les comptes des applications et la liste des ressources humaines. Un compte sans personne est un orphelin. On mesure aussi le temps entre le départ et la coupure : c’est l’indicateur que demande un auditeur." },
    ],
    specimen: { title: "Un départ, minute par minute", lines: [
      { code: "10:00 rh.employee.terminated id=8f14", note: "L’événement part des ressources humaines, pas d’un courriel." },
      { code: "10:00 directory.disable subject=8f14", note: "Plus aucune nouvelle connexion." },
      { code: "10:01 sessions.revoke subject=8f14 count=3", note: "Les sessions ouvertes tombent. C’est l’étape la plus oubliée." },
      { code: "10:01 tokens.revoke, ssh_keys.remove", note: "Tout ce qui permet d’entrer sans passer par l’accueil." },
      { code: "10:02 shared_secrets.rotate vaults=2", note: "Les secrets partagés que la personne connaissait sont renouvelés." },
      { code: "J+90 directory.delete subject=8f14", note: "La suppression, après le délai. Le journal, lui, reste." },
    ] },
    further: [
      { ...NIST_53, why: "AC-2 (gestion des comptes) et PS-4 (fin de contrat)." },
      { name: "RFC 7644, SCIM", url: "https://www.rfc-editor.org/rfc/rfc7644", why: "Propager une arrivée ou un départ à toutes les applications." },
      { name: "CISA, atténuer la menace interne", url: "https://www.cisa.gov/topics/physical-security/insider-threat-mitigation", why: "Le contexte humain d’un départ conflictuel." },
    ],
  },
  "revue-acces": {
    points: [
      { title: "Vérifier l’exécution des retraits", text: "Une revue terminée doit relier les décisions aux changements effectués. Rejouez une consultation de l’annuaire ou de l’application pour confirmer que les permissions contestées ont disparu." },
      { title: "Regarder le droit effectif", text: "Un groupe dans un groupe dans un groupe : la liste montre « Bureau-Nord », le droit réel est « administrateur ». L’extraction doit développer les groupes imbriqués et les héritages. Sinon, on valide un nom." },
      { title: "Le tampon automatique", text: "Trois cents lignes, un vendredi soir : tout est approuvé. On évite cela avec peu de lignes, une description claire, la date du dernier usage, et une proposition par défaut de retrait pour ce qui dort depuis 90 jours." },
      { title: "Le calendrier et l’événement", text: "La revue périodique couvre tout, à un rythme fixé par le risque : par exemple chaque trimestre pour les privilèges, chaque année pour le reste. La revue déclenchée répond à un fait : mutation, incident, droit inhabituel." },
      { title: "Prouver que le retrait a eu lieu", text: "L’auditeur ne s’arrête pas à l’existence de la revue : il prend dix retraits et vérifie dans le système. On garde donc l’extraction d’origine, la décision, la date et une seconde extraction après correction." },
    ],
    specimen: { title: "Une ligne de revue qui aide à décider", lines: [
      { code: "compte: idriss   poste: comptable", note: "La personne et son poste d’aujourd’hui, selon les ressources humaines." },
      { code: "droit: valider-commandes (via groupe Achats-Nord)", note: "Le droit effectif et son chemin. Sans le chemin, on ne sait pas quoi retirer." },
      { code: "accordé: 2023-04-11 par l’ancien responsable", note: "Une origine que plus personne ne défend : bon signal." },
      { code: "dernier usage: il y a 412 jours", note: "La donnée la plus utile de la ligne." },
      { code: "conflit: valider-commandes + payer-factures", note: "La règle de séparation des tâches, vérifiée par la machine." },
      { code: "proposition: retirer   décision: ____", note: "La machine propose, le responsable métier décide et signe." },
    ] },
    further: [
      { ...NIST_53, why: "AC-2 (j) : la revue des comptes. AC-6 (7) : la revue des privilèges." },
      { name: "NIST SP 800-53A, révision 5", url: "https://csrc.nist.gov/pubs/sp/800/53/a/r5/final", why: "Comment un évaluateur vérifie ce contrôle." },
    ],
  },
  "roles-transition": {
    points: [
      { title: "Prévoir la durée des chevauchements", text: "Si deux rôles doivent coexister pendant une transition, établissez une date de fin et une approbation explicite. Vérifiez les incompatibilités de tâches avant d’autoriser ce cumul." },
      { title: "La matrice des incompatibilités", text: "On croise les fonctions sensibles deux à deux : créer un fournisseur, payer, rapprocher les comptes. Chaque croisement interdit devient une règle vérifiée au moment de donner le rôle, pas un an après." },
      { title: "Quand on ne peut pas séparer", text: "Dans une équipe de deux, la séparation est impossible. On compense : revue des opérations par un tiers, plafond de montant, rotation, congés obligatoires. L’exception est écrite, acceptée par le propriétaire du risque, et datée." },
      { title: "Le recouvrement borné", text: "Un passage de relais demande parfois deux rôles à la fois. On le donne avec une date de fin portée par le système, jamais par la mémoire de quelqu’un." },
      { title: "Un rôle a un propriétaire", text: "Il décide qui le reçoit et relit son contenu. Sans lui, chacun ajoute un droit « juste pour cette fois » et le rôle grossit. L’accumulation frappe les rôles autant que les personnes." },
    ],
    specimen: { title: "Un rôle bien décrit", lines: [
      { code: "role: comptable-fournisseurs", note: "Un travail, pas une personne ni un service." },
      { code: "owner: direction-financiere", note: "Celui qui approuve l’entrée et relit le contenu." },
      { code: "permissions: [facture.read, facture.create]", note: "Des opérations sur des objets. Rien qui se termine par « * »." },
      { code: "excludes: [acheteur, validateur-paiement]", note: "La séparation des tâches, écrite là où elle sera appliquée." },
      { code: "max_overlap: 10d", note: "Le recouvrement permis lors d’une mutation, avec une fin automatique. Jamais avec un rôle de la liste « excludes »." },
      { code: "review_every: 6 months", note: "Le rôle se relit, comme les comptes." },
    ] },
    further: [
      { name: "NIST, projet RBAC", url: "https://csrc.nist.gov/projects/role-based-access-control", why: "La conception des rôles et ses contraintes." },
      { ...NIST_53, why: "AC-5 (séparation des tâches) et PS-5 (mutation)." },
    ],
  },
  elevation: {
    points: [
      { title: "Lier l’approbation à l’intervention", text: "Précisez le système, la justification et la durée de l’administration demandée. Les journaux doivent permettre de retrouver la session et les actions correspondant à cette demande." },
      { title: "Verticale ou horizontale", text: "Verticale : un utilisateur devient administrateur. Horizontale : il accède aux données d’un autre, au même niveau, en changeant un numéro dans une adresse. La seconde ne déclenche aucune alerte de privilège, et elle est très fréquente." },
      { title: "Un poste réservé à l’administration", text: "Le compte puissant ne sert jamais sur le poste qui lit les courriels. La CISA recommande un poste d’administration dédié, relié à une zone de gestion dédiée. Dans un domaine Windows, on sépare trois niveaux : contrôleurs, serveurs, postes. Un compte d’un niveau n’ouvre jamais de session sur une machine d’un niveau plus bas." },
      { title: "sudo se règle finement", text: "Autoriser un éditeur de texte en root, c’est autoriser un terminal root : on en sort par une commande. On nomme des commandes précises, sans caractère générique, et l’on journalise vers une autre machine." },
      { title: "Le compte d’urgence", text: "Quand tout tombe, il faut une entrée qui ne dépend de rien. Deux comptes, des secrets longs sous enveloppe, une alerte à chaque usage, un essai au moins tous les trois mois. Un compte d’urgence jamais testé est une hypothèse." },
      { title: "Les groupes d’administrateurs", text: "Un seul nom ajouté à un groupe comme Domain Admins, et tout un parc s’ouvre. On garde ces groupes presque vides, avec un propriétaire. On relit la liste chaque mois, groupes imbriqués compris : un groupe peut en contenir un autre, et cacher des noms. Tout ajout déclenche une alerte, car un intrus s’y inscrit volontiers pour rester." },
    ],
    specimen: { title: "Une ligne de sudoers", lines: [
      { code: "%ops", note: "Qui : le groupe « ops ». Le signe % désigne un groupe." },
      { code: "web01,web02", note: "Sur quelles machines." },
      { code: "= (root)", note: "Au nom de qui la commande s’exécute." },
      { code: "/usr/bin/systemctl restart nginx", note: "Une commande exacte, chemin complet et arguments compris. Rien d’autre ne passe." },
      { code: "Defaults log_output, timestamp_timeout=5", note: "Ce que la commande affiche est enregistré. La preuve est redemandée après cinq minutes." },
      { code: "paul : COMMAND=/usr/bin/systemctl restart nginx", note: "La trace : Paul, et non « root ». C’est l’imputabilité que perd un compte root partagé." },
    ] },
    further: [
      { name: "CISA, durcir une infrastructure de communication", url: "https://www.cisa.gov/resources-tools/resources/enhanced-visibility-and-hardening-guidance-communications-infrastructure", why: "Postes, réseau et comptes d’administration : les réglages conseillés." },
      { name: "Microsoft, accès privilégié", url: "https://learn.microsoft.com/fr-fr/security/privileged-access-workstations/privileged-access-access-model", why: "Le modèle par niveaux, version actuelle." },
      { name: "MITRE ATT&CK, élévation", url: "https://attack.mitre.org/tactics/TA0004/", why: "Les techniques observées. Les parades sont sur la page de chacune." },
    ],
  },
  "juste-a-temps": {
    points: [
      { title: "Vérifier la fin de la fenêtre autorisée", text: "Testez que l’accès expire même si la personne oublie de fermer sa session. Si des opérations restent en cours, documentez leur traitement et la manière de révoquer l’accès en urgence." },
      { title: "Trois mécanismes sous un même nom", text: "Élévation : le compte existe, il gagne un rôle pour une heure. Compte éphémère : il est créé pour la tâche puis détruit. Accès par certificat : rien n’est créé, un certificat court ouvre la porte. On choisit selon le système visé." },
      { title: "À ne pas confondre avec le « JIT provisioning »", text: "En fédération, l’expression désigne la création du compte à la première connexion. Elle règle l’arrivée, et le compte reste ensuite. Même sigle, idée presque opposée : lisez le contexte de la question." },
      { title: "L’approbation automatique se mérite", text: "Un ticket d’incident ouvert, une astreinte en cours, un appareil conforme : la règle peut accepter seule. L’humain garde les demandes rares. S’il approuve cinquante fois par jour, il n’approuve plus rien." },
      { title: "Le nouveau point sensible", text: "Le système qui distribue les droits peut tous les donner. Il se protège comme un contrôleur de domaine. Et l’on prévoit le jour où il ne répond pas : un accès de secours, connu, tracé et testé." },
    ],
    specimen: { title: "Un certificat SSH valable une heure", lines: [
      { code: "ssh-keygen -s ca_ops", note: "L’autorité signe. Sa clé est au coffre, et jamais sur un poste." },
      { code: "-I \"paul INC-4821\"", note: "L’identité écrite dans les journaux du serveur, avec le numéro d’incident." },
      { code: "-n web-restart", note: "Le compte ouvert sur le serveur (principal), pas « root »." },
      { code: "-V +1h", note: "Valable une heure pour se connecter. Une session déjà ouverte, elle, continue : on limite aussi sa durée." },
      { code: "-O source-address=10.9.0.0/24", note: "Utilisable seulement depuis le réseau d’administration." },
      { code: "id_paul.pub", note: "La clé publique de Paul. Le serveur, lui, ne connaît que l’autorité." },
    ] },
    further: [
      { name: "Microsoft, Privileged Identity Management", url: "https://learn.microsoft.com/fr-fr/entra/id-governance/privileged-identity-management/pim-configure", why: "L’élévation temporaire dans un produit courant." },
      { name: "OpenSSH, ssh-keygen", url: "https://man.openbsd.org/ssh-keygen", why: "La section sur les certificats explique chaque option." },
      { ...NIST_ZT, why: "Accorder par session, au plus juste." },
    ],
  },
  "comptes-service": {
    points: [
      { title: "Repérer et retirer les identités inutilisées", text: "Rapprochez la liste des comptes et l’inventaire des services qui les utilisent. Vérifiez les dépendances avant retrait, puis supprimez aussi les secrets et permissions associés." },
      { title: "Laisser le système tenir le secret", text: "Un compte de service géré (gMSA) a un mot de passe de 240 octets, changé tous les 30 jours par défaut, que personne n’a à connaître. Seules les machines autorisées peuvent le lire. Le Kerberoasting perd alors tout intérêt." },
      { title: "Mieux qu’un secret : pas de secret", text: "Dans le cloud, la plateforme peut attester l’identité d’une charge de travail et lui remettre un jeton court. La fédération d’identités de charge étend l’idée d’un fournisseur à l’autre. SPIFFE en fait une norme ouverte." },
      { title: "Le secret numéro zéro", text: "Pour ouvrir un coffre, un programme doit prouver qui il est. S’il lui faut un mot de passe pour cela, on a déplacé le problème. On s’appuie donc sur ce que la plateforme atteste : la machine, le conteneur, le compte d’exécution." },
      { title: "Interdire ce qu’une machine ne fait jamais", text: "Pas de session interactive, pas de bureau à distance, des adresses connues, des horaires réguliers. Chaque interdiction est aussi une alarme : si ce compte ouvre un bureau à distance, ce n’est pas lui." },
    ],
    specimen: { title: "Le jeton d’un programme dans Kubernetes", lines: [
      { code: "\"iss\": \"https://k8s.tamarin.example\"", note: "Le système qui atteste. Un coffre ou un cloud peut choisir de lui faire confiance." },
      { code: "\"sub\": \"system:serviceaccount:paie:sauvegarde\"", note: "Le programme « sauvegarde », dans l’espace « paie ». Une identité, sans mot de passe." },
      { code: "\"aud\": [\"coffre\"]", note: "Utilisable auprès du coffre seulement. Volé, il n’ouvre rien d’autre." },
      { code: "\"exp\": iat + 3600", note: "Une heure. La plateforme le renouvelle toute seule." },
      { code: "\"kubernetes.io\": { \"pod\": { \"name\": … } }", note: "Lié à une instance précise. Quand elle disparaît, Kubernetes n’accepte plus le jeton. Un coffre doit l’interroger pour le savoir, sinon le jeton passe jusqu’à l’échéance." },
    ] },
    further: [
      { name: "Microsoft, comptes de service gérés de groupe", url: "https://learn.microsoft.com/fr-fr/windows-server/identity/ad-ds/manage/group-managed-service-accounts/group-managed-service-accounts/group-managed-service-accounts-overview", why: "Le fonctionnement et les limites des gMSA." },
      { name: "OWASP, Non-Human Identities Top 10", url: "https://owasp.org/www-project-non-human-identities-top-10/", why: "Les dix principaux risques liés à ces identités." },
      { name: "SPIFFE", url: "https://spiffe.io/docs/latest/spiffe-about/overview/", why: "Donner une identité à un programme, sans secret à garder." },
    ],
  },
  "acces-locaux": {
    points: [
      { title: "Comparer contrôle d’accès et évacuation", text: "Une zone sensible doit journaliser les passages prévus. Vérifiez aussi que les occupants peuvent évacuer dans les conditions prescrites et que la procédure d’urgence est testée." },
      { title: "Libérer ou bloquer quand le courant manque", text: "Fail-safe : la serrure s’ouvre sans courant. Fail-secure : elle reste verrouillée. On choisit porte par porte, et la sortie doit toujours rester possible de l’intérieur. Le code de sécurité incendie passe avant votre politique. Ce sens vaut pour une porte : pour un système numérique, fail-safe veut dire fermé." },
      { title: "Tous les badges ne se valent pas", text: "Un badge ancien à 125 kHz envoie un numéro fixe, que l’on copie en quelques secondes. Un badge récent répond à un défi avec une clé AES. Entre le lecteur et le contrôleur, le câble compte aussi : OSDP peut être chiffré, Wiegand ne l’est pas." },
      { title: "L’anti-retour (anti-passback)", text: "Le système refuse une deuxième entrée sans sortie entre les deux : un badge prêté se voit tout de suite. Rapproché des connexions, il révèle une incohérence : une session ouverte sur place par quelqu’un qui n’est pas entré." },
      { title: "Des couches, avec un temps", text: "Une barrière vaut le temps qu’elle fait perdre. La règle : le délai de résistance doit dépasser le délai de détection plus celui d’intervention. Sans détection, la meilleure porte finit par céder." },
    ],
    specimen: { title: "Le journal des portes raconte une histoire", lines: [
      { code: "08:58:12 P01 badge=4417 sena ENTREE ok", note: "Une entrée normale à l’accueil." },
      { code: "08:58:19 P01 porte ouverte 9 s", note: "Trop long pour une personne. Un capteur de durée est la détection la plus simple du suiveur." },
      { code: "09:40:03 P07 badge=4417 sena SERVEURS non", note: "Pas de droit sur cette salle. Une curiosité, ou un badge qui n’est plus dans les bonnes mains." },
      { code: "11:15:44 P01 badge=4417 sena ENTREE anti-retour", note: "Pour le système, elle est déjà dedans. Badge copié, prêté, ou sortie sans badger : il faut vérifier." },
      { code: "11:16 rapprochement vidéo P01", note: "La caméra ne bloque rien, mais elle tranche." },
    ] },
    further: [
      { ...NIST_53, why: "La famille PE : accès physique, visiteurs, évacuation." },
      { name: "NIST SP 800-116 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/116/r1/final", why: "Choisir le bon contrôle de badge selon la zone, dans les bâtiments fédéraux." },
      { name: "LibOSDP, le protocole", url: "https://doc.osdp.dev/protocol/introduction", why: "La liaison entre lecteur et contrôleur, expliquée par une mise en œuvre libre." },
    ],
  },
  "gestion-secrets": {
    points: [
      { title: "Confirmer l’usage du secret renouvelé", text: "Après la rotation, vérifiez que les services utilisent le nouveau secret et que les anciens accès sont révoqués. Testez aussi la récupération du service lorsque le coffre est indisponible." },
      { title: "Une clé pour chiffrer les clés", text: "Chaque secret est chiffré par une clé de données, elle-même chiffrée par une clé maîtresse. C’est le chiffrement d’enveloppe. Renouveler la maîtresse n’oblige pas à tout rechiffrer. On la garde de préférence dans un module matériel (HSM)." },
      { title: "Ouvrir le coffre à plusieurs", text: "La clé d’ouverture peut être découpée en cinq parts, dont trois suffisent : c’est le partage de Shamir. Aucun administrateur ne peut ouvrir seul, et l’absence de deux personnes ne bloque pas l’entreprise." },
      { title: "Le secret créé à la demande", text: "Plutôt que de prêter un mot de passe, le coffre en crée un pour cette demande, avec une durée. À la fin, il supprime le compte. Une fuite a alors une heure de vie, et l’on sait à qui le secret avait été remis." },
      { title: "Renouveler sans coupure", text: "On garde deux secrets valables : on crée le nouveau, on fait basculer les programmes, on retire l’ancien. Et l’on cherche en continu les secrets oubliés dans les dépôts de code : effacer la ligne ne suffit pas, l’historique la garde." },
    ],
    specimen: { title: "Un secret créé à la demande", lines: [
      { code: "GET /v1/database/creds/lecture-paie", note: "Le programme demande un accès, pas un mot de passe existant." },
      { code: "\"username\": \"v-sauvegarde-8Kq2\"", note: "Un compte créé à l’instant. Son nom dit qui l’a demandé." },
      { code: "\"password\": \"…\"", note: "Aléatoire et unique. Personne ne le reverra." },
      { code: "\"lease_duration\": 3600", note: "Une heure. Le programme peut renouveler le bail, jusqu’à une durée maximale fixée d’avance." },
      { code: "\"lease_id\": \"database/creds/…/f3a9\"", note: "Le numéro du bail. En cas d’incident, on révoque ce secret, ou tous ceux du même chemin." },
    ] },
    further: [
      { name: "OWASP, Secrets Management", url: "https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html", why: "Le tour complet : création, rotation, détection des fuites." },
      { name: "NIST SP 800-57, partie 1", url: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final", why: "La vie d’une clé, de sa création à sa destruction." },
      { name: "HashiCorp Vault, secrets de base de données", url: "https://developer.hashicorp.com/vault/docs/secrets/databases", why: "Le mécanisme de l’exemple, dans un outil répandu." },
    ],
  },
  "attaques-identite": {
    points: [
      { title: "Relier les signaux aux décisions d’accès", text: "Rapprochez les alertes de connexion, les changements de facteurs et l’état du compte. Pour un événement confirmé, prévoyez qui peut révoquer les sessions et vérifier la récupération." },
      { title: "Voir la pulvérisation", text: "Par compte, rien. Il faut compter les comptes distincts en échec, par adresse source et par tranche d’une heure. Un attaquant patient change d’adresse : on regarde alors le taux d’échec global et les noms qui n’existent pas." },
      { title: "Le relais en temps réel", text: "Un faux site intermédiaire transmet tout et garde le cookie de session : c’est l’attaque de l’adversaire au milieu (AiTM). Elle passe les codes, les notifications et même la saisie d’un nombre. Seule une preuve liée au site ou au canal l’arrête, comme une clé d’accès." },
      { title: "Où dorment les secrets sous Windows", text: "Le processus LSASS garde des empreintes et des tickets en mémoire. Credential Guard isole par virtualisation les empreintes NTLM et les TGT, mais pas les tickets de service. Le groupe Protected Users interdit NTLM et le chiffrement RC4 à ses membres. LAPS donne à chaque poste un mot de passe d’administrateur local différent." },
      { title: "Golden, silver : deux clés, deux portées", text: "Golden ticket : la clé krbtgt, donc tout le domaine. Silver ticket : la clé d’un seul service, donc ce service, mais sans passer par le KDC, donc plus discret. On renouvelle la clé qui a servi : deux fois pour krbtgt, une fois pour un service." },
    ],
    specimen: { title: "Ce que les journaux Windows montrent", lines: [
      { code: "4625 ×1 sur 900 comptes, même source", note: "Échec d’ouverture de session. Un seul par compte : pulvérisation, ou réutilisation de couples volés. Le journal ne montre pas le mot de passe essayé." },
      { code: "4625 ×900 sur 1 compte", note: "Le même événement, réparti autrement : force brute." },
      { code: "4769 chiffrement 0x17, 60 services en 1 min", note: "Beaucoup de tickets de service en peu de temps, en RC4 : le motif classique du Kerberoasting. En AES (0x12), c’est le nombre qui alerte." },
      { code: "4768 préauthentification 0", note: "Un TGT demandé sans preuve : AS-REP roasting possible sur ce compte." },
      { code: "4624 type 3, NTLM, compte d’administration", note: "Connexion réseau en NTLM. Le journal ne dit pas si l’on a tapé le mot de passe ou rejoué son empreinte : suspect depuis un poste ordinaire." },
      { code: "4769 sans 4768 avant", note: "Aucun contrôleur n’a délivré le TGT dans les heures d’avant : indice d’un golden ticket, à vérifier sur tous les contrôleurs." },
    ] },
    further: [
      { name: "MITRE ATT&CK T1110", url: "https://attack.mitre.org/techniques/T1110/", why: "Force brute, pulvérisation, réutilisation : détection et parades." },
      { name: "MITRE ATT&CK T1558", url: "https://attack.mitre.org/techniques/T1558/", why: "Les attaques sur les tickets Kerberos." },
      { name: "CISA, Number Matching", url: "https://www.cisa.gov/sites/default/files/publications/fact-sheet-implement-number-matching-in-mfa-applications-508c.pdf", why: "La parade à la fatigue MFA, et sa limite." },
    ],
  },
};
