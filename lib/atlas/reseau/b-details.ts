import type { Details } from "../types";

/** Domain 4, rooms cloisons and brouillage. */

const RFC = "https://www.rfc-editor.org/rfc/rfc";
const DDOS_GUIDE = { name: "CISA, comprendre les attaques DDoS et y répondre", url: "https://www.cisa.gov/resources-tools/resources/understanding-and-responding-distributed-denial-service-attacks" };
const ADMIN_GUIDE = { name: "CISA, durcir une infrastructure de communication", url: "https://www.cisa.gov/resources-tools/resources/enhanced-visibility-and-hardening-guidance-communications-infrastructure" };

export const DETAILS: Record<string, Details> = {
  segmentation: {
    points: [
      { title: "4 094 VLAN, pas un de plus", text: "La norme 802.1Q ajoute 4 octets à la trame, dont 12 bits pour le numéro. Deux valeurs sont réservées : il reste 4 094 VLAN. VXLAN utilise 24 bits, soit environ 16 millions de segments, transportés dans UDP (port 4789). Il n’authentifie et ne chiffre rien par lui-même." },
      { title: "Séparé ne veut pas dire chiffré", text: "Un VRF donne à chaque client sa table de routage, même si deux clients utilisent les mêmes adresses privées. Les VPN MPLS des opérateurs reposent sur ce principe. Le trafic y est séparé, pas chiffré : l’opérateur peut le lire. Un pare-feu peut aussi se découper en plusieurs pare-feu logiques : ce sont les domaines virtuels (virtual domains)." },
      { title: "Hors bande, du plus solide au plus simple", text: "Pour l’administration, la CISA recommande un réseau hors bande, physiquement séparé de celui qui porte les données. À défaut, un VPN IPsec réservé à cet usage limite le risque. Administrer par le réseau de production, même dans un VLAN à part, c’est rester dans la bande (in-band) : on partage ses équipements, et ses pannes." },
      { title: "Isoler deux voisins du même VLAN", text: "Un VLAN privé (private VLAN) a des ports isolés, qui ne parlent qu’au port dit « promiscuous », en général la passerelle. Utile pour un hôtel, des caméras ou des serveurs de clients différents. Le filtrage de la passerelle doit empêcher le retour par le haut." },
      { title: "L’air gap a ses propres portes", text: "Les données entrent par une clé, un disque ou un portable de maintenance. On prévoit un poste de contrôle des supports. Quand il faut seulement faire sortir des mesures, une diode réseau laisse passer dans un seul sens, par construction matérielle." },
      { title: "Un pare-feu ne voit que ce qui le traverse", text: "Le trafic est-ouest reste souvent à l’intérieur d’un commutateur ou d’un hyperviseur. La sonde placée à la sortie d’Internet n’en sait rien. Découper oblige ce trafic à passer par un point où l’on peut le filtrer et le noter." },
    ],
    specimen: { title: "La porte entre deux VLAN, sur un routeur Cisco IOS", lines: [
      { code: "ip access-list extended ACCUEIL", note: "Une liste nommée. Elle se lit de haut en bas et s’arrête à la première ligne qui correspond." },
      { code: " permit udp any eq bootpc any eq bootps", note: "Le DHCP. Un poste qui démarre n’a pas encore d’adresse : sans cette ligne, il n’en obtiendrait pas à travers le routeur." },
      { code: " permit udp 10.20.0.0 0.0.255.255 host 10.50.0.53 eq domain", note: "Le DNS de la maison, et lui seul. 0.0.255.255 est un masque inversé : il couvre 10.20.0.0/16. En vrai, on ajoute la même ligne en TCP, pour les réponses trop longues." },
      { code: " permit tcp 10.20.0.0 0.0.255.255 host 10.50.0.10 eq 443", note: "L’accueil joint le planning, en HTTPS. Le port d’administration du même serveur n’est pas dans la liste." },
      { code: " deny ip any 10.0.0.0 0.255.255.255 log", note: "Tout le reste du réseau interne reste fermé, et les tentatives sont notées. Un poste de l’accueil qui touche cette ligne souvent mérite une visite." },
      { code: " permit ip 10.20.0.0 0.0.255.255 any", note: "Ce qui n’est pas interne part vers Internet, où le pare-feu prend le relais. L’ordre compte : placée plus haut, cette ligne ouvrirait tout." },
      { code: "interface Vlan20", note: "La passerelle du VLAN de l’accueil." },
      { code: " ip access-group ACCUEIL in", note: "La liste s’applique à ce qui vient du VLAN 20. Sans cette ligne, elle existe mais ne filtre rien. Une fin implicite bloque ce qui n’est cité nulle part." },
    ] },
    further: [
      { ...ADMIN_GUIDE, why: "Le réseau d’administration : physique, logique, et ce que l’on perd en passant de l’un à l’autre." },
      { name: "CISA, Layering Network Security Through Segmentation", url: "https://www.cisa.gov/sites/default/files/publications/layering-network-security-segmentation_infographic_508_0.pdf", why: "Une page illustrée : le même réseau à plat, puis découpé." },
      { name: "RFC 7348, VXLAN", url: `${RFC}7348`, why: "La limite des 4 094 VLAN, et ce que l’on a construit pour la dépasser." },
    ],
  },
  "zone-demilitarisee": {
    points: [
      { title: "Trois pattes ou deux pare-feu", text: "Un pare-feu à trois interfaces (Internet, DMZ, interne) coûte moins cher, mais une seule faille ou une seule erreur ouvre tout. Deux équipements physiquement distincts demandent deux erreurs au lieu d’une. Deux marques différentes réduisent le risque d’une faille commune, et demandent deux compétences." },
      { title: "Rediriger un port n’est pas une rupture", text: "Avec une simple redirection (NAT), le paquet du visiteur arrive tel quel jusqu’au serveur. Un proxy inverse termine la connexion, comprend la demande et en ouvre une autre. Il peut vérifier, limiter et noter. C’est la rupture protocolaire." },
      { title: "Surveiller aussi ce qui sort", text: "Un serveur web exposé répond, il appelle rarement. On ferme ses connexions sortantes, sauf les mises à jour vers un dépôt connu. Un intrus aura alors du mal à télécharger ses outils ou à joindre son serveur de commande." },
      { title: "Bastion : deux sens", text: "Dans le vocabulaire de l’examen, le bastion host est une machine exposée et durcie. En entreprise, « bastion » désigne souvent le serveur de rebond (jump server) par lequel passent les administrateurs. Lisez le contexte." },
      { title: "Une règle peut en cacher une autre", text: "La plupart des pare-feu appliquent la première règle qui correspond. Une règle large placée en haut masque celles du dessous (shadowed rule). Quelques-uns font l’inverse : dans pf, d’OpenBSD, la dernière qui correspond décide, sauf mot-clé « quick »." },
      { title: "Une DMZ, ou plusieurs", text: "Le relais de courriel, le portail et l’accès distant n’ont pas les mêmes visiteurs. Dans une seule DMZ, la chute de l’un expose les autres. On les sépare, avec un filtrage entre eux." },
    ],
    specimen: { title: "Les deux portes, écrites pour nftables (Linux)", lines: [
      { code: "type filter hook forward priority filter; policy drop;", note: "On traite ce qui traverse la machine. Ce qu’aucune règle n’admet est jeté : fermé par défaut." },
      { code: "ct state established,related accept", note: "Le pare-feu est à état : les réponses des échanges déjà admis passent sans autre règle." },
      { code: "iifname \"internet\" oifname \"dmz\" ip daddr 192.0.2.10 tcp dport 443 accept", note: "La première porte. D’Internet vers le proxy inverse, en HTTPS. Une adresse, un port." },
      { code: "iifname \"dmz\" oifname \"lan\" ip saddr 192.0.2.10 ip daddr 10.50.0.20 tcp dport 8443 accept", note: "La seconde porte. Le proxy, vers l’application, sur son port. Une autre machine de la DMZ n’a pas ce droit." },
      { code: "iifname \"dmz\" oifname \"lan\" log prefix \"dmz-vers-lan \" counter drop", note: "Tout autre essai de la DMZ vers l’interne est noté, compté, puis jeté. Cette ligne devrait rester à zéro : sinon, on enquête." },
      { code: "iifname \"dmz\" oifname \"internet\" ip daddr 198.51.100.25 tcp dport 443 accept", note: "La DMZ ne sort que vers le dépôt de mises à jour." },
    ] },
    further: [
      { name: "NIST SP 800-44 Version 2", url: "https://csrc.nist.gov/pubs/sp/800/44/ver2/final", why: "Protéger un serveur web public, dont sa place dans le réseau." },
      { name: "NIST SP 800-41 Rev. 1", url: "https://csrc.nist.gov/pubs/sp/800/41/r1/final", why: "Les architectures de pare-feu, DMZ comprise." },
    ],
  },
  "micro-segmentation": {
    points: [
      { title: "Trois endroits où filtrer", text: "Un agent sur la machine : précis, mais un intrus devenu administrateur peut l’arrêter. L’hyperviseur ou le commutateur virtuel : hors de portée de la machine invitée. Le réseau : pour les imprimantes et caméras, où rien ne s’installe. Une politique centrale appliquée en tous ces points s’appelle un pare-feu distribué (distributed firewall)." },
      { title: "Le réseau superposé (overlay)", text: "Un segment VXLAN relie des machines éloignées comme si elles partageaient un commutateur. Il suit la machine quand elle se déplace. Mais un intrus sur le réseau porteur peut y glisser ses propres paquets : la norme conseille alors des protections comme IPsec." },
      { title: "Une étiquette plutôt qu’une adresse", text: "Dans un cluster de conteneurs, une adresse IP vit parfois quelques minutes. La règle s’appuie donc sur une étiquette ou sur l’identité du service, prouvée par un certificat. Conséquence : qui peut changer une étiquette peut changer d’accès." },
      { title: "Kubernetes : ouvert au départ", text: "Sans NetworkPolicy, un pod accepte toute connexion. Dès qu’une règle le vise en entrée, seul ce qui est listé passe. Les règles s’additionnent, aucune ne retranche. Et si le composant réseau du cluster ne les applique pas, elles n’ont aucun effet, sans message d’erreur." },
      { title: "Les services que tout le monde appelle", text: "DNS, annuaire, sauvegarde et supervision touchent presque toutes les machines. Ce sont les chemins favoris d’un intrus. On leur donne des règles à part, dans le bon sens : le serveur de sauvegarde appelle, on ne l’appelle pas." },
      { title: "Pourquoi un projet s’arrête", text: "Une période d’observation trop courte oublie la clôture annuelle, et la règle casse la paie. L’équipe rouvre alors tout « pour un temps ». Avancer application par application, avec un retour arrière prêt, vaut mieux qu’une grande bascule." },
    ],
    specimen: { title: "Extrait d’une règle Kubernetes : qui joint la base de paie ?", lines: [
      { code: "kind: NetworkPolicy", note: "Une règle réseau, rangée avec le code de l’application et relue comme lui." },
      { code: "metadata: { name: paie-base, namespace: paie }", note: "Elle ne vaut que dans cet espace de noms." },
      { code: "spec:\n  podSelector: { matchLabels: { app: paie-base } }", note: "Qui est protégé : les pods de cet espace de noms qui portent cette étiquette, sur n’importe quelle machine et quelle que soit leur adresse." },
      { code: "  policyTypes: [Ingress, Egress]", note: "Les deux sens sont pris en charge. Un sens cité ici sans aucune règle est fermé." },
      { code: "  ingress: [{ from: [{ podSelector: { matchLabels: { app: paie-api } } }],", note: "Qui peut entrer : le service de paie, du même espace de noms. Aucun autre pod, même installé sur la même machine." },
      { code: "              ports: [{ protocol: TCP, port: 5432 }] }]", note: "Et sur ce seul port : celui de PostgreSQL." },
      { code: "  egress: []", note: "La base n’ouvre aucune connexion, pas même vers le DNS. Ses réponses au service de paie passent quand même : elles appartiennent à un échange admis." },
    ] },
    further: [
      { name: "CISA, Microsegmentation in Zero Trust, Part One", url: "https://www.cisa.gov/resources-tools/resources/microsegmentation-zero-trust-part-one-introduction-and-planning", why: "Le guide de juillet 2025 : les phases d’un projet, et des exemples." },
      { name: "Kubernetes, politiques réseau", url: "https://kubernetes.io/fr/docs/concepts/services-networking/network-policies/", why: "En français : le sens exact de chaque champ." },
      { name: "NIST SP 800-207, Zero Trust Architecture", url: "https://csrc.nist.gov/pubs/sp/800/207/final", why: "La micro-segmentation, une des trois voies vers la confiance zéro." },
    ],
  },
  "plans-reseau": {
    points: [
      { title: "Une table : reconnaître, agir, compter", text: "Dans OpenFlow, le commutateur reçoit des règles : quels champs reconnaître, quoi faire, combien de paquets sont passés. Ce qui ne correspond à rien est jeté ou envoyé au contrôleur, selon la dernière règle. Trop de paquets inconnus peuvent donc le saturer." },
      { title: "Quand le contrôleur ne répond plus", text: "Deux comportements, à choisir. Mode « secure » : les règles déjà posées servent jusqu’à leur fin de vie, rien de neuf ne s’ouvre. Mode « standalone » : l’équipement redevient un commutateur ordinaire. Le trafic continue, mais sans vos filtres." },
      { title: "Protéger celui qui décide", text: "Plusieurs contrôleurs en grappe, TLS avec certificats des deux côtés vers les équipements, une API nord avec des droits par rôle, un réseau d’administration séparé. Une application branchée au nord a parfois autant de pouvoir qu’un administrateur." },
      { title: "Le plan de contrôle se noie facilement", text: "Le processeur d’un routeur est bien plus lent que ses circuits de transfert. Un flot de messages adressés au routeur lui-même peut l’occuper assez pour qu’il perde ses voisins. On limite ce débit (control plane policing) et on authentifie les échanges de routage." },
      { title: "SD-WAN : plus de sorties à garder", text: "Un orchestrateur envoie sa configuration à chaque agence, qui monte ses tunnels chiffrés, souvent en IPsec. Si l’agence sort directement sur Internet, elle ne passe plus par le pare-feu du siège. Il faut une protection sur place, ou un service SASE." },
      { title: "NFV : un étage de plus", text: "Le pare-feu virtuel partage un serveur avec d’autres. Il hérite des failles de l’hyperviseur et de la lenteur d’un voisin trop gourmand. En échange, on en démarre un second en quelques minutes." },
    ],
    specimen: { title: "La table d’un commutateur piloté (ovs-ofctl dump-flows)", lines: [
      { code: "cookie=0x1f, duration=3605.214s, table=0,", note: "Un repère choisi par le contrôleur, et l’âge de la règle : un peu plus d’une heure." },
      { code: "n_packets=48210, n_bytes=8677800,", note: "Ce qu’elle a déjà vu passer : 180 octets par paquet en moyenne, des demandes plutôt courtes. Une règle à zéro depuis des mois est à revoir." },
      { code: "idle_timeout=300, priority=200,", note: "Elle s’efface après 300 secondes sans trafic. Si plusieurs règles conviennent, la plus haute priorité gagne." },
      { code: "tcp,in_port=3,nw_src=10.20.0.0/16,nw_dst=10.50.0.10,tp_dst=443", note: "Ce qu’elle reconnaît : le port d’entrée, les adresses, le port TCP. Un commutateur classique de couche 2 choisit le port d’après l’adresse MAC." },
      { code: "actions=output:7", note: "Ce qu’elle fait : envoyer par le port 7. Le chemin a été décidé ailleurs." },
      { code: "priority=100,ip,nw_src=10.30.0.0/16 actions=drop", note: "Une autre règle : tout ce qui vient des caméras est jeté. Le même équipement transporte et filtre." },
      { code: "priority=0 actions=CONTROLLER:65535", note: "La règle de dernier recours : ce que l’on ne connaît pas est envoyé au contrôleur." },
    ] },
    further: [
      { name: "RFC 7426, SDN : couches et vocabulaire", url: `${RFC}7426`, why: "Les plans et les interfaces, définis avec soin." },
      { name: "NIST SP 800-215", url: "https://csrc.nist.gov/pubs/sp/800/215/final", why: "Le réseau d’entreprise d’aujourd’hui : SD-WAN, SASE, micro-segmentation." },
      { ...ADMIN_GUIDE, why: "Comment isoler le plan de gestion." },
    ],
  },
  "reseau-cloud": {
    points: [
      { title: "Compter ses adresses", text: "Chez AWS, un sous-réseau va de /28 à /16, et cinq adresses y sont réservées. Un /28 en contient 16 : il en reste 11. Deux VPC dont les plages se chevauchent ne pourront pas être appairés. Le plan d’adressage se décide donc avant tout le reste." },
      { title: "Les ports éphémères", text: "Le visiteur choisit au hasard le port où il attend la réponse : à partir de 49152 pour un Windows récent, souvent à partir de 32768 sous Linux. Une ACL sans état doit ouvrir cette plage vers l’extérieur. AWS conseille 1024 à 65535 pour couvrir tous les clients." },
      { title: "Un groupe peut en citer un autre", text: "« Le groupe base accepte le port 5432 depuis le groupe application. » Aucune adresse dans la règle : une nouvelle machine du groupe a le bon accès dès sa naissance. C’est la voie la plus simple vers la micro-segmentation dans le cloud." },
      { title: "L’appairage ne se prolonge pas", text: "Si A est relié à B et B à C, A n’atteint pas C. Relier 10 VPC deux à deux demande 45 liens. Au-delà de quelques-uns, on passe par un concentrateur (transit gateway), et l’on y pose l’inspection." },
      { title: "Ce que ces filtres ne voient pas", text: "Chez AWS, ni les groupes de sécurité ni les ACL ne filtrent le DNS du fournisseur ou le service de métadonnées (169.254.169.254). Ce dernier peut livrer des clés temporaires. Il se règle sur la machine : IMDSv2 exige un jeton de session." },
      { title: "Laisser moins de portes publiques", text: "Un point d’accès privé (endpoint) relie le VPC au stockage ou à la base gérée sans adresse publique. On ferme ensuite l’entrée publique du service. Oublier cette seconde étape laisse les deux chemins ouverts." },
    ],
    specimen: { title: "Un visiteur sans réponse, lu dans les journaux de flux (AWS)", lines: [
      { code: "2 123456789010 eni-0a1b2c3d4e5f60718", note: "La version du format, le compte, la carte réseau observée." },
      { code: "203.0.113.12 10.0.1.20 50112 443 6", note: "Source, destination, port source, port destination, protocole : 6, c’est TCP. Un visiteur demande la page en HTTPS." },
      { code: "6 360 1798016400 1798016460 ACCEPT OK", note: "Six paquets, 360 octets, une minute, admis. Six paquets de 60 octets : le visiteur recommence sans cesse son premier SYN." },
      { code: "10.0.1.20 203.0.113.12 443 50112 6", note: "L’enregistrement suivant montre le sens inverse. Le serveur répond, vers le port 50112 du visiteur." },
      { code: "11 660 1798016401 1798016460 REJECT OK", note: "Onze réponses bloquées : le serveur répète aussi les siennes. Un groupe de sécurité les aurait laissées passer d’office. C’est donc l’ACL du sous-réseau, sans règle de sortie." },
      { code: "2 123456789010 eni-0a1b2c3d4e5f60718 - - - - - - - 1798016460 1798016520 - SKIPDATA", note: "La minute suivante, des flux n’ont pas pu être notés. Le « OK » d’avant disait seulement que la journalisation marchait. Le contenu des échanges, lui, n’est jamais enregistré ici." },
    ] },
    further: [
      { name: "AWS, ACL réseau", url: "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html", why: "L’ordre des règles, l’absence d’état, et ce que l’ACL ne filtre pas." },
      { name: "Microsoft, groupes de sécurité réseau", url: "https://learn.microsoft.com/fr-fr/azure/virtual-network/network-security-groups-overview", why: "En français : la version d’Azure, à état." },
      { name: "NIST SP 800-125B", url: "https://csrc.nist.gov/pubs/sp/800/125/b/final", why: "Segmenter et filtrer un réseau de machines virtuelles : les options comparées." },
    ],
  },
  "diffusion-contenu": {
    points: [
      { title: "Les mots de la consigne", text: "« private » : seul le navigateur peut garder. « no-store » : personne ne garde. « no-cache » trompe : on peut garder, mais il faut redemander à l’origine avant de servir. « s-maxage » fixe la durée pour les caches partagés, et y remplace « max-age »." },
      { title: "Deux attaques qui se ressemblent", text: "Empoisonnement du cache : une demande piégée fait garder une mauvaise réponse, servie ensuite à tous. Tromperie du cache (cache deception) : la victime ouvre un lien qui ressemble à une image, le cache garde sa page personnelle, et l’attaquant vient la lire." },
      { title: "Cacher l’origine pour de bon", text: "N’admettre que les adresses du CDN ne suffit pas : un autre client du même CDN en vient aussi. On ajoute un certificat client propre à votre compte, que le CDN présente. Et l’on change l’adresse de l’origine après la mise en service, car l’ancienne figure dans des historiques DNS publics." },
      { title: "Deux trajets à chiffrer", text: "Visiteur vers nœud, nœud vers origine : ce sont deux connexions TLS. Certains réglages laissent la seconde en clair, ou n’y vérifient pas le certificat. Le cadenas du visiteur ne montre que la première." },
      { title: "Purger sans s’étouffer", text: "Vider tout le cache d’un coup renvoie tous les visiteurs vers l’origine, qui peut tomber. On purge par adresse ou par étiquette. Servir une copie périmée quand l’origine est en panne (stale-if-error) garde le site debout." },
      { title: "Du code venu d’ailleurs", text: "Un script chargé depuis un CDN public s’exécute dans votre page. L’attribut integrity (Subresource Integrity) en donne l’empreinte : si le fichier change, le navigateur ne l’exécute pas." },
    ],
    specimen: { title: "Les en-têtes d’une page servie par le cache", lines: [
      { code: "cache-control: public, max-age=300, s-maxage=3600", note: "La consigne de l’origine : cinq minutes dans le navigateur, une heure dans les caches partagés." },
      { code: "age: 1284", note: "L’âge de la copie, en secondes : un peu plus de 21 minutes. Le navigateur en tient compte : ses 300 secondes sont déjà passées, il redemandera donc au nœud la prochaine fois." },
      { code: "cache-status: edge-dakar; hit; ttl=2316", note: "Le nœud a répondu depuis sa copie. Il reste 2 316 secondes : 3 600 moins 1 284." },
      { code: "vary: accept-encoding", note: "Une copie par type de compression. Oublier ici un en-tête qui change la page, comme la langue, mélange les versions." },
      { code: "etag: \"v42\"", note: "La version du contenu. À expiration, le nœud demande « toujours v42 ? » au lieu de tout recharger." },
      { code: "cache-control: private, no-store", note: "Ce que doit porter, à la place, une page de relevés. Elle traverse le CDN sans y rester." },
    ] },
    further: [
      { name: "RFC 9111, HTTP Caching", url: `${RFC}9111`, why: "Ce qu’un cache a le droit de garder, et combien de temps." },
      { name: "MDN, la mise en cache HTTP", url: "https://developer.mozilla.org/fr/docs/Web/HTTP/Guides/Caching", why: "En français : cache privé ou partagé, place du CDN, calcul de l’âge d’une copie." },
      { ...DDOS_GUIDE, why: "La place d’un CDN dans une défense, et ses limites de confidentialité." },
    ],
  },
  "deni-service": {
    points: [
      { title: "SYN cookies : ne rien retenir", text: "Le serveur ne réserve plus de place à la première demande. Il cache l’essentiel dans son numéro de séquence. Le modèle décrit par la RFC 4987 : 5 bits de compteur, 3 bits pour la taille des segments, 24 bits calculés avec un secret. Seul un visiteur réel renvoie ce numéro. Le prix : certaines options TCP peuvent être perdues." },
      { title: "Les facteurs relevés par la CISA", text: "DNS : 28 à 54. NTP : 556,9. CLDAP : 56 à 70. Memcached : 10 000 à 51 000. C’est le rapport entre les octets utiles de la réponse et ceux de la demande. D’où le devoir de ne pas laisser chez soi un résolveur DNS ou un serveur NTP ouvert à tous." },
      { title: "En amont : jeter ou laver", text: "Le trou noir (blackhole) jette tout ce qui va vers l’adresse visée. Il sauve le reste du réseau, et achève le service visé. Le centre de nettoyage (scrubbing) détourne le trafic, retire l’attaque et rend le reste. Avec anycast, la même adresse vit en plusieurs lieux et partage la charge." },
      { title: "La lenteur aussi épuise", text: "Slowloris ouvre des connexions et envoie ses en-têtes au compte-gouttes. Presque aucun débit, mais toutes les places du serveur sont prises. On y répond par un délai maximal pour les en-têtes et une limite de connexions par client." },
      { title: "Les noms anciens de l’examen", text: "Smurf : ICMP vers une adresse de diffusion, avec la source de la victime. Fraggle : la même chose en UDP. Teardrop : des fragments qui se chevauchent. Land : source et destination identiques. Ping of death : un paquet trop grand. Corrigés depuis longtemps, mais au vocabulaire." },
      { title: "Tenir n’est pas gratuit", text: "Une application qui grandit toute seule dans le cloud tient bon, et la facture suit : c’est un déni économique. On fixe un plafond et une alerte de dépense. Après coup, on relit aussi les autres alertes : une attaque bruyante peut en couvrir une discrète." },
    ],
    specimen: { title: "Une inondation SYN, vue du serveur Linux", lines: [
      { code: "$ ss -Htan state syn-recv | wc -l", note: "Compter les connexions à moitié ouvertes : le serveur a répondu, le visiteur n’a jamais confirmé." },
      { code: "1024", note: "D’ordinaire, quelques-unes. Un compte rond et stable fait penser à une table pleine." },
      { code: "kernel: TCP: request_sock_TCP: Possible SYN flooding on port 0.0.0.0:443. Sending cookies.", note: "Le noyau le confirme et change de méthode. Une simple affluence peut aussi déclencher ce message : on vérifie avant de conclure." },
      { code: "net.ipv4.tcp_syncookies = 1", note: "Le réglage par défaut : les cookies ne servent que lorsque la table déborde." },
      { code: "net.ipv4.tcp_synack_retries = 5", note: "Cinq rappels avant d’abandonner, soit 63 secondes par connexion fantôme. Réduire ce nombre libère les places plus vite." },
      { code: "TcpExtSyncookiesRecv 312", note: "Les cookies revenus valables : 312 connexions menées à terme malgré la table pleine." },
    ] },
    further: [
      { ...DDOS_GUIDE, why: "Deux pages : construire, protéger, réagir." },
      { name: "CISA, UDP-Based Amplification Attacks", url: "https://www.cisa.gov/news-events/alerts/2014/01/17/udp-based-amplification-attacks", why: "Le tableau des facteurs, protocole par protocole." },
      { name: "RFC 4987, TCP SYN Flooding", url: `${RFC}4987`, why: "L’attaque, puis toutes les parades comparées." },
    ],
  },
  "usurpation-arp": {
    points: [
      { title: "L’annonce que personne n’a demandée", text: "Une machine peut dire « voici mon adresse » sans qu’on l’interroge : c’est l’ARP gratuit. Il a de bons usages, comme la bascule entre deux routeurs de secours. Beaucoup de systèmes mettent alors leur table à jour. C’est ce que l’intrus exploite." },
      { title: "Ce que DAI ne devine pas", text: "L’inspection ARP s’appuie sur les baux DHCP. Une imprimante en adresse fixe n’en a pas : il faut la déclarer, sinon ses annonces sont écartées. Les liens entre commutateurs sont déclarés de confiance, donc non vérifiés. Un seul port mal classé suffit à passer à côté." },
      { title: "Trois réponses de port security", text: "Chez Cisco, la fonction est éteinte au départ. Activée, elle admet une seule adresse par port, sauf autre réglage. Au-delà, « protect » jette les trames sans rien dire. « restrict » les jette, les compte et l’écrit dans le journal. « shutdown », le choix par défaut, coupe le port : très visible, mais un intrus peut s’en servir pour priver quelqu’un de réseau." },
      { title: "Pourquoi saturer la table CAM", text: "La table d’un commutateur de bureau retient quelques milliers à quelques dizaines de milliers d’adresses. Pour une adresse qu’il n’a pas pu ranger, il envoie la trame partout dans le VLAN. L’intrus reçoit alors une partie du trafic des autres, un peu comme sur un ancien concentrateur (hub)." },
      { title: "Deux façons de sauter de VLAN", text: "Se faire passer pour un commutateur : le port négocie un lien trunk (DTP) et reçoit tous les VLAN. Marquer deux fois : le premier commutateur retire l’étiquette du VLAN natif, le suivant lit la seconde. Cette voie ne marche que dans un sens, sans réponse." },
      { title: "En IPv6, un autre nom, la même faiblesse", text: "ARP n’existe pas en IPv6. La découverte de voisins (NDP) joue ce rôle, avec la même confiance. Une machine peut aussi se déclarer routeur. Les parades s’appellent RA Guard et inspection ND. Un réseau « sans IPv6 » en a souvent sur ses postes." },
    ],
    specimen: { title: "Un commutateur qui vérifie, puis qui signale (Cisco IOS)", lines: [
      { code: "ip dhcp snooping vlan 20", note: "Avec la commande générale « ip dhcp snooping », le commutateur note qui a reçu quelle adresse, et sur quel port." },
      { code: "ip arp inspection vlan 20", note: "Chaque annonce ARP du VLAN 20 est comparée à cette table." },
      { code: "interface GigabitEthernet1/0/48", note: "Le lien vers le reste du réseau, où se trouve le serveur DHCP." },
      { code: " ip dhcp snooping trust", note: "Seul ce port peut apporter des réponses DHCP. Sur les autres, un faux serveur parle dans le vide." },
      { code: " ip arp inspection trust", note: "Les annonces venues de ce lien ne sont pas vérifiées ici. À ne jamais poser sur un port de bureau." },
      { code: "%SW_DAI-4-DHCP_SNOOPING_DENY: 1 Invalid ARPs (Res) on Gi1/0/7, vlan 20.", note: "Une réponse ARP écartée sur le port 7. « Res » veut dire réponse, « Req » demande." },
      { code: "([0200.5e10.0007/10.20.0.1/0200.5e10.0031/10.20.0.41/09:12:04 UTC Wed Dec 23 2026])", note: "Qui annonce quoi à qui. La machine finissant par 0007 dit être 10.20.0.1, la passerelle. Son adresse MAC peut être inventée. Le port, noté par le commutateur, mène à la bonne prise." },
    ] },
    further: [
      { name: "CISA, sécuriser les équipements de réseau", url: "https://www.cisa.gov/news-events/news/securing-network-infrastructure-devices", why: "Séparer, durcir, limiter les échanges entre voisins : ce qui réduit la portée d’un empoisonnement ARP." },
      { name: "MITRE ATT&CK T1557.002", url: "https://attack.mitre.org/techniques/T1557/002/", why: "L’empoisonnement du cache ARP observé dans de vraies attaques." },
      { name: "RFC 826, ARP", url: `${RFC}826`, why: "Dix pages de 1982. On y voit que la confiance est là dès le départ." },
    ],
  },
  "attaques-dns": {
    points: [
      { title: "Deux nombres à deviner, pas un", text: "Le numéro de la question tient sur 16 bits : 65 536 valeurs. En tirant aussi le port au hasard, on multiplie par environ 64 000. Cette mesure s’est répandue après la faille montrée par Dan Kaminsky en 2008. Un routeur qui renumérote les ports à la suite peut l’annuler." },
      { title: "Les portes du détournement", text: "Le compte chez le bureau d’enregistrement, l’hébergeur DNS, ou un vieil alias (CNAME) vers un service résilié, que n’importe qui peut reprendre. Parades : second facteur, verrou de registre (registry lock), relevé régulier des enregistrements, retrait des alias inutiles." },
      { title: "À quoi ressemble un tunnel", text: "Un poste demande sans cesse des noms longs, tous différents, sous un même domaine. Un morceau de nom fait 63 octets au plus, un nom complet 255 : c’est lent, mais un fichier de mots de passe est petit. On oblige chaque poste à passer par le résolveur interne, et on y examine les noms : ce passage obligé ne suffit pas à arrêter un tunnel." },
      { title: "DNSSEC a ses propres pannes", text: "La zone est signée (RRSIG), sa clé est confirmée par la zone parente (DS). Une signature périmée ou un DS oublié lors d’un changement, et le nom disparaît pour tous ceux qui vérifient. Il faut renouveler, et surveiller les dates." },
      { title: "Sans toucher au DNS", text: "Le fichier hosts du poste passe en général avant le DNS. Un faux DHCP ou une box piratée peut aussi imposer un autre résolveur. L’utilisateur tape la bonne adresse et arrive ailleurs : c’est le pharming. Le certificat du site reste alors le dernier garde-fou." },
      { title: "Un DNS qui protège", text: "Un résolveur filtrant (protective DNS) ne répond pas pour les domaines connus comme malveillants. Le NIST le recommande depuis 2026 partout où c’est possible. Il faut alors empêcher les navigateurs de le contourner par un service DoH extérieur." },
    ],
    specimen: { title: "Une réponse vérifiée, lue avec dig +dnssec", lines: [
      { code: ";; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 41207", note: "Le nom existe. 41207 est le numéro de cette question. Le résolveur en tire un autre au hasard quand il interroge le serveur officiel : c’est celui-là qu’un faussaire doit deviner." },
      { code: ";; flags: qr rd ra ad; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1", note: "« ad » : le résolveur a vérifié les signatures. Cette mention ne vaut que si le trajet jusqu’à lui est sûr." },
      { code: "www.tamarin.example. 300 IN A 192.0.2.10", note: "L’adresse, valable 300 secondes. Une fausse réponse fixerait sa propre durée, souvent bien plus longue." },
      { code: "www.tamarin.example. 300 IN RRSIG A 13 3 300 20270105000000 20261222000000 34505 tamarin.example. kJ8v…", note: "La signature. Algorithme 13 (ECDSA P-256), fin le 5 janvier 2027, début le 22 décembre 2026, clé numéro 34505." },
      { code: ";; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 58114", note: "Le même nom un autre jour, après une altération ou une signature périmée : le résolveur préfère ne rien donner." },
      { code: "; EDE: 6 (DNSSEC Bogus)", note: "La raison, sur les résolveurs récents : la vérification a échoué. Une signature périmée peut porter son propre code, le 7." },
    ] },
    further: [
      { name: "NIST SP 800-81 Rev. 3", url: "https://csrc.nist.gov/pubs/sp/800/81/r3/final", why: "La version de mars 2026 : DNS filtrant, DNS chiffré, noms trompeurs." },
      { name: "RFC 5452", url: `${RFC}5452`, why: "Les calculs : combien de fausses réponses pour réussir ?" },
    ],
  },
  "ecoute-reseau": {
    points: [
      { title: "Port miroir ou TAP", text: "Un lien à 1 Gbit/s transporte 1 Gbit/s dans chaque sens. Recopié vers un seul port à 1 Gbit/s, il déborde, et des paquets manquent. Le port miroir écarte aussi les trames abîmées. Un TAP recopie tout ce qui passe sur le lien : on le préfère pour une sonde ou une preuve." },
      { title: "Ce qui dépasse malgré TLS", text: "Les adresses, l’heure, la taille des échanges, et souvent le nom du site (SNI), envoyé en clair au début. L’extension ECH le chiffre : c’est la RFC 9849, de mars 2026. TLS 1.3 cache déjà le certificat du serveur, que TLS 1.2 montrait." },
      { title: "Copier aujourd’hui, lire demain", text: "Un trafic chiffré se garde. Avec la confidentialité persistante (forward secrecy), voler plus tard la clé du serveur n’ouvre pas les anciens échanges. Contre un futur ordinateur quantique, il faut en plus un échange de clés résistant." },
      { title: "La fibre s’écoute aussi", text: "Courber une fibre en laisse sortir un peu de lumière. Il faut y accéder, et la perte se mesure. La fibre rayonne beaucoup moins qu’un câble de cuivre et ne craint pas les interférences. L’examen la donne plus difficile à écouter, pas impossible." },
      { title: "Chercher l’écoute", text: "Une carte qui écoute sans parler ne se voit presque pas du réseau. On vérifie plutôt ce qui la permet : sessions de port miroir configurées, prises ouvertes, boîtiers inconnus dans les baies. Un miroir distant (ERSPAN) envoie la copie à travers le réseau, en général sans chiffrement." },
      { title: "Une capture est une donnée sensible", text: "Le fichier contient des noms, des cookies, parfois des mots de passe. Et capter les échanges d’autrui sans droit est une infraction fédérale (Wiretap Act, 18 USC 2511), sauf exception, comme l’accord d’une des parties. Il faut donc une autorisation, une durée, un lieu protégé. On limite dès le départ : une machine, un port, les seuls en-têtes si cela suffit." },
    ],
    specimen: { title: "Trois paquets lus par tcpdump, puis un quatrième", lines: [
      { code: "$ sudo tcpdump -i eth0 -nn 'host 10.50.0.10 and tcp'", note: "Écouter une carte et une seule machine. -nn garde les adresses et les ports en chiffres. La capture demande des droits élevés." },
      { code: "09:12:04.318211 IP 10.20.0.41.51844 > 10.50.0.10.443: Flags [S], seq 2817364501, win 64240, options […], length 0", note: "L’ouverture. Adresses, ports, heure et numéro de départ : tout cela est lisible, même quand la suite sera chiffrée. Les options TCP sont abrégées ici." },
      { code: "09:12:04.318590 IP 10.50.0.10.443 > 10.20.0.41.51844: Flags [S.], seq 90211734, ack 2817364502, win 65160, options […], length 0", note: "Le serveur accepte. Le point, dans [S.], veut dire ACK : il accuse réception du numéro suivant." },
      { code: "09:12:04.319402 IP 10.20.0.41.51844 > 10.50.0.10.443: Flags [P.], seq 1:518, ack 1, win 502, options […], length 517", note: "Le premier message TLS, après un simple accusé de réception qui n’est pas montré. 517 octets, dont le nom du site en clair, sauf avec ECH. Les données de l’application viendront après, chiffrées." },
      { code: "09:13:10.007115 IP 10.20.0.41.41190 > 10.50.0.10.80: Flags [P.], seq 1:143, ack 1, win 502, options […], length 142: HTTP: GET /planning HTTP/1.1", note: "Port 80, sans TLS : la demande se lit en entier. Voilà ce qu’un audit interne cherche à faire disparaître." },
    ] },
    further: [
      { name: "Wiretap Act, 18 USC 2511", url: "https://www.law.cornell.edu/uscode/text/18/2511", why: "Ce qu’il est interdit d’intercepter, et les exceptions, dont le consentement." },
      { name: "Wireshark, capturer sur Ethernet", url: "https://wiki.wireshark.org/CaptureSetup/Ethernet", why: "Pourquoi l’on ne voit que son propre trafic, et comment capturer proprement." },
      { name: "MITRE ATT&CK T1040", url: "https://attack.mitre.org/techniques/T1040/", why: "L’écoute vue des attaquants, avec les mesures qui la réduisent." },
    ],
  },
  "vol-session": {
    points: [
      { title: "Un départ imprévisible", text: "Le numéro de départ d’une connexion TCP se calcule : une horloge, plus une fonction des adresses, des ports et d’un secret. Un inconnu ne peut pas le prévoir. Dans les années 1990, il avançait par pas réguliers, et l’on pouvait parler à l’aveugle à la place d’un autre." },
      { title: "Couper est plus simple que parler", text: "Fermer la connexion d’un autre demandait un numéro à peu près juste. La RFC 5961 exige désormais le numéro exact. Si le message est proche sans être exact, la machine demande confirmation par un « challenge ACK » au lieu de couper." },
      { title: "BCP 38, strict ou souple", text: "Le contrôle uRPF regarde la route de retour. Strict : la source doit revenir par la même interface. Très efficace côté client, il coupe du trafic valable si l’aller et le retour diffèrent. Souple : une route existe quelque part. Il n’arrête presque que les adresses jamais annoncées." },
      { title: "Compter pour ne pas revivre", text: "IPsec numérote ses paquets et tient une fenêtre, de 64 par défaut dans la norme : un numéro déjà vu ou trop ancien est écarté. TLS numérote aussi ses messages. L’exception : les données envoyées d’avance en TLS 1.3 (0-RTT) peuvent être rejouées. On n’y met jamais un paiement." },
      { title: "Nonce, heure, compteur", text: "Un nonce tiré au hasard oblige à retenir ceux qui ont servi. Une heure évite cette mémoire, si les horloges sont d’accord : Kerberos tolère cinq minutes par défaut. Un compteur suppose un seul fil d’échange. On combine souvent une heure courte et un nonce." },
      { title: "Le même mot, deux étages", text: "Détourner une connexion TCP est devenu rare avec TLS. Voler le cookie d’une session web reste courant, et TLS n’y peut rien si le vol a lieu sur le poste. À l’examen, regardez si l’énoncé parle de numéros de séquence ou de jeton." },
    ],
    specimen: { title: "Ne pas laisser sortir de fausses adresses (Cisco IOS)", lines: [
      { code: "ip access-list extended SORTIE", note: "BCP 38 appliqué chez soi : ce qui quitte la maison doit porter une adresse de la maison." },
      { code: " permit ip 192.0.2.0 0.0.0.255 any", note: "Les adresses publiques de la mutuelle. En sortie, le filtre passe après la traduction d’adresses : c’est bien l’adresse publique qu’il voit." },
      { code: " deny ip any any log", note: "Toute autre source est fausse, ou mal traduite. La ligne note qui essaie : souvent une machine infectée, parfois un oubli de réglage." },
      { code: "interface GigabitEthernet0/0/0", note: "Le lien vers l’opérateur." },
      { code: " ip access-group SORTIE out", note: "La liste s’applique à ce qui part vers Internet." },
      { code: "interface GigabitEthernet0/0/1", note: "Le lien vers le réseau interne." },
      { code: " ip verify unicast source reachable-via rx", note: "uRPF strict : un paquet n’entre que si la route vers sa source repart par ce même lien. « any » au lieu de « rx » donnerait la version souple." },
    ] },
    further: [
      { name: "RFC 2827, BCP 38", url: `${RFC}2827`, why: "Dix pages : pourquoi chaque réseau doit filtrer ses propres sorties." },
      { name: "RFC 5961", url: `${RFC}5961`, why: "Comment TCP résiste aux messages envoyés à l’aveugle." },
      { name: "NIST SP 800-189", url: "https://csrc.nist.gov/pubs/sp/800/189/final", why: "Filtrer les adresses usurpées à la source, et protéger les routes." },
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
