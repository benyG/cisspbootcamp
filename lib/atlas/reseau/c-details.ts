import type { Details } from "../types";
import { DETAILS_LIAISONS, nist, rfc } from "./c-details-liaisons";

/** Domain 4, "Allons dans les détails". Room: equipements (the other room is in c-details-liaisons.ts). */

export const DETAILS: Record<string, Details> = {
  "commutateur-routeur": {
    points: [
      { title: "Choisir la trace utile au diagnostic", text: "Sur une panne locale, examinez le port, la zone et l’apprentissage des adresses du commutateur. Pour un trafic entre réseaux, examinez aussi la route, la passerelle et les règles appliquées au passage." },
      { title: "Comment le commutateur apprend", text: "Il lit l’adresse MAC source de chaque trame et retient la prise dans une table (CAM), souvent pour 300 secondes. Une destination inconnue est envoyée à toutes les prises du même VLAN. Un intrus qui remplit la table de fausses adresses obtient cet effet (MAC flooding). Une limite d’adresses par port l’arrête." },
      { title: "La boucle, et l’arbre qui la coupe", text: "Une trame Ethernet n’a pas de compteur de vie comme le TTL d’IP. Deux chemins entre commutateurs, et une diffusion tourne jusqu’à saturer le réseau. STP garde un seul chemin actif, RSTP bascule plus vite. BPDU guard ferme une prise de bureau où apparaît un commutateur, pour que personne ne devienne racine de l’arbre." },
      { title: "Les collisions, une affaire ancienne", text: "En semi-duplex, une machine écoute avant de parler et s’arrête si deux signaux se heurtent (CSMA/CD). Avec un commutateur en duplex intégral, il n’y a plus de collision. L’examen continue de compter un domaine par port. Le Wi-Fi, lui, cherche à éviter la collision (CSMA/CA)." },
      { title: "Le commutateur de niveau 3", text: "Il route entre VLAN dans son propre matériel, avec des listes de filtrage. Un routeur retire la trame, enlève 1 au TTL et refait une trame pour le saut suivant. Il ne relaie pas les diffusions, sauf réglage exprès : le relais DHCP transforme ainsi une demande locale en message adressé au serveur." },
      { title: "Protéger l’administration", text: "SSH et SNMPv3 à la place de Telnet et de SNMPv1 ou v2c, un réseau d’administration séparé, des comptes individuels via TACACS+ ou RADIUS. Les prises libres sont éteintes et rangées dans un VLAN sans issue. La configuration est sauvegardée et comparée : un réglage ajouté en silence est un signe d’intrusion." },
      { title: "Garantie, support, rechange", text: "La garantie remplace un appareil en panne, parfois en plusieurs jours. Le contrat de support fixe un délai, et donne souvent accès aux correctifs. Deux alimentations sur un même circuit ne couvrent que la panne de l’une d’elles : on les branche sur deux circuits et deux onduleurs. Après la fin de support, plus de correctif : la date de remplacement se prévoit bien avant." },
      { title: "Attendre la trame, ou la relayer en vol", text: "Store-and-forward : le commutateur reçoit la trame entière, vérifie sa somme de contrôle, puis l’envoie. Cut-through : il lit l’adresse de destination et relaie aussitôt. C’est plus rapide, mais une trame abîmée passe aussi. On choisit le second là où chaque microseconde compte, comme dans une grappe de calcul." },
    ],
    specimen: { title: "Une prise de bureau, réglage par réglage (syntaxe Cisco IOS)", lines: [
      { code: "interface GigabitEthernet1/0/12", note: "Une seule prise. Le numéro correspond à une étiquette sur le mur et à une ligne dans le plan du câblage." },
      { code: " switchport mode access", note: "La prise sert à un poste. Elle ne peut pas devenir un lien entre commutateurs, qui porterait plusieurs VLAN." },
      { code: " switchport access vlan 20", note: "Le réseau des bureaux. Une prise oubliée dans le VLAN 1, celui par défaut, serait un cadeau." },
      { code: " switchport nonegotiate", note: "Le port n’envoie plus de proposition pour devenir un lien multi-VLAN. Cela ferme une des voies du saut de VLAN." },
      { code: " switchport port-security maximum 2", note: "Deux adresses MAC au plus, par exemple un téléphone et le poste branché derrière lui. Écrit d’abord, car la valeur par défaut est d’une seule adresse." },
      { code: " switchport port-security", note: "Met la limite en service. Sans cette ligne, le maximum au-dessus ne s’applique pas. En cas de dépassement, le port s’éteint par défaut." },
      { code: " spanning-tree bpduguard enable", note: "Si un commutateur est branché ici et participe à l’arbre STP, la prise se coupe." },
      { code: " no cdp enable", note: "Le port n’annonce plus son modèle ni sa version à qui écoute. À vérifier d’abord avec les téléphones, qui s’en servent parfois." },
    ] },
    further: [
      { name: "CISA, durcir une infrastructure de communication", url: "https://www.cisa.gov/resources-tools/resources/enhanced-visibility-and-hardening-guidance-communications-infrastructure", why: "Surveiller, segmenter et administrer routeurs et commutateurs, après des intrusions chez des opérateurs." },
      { ...rfc(1812, "exigences pour un routeur IPv4"), why: "Ce qu’un routeur doit faire, et ne pas faire, avec une diffusion ou un TTL épuisé." },
    ],
  },
  "pare-feu": {
    points: [
      { title: "Relire une règle dans son ensemble", text: "Vérifiez l’ordre, le périmètre et l’action par défaut. Rejouez des exemples de flux permis et refusés, puis comparez le résultat aux traces du pare-feu et au besoin du service." },
      { title: "Cinq champs et une mémoire", text: "Adresse source, adresse destination, protocole, port source, port destination. Un pare-feu à états ajoute une table des connexions. UDP n’a pas d’ouverture ni de fin : l’état est simulé avec une durée d’inactivité. Cette table a une taille. Un flot de demandes d’ouverture peut la remplir et arrêter le pare-feu lui-même." },
      { title: "Se taire ou répondre", text: "Ignorer (drop) ne dit rien à l’expéditeur, qui attend. Rejeter (reject) renvoie un message, et le programme échoue tout de suite. On rejette souvent à l’intérieur, pour aider au diagnostic, et l’on ignore côté Internet. Le silence ne cache pas une machine : il ralentit celui qui cherche." },
      { title: "Règles masquées, règles mortes", text: "Une règle masquée (shadowed) est placée sous une règle plus large : elle ne sert jamais. Une règle morte a un compteur à zéro depuis des mois. On les retrouve avec les compteurs, avec un regard sur les usages rares comme la clôture annuelle. Chaque règle porte un demandeur et une date de revue." },
      { title: "Tous ne s’arrêtent pas à la première", text: "L’examen attend la première règle qui correspond, puis le refus implicite. Des produits font autrement. Le filtre pf applique la dernière qui correspond, sauf mot « quick ». Les groupes de sécurité d’AWS n’ont que des autorisations, sans ordre. Le pare-feu de Windows fait passer un blocage explicite avant une autorisation." },
      { title: "Les proxys", text: "Le proxy applicatif comprend un protocole et refait la demande à la place du client. La passerelle de circuit (circuit-level, SOCKS) relaie la connexion sans lire le contenu. Un proxy direct représente les postes qui sortent, un proxy inverse représente les serveurs que l’on visite." },
      { title: "Déchiffrer pour inspecter", text: "Le pare-feu présente au poste un certificat signé par une autorité interne, lit, puis rechiffre. Il devient un point très sensible. On exclut des catégories comme la santé ou la banque, on informe les employés, on protège la clé. L’Encrypted Client Hello (RFC 9849, mars 2026) cache aussi le nom du site visité." },
    ],
    specimen: { title: "Une chaîne nftables, dans l’ordre de lecture", lines: [
      { code: "type filter hook forward priority filter; policy drop;", note: "Pour ce qui traverse la machine. « policy drop » est le refus implicite, ici écrit noir sur blanc." },
      { code: "ct state established,related accept", note: "La mémoire du pare-feu à états : les réponses reviennent. Attention, une connexion ouverte avant l’ajout d’un blocage continue de passer ici." },
      { code: "ct state invalid drop", note: "Un paquet qui n’appartient à aucune connexion connue et n’en ouvre pas correctement une." },
      { code: "ip saddr 10.20.9.0/24 ip daddr 10.30.0.0/24 counter drop", note: "Les invités, d’abord. Le compteur montre combien de paquets s’arrêtent ici." },
      { code: "ip saddr 10.20.0.0/16 ip daddr 10.30.0.10 tcp dport 443 accept", note: "Tous les postes ensuite. Placée une ligne plus haut, cette règle laisserait entrer les invités." },
      { code: "ip saddr 10.20.4.15 ip daddr 10.30.0.0/24 tcp dport 22 log prefix \"ssh-admin \" accept", note: "Un seul poste d’administration. Chaque ouverture laisse une ligne dans le journal." },
      { code: "limit rate 10/second log prefix \"fin-chaine \"", note: "Ce qui n’a correspondu à rien est noté, dix lignes par seconde au plus. Sans verdict, le paquet arrive ensuite à « policy drop »." },
    ] },
    further: [
      { ...nist("800-41 Rev. 1", "800/41/r1"), why: "Les familles de pare-feu et la politique de refus par défaut." },
      { name: "Netfilter, manuel de nftables", url: "https://www.netfilter.org/projects/nftables/manpage.html", why: "La syntaxe et l’ordre d’évaluation de l’outil libre montré ici : chaînes, états, verdicts, journal." },
    ],
  },
  nac: {
    points: [
      { title: "Définir l’accès provisoire", text: "Lorsqu’un appareil ne correspond pas aux critères, décidez s’il doit être refusé ou dirigé vers un réseau de remédiation. Ce réseau doit donner accès aux seuls moyens nécessaires à sa remise en conformité." },
      { title: "Ce qui passe avant l’accord", text: "Le poste ne peut échanger que des trames EAPOL (type Ethernet 0x888E), envoyées à une adresse réservée qu’un commutateur ne relaie pas. Seuls quelques protocoles entre équipements, comme STP, passent aussi. Entre le commutateur et le serveur, EAP voyage dans RADIUS. Le commutateur n’a pas besoin de comprendre la méthode choisie." },
      { title: "Choisir la méthode EAP", text: "EAP-TLS : un certificat de chaque côté, rien à deviner. PEAP avec MSCHAPv2 : un mot de passe dans un tunnel. Si le poste ne vérifie pas le certificat du serveur, un faux serveur recueille de quoi chercher ce mot de passe hors ligne. EAP-MD5 n’authentifie pas le serveur : à écarter." },
      { title: "MAB : l’attente et le doute", text: "Imprimantes et caméras anciennes ne parlent pas 802.1X. Le commutateur attend, puis envoie l’adresse MAC à RADIUS. Le délai se règle : chez Cisco, par exemple, trois essais de 30 secondes par défaut, soit 90 secondes. Ce n’est pas une valeur de la norme. Le profilage ajoute des indices : constructeur, demande DHCP, trafic. Une « imprimante » qui navigue sur le web change alors de réseau." },
      { title: "La limite de 802.1X sur câble", text: "Le contrôle a lieu à la connexion. Un boîtier glissé entre un poste autorisé et la prise peut ensuite envoyer ses propres trames sous la même adresse. MACsec (802.1AE) répond à cela : chaque trame est authentifiée, et en général chiffrée, avec des clés issues de l’authentification." },
      { title: "Lire l’état du poste", text: "Agent permanent : précis, et il continue après l’entrée. Agent temporaire : utile pour un prestataire. Sans agent (agentless) : on interroge le poste ou l’annuaire, avec moins de détails. L’état est souvent déclaré par le poste lui-même. Un poste compromis peut mentir : on recoupe avec l’EDR ou la gestion des appareils." },
      { title: "Changer d’avis, tomber en panne", text: "Avec un message CoA (RFC 5176), le serveur demande au commutateur de couper ou de réauthentifier une session. Si RADIUS ne répond plus, chaque port suit un réglage choisi d’avance : rester fermé, ou ouvrir un réseau minimal. En 2024, l’attaque Blast-RADIUS a montré qu’il faut exiger Message-Authenticator, ou passer RADIUS dans TLS." },
    ],
    specimen: { title: "Une demande RADIUS et sa réponse", lines: [
      { code: "User-Name = \"host/pc-014.tamarin.example\"", note: "Demande (Access-Request). C’est la machine qui s’annonce, avant même qu’une personne ouvre sa session." },
      { code: "NAS-IP-Address = 10.10.0.5", note: "Le commutateur qui relaie. Dans RADIUS, NAS veut dire serveur d’accès au réseau, pas disque partagé." },
      { code: "Calling-Station-Id = \"00-00-5E-00-53-1A\"", note: "L’adresse MAC du poste. Un indice utile au journal, pas une preuve." },
      { code: "Message-Authenticator = 0x5d1c...e207", note: "Un contrôle d’intégrité calculé avec le secret partagé. Obligatoire quand RADIUS transporte EAP. Blast-RADIUS visait les échanges sans EAP, comme MAB : on l’exige donc partout." },
      { code: "Tunnel-Type = VLAN", note: "Réponse (Access-Accept). Avec les deux lignes suivantes, elle dit dans quel réseau ranger la prise." },
      { code: "Tunnel-Medium-Type = IEEE-802", note: "Le support est un réseau local. Oubliée, cette ligne laisse souvent le poste dans le VLAN par défaut." },
      { code: "Tunnel-Private-Group-Id = \"20\"", note: "Le VLAN 20. Le même serveur répondrait « 90 » pour la quarantaine." },
      { code: "Session-Timeout = 28800", note: "Au bout de huit heures, la session expire. Avec Termination-Action = RADIUS-Request, le poste est réauthentifié sans être coupé." },
    ] },
    further: [
      { ...rfc(5209, "évaluation des postes (NEA)"), why: "Le vocabulaire de la posture : ce que le poste déclare, qui juge, quand on revérifie." },
      { ...rfc(9190, "EAP-TLS avec TLS 1.3"), why: "La méthode à certificats dans sa version récente : le certificat du poste voyage chiffré, et la révocation doit pouvoir se vérifier." },
    ],
  },
  "supports-transmission": {
    points: [
      { title: "Tester la liaison dans son environnement", text: "Validez la distance, les interférences, les conditions de pose et la protection physique. Pour une liaison sans fil, mesurez les conditions réelles sur le site et appliquez l’authentification et le chiffrement prévus." },
      { title: "Pourquoi le signal s’affaiblit", text: "L’atténuation se mesure en décibels : perdre 3 dB, c’est perdre environ la moitié de la puissance. En multimode, les trajets de la lumière n’ont pas la même longueur et l’impulsion s’étale (dispersion modale). C’est souvent ce qui limite la distance, avant la perte. La monomode n’a qu’un trajet et va bien plus loin." },
      { title: "Les catégories de cuivre", text: "Cat 5e : 100 MHz, 1 Gbit/s sur 100 m. Cat 6 : 250 MHz, 10 Gbit/s jusqu’à 55 m, moins dans un faisceau serré. Cat 6A : 500 MHz, 10 Gbit/s sur 100 m. Cat 8 : 2000 MHz, 25 et 40 Gbit/s sur 30 m, pour les baies serveurs. Les 100 m comprennent les cordons à chaque bout." },
      { title: "Les distances en fibre", text: "À 10 Gbit/s : 300 m sur multimode OM3 et 400 m sur OM4 (10GBASE-SR), 10 km sur monomode (10GBASE-LR), 40 km avec des optiques plus puissantes (ER). Le débit change tout : à 25 Gbit/s, l’OM4 ne porte plus qu’à 100 m. On vérifie donc le couple optique et fibre, pas la fibre seule." },
      { title: "Diaphonie, moteurs et masses", text: "Un fil parasite son voisin : c’est la diaphonie (crosstalk). Les paires sont torsadées pour l’annuler en partie. Moteurs, néons et câbles d’énergie ajoutent leurs parasites (EMI). Entre deux bâtiments, le cuivre relie aussi deux terres électriques et conduit la foudre. La fibre, isolante, évite ce problème." },
      { title: "Écouter un câble", text: "Le cuivre rayonne : on parle d’émanations, et de TEMPEST pour la parade. Une fibre courbée laisse fuir de la lumière, avec une perte mesurable. Un réflectomètre (OTDR) situe l’événement à quelques mètres près en général, selon l’appareil et la longueur. Pour les liaisons très sensibles, on emploie des conduits scellés et inspectés (protected distribution system)." },
      { title: "Le coaxial et le chemin", text: "Le coaxial, bien blindé, sert encore à la télévision et à l’accès par câble. L’examen cite 185 m pour l’Ethernet fin (10BASE2) et 500 m pour l’épais (10BASE5), tous deux abandonnés. Aujourd’hui, la question utile est le chemin : armoire fermée, prises libres éteintes, deux liens par deux tracés différents." },
    ],
    specimen: { title: "Le bilan d’une liaison en fibre de 8 km", lines: [
      { code: "Fibre        8,0 km x 0,35 dB/km = 2,8 dB", note: "Une valeur typique pour la monomode vers 1310 nm. La fiche du câble donne le maximum garanti." },
      { code: "Connecteurs  4 x 0,5 dB          = 2,0 dB", note: "Chaque connexion coûte. Un connecteur sale peut perdre bien davantage : c’est la première chose à nettoyer." },
      { code: "Épissures    3 x 0,1 dB          = 0,3 dB", note: "Les soudures le long du trajet. Elles perdent peu, mais ce sont des endroits à protéger et à noter." },
      { code: "Perte prévue                       5,1 dB", note: "La somme des trois lignes : 2,8 + 2,0 + 0,3." },
      { code: "Budget       -8,2 - (-14,4)      = 6,2 dB", note: "Pour une optique 10GBASE-LR : puissance moyenne minimale émise, moins puissance moyenne minimale à recevoir, en dBm. C’est aussi la perte admise par la norme." },
      { code: "Marge        6,2 - 5,1           = 1,1 dB", note: "Ce qu’il reste pour vieillir et réparer. C’est peu : beaucoup d’équipes visent 3 dB." },
      { code: "Relevé +30 j : 5,9 dB, écart +0,8 dB à 3,2 km", note: "Un nouveau point de perte, à un endroit précis. Câble pincé par des travaux, ou fibre courbée exprès : on va voir." },
    ] },
    further: [
      { name: "Fiber Optic Association, la fibre", url: "https://www.thefoa.org/tech/ref/basic/fiber.html", why: "Cœurs, modes, atténuation et pertes par courbure, expliqués par une association de professionnels." },
      { name: "Fiber Optic Association, limites par réseau", url: "https://www.thefoa.org/tech/Linkspec.htm", why: "Les distances et les pertes admises pour chaque type d’Ethernet sur fibre. À 10 Gbit/s, ce tableau donne 450 m sur OM4, la norme 400 m." },
      { ...nist("800-53 Rev. 5", "800/53/r5/upd1"), why: "Les contrôles PE-4 et PE-9 : protéger les câbles, les baies et l’alimentation." },
    ],
  },
  "protection-postes": {
    points: [
      { title: "Prévoir la perte d’un poste hors réseau", text: "Vérifiez quelles protections sont déjà actives localement et lesquelles nécessitent une connexion. Documentez aussi comment révoquer les droits et les sessions si le poste ne revient jamais en ligne." },
      { title: "Ce que protège le chiffrement du disque", text: "Avec le TPM seul, le disque s’ouvre au démarrage sans rien demander. Un voleur équipé peut alors viser la mémoire, ou le bus de certaines puces. Un code avant le démarrage ferme cette voie. En veille simple, les clés restent en mémoire : pour un poste sensible, on préfère la veille prolongée ou l’arrêt." },
      { title: "Empêcher de passer d’un poste à l’autre", text: "Deux postes de bureau ont rarement besoin de se parler. Bloquer entre eux le partage de fichiers (445) et le bureau à distance (3389) freine beaucoup un rançongiciel. Il faut aussi un mot de passe d’administrateur local différent sur chaque machine. Windows LAPS le crée, le renouvelle et le range dans l’annuaire." },
      { title: "La liste de ce qui a le droit de tourner", text: "La liste d’autorisation (allowlist) ne laisse démarrer que les programmes connus. Elle arrête aussi beaucoup de programmes malveillants encore inconnus, mais un outil permis peut être détourné. Elle demande de l’entretien : on commence par les postes qui changent peu, comme un guichet, et par un mode qui observe sans bloquer." },
      { title: "Séparer le travail du personnel", text: "Un profil professionnel sur Android, des applications gérées sur iOS : le travail vit dans un espace chiffré, avec ses propres règles. La maison ne voit ni les photos ni les messages privés. Elle peut supprimer cet espace seul (selective wipe). C’est la base d’un BYOD acceptable, pour l’employé comme pour la maison." },
      { title: "Ce qu’une politique BYOD doit dire", text: "Modèles et versions acceptés, appareils débridés exclus. Qui dépanne et qui paie. À qui sont les données. Ce que la maison voit. Ce qui se passe à la perte, au départ, ou si une enquête réclame le téléphone. Une signature à l’entrée, une vérification à la sortie. Effacer tout l’appareil demande l’accord de son propriétaire : on l’obtient avant, pas le jour du départ." },
      { title: "L’effacement à distance arrive parfois trop tard", text: "L’ordre n’agit que si l’appareil se connecte. Un voleur averti coupe les ondes. L’effacement complète donc le chiffrement et le verrouillage, il ne les remplace pas. Sur un support chiffré, détruire la clé suffit et prend un instant : c’est l’effacement cryptographique (cryptographic erase)." },
    ],
    specimen: { title: "Contrôler et régler un poste Windows (PowerShell, en administrateur)", lines: [
      { code: "Confirm-SecureBootUEFI", note: "« True » : le démarrage sécurisé est actif. Seul un chargeur signé par une clé reconnue se lance." },
      { code: "Get-BitLockerVolume -MountPoint \"C:\" | Select-Object VolumeStatus, ProtectionStatus", note: "On attend « FullyEncrypted » et « On ». Un disque chiffré dont la protection est suspendue garde sa clé en clair." },
      { code: "Get-LocalGroupMember -SID S-1-5-32-544", note: "Les administrateurs locaux. Le numéro désigne le groupe quelle que soit la langue du système. Le compte d’Awa n’a pas à y figurer." },
      { code: "Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True -DefaultInboundAction Block", note: "Le pare-feu est actif partout, même au bureau. Ce qui entre est bloqué, sauf règle contraire." },
      { code: "New-NetFirewallRule -DisplayName \"SMB entre postes\" -Direction Inbound -Protocol TCP -LocalPort 445 -RemoteAddress 10.20.0.0/16 -Action Block", note: "Le partage de fichiers entre postes est fermé. Ici, un blocage explicite passe avant une autorisation." },
      { code: "Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled, AntivirusSignatureAge", note: "La protection en temps réel, et l’âge des signatures en jours. Une valeur qui grandit dit que le poste ne se met plus à jour." },
    ] },
    further: [
      { name: "Centre canadien pour la cybersécurité, appareils personnels (PAP)", url: "https://www.cyber.gc.ca/fr/orientation/securite-des-appareils-des-utilisateurs-finaux-pour-les-modeles-de-deploiement-prenez", why: "Le BYOD en français : politique, arrivée, départ, effacement avec accord." },
      { ...nist("800-124 Rev. 2", "800/124/r2"), why: "Choisir, déployer et gérer des appareils mobiles, du modèle de propriété jusqu’à la mise au rebut." },
    ],
  },
  ...DETAILS_LIAISONS,
};
