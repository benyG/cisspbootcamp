/**
 * Where a notion can be practised on CTF Factory, our exercise platform.
 * List approved by the owner on 24/12/2026. A notion without a fitting lab has no line here.
 * "free": the lab opens with a free account. "learner": it needs the paid Learner plan.
 * "read": a lesson only, open without an account.
 */
export type Lab = { lesson: string; does: string; access: "free" | "learner" | "read"; french?: true };

const free = (lesson: string, does: string): Lab => ({ lesson, does, access: "free" });
const learner = (lesson: string, does: string): Lab => ({ lesson, does, access: "learner" });
const read = (lesson: string, does: string): Lab => ({ lesson, does, access: "read", french: true });
/** The lesson text itself is in French, not only the menus. */
const french = (lab: Lab): Lab => ({ ...lab, french: true });

export const LABS: Record<string, Lab> = {
  "gouvernance/stride": read("ENG/ENG-K002", "Appliquer STRIDE à un schéma de flux de données"),

  "actifs/dlp": free("COA/COA-K009", "Reconstituer des données sorties par le DNS"),
  "actifs/remanence": free("DFA/DFA-K007", "Lire ce qui reste dans l’espace perdu en fin de fichier"),
  "actifs/effacement-support": free("DFA/DFA-K003", "Retrouver des données dans la table des fichiers NTFS"),
  "actifs/cnapp": french(learner("ENG/ENG-K009", "Repérer un espace de stockage cloud ouvert à tous")),

  "architecture/confiance-zero": read("ENG/ENG-K003", "Concevoir une architecture de confiance zéro"),
  "architecture/pki": read("ENG/ENG-K004", "Concevoir une PKI et suivre la vie des certificats"),
  "architecture/systemes-industriels": free("COA/LC-0352", "Suivre une intrusion, du bureau jusqu’à l’usine"),
  "architecture/rancongiciel": free("CIR/LC-0353", "Retracer une campagne de rançongiciel dans les journaux"),
  "architecture/virtualisation-conteneurs": french(learner("ENG/ENG-K008", "Sortir d’un conteneur qui a trop de droits")),
  "architecture/menaces-ia": learner("PEN/LC-0343", "Faire dire à un assistant IA ce qu’il doit taire"),
  "architecture/hachage": learner("CRY/LC-0237", "Reconnaître une collision MD5"),
  "architecture/chiffrement-symetrique": learner("CRY/LC-0070", "Exploiter une clé XOR utilisée deux fois"),
  "architecture/modes-chiffrement": learner("CRY/LC-0345", "Lire une image pourtant chiffrée, à cause du mode ECB"),
  "architecture/chiffrement-asymetrique": learner("CRY/LC-0073", "Casser une clé RSA faite de nombres premiers trop faibles"),
  "architecture/echange-cles": learner("CRY/LC-0080", "Retrouver une clé Diffie-Hellman aux réglages trop faibles"),
  "architecture/homme-milieu": learner("CRY/LC-0079", "Se glisser dans un échange de clés sans authentification"),
  "architecture/signature-numerique": learner("CRY/LC-0233", "Retrouver une clé privée à partir de deux signatures"),
  "architecture/cycle-cles": learner("CRY/LC-0235", "Deviner un tirage au hasard qui part de l’heure"),
  "architecture/attaques-chiffre": learner("CRY/LC-0065", "Déchiffrer un message grâce aux seules erreurs du serveur"),

  "reseau/dns": free("FND/FND-K005", "Repérer un tunnel DNS et le décoder"),
  "reseau/ecoute-reseau": free("COA/COA-K008", "Trouver des identifiants en clair dans une capture"),
  "reseau/tls": free("CRY/CRY-K002", "Déchiffrer une session TLS dont les clés ont fui"),

  "acces/facteurs": free("STE/STE-K004", "Contourner un second facteur mal conçu"),
  "acces/session": free("PEN/LC-0376", "Exploiter une session mal protégée"),
  "acces/gestion-secrets": french(free("ENG/ENG-K007", "Retrouver un secret effacé dans l’historique Git")),
  "acces/moindre-privilege": french(learner("ENG/ENG-K006", "Exploiter une règle d’accès cloud trop large")),
  "acces/elevation": read("ENG/ENG-K006", "Encadrer les accès à privilèges"),
  "acces/mots-de-passe": learner("CRY/LC-0069", "Casser un mot de passe mal protégé"),
  "acces/codes-uniques": learner("CTI/LC-0369", "Intercepter un code envoyé par courriel"),
  "acces/attaques-identite": learner("RED/LC-0364", "Essayer un seul mot de passe sur tous les comptes"),
  "acces/kerberos": learner("RED/LC-0359", "Attaquer un compte sans préauthentification Kerberos"),
  "acces/comptes-service": learner("RED/LC-0362", "Casser le mot de passe d’un compte de service"),
  "acces/annuaire": learner("RED/LC-0360", "Se faire passer pour un contrôleur de domaine"),
  "acces/dac": learner("RED/LC-0357", "Suivre une chaîne de permissions mal données"),
  "acces/rbac": learner("ENG/LC-0211", "Lire une attribution de rôle dans Azure"),

  "evaluation/tests-interfaces": free("STE/STE-K006", "Trouver des secrets dans la documentation d’une API"),
  "evaluation/revue-journaux": free("FND/FND-K009", "Repérer de fausses lignes dans un journal"),
  "evaluation/test-intrusion": learner("PEN/PEN-K014", "Mener un test d’intrusion complet sur trois machines"),

  "operations/journaux-centralises": french(free("ENG/ENG-K013", "Trouver un trou dans les journaux")),
  "operations/siem": free("COA/COA-K006", "Reconstituer une attaque web, étape par étape"),
  "operations/ids-ips": french(free("ENG/ENG-K010", "Repérer une machine qui appelle son pirate à heure fixe")),
  "operations/antimaliciel": free("DFA/LC-0346", "Analyser la macro d’un document Office"),
  "operations/ordre-volatilite": free("DFA/DFA-K005", "Fouiller une copie de la mémoire vive"),
  "operations/analyse-forensique": free("DFA/DFA-K010", "Faire parler les métadonnées d’un PDF"),
  "operations/reponse-incident": free("CIR/CIR-K008", "Suivre un intrus d’une machine à l’autre"),
  "operations/supports-amovibles": free("DFA/LC-0355", "Reconstituer ce qu’un clavier USB a tapé"),
  "operations/correctifs": learner("PEN/LC-0366", "Exploiter une faille connue, jamais corrigée"),
  "operations/gestion-configuration": read("ENG/ENG-K005", "Durcir un système à partir d’un référentiel"),
  "operations/soar": read("ENG/ENG-K011", "Automatiser la réponse à une alerte"),
  "operations/renseignement-menaces": read("CTI/CTI-K005", "Suivre le cycle du renseignement"),

  "logiciel/injection-sql": free("PEN/PEN-K005", "Extraire des données par injection SQL"),
  "logiciel/concurrence": free("STE/STE-K005", "Gagner la course pour réutiliser un jeton"),
  "logiciel/validation-entrees": free("PEN/PEN-K008", "Lire un fichier interdit en remontant les dossiers"),
  "logiciel/securite-api": free("STE/LC-0375", "Abuser d’une API trop confiante"),
  "logiciel/chaine-livraison": free("CTI/LC-0354", "Retracer une mise à jour piégée"),
  "logiciel/debordement-tampon": learner("EXP/LC-0037", "Détourner un programme par débordement de pile"),
  "logiciel/depot-code": learner("CTI/LC-0370", "Suivre un mot de passe oublié dans un dépôt public"),
  "logiciel/securite-au-plus-tot": read("ENG/ENG-K001", "Écrire des exigences de sécurité dès la conception"),
  "logiciel/tests-applicatifs": read("ENG/ENG-K012", "Placer SAST, DAST et SCA dans la chaîne de livraison"),
};

/** Opens the lesson with French menus, and tells CTF Factory where the visit comes from. */
export function labUrl({ lesson }: Lab): string {
  const [track, card] = lesson.split("/");
  const page = `/learn/${track}/card/${card}?utm_source=cisspbootcamp&utm_medium=referral&utm_campaign=programme-cissp`;
  return `https://ctffactory.com/set-language?lang=fr&return_to=${encodeURIComponent(page)}`;
}
