import type { Details } from "../types";

/**
 * Domain 3, "Allons dans les détails", rooms coffre and banc.
 * The outputs shown were produced with OpenSSL 3.5 on made-up files.
 */

const NIST_KEYS = { name: "NIST SP 800-57 Partie 1, Rev. 5", url: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final" };
const CCCS_CRYPTO = { name: "Centre canadien, algorithmes cryptographiques (ITSP.40.111)", url: "https://www.cyber.gc.ca/fr/orientation/algorithmes-cryptographiques-linformation-non-classifie-protege-protege-b-itsp40111" };

export const DETAILS: Record<string, Details> = {
  "chiffrement-symetrique": {
    points: [
      { title: "Gérer les clés séparément des données", text: "Utilisez un gestionnaire de clés éprouvé pour limiter leur accès, tracer leur utilisation et prévoir leur renouvellement. Vérifiez que les sauvegardes et la reprise disposent des clés nécessaires sans élargir indûment les droits." },
      { title: "Des tours, et toujours le même bloc", text: "AES traite des blocs de 128 bits, quelle que soit la clé. Seul le nombre de tours change : 10 avec une clé de 128 bits, 12 avec 192, 14 avec 256. ChaCha20 procède autrement : il fabrique une suite de bits en 20 tours, puis la combine au texte par un OU exclusif." },
      { title: "Confusion et diffusion", text: "La confusion brouille le lien entre la clé et le texte chiffré : c’est le rôle des substitutions. La diffusion étale chaque bit du clair sur tout le bloc : c’est le rôle des permutations et des mélanges. Changer un seul bit du clair modifie alors environ la moitié du bloc chiffré." },
      { title: "Pourquoi 3DES s’en va", text: "Trois clés de 56 bits font 168 bits, mais une attaque par rencontre au milieu ramène la force à 112 bits environ. Surtout, ses blocs de 64 bits donnent des collisions après quelques dizaines de gigaoctets sous une même clé. L’attaque Sweet32 (2016) en a tiré des cookies de session." },
      { title: "Une clé pour chiffrer la clé", text: "Une base chiffrée emploie en général une clé de données (DEK), elle-même chiffrée par une clé maîtresse (KEK) gardée dans un HSM ou un service de gestion de clés. Renouveler la KEK ne demande de rechiffrer que de petites clés, pas des téraoctets." },
      { title: "Le départ d’une personne", text: "En symétrique, un départ oblige à changer toutes les clés que la personne connaissait : n − 1 clés par paire, ou la clé de groupe entière. Un centre de distribution (KDC), comme celui de Kerberos, ramène le besoin à une clé de longue durée par personne." },
      { title: "128 ou 256 bits ?", text: "Le NIST admet les deux. Même face à un ordinateur quantique, il juge qu’AES-128 devrait tenir encore longtemps. Beaucoup d’équipes prennent quand même AES-256, pour des secrets de longue durée. À l’examen, c’est la réponse face à Grover : doubler la clé. Le surcoût, 14 tours au lieu de 10, est peu visible quand le processeur a des instructions AES." },
    ],
    specimen: { title: "Un fichier chiffré en ligne de commande, option par option", lines: [
      { code: "openssl enc -aes-256-cbc \\", note: "L’algorithme, la longueur de clé, le mode. Cette commande ne propose pas GCM : l’intégrité doit être assurée à part." },
      { code: "  -pbkdf2 -iter 600000 \\", note: "La clé est tirée du secret par 600 000 tours de PBKDF2. Sans cette option, l’ancienne dérivation, très rapide, est utilisée." },
      { code: "  -salt \\", note: "Un sel aléatoire, écrit au début du fichier. Le même secret ne donne donc pas deux fois la même clé." },
      { code: "  -pass file:/run/secrets/archive \\", note: "Le secret vient d’un fichier protégé. Écrit dans la commande, il se lirait dans la liste des processus et l’historique." },
      { code: "  -in dossiers.tar -out dossiers.tar.enc", note: "L’original reste en place : il faut encore l’effacer proprement." },
    ] },
    further: [
      { name: "NIST FIPS 197", url: "https://csrc.nist.gov/pubs/fips/197/final", why: "La norme AES : les tours, les tables, des exemples pas à pas." },
      { name: "RFC 8439", url: "https://www.rfc-editor.org/rfc/rfc8439", why: "ChaCha20 et Poly1305, expliqués avec des valeurs de test." },
      { ...CCCS_CRYPTO, why: "En français : les algorithmes et les longueurs de clé recommandés au gouvernement canadien, d’après les normes du NIST." },
    ],
  },
  "modes-chiffrement": {
    points: [
      { title: "Vérifier les conditions d’emploi du mode", text: "Choisissez une API de bibliothèque qui fournit les garanties requises et prenez en compte les paramètres qu’elle exige. Vérifiez que le traitement rejette les données lorsque la validation d’authenticité échoue." },
      { title: "Quand un nonce ressert", text: "En CTR comme en GCM, le même nonce avec la même clé produit la même suite de bits. En combinant les deux messages chiffrés, la suite s’annule : il reste la différence des deux textes clairs. En GCM, l’attaquant peut aussi retrouver la clé d’authentification et fabriquer des messages acceptés." },
      { title: "Compteur ou hasard", text: "Le nonce courant de GCM fait 96 bits. S’il est tiré au hasard, le NIST limite à 2^32 messages par clé. Un compteur évite les répétitions, à condition de ne jamais revenir en arrière : attention à la machine virtuelle clonée ou restaurée." },
      { title: "CBC et l’oracle de bourrage", text: "CBC complète le dernier bloc (padding). Si le serveur réagit autrement quand ce bourrage est faux, un attaquant peut déchiffrer octet par octet, sans la clé. Parade : contrôler l’intégrité avant de déchiffrer (encrypt-then-MAC), ou passer à un mode authentifié." },
      { title: "Des données en clair, mais protégées", text: "Un mode AEAD couvre aussi des données associées, laissées lisibles : un en-tête, un numéro de dossier, une version. Les modifier fait échouer la vérification. Cela évite qu’un contenu chiffré soit recollé dans le dossier d’un autre." },
      { title: "Et pour un disque ?", text: "Un secteur de disque n’a pas de place pour une étiquette. On emploie XTS-AES (SP 800-38E), qui cache les motifs mais n’authentifie rien. XTS utilise deux clés : « XTS-AES-256 » demande donc 512 bits de clé, ce qui surprend dans les écrans de réglage." },
      { title: "ECB bientôt écarté", text: "Le 9 décembre 2026, le NIST a publié un projet de révision de SP 800-38A. ECB n’y serait plus approuvé comme mode de confidentialité, sauf si une autre norme le prévoit précisément. La consultation court jusqu’au 29 janvier 2027 : d’ici au texte final, la version de 2001 reste en vigueur." },
    ],
    specimen: { title: "Trois blocs de 16 octets, chiffrés en ECB puis en CBC", lines: [
      { code: "Dossier normal..Dossier normal..Dossier sensible", note: "Le texte clair : 48 octets, donc trois blocs d’AES. Les deux premiers sont identiques." },
      { code: "ECB 00000000: 7c76 4017 1b57 1551 676b 1d85 58bf b318", note: "Le premier bloc, chiffré en AES-128-ECB. Pour refaire le calcul : clé 000102…0e0f en hexadécimal, sans bourrage." },
      { code: "ECB 00000010: 7c76 4017 1b57 1551 676b 1d85 58bf b318", note: "Le deuxième est identique au premier. Sans la clé, on sait déjà que deux dossiers se ressemblent." },
      { code: "ECB 00000020: 4247 e0eb 83f1 fbc3 9596 550d 8063 bcaf", note: "Le troisième diffère : voilà le dossier qui n’est pas comme les autres." },
      { code: "CBC 00000000: a255 9e80 9b4f cdba 19b1 6c1d 21e2 27c6", note: "Même clé, même texte, avec un IV (ici 101112…1e1f). Le premier bloc change." },
      { code: "CBC 00000010: 81be 70f1 6e62 0c2a 08d3 d080 3b71 ff7b", note: "Le deuxième ne ressemble plus au premier : le motif a disparu." },
    ] },
    further: [
      { name: "NIST SP 800-38D", url: "https://csrc.nist.gov/pubs/sp/800/38/d/final", why: "GCM : la construction du nonce et les limites par clé." },
      { name: "NIST SP 800-38A Rev. 1 (projet)", url: "https://csrc.nist.gov/pubs/sp/800/38/a/r1/ipd", why: "ECB, CBC, CTR et les autres, avec les raisons du retrait d’ECB." },
      { ...CCCS_CRYPTO, why: "En français : les modes admis avec AES, pour cacher seulement ou pour cacher et authentifier." },
    ],
  },
  "chiffrement-asymetrique": {
    points: [
      { title: "Associer une clé publique à son usage", text: "Vérifiez l’identité associée à la clé et les usages permis par le protocole ou le certificat. Protégez la clé privée et documentez comment la révoquer si son contrôle n’est plus assuré." },
      { title: "Des problèmes faciles dans un seul sens", text: "RSA repose sur la factorisation d’un grand nombre. Diffie-Hellman, DSA et ElGamal, sur le logarithme discret. Les courbes elliptiques, sur le même logarithme dans un groupe de points, où les meilleures attaques connues sont bien plus lentes. D’où des clés plus courtes." },
      { title: "Le bourrage n’est pas un détail", text: "RSA nu est déterministe : un même message donne le même résultat, et l’on peut tester des hypothèses. OAEP ajoute de l’aléa pour chiffrer, PSS pour signer. L’ancien bourrage PKCS #1 v1.5 a nourri une série d’attaques : Bleichenbacher (1998), ROBOT (2017), Marvin (2023)." },
      { title: "L’hybride en trois gestes", text: "Tirer une clé symétrique neuve. Chiffrer le document avec elle. Chiffrer cette clé avec la clé publique de chaque destinataire. Pour dix lecteurs, le document n’est chiffré qu’une fois, avec dix petites enveloppes. HPKE (RFC 9180) normalise une recette de ce type." },
      { title: "Une paire par usage", text: "On sépare la paire qui chiffre et celle qui signe. La clé privée de déchiffrement se sauvegarde, sinon les archives deviennent illisibles. La clé privée de signature ne se confie à personne, pour que l’auteur ne puisse pas nier." },
      { title: "La question que la clé publique ne règle pas", text: "Une clé publique n’est pas secrète, mais il faut savoir à qui elle est. Si l’intrus glisse la sienne à la place de celle d’Awa, Koffi chiffre pour l’intrus. C’est le rôle des certificats, ou d’une empreinte de clé comparée par un autre canal." },
    ],
    specimen: { title: "Le tableau des tailles équivalentes, selon le NIST", lines: [
      { code: "112 bits | RSA 2048  | courbe 224", note: "Le minimum encore admis par le NIST. RSA, à toute taille, sera déprécié après 2030, puis exclu de ses normes après 2035." },
      { code: "128 bits | RSA 3072  | courbe 256", note: "Le niveau d’AES-128. P-256 et X25519 se placent ici." },
      { code: "192 bits | RSA 7680  | courbe 384", note: "RSA devient lourd : le calcul avec la clé privée ralentit très vite quand la clé grandit." },
      { code: "256 bits | RSA 15360 | courbe 512", note: "Le niveau d’AES-256. À cette taille, RSA est trop lent pour l’usage courant : on passe aux courbes." },
      { code: "quantique | RSA : cassé | courbes : cassées", note: "Face à Shor, allonger la clé ne sauve ni l’un ni l’autre. Il faut changer de famille." },
    ] },
    further: [
      { ...NIST_KEYS, why: "Le tableau 2 donne les tailles équivalentes, le tableau 4 les dates." },
      { name: "RFC 8017, PKCS #1", url: "https://www.rfc-editor.org/rfc/rfc8017", why: "RSA avec OAEP et PSS, et ce qu’il reste de l’ancien bourrage." },
      { ...CCCS_CRYPTO, why: "En français : les tailles minimales de RSA et des courbes, et la date où elles devraient monter." },
    ],
  },
  "echange-cles": {
    points: [
      { title: "Vérifier l’identité avant de faire confiance à la session", text: "Utilisez un protocole établi et vérifiez l’identité du correspondant avant d’autoriser l’échange de données. En cas d’échec d’authentification, interrompez la connexion et rendez l’erreur observable." },
      { title: "Statique ou éphémère", text: "DH et ECDH statiques gardent la même valeur d’une fois sur l’autre : pas de secret persistant. DHE et ECDHE en tirent une nouvelle. TLS 1.3 a retiré l’échange par RSA et le DH statique. Une exception reste : la reprise avec une clé partagée seule, sans nouvel échange." },
      { title: "Authentifier l’échange", text: "Dans TLS 1.3, le serveur signe le résumé de toute la négociation avec la clé de son certificat. Dans SSH, il signe avec sa clé d’hôte. Changer un seul message de l’échange fait échouer cette vérification." },
      { title: "Du secret aux clés", text: "Le secret commun n’est pas employé tel quel. Une fonction de dérivation, HKDF dans TLS 1.3, en tire plusieurs clés : une par sens et par usage. Connaître l’une ne donne pas les autres." },
      { title: "Choisir le groupe", text: "On emploie des groupes nommés et étudiés : X25519 ou P-256 pour les courbes, ffdhe2048 et au-dessus pour le DH classique. En 2015, Logjam a montré que des groupes de 512 bits se cassaient, et qu’un groupe de 1 024 bits partagé par des milliers de serveurs était une cible rentable pour un État." },
      { title: "Accord ou transport de clé", text: "L’examen distingue deux familles. Accord (key agreement) : chacun contribue, comme avec Diffie-Hellman. Transport ou encapsulation : l’un des deux envoie la clé protégée par la clé publique de l’autre, comme avec RSA ou ML-KEM." },
    ],
    specimen: { title: "L’échange complet, avec de tout petits nombres", lines: [
      { code: "p = 47, g = 5", note: "Le groupe, public. En vrai, p dépasse 2 000 bits : ici, on pourrait tout essayer à la main." },
      { code: "Koffi : a = 9,  A = 5^9 mod 47 = 40", note: "9 reste chez Koffi. Il envoie 40." },
      { code: "Awa :   b = 14, B = 5^14 mod 47 = 27", note: "14 reste chez Awa. Elle envoie 27." },
      { code: "Koffi : 27^9 mod 47 = 34", note: "La valeur d’Awa, combinée au nombre secret de Koffi." },
      { code: "Awa :   40^14 mod 47 = 34", note: "Le même résultat par l’autre chemin : 5 a été élevé à la puissance 9 × 14 des deux côtés." },
      { code: "Intrus : 47, 5, 40, 27", note: "Tout ce qui a circulé. Pour avoir 34, il lui manque 9 ou 14, donc un logarithme discret à calculer." },
    ] },
    further: [
      { name: "Centre canadien, protocoles réseau (ITSP.40.062)", url: "https://www.cyber.gc.ca/fr/orientation/conseils-sur-la-configuration-securisee-des-protocoles-reseau-itsp40062", why: "En français : les versions de TLS, les suites avec ECDHE et les groupes à garder." },
      { name: "RFC 9846, TLS 1.3", url: "https://www.rfc-editor.org/rfc/rfc9846", why: "La version en vigueur de TLS 1.3 depuis juillet 2026, à la place de la RFC 8446 : l’échange, sa signature, la dérivation des clés." },
      { name: "Logjam, weakdh.org", url: "https://weakdh.org/", why: "Ce qui arrive quand les groupes sont trop petits ou trop partagés." },
    ],
  },
  hachage: {
    points: [
      { title: "Protéger la référence utilisée pour comparer", text: "Si vous vérifiez un fichier avec une empreinte, établissez la provenance de la valeur de référence. La comparaison de deux valeurs n’a de sens que si vous savez à quel contenu la référence correspond." },
      { title: "Pourquoi la moitié des bits", text: "Sur n bits, trouver une préimage demande environ 2^n essais. Trouver une collision, environ 2^(n/2), car n’importe quelle paire convient. SHA-256 offre donc 256 bits d’un côté et 128 de l’autre. C’est pour cela qu’on l’associe à AES-128, et SHA-512 à AES-256." },
      { title: "La sortie de SHA-1", text: "Deux PDF différents de même empreinte SHA-1 ont été publiés en 2017. Le NIST ne l’admet plus pour signer depuis la fin de 2013, et prévoit son retrait complet après 2030. HMAC-SHA-1 n’est pas cassé par ces collisions, mais il part au même calendrier." },
      { title: "Le piège de l’extension", text: "SHA-256(clé suivie du message) fait un mauvais code d’authentification. Avec MD5, SHA-1, SHA-256 ou SHA-512, on peut prolonger un message et calculer la nouvelle empreinte sans connaître la clé. HMAC imbrique deux calculs et ferme ce chemin. SHA-3 n’y est pas exposé." },
      { title: "Ce que fait un sel, et ce qu’il ne fait pas", text: "Le sel n’a pas besoin d’être secret, et il diffère pour chaque compte. Il empêche de préparer une table une fois pour toutes (rainbow table) et cache que deux personnes ont le même mot de passe. Il ne ralentit pas l’attaque d’un compte précis : c’est le rôle d’Argon2id, de scrypt ou de bcrypt." },
      { title: "SHA-3 n’est pas SHA-2 en mieux", text: "SHA-3 repose sur Keccak, une construction en éponge, sans parenté avec SHA-2. Il n’a pas remplacé SHA-2, qui reste solide : il offre une autre voie si une faiblesse apparaissait. SHAKE128 et SHAKE256, de la même famille, donnent une sortie de la longueur voulue." },
    ],
    specimen: { title: "Un ordre de virement, avant et après une retouche", lines: [
      { code: "$ sha256sum ordre.txt", note: "« Virement de 100 dollars a la clinique » : un fichier de 37 octets, sans retour à la ligne." },
      { code: "7751c5067cac945cfed536905fc282429fb61bce81f52d44caffea9e56110a27  ordre.txt", note: "64 caractères hexadécimaux, soit 256 bits. Un fichier d’un téraoctet donnerait la même longueur." },
      { code: "e71638d9e0f6e2afbed03b11b81513d6d4e596c54501421f6efddb389f2c0801  ordre-900.txt", note: "Le même texte avec 900 au lieu de 100. Rien n’indique que les deux fichiers se ressemblent." },
      { code: "$ openssl dgst -sha256 -hmac \"$CLE\" ordre.txt", note: "Le même fichier, avec une clé partagée (ici, le texte « cle-partagee »). Attention : écrite ainsi, la clé est visible dans la liste des processus." },
      { code: "HMAC-SHA2-256(ordre.txt)= f2cc70e0e679aadc97032b1d5d219082fdb29adbcbba45fd0e38f3ef8116d664", note: "Celui qui retouche l’ordre sans connaître la clé ne peut pas recalculer ce code." },
    ] },
    further: [
      { name: "NIST, Hash Functions", url: "https://csrc.nist.gov/projects/hash-functions", why: "Le tableau des résistances de chaque fonction, et la fin de SHA-1." },
      { name: "CWI, la première collision SHA-1", url: "https://www.cwi.nl/en/news/cwi-and-google-announce-first-collision-for-industry-security-standard-sha-1/", why: "L’annonce de 2017 par ses auteurs : deux PDF différents, une seule empreinte. En anglais." },
      { ...CCCS_CRYPTO, why: "En français : les fonctions recommandées (SHA-2, SHA-3), et SHA-1 qui ne l’est plus." },
    ],
  },
  "signature-numerique": {
    points: [
      { title: "Préparer une vérification ultérieure", text: "Conservez le document signé et les informations utiles à la vérification de la clé, du certificat et du moment de signature. Une bonne preuve doit pouvoir être réexaminée après le changement de clé ou le départ du signataire." },
      { title: "« Chiffrer avec la clé privée » : une image", text: "On lit souvent que signer, c’est chiffrer l’empreinte avec la clé privée. L’image vaut à peu près pour RSA, et l’examen peut l’employer. Avec ECDSA ou Ed25519, rien n’est chiffré : un calcul produit la signature, un autre répond vrai ou faux." },
      { title: "Le nombre qui peut tout perdre", text: "ECDSA utilise un nombre secret à chaque signature. S’il ressert, ou s’il se devine, la clé privée se calcule. RFC 6979 le tire du message et de la clé au lieu du hasard. Ed25519 fait de même par construction." },
      { title: "La non-répudiation demande plus qu’un calcul", text: "Il faut un certificat qui rattache la clé à la personne, une clé qu’elle est seule à contrôler, et une date. Un horodatage signé (RFC 3161) montre que la signature existait avant la révocation du certificat. Sans cela, l’auteur dira que sa clé avait été volée." },
      { title: "La valeur devant un juge", text: "Au Québec, une signature électronique engage son auteur si le document est intègre et si le lien entre les deux est maintenu (LCCJTI, art. 39). Au fédéral, la « signature électronique sécurisée » de la LPRPDE est une signature numérique : empreinte, clé privée, certificat. Aux États-Unis, l’ESIGN Act dit qu’une signature ne perd pas sa valeur du seul fait d’être électronique." },
      { title: "Signer du code", text: "Une signature dit qui a publié un programme et qu’il n’a pas été retouché depuis. Elle ne dit pas qu’il est sain. Si la chaîne de fabrication est compromise avant l’étape de signature, le programme piégé est signé, lui aussi." },
    ],
    specimen: { title: "Signer, publier, vérifier", lines: [
      { code: "openssl pkey -in koffi.key -pubout -out koffi.pub", note: "La clé publique se tire de la clé privée. L’inverse n’est pas possible en pratique." },
      { code: "openssl dgst -sha256 -sign koffi.key -out plan.sig plan.pdf", note: "Résume plan.pdf en SHA-256, puis signe avec la clé privée. Le PDF lui-même n’est pas touché." },
      { code: "openssl dgst -sha256 -verify koffi.pub -signature plan.sig plan.pdf", note: "Awa n’a besoin que de la clé publique, de la signature et du fichier." },
      { code: "Verified OK", note: "Le fichier est intact et la signature vient de cette clé. Reste à savoir à qui est la clé : c’est le rôle du certificat." },
      { code: "openssl dgst -sha256 -verify koffi.pub -signature plan.sig plan-retouche.pdf", note: "La même signature, présentée avec un plan modifié." },
      { code: "Verification failure", note: "Un seul octet a changé. L’outil ne dit pas lequel, ni si c’est une erreur ou une fraude." },
    ] },
    further: [
      { name: "NIST FIPS 186-5", url: "https://csrc.nist.gov/pubs/fips/186-5/final", why: "La norme américaine : RSA, ECDSA, EdDSA, et DSA qui n’y est plus admis pour signer." },
      { name: "RFC 6979", url: "https://www.rfc-editor.org/rfc/rfc6979", why: "Comment éviter le nombre aléatoire dangereux d’ECDSA." },
      { name: "Québec, LCCJTI (chapitre C-1.1)", url: "https://www.legisquebec.gouv.qc.ca/fr/document/lc/c-1.1", why: "L’article 6 dit ce qu’est un document intègre. L’article 39 dit quand une signature engage." },
    ],
  },
  pki: {
    points: [
      { title: "Vérifier le certificat dans son contexte", text: "Comparez l’identité attendue au nom figurant dans le certificat et assurez-vous que la chaîne aboutit à un point de confiance autorisé. Vérifiez aussi la validité et l’usage permis." },
      { title: "Un calendrier qui se resserre", text: "Le CA/Browser Forum a voté une baisse par étapes (SC-081v3). Durée maximale : 398 jours avant le 15 mars 2026, 200 depuis, 100 à partir du 15 mars 2027, 47 à partir du 15 mars 2029. La preuve de contrôle du domaine suit : 200, 100, puis 10 jours. Une AC interne à l’entreprise n’y est pas tenue." },
      { title: "OCSP recule", text: "OCSP apprend à l’autorité quels sites on visite, et beaucoup de navigateurs continuent si elle ne répond pas (soft-fail). Les règles des certificats TLS publics le rendent facultatif, et Let’s Encrypt a arrêté le sien le 6 août 2025. L’agrafage (stapling) limite le défaut : le site joint lui-même une réponse OCSP récente." },
      { title: "Des journaux ouverts à tous", text: "Les certificats publics sont inscrits dans des journaux en ajout seul (Certificate Transparency). Le journal rend un reçu, le SCT, que les grands navigateurs exigent. Vous pouvez donc surveiller vos propres noms, et découvrir un certificat que personne n’a demandé chez vous." },
      { title: "Dire qui peut signer pour vous", text: "L’enregistrement DNS CAA nomme les autorités admises pour un domaine. Elles doivent le consulter avant d’émettre. Il évite une émission par erreur. Il n’arrête pas une autorité compromise ou malhonnête : là, ce sont les journaux qui alertent." },
      { title: "La cérémonie des clés", text: "La clé racine naît et dort hors ligne, dans un HSM. On l’allume rarement, avec un script écrit, des témoins et plusieurs porteurs de parts. Elle signe les intermédiaires et leur liste de révocation. Le travail quotidien revient aux intermédiaires." },
      { title: "Automatiser, puis surveiller", text: "ACME (RFC 8555) demande, prouve et renouvelle sans main humaine. À 47 jours, on renouvelle à peu près chaque mois. Gardez un inventaire et une alerte indépendante sur la date : quand l’automate échoue en silence, c’est le site qui l’annonce." },
    ],
    specimen: { title: "Un certificat de site, champ par champ", lines: [
      { code: "Issuer: C=US, O=Exemple AC, CN=Exemple AC TLS 2", note: "L’autorité intermédiaire qui signe. Le navigateur remonte d’elle à une racine qu’il connaît déjà." },
      { code: "Not Before: Nov  2 00:00:00 2026 GMT", note: "Pas valable avant. Une horloge de poste déréglée suffit à faire échouer ce contrôle." },
      { code: "Not After : May 20 23:59:59 2027 GMT", note: "200 jours exactement : le maximum pour un certificat public émis en novembre 2026." },
      { code: "X509v3 Subject Alternative Name: DNS:www.tamarin.example", note: "Les noms couverts. C’est ce champ que les navigateurs comparent, plus le CN." },
      { code: "X509v3 Basic Constraints: critical, CA:FALSE", note: "Ce certificat ne peut pas en signer d’autres. Sans ce contrôle, n’importe quel site deviendrait une autorité." },
      { code: "X509v3 Extended Key Usage: TLS Web Server Authentication", note: "L’usage permis : prouver l’identité d’un serveur. Pas de signature de code avec cette clé." },
      { code: "X509v3 CRL Distribution Points: URI:http://crl.ac.example/tls2.crl", note: "Où lire la liste des certificats révoqués. HTTP suffit : la liste est elle-même signée." },
    ] },
    further: [
      { name: "CA/Browser Forum, Baseline Requirements", url: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/", why: "Les règles en vigueur : durées, délais de révocation, contrôles. Le calendrier est en section 6.3.2." },
      { name: "Let’s Encrypt, guide d’intégration", url: "https://letsencrypt.org/fr/docs/integration-guide/", why: "En français : automatiser les certificats avec ACME, quand renouveler, où garder la clé." },
      { name: "RFC 5280", url: "https://www.rfc-editor.org/rfc/rfc5280", why: "Le format X.509 et la façon de valider une chaîne." },
    ],
  },
  "cycle-cles": {
    points: [
      { title: "Distinguer rotation et révocation", text: "La rotation organise l’introduction d’une nouvelle clé et la transition des systèmes. La révocation met fin à la confiance dans une clé ou un certificat. Les procédures doivent préciser comment les clients prennent connaissance du changement." },
      { title: "Combien de temps une clé sert", text: "SP 800-57 Rev. 5 donne des repères : 1 à 3 ans pour une clé privée de signature, 2 ans au plus pour chiffrer des données, et jusqu’à 3 ans de plus pour les relire. Le volume, l’exposition et la sensibilité raccourcissent ces durées. Une révision 6 est en projet depuis décembre 2025." },
      { title: "Six états, pas deux", text: "Préactivée, active, suspendue, désactivée, compromise, détruite. Une clé désactivée ne protège plus rien de neuf, mais elle peut encore relire des archives. C’est toute la différence entre renouveler une clé et la détruire." },
      { title: "Couper la clé en parts", text: "Connaissance partagée (split knowledge) : personne ne détient la clé entière. Double contrôle : il faut deux personnes pour agir. Le partage de Shamir donne n parts dont m suffisent : avec trois parts sur cinq, on reconstruit la clé, et deux parts n’en apprennent rien." },
      { title: "Sauvegarde ou séquestre", text: "La sauvegarde répond à la panne : la clé reste à son propriétaire. Le séquestre répond à une situation prévue d’avance, comme un départ, une enquête ou une obligation légale : un gardien peut la remettre. Il crée aussi une cible de plus, à protéger comme le coffre lui-même." },
      { title: "Effacer en détruisant la clé", text: "Détruire la clé rend illisibles toutes les copies chiffrées, même celles que l’on ne peut plus atteindre (cryptographic erase). Trois conditions : tout était chiffré, la clé n’a pas été exportée ailleurs, et ses sauvegardes sont détruites aussi." },
      { title: "L’agilité cryptographique", text: "Un jour, un algorithme devra partir. Si son nom est écrit en dur dans cent programmes, il faudra des années. Un inventaire, une bibliothèque commune et un identifiant d’algorithme dans chaque format rendent le changement possible." },
      { title: "Qui a le droit de toucher à la clé", text: "Gérer les clés, c’est aussi gérer leurs accès. Celui qui administre le coffre n’a pas besoin de lire les données. L’application qui chiffre n’a pas besoin du droit de supprimer une clé. Chaque appel laisse une trace : qui, quelle clé, pour quoi faire. Un droit « tout faire, sur toutes les clés » annule la protection." },
    ],
    specimen: { title: "Une fiche du registre des clés", lines: [
      { code: "key_id: dossiers-2024-02", note: "Un identifiant, jamais la clé. Il est inscrit à côté de chaque donnée chiffrée, pour savoir laquelle prendre." },
      { code: "purpose: data-encryption (AES-256-GCM)", note: "Un seul usage. Cette clé ne signe rien et n’en chiffre pas d’autre." },
      { code: "origin: HSM, non-exportable", note: "Née dans le module, elle n’en sort pas en clair. Les programmes lui envoient les calculs à faire." },
      { code: "state: deactivated since 2026-02-01", note: "Plus aucun chiffrement neuf. La clé suivante a pris le relais." },
      { code: "decrypt_until: 2029-02-01", note: "Trois ans de lecture après la fin du chiffrement. D’ici là, on rechiffre ce qui doit durer." },
      { code: "recovery: 3 of 5 custodians", note: "Trois porteurs de parts sur cinq pour restaurer la copie de secours. Une absence ne bloque rien." },
      { code: "owner: K. (architecture), reviewed 2026-11-04", note: "Une personne répond de la clé, et une date montre que la fiche est relue." },
    ] },
    further: [
      { ...NIST_KEYS, why: "La référence à connaître pour l’examen : états, durées d’usage, sauvegarde, destruction." },
      { name: "OWASP, Key Management Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html", why: "Les mêmes principes, traduits en gestes pour une application." },
      { name: "NIST SP 800-130", url: "https://csrc.nist.gov/pubs/sp/800/130/final", why: "Tout ce qu’un système de gestion de clés doit prévoir, sujet par sujet. Utile pour rédiger un cahier des charges." },
    ],
  },
  "cryptographie-quantique": {
    points: [
      { title: "Préparer un inventaire pour la migration", text: "Recensez les bibliothèques, certificats, équipements et dépendances partenaires qui devront évoluer. Vérifiez le support des standards publiés et planifiez des essais d’interopérabilité avant toute migration." },
      { title: "Le calendrier du NIST", text: "NIST IR 8547, publié en octobre 2026 : RSA, Diffie-Hellman et les courbes seront dépréciés après 2030, puis exclus de ses normes après 2035. L’administration américaine va plus vite pour ses systèmes les plus sensibles : fin 2030 pour l’échange de clés, fin 2031 pour la signature. Deux algorithmes sont encore en cours de normalisation : FN-DSA (tiré de Falcon, futur FIPS 206) et HQC." },
      { title: "Êtes-vous déjà en retard ?", text: "Additionnez la durée du secret et la durée de la migration. Si le total dépasse le temps qui reste avant une machine capable, il est déjà trop tard pour une partie des données. C’est l’inégalité de Mosca. Personne ne connaît la date : on agit donc sur les deux premiers nombres." },
      { title: "Tout devient plus lourd", text: "Une clé publique X25519 fait 32 octets. Avec ML-KEM-768 : 1 184 octets, puis 1 088 pour la réponse. Une signature Ed25519 fait 64 octets, une signature ML-DSA-65 en fait 3 309. Les chaînes de certificats et les petits appareils sont les premiers à le sentir." },
      { title: "L’hybride", text: "On combine un échange classique et ML-KEM : la session tient tant que l’un des deux tient. TLS 1.3 le permet avec X25519MLKEM768 (RFC 10024). Le NIST l’accepte sans l’imposer : c’est une étape, plus complexe à gérer, avant le tout post-quantique." },
      { title: "Grover, en pratique", text: "En théorie, Grover ramène 2^128 essais à 2^64 étapes. Mais ces étapes s’enchaînent et se répartissent mal entre plusieurs machines. AES-128 est donc présumé tenir assez longtemps. À l’examen, la parade attendue reste une clé plus longue : AES-256." },
      { title: "La place de QKD", text: "La distribution quantique de clés repère l’écoute grâce à la physique. Elle demande une liaison dédiée, une distance limitée, souvent des relais de confiance, et une authentification classique. Sa robustesse est difficile à évaluer, note le Centre canadien. Pour presque tous, la réponse est la cryptographie post-quantique." },
    ],
    specimen: { title: "Vérifier qu’un site négocie déjà l’hybride", lines: [
      { code: "openssl s_client -connect www.tamarin.example:443 </dev/null", note: "Une connexion TLS à la main. OpenSSL propose l’échange hybride depuis la version 3.5." },
      { code: "Peer signature type: ecdsa_secp256r1_sha256", note: "La signature du serveur reste classique. C’est moins urgent : on ne falsifie pas après coup une connexion terminée." },
      { code: "Negotiated TLS1.3 group: X25519MLKEM768", note: "L’échange de clés est hybride : X25519 et ML-KEM-768 ensemble. Ce trafic, enregistré aujourd’hui, résisterait à Shor." },
      { code: "New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384", note: "Le contenu est chiffré en AES-256-GCM, qui garde une marge face à Grover." },
    ] },
    further: [
      { name: "NIST IR 8547", url: "https://csrc.nist.gov/pubs/ir/8547/final", why: "La transition, algorithme par algorithme, avec les dates." },
      { name: "NIST FIPS 203", url: "https://csrc.nist.gov/pubs/fips/203/final", why: "ML-KEM, la norme à connaître en premier." },
      { name: "Centre canadien, feuille de route post-quantique (ITSM.40.001)", url: "https://www.cyber.gc.ca/fr/orientation/feuille-route-migration-vers-cryptographie-post-quantique-sein-gouvernement-canada-itsm40001", why: "En français : inventaire, plan, puis migration. Systèmes prioritaires fin 2031, les autres fin 2035." },
    ],
  },
  "attaques-chiffre": {
    points: [
      { title: "Examiner les contrôles du chiffrement", text: "Inventoriez les usages et vérifiez que les bibliothèques et versions sont prises en charge. Examinez qui peut configurer la cryptographie, comment les clés sont gérées et quels tests vérifient la bonne intégration." },
      { title: "Ce que valent 56 bits", text: "DES a 2^56 clés, soit 72 millions de milliards. En 1998, une machine construite pour cela a trouvé la bonne en 56 heures. À la même vitesse, 128 bits demanderaient des milliards de milliards d’années. D’où la règle : on n’attaque pas AES de front, on cherche une autre porte." },
      { title: "Différentielle et linéaire", text: "La cryptanalyse différentielle suit la façon dont une différence entre deux clairs se propage : elle a besoin de clairs choisis. La linéaire cherche des relations approchées entre des bits : des clairs connus lui suffisent. AES a été conçu pour résister aux deux." },
      { title: "Rencontre au milieu", text: "On chiffre depuis le clair, on déchiffre depuis le chiffré, et l’on cherche la valeur commune. Double DES tombe ainsi vers 2^57 opérations au lieu de 2^112, au prix d’une énorme mémoire. C’est la raison d’être de trois passages. Le nom ressemble à l’homme du milieu, l’idée n’a rien à voir." },
      { title: "L’oracle", text: "Un système qui répond seulement « bourrage incorrect » finit par déchiffrer à la place de l’attaquant, une question après l’autre. C’est une attaque à chiffré choisi. Parade : un mode authentifié, une seule réponse pour toutes les erreurs, et le même temps de réponse." },
      { title: "Le compte des anniversaires", text: "Avec 23 personnes, il y a déjà plus d’une chance sur deux que deux soient nées le même jour, car on compte les paires, pas les personnes. MD5 et ses 128 bits n’offraient donc que 64 bits contre les collisions, avant même que ses faiblesses propres ne l’achèvent." },
      { title: "Le seul chiffre prouvé incassable", text: "Le masque jetable (one-time pad) combine le message à une clé vraiment aléatoire, aussi longue que lui, secrète et employée une seule fois. Si une condition manque, la preuve tombe. Remettre de telles clés est lourd : tous les autres chiffres misent donc sur le facteur de travail (work factor), le temps et l’argent qu’il faudrait pour les casser." },
    ],
    specimen: { title: "Un oracle de bourrage, vu dans le journal du site", lines: [
      { code: "203.0.113.40 [12/Nov/2026:02:14:07 +0000] \"GET /dossier?t=9f1c…e0…5b HTTP/1.1\" 500", note: "Un jeton chiffré en CBC. Un octet de l’avant-dernier bloc a été retouché, la fin reste la même. Le serveur répond 500 : bourrage incorrect." },
      { code: "203.0.113.40 [12/Nov/2026:02:14:07 +0000] \"GET /dossier?t=9f1c…e1…5b HTTP/1.1\" 500", note: "Le même jeton, avec cet octet augmenté de 1 (e0 devient e1). Personne ne tape cela à la main." },
      { code: "203.0.113.40 [12/Nov/2026:02:14:08 +0000] \"GET /dossier?t=9f1c…e2…5b HTTP/1.1\" 403", note: "La réponse change : cette fois, le bourrage était correct. Cette différence est toute la fuite." },
      { code: "$ grep -c '^203.0.113.40 ' acces.log", note: "Compte les lignes de cette adresse. Il faut en moyenne 128 essais par octet deviné." },
      { code: "31876", note: "Des dizaines de milliers de demandes pour un seul jeton. Une limite par adresse et une alerte auraient suffi à le voir." },
    ] },
    further: [
      { name: "OWASP, Cryptographic Storage Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html", why: "Les choix qui évitent ces erreurs dans une application : algorithme, mode, aléa, clés." },
      { name: "Cryptopals", url: "https://cryptopals.com/", why: "Des exercices gratuits, en anglais, pour casser soi-même ECB, CBC et RSA mal employés." },
      { name: "The ROBOT Attack", url: "https://robotattack.org/", why: "Une attaque à chiffré choisi de 1998, retrouvée sur de grands sites en 2017." },
    ],
  },
  "canaux-auxiliaires": {
    points: [
      { title: "Choisir et maintenir une implémentation éprouvée", text: "Vérifiez les recommandations et les mises à jour du fournisseur pour votre contexte matériel. Limitez les accès aux équipements et utilisez les fonctions de bibliothèque destinées à manipuler les secrets." },
      { title: "Lire une courbe de courant", text: "L’analyse simple (SPA) regarde une seule courbe : une opération de plus apparaît, et l’on lit un bit de la clé. L’analyse différentielle (DPA) fait la statistique de milliers de courbes pour en sortir un signal noyé dans le bruit. Ajouter du bruit gêne la seconde sans l’arrêter." },
      { title: "À travers le réseau aussi", text: "En 2003, Brumley et Boneh ont retrouvé la clé RSA d’un serveur en mesurant ses temps de réponse sur un réseau local. En 2023, Marvin a montré que l’ancien bourrage RSA fuyait encore par le temps dans de nombreuses bibliothèques." },
      { title: "Le voisin de processeur", text: "Deux programmes partagent un cache. L’un devine, au temps d’accès, quelles cases l’autre a lues. Spectre y ajoute l’exécution spéculative. Parades : instructions AES du processeur, code sans accès mémoire dépendant de la clé, et machines séparées pour les secrets les plus sensibles." },
      { title: "Une erreur bien placée", text: "Pour aller plus vite, RSA calcule en deux moitiés. Si une seule est faussée pendant une signature, le résultat erroné peut suffire à retrouver la clé. Parade : vérifier sa propre signature avant de la rendre." },
      { title: "TEMPEST, hors des films", text: "Écrans, câbles et claviers rayonnent. En 1985, Wim van Eck a montré la lecture d’un écran à distance avec peu de matériel. On répond par la distance, le blindage, le filtrage des câbles et le zonage des locaux, selon la sensibilité de ce qui s’affiche." },
      { title: "Les niveaux de FIPS 140-3", text: "Quatre niveaux. Le niveau 2 demande que l’ouverture laisse des traces. Le niveau 3 ajoute une réaction : ouvrir le boîtier efface les secrets. Le module y est aussi testé, ou protégé, hors de ses limites de tension et de température. Au niveau 4, cette protection est obligatoire, avec une parade à l’injection de fautes." },
    ],
    specimen: { title: "Deux façons de comparer un jeton, en Python", lines: [
      { code: "def same(a, b):", note: "La version naïve. Elle donne le bon résultat, mais elle parle trop." },
      { code: "    if len(a) != len(b): return False", note: "La longueur se devine ici. C’est en général acceptable : la longueur d’un jeton est publique." },
      { code: "    for x, y in zip(a, b):", note: "On compare octet par octet, depuis le début." },
      { code: "        if x != y: return False", note: "La fuite est là : on sort à la première différence. Plus le début est juste, plus la réponse tarde." },
      { code: "    return True", note: "Atteint seulement quand tout est bon." },
      { code: "hmac.compare_digest(received, expected)", note: "La version de la bibliothèque standard. Son temps ne dépend pas de l’endroit où les deux valeurs diffèrent." },
    ] },
    further: [
      { name: "The Marvin Attack", url: "https://people.redhat.com/~hkario/marvin/", why: "Une fuite de temps moderne, expliquée avec ses mesures et ses parades." },
      { name: "MITRE CWE-208", url: "https://cwe.mitre.org/data/definitions/208.html", why: "La faiblesse « écart de temps observable », avec des exemples de code." },
      { name: "NIST FIPS 140-3", url: "https://csrc.nist.gov/pubs/fips/140-3/final", why: "La norme des modules cryptographiques. Elle prend en compte les attaques non invasives, comme la mesure du courant." },
    ],
  },
  "homme-milieu": {
    points: [
      { title: "Contrôler les échecs de validation", text: "Une erreur de certificat ou d’identité doit interrompre la connexion sensible. Prévoyez comment diagnostiquer ces échecs et comment distinguer un certificat expiré, un nom inattendu et une chaîne qui ne correspond pas à vos points de confiance." },
      { title: "Comment on se place au milieu", text: "Sur un réseau local : de fausses réponses ARP ou DHCP. En Wi-Fi : un faux point d’accès. Plus loin : un DNS détourné, une route Internet annoncée à tort. Une fois sur le chemin, l’intrus peut lire, modifier, retarder ou jeter." },
      { title: "Retirer le chiffrement", text: "Awa tape l’adresse sans https. L’intrus garde avec elle une page en HTTP, et parle HTTPS avec le site (SSL stripping). HSTS (RFC 6797) ordonne au navigateur de n’utiliser que HTTPS pendant une durée donnée. La première visite reste exposée, sauf si le site figure dans la liste préchargée." },
      { title: "La rétrogradation", text: "POODLE (2014) profitait de navigateurs qui redescendaient à SSL 3.0 après un échec. TLS 1.3 couvre toute la négociation par sa signature, et le serveur glisse une marque dans son nombre aléatoire quand il redescend. Un client récent repère alors la manœuvre." },
      { title: "Le rejeu, et les données trop pressées", text: "TLS 1.3 permet d’envoyer des données dès le premier message (0-RTT). Elles peuvent être rejouées par quelqu’un qui les a captées. On les réserve à des demandes sans effet, comme lire une page, et non à un virement." },
      { title: "Épingler une clé", text: "Une application peut n’accepter qu’une clé précise (pinning). C’est solide face à une autorité trompée, mais un renouvellement mal préparé coupe tous les utilisateurs. On prévoit une clé de secours. Les navigateurs, eux, ont abandonné l’épinglage par en-tête (HPKP)." },
      { title: "L’inspection autorisée", text: "Une entreprise qui déchiffre le trafic sortant fait un homme du milieu voulu : son autorité interne est installée sur les postes. Il faut un cadre écrit, informer le personnel, écarter certains sites comme la banque ou la santé, et garder la clé de cette autorité comme un trésor." },
    ],
    specimen: { title: "Un intrus sur la ligne, vu du poste", lines: [
      { code: "openssl s_client -connect www.tamarin.example:443 -servername www.tamarin.example", note: "Une connexion TLS à la main, pour voir le certificat reçu. L’option -servername dit quel site on demande." },
      { code: "verify error:num=20:unable to get local issuer certificate", note: "Le verdict arrive d’abord : la chaîne ne remonte à aucune racine connue du poste." },
      { code: " 0 s:CN=www.tamarin.example", note: "Le nom demandé (s pour sujet). Il a l’air juste : n’importe qui peut l’écrire dans un certificat." },
      { code: "   i:O=Passerelle 7F2", note: "L’émetteur (i pour issuer) est inconnu. Le vrai site est signé par une autorité publique." },
      { code: "Verify return code: 21 (unable to verify the first certificate)", note: "Le résumé, à la fin. Un navigateur affiche ici son avertissement. L’outil, lui, continue : il sert à diagnostiquer." },
      { code: "Strict-Transport-Security: max-age=31536000; includeSubDomains", note: "L’en-tête HSTS du vrai site : HTTPS seulement, pendant un an. Avec lui, le navigateur ne propose plus de passer outre l’avertissement." },
    ] },
    further: [
      { name: "MITRE ATT&CK, T1557", url: "https://attack.mitre.org/techniques/T1557/", why: "Les techniques observées, les groupes qui s’en servent et les parades." },
      { name: "RFC 6797, HSTS", url: "https://www.rfc-editor.org/rfc/rfc6797", why: "L’en-tête, ses menaces visées et ses limites." },
      { name: "Centre canadien, protocoles réseau (ITSP.40.062)", url: "https://www.cyber.gc.ca/fr/orientation/conseils-sur-la-configuration-securisee-des-protocoles-reseau-itsp40062", why: "En français : quelles versions et quels réglages de TLS garder." },
    ],
  },
  rancongiciel: {
    points: [
      { title: "Définir les conditions de remise en service", text: "Isolez les systèmes affectés selon le plan de réponse. Avant de les reconnecter, vérifiez la restauration, les autorisations et les traces utiles à l’enquête. Conservez un suivi distinct de la récupération et d’une éventuelle fuite." },
      { title: "Pourquoi la clé est introuvable", text: "Le programme chiffre les fichiers avec des clés symétriques, tirées sur place. Il protège ensuite ces clés avec une clé publique qu’il transporte. La clé privée reste chez l’attaquant. Quand la réalisation est mauvaise, un outil gratuit existe parfois : No More Ransom les rassemble." },
      { title: "Un métier à plusieurs", text: "Ceux qui écrivent le programme ne sont pas toujours ceux qui attaquent. En ransomware as a service, des affiliés le louent et reversent une part. D’autres vendent des accès déjà ouverts. Un accès volé peut donc dormir avant de servir : le trouver à temps évite la suite." },
      { title: "Une copie que l’administrateur ne peut pas effacer", text: "L’attaquant finit souvent administrateur du domaine. Les sauvegardes doivent donc échapper à ce compte : autre annuaire, autres identifiants, support hors ligne ou verrouillé contre l’effacement pendant une durée fixe. Et l’on s’entraîne à restaurer, en chronométrant." },
      { title: "Restaurer sans ramener l’intrus", text: "La sauvegarde de la veille contient peut-être déjà la porte dérobée. On cherche la date d’entrée, on repart de systèmes sains, on remet l’annuaire d’abord, on change les secrets, puis on ramène les données dans l’ordre fixé par l’analyse d’impact." },
      { title: "Payer : ce que la direction doit savoir", text: "La clé reçue peut être lente ou abîmer des fichiers. Si le groupe est sous sanctions, l’OFAC peut punir le paiement, même fait sans le savoir (strict liability). Signaler vite l’attaque au FBI (IC3) ou à CISA, et coopérer, joue en votre faveur. Prévenez aussi l’assureur, comme le contrat le demande. Un assureur sous licence à New York déclare en plus tout paiement sous 24 heures (NYDFS)." },
      { title: "Une violation de données, aussi", text: "Des données de santé chiffrées par l’attaquant sont présumées violées, sauf si une analyse des risques montre une faible probabilité de compromission (HIPAA). La mutuelle prévient alors les personnes au plus tard 60 jours après la découverte, et le HHS. Au Québec, si le risque de préjudice est sérieux, elle avise la CAI et les personnes avec diligence." },
    ],
    specimen: { title: "Les heures d’avant, dans les journaux Windows et réseau", lines: [
      { code: "Ven 23:41  4624  type=10  svc-vpn  203.0.113.50", note: "Ouverture de session à distance (type 10, bureau à distance) par un compte de service, depuis Internet. Ce compte ne devrait jamais ouvrir de bureau." },
      { code: "Sam 00:26  4728  svc-vpn -> Admins du domaine", note: "Ajout à un groupe global de sécurité. L’intrus vient de prendre les clés de la maison." },
      { code: "Sam 01:10  flux  SRV-FICHIERS -> 198.51.100.23  412 Go", note: "La copie part vers l’extérieur. C’est le dernier moment où l’on peut encore éviter le chantage à la publication." },
      { code: "Sam 03:02  7045  service installé : updsvc", note: "Un nouveau service sur un serveur, à trois heures du matin, sans changement prévu." },
      { code: "Sam 03:05  4688  vssadmin.exe", note: "L’outil qui gère les copies instantanées de Windows. Les attaquants s’en servent pour les supprimer avant de chiffrer." },
      { code: "Sam 03:09  1102  journal de sécurité effacé", note: "L’effacement laisse lui-même une trace. Les copies envoyées au SIEM, elles, sont intactes." },
    ] },
    further: [
      { name: "CISA, StopRansomware", url: "https://www.cisa.gov/stopransomware", why: "Le guide américain, la liste de réaction et l’endroit où signaler une attaque." },
      { name: "NIST IR 8374 Rev. 1", url: "https://csrc.nist.gov/pubs/ir/8374/r1/final", why: "Le risque de rançongiciel rangé selon le cadre CSF, version de juin 2026." },
      { name: "No More Ransom", url: "https://www.nomoreransom.org/fr/index.html", why: "Reconnaître une famille et chercher un outil de déchiffrement gratuit." },
    ],
  },
  "zero-day": {
    points: [
      { title: "Baliser les mesures compensatoires", text: "Documentez les ressources exposées, les protections temporaires et les critères de retrait de ces protections. Vérifiez régulièrement les annonces du fournisseur et validez le correctif avant de rétablir la configuration normale." },
      { title: "Quand le correctif arme les autres", text: "Un correctif publié se compare à la version d’avant : la différence montre où était la faille. Des attaquants en tirent un outil en quelques jours, parfois en quelques heures. Le danger pour tous monte donc juste après la publication. D’où l’intérêt d’un processus d’urgence déjà écrit." },
      { title: "Gravité, probabilité, constat", text: "CVSS mesure la gravité. EPSS estime la probabilité d’une exploitation dans les trente jours. KEV constate qu’elle a déjà eu lieu. Aucun des trois ne connaît votre maison : on y ajoute l’exposition du système et la valeur de ce qu’il porte." },
      { title: "La règle américaine de 2026", text: "La directive BOD 26-04 de juin 2026 remplace BOD 22-01 pour les agences civiles fédérales. Le délai dépend de quatre questions : exposé à Internet, présent dans KEV, attaque automatisable, contrôle total ou partiel. Au plus court : trois jours, avec recherche de compromission. Ailleurs, c’est un modèle, pas une obligation." },
      { title: "Le correctif virtuel", text: "Une règle de pare-feu applicatif ou d’IPS bloque la forme connue de l’attaque (virtual patching). Elle achète du temps, pas la sécurité : une variante peut passer. On la garde jusqu’à ce que le vrai correctif soit posé et vérifié." },
      { title: "Corriger ne chasse personne", text: "Le correctif ferme la porte, il ne fait pas sortir celui qui est entré. Après un zero-day, on cherche des traces depuis le début de l’exploitation, on ferme les sessions ouvertes et l’on change les secrets que l’équipement contenait." },
      { title: "Savoir si l’on est touché", text: "En décembre 2021, avec Log4Shell, beaucoup d’équipes ont surtout perdu du temps à chercher où se trouvait la bibliothèque. Un inventaire à jour et une nomenclature logicielle (SBOM) répondent en quelques minutes." },
    ],
    specimen: { title: "Une fiche du catalogue KEV : Log4Shell", lines: [
      { code: "\"cveID\": \"CVE-2021-44228\"", note: "L’identifiant commun, à chercher dans votre inventaire et vos outils de scan." },
      { code: "\"vendorProject\": \"Apache\", \"product\": \"Log4j2\"", note: "Une bibliothèque, cachée dans des centaines de produits. Le nom affiché du logiciel ne la montre pas." },
      { code: "\"dateAdded\": \"2021-12-10\"", note: "Le jour de l’ajout au catalogue. À cette date, l’exploitation est constatée, pas supposée." },
      { code: "\"dueDate\": \"2021-12-24\"", note: "L’échéance pour les agences fédérales américaines : deux semaines, selon la règle de l’époque." },
      { code: "\"knownRansomwareCampaignUse\": \"Known\"", note: "Des rançongiciels s’en sont servis. Un bon argument devant la direction pour passer en priorité." },
      { code: "\"forensicTriage\": \"No\"", note: "« Yes » demande, en plus du correctif, de chercher si le système a déjà été compromis." },
    ] },
    further: [
      { name: "CISA, catalogue KEV", url: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog", why: "La liste à jour, téléchargeable, et les critères pour y entrer." },
      { name: "CISA, BOD 26-04", url: "https://www.cisa.gov/news-events/directives/bod-26-04-prioritizing-security-updates-based-risk", why: "Le tableau des délais, à adapter à votre organisation." },
      { name: "Centre canadien, alertes et avis", url: "https://www.cyber.gc.ca/fr/alertes-avis", why: "Les failles exploitées et les correctifs à poser, en français." },
    ],
  },
};
