import { it, expect, vi } from "vitest";
import { writeFileSync } from "node:fs";
vi.mock("@/lib/db", () => ({ prisma: { siteSetting: { findUnique: async () => null } } }));
vi.mock("@/lib/ai-usage-server", () => ({ aiBudgetGate: async () => ({ok:true}), recordAiUsage: async () => {} }));
vi.mock("@/lib/integration-alerts-server", () => ({ reportIntegrationError: async () => {} }));
import { generateVariants, suggestTopics } from "@/lib/marketing/ai";
import { DEFAULT_EDITORIAL, editorialForModel } from "@/lib/marketing/editorial";
// Opt-in: invokes the configured OpenAI API. Synthetic facts, no production database.
it.skipIf(process.env.RUN_LIVE_EDITORIAL !== "1")("live editorial review", async () => {
  const requests = [
    { kind: "ia" as const, program: "ia", topic: "L’intelligence artificielle change notre manière d’apprendre et de créer", pillar:"ia_decouverte" as const, destination:"ia_page" as const, facts:"Bâtisseur IA : formation pratique en six journées le week-end, accessible sans programmation. Conception, test et mesure d’un processus en bac à sable ; validation, droits et arrêt. Aucun déploiement garanti." },
    { kind: "cert" as const, program: "cissp", topic: "Pourquoi la cybersécurité concerne bien plus que les équipes techniques", pillar:"decouverte" as const, destination:"cohorte" as const, facts:"CISSP Bootcamp : préparation en français à l’examen CISSP, avec un coach certifié. La formation ne garantit pas l’obtention de la certification." },
  ];
  const [results, ideas] = await Promise.all([
    Promise.all(requests.map(req => generateVariants({...req, channel:"linkedin", format:"standard", brief:"Un article autonome et intéressant pour un lecteur qui découvre la marque.", editorial:editorialForModel(DEFAULT_EDITORIAL[req.kind]) }))),
    Promise.all(requests.map(req => suggestTopics({ kind:req.kind,program:req.program,facts:req.facts,insights:"",recent:"",news:"",editorial:editorialForModel(DEFAULT_EDITORIAL[req.kind]),pillarKeys:Object.keys(DEFAULT_EDITORIAL[req.kind].pillars) })))
  ]);
  if (process.env.EDITORIAL_SAMPLE_PATH) writeFileSync(process.env.EDITORIAL_SAMPLE_PATH,JSON.stringify({model:process.env.OPENAI_MODEL,results,ideas},null,2));
  expect(results.every(r => r.ok && r.variants.length === 3)).toBe(true);
  expect(ideas.every(r => r.ok && r.ideas.length > 0)).toBe(true);
}, 250000);

