import { type RawScene, type Storyboard, normalizeStoryboard } from "@/lib/marketing/motion/storyboard";

const raw = (over: Partial<RawScene>): RawScene => ({ type: "hook", seconds: 3, text: "", keyword: "", value: "", label: "", title: "", items: [], caption: "", heading: "", rows: [], button: "", url: "", ...over });

/** Storyboards that use every scene type, for draw non-regression. */
export function sampleStoryboards(): Array<{ name: string; storyboard: Storyboard }> {
  const cta = raw({ type: "cta", text: "Passez à l'action", button: "Je commence", url: "exemple.test/demarrer" });
  const make = (name: string, seed: number, scenes: RawScene[]) => {
    const s = normalizeStoryboard([...scenes, cta], "exemple.test/demarrer");
    if (!s) throw new Error(`sample ${name} invalid`);
    return { name, storyboard: { ...s, seed } as Storyboard };
  };
  return [
    make("a", 11, [
      raw({ type: "hook", text: "Une décision en 3 minutes", keyword: "3 minutes" }),
      raw({ type: "figure", value: "15 jours", label: "pour se préparer" }),
      raw({ type: "list", title: "Ce qui compte", items: ["Le cadre", "Les risques", "La décision"] }),
      raw({ type: "product", title: "Le diagnostic", caption: "Une page réelle", heading: "Votre profil", rows: ["Expérience", "Domaines"], button: "Voir" }),
      raw({ type: "statement", text: "Le manager tranche avec le risque résiduel en tête.", keyword: "risque" }),
      raw({ type: "steps", title: "La méthode", items: ["Lire", "Évaluer", "Décider"] }),
    ]),
    make("b", 22, [
      raw({ type: "messages", title: "Alerte SOC", items: ["Connexion inhabituelle", "Compte bloqué"] }),
      raw({ type: "beforeafter", title: "Avant, après", items: ["Au hasard", "Sans trace"], rows: ["Priorisé", "Tracé"] }),
      raw({ type: "riskmatrix", title: "Priorités", cells: [{ label: "Fuite", likelihood: 2, impact: 3 }], caption: "Traiter d'abord la fuite" }),
      raw({ type: "chart", title: "Progression", items: ["S1", "S2", "S3"], trend: "dip", caption: "Un creux puis la reprise" }),
      raw({ type: "compare", title: "Deux façons", label: "Technicien", heading: "Manager", items: ["Corrige", "Seul"], rows: ["Évalue", "Informe"] }),
    ]),
    make("c", 33, [
      raw({ type: "timeline", title: "Le parcours", items: ["Diagnostic", "Bootcamp", "Examen"], rows: ["J-30", "J0", "J+15"] }),
      raw({ type: "decision", title: "Une faille : que faire ?", items: ["Corriger seul", "Informer"], rows: ["Non tracé", "Tracé"], answer: 2 }),
      raw({ type: "domains", title: "Le domaine", answer: 3, caption: "Architecture" }),
      raw({ type: "flow", title: "Un accès", items: ["Personne", "Contrôle", "Ressource"], caption: "Le signal passe" }),
    ]),
    make("d", 44, [
      raw({ type: "dashboard", title: "Agent de suivi", items: ["Relancer", "Facturer", "Répondre"], caption: "Tout avance" }),
      raw({ type: "inbox", title: "Boîte", items: ["Devis", "Facture", "Question"], caption: "Classée" }),
      raw({ type: "draft", title: "Réponse préparée", text: "Bonjour, voici le devis demandé.", label: "À valider" }),
      raw({ type: "shot", caption: "Un geste" }),
    ]),
  ];
}
