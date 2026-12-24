import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "registre", name: "Le registre", question: "Que possédons-nous ?", intro: "On ne protège que ce que l’on connaît. Tout commence par une liste tenue à jour." },
  { id: "etiquettes", name: "L’atelier d’étiquetage", question: "Qu’est-ce que cela vaut ?", intro: "Une étiquette dit la valeur. Une règle dit quoi en faire." },
  { id: "garants", name: "Le bureau des garants", question: "Qui répond de cette donnée ?", intro: "Chaque donnée a un propriétaire, un gardien, et une raison d’avoir été collectée." },
  { id: "reserve", name: "La réserve", question: "Combien de temps la garder ?", intro: "Trop peu, on manque à la loi. Trop longtemps, on garde un risque pour rien." },
  { id: "broyeur", name: "La salle du broyeur", question: "A-t-elle vraiment disparu ?", intro: "Effacer n’est pas détruire. Le bon geste dépend du support et de la donnée." },
  { id: "salle-forte", name: "La salle forte", question: "Comment la protéger partout ?", intro: "Rangée, en route ou en cours d’usage : la donnée change d’état, et de protection." },
];
