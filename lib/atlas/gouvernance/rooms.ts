import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "conseil", name: "La salle du conseil", question: "Qui décide, et au nom de quoi ?", intro: "Nadège doit arbitrer entre les engagements de la mutuelle, les besoins des adhérents et le budget. Suivez les décisions qui donnent un cap aux équipes." },
  { id: "reglement", name: "La bibliothèque des règles", question: "Quelles règles nous obligent ?", intro: "Une fuite de dossiers peut déclencher des obligations différentes. Comparez ce que demandent la loi, le contrat et les procédures de la mutuelle." },
  { id: "risques", name: "La table des risques", question: "Que peut-on perdre, et que fait-on ?", intro: "Samuel présente plusieurs risques au conseil. Voyez comment l’équipe estime les conséquences, compare les traitements et documente la décision." },
  { id: "scenarios", name: "L’atelier des scénarios", question: "Où faut-il prévoir une protection ?", intro: "Avant de livrer une application ou d’accueillir un fournisseur, l’équipe examine ce qui pourrait mal se passer. Repérez les contrôles qu’elle décide de prévoir." },
  { id: "personnel", name: "Le bureau du personnel", question: "Peut-on compter sur chacun ?", intro: "Suivez ce qui change lorsqu’une personne arrive, prend de nouvelles fonctions ou repart. À chaque étape, l’équipe doit préparer les accès et les consignes." },
  { id: "crise", name: "La salle de crise", question: "Combien de temps peut-on tenir ?", intro: "Si les remboursements s’arrêtent, combien de temps les adhérents peuvent-ils attendre ? Partez de cette question pour comprendre les décisions de continuité et de reprise." },
];
