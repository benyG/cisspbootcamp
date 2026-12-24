import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "etapes", name: "Le tableau des étapes", question: "Quand penser à la sécurité ?", intro: "À chaque étape. Plus tôt on trouve un défaut, moins il coûte." },
  { id: "outils", name: "L’établi", question: "Avec quels outils construit-on ?", intro: "Langage, bibliothèques, dépôt, chaîne de livraison : l’atelier aussi se protège." },
  { id: "epreuve", name: "La salle d’épreuve", question: "Comment sait-on que c’est sûr ?", intro: "Des outils cherchent, des gens jugent, et l’on garde la trace." },
  { id: "quai", name: "Le quai de livraison", question: "Que vaut ce que l’on n’a pas écrit ?", intro: "Acheté, libre ou hébergé : le code des autres devient votre risque." },
  { id: "failles", name: "La vitrine des failles", question: "Comment un attaquant entre-t-il ?", intro: "Six défauts classiques, montrés de près, et la parade de chacun." },
  { id: "regles", name: "Le mur des règles", question: "Que doit savoir chaque développeur ?", intro: "Quelques habitudes qui évitent la plupart des failles." },
];
