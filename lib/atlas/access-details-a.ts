import type { Details } from "./types";

/**
 * Domain 5, "Allons dans les détails": what someone who runs it needs to know.
 * Rooms: guichet, sas, billetterie. A specimen's `code` is shown as it is.
 */

const NIST_B = { name: "NIST SP 800-63B-4", url: "https://pages.nist.gov/800-63-4/sp800-63b.html" };
const NIST_C = { name: "NIST SP 800-63C-4", url: "https://pages.nist.gov/800-63-4/sp800-63c.html" };

export const ACCESS_DETAILS_A: Record<string, Details> = {
  iaaa: {
    points: [
      { title: "Relier une action à son contexte", text: "Un journal exploitable relie l’identité vérifiée, la cible, l’heure et le résultat de la décision. Si plusieurs personnes partagent un compte, vérifiez quelles traces distinctes permettent encore d’attribuer l’action." },
      { title: "Un identifiant qui ne change jamais", text: "Un nom se modifie, un courriel se réattribue. Le journal doit donc retenir un identifiant technique unique et jamais réutilisé : SID sous Windows, UUID dans une application. Sinon, la trace d’hier désigne la personne d’aujourd’hui." },
      { title: "Une décision à chaque demande", text: "Vérifier les droits une fois, à la connexion, ne suffit pas. Le principe de médiation complète veut que chaque accès à chaque objet soit contrôlé. Un droit retiré à 10 h ne doit plus servir à 10 h 01." },
      { title: "Un journal qui résiste à l’administrateur", text: "Les traces partent aussitôt vers un autre système, en ajout seul. L’heure vient d’une source commune (NTP), sinon deux journaux ne se recoupent pas. Celui qui est surveillé ne doit pas pouvoir effacer." },
      { title: "Imputabilité et non-répudiation", text: "Un journal rattache un acte à un compte individuel : c’est l’imputabilité. La non-répudiation demande plus : une preuve que l’auteur ne peut pas nier, comme une signature faite avec une clé privée qu’il est seul à détenir." },
    ],
    specimen: { title: "Une ligne de journal utile", lines: [
      { code: "\"time\": \"2026-12-23T09:12:04.318Z\"", note: "Heure universelle, à la milliseconde. Tous les systèmes doivent suivre la même horloge." },
      { code: "\"subject\": \"8f14e45f-ceea-4b7a-…\"", note: "L’identifiant stable, pas seulement « awa »." },
      { code: "\"auth\": { \"methods\": [\"pwd\", \"hwk\"] }", note: "Comment elle a prouvé son identité : mot de passe, puis clé matérielle." },
      { code: "\"action\": \"read\", \"object\": \"dossier/4821\"", note: "Le verbe et l’objet précis. « Accès à l’application » ne permettrait aucune enquête." },
      { code: "\"decision\": \"permit\", \"policy\": \"med-07\"", note: "Le résultat, et la règle qui l’a produit. On note aussi les demandes qui n’aboutissent pas." },
      { code: "\"source\": \"10.4.7.21\", \"session\": \"b71c…\"", note: "D’où, et dans quelle session : de quoi relier cette ligne aux autres. Jamais le jeton complet." },
    ] },
    further: [
      { name: "NIST SP 800-92", url: "https://csrc.nist.gov/pubs/sp/800/92/final", why: "Le guide de la gestion des journaux, de la collecte à la conservation." },
      { name: "OWASP, Logging Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html", why: "Quoi noter, et surtout quoi ne jamais noter." },
      { name: "RFC 2904, AAA Authorization Framework", url: "https://www.rfc-editor.org/rfc/rfc2904", why: "Le modèle d’origine : qui demande, qui décide, qui applique." },
    ],
  },
  "verification-identite": {
    points: [
      { title: "Vérifier le document et son lien avec la personne", text: "Une preuve peut être authentique et appartenir à quelqu’un d’autre. Évaluez séparément la qualité du document, sa provenance et son lien avec la personne présente." },
      { title: "Toutes les preuves ne se valent pas", text: "Le NIST classe les pièces en trois forces : correcte (fair), forte (strong), supérieure (superior). Une pièce supérieure porte des données signées par cryptographie, comme la puce d’un passeport. Le niveau visé dit combien il en faut." },
      { title: "Lire la puce, pas seulement l’image", text: "La puce d’un passeport contient des données signées par l’État émetteur. Vérifier cette signature prouve que ces données n’ont pas été modifiées. Repérer une puce copiée demande un contrôle de plus. Une photo de la page, elle, se retouche en quelques minutes." },
      { title: "À distance, l’attaque change de forme", text: "Une photo ou un masque devant la caméra : attaque de présentation. Une vidéo truquée, glissée dans le flux sans passer par la caméra : attaque par injection. Il faut une défense contre chacune." },
      { title: "Le lien final est un moment fragile", text: "Entre la vérification et la remise du premier moyen d’authentification, un intrus peut se glisser. On lie les deux dans la même session, ou par un code envoyé à une adresse validée. Et l’on prévient la personne qu’un compte vient d’être créé à son nom." },
    ],
    specimen: { title: "Ce que l’on garde d’un enrôlement", lines: [
      { code: "level: IAL2", note: "Le niveau d’assurance atteint. Il dépend du risque du service, pas du confort." },
      { code: "evidence: [passport (chip verified)]", note: "Le type de pièce et la façon dont elle a été validée." },
      { code: "validated_with: issuing authority key", note: "La source qui confirme. Sans source fiable, on ne valide rien." },
      { code: "verified_by: live capture, face match", note: "Le lien entre la pièce et la personne présente." },
      { code: "image_retention: none", note: "On garde la preuve du contrôle. La copie de la pièce se conserve seulement si une règle l’exige : c’est une donnée très sensible." },
      { code: "authenticator_bound: passkey #1", note: "Le premier moyen d’authentification, lié dans la même session." },
    ] },
    further: [
      { name: "NIST SP 800-63A-4", url: "https://pages.nist.gov/800-63-4/sp800-63a.html", why: "Les niveaux IAL, les forces de preuve et les contrôles attendus." },
      { name: "OACI, Doc 9303", url: "https://www.icao.int/publications/doc-series/doc-9303", why: "La norme des documents de voyage : comment la puce est signée." },
    ],
  },
  annuaire: {
    points: [
      { title: "Contrôler le périmètre des recherches", text: "Donnez à chaque application les permissions nécessaires à ses recherches. Vérifiez aussi comment une modification de groupe se répercute sur les applications qui mettent les résultats en cache." },
      { title: "Un arbre, des entrées, un schéma", text: "Chaque entrée a un nom distinctif (DN) qui se lit de la feuille vers la racine. Son objectClass fixe les attributs permis ou obligatoires. Le schéma est commun à tout l’annuaire : le modifier engage toutes les applications." },
      { title: "Deux façons de se lier", text: "La liaison simple envoie le DN et le mot de passe : elle exige TLS. La liaison SASL délègue la preuve à un autre mécanisme, comme Kerberos (GSSAPI) ou un certificat client (EXTERNAL). La liaison anonyme se désactive, sauf besoin précis." },
      { title: "StartTLS n’est pas LDAPS", text: "LDAPS ouvre TLS dès la connexion, sur le port 636. StartTLS commence en clair sur 389, puis passe en TLS. Si le client accepte de continuer quand cette étape échoue, un attaquant placé au milieu peut supprimer le chiffrement." },
      { title: "L’injection LDAP existe", text: "Une saisie collée dans un filtre peut en changer le sens : « * » rend vrai ce qui devait être précis. On échappe les caractères spéciaux (* ( ) \\ et NUL), et le compte de l’application ne lit que ce qui lui sert." },
    ],
    specimen: { title: "Une recherche, morceau par morceau", lines: [
      { code: "ldapsearch -H ldaps://annuaire.tamarin.example", note: "TLS dès l’ouverture. Le client doit aussi vérifier le certificat du serveur." },
      { code: "-D \"cn=svc-agenda,ou=services,dc=tamarin,dc=example\" -W", note: "Le compte de l’application, en lecture seule. -W demande le mot de passe au lieu de l’écrire dans la commande." },
      { code: "-b \"ou=personnes,dc=tamarin,dc=example\"", note: "Le point de départ de la recherche : le plus bas possible dans l’arbre." },
      { code: "-s sub", note: "La portée : base (cette entrée), one (un niveau), sub (toute la branche)." },
      { code: "\"(&(objectClass=person)(uid=awa))\"", note: "Le filtre, en notation préfixée : ET entre deux conditions. C’est ici qu’une injection se glisse." },
      { code: "cn memberOf", note: "Les attributs demandés, et rien d’autre." },
    ] },
    further: [
      { name: "RFC 4511, LDAP", url: "https://www.rfc-editor.org/rfc/rfc4511", why: "Le protocole : liaison, recherche, modification." },
      { name: "RFC 4513", url: "https://www.rfc-editor.org/rfc/rfc4513", why: "Les méthodes d’authentification et la protection par TLS." },
      { name: "OWASP, LDAP Injection Prevention", url: "https://cheatsheetseries.owasp.org/cheatsheets/LDAP_Injection_Prevention_Cheat_Sheet.html", why: "Les caractères à échapper, avec des exemples." },
    ],
  },
  facteurs: {
    points: [
      { title: "Vérifier l’indépendance des preuves", text: "Si un même incident permet de compromettre les deux preuves, la protection attendue diminue. Examinez aussi comment la récupération du compte permet de remplacer un facteur perdu." },
      { title: "Un seul objet peut porter deux facteurs", text: "Une clé d’accès déverrouillée par une empreinte réunit « j’ai » et « je suis » en un geste. Le NIST parle d’authentificateur multifacteur. On compte les familles réellement vérifiées, pas le nombre d’écrans." },
      { title: "La résistance à l’hameçonnage est une propriété à part", text: "Mot de passe et code font bien deux facteurs, mais un faux site peut relayer les deux. Seule une preuve liée au site (WebAuthn, certificat client) résiste. Au niveau AAL2, elle doit être proposée ; au niveau AAL3, elle est obligatoire." },
      { title: "Une preuve vieillit", text: "Le NIST fixe une durée après laquelle il faut prouver à nouveau. Au niveau AAL3 : 12 heures au plus, et il recommande 15 minutes d’inactivité au plus. Au niveau AAL2, il recommande 24 heures et une heure." },
      { title: "La porte de derrière : la récupération", text: "« J’ai perdu mon téléphone » contourne tous les facteurs. Si l’assistance réinitialise sur une date de naissance, le niveau réel du système est celui de cette question. La récupération se conçoit au même niveau que l’entrée." },
    ],
    specimen: { title: "Comment une application sait ce qui a été prouvé", lines: [
      { code: "\"acr\": \"urn:tamarin:aal2\"", note: "Le niveau atteint, dans un vocabulaire convenu entre les deux parties." },
      { code: "\"amr\": [\"pwd\", \"otp\", \"mfa\"]", note: "Les méthodes utilisées (RFC 8176). Ici : mot de passe et code à usage unique." },
      { code: "\"amr\": [\"hwk\", \"pin\", \"mfa\"]", note: "Une autre connexion : clé matérielle, débloquée par un code PIN. Deux familles aussi, mais bien plus solide." },
      { code: "\"auth_time\": 1798016400", note: "Quand la preuve a été donnée. L’application peut exiger qu’elle soit plus récente." },
    ] },
    further: [
      { ...NIST_B, why: "Les niveaux AAL et les règles de chaque authentificateur." },
      { name: "Centre canadien pour la cybersécurité, authentification multifacteur", url: "https://www.cyber.gc.ca/fr/orientation/ajoutez-des-couches-de-protection-grace-lauthentification-multifacteur", why: "Les trois types de facteurs, expliqués simplement. En français." },
      { name: "RFC 8176", url: "https://www.rfc-editor.org/rfc/rfc8176", why: "La liste des méthodes que l’on peut annoncer dans un jeton." },
    ],
  },
  "mots-de-passe": {
    points: [
      { title: "Gérer la vie du secret", text: "Protégez l’enregistrement avec une fonction spécialisée et une bibliothèque maintenue. Prévoyez le remplacement du secret en cas de compromission et vérifiez que le processus de récupération protège le compte." },
      { title: "Lent exprès", text: "SHA-256 est fait pour aller vite : c’est un défaut ici. Argon2id, scrypt ou bcrypt imposent du temps, et pour les deux premiers de la mémoire. Le coût se règle pour rester acceptable à la connexion, puis se relève au fil des ans." },
      { title: "Sel et poivre", text: "Le sel est unique par compte et rangé à côté de l’empreinte : il oblige à attaquer chaque compte séparément. Le poivre est un secret commun, gardé ailleurs, dans un module matériel par exemple. Une base volée seule devient alors inutilisable." },
      { title: "Comparer sans révéler", text: "Pour savoir si un mot de passe a déjà fui, on n’envoie que les cinq premiers caractères de son empreinte SHA-1. Le service répond par toutes les fins connues qui commencent ainsi, et la comparaison se fait chez vous. C’est le k-anonymat." },
      { title: "En ligne et hors ligne, deux combats", text: "En ligne, la limitation des essais décide : le NIST fixe un maximum de 100 échecs consécutifs par moyen d’authentification. Hors ligne, après un vol de base, comptent surtout un mot de passe long et imprévisible, et la lenteur du calcul." },
    ],
    specimen: { title: "Une empreinte stockée, décodée", lines: [
      { code: "$argon2id", note: "L’algorithme. La variante « id » résiste aux cartes graphiques et aux attaques par canal auxiliaire." },
      { code: "$v=19", note: "La version de l’algorithme : 19 correspond à la version 1.3." },
      { code: "$m=19456,t=2,p=1", note: "Le coût : 19 Mio de mémoire, 2 passes, 1 fil. C’est un des réglages minimaux conseillés par l’OWASP." },
      { code: "$Jx3vQm8ZtR1bWk5YpL0cNg", note: "Le sel, en Base64. Il n’est pas secret. Il doit être unique et tiré au hasard." },
      { code: "$q7Yl0r…", note: "L’empreinte. À la connexion, on refait le même calcul et on compare en temps constant." },
    ] },
    further: [
      { name: "OWASP, Password Storage", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", why: "Les réglages à jour pour chaque algorithme." },
      { name: "RFC 9106, Argon2", url: "https://www.rfc-editor.org/rfc/rfc9106", why: "Comment l’algorithme utilise la mémoire, et comment le régler." },
      { ...NIST_B, why: "Longueur, liste de blocage, fin du changement périodique." },
    ],
  },
  biometrie: {
    points: [
      { title: "Tester les populations et les conditions réelles", text: "Mesurez les erreurs avec des conditions proches du déploiement, comme l’éclairage ou le matériel prévu. Vérifiez aussi la solution de repli pour une personne dont la mesure est régulièrement refusée." },
      { title: "Du capteur au score", text: "Le capteur prend une image, un algorithme en tire un gabarit (template), et la comparaison donne un score. Le seuil transforme ce score en oui ou non. FAR et FRR ne sont que deux conséquences de ce seuil." },
      { title: "Comparer à un, ou à tous", text: "Vérifier (1:1) compare à une seule personne. Identifier (1:N) compare à toute la base, et les erreurs s’additionnent. Avec un taux de fausse correspondance de 1 sur 10 000 et 10 000 inscrits, un inconnu a près de deux chances sur trois de ressembler à quelqu’un." },
      { title: "FAR n’est pas tout à fait FMR", text: "FMR et FNMR mesurent l’algorithme, une comparaison à la fois. FAR et FRR mesurent le système complet, avec les captures ratées. Le NIST demande un FMR d’au plus 1 sur 10 000. Ne comparez jamais deux produits sur des mesures différentes." },
      { title: "Une donnée que l’on ne change pas", text: "Un visage ou un doigt ne se remplace pas. On garde donc le gabarit dans l’appareil, dans une puce protégée. La détection d’attaque de présentation (PAD) vérifie que le doigt ou le visage est vivant." },
      { title: "Demander avant de mesurer", text: "Dans l’Illinois, la loi BIPA exige d’informer la personne par écrit et d’obtenir son accord écrit avant de prendre une empreinte ou un visage. Au Québec, il faut un consentement exprès et une déclaration à la Commission d’accès à l’information. Une banque de mesures s’y déclare au plus tard 60 jours avant sa mise en service. On prévoit donc toujours un autre moyen d’entrer." },
    ],
    specimen: { title: "Le calcul qui surprend", lines: [
      { code: "FMR = 1 / 10 000", note: "La chance qu’un inconnu ressemble à une personne donnée. Très bon chiffre, en apparence." },
      { code: "N = 10 000", note: "Le nombre de personnes dans la base, si l’on n’a pas demandé qui se présente." },
      { code: "P = 1 - (1 - FMR)^N", note: "La chance que l’inconnu ressemble à au moins une d’entre elles." },
      { code: "P = 63 %", note: "D’où l’intérêt de demander d’abord un badge : on revient à une comparaison 1:1." },
    ] },
    further: [
      { ...NIST_B, why: "Les conditions d’usage de la biométrie, et les taux exigés." },
      { name: "Illinois, Biometric Information Privacy Act", url: "https://www.ilga.gov/Legislation/ILCS/Articles?ActID=3004&ChapterID=57", why: "La section 15 : politique publique, accord écrit, durée limitée. En anglais." },
      { name: "Commission d’accès à l’information du Québec, biométrie", url: "https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/biometrie", why: "Nécessité, consentement, déclaration : les étapes, en français." },
    ],
  },
  "codes-uniques": {
    points: [
      { title: "Vérifier les limites de validité", text: "Documentez les conditions de rejet d’un code déjà utilisé ou expiré. Lorsqu’un décalage d’heure est toléré, vérifiez que cette fenêtre reste proportionnée au besoin." },
      { title: "HMAC, puis troncature", text: "Le code vient de HMAC-SHA-1 appliqué au secret et à un compteur. On en extrait 31 bits à un endroit que le résultat désigne lui-même, puis on garde les six derniers chiffres. TOTP est le même calcul : le compteur est le nombre de tranches de 30 secondes écoulées." },
      { title: "La fenêtre de tolérance a un prix", text: "Accepter la tranche d’avant et celle d’après aide une horloge décalée. Mais trois codes sont alors valables à la fois. D’où deux règles : limiter les essais, et ne jamais accepter deux fois le même code." },
      { title: "Un secret partagé reste un secret à garder", text: "Le serveur doit pouvoir relire la graine pour refaire le calcul : un hachage est impossible. On la chiffre, avec la clé ailleurs. Qui vole les graines fabrique tous les codes à venir." },
      { title: "Le SMS cumule les faiblesses", text: "Transfert frauduleux de la carte SIM, interception par le réseau SS7, message lisible sur un écran verrouillé. Le NIST le tolère, à condition d’évaluer le risque et d’offrir une autre voie." },
    ],
    specimen: { title: "Le calcul, avec l’exemple officiel de la RFC 4226", lines: [
      { code: "K = \"12345678901234567890\"  C = 0", note: "Le secret de test et le compteur de départ, publiés dans la norme." },
      { code: "HMAC-SHA-1(K, C) = cc93cf18508d94934c64b65d8ba7667fb7cde4b0", note: "Vingt octets. Impossible de remonter au secret." },
      { code: "dernier chiffre : 0 → on lit à partir de l’octet 0", note: "La troncature dynamique : le résultat dit lui-même où lire." },
      { code: "cc93cf18 → 4c93cf18 = 1284755224", note: "On met le premier bit à zéro, pour éviter toute ambiguïté de signe." },
      { code: "1284755224 mod 1 000 000 = 755224", note: "Le code affiché. Avec C = 1, ce serait 287082." },
    ] },
    further: [
      { name: "RFC 4226, HOTP", url: "https://www.rfc-editor.org/rfc/rfc4226", why: "Le calcul complet, avec les valeurs de test." },
      { name: "RFC 6238, TOTP", url: "https://www.rfc-editor.org/rfc/rfc6238", why: "Le passage du compteur à l’heure." },
      { name: "OWASP, Multifactor Authentication", url: "https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html", why: "Forces et faiblesses de chaque second facteur." },
    ],
  },
  "cles-acces": {
    points: [
      { title: "Prévoir la récupération d’un accès", text: "Inventoriez les moyens d’authentification de secours et les règles d’enregistrement d’un nouvel appareil. Une procédure de récupération doit confirmer l’identité avec un niveau de confiance adapté." },
      { title: "Deux cérémonies", text: "À l’inscription, l’appareil crée une paire de clés pour ce site et envoie la clé publique. À la connexion, il signe un défi. Le site n’a donc aucun secret à protéger, seulement des clés publiques à ne pas laisser remplacer." },
      { title: "Ce que le site doit vérifier", text: "Le défi est bien celui qu’il a émis, l’origine est la sienne, l’empreinte du domaine correspond, la présence est attestée, la signature est juste. Oublier l’origine ou le défi annule la protection." },
      { title: "Liée à l’appareil, ou synchronisée", text: "Une clé synchronisée survit à la perte du téléphone, mais dépend du compte qui la synchronise. Une clé liée à l’appareil ne sort jamais : c’est le choix pour un administrateur. L’attestation permet d’exiger un modèle précis." },
      { title: "La chaîne casse au maillon de secours", text: "Si le site propose « essayer autrement » avec un mot de passe, un faux site poussera la victime vers cette voie. Le gain est complet le jour où l’ancien moyen est retiré." },
    ],
    specimen: { title: "Ce que l’appareil signe vraiment", lines: [
      { code: "\"type\": \"webauthn.get\"", note: "Une connexion. À l’inscription, ce serait « webauthn.create »." },
      { code: "\"challenge\": \"kP3v…\"", note: "Le défi du site, tiré au hasard. Il empêche de rejouer une vieille signature." },
      { code: "\"origin\": \"https://tamarin.example\"", note: "Écrit par le navigateur, pas par la page. C’est ici que le faux site échoue." },
      { code: "rpIdHash = SHA-256(\"tamarin.example\")", note: "Le domaine pour lequel la clé a été créée. L’appareil n’a rien à proposer à un autre." },
      { code: "flags: UP=1 UV=1 BE=0 BS=0", note: "Présence confirmée, personne vérifiée, clé ni synchronisable ni synchronisée." },
      { code: "signature( authData || SHA-256(clientData) )", note: "Le tout, signé par la clé privée. Le site vérifie avec la clé publique." },
    ] },
    further: [
      { name: "W3C, WebAuthn niveau 3", url: "https://www.w3.org/TR/webauthn-3/", why: "La norme. La liste des vérifications du site y est complète." },
      { name: "FIDO Alliance, passkeys", url: "https://fidoalliance.org/passkeys/", why: "La vue d’ensemble, sans code." },
      { name: "CISA, Phishing-Resistant MFA", url: "https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf", why: "Cinq pages pour décider par où commencer." },
    ],
  },
  session: {
    points: [
      { title: "Définir ce qui met fin à une session", text: "Examinez séparément la durée maximale, l’inactivité et la révocation après un incident. Vérifiez la propagation de cette révocation aux applications qui acceptent la session." },
      { title: "Imprévisible, sinon rien", text: "Un identifiant de session se tire d’un générateur cryptographique, avec au moins 64 bits d’entropie. Il ne contient aucune information : ni nom, ni rôle, ni compteur." },
      { title: "Fixation et vol, deux attaques inverses", text: "Fixation : l’attaquant fait utiliser à la victime un jeton qu’il connaît déjà. On y répond en changeant le jeton à la connexion et à chaque hausse de droits. Vol : il copie un jeton valide, par un script injecté, un logiciel espion ou un faux site relais." },
      { title: "Jeton opaque ou jeton signé", text: "Un jeton opaque renvoie à une session du serveur : la fermer est immédiat. Un JWT se vérifie sans rien consulter, mais reste valable jusqu’à son expiration. On le garde donc très court, avec un jeton de renouvellement que l’on peut révoquer." },
      { title: "Lier le jeton à l’appareil", text: "Un jeton au porteur sert à qui le détient. DPoP (RFC 9449) ou TLS mutuel exigent en plus une clé restée sur l’appareil : la copie seule ne vaut plus rien. Cela vaut pour les jetons OAuth, pas pour un cookie classique. Et un script injecté peut encore agir depuis l’appareil." },
    ],
    specimen: { title: "Un cookie de session, attribut par attribut", lines: [
      { code: "Set-Cookie: __Host-sid=9f2b…c41", note: "Une valeur aléatoire. Le préfixe __Host- impose Secure, Path=/ et l’absence de domaine : un sous-domaine ne peut pas l’écraser." },
      { code: "Secure", note: "Jamais envoyé en HTTP simple." },
      { code: "HttpOnly", note: "Illisible par JavaScript. Une injection de script ne peut pas le copier, mais peut encore agir dans la page." },
      { code: "SameSite=Lax", note: "Pas envoyé avec un formulaire POST venu d’un autre site : une bonne partie des attaques CSRF tombe." },
      { code: "Path=/; Max-Age=3600", note: "Une heure côté navigateur. La durée qui fait foi reste celle du serveur." },
    ] },
    further: [
      { name: "OWASP, Session Management", url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html", why: "Toutes les règles, avec leurs raisons." },
      { name: "RFC 9449, DPoP", url: "https://www.rfc-editor.org/rfc/rfc9449", why: "Comment un jeton cesse d’être « au porteur »." },
      { name: "MITRE ATT&CK T1539", url: "https://attack.mitre.org/techniques/T1539/", why: "Le vol de cookie vu du côté des attaques observées." },
    ],
  },
  sso: {
    points: [
      { title: "Délimiter le rôle de la connexion commune", text: "L’application peut reconnaître l’utilisateur après la connexion commune et décider séparément des droits sur ses ressources locales. Vérifiez comment elle réagit quand le compte central change d’état." },
      { title: "Deux sessions, pas une", text: "La billetterie ouvre sa session, et chaque application ouvre la sienne. Fermer l’une ne ferme pas l’autre. C’est la source de presque toutes les surprises : « je suis déconnecté, mais l’agenda s’ouvre encore »." },
      { title: "La déconnexion unique est difficile", text: "Par le navigateur, il suffit d’un onglet fermé pour qu’elle échoue. La déconnexion de serveur à serveur (back-channel) est plus sûre, si chaque application la prend en charge. Sinon, on mise sur des sessions courtes." },
      { title: "Prévenir pendant la session", text: "Un compte désactivé à 10 h devrait couper les accès à 10 h, pas à l’expiration du jeton. Les signaux partagés (Shared Signals : CAEP et RISC) permettent à la billetterie d’avertir les applications d’un départ, d’un mot de passe changé ou d’un appareil suspect." },
      { title: "Toutes les portes ne valent pas pareil", text: "Le SSO n’oblige pas à un niveau unique. Une application sensible peut demander à la billetterie une preuve plus récente ou plus forte avant d’ouvrir. On garde le confort, sans aligner tout le monde sur le bas." },
    ],
    specimen: { title: "La question que pose l’application (OpenID Connect)", lines: [
      { code: "GET /authorize?response_type=code&scope=openid", note: "Le navigateur est renvoyé vers la billetterie, avec une demande de code. Le mot openid en fait une demande d’identité." },
      { code: "&client_id=dossiers", note: "Quelle application demande. Elle est enregistrée à l’avance." },
      { code: "&redirect_uri=https://dossiers.example/retour", note: "Où renvoyer la réponse. Comparée au caractère près : une adresse souple serait une fuite." },
      { code: "&max_age=900&acr_values=aal2", note: "Une preuve de moins de 15 minutes, et ce niveau si possible. L’application vérifie ensuite auth_time et acr dans le jeton reçu." },
      { code: "&prompt=none", note: "À part : une demande silencieuse. Aucun écran ne s’affiche. Si une session est ouverte, le billet sort tout seul ; sinon, la réponse est une erreur." },
    ] },
    further: [
      { ...NIST_C, why: "Ce qu’un fournisseur d’identité et une application se doivent." },
      { name: "OpenID, Back-Channel Logout", url: "https://openid.net/specs/openid-connect-backchannel-1_0.html", why: "La déconnexion de serveur à serveur." },
      { name: "OpenID, Shared Signals", url: "https://openid.net/wg/sharedsignals/", why: "Comment couper un accès sans attendre l’expiration." },
    ],
  },
  kerberos: {
    points: [
      { title: "Surveiller les dépendances de l’émission des tickets", text: "Vérifiez l’heure des machines, la disponibilité du service de tickets et les règles qui encadrent leur durée. Un problème sur ces dépendances peut affecter plusieurs applications en même temps." },
      { title: "Qui peut ouvrir quoi", text: "Le TGT est chiffré avec la clé du KDC : Awa le porte sans pouvoir le lire. Le ticket de service est chiffré avec la clé du service. La clé de session, elle, arrive en deux copies : une pour Awa, une dans le ticket. C’est ce qui permet aux deux de se parler sans se connaître." },
      { title: "L’authentifiant empêche le rejeu", text: "Avec chaque ticket part un petit message horodaté, chiffré avec la clé de session. Copier le ticket seul ne suffit donc pas, et le service retient les messages déjà vus. C’est la raison de la tolérance de cinq minutes : au-delà, l’erreur est KRB_AP_ERR_SKEW." },
      { title: "La préauthentification", text: "Avant de répondre, le KDC exige une heure chiffrée avec la clé de l’utilisateur. Sans elle, n’importe qui obtiendrait une réponse chiffrée avec cette clé, à casser hors ligne : c’est l’AS-REP roasting. Un compte qui en est dispensé est un cadeau." },
      { title: "La délégation, pouvoir discret", text: "Un site web doit parfois agir au nom d’Awa auprès d’une base. En délégation non contrainte, il reçoit son TGT : s’il tombe, il devient Awa partout. La délégation contrainte limite les services visés. Les comptes sensibles se marquent « non délégables »." },
    ],
    specimen: { title: "Un ticket vu par la commande klist", lines: [
      { code: "Client: awa @ TAMARIN.EXAMPLE", note: "Qui. Le royaume (realm) s’écrit en majuscules : la casse compte." },
      { code: "Server: krbtgt/TAMARIN.EXAMPLE", note: "Pour quel service. krbtgt : c’est donc un TGT. Ailleurs on lirait HTTP/dossiers ou cifs/fichiers, le SPN." },
      { code: "KerbTicket Encryption Type: AES-256-CTS-HMAC-SHA1-96", note: "Le chiffrement. RC4 à cet endroit serait un signal : c’est celui que l’on casse le plus vite." },
      { code: "Start Time: 9:02:11   End Time: 19:02:11", note: "Dix heures : la valeur habituelle d’un domaine Windows." },
      { code: "Renew Time: 12/30/2026 9:02:11", note: "Sept jours : renouvelable sans redonner de preuve jusque-là." },
      { code: "Ticket Flags: forwardable renewable initial pre_authent", note: "Transférable, renouvelable, remis par le premier guichet (AS), après préauthentification." },
    ] },
    further: [
      { name: "RFC 4120, Kerberos V5", url: "https://www.rfc-editor.org/rfc/rfc4120", why: "Les messages exacts, de AS-REQ à AP-REP." },
      { name: "Microsoft, vue d’ensemble de Kerberos", url: "https://learn.microsoft.com/fr-fr/windows-server/security/kerberos/kerberos-authentication-overview", why: "Sa mise en œuvre dans Active Directory, en français." },
      { name: "MITRE ATT&CK T1558", url: "https://attack.mitre.org/techniques/T1558/", why: "Golden ticket, silver ticket, roasting : les détournements observés." },
    ],
  },
  saml: {
    points: [
      { title: "Définir l’assertion acceptable", text: "Vérifiez l’émetteur autorisé, la signature, le destinataire attendu et la durée d’acceptation. Précisez aussi quels attributs l’application utilise pour décider des droits locaux." },
      { title: "Une assertion est une lettre avec des conditions", text: "Elle dit qui est la personne, qui l’atteste, pour quel destinataire et pendant quelle durée. Le partenaire doit contrôler chaque condition. Une signature juste sur une lettre destinée à un autre ne vaut rien." },
      { title: "L’enveloppement de signature", text: "Le document XML peut contenir deux assertions : l’une signée et ignorée, l’autre fabriquée et lue. Si le code vérifie l’une et utilise l’autre, l’intrus choisit son identité. On ne traite que l’élément dont la signature a été vérifiée, avec une bibliothèque éprouvée." },
      { title: "Deux départs possibles", text: "Lancée par le partenaire (SP-initiated), la demande porte un identifiant que la réponse doit reprendre dans InResponseTo. Lancée par la maison (IdP-initiated), elle arrive sans avoir été demandée : ce contrôle manque, et le risque d’injection monte." },
      { title: "La clé de signature ouvre tout", text: "Qui vole la clé privée du fournisseur d’identité signe ce qu’il veut : c’est l’attaque Golden SAML. Le partenaire voit une connexion normale, mais la maison n’en a aucune trace. On garde cette clé dans un module matériel et on rapproche les connexions du partenaire de celles de la maison." },
    ],
    specimen: { title: "Une assertion, ligne par ligne (abrégée)", lines: [
      { code: "<Issuer>https://idp.tamarin.example</Issuer>", note: "Qui atteste. Le partenaire doit reconnaître cet émetteur et avoir son certificat." },
      { code: "<ds:Signature>…</ds:Signature>", note: "La signature. On vérifie qu’elle couvre bien l’assertion que l’on va lire." },
      { code: "<NameID Format=\"…:persistent\">a91f…</NameID>", note: "La personne, sous un pseudonyme stable et propre à ce partenaire." },
      { code: "<SubjectConfirmationData InResponseTo=\"_req42\"", note: "La demande à laquelle on répond. Sans correspondance, on n’accepte pas." },
      { code: "<Conditions NotOnOrAfter=\"2026-12-23T09:17:00Z\">", note: "Valable quelques minutes. L’heure des deux côtés doit être juste." },
      { code: "<Audience>https://clinique.example/sp</Audience>", note: "Pour qui. Une lettre destinée à un autre partenaire ne doit pas ouvrir ici." },
    ] },
    further: [
      { name: "OWASP, SAML Security", url: "https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html", why: "La liste des contrôles, attaque par attaque." },
      { name: "OASIS, SAML 2.0", url: "https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html", why: "La présentation technique officielle, plus lisible que la norme." },
      { ...NIST_C, why: "Les niveaux d’assurance de la fédération (FAL)." },
    ],
  },
  "oauth-oidc": {
    points: [
      { title: "Vérifier le jeton au point d’utilisation", text: "L’application s’appuie sur le jeton d’identité pour établir la session. Le service de ressources vérifie le jeton d’accès destiné à son API et les permissions qui lui sont associées." },
      { title: "Le code, avec PKCE", text: "L’application tire un secret au hasard et n’en montre que l’empreinte au départ. Pour échanger le code contre un jeton, elle doit présenter le secret d’origine. Un code intercepté devient inutile. La RFC 9700 l’exige pour les clients publics et le recommande pour les autres." },
      { title: "Des flux à oublier", text: "Le flux implicite faisait passer le jeton par l’adresse du navigateur. Le flux « mot de passe » donnait le secret à l’application. La RFC 9700 déconseille le premier et interdit le second." },
      { title: "Trois jetons, trois destinataires", text: "Le jeton d’identité est pour l’application : elle vérifie l’émetteur, le destinataire, l’expiration et le nonce. Le jeton d’accès est pour l’API : l’application ne le lit pas. Le jeton de renouvellement ne part qu’au serveur d’autorisation, et pour une application publique, il change à chaque usage ou reste lié à l’appareil." },
      { title: "state et nonce ne font pas la même chose", text: "state relie la réponse à la session du navigateur : il bloque une réponse injectée depuis un autre site. nonce relie le jeton d’identité à la demande : il bloque un jeton rejoué." },
    ],
    specimen: { title: "Un jeton d’identité, décodé", lines: [
      { code: "\"iss\": \"https://idp.tamarin.example\"", note: "L’émetteur. À comparer exactement à celui que l’on attend." },
      { code: "\"sub\": \"248289761001\"", note: "La personne, par un identifiant stable. C’est lui qui sert de clé, jamais le courriel." },
      { code: "\"aud\": \"agenda\"", note: "Le destinataire. Accepter un jeton émis pour une autre application est une faille classique." },
      { code: "\"exp\": 1798017000, \"iat\": 1798016400", note: "Dix minutes entre l’émission et l’expiration." },
      { code: "\"nonce\": \"n-0S6_WzA2Mj\"", note: "La valeur envoyée dans la demande. Elle doit revenir identique." },
      { code: "en-tête : { \"alg\": \"RS256\", \"kid\": \"2026-10\" }", note: "L’algorithme se fixe de votre côté. Croire celui du jeton a permis des attaques, dont le fameux « none »." },
    ] },
    further: [
      { name: "RFC 9700, sécurité d’OAuth 2.0", url: "https://www.rfc-editor.org/rfc/rfc9700", why: "Les bonnes pratiques à jour : ce qu’il faut faire, et ce qu’il faut arrêter." },
      { name: "OpenID Connect Core", url: "https://openid.net/specs/openid-connect-core-1_0.html", why: "Le jeton d’identité et ses vérifications." },
      { name: "RFC 7636, PKCE", url: "https://www.rfc-editor.org/rfc/rfc7636", why: "Le mécanisme en quelques pages." },
    ],
  },
  "modes-federation": {
    points: [
      { title: "Préparer une panne de la fédération", text: "Répertoriez les applications qui dépendent du fournisseur d’identité et les procédures de secours approuvées. Vérifiez la différence entre une nouvelle connexion et une session déjà ouverte pendant la panne." },
      { title: "Trois façons de relier le local au cloud", text: "Synchroniser une empreinte dérivée du mot de passe : le cloud vérifie seul. Transmettre la vérification au domaine local : les comptes sont copiés, pas le mot de passe. Si le lien tombe, plus de nouvelle connexion. Fédérer : le cloud croit un serveur local, qu’il faut alors protéger comme un contrôleur de domaine." },
      { title: "Créer et fermer les comptes à distance", text: "SCIM (RFC 7644) est une interface commune pour créer, modifier et désactiver des comptes chez un fournisseur. Sans elle, une application cloud garde des comptes que personne ne ferme. La création à la première connexion ne règle que l’arrivée, jamais le départ." },
      { title: "Relation directe ou courtier", text: "Avec dix partenaires, chaque lien direct ajoute un contrat, un certificat et un réglage. Un courtier (hub) réduit les liens, mais voit passer toutes les connexions. Le choix est autant juridique que technique." },
      { title: "Séparer les pouvoirs des deux mondes", text: "Un administrateur du cloud ne devrait pas être un compte synchronisé. Sinon, la chute du réseau local entraîne celle du cloud. On garde aussi deux comptes d’urgence, propres au cloud, surveillés et testés." },
    ],
    specimen: { title: "Fermer un compte chez un fournisseur, avec SCIM", lines: [
      { code: "PATCH /scim/v2/Users/2819c223", note: "On vise le compte par l’identifiant du fournisseur, pas par le courriel." },
      { code: "Authorization: Bearer …", note: "Le secret du connecteur. Il peut créer des comptes : il se garde comme un compte à privilèges." },
      { code: "\"schemas\": [\"…:api:messages:2.0:PatchOp\"]", note: "Le vocabulaire commun à tous les fournisseurs compatibles." },
      { code: "\"op\": \"replace\", \"path\": \"active\", \"value\": false", note: "On désactive, on ne supprime pas. Les données et les traces restent." },
      { code: "→ 200 OK (ou 204)", note: "Accepté. Certains fournisseurs ne connaissent pas PATCH et demandent un PUT complet. Il reste à vérifier que le fournisseur coupe aussi les sessions déjà ouvertes." },
    ] },
    further: [
      { name: "RFC 7644, SCIM", url: "https://www.rfc-editor.org/rfc/rfc7644", why: "Le protocole de création et de fermeture des comptes." },
      { name: "Microsoft, choisir une méthode hybride", url: "https://learn.microsoft.com/fr-fr/entra/identity/hybrid/connect/choose-ad-authn", why: "Un arbre de décision concret, avec les pannes de chaque option." },
      { ...NIST_C, why: "Les accords de confiance et la protection des attributs." },
    ],
  },
  "radius-tacacs": {
    points: [
      { title: "Choisir ce que vous auditerez", text: "Pour l’administration d’équipements, examinez le degré de détail souhaité sur les commandes autorisées et tracées. Pour l’accès réseau, vérifiez les attributs nécessaires à l’attribution du bon segment." },
      { title: "Ce que RADIUS cache, et comment", text: "Le mot de passe est combiné à une empreinte MD5 du secret partagé et d’une valeur aléatoire. Ce n’est pas un chiffrement moderne. En 2024, l’attaque Blast-RADIUS a montré qu’on pouvait transformer un non en oui quand l’attribut Message-Authenticator n’est pas exigé." },
      { title: "La vraie sécurité est autour", text: "En 802.1X, RADIUS transporte EAP. Avec EAP-TLS, le client et le serveur se prouvent par certificat, et aucun mot de passe ne circule. RadSec place tout RADIUS dans TLS. Pour un réseau d’entreprise, ce sont les deux réflexes." },
      { title: "TACACS+ brouille, il ne chiffre pas", text: "Tout le corps du message est masqué, par un procédé lui aussi fondé sur MD5. La RFC 8907 parle d’obscurcissement et demande un réseau d’administration séparé. L’avantage réel de TACACS+ est ailleurs : les trois A sont indépendants. Depuis fin 2025, la RFC 9887 permet de le placer dans TLS 1.3." },
      { title: "Diameter, le successeur attendu", text: "Conçu pour remplacer RADIUS : transport fiable (TCP ou SCTP, port 3868), détection de panne, extensions. Il vit surtout chez les opérateurs mobiles. À l’examen, retenez qu’il corrige RADIUS sans lui être directement compatible." },
    ],
    specimen: { title: "Une demande RADIUS, depuis une passerelle VPN", lines: [
      { code: "UDP 10.4.0.2 → 10.1.0.9:1812", note: "De la passerelle VPN au serveur. UDP : pas de connexion, c’est la passerelle qui relance." },
      { code: "Code: Access-Request (1)", note: "La réponse sera Access-Accept (2), Access-Reject (3) ou Access-Challenge (11)." },
      { code: "User-Name = \"awa\"", note: "En clair. Qui écoute le réseau sait qui se connecte." },
      { code: "User-Password = 7f3a…", note: "Masqué avec le secret partagé. Un secret court se devine hors ligne." },
      { code: "NAS-IP-Address = 10.4.0.2", note: "L’équipement qui demande. Le serveur n’accepte que ceux qu’il connaît." },
      { code: "Message-Authenticator = 91c0…", note: "Un HMAC de tout le paquet. À rendre obligatoire depuis Blast-RADIUS." },
    ] },
    further: [
      { name: "RFC 2865, RADIUS", url: "https://www.rfc-editor.org/rfc/rfc2865", why: "Le protocole d’origine, encore partout." },
      { name: "RFC 8907, TACACS+", url: "https://www.rfc-editor.org/rfc/rfc8907", why: "La description, et une section franche sur ses limites." },
      { name: "Blast-RADIUS", url: "https://www.blastradius.fail/", why: "L’attaque de 2024, expliquée par ses auteurs, avec les parades." },
    ],
  },
};
