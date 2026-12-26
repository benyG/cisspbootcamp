import type { Room } from "../types";

export const ROOMS: Room[] = [
  { id: "programme", name: "Le bureau du programme", question: "Que vérifier, et par qui ?", intro: "Lisez le mandat de Samuel avant le premier test. Le but de l’évaluation détermine le périmètre, l’indépendance attendue et la preuve à apporter." },
  { id: "essais", name: "Le banc d’essai", question: "Les défenses tiennent-elles ?", intro: "Voyez comment l’équipe qualifie un constat et vérifie les protections dans le cadre autorisé. Les observations doivent déboucher sur une correction ou une meilleure détection." },
  { id: "relecture", name: "L’atelier de relecture", question: "Le logiciel fait-il ce qu’il doit ?", intro: "Suivez la revue du code et les essais de l’application. Repérez les comportements que chaque méthode vérifie et ceux qu’il faut encore tester." },
  { id: "mesures", name: "Le mur des mesures", question: "Est-ce que cela s’améliore ?", intro: "Choisissez un indicateur et regardez quelle décision il permet de prendre. Les chiffres prennent leur sens avec leur périmètre, leur tendance et leur seuil." },
  { id: "rapport", name: "La salle du rapport", question: "Comment le dire pour que cela change ?", intro: "Suivez un constat du premier rapport jusqu’au test qui confirme sa correction. Repérez qui est responsable et à quelle date l’équipe doit vérifier l’avancement." },
  { id: "visite", name: "Le parloir de l’auditeur", question: "Qui peut nous croire ?", intro: "Vérifiez qui demande l’audit, ce qu’il couvre et quelle preuve le rapport fournit. Ces trois questions aident à interpréter la conclusion." },
];
