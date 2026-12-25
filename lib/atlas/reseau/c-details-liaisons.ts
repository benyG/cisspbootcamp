import type { Details } from "../types";

/** Domain 4, "Allons dans les détails". Room: liaisons. Merged by c-details.ts. */

export const nist = (n: string, path: string) => ({ name: `NIST SP ${n}`, url: `https://csrc.nist.gov/pubs/sp/${path}/final` });
export const rfc = (n: number, name: string) => ({ name: `RFC ${n}, ${name}`, url: `https://www.rfc-editor.org/rfc/rfc${n}` });

export const DETAILS_LIAISONS: Record<string, Details> = {
  tls: {
    points: [
      { title: "Vérifier le résultat côté client", text: "Le serveur peut présenter un certificat alors que le nom attendu ou la chaîne ne correspond pas. Le client doit traiter cet écart comme un échec de vérification et donner un diagnostic exploitable sans accepter la connexion." },
      { title: "Ce que la version 1.3 a retiré", text: "Plus d’échange de clé RSA statique : il permettait de tout relire après le vol de la clé du serveur. Plus de CBC, de RC4, de compression ni de renégociation. Il ne reste que des chiffrements authentifiés (AEAD), comme AES-GCM et ChaCha20-Poly1305. En TLS 1.2, il faut les imposer soi-même. La norme en vigueur est la RFC 9846 (juillet 2026). L’examen peut encore citer la RFC 8446, qu’elle remplace." },
      { title: "Des certificats de plus en plus courts", text: "Pour un certificat public, la durée maximale est passée de 398 à 200 jours le 15 mars 2026. Elle sera de 100 jours en mars 2027, puis de 47 jours en mars 2029. À ce rythme, on ne renouvelle plus à la main. Il faut un inventaire et un automate, par exemple avec le protocole ACME." },
      { title: "La reprise sans attente (0-RTT)", text: "Un client déjà venu peut envoyer sa demande avec son tout premier message. Un tiers qui enregistre ce message peut le rejouer tel quel. On réserve donc cette option aux lectures sans effet, jamais à un paiement ou à une commande. Beaucoup de serveurs la laissent éteinte." },
      { title: "Empêcher le retour en arrière", text: "Un intrus sur le trajet voudrait forcer une version plus faible (downgrade attack). En TLS 1.3, toute la négociation est couverte par la signature et par la confirmation finale : la retoucher coupe la connexion. HSTS complète côté web. Le navigateur retient que ce site ne se visite qu’en HTTPS." },
      { title: "Quand le client présente aussi un certificat", text: "Le TLS mutuel (mTLS) sert surtout entre serveurs, avec des partenaires ou pour des appareils gérés. Un mot de passe volé ne suffit plus. Le prix est l’entretien : émettre, renouveler, révoquer. Un certificat client expiré un dimanche arrête un service aussi sûrement qu’une panne." },
      { title: "Ce qu’un tiers voit encore", text: "Sur le trajet : les adresses IP, l’heure, la taille des échanges, et souvent le nom du site (SNI). L’extension ECH (RFC 9849, mars 2026) le chiffre, si le site et le navigateur l’emploient. Un proxy d’inspection va plus loin : il termine TLS, lit, et ouvre une seconde connexion. Le poste doit faire confiance à son autorité interne. Un certificat épinglé ou le mTLS y font souvent obstacle." },
    ],
    specimen: { title: "Un serveur nginx bien réglé", lines: [
      { code: "ssl_protocols TLSv1.2 TLSv1.3;", note: "Les deux seules versions admises. TLS 1.0 et 1.1 ne sont pas dans la liste, donc pas proposées." },
      { code: "ssl_ciphers ECDHE+AESGCM:ECDHE+CHACHA20;", note: "Pour TLS 1.2 seulement : clé éphémère et chiffrement authentifié. Les suites de TLS 1.3 sont déjà toutes de ce type." },
      { code: "ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;", note: "L’échange hybride d’abord (RFC 10024, août 2026) : classique et résistant au quantique, il faudrait casser les deux. Les autres clients prennent le classique. Demande une bibliothèque récente, comme OpenSSL 3.5." },
      { code: "ssl_certificate /etc/ssl/portail-complet.pem;", note: "Le certificat du site, suivi des certificats intermédiaires. Un intermédiaire oublié fait échouer certains clients seulement." },
      { code: "ssl_certificate_key /etc/ssl/portail.key;", note: "La clé privée. Lisible par l’administrateur du système seul, jamais dans un dépôt de code." },
      { code: "ssl_early_data off;", note: "Pas de reprise 0-RTT : aucune demande ne peut être rejouée par ce moyen." },
      { code: "add_header Strict-Transport-Security \"max-age=31536000\" always;", note: "HSTS : pendant un an, le navigateur n’essaie plus la version non chiffrée du site." },
    ] },
    further: [
      { ...nist("800-52 Rev. 2", "800/52/r2"), why: "Versions, suites et extensions, avec un avis clair sur chacune. Le guide date de 2019." },
      { ...rfc(9846, "TLS 1.3"), why: "Le texte en vigueur depuis juillet 2026. Il remplace la RFC 8446, pour la même version 1.3 du protocole." },
      { ...rfc(8996, "fin de TLS 1.0 et 1.1"), why: "Quelques pages, avec les raisons du retrait." },
    ],
  },
  ipsec: {
    points: [
      { title: "Identifier la terminaison de la protection", text: "Prenez un paquet et localisez les équipements entre lesquels la protection est appliquée. Vérifiez quelle visibilité subsiste avant l’entrée et après la sortie du tunnel." },
      { title: "L’association de sécurité", text: "Une SA réunit un algorithme, des clés et une durée, pour un seul sens. Le destinataire la retrouve grâce au SPI, un numéro placé dans l’en-tête du paquet. Deux tables guident la machine : la politique (SPD) dit quel trafic protéger, l’autre (SAD) garde les associations actives." },
      { title: "Pourquoi AH et le NAT se contrarient", text: "AH calcule son contrôle sur les adresses IP, que le NAT réécrit. À l’arrivée, le calcul ne tombe plus juste et le paquet est écarté. ESP ne couvre pas l’en-tête extérieur. Mais il n’a pas de ports, dont le NAT a besoin pour partager une adresse : on l’enveloppe alors dans UDP 4500 (NAT-T)." },
      { title: "IKE, de la version 1 à la version 2", text: "IKEv2 établit la première association en quatre messages : IKE_SA_INIT convient des clés, IKE_AUTH prouve les identités. IKEv1 est déprécié depuis 2023 (RFC 9395). L’examen peut encore citer ses deux phases et son mode agressif, qui avec une clé partagée laisse de quoi chercher cette clé hors ligne." },
      { title: "Le rejeu et les paquets trop gros", text: "Chaque paquet porte un numéro de séquence. Une fenêtre glissante, de 64 paquets par défaut selon la norme, écarte ceux déjà vus. Le tunnel ajoute aussi des dizaines d’octets à chaque paquet. Si la taille maximale n’est pas ajustée, les petits messages passent et les gros disparaissent : une panne classique." },
      { title: "Quels algorithmes en 2026", text: "AES-GCM chiffre et contrôle à la fois : c’est le premier choix. 3DES est déconseillé, HMAC-MD5 interdit. Pour l’intégrité seule, la norme préfère ESP sans chiffrement à AH. La liaison peut ajouter un échange de clé résistant au quantique (RFC 9370), par exemple avec ML-KEM, la norme FIPS 203 du NIST." },
      { title: "Avec d’autres protocoles", text: "L2TP crée un tunnel mais ne chiffre rien : on le trouve donc dans IPsec (L2TP/IPsec). GRE transporte le multicast et le routage, là encore sans chiffrement. TLS protège une connexion d’application, IPsec tout le trafic IP choisi, sans que l’application le sache. MACsec agit plus bas, sur un seul lien Ethernet." },
    ],
    specimen: { title: "Relier deux sites avec strongSwan (swanctl.conf)", lines: [
      { code: "version = 2", note: "IKEv2 et rien d’autre. À zéro, valeur par défaut, le service accepterait aussi IKEv1." },
      { code: "local_addrs = 203.0.113.10", note: "L’adresse publique du siège. L’autre bout, 198.51.100.20, est dans « remote_addrs »." },
      { code: "proposals = aes256gcm16-prfsha384-ecp384", note: "Pour protéger IKE lui-même : AES-GCM de 256 bits, dérivation SHA-384, échange de clé sur la courbe P-384." },
      { code: "local { auth = pubkey }", note: "Le siège se présente avec un certificat. Une clé partagée faible serait le maillon fragile du tunnel." },
      { code: "local_ts = 10.30.0.0/24", note: "Le trafic protégé, côté siège. L’autre bout doit annoncer le même réseau comme distant : un écart est une cause d’échec fréquente." },
      { code: "esp_proposals = aes256gcm16-ecp384", note: "Pour les données. La courbe à la fin demande un nouvel échange à chaque renouvellement, donc la confidentialité persistante." },
      { code: "mode = tunnel", note: "Le paquet d’origine est enfermé en entier. Les adresses internes ne se lisent pas sur Internet." },
      { code: "start_action = trap", note: "Le premier paquet concerné déclenche le tunnel. Rien ne part en clair en attendant." },
    ] },
    further: [
      { name: "NIST FIPS 203, ML-KEM", url: "https://csrc.nist.gov/pubs/fips/203/final", why: "L’échange de clé prévu pour résister à un ordinateur quantique." },
      { ...nist("800-77 Rev. 1", "800/77/r1"), why: "Le guide des VPN IPsec, avec des cas complets et les erreurs fréquentes." },
      { ...rfc(4301, "architecture d’IPsec"), why: "La référence pour les associations, la politique et le traitement d’un paquet." },
    ],
  },
  "acces-distant": {
    points: [
      { title: "Traiter l’accès à une application comme un périmètre", text: "Exigez les preuves adaptées au risque et associez l’accès à une ressource identifiée. Vérifiez que la connectivité fournie ne permet pas d’atteindre d’autres services qui n’ont pas été approuvés." },
      { title: "Tunnel partagé : bien poser la question", text: "Le poste touche à la fois Internet et la maison. Un intrus sur le poste a donc un chemin vers l’intérieur, et la navigation échappe au filtrage du siège. En échange, la visioconférence ne fait plus le détour. Un choix courant : tunnel complet par défaut, avec une courte liste de services de confiance en direct." },
      { title: "Le VPN est lui-même une cible", text: "Sa passerelle est exposée jour et nuit, et plusieurs vagues d’intrusions sont passées par une faille de ce type d’équipement. Correctifs en urgence, console d’administration absente d’Internet, comptes inutilisés fermés. Après une faille exploitée, on renouvelle aussi les sessions et les secrets : le correctif seul ne chasse pas l’intrus." },
      { title: "SSH, dans les deux sens de la preuve", text: "Le serveur prouve son identité par sa clé d’hôte. À la première connexion, l’outil demande de comparer une empreinte : répondre « oui » sans regarder ouvre la porte à un homme du milieu. L’administrateur prouve la sienne par une clé, protégée par une phrase secrète ou gardée dans une clé matérielle." },
      { title: "Bureau à distance, VDI et presse-papiers", text: "Le bureau virtuel garde les données au centre de données. Elles sortent quand même si le presse-papiers, l’imprimante ou les disques locaux sont partagés. Une capture d’écran reste toujours possible. RDP se place derrière une passerelle avec plusieurs facteurs et l’authentification préalable (NLA)." },
      { title: "Administrer un équipement réseau", text: "Une voie séparée du trafic des utilisateurs (out-of-band) permet d’intervenir même quand le réseau est en panne ou attaqué. Un modem ou un lien 4G de secours en fait partie, donc il se protège aussi. HTTPS, SSH et SNMPv3 : jamais Telnet, FTP ni TFTP sur un réseau traversé par d’autres." },
      { title: "Les vieux sigles de l’examen", text: "PAP envoie le mot de passe en clair. CHAP répond à un défi sans l’envoyer. PPTP est cassé. L2TP ne chiffre pas seul. Le rappel automatique (callback) appelait un numéro connu : il prouvait un lieu, pas une personne. RADIUS et TACACS+ centralisent toujours l’authentification de ces accès." },
      { title: "Le bureau à la maison", text: "En télétravail, l’entreprise ne choisit ni la pièce, ni le Wi-Fi, ni les voisins d’écran. La politique dit donc quel appareil est permis, comment il se verrouille, ce que l’on imprime, et qui appeler en cas de vol. Le disque est chiffré. Un ordinateur personnel ouvre au mieux un bureau virtuel, qui garde les données au centre." },
    ],
    specimen: { title: "Passer par le bastion, dans ~/.ssh/config", lines: [
      { code: "Host bastion", note: "Un raccourci. Les lignes qui suivent valent pour lui seul." },
      { code: "    HostName bastion.tamarin.example", note: "Le seul serveur d’administration joignable de l’extérieur." },
      { code: "    User paul.adm", note: "Un compte d’administration à son nom, distinct de celui avec lequel Paul lit ses courriels." },
      { code: "    IdentityFile ~/.ssh/id_ed25519_sk", note: "Une clé liée à un support matériel : « sk » veut dire security key. Le fichier copié seul ne sert à rien." },
      { code: "Host srv-*", note: "Tous les serveurs internes dont le nom commence par « srv- »." },
      { code: "    ProxyJump bastion", note: "La connexion rebondit sur le bastion, chiffrée jusqu’au serveur final. Le bastion ne voit pas le contenu : s’il faut enregistrer la session, il doit la terminer lui-même." },
      { code: "    ForwardAgent no", note: "Un administrateur du serveur distant ne peut pas emprunter vos clés pendant votre session." },
      { code: "    StrictHostKeyChecking yes", note: "Serveur inconnu ou clé d’hôte changée : la connexion s’arrête, sans poser de question." },
    ] },
    further: [
      { name: "NIST IR 7966", url: "https://csrc.nist.gov/pubs/ir/7966/final", why: "Les clés SSH, des personnes et des programmes : les recenser, les limiter, les renouveler." },
      { ...nist("800-46 Rev. 2", "800/46/r2"), why: "Les quatre façons de donner un accès distant, et la politique de télétravail." },
    ],
  },
  "voix-visio": {
    points: [
      { title: "Surveiller la qualité et les limites d’accès", text: "Vérifiez séparément l’identité des interlocuteurs, les permissions de rejoindre la conférence et la qualité du flux média. Une bonne qualité d’appel ne renseigne pas sur l’identité des participants." },
      { title: "D’où vient la clé de SRTP", text: "Deux méthodes. SDES écrit la clé dans le message SIP : elle n’a de valeur que si SIP circule dans TLS, et chaque serveur du trajet la lit. DTLS-SRTP la négocie directement sur le chemin de la voix. SIP ne transporte alors qu’une empreinte. Le web (WebRTC) impose cette seconde méthode." },
      { title: "Un réseau à part, et une frontière", text: "Le VLAN de voix évite qu’un poste écoute ou sature les appels. Un logiciel de téléphonie sur ordinateur brouille cette séparation : le poste a besoin des deux réseaux. Vers l’opérateur, un contrôleur de session (SBC) termine les appels, cache le plan interne et filtre les messages SIP malformés." },
      { title: "La fraude de nuit", text: "Un accès trouvé, souvent une boîte vocale au code d’usine ou un compte SIP faible, puis des milliers de minutes vers des numéros surtaxés. La facture arrive avant l’alerte. Parades : destinations internationales fermées par défaut, plafond quotidien, transfert vers l’extérieur interdit depuis la messagerie, alerte hors des heures." },
      { title: "Disponibilité et appels de secours", text: "Un téléphone IP dépend du réseau et du courant, souvent fourni par le commutateur (PoE). Panne d’électricité : plus d’appel, sauf onduleur et ligne de secours. Il faut aussi que les secours reçoivent la bonne adresse, y compris pour un télétravailleur. Un flot d’appels peut enfin bloquer un standard (TDoS)." },
      { title: "Ce que chiffre une réunion", text: "Par défaut, la plupart des services chiffrent jusqu’à leurs serveurs, qui mélangent ou relaient les flux. Le chiffrement de bout en bout existe souvent en option, au prix de l’enregistrement ou de l’accès par téléphone. Un robot de transcription est un participant de plus : qui l’a invité, où va le texte ?" },
      { title: "Authentifier l’appelant", text: "Avec STIR/SHAKEN, l’opérateur de départ signe le numéro affiché, et celui d’arrivée vérifie la signature. La loi américaine TRACED (2019) a conduit la FCC à l’imposer aux opérateurs, sur leurs réseaux IP. Un appel qui passe par un vieux réseau téléphonique peut perdre sa signature. Et cela atteste un numéro, jamais l’intention de celui qui parle." },
      { title: "La salle de réunion est un appareil", text: "Caméra, micro, écran partagé, tablette au mur : une salle équipée est un ordinateur connecté, à portée de tous ceux qui passent. On change le mot de passe d’usine, on met à jour, on la place dans un réseau à part. La réponse automatique est coupée, la caméra a un cache, et l’on efface le tableau en sortant." },
    ],
    specimen: { title: "Un appel qui se prépare : SIP et sa description SDP", lines: [
      { code: "INVITE sips:310@voix.tamarin.example SIP/2.0", note: "La demande d’appel. « sips: » exige TLS à chaque étape de la signalisation." },
      { code: "Via: SIP/2.0/TLS 10.50.0.24:5061;branch=z9hG4bK7c1", note: "Le chemin suivi, pour que la réponse revienne. On y lit une adresse interne : le SBC la retire vers l’extérieur." },
      { code: "From: \"Awa\" <sips:204@voix.tamarin.example>;tag=88a1", note: "Le nom affiché est choisi par l’appelant. Seule l’authentification faite par le serveur lui donne de la valeur." },
      { code: "Content-Type: application/sdp", note: "La suite décrit le média. SIP ouvre l’appel, SDP dit comment parler." },
      { code: "m=audio 40012 UDP/TLS/RTP/SAVP 8", note: "Le port, puis le profil. Le « S » de SAVP veut dire sécurisé ; « RTP/AVP » annoncerait une voix en clair. 8 est le codec G.711." },
      { code: "a=fingerprint:sha-256 4A:AD:B9:...:5C", note: "L’empreinte du certificat attendu dans la négociation DTLS. Elle relie la voix à cette signalisation." },
      { code: "a=setup:actpass", note: "L’appelant accepte de commencer la négociation DTLS ou d’attendre : l’autre choisit." },
    ] },
    further: [
      { ...nist("800-58", "800/58"), why: "Cloisonnement, terminaux et serveur d’appel. Le guide date de 2005, ses principes tiennent." },
      { name: "STIR/SHAKEN, 47 CFR 64.6301", url: "https://www.law.cornell.edu/cfr/text/47/64.6301", why: "Ce que chaque opérateur doit signer et vérifier, depuis le 30 juin 2021." },
      { ...rfc(3711, "SRTP"), why: "Ce que SRTP chiffre, ce qu’il authentifie, et ce qu’il laisse lisible : l’en-tête RTP." },
    ],
  },
  "courriel-authentifie": {
    points: [
      { title: "Lire l’alignement et les rapports", text: "Vérifiez que l’identité authentifiée par SPF ou DKIM s’aligne sur le domaine visible selon la politique DMARC. Lisez les rapports agrégés pour repérer les expéditeurs légitimes qui doivent être configurés avant de renforcer l’application." },
      { title: "Aligné, un peu ou tout à fait", text: "En mode souple (relaxed), le réglage par défaut, « news.tamarin.example » est aligné avec « tamarin.example » : c’est la même organisation. En mode strict, les deux noms doivent être identiques. Depuis mai 2026, la norme trouve l’organisation en remontant le DNS (tree walk), et non plus avec une liste publique de suffixes." },
      { title: "Ce qui a changé dans DMARC en 2026", text: "La RFC 9989 remplace la RFC 7489. L’étiquette « pct » disparaît. « t=y » signale un essai : le destinataire applique la consigne d’un cran en dessous. « np » vise les sous-domaines qui n’existent pas. Beaucoup de documents, et sans doute des questions d’examen, décrivent encore l’ancienne version." },
      { title: "Transferts et listes de diffusion", text: "Un transfert change le serveur qui envoie : SPF échoue souvent. Une liste ajoute un pied de page : la signature DKIM ne tient plus. Un message honnête finit alors en échec. La norme déconseille « reject » aux domaines dont les personnes écrivent à des listes. Elle interdit au destinataire de rejeter sur ce seul motif, et constate que beaucoup le font encore." },
      { title: "Les limites de SPF", text: "Un seul enregistrement SPF par nom. Dix recherches DNS au plus pour l’évaluer : quelques prestataires ajoutés avec « include » et l’on dépasse. Le résultat devient une erreur permanente, donc plus de réussite SPF. « ~all » marque les autres serveurs comme suspects, « -all » déclare qu’ils n’ont pas le droit. Avec « p=reject », la norme DMARC demande de ne pas compter sur SPF seul." },
      { title: "Entretenir DKIM", text: "Clé RSA de 2048 bits recommandée, 1024 au minimum. Le sélecteur permet d’avoir plusieurs clés, une par prestataire, et de les remplacer sans coupure. Une signature valide dit qu’un domaine prend le message à son compte. Elle ne dit rien de l’honnêteté de son contenu." },
      { title: "Chiffrer le trajet, chiffrer le message", text: "Entre serveurs, STARTTLS chiffre si les deux le veulent bien. MTA-STS ou DANE le rendent obligatoire. S/MIME va plus loin : on signe avec sa clé privée, on chiffre avec la clé publique du destinataire. L’objet reste souvent lisible. Et l’antimalware de la passerelle ne peut plus lire un message chiffré." },
    ],
    specimen: { title: "Trois enregistrements DNS et le verdict du destinataire", lines: [
      { code: "tamarin.example. TXT \"v=spf1 ip4:203.0.113.25 include:_spf.envois.example -all\"", note: "SPF : notre serveur, puis ceux du prestataire d’envoi. Tous les autres sont déclarés sans droit." },
      { code: "s2026._domainkey.tamarin.example. TXT \"v=DKIM1; k=rsa; p=MIIBIjANBgkq...\"", note: "DKIM : la clé publique, rangée sous le sélecteur « s2026 ». La signature du message dit où la chercher." },
      { code: "_dmarc.tamarin.example. TXT \"v=DMARC1; p=quarantine; sp=reject; rua=mailto:dmarc@tamarin.example\"", note: "DMARC : mettre à part les échecs du domaine, rejeter ceux des sous-domaines, envoyer les rapports à cette adresse." },
      { code: "DKIM-Signature: v=1; a=rsa-sha256; d=tamarin.example; s=s2026; h=from:to:subject:date; bh=...; b=...", note: "Dans le message. « d= » est le domaine comparé au « De : ». « h= » liste les en-têtes signés, « bh= » résume le corps." },
      { code: "Authentication-Results: mx.lab.example; spf=pass smtp.mailfrom=envois.example;", note: "Écrit par le destinataire. SPF réussit, mais pour le domaine du prestataire : il n’est pas aligné." },
      { code: " dkim=pass header.d=tamarin.example; dmarc=pass header.from=tamarin.example", note: "DKIM réussit pour notre domaine, donc DMARC réussit. Un seul mécanisme aligné suffit." },
    ] },
    further: [
      { name: "Centre canadien pour la cybersécurité, protection du domaine de courrier", url: "https://www.cyber.gc.ca/fr/orientation/directives-de-mise-en-oeuvre-protection-du-domaine-de-courrier", why: "Un guide officiel en français, étape par étape. Il date d’avant la révision de DMARC." },
      { ...rfc(9989, "DMARC"), why: "La norme de mai 2026 : alignement, consignes et cas des listes de diffusion." },
      { ...nist("800-177 Rev. 1", "800/177/r1"), why: "Le courriel de confiance dans son ensemble : SPF, DKIM, DMARC, TLS et S/MIME." },
    ],
  },
  sase: {
    points: [
      { title: "Vérifier l’application cohérente de la politique", text: "Comparez les protections prévues pour deux utilisateurs qui atteignent le même service depuis des lieux différents. Mesurez aussi la latence et le comportement lors d’une indisponibilité du point de présence." },
      { title: "Le détour que l’on supprime", text: "Ramener tout le trafic au siège avant de le laisser sortir s’appelle le backhaul. Cela avait un sens quand les applications étaient au siège. Avec des suites en ligne, le poste fait deux fois le chemin, et le lien du siège devient un goulot et un point unique de panne." },
      { title: "Le SD-WAN, l’autre moitié", text: "Il relie les agences par plusieurs accès, fibre, 4G, ligne louée, et choisit pour chaque application le chemin qui convient. Les réglages viennent d’une console centrale. Les liens sont en général chiffrés. Mais chiffrer entre deux sites n’est pas filtrer ce qui y passe : c’est le rôle de la partie SSE." },
      { title: "Comment le ZTNA évite d’ouvrir une porte", text: "Dans beaucoup d’offres, un petit connecteur placé près de l’application appelle le service, de l’intérieur vers l’extérieur. Aucun port n’est ouvert depuis Internet, et l’application n’y est pas visible. La personne est vérifiée au point de présence, puis reliée à cette seule application." },
      { title: "Le fournisseur voit beaucoup", text: "Pour inspecter la navigation, il déchiffre le trafic. Il faut donc savoir où, combien de temps il garde les journaux, et quels sites sont exclus, comme la santé ou la banque. Les services sensibles à la modification, avec certificat épinglé ou TLS mutuel, demandent souvent une exception." },
      { title: "Prévoir le jour de panne", text: "Accès, filtrage et réseau chez un seul fournisseur : sa panne arrête tout à la fois. On décide d’avance ce que fait le poste. Tout bloquer protège les données, tout laisser passer protège l’activité. Le choix peut différer selon l’application. Un accès de secours pour les administrateurs s’essaie avant d’en avoir besoin." },
      { title: "Par où commencer", text: "L’identité d’abord : un annuaire propre et plusieurs facteurs, car toutes les règles s’appuient dessus. Puis une ou deux applications en ZTNA, à la place du VPN. Le web et les services en ligne ensuite. On attribue le mot SASE au cabinet Gartner, en 2019, puis SSE au même cabinet, en 2021. Les offres varient beaucoup sous ces deux mots." },
    ],
    specimen: { title: "Une matinée de décisions, dans le journal du service (exemple)", lines: [
      { code: "08:41 awa poste=conforme ztna app=dossiers -> permis", note: "Identité et appareil sont bons, l’application lui est destinée. Elle n’a reçu l’accès à rien d’autre." },
      { code: "08:52 awa poste=conforme swg site=meteo.example -> permis, inspecté", note: "La navigation passe par la passerelle web : le contenu est lu, puis rechiffré vers le poste." },
      { code: "09:10 awa poste=conforme swg site=banque.example -> permis, non inspecté", note: "Une catégorie exclue du déchiffrement. Le journal garde le nom du site, pas le contenu." },
      { code: "09:27 idriss poste=conforme casb partage=public fichier=salaires.xlsx -> bloqué", note: "Le service en ligne est permis, ce partage ne l’est pas. C’est le travail du CASB." },
      { code: "10:03 idriss poste=antimalware_arrete ztna app=paie -> bloqué, consigne envoyée", note: "La même personne qu’à 9 h 27, mais l’appareil n’est plus conforme. La décision change avec lui." },
      { code: "10:15 agence-nord fwaas dst=192.0.2.80 port=25 -> bloqué", note: "Un flux qui n’est pas du web. Le pare-feu en service le voit, la passerelle web ne l’aurait pas vu." },
    ] },
    further: [
      { name: "CISA, approches modernes de l’accès au réseau", url: "https://www.cisa.gov/resources-tools/resources/modern-approaches-network-access-security", why: "Du VPN vers la confiance zéro, la SSE et le SASE, avec les étapes et les risques." },
      { ...nist("800-215", "800/215"), why: "Le paysage des réseaux d’entreprise : CASB, SD-WAN, ZTNA et SASE, situés les uns par rapport aux autres." },
      { name: "CISA, Zero Trust Maturity Model", url: "https://www.cisa.gov/zero-trust-maturity-model", why: "Avancer par étapes, pilier par pilier, au lieu de tout changer d’un coup." },
    ],
  },
  "connexion-tiers": {
    points: [
      { title: "Revoir les routes et le contrat ensemble", text: "Vérifiez que les routes et autorisations accordées se limitent aux flux prévus par le contrat. Documentez l’activation, le suivi et le retrait, y compris l’identité de la personne qui peut les déclencher." },
      { title: "ISA et MOU, les deux feuilles", text: "Le MOU (ou MOA) est une déclaration d’intention : but, responsabilités, qui décide. Il n’entre pas dans la technique. L’ISA s’appuie dessus et décrit la liaison : systèmes reliés, données, ports, chiffrement, schéma. Le NIST le dit ainsi depuis longtemps. La valeur juridique de chaque papier se vérifie avec le juriste." },
      { title: "Un partenaire n’est pas un passage", text: "Deux partenaires reliés à la même zone ne doivent pas se voir à travers vous. On n’accepte que les adresses convenues, on n’annonce que les routes utiles, et chaque partenaire a son propre segment. L’initiative de la connexion va dans un seul sens quand c’est possible." },
      { title: "L’opérateur s’arrête à une limite", text: "Le point de démarcation sépare ce qu’il entretient de ce qui est à vous. Notez-le, avec les numéros de lien et d’astreinte. Un MPLS sépare les clients par des étiquettes, mais l’opérateur pourrait lire le trafic : on chiffre par-dessus. Un satellite géostationnaire ajoute environ une demi-seconde à chaque aller-retour, souvent un peu plus." },
      { title: "Le mainteneur et son matériel", text: "La télémaintenance d’un appareil passe par le même bastion que les autres, ouverte à la demande. Sur place, le technicien est accompagné. Un disque en panne contient encore des données : prévoyez au contrat le droit de le garder (disk retention). Le stock de rechange et le délai d’intervention s’écrivent aussi." },
      { title: "Ce que le contrat doit prévoir", text: "Délai pour prévenir d’un incident, droit d’audit, prestataires connus d’avance, personnes à appeler la nuit. Si le partenaire manipule des données de santé pour votre compte, HIPAA impose en plus un contrat d’associé d’affaires (BAA). Chacun doit pouvoir couper la liaison seul, sans attendre l’accord de l’autre." },
      { title: "Fermer aussi bien qu’ouvrir", text: "Une liaison oubliée est un classique : le projet est fini, la règle de pare-feu reste. Une date de fin inscrite dans la règle force la question. Le jour venu : couper le lien, retirer règles, routes, comptes et certificats, récupérer ou détruire les données, et le noter." },
    ],
    specimen: { title: "Extrait d’un accord d’interconnexion (ISA)", lines: [
      { code: "Objet : consultation des résultats d’analyses, application RÉSULTATS", note: "Une seule application. Tout nouvel usage demandera une nouvelle version de l’accord." },
      { code: "Données : santé, données personnelles, niveau « Sensible »", note: "La classification fixe le reste : chiffrement, journal, durée de conservation." },
      { code: "Flux : 198.51.100.16/28 vers 203.0.113.44, TCP 443, TLS 1.3, certificat client", note: "Source, destination, port, protection. Cette ligne se recopie presque telle quelle dans le pare-feu." },
      { code: "Sens : ouvert par le laboratoire uniquement", note: "La mutuelle n’appelle jamais le laboratoire. Une machine compromise chez elle ne peut pas ouvrir ce chemin." },
      { code: "Incident : avertir l’autre partie sous 4 heures, astreinte jour et nuit", note: "Un délai chiffré et un numéro qui répond. « Dans les meilleurs délais » ne se vérifie pas." },
      { code: "Coupure : chaque partie peut suspendre la liaison sans préavis", note: "Le jour d’une attaque, personne ne doit chercher une signature pour débrancher." },
      { code: "Revue : chaque année, et à tout changement d’architecture", note: "On vérifie que le schéma dit encore vrai et que le besoin existe toujours." },
      { code: "Fin : 31 décembre 2027, sauf reconduction écrite", note: "Sans décision, la liaison se ferme. L’oubli joue dans le bon sens." },
    ] },
    further: [
      { name: "HIPAA, 45 CFR 164.504", url: "https://www.law.cornell.edu/cfr/text/45/164.504", why: "Le paragraphe (e) : les clauses obligatoires du contrat d’associé d’affaires." },
      { ...nist("800-47 Rev. 1", "800/47/r1"), why: "ISA, MOU et les quatre phases d’une liaison, de la préparation à la fermeture." },
      { ...nist("800-161 Rev. 1", "800/161/r1/upd1"), why: "Le risque qui vient des fournisseurs, de l’évaluation à la fin du contrat." },
    ],
  },
};
