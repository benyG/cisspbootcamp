import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "planche", name: "La table à dessin", question: "Sur quels principes bâtir ?", intro: "Quelques idées simples, à poser avant la première brique." },
  { id: "modeles", name: "La salle des modèles", question: "Peut-on le démontrer ?", intro: "Des règles assez précises pour être vérifiées, et le matériel qui les tient." },
  { id: "machines", name: "L’atelier des machines", question: "Où cette architecture est-elle fragile ?", intro: "Serveur, usine, cloud, objet ou robot : chaque forme a sa faiblesse." },
  { id: "coffre", name: "La chambre du chiffre", question: "Comment garder un secret ?", intro: "Des clés, des calculs, et surtout la façon de s’en servir." },
  { id: "banc", name: "Le banc d’attaque", question: "Comment un coffre cède-t-il ?", intro: "Rarement par le calcul. Souvent par une fuite, une erreur ou un détour." },
  { id: "chantier", name: "Le chantier", question: "Et si le bâtiment nous trahit ?", intro: "L’eau, le feu, le courant, la chaleur : ce que l’on dessine avec les murs." },
];
