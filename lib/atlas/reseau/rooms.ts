import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "lignes", name: "Le plan des lignes", question: "Comment un message voyage-t-il ?", intro: "Des couches, des adresses et des protocoles, chacun avec son travail." },
  { id: "cloisons", name: "Les cloisons", question: "Jusqu’où peut-on aller ?", intro: "Découper le réseau, pour qu’un incident reste dans sa pièce." },
  { id: "ondes", name: "La salle des ondes", question: "Qui écoute dans l’air ?", intro: "Sans câble, le voisin aussi reçoit. La protection vient du protocole." },
  { id: "equipements", name: "Le local technique", question: "Quel appareil fait quoi ?", intro: "Commuter, router, filtrer, identifier : à chacun sa couche et ses limites." },
  { id: "liaisons", name: "Le central protégé", question: "Comment parler à distance ?", intro: "La voix, le télétravail, le partenaire : un canal sûr pour chacun." },
  { id: "brouillage", name: "La cabine d’essai", question: "Comment coupe-t-on une ligne ?", intro: "Les attaques qui visent le réseau lui-même, et ce qui les arrête." },
];
