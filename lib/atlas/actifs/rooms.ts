import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "registre", name: "Le registre", question: "Que possédons-nous ?", intro: "Fatou rapproche son registre des équipements et des services réellement utilisés. Repérez qui répond de chaque actif et ce qui arrive quand il manque à l’inventaire." },
  { id: "etiquettes", name: "L’atelier d’étiquetage", question: "Qu’est-ce que cela vaut ?", intro: "Comparez la plaquette, le planning et le dossier médical sur le bureau de Fatou. Leur contenu détermine le classement, puis les gestes à respecter." },
  { id: "garants", name: "Le bureau des garants", question: "Qui répond de cette donnée ?", intro: "Suivez un dossier entre l’équipe métier, l’informatique et l’hébergeur. Vous verrez qui décide de son usage et qui applique la protection." },
  { id: "reserve", name: "La réserve", question: "Combien de temps la garder ?", intro: "Les dossiers portent des dates qui répondent à des obligations différentes. Voyez comment Fatou choisit ce qu’elle peut retirer et ce qu’elle doit conserver." },
  { id: "broyeur", name: "La salle du broyeur", question: "A-t-elle vraiment disparu ?", intro: "Une donnée peut survivre à sa suppression. Comparez les décisions de Fatou selon le support, ce qu’il contient et l’endroit où il ira ensuite." },
  { id: "salle-forte", name: "La salle forte", question: "Comment la protéger partout ?", intro: "Suivez une donnée lorsqu’elle est stockée, transmise puis utilisée. Vous verrez comment la protection change à chaque transition." },
];
