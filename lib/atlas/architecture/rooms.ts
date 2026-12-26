import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "planche", name: "La table à dessin", question: "Sur quels principes bâtir ?", intro: "Koffi relit les plans avant que l’équipe construise. Cherchez les décisions qui doivent être prises dès le départ sur les accès, les pannes et les responsabilités." },
  { id: "modeles", name: "La salle des modèles", question: "Peut-on le démontrer ?", intro: "Appliquez chaque modèle à une demande concrète. Vous verrez quelle propriété il protège, ce que le système doit vérifier et à quoi sert sa base de confiance." },
  { id: "machines", name: "L’atelier des machines", question: "Où cette architecture est-elle fragile ?", intro: "Comparez un serveur, un service cloud et un robot. Pour chaque architecture, repérez les frontières, les dépendances et les conséquences d’une panne." },
  { id: "coffre", name: "La chambre du chiffre", question: "Comment garder un secret ?", intro: "Suivez ce qu’une application fait des clés. Vous pourrez distinguer la confidentialité, la vérification de l’origine et la preuve liée à un document." },
  { id: "banc", name: "Le banc d’attaque", question: "Que vérifier quand une protection fait défaut ?", intro: "Examinez comment l’équipe protège ses équipements, ses connexions et ses données quand une garantie cesse de tenir." },
  { id: "chantier", name: "Le chantier", question: "Et si le bâtiment nous trahit ?", intro: "Avant de décider où placer les serveurs, l’équipe étudie le site, le courant, le refroidissement et les issues. Ces choix déterminent ce qu’elle pourra protéger en cas de sinistre." },
];
