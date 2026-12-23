import type { Journey } from "./types";

export const JOURNEYS: Journey[] = [
  {
    id: "arrivee-mutation-depart",
    name: "Awa arrive, change de poste, puis s’en va",
    who: "Awa, médecin-conseil",
    intro: "Une seule personne, trois moments, sept domaines. Suivez-la de bureau en bureau.",
    steps: [
      { department: "gouvernance", title: "Avant le premier jour", text: "Les ressources humaines vérifient le parcours d’Awa, avec son accord. Elle signe un contrat, une clause de confidentialité et la charte d’usage.", decides: "La direction, par sa politique du personnel", reflex: "La vérification précède l’accès, jamais l’inverse. Et elle reste proportionnée au poste.", notions: [] },
      { department: "acces", title: "Le guichet la connaît", text: "Mariam contrôle sa pièce d’identité, crée un compte à son nom et lui remet sa clé physique en main propre.", decides: "Le responsable des accès, sur demande des ressources humaines", reflex: "Un compte par personne. Sans cela, plus d’imputabilité.", notions: ["verification-identite", "iaaa", "cles-acces"] },
      { department: "actifs", title: "Quels dossiers peut-elle lire ?", text: "Les dossiers médicaux sont classés « Confidentiel ». Leur propriétaire, le directeur médical, approuve l’accès pour sa région seulement.", decides: "Le propriétaire de la donnée", reflex: "Ni l’informatique ni le responsable de la sécurité ne donnent ce droit à sa place.", notions: ["moindre-privilege", "rbac"] },
      { department: "reseau", title: "Son poste se branche", text: "Avant d’ouvrir le réseau, le standard interroge l’accueil : cette personne et cet appareil sont-ils connus ?", decides: "La règle d’accès au réseau", reflex: "Être dans les murs ne donne aucun droit : on vérifie quand même.", notions: ["radius-tacacs", "pdp-pep"] },
      { department: "logiciel", title: "Elle ouvre l’application", text: "L’application des dossiers ne demande pas de nouveau mot de passe. Elle accepte le billet de l’accueil, puis vérifie les droits à chaque lecture.", decides: "L’équipe produit, selon les règles de conception", reflex: "Une application s’appuie sur l’identité centrale. Elle n’invente pas la sienne.", notions: ["sso", "oauth-oidc"] },
      { department: "acces", title: "Deux ans plus tard, elle change de poste", text: "Awa passe au service des partenariats. On retire ses droits médicaux le jour même, puis on donne les nouveaux.", decides: "L’ancien et le nouveau responsable", reflex: "La mutation est l’étape la plus oubliée. C’est elle qui fait grossir les droits.", notions: ["roles-transition", "cycle-de-vie"] },
      { department: "evaluation", title: "Le contrôle regarde", text: "À la revue semestrielle, Samuel trouve un ancien droit médical oublié. Il le signale. Le responsable métier le fait retirer.", decides: "Le responsable métier, pas l’auditeur", reflex: "L’auditeur constate et rapporte. Il ne corrige pas lui-même.", notions: ["revue-acces"] },
      { department: "operations", title: "Une connexion étrange", text: "À 3 h, une demande arrive au nom d’Awa. L’accès demande une preuve de plus, qui ne vient pas. La salle de veille prend le relais.", decides: "Le chef des opérations, selon le plan d’incident", reflex: "D’abord contenir, en gardant les preuves. La cause se cherche ensuite.", notions: ["radac", "attaques-identite"] },
      { department: "gouvernance", title: "Elle annonce son départ", text: "Entretien de sortie, rappel de la clause de confidentialité, liste du matériel. Les ressources humaines préviennent l’accueil avant la date.", decides: "Les ressources humaines, avec son responsable", reflex: "L’obligation de confidentialité survit au contrat.", notions: [] },
      { department: "acces", title: "La dernière porte se ferme", text: "Au dernier jour, le compte est désactivé, les sessions sont coupées, le badge et la clé sont rendus. Le compte sera supprimé après le délai prévu.", decides: "Le responsable des accès", reflex: "Désactiver d’abord, supprimer ensuite.", notions: ["cycle-de-vie", "session", "acces-locaux"] },
    ],
    lesson: "L’accès n’est pas un sujet technique. C’est une chaîne de décisions, et chaque maillon a son responsable.",
  },
];
