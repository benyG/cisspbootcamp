import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "etapes", name: "Le tableau des étapes", question: "Quand penser à la sécurité ?", intro: "Accompagnez Lina du besoin à la fin de vie. À chaque étape, cherchez la décision de sécurité qu’il est encore possible de prendre à temps." },
  { id: "outils", name: "L’établi", question: "Avec quels outils construit-on ?", intro: "Suivez le code du poste de développement jusqu’au déploiement. Vous verrez les permissions et les vérifications à prévoir dans l’atelier lui-même." },
  { id: "epreuve", name: "La salle d’épreuve", question: "Comment sait-on que c’est sûr ?", intro: "Les tests produisent des constats de plusieurs sortes. Comparez ce qu’ils montrent, ce qui reste à vérifier et la façon de gérer le risque résiduel." },
  { id: "quai", name: "Le quai de livraison", question: "Que vaut ce que l’on n’a pas écrit ?", intro: "L’équipe utilise aussi du code et des services venus de l’extérieur. Suivez les vérifications qu’elle doit faire avant de les adopter, puis pendant leur usage." },
  { id: "failles", name: "La vitrine des failles", question: "Où placer les contrôles dans l’application ?", intro: "Relisez les fonctions où les données entrent, sont affichées ou déclenchent une action. Repérez quelle validation permet de corriger chaque défaut." },
  { id: "regles", name: "Le mur des règles", question: "Que doit savoir chaque développeur ?", intro: "Ces fiches vous aident à placer les validations, les décisions d’accès et les protections des secrets dans le code qui en a réellement besoin." },
];
