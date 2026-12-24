import type { Details } from "../types";

/** Domain 8, "Allons dans les détails", room regles. */
export const RULES: Record<string, Details> = {
  "validation-entrees": {
    points: [
      { title: "Écarter ou réparer", text: "Valider, c’est répondre oui ou non. Nettoyer (sanitization), c’est modifier la valeur pour la rendre acceptable. Le nettoyage surprend : en retirant « ../ » de « ....// », on fabrique un « ../ ». Quand c’est possible, on écarte la valeur et l’on dit à l’utilisateur ce qui est attendu." },
      { title: "Une seule écriture", text: "Un même signe s’écrit de plusieurs façons : code %27, apostrophe pleine chasse, double encodage. On décode une fois, on normalise si besoin (Unicode NFC ou NFKC), puis on valide. Décoder encore après la vérification rouvre la porte. L’ASVS 5.0 le demande à l’exigence 1.1.1." },
      { title: "Un nom de fichier n’est pas un chemin", text: "Avec « ../ », une demande remonte dans l’arborescence (path traversal, 7e du CWE Top 25 de 2026). Le plus simple est de ne pas accepter de nom : le visiteur donne un numéro, le serveur sait où est le fichier. Sinon, on calcule le chemin final et l’on vérifie qu’il reste dans le bon dossier." },
      { title: "Expressions régulières : deux pièges", text: "Oublier que toute la valeur doit correspondre : une expression sans début ni fin accepte un intrus avant ou après. Et certaines expressions, face à un texte bien choisi, tournent pendant des minutes (ReDoS). On limite la longueur avant de les appliquer." },
      { title: "Un fichier envoyé est une entrée", text: "On vérifie la taille, l’extension dans une liste permise et le contenu réel, pas le type annoncé par le navigateur. On lui donne un nouveau nom, on le range hors du dossier publié, on l’analyse. Une petite archive piégée peut libérer des milliards d’octets : on limite aussi ce qui en sort." },
      { title: "Les gens ne tiennent pas dans un format", text: "D’Almeida, N’Diaye, Nguyễn, un nom d’une seule lettre : une règle trop étroite exclut de vrais adhérents. Pour un texte libre, on fixe une longueur et l’on écarte les caractères de contrôle. La sûreté vient alors de l’usage : paramètre dans la base, encodage à l’écran." },
    ],
    specimen: { title: "Vérifier, en Python : les bons gestes et leurs pièges", lines: [
      { code: "re.match(r\"^[A-Z][0-9]{4}$\", \"A1042\\n\")  ->  <re.Match ...>", note: "Un piège : en Python, $ accepte aussi un retour à la ligne final. La valeur passe avec un signe de trop." },
      { code: "re.fullmatch(r\"[A-Z][0-9]{4}\", saisie)", note: "Toute la valeur doit correspondre, sans rien avant ni après : une lettre, quatre chiffres." },
      { code: "urllib.parse.unquote(\"%2e%2e%2fconfig.txt\")  ->  '../config.txt'", note: "Avant décodage, aucun « .. » n’est visible. Un contrôle fait trop tôt ne verrait rien." },
      { code: "unicodedata.normalize(\"NFKC\", \"\\uff07\")  ->  \"'\"", note: "Une apostrophe pleine chasse devient une apostrophe ordinaire. Si l’on normalise, c’est avant de vérifier." },
      { code: "chemin = (DEPOT / nom).resolve()", note: "Le chemin final, une fois les « .. » et les liens suivis." },
      { code: "if not chemin.is_relative_to(DEPOT): abort(404)", note: "Hors du dossier prévu, on s’arrête. DEPOT est lui-même un chemin déjà résolu." },
      { code: "html.escape(\"D'Almeida\")  ->  'D&#x27;Almeida'", note: "À la sortie, pour une page HTML. Le nom est resté intact dans la base : c’est l’affichage qui l’encode." },
    ] },
    further: [
      { name: "OWASP, validation des entrées", url: "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html", why: "Forme et sens, listes, fichiers envoyés, adresses de courriel." },
      { name: "MITRE CWE-20", url: "https://cwe.mitre.org/data/definitions/20.html", why: "La faiblesse « validation incorrecte des entrées » : exemples réels et parades." },
      { name: "Unicode, norme technique 39", url: "https://www.unicode.org/reports/tr39/", why: "Les caractères qui se ressemblent à l’œil et diffèrent pour une machine, et comment les repérer." },
    ],
  },
  "securite-api": {
    points: [
      { title: "Les dix risques de 2023", text: "Dans l’ordre : accès à l’objet, authentification, accès aux propriétés de l’objet, consommation de ressources, accès à la fonction, parcours métier sensibles, SSRF, mauvais réglages, inventaire, API tierces crues sur parole. Quatre des cinq premiers parlent de droits ou d’identité. L’injection n’a plus sa propre ligne." },
      { title: "Lire un jeton, le vérifier", text: "Un JWT signé est lisible par tous : pas de secret dedans. L’API vérifie la signature avec un algorithme fixé d’avance, l’émetteur (iss), le destinataire (aud) et l’expiration (exp). Il reste valable jusqu’à cette date, même après une déconnexion, sauf liste de révocation. D’où une vie courte, souvent quelques minutes." },
      { title: "Clé, jeton, certificat", text: "Une clé d’API identifie une application et se copie facilement : utile pour compter, faible pour protéger. Un jeton OAuth porte des droits limités et une durée. Entre serveurs, le TLS mutuel (mTLS) ajoute une preuve par clé privée. Dans tous les cas, jamais dans l’adresse : elle finit dans les journaux." },
      { title: "Un champ de trop, dans les deux sens", text: "À la sortie : l’API renvoie toute la fiche, et l’appli en cache une partie. À l’entrée : le client ajoute « role » à sa demande, et le cadre de développement le recopie dans la base (mass assignment). L’OWASP a réuni les deux sous le nom de BOPLA. On liste les champs permis, en lecture comme en écriture." },
      { title: "Compter autre chose que les appels", text: "Un quota par minute ne suffit pas. Une seule demande peut réclamer un million de lignes, ou une requête GraphQL imbriquée dix fois. On limite la page, la profondeur, le temps de calcul, et la dépense : un SMS envoyé à chaque appel coûte de l’argent." },
      { title: "Croire ses partenaires, avec mesure", text: "Une réponse reçue d’une autre API est une entrée comme une autre : elle se valide. Une notification entrante (webhook) porte une signature et une date, que l’on vérifie pour écarter un faux et un message rejoué. On fixe aussi un délai d’attente, sinon la panne du partenaire devient la vôtre." },
    ],
    specimen: { title: "Une API de contrats, vue de près", lines: [
      { code: "{ \"iss\": \"https://id.tamarin.example\", \"aud\": \"api-contrats\", \"sub\": \"318\", \"scope\": \"contrats:lire\", \"exp\": 1798013700 }", note: "Le contenu du jeton : qui l’a émis, pour quelle API, pour quel adhérent, avec quel droit, jusqu’à quand (le 23 décembre 2026 à 8 h 15, temps universel)." },
      { code: "additionalProperties: false", note: "Dans le schéma OpenAPI. Un champ que le contrat d’interface ne prévoit pas fait échouer la validation, si la passerelle ou l’API l’applique vraiment." },
      { code: "PATCH /v2/profil  {\"telephone\": \"5145550123\", \"role\": \"admin\"}  ->  400", note: "Le client a ajouté « role ». Grâce au schéma, la demande entière s’arrête." },
      { code: "GET /v2/contrats?limit=1000000  ->  {\"limit\": 100, \"next\": \"c2Vj...\"}", note: "L’API plafonne la page à cent lignes et donne de quoi demander la suite." },
      { code: "HTTP/1.1 429 Too Many Requests   Retry-After: 30", note: "Quota atteint. Le client honnête sait quand revenir : dans trente secondes." },
      { code: "{\"id\": 1042, \"offre\": \"Famille\", \"debut\": \"2024-03-01\", \"statut\": \"actif\"}", note: "Quatre champs, choisis un par un. Le compte bancaire et les notes internes ne sortent pas de l’API." },
      { code: "Sunset: Wed, 31 Mar 2027 23:59:59 GMT", note: "Ajouté aux réponses de la version 1 : sa date de retrait prévue, lisible par les programmes (RFC 8594). L’en-tête annonce, il n’éteint rien : ce jour-là, quelqu’un doit vraiment fermer cette version." },
    ] },
    further: [
      { name: "OWASP API Security Top 10, 2023", url: "https://api-security.owasp.org/editions/2023/en/0x11-t10/", why: "Les dix risques, chacun avec des scénarios et des parades." },
      { name: "OWASP, REST Security Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html", why: "Une liste de contrôle : jetons, méthodes, validation, codes de réponse." },
      { name: "NIST SP 800-228", url: "https://csrc.nist.gov/pubs/sp/800/228/upd1/final", why: "Protéger une API avant et pendant son exécution, dans un système cloud." },
    ],
  },
  "regles-codage": {
    points: [
      { title: "Quand tout ne se passe pas bien", text: "Le Top 10 de l’OWASP de 2025 a créé une catégorie pour cela : la mauvaise gestion des situations exceptionnelles (A10). Trois questions à la revue : que voit l’utilisateur, que garde le journal, et dans quel état reste le système ? Une opération commencée s’annule en entier." },
      { title: "Un secret a une vie", text: "Créé dans un coffre, donné au service au démarrage, remplacé à date fixe, révoqué au moindre doute. Mieux encore : pas de secret durable, mais une identité de machine qui reçoit un jeton de quelques minutes. Une variable d’environnement vaut mieux que le code, moins bien qu’un coffre : elle se retrouve parfois dans un rapport d’erreur." },
      { title: "Ne pas inventer sa cryptographie", text: "On prend une bibliothèque reconnue, avec un mode qui protège aussi l’intégrité, comme AES-GCM. Un mot de passe se hache avec une fonction lente : Argon2id, à défaut scrypt, bcrypt ou PBKDF2. Un jeton se tire d’un générateur fait pour la sécurité, pas de la fonction « random » ordinaire." },
      { title: "ASVS, un référentiel que l’on cite", text: "Niveau 1 : 70 exigences, le socle. Niveau 2 : 183 de plus, ce que l’OWASP conseille à la plupart des applications. Niveau 3 : 92 encore, pour les plus sensibles. On cite la version avec le numéro, par exemple v5.0.0-1.2.4 pour les requêtes paramétrées, car les numéros changent d’une édition à l’autre." },
      { title: "La voie facile doit être la voie sûre", text: "Un modèle de projet déjà réglé, une fonction commune pour les droits, un cadre qui encode tout seul : le développeur pressé fait bien sans y penser (paved road). Chaque défaut trouvé en revue pose alors une seconde question : quelle règle automatique l’aurait arrêté ?" },
      { title: "Un journal utile, et propre", text: "On écrit les connexions, les échecs de droits, les actions sensibles, avec l’heure et l’identité. On n’écrit ni mot de passe, ni jeton, ni donnée de santé. Un retour à la ligne glissé dans un nom peut fabriquer une fausse ligne (log injection) : un journal structuré, en JSON par exemple, l’évite." },
    ],
    specimen: { title: "Six habitudes, en Python", lines: [
      { code: "except Exception: autorise = True", note: "À proscrire. Le service des droits tombe, et tout le monde entre (fail open)." },
      { code: "except ServiceDroitsIndisponible: autorise = False", note: "Le doute ferme la porte : fail closed, que l’on appelle aussi fail safe dans le monde numérique. L’erreur attendue est nommée : les autres remontent." },
      { code: "log.error(\"export en échec\", extra={\"ref\": ref}, exc_info=True)", note: "Tout le détail technique, dans le journal seulement." },
      { code: "return {\"message\": \"Une erreur est survenue.\", \"ref\": ref}, 500", note: "Ce que voit l’utilisateur. Le numéro permet au support de retrouver la ligne du journal." },
      { code: "cle = coffre.lire(\"paie/api\")", note: "Le code ne contient que le nom du secret. La valeur reste dans le coffre, qui note qui l’a lue." },
      { code: "jeton = secrets.token_urlsafe(32)", note: "Trente-deux octets d’un générateur prévu pour la sécurité, soit 256 bits. Le module « random » n’est pas fait pour cela." },
      { code: "$argon2id$v=19$m=19456,t=2,p=1$c2Vs...$h0Qx...", note: "Un mot de passe haché : méthode, mémoire (19 Mio), passages, sel, résultat. C’est le minimum conseillé par l’OWASP." },
    ] },
    further: [
      { name: "OWASP ASVS", url: "https://asvs.owasp.org/", why: "Les 345 exigences de la version 5.0, à reprendre dans un contrat ou un plan de test." },
      { name: "OWASP Top 10, 2025", url: "https://top10.owasp.org/2025/", why: "Les dix familles de risques, et ce qui a changé depuis 2021." },
      { name: "CWE Top 25", url: "https://cwe.mitre.org/top25/", why: "Les faiblesses les plus dangereuses de l’année : utile pour choisir les règles à automatiser d’abord." },
    ],
  },
  "securite-logicielle-definie": {
    points: [
      { title: "Trois expressions voisines", text: "Infrastructure as code : décrire les serveurs et le réseau dans des fichiers. Policy as code : décrire les règles que ces fichiers doivent respecter. Software-defined security : l’idée d’ensemble, une sécurité pilotée par logiciel et par API, détachée du matériel. La deuxième vérifie la première." },
      { title: "Quatre endroits où appliquer", text: "Sur le poste, pour avertir tôt. Dans la chaîne de livraison, pour arrêter. À l’entrée de la plateforme (admission control), pour rattraper ce qui a évité la chaîne. En continu, pour voir la dérive. La même règle peut servir aux quatre. Le contrôle le plus tardif est le plus difficile à contourner." },
      { title: "Observer avant d’arrêter", text: "Une règle neuve tourne d’abord en mode avertissement. On compte les cas touchés, on corrige les faux positifs, on prévient les équipes, puis on active l’arrêt. Une règle qui arrête la production dès le premier jour sera coupée le deuxième." },
      { title: "Que faire de la dérive ?", text: "La remise en état automatique est rapide, mais elle peut effacer une réparation d’urgence faite de nuit. On choisit donc selon le réglage : correction immédiate pour un stockage public, alerte et décision humaine pour le reste. Un changement d’urgence légitime se reporte ensuite dans le fichier." },
      { title: "Le dépôt devient une cible", text: "Qui modifie la règle modifie la sécurité de tous. Branche protégée, relecture par l’équipe sécurité, commits signés. Le compte qui déploie a des droits étendus : jeton de courte durée, usage surveillé. L’auteur d’une règle ne peut pas l’approuver seul (separation of duties)." },
      { title: "Ce que le code ne sait pas dire", text: "« Le chiffrement est activé » se vérifie. « Ce traitement est justifié », non. Une partie de la politique reste du jugement et passe par des personnes. Et une règle ne voit que ce qu’on lui montre : un compte cloud absent de l’inventaire y échappe." },
    ],
    specimen: { title: "« Aucun stockage public », de la règle à l’alerte (OPA, Terraform)", lines: [
      { code: "package main", note: "Le paquet où l’outil Conftest cherche ses règles par défaut. OPA est le moteur, Rego le langage." },
      { code: "deny contains msg if {", note: "On remplit une liste de raisons d’arrêter. Vide, le changement passe." },
      { code: "  some r in input.resource_changes; r.change.after.acl == \"public-read\"", note: "Pour chaque ressource du plan Terraform : l’accès demandé est-il public ? Une vraie règle couvre aussi les autres façons d’ouvrir un stockage." },
      { code: "  msg := sprintf(\"%s : stockage public (POL-12)\", [r.address]) }", note: "Le message nomme la ressource et la règle. L’équipe sait quoi corriger, et où lire la raison." },
      { code: "conftest test plan.json", note: "La commande lancée par la chaîne de livraison. Un seul « deny » suffit à la mettre en échec." },
      { code: "FAIL - plan.json - main - aws_s3_bucket_acl.photos : stockage public (POL-12)", note: "Le résultat, avant tout déploiement. Rien n’a encore été ouvert." },
      { code: "terraform plan -detailed-exitcode   # 0: no change, 2: drift or pending change", note: "Lancée chaque nuit sur un code déjà déployé, elle rend 2 si la réalité s’est écartée du fichier. Quelqu’un a changé un réglage à la main." },
    ] },
    further: [
      { name: "Open Policy Agent, documentation", url: "https://www.openpolicyagent.org/docs", why: "Le langage Rego et ses usages, avec un éditeur en ligne pour essayer." },
      { name: "Open Policy Agent, tester ses règles", url: "https://www.openpolicyagent.org/docs/policy-testing", why: "Écrire les cas qui doivent passer et ceux qui doivent s’arrêter." },
      { name: "NIST SP 800-204C", url: "https://csrc.nist.gov/pubs/sp/800/204/c/final", why: "DevSecOps pour microservices : infrastructure, règles et observation décrites comme du code." },
    ],
  },
};
