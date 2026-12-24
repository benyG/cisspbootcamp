import type { Details } from "../types";

const ANSSI_WIFI = { name: "ANSSI, Sécurisation des réseaux Wi-Fi", url: "https://messervices.cyber.gouv.fr/guides/essentiels-wifi" };

/** Domain 4, rooms "lignes" and "ondes". A specimen's `code` is shown as it is. */
export const DETAILS: Record<string, Details> = {
  "modele-osi": {
    points: [
      { title: "Ce que pèse l’emballage", text: "Ethernet porte 1500 octets au plus dans une trame ordinaire (MTU). L’en-tête IPv4 en prend 20, celui de TCP 20 : il reste 1460 octets utiles, la MSS. En IPv6, l’en-tête fait 40 octets et la MSS descend à 1440. Avec ses 18 octets d’en-tête et de contrôle, la trame monte à 1518, ou 1522 avec une étiquette de VLAN." },
      { title: "Les couches 5 et 6, surtout pour l’examen", text: "Dans TCP/IP, l’application s’occupe elle-même de la session et du format. TLS montre la limite du modèle : on le range souvent en couche 6 parce qu’il chiffre, mais il s’appuie sur la couche 4 et sert la 7. Répondez selon la fonction demandée : chiffrer et coder, c’est la présentation." },
      { title: "Un filtre ne voit que ce qui est lisible", text: "Avec TLS, un équipement au milieu lit encore les adresses IP, les ports, les volumes, et souvent le nom du site demandé au début de l’échange (SNI). Le contenu lui échappe. Pour juger la couche 7, il doit déchiffrer, ce qui crée un point très sensible, ou se placer sur le serveur." },
      { title: "Quand une couche en contient une autre", text: "Un VPN ou VXLAN glisse un paquet, voire une trame entière, dans un autre paquet. L’ordre des couches se répète. Effet pratique : la place utile diminue. Si un pare-feu bloque l’ICMP « paquet trop gros », les petits échanges passent et les gros se figent. Autre effet, demandé à l’examen (multilayer protocols) : un protocole interdit peut se cacher dans un protocole permis." },
      { title: "À chaque étage, son attaque", text: "Couche 1 : couper, écouter, brouiller. Couche 2 : fausses réponses ARP, saut de VLAN. Couche 3 : adresse IP usurpée, route détournée. Couche 4 : rafale de SYN. Couche 5 : session détournée. Couche 6 : chiffrement affaibli à la négociation. Couche 7 : injection. Une protection posée en couche 3 ne voit pas une injection SQL." },
    ],
    specimen: { title: "Une trame, ouverte dans Wireshark", lines: [
      { code: "Ethernet II, Src: 02:00:5e:10:00:15, Dst: 02:00:5e:10:00:01", note: "Couche 2. La destination est la passerelle, pas le site : l’adresse MAC ne sert que jusqu’au prochain saut." },
      { code: "    Type: IPv4 (0x0800)", note: "L’étiquette qui dit quoi trouver à l’intérieur. Pour IPv6, ce serait 0x86dd ; pour ARP, 0x0806." },
      { code: "Internet Protocol Version 4, Src: 10.4.7.21, Dst: 203.0.113.80", note: "Couche 3. La destination finale. Elle reste la même tout le long du chemin ; la source, elle, sera traduite par le NAT." },
      { code: "    Time to Live: 64", note: "Chaque routeur enlève 1. À zéro, le paquet est détruit : une boucle ne tourne pas sans fin." },
      { code: "    Protocol: TCP (6)", note: "Ce que porte le paquet : 6 pour TCP, 17 pour UDP, 1 pour ICMP." },
      { code: "Transmission Control Protocol, Src Port: 51514, Dst Port: 443, Seq: 1, Ack: 1, Len: 517", note: "Couche 4. Un port provisoire d’un côté, le port du service de l’autre, et 517 octets de données." },
      { code: "Transport Layer Security", note: "Au-dessus de TCP. Les premiers messages de l’ouverture se lisent. Ensuite, le contenu ne se lit plus sans les clés." },
    ] },
    further: [
      { name: "UIT-T, Recommandation X.200", url: "https://www.itu.int/rec/T-REC-X.200/fr", why: "Le texte de référence des sept couches, disponible en français." },
      { name: "RFC 1122", url: "https://www.rfc-editor.org/rfc/rfc1122", why: "Ce que TCP/IP demande à une machine, couche par couche, avec ses quatre couches à lui." },
      { name: "Wireshark, guide de l’utilisateur", url: "https://www.wireshark.org/docs/wsug_html_chunked/", why: "Pour ouvrir soi-même une trame et retrouver chaque emballage." },
    ],
  },
  "adressage-ip": {
    points: [
      { title: "Les plages à reconnaître au premier coup d’œil", text: "Privées (RFC 1918) : 10.0.0.0/8, 172.16.0.0/12, donc de 172.16 à 172.31, et 192.168.0.0/16. Boucle locale : 127.0.0.0/8. Adresse que la machine se donne seule quand le DHCP ne répond pas (APIPA) : 169.254.0.0/16. Partagée par un opérateur entre ses clients : 100.64.0.0/10. Multidiffusion : 224.0.0.0/4, l’ancienne classe D." },
      { title: "Le calcul, et ses deux exceptions", text: "Avec un masque /n, il reste 2^(32-n) adresses. On retire la première (le réseau) et la dernière (la diffusion). Un /26 donne donc 64 - 2 = 62 machines. Exceptions : un /31 relie deux routeurs et ses deux adresses servent (RFC 3021) ; un /32 désigne une seule machine." },
      { title: "NAT, PAT, et la question « qui était-ce ? »", text: "Le NAT statique lie une adresse interne à une publique. Le PAT en partage une seule grâce aux ports. Pour remonter à une personne, l’adresse publique ne suffit plus : il faut aussi le port et l’heure exacte. Le NAT casse aussi AH, la partie d’IPsec qui signe les adresses." },
      { title: "IPv6 change des habitudes", text: "Chaque interface a une adresse de lien (fe80::/10) et souvent plusieurs autres. Un réseau local fait en général un /64. Couper tout ICMPv6 casse la découverte des voisins et l’ajustement de la taille des paquets : on filtre par type. Un faux routeur peut s’annoncer : RA Guard, sur le commutateur, l’arrête." },
      { title: "L’adresse peut trahir l’appareil", text: "En configuration automatique (SLAAC), une vieille méthode place l’adresse MAC dans l’adresse IPv6 : on suit alors un portable de réseau en réseau. Les adresses temporaires (RFC 8981) changent régulièrement. Bien pour la vie privée ; en entreprise, le journal doit garder qui avait quelle adresse." },
    ],
    specimen: { title: "Découper 10.4.7.21/26, à la main", lines: [
      { code: "/26 = 255.255.255.192", note: "26 bits à 1. Le dernier octet vaut 11000000, soit 128 + 64 = 192." },
      { code: "32 - 26 = 6 bits libres, soit 2^6 = 64 adresses", note: "La taille du bloc. Les réseaux commencent donc à .0, .64, .128 et .192." },
      { code: "21 est entre 0 et 63", note: "Le poste appartient au premier bloc." },
      { code: "Réseau : 10.4.7.0", note: "La première adresse, tous les bits libres à 0. Elle ne se donne pas à une machine." },
      { code: "Diffusion : 10.4.7.63", note: "La dernière, tous les bits libres à 1. Toutes les machines du bloc l’écoutent." },
      { code: "Machines : 10.4.7.1 à 10.4.7.62", note: "64 - 2 = 62 adresses à distribuer, passerelle comprise." },
      { code: "10.4.7.70 ? Bloc suivant (10.4.7.64/26)", note: "Même début, mais un autre réseau : il faut passer par le routeur." },
    ] },
    further: [
      { name: "RFC 4632, CIDR", url: "https://www.rfc-editor.org/rfc/rfc4632", why: "Pourquoi les classes A, B et C ont disparu, et comment les préfixes se regroupent." },
      { name: "RFC 4291, architecture d’adressage IPv6", url: "https://www.rfc-editor.org/rfc/rfc4291", why: "Les types d’adresses et leur écriture." },
      { name: "Arcep, dossier IPv6", url: "https://www.arcep.fr/la-regulation/grands-dossiers-internet-et-numerique/lipv6.html", why: "Où en est la transition en France, et comment la conduire dans une entreprise." },
    ],
  },
  "poignee-tcp": {
    points: [
      { title: "Un numéro de départ imprévisible", text: "Chaque côté tire son numéro de séquence initial. S’il était devinable, un inconnu pourrait glisser des données dans la conversation sans la voir passer. Le SYN et le FIN comptent chacun pour un octet : voilà pourquoi la réponse à 1000 annonce 1001." },
      { title: "La connexion à moitié ouverte", text: "Après le SYN-ACK, le serveur garde une place et attend. Des milliers de SYN sans suite remplissent cette file. Parade classique : les SYN cookies. Le serveur ne garde rien, il code l’essentiel dans son propre numéro, et ne réserve la place qu’au retour du bon ACK." },
      { title: "Fermer prend du temps", text: "Chaque sens se ferme à part : FIN, ACK, FIN, ACK. Les deux messages du milieu voyagent souvent ensemble. Celui qui ferme en premier reste un moment en TIME-WAIT, pour ne pas confondre un vieux paquet avec une connexion neuve. RST n’attend rien : la connexion disparaît." },
      { title: "UDP : huit octets, aucune promesse", text: "Deux ports, une longueur, une somme de contrôle. Pas d’ouverture, donc aucune preuve que l’adresse de départ est vraie. C’est ce qui permet d’envoyer la réponse à une victime. Un service UDP exposé doit répondre peu, ou vérifier l’adresse avant de répondre beaucoup." },
      { title: "QUIC brouille les repères", text: "HTTP/3 passe par QUIC, sur UDP 443. L’ordre, les renvois et TLS 1.3 sont dans QUIC même. Un pare-feu qui ne raisonne qu’en TCP voit peu de chose. Il faut choisir : l’autoriser en connaissance de cause, ou le bloquer pour que le navigateur revienne à TCP." },
    ],
    specimen: { title: "Une connexion vue par tcpdump", lines: [
      { code: "IP 10.4.7.21.51514 > 203.0.113.80.443: Flags [S], seq 1840213001, win 64240, options [mss 1460,nop,nop,sackOK,nop,wscale 7], length 0", note: "S : le SYN. Le poste annonce son numéro de départ, sa fenêtre et la taille utile qu’il accepte." },
      { code: "IP 203.0.113.80.443 > 10.4.7.21.51514: Flags [S.], seq 920114500, ack 1840213002, win 65160, options [mss 1460,nop,nop,sackOK,nop,wscale 7], length 0", note: "S et un point : SYN et ACK. Le numéro acquitté est celui du poste, plus 1." },
      { code: "IP 10.4.7.21.51514 > 203.0.113.80.443: Flags [.], ack 1, win 502, length 0", note: "Le point seul : ACK. La connexion est établie. Désormais, tcpdump affiche des numéros relatifs." },
      { code: "IP 10.4.7.21.51514 > 203.0.113.80.443: Flags [P.], seq 1:518, ack 1, win 502, length 517", note: "P (PSH) : des données à livrer sans attendre. 517 octets, du premier au 517e." },
      { code: "IP 10.4.7.21.51514 > 203.0.113.80.443: Flags [F.], seq 518, ack 4097, win 501, length 0", note: "F (FIN) : le poste n’a plus rien à envoyer. Il a bien reçu 4096 octets." },
      { code: "IP 203.0.113.80.8443 > 10.4.7.21.51520: Flags [R.], seq 0, ack 1840299001, win 0, length 0", note: "Autre essai, sur le port 8443. R (RST) : la machine est là, mais rien n’écoute à ce port." },
    ] },
    further: [
      { name: "RFC 9293, TCP", url: "https://www.rfc-editor.org/rfc/rfc9293", why: "La norme en vigueur depuis 2022. Elle remplace la RFC 793." },
      { name: "RFC 9000, QUIC", url: "https://www.rfc-editor.org/rfc/rfc9000", why: "Comment refaire la fiabilité au-dessus d’UDP." },
      { name: "ANSSI, politique de filtrage d’un pare-feu", url: "https://messervices.cyber.gouv.fr/guides/definition-dune-politique-de-pare-feu", why: "Du port ouvert à la règle justifiée : comment organiser et tenir ses règles." },
    ],
  },
  dns: {
    points: [
      { title: "Une chaîne de clés jusqu’à la racine", text: "Chaque zone signe ses fiches avec une clé (ZSK), elle-même signée par une autre (KSK). La zone du dessus publie l’empreinte de cette KSK : l’enregistrement DS. Le résolveur remonte ainsi jusqu’à la racine, dont il connaît la clé. Cette clé racine a changé le 11 octobre 2026 : c’est la KSK-2024, numéro 38696." },
      { title: "Prouver qu’un nom n’existe pas", text: "Signer une réponse vide ne suffirait pas : on pourrait la rejouer. NSEC dit donc « rien entre ce nom et le suivant », ce qui permet de lister toute la zone. NSEC3 remplace les noms par des empreintes : la liste devient plus difficile à tirer, pas impossible." },
      { title: "Le prix de l’erreur", text: "Une signature a une date de fin. Si personne ne la renouvelle, les résolveurs qui valident répondent SERVFAIL : le site et le courriel disparaissent pour leurs utilisateurs. DNSSEC protège l’intégrité et ajoute un risque de disponibilité. On automatise la signature et on surveille les dates." },
      { title: "Chiffrer la question déplace la confiance", text: "DoT (port 853), DoH (port 443) et DoQ (UDP 853) cachent la question au réseau traversé. Le résolveur choisi, lui, voit tout. En entreprise, un navigateur qui part seul vers un DoH public échappe au filtrage et aux journaux : on impose son propre résolveur, chiffré lui aussi." },
      { title: "Séparer les rôles", text: "Le serveur qui répond au monde pour votre domaine ne doit pas chercher des noms pour le monde : un résolveur ouvert sert à amplifier des attaques. Les noms internes restent sur des serveurs internes. Le transfert de zone est limité aux serveurs secondaires, avec une clé partagée (TSIG)." },
    ],
    specimen: { title: "Une réponse signée, lue avec dig", lines: [
      { code: "$ dig +dnssec www.tamarin.example A", note: "On demande l’adresse IPv4, et les signatures avec." },
      { code: ";; flags: qr rd ra ad; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1", note: "« ad » : le résolveur a vérifié la chaîne de signatures. On le croit seulement si le trajet jusqu’à lui est sûr." },
      { code: "www.tamarin.example. 3600 IN A 203.0.113.80", note: "La fiche : le nom, une heure de garde (TTL), l’adresse." },
      { code: "www.tamarin.example. 3600 IN RRSIG A 13 3 3600 20270105000000 20261222000000 48213 tamarin.example. kP3v…", note: "La signature de la fiche A. Algorithme 13 (ECDSA P-256), valable du 22 décembre 2026 au 5 janvier 2027, faite par la clé 48213." },
      { code: "tamarin.example. 86400 IN DS 20911 13 2 9F2B…", note: "Obtenue par une autre question, à la zone .example : l’empreinte SHA-256 (type 2) de la clé principale du domaine." },
      { code: ";; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 20417", note: "Ce que l’on verrait si la signature était fausse ou périmée. Aucune adresse n’est rendue." },
    ] },
    further: [
      { name: "ANSSI, architectures des services DNS", url: "https://messervices.cyber.gouv.fr/guides/recommandations-relatives-aux-architectures-des-services-dns", why: "Noms internes, sortie Internet, hébergement de zone : trois rôles, trois architectures." },
      { name: "NIST SP 800-81 Rev. 3", url: "https://csrc.nist.gov/pubs/sp/800/81/r3/final", why: "L’édition de mars 2026 : DNS chiffré, DNSSEC, et le DNS comme point de contrôle." },
      { name: "RFC 4033, DNSSEC", url: "https://www.rfc-editor.org/rfc/rfc4033", why: "Ce que DNSSEC apporte, et la liste de ce qu’il ne fait pas." },
    ],
  },
  routage: {
    points: [
      { title: "Trois familles, trois visions", text: "Vecteur de distance : je connais la direction et le nombre de sauts, par ouï-dire. RIP compte jusqu’à 15 ; 16 veut dire « injoignable ». État de liens : chacun reçoit la carte complète et calcule le moindre coût (OSPF, IS-IS). EIGRP, de Cisco, est dit vecteur de distance avancé, ou hybride. Vecteur de chemins : je vois la liste des réseaux traversés (BGP)." },
      { title: "Le plus précis gagne avant tout", text: "Entre 10.4.0.0/16 et 10.4.7.0/24, un paquet pour 10.4.7.21 suit le /24, même si l’autre route est plus rapide. C’est le ressort de nombreux détournements : annoncer un morceau plus petit. Entre opérateurs, un préfixe IPv4 plus long que /24 est en général écarté." },
      { title: "RPKI : une origine, pas un chemin", text: "Une ROA signée dit : ce préfixe, jusqu’à cette longueur, peut être annoncé par cet AS. Le routeur classe l’annonce : valide, invalide, inconnue. Qui recopie le bon AS à la fin d’un faux chemin reste « valide ». ASPA vise ce trou ; en décembre 2026, c’est encore un projet de norme de l’IETF." },
      { title: "Une session BGP se protège aussi", text: "Elle passe par TCP 179. On filtre qui peut l’ouvrir, on limite le nombre de préfixes acceptés et on authentifie les échanges (TCP-AO, successeur de l’option MD5). On filtre surtout les annonces, en entrée et en sortie : une fuite de routes vient souvent d’une erreur." },
      { title: "À l’intérieur, ne parlez pas à tout le monde", text: "OSPF se présente à ses voisins, protocole IP 89. S’il parle aussi côté postes, une machine peut se dire routeur et attirer le trafic. On passe ces interfaces en mode passif et on authentifie les routeurs entre eux. Le routage choisi par l’émetteur (source routing) reste coupé." },
    ],
    specimen: { title: "Cinq annonces, face à une ROA", lines: [
      { code: "ROA : 203.0.113.0/24, maxLength 24, AS64500", note: "L’autorisation publiée par la mutuelle : ce bloc, pas plus découpé, par ce seul numéro." },
      { code: "203.0.113.0/24    AS path 64496 64500    valid", note: "Le chemin se lit de droite à gauche : l’origine est 64500, passée par 64496. Tout concorde." },
      { code: "203.0.113.0/24    AS path 64497 64511    invalid", note: "Même bloc, mais origine 64511. C’est l’annonce à écarter." },
      { code: "203.0.113.128/25  AS path 64496 64500    invalid", note: "Bonne origine, mais morceau plus petit que permis. Une ROA trop large l’aurait laissé passer." },
      { code: "198.51.100.0/24   AS path 64496 64502    not-found", note: "Aucune ROA pour ce bloc. On l’accepte en général : le bloquer couperait une partie d’Internet." },
      { code: "203.0.113.0/24    AS path 64511 64500    valid", note: "Le piège : 64511 a placé le bon numéro au bout. L’origine est juste, le chemin ment. RPKI ne le voit pas." },
    ] },
    further: [
      { name: "ANSSI, bonnes pratiques de configuration de BGP", url: "https://messervices.cyber.gouv.fr/guides/le-guide-des-bonnes-pratiques-de-configuration-de-bgp", why: "Des exemples de filtres et de sessions protégées. Guide de 2013, à compléter pour RPKI." },
      { name: "RFC 6811, validation de l’origine", url: "https://www.rfc-editor.org/rfc/rfc6811", why: "Comment un routeur décide entre valide, invalide et inconnu." },
      { name: "NIST SP 800-189", url: "https://csrc.nist.gov/pubs/sp/800/189/final", why: "RPKI, filtrage et adresses usurpées. Une révision est en projet depuis janvier 2025." },
    ],
  },
  "protocoles-convergents": {
    points: [
      { title: "iSCSI : un nom n’est pas une preuve", text: "Le client (initiateur) se présente avec un nom, l’IQN, que l’on peut recopier. CHAP ajoute un secret, dans un sens ou dans les deux. Il authentifie l’ouverture, sans chiffrer la suite. Si le réseau n’est pas de confiance, la norme prévoit IPsec. Et la baie ne montre à chaque serveur que ses volumes." },
      { title: "FCoE a besoin d’un Ethernet sans perte", text: "Fibre Channel suppose que rien ne se perd. On ajoute donc à Ethernet une pause par classe de trafic (PFC) et des trames plus grandes, d’environ 2,2 Ko. FCoE a son propre type Ethernet, 0x8906. Sans en-tête IP, un routeur ne sait pas le transmettre." },
      { title: "RDMA passe à côté du système", text: "Avec RoCE (InfiniBand sur Ethernet), la carte réseau écrit directement dans la mémoire de l’autre serveur. Rapide, parce que le système d’exploitation n’y participe pas. Donc le pare-feu de la machine et son agent de sécurité n’en voient presque rien. La barrière est le réseau, réservé à des hôtes maîtrisés." },
      { title: "CXL met la mémoire en commun", text: "CXL peut partager de la mémoire entre plusieurs machines, dans une baie et même au-delà. D’où deux questions : la mémoire est-elle effacée avant de changer de client, et qui commande la répartition ? Le chiffrement et le contrôle d’intégrité du lien (IDE) sont définis depuis la version 2.0 : à vérifier à l’achat, puis à activer. La version 4.0 date de novembre 2025." },
      { title: "Un seul domaine de panne", text: "Une boucle ou une mise à jour ratée coupe à la fois les postes, les téléphones et les disques. On garde deux chemins indépendants pour le stockage, un accès d’administration à part, et un téléphone qui marche sans le réseau, pour appeler les secours." },
    ],
    specimen: { title: "Un client iSCSI bien réglé (open-iscsi)", lines: [
      { code: "node.session.auth.authmethod = CHAP", note: "Fichier iscsid.conf. Le client doit prouver qui il est. Par défaut, aucune preuve n’est prévue : on l’écrit donc noir sur blanc." },
      { code: "node.session.auth.chap_algs = SHA3-256,SHA256", note: "Les fonctions acceptées, la préférée d’abord. Sans cette ligne, c’est MD5 seul, qui date de 1992." },
      { code: "node.session.auth.username = srv-sauvegarde", note: "Le compte que le serveur présente à la baie. Un par serveur, pas un pour tous. Son mot de passe est sur une autre ligne, dans un fichier lisible par root seul." },
      { code: "node.session.auth.username_in = baie-01", note: "L’autre sens : la baie se présente aussi. C’est le CHAP mutuel, avec un second mot de passe, différent du premier. Une fausse baie est écartée." },
      { code: "$ iscsiadm -m discovery -t sendtargets -p 10.20.0.5:3260", note: "La question « quels disques offres-tu ? ». Elle ne devrait recevoir de réponse que depuis le réseau de stockage." },
      { code: "10.20.0.5:3260,1 iqn.2026-01.example.tamarin:baie01.sauvegarde", note: "La réponse : l’adresse, le groupe de portails, puis le nom de la cible (IQN). La date et le domaine à l’envers rendent ce nom unique." },
    ] },
    further: [
      { name: "RFC 7143, iSCSI", url: "https://www.rfc-editor.org/rfc/rfc7143", why: "Le protocole complet, avec un chapitre de sécurité sur CHAP et IPsec." },
      { name: "NIST SP 800-209", url: "https://csrc.nist.gov/pubs/sp/800/209/final", why: "La sécurité du stockage : séparation, accès, chiffrement, effacement." },
      { name: "ANSSI, téléphonie sur IP", url: "https://messervices.cyber.gouv.fr/guides/securiser-une-architecture-de-telephonie-sur-ip", why: "Ce qui change quand le téléphone rejoint le réseau de données." },
    ],
  },
  "qualite-service": {
    points: [
      { title: "D’où vient l’attente", text: "Quatre temps s’ajoutent : la distance (environ 5 µs par kilomètre de fibre), la mise sur le fil, le traitement et la file d’attente. Seule la file varie beaucoup. Elle s’allonge peu jusqu’à 70 ou 80 % de charge, puis très vite. Une moyenne à 60 % peut cacher des pointes à 100 %." },
      { title: "Un gros débit, lent quand même", text: "TCP attend des accusés de réception. Avec 64 Ko envoyés par aller-retour et 100 ms de latence, on plafonne vers 5 Mbit/s, même sur un lien de 1 Gbit/s. C’est le produit débit par latence. La cause est la fenêtre, pas le lien : payer plus de débit n’y change rien." },
      { title: "Marquer, puis se faire croire", text: "DSCP, 6 bits dans l’en-tête IP, porte la classe : 46 (EF) pour la voix. Sur Ethernet, 3 bits de l’étiquette de VLAN jouent ce rôle. Un poste pourrait se déclarer prioritaire : on remarque donc le trafic à l’entrée du réseau. Sur Internet, la marque est en général ignorée." },
      { title: "Lisser ou couper", text: "Le lissage (shaping) met l’excès en attente : moins de pertes, plus de latence. La limitation (policing) jette l’excès : pas de file, mais des renvois. Une file prioritaire se borne aussi, sinon elle prive les autres de tout." },
      { title: "Observer, pour la capacité et pour la sécurité", text: "SNMP donne les compteurs, en version 3 pour l’authentification et le chiffrement. NetFlow et IPFIX disent qui parle à qui, combien, quand, sans le contenu. On suit le 95e centile plutôt que la moyenne. La même courbe montre une saturation à venir, ou un envoi massif à 3 h du matin." },
    ],
    specimen: { title: "Combien pèse un appel ?", lines: [
      { code: "G.711 : 64 kbit/s, un paquet toutes les 20 ms", note: "Le codage classique de la voix. Il produit 50 paquets par seconde, dans chaque sens." },
      { code: "64 000 × 0,020 / 8 = 160 octets de voix", note: "Le contenu utile d’un paquet : 20 millisecondes de son." },
      { code: "160 + 12 (RTP) + 8 (UDP) + 20 (IPv4) = 200 octets", note: "Les en-têtes ajoutent un quart au poids de la voix." },
      { code: "200 × 50 × 8 = 80 kbit/s", note: "Le débit au niveau IP. Avec 18 octets d’Ethernet par trame, on arrive à 87,2 kbit/s." },
      { code: "30 appels × 87,2 = 2,6 Mbit/s par sens", note: "Peu de chose sur un lien de 100 Mbit/s. La voix ne manque pas de débit, elle manque de régularité." },
      { code: "Latence < 150 ms, gigue < 30 ms, perte < 1 %", note: "Les cibles d’usage pour un sens. Les 150 ms viennent de la recommandation G.114 de l’UIT ; les deux autres sont des repères courants." },
    ] },
    further: [
      { name: "UIT-T, Recommandation G.114", url: "https://www.itu.int/rec/T-REC-G.114/fr", why: "Le temps de transmission acceptable pour une conversation. Disponible en français." },
      { name: "RFC 4594, classes de service", url: "https://www.rfc-editor.org/rfc/rfc4594", why: "Une proposition complète : quel usage dans quelle classe, avec quelle marque." },
      { name: "RFC 7011, IPFIX", url: "https://www.rfc-editor.org/rfc/rfc7011", why: "Comment un équipement exporte la liste des échanges qu’il voit passer." },
    ],
  },
  "wifi-chiffrement": {
    points: [
      { title: "WPA2 : la capture qui suffit", text: "À la connexion, la borne et le poste échangent quatre messages dérivés de la phrase. Qui les enregistre peut essayer des phrases chez lui, très vite, sans rien envoyer. La défense : une phrase longue et imprévisible. KRACK (2017) attaquait autre chose, la réutilisation d’une clé. Les mises à jour l’ont corrigé." },
      { title: "SAE, et ce qu’il ne règle pas", text: "SAE prouve la phrase sans rien livrer de réutilisable : chaque essai demande un échange en direct. Restent trois limites. La phrase est toujours commune. Une phrase banale se trouve encore, en ligne. Et Dragonblood (2019) a montré des fuites par le temps de calcul, d’où la méthode H2E, plus sûre." },
      { title: "Le mode de transition garde la vieille porte", text: "Un réseau WPA2 et WPA3 à la fois accepte les anciens appareils, donc aussi l’attaque hors ligne sur eux. On le prévoit avec une date de fin. Le réglage « Transition Disable » demande ensuite aux appareils déjà passés en WPA3 de ne plus revenir en arrière. Autre vieille porte : WPS, la connexion par bouton ou par code à huit chiffres. Ce code se trouve par essais : on désactive WPS partout." },
      { title: "6 GHz et Wi-Fi 7 : la règle se durcit", text: "Dans la bande des 6 GHz, la certification exige WPA3 ou OWE, avec PMF, et H2E si l’on utilise une phrase. Pas de WPA2, ni de mode de transition. Le Wi-Fi 7 demande WPA3 ou OWE pour ses débits et ses liens multiples (MLO), sur toutes les bandes, et ajoute la protection des annonces de la borne. Les vieux appareils restent sur un réseau 2,4 ou 5 GHz séparé." },
      { title: "L’entreprise, si l’on vérifie le serveur", text: "En EAP-TLS, le poste et le serveur ont chacun un certificat. Avec PEAP, le mot de passe passe dans un tunnel : si le poste ne vérifie pas le certificat du serveur, un faux serveur récolte de quoi le retrouver. Ce contrôle se pousse par la gestion du parc, il ne se laisse pas au choix de chacun." },
      { title: "Isoler les clients n’est pas segmenter", text: "L’option « isolation des clients » n’est pas définie par la norme 802.11 : chaque fabricant fait à sa façon. Une étude présentée en février 2026 (AirSnitch, conférence NDSS) l’a contournée, par au moins une attaque, sur chaque routeur et chaque réseau testés. Gardez les visiteurs sur un VLAN et un pare-feu à part." },
    ],
    specimen: { title: "Une borne WPA3 stricte (hostapd)", lines: [
      { code: "ssid=Tamarin-Atelier", note: "Le nom, visible de tous. Il n’a pas à dire ce que le réseau contient." },
      { code: "wpa=2", note: "Surprenant, mais juste : WPA3 utilise le même élément que WPA2 (RSN). La différence est à la ligne suivante." },
      { code: "wpa_key_mgmt=SAE", note: "WPA3 personnel, et rien d’autre. Ajouter WPA-PSK ici créerait le mode de transition." },
      { code: "rsn_pairwise=CCMP", note: "AES-128 en mode CCM pour le trafic de chaque client. Ni RC4, ni TKIP." },
      { code: "ieee80211w=2", note: "PMF obligatoire (1 : en option, 0 : coupé). Les fausses déconnexions ne passent plus." },
      { code: "sae_pwe=1", note: "H2E seul : l’ancienne méthode, sensible au temps de calcul, n’est plus acceptée." },
      { code: "transition_disable=0x01", note: "Dit aux appareils connectés : pour ce réseau, ne revenez plus à WPA2 personnel." },
    ] },
    further: [
      { ...ANSSI_WIFI, why: "La fiche d’août 2026 : WPA3 d’abord, WPA2 d’entreprise sous condition, WPS coupé, un VLAN par réseau." },
      { name: "Dragonblood", url: "https://wpa3.mathyvanhoef.com/", why: "L’analyse de WPA3 par ceux qui ont trouvé ses faiblesses, et l’état des correctifs." },
      { name: "RFC 8110, OWE", url: "https://www.rfc-editor.org/rfc/rfc8110", why: "Chiffrer un réseau ouvert : ce que cela protège, et ce que cela ne protège pas." },
    ],
  },
  "faux-point-acces": {
    points: [
      { title: "Un nom, une adresse : deux déclarations", text: "Le nom du réseau (SSID) et l’adresse de la borne (BSSID) sont envoyés en clair et se recopient. Aucun des deux n’est une preuve. La preuve vient d’un secret (la phrase) ou d’un certificat (mode entreprise). Un réseau ouvert n’en offre aucune, même chiffré par OWE." },
      { title: "La phrase commune, preuve partagée", text: "Sans la phrase, un jumeau ne peut pas terminer l’ouverture WPA2 ou WPA3. Mais si elle est affichée au comptoir, il la connaît aussi : la connexion réussit, avec un cadenas. Une option de WPA3, SAE-PK, ajoute une clé que seule la vraie borne détient, si les appareils savent s’en servir. Dans un lieu public, comptez sur HTTPS et le VPN." },
      { title: "La fausse déconnexion, et ses limites", text: "Sans PMF, l’ordre de déconnexion n’est pas signé : n’importe qui peut l’imiter. PMF (802.11w) ajoute un code d’authenticité aux trames de déconnexion d’un poste déjà associé. Les annonces et les premières demandes restent hors de sa portée, et le brouillage radio aussi." },
      { title: "Croiser l’air et le câble", text: "Une borne inconnue peut appartenir au café voisin. Elle devient « sauvage » si son trafic apparaît aussi sur vos commutateurs. Une sonde (WIDS) compare les deux et situe l’appareil. La bonne défense vient avant : une prise sous 802.1X n’ouvre rien à une borne inconnue." },
      { title: "Répondre sans dépasser son droit", text: "Un système de prévention (WIPS) sait déconnecter les clients d’une borne. L’utiliser contre un réseau qui n’est pas à vous peut être illégal. Aux États-Unis, un hôtelier a payé 600 000 dollars en 2014 pour clore une enquête de la FCC. En France, l’article L. 33-3-1 du CPCE interdit d’utiliser, et même de détenir, un dispositif fait pour rendre une radio inopérante, hors ordre public, défense et justice." },
    ],
    specimen: { title: "Le relevé d’une sonde radio", lines: [
      { code: "Tamarin-Employes  02:00:5e:20:01:01  canal 36  WPA3-Enterprise  -48 dBm  autorisee", note: "La borne de la maison, présente dans l’inventaire. Le signal est fort : elle est proche." },
      { code: "Tamarin-Employes  02:00:5e:77:3a:10  canal 6   Open             -39 dBm  JUMEAU PROBABLE", note: "Même nom, adresse inconnue, sans chiffrement, et plus fort que la vraie. Trois signes ensemble." },
      { code: "Cafe-Voisin       02:00:5e:41:09:02  canal 11  WPA2-Personal    -81 dBm  voisin", note: "Un réseau étranger, faible, avec son propre nom. On le note, on n’y touche pas." },
      { code: "bureau214         02:00:5e:63:08:55  canal 1   WPA2-Personal    -52 dBm  SAUVAGE", note: "Un nom banal. Ce qui compte est la ligne suivante." },
      { code: "  vu sur le cable : sw-2e-04, prise 17, VLAN 40", note: "Son trafic passe aussi par un commutateur de la mutuelle : elle est branchée chez nous. On ferme la prise 17." },
    ] },
    further: [
      { name: "ANSSI, déploiement du protocole 802.1X", url: "https://messervices.cyber.gouv.fr/guides/recommandations-de-deploiement-du-protocole-8021x", why: "Fermer les prises aux inconnus, et vérifier le certificat du serveur." },
      { name: "NIST SP 800-153", url: "https://csrc.nist.gov/pubs/sp/800/153/final", why: "Le cycle de vie d’un réseau sans fil, et la surveillance qui repère les bornes étrangères." },
      { name: "MITRE ATT&CK T1557.004", url: "https://attack.mitre.org/techniques/T1557/004/", why: "Le jumeau maléfique, vu par les cas observés et les moyens de le détecter." },
    ],
  },
  "ondes-courtes": {
    points: [
      { title: "Quatre façons de s’appairer", text: "Comparer six chiffres, taper un code, passer par un autre canal comme NFC, ou « Just Works », sans vérification. La dernière laisse la place à un tiers actif. Une vieille ruse : se prétendre sans écran ni clavier, pour obtenir « Just Works ». On exclut ce repli pour un usage sensible." },
      { title: "Ancien ou récent, la différence compte", text: "L’appairage d’origine de Bluetooth Low Energy se casse par simple écoute au bon moment. Depuis la version 4.2, « LE Secure Connections » s’appuie sur un échange de clés à courbe elliptique. Le NIST recommande le mode de sécurité 1, niveau 4, quand les deux appareils en sont capables." },
      { title: "Négocier vers le bas", text: "KNOB (2019) poussait deux appareils à choisir une clé très courte. BLUFFS (2023) visait la réutilisation de clés de session faibles. Les deux touchent la norme de Bluetooth classique, pas une marque. Le remède est le même : mises à jour, longueur minimale de clé, fin des appareils sans suivi." },
      { title: "Contre le relais, mesurer le temps", text: "Le chiffrement n’y peut rien : le relais transmet un échange authentique. On mesure donc le temps de réponse. L’ultra large bande (UWB) le fait assez finement pour situer un téléphone à une dizaine de centimètres près. À défaut : un geste, un code, un plafond de montant." },
      { title: "Zigbee, au moment d’accueillir un objet", text: "Le réseau partage une clé AES-128. À l’arrivée d’un objet, il faut la lui transmettre. Longtemps, une clé par défaut, connue de tous, protégeait seule ce moment. Zigbee 3.0 impose aux objets un code propre (install code), mais un réseau peut encore accepter la clé commune. Zigbee 4.0, annoncé en novembre 2025, met en avant une clé négociée. On ferme l’accueil dès que l’objet est entré." },
      { title: "RFID : la fréquence change tout", text: "À 125 kHz, beaucoup de vieux badges n’envoient qu’un numéro fixe : il se lit et se copie. À 13,56 MHz (la famille de NFC), une carte à puce peut répondre à un défi cryptographique. En UHF, les étiquettes de stock se lisent à plusieurs mètres. L’écoute va plus loin que la lecture : en laboratoire, un échange à 13,56 MHz a été capté jusqu’à 15 m." },
    ],
    specimen: { title: "Un casque, vu par bluetoothctl", lines: [
      { code: "Device 02:00:5E:30:00:07 (public)", note: "L’adresse de l’appareil. « public » : fixe, donc facile à suivre. Beaucoup d’objets récents en changent régulièrement." },
      { code: "Name: Casque-Sena", note: "Le nom affiché. Il est choisi librement : il ne prouve rien." },
      { code: "Paired: yes", note: "Les deux appareils ont établi une clé commune." },
      { code: "Trusted: no", note: "Il ne peut pas se servir de l’ordinateur sans demander. À réserver aux appareils connus." },
      { code: "LegacyPairing: no", note: "Pas d’ancien appairage par code PIN. « yes » signalerait un appareil à remplacer." },
      { code: "UUID: Handsfree (0000111e-0000-1000-8000-00805f9b34fb)", note: "Un service offert : mains libres. Un casque qui annoncerait un clavier serait suspect." },
    ] },
    further: [
      { name: "NIST SP 800-121 Rev. 2", url: "https://csrc.nist.gov/pubs/sp/800/121/r2/upd1/final", why: "Les modes de sécurité, les attaques connues et une liste de contrôle." },
      { name: "ANSSI, hygiène numérique des téléphones mobiles", url: "https://messervices.cyber.gouv.fr/guides/hygiene-numerique-des-telephones-mobiles", why: "Dix règles simples, dont couper Wi-Fi, Bluetooth et NFC quand ils ne servent pas." },
      { name: "BLUFFS", url: "https://francozappa.github.io/post/2023/bluffs-ccs23/", why: "La recherche de 2023, avec les parades proposées à la norme." },
    ],
  },
  "reseaux-mobiles": {
    points: [
      { title: "Ce que SUCI chiffre, et ce qu’il laisse", text: "Le téléphone chiffre la partie personnelle de son identité avec la clé publique de l’opérateur, rangée dans la SIM. Une clé neuve à chaque fois : deux demandes ne se ressemblent pas. Il existe aussi un mode « nul », qui ne masque rien. Le NIST conseille aux opérateurs d’activer SUCI avec un vrai chiffrement." },
      { title: "5G, mais laquelle ?", text: "En 5G non autonome (NSA), l’antenne est nouvelle, mais le cœur reste celui de la 4G : pas de SUCI. Il faut la 5G autonome (SA). En 4G, la SIM et le réseau s’authentifient bien l’un l’autre, mais une fausse antenne peut demander l’IMSI avant cette étape." },
      { title: "Fermer la 2G sur le téléphone aussi", text: "En France métropolitaine, la 2G s’est arrêtée en 2026 : le 20 octobre chez Orange, dont Free se servait, et au plus tard le 15 décembre chez SFR et Bouygues Telecom. Elle vit encore dans d’autres pays, et une fausse antenne peut toujours l’imiter. Couper la 2G dans les réglages du téléphone, ou par la gestion du parc, garde donc son sens." },
      { title: "Des tranches, un seul matériel", text: "Une tranche de réseau (slice) est un réseau logique avec ses propres garanties : débit, faible latence, objets. La séparation est logicielle, comme entre machines virtuelles. Demandez à l’opérateur ce qui est partagé, qui administre, et comment une tranche saturée n’affame pas les autres." },
      { title: "Où s’arrête le chiffrement radio", text: "Il protège le trajet dans l’air, puis l’opérateur voit le trafic. Le SMS et la signalisation entre opérateurs (SS7, Diameter) reposent sur une confiance ancienne. Pour l’entreprise : VPN ou TLS par-dessus, et pas de SMS pour les accès sensibles." },
      { title: "Satellite : la physique, puis les terminaux", text: "À 35 786 km, quatre traversées prennent déjà 477 ms à la vitesse de la lumière. Un faisceau peut couvrir un pays entier : beaucoup de monde peut l’écouter. En février 2022, l’attaque contre le réseau KA-SAT a mis hors service des dizaines de milliers de modems : l’intrus était entré par un VPN mal réglé, jusqu’au réseau de gestion au sol." },
    ],
    specimen: { title: "Une identité, masquée puis lue", lines: [
      { code: "SUPI : imsi-001010000004821", note: "L’identité permanente : 001 (pays de test), 01 (réseau de test), puis dix chiffres propres à l’abonné." },
      { code: "type0.rid0.schid1.hnkey27", note: "Le début du SUCI, écrit en texte. Type 0 : un IMSI. Schéma 1 : le profil A, sur Curve25519. La clé publique utilisée porte le numéro 27." },
      { code: ".ecckey<cle publique du moment, 32 octets>", note: "Fabriquée pour cette seule demande. L’opérateur s’en sert pour retrouver le secret commun." },
      { code: ".cip<5 octets>.mac<8 octets>", note: "Les dix chiffres de l’abonné, chiffrés, puis un code qui révèle toute modification." },
      { code: "@5gc.mnc001.mcc001.3gppnetwork.org", note: "Le réseau d’origine, en clair : l’antenne visitée doit savoir à qui transmettre." },
      { code: "type0.rid0.schid0.userid0000004821", note: "Le même abonné avec le schéma 0, dit « nul ». Le format est celui d’un SUCI, mais l’identité se lit. C’est ce qu’il faut éviter." },
    ] },
    further: [
      { name: "CERT-FR, téléphones mobiles : état de la menace", url: "https://cert.cyber.gouv.fr/cti/CERTFR-2025-CTI-012/", why: "Le panorama français de novembre 2025 : réseaux, applications, logiciels espions." },
      { name: "NIST CSWP 36A, SUCI", url: "https://csrc.nist.gov/pubs/cswp/36/a/protecting-subscriber-identifiers-with-suci-applyi/final", why: "Le livre blanc de mars 2026 : à quoi sert SUCI et comment vérifier qu’il est actif." },
      { name: "CISA, réseaux par satellite", url: "https://www.cisa.gov/news-events/cybersecurity-advisories/aa22-076a", why: "Les recommandations publiées après l’attaque de 2022, pour les opérateurs et leurs clients. Page archivée, en anglais." },
    ],
  },
};
