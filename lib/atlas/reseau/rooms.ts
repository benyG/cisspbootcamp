import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "lignes", name: "Le plan des lignes", question: "Comment un message voyage-t-il ?", intro: "Suivez un message du poste à sa destination. Les protocoles ajoutent des informations différentes pour l’acheminer et permettre son interprétation." },
  { id: "cloisons", name: "Les cloisons", question: "Jusqu’où peut-on aller ?", intro: "La mutuelle ouvre certains passages et en ferme d’autres. Comparez ce qui est permis entre les zones et les moyens de vérifier les échanges." },
  { id: "ondes", name: "La salle des ondes", question: "Qui écoute dans l’air ?", intro: "Comparez les réseaux sans fil selon les vérifications qu’ils font au moment de la connexion et la protection qu’ils apportent une fois le trafic lancé." },
  { id: "equipements", name: "Le local technique", question: "Quel appareil fait quoi ?", intro: "Un paquet peut être transmis, routé ou filtré. Repérez quel équipement prend chaque décision et quelles informations il peut examiner." },
  { id: "liaisons", name: "Le central protégé", question: "Comment parler à distance ?", intro: "Suivez les échanges avec un télétravailleur, un partenaire ou un interlocuteur en visioconférence. Pour chacun, repérez les extrémités du canal protégé." },
  { id: "brouillage", name: "La cabine d’essai", question: "Que faire quand le réseau est menacé ?", intro: "Quand un service réseau se dégrade, la première question est de savoir quelle ressource ou quelle garantie est touchée. Comparez les signaux et les mesures de protection." },
];
