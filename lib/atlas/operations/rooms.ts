import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "ecrans", name: "Le mur d’écrans", question: "Que se passe-t-il en ce moment ?", intro: "Des journaux partout, un seul endroit pour les lire, et des gens pour comprendre." },
  { id: "pieges", name: "L’armoire aux pièges", question: "Qu’est-ce qui arrête, qu’est-ce qui prévient ?", intro: "Filtres, leurres et sentinelles : chacun voit une partie du tableau." },
  { id: "cellule", name: "La cellule d’incident", question: "Que faire dans la première heure ?", intro: "Contenir, garder les preuves, prévenir, réparer. Dans cet ordre." },
  { id: "entretien", name: "L’atelier d’entretien", question: "Comment changer sans rien casser ?", intro: "Une configuration connue, un changement approuvé, un correctif essayé." },
  { id: "reprise", name: "La salle de reprise", question: "Comment repartir ?", intro: "Des copies, un autre lieu, et un plan que l’on a déjà joué." },
  { id: "ronde", name: "La ronde", question: "Et les murs, et les gens ?", intro: "La clôture, les visiteurs, et la vie humaine avant tout le reste." },
];
