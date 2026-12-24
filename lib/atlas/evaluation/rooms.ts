import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "programme", name: "Le bureau du programme", question: "Que vérifier, et par qui ?", intro: "Un bon contrôle commence par un but, un périmètre et un regard indépendant." },
  { id: "essais", name: "Le banc d’essai", question: "Les défenses tiennent-elles ?", intro: "Chercher les faiblesses, puis essayer d’y passer, avec un accord écrit." },
  { id: "relecture", name: "L’atelier de relecture", question: "Le logiciel fait-il ce qu’il doit ?", intro: "Lire le code, essayer l’abus, et mesurer ce que l’on n’a pas testé." },
  { id: "mesures", name: "Le mur des mesures", question: "Est-ce que cela s’améliore ?", intro: "Peu de chiffres, mais des chiffres qui déclenchent une décision." },
  { id: "rapport", name: "La salle du rapport", question: "Comment le dire pour que cela change ?", intro: "Un constat utile a un risque, un responsable et une date." },
  { id: "visite", name: "Le parloir de l’auditeur", question: "Qui peut nous croire ?", intro: "Quand un client ou la loi demande une preuve venue de l’extérieur." },
];
