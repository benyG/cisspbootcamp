import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "ecrans", name: "Le mur d’écrans", question: "Que se passe-t-il en ce moment ?", intro: "Les journaux arrivent de plusieurs systèmes. Suivez les alertes jusqu’à la décision et repérez les sources qui aident à expliquer ce qui s’est passé." },
  { id: "pieges", name: "L’armoire aux pièges", question: "Qu’est-ce qui arrête, qu’est-ce qui prévient ?", intro: "Comparez les contrôles qui signalent un événement et ceux qui peuvent intervenir. Repérez les conséquences d’une alerte erronée pour chacun." },
  { id: "cellule", name: "La cellule d’incident", question: "Que faire dans la première heure ?", intro: "Suivez les premières décisions après l’alerte. L’équipe doit traiter le danger immédiat, garder les preuves utiles et prévenir les bonnes personnes." },
  { id: "entretien", name: "L’atelier d’entretien", question: "Comment changer sans rien casser ?", intro: "Une modification doit rester compréhensible avant et après son installation. Suivez les essais, la validation et la vérification du résultat." },
  { id: "reprise", name: "La salle de reprise", question: "Comment repartir ?", intro: "Comparez les dispositifs de sauvegarde, les sites de secours et les exercices. Le critère final est le service que les métiers peuvent réellement réutiliser." },
  { id: "ronde", name: "La ronde", question: "Et les murs, et les gens ?", intro: "Suivez les accès depuis le périmètre jusqu’aux zones sensibles. Repérez aussi comment les personnes sont prévenues et mises en sûreté lors d’un incident." },
];
