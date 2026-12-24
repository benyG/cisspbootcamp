import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "conseil", name: "La salle du conseil", question: "Qui décide, et au nom de quoi ?", intro: "Les grands principes, les rôles et le cap. Tout le reste en découle." },
  { id: "reglement", name: "La bibliothèque des règles", question: "Quelles règles nous obligent ?", intro: "Celles que la loi impose, celles du contrat, et celles que la maison se donne." },
  { id: "risques", name: "La table des risques", question: "Que peut-on perdre, et que fait-on ?", intro: "On mesure, on compare au coût de la parade, puis la direction choisit." },
  { id: "scenarios", name: "L’atelier des scénarios", question: "Comment s’y prendrait un attaquant ?", intro: "On imagine l’attaque avant l’attaquant, chez nous et chez nos fournisseurs." },
  { id: "personnel", name: "Le bureau du personnel", question: "Peut-on compter sur chacun ?", intro: "De l’embauche au départ : vérifier, former, et rendre le bon geste facile." },
  { id: "crise", name: "La salle de crise", question: "Combien de temps peut-on tenir ?", intro: "Avant de parler de sauvegardes, on demande au métier ce qui ne peut pas attendre." },
];
