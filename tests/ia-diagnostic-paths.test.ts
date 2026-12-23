import { describe, expect, it } from "vitest";

import { diagnoseEnterprise, enterpriseSummary } from "@/lib/enterprise-diagnostic";
import { IA_COURSES, type IaPersonalAnswers, diagnose, diagnosePersonal, hoursPerYear, personalSummary } from "@/lib/ia-diagnostic";
import { iaAnswersSchema, iaPersonalAnswersSchema } from "@/lib/ia-diagnostic-schema";
import { resultEmail } from "@/lib/ia-diagnostic-server";

const perso: IaPersonalAnswers = { path: "perso", context: "travail", wishes: ["chiffres", "rediger"], hours: "5", aiUse: "parfois", ease: "2" };

describe("diagnostic de la formation à trois profils (Ben, 22/12)", () => {
  it("ranks what a person wants to build, with the journée where it is built", () => {
    const d = diagnosePersonal(perso);
    expect(d.kind).toBe("perso");
    expect(d.priorities.map((p) => p.code)).toEqual(["rediger", "chiffres"]);
    expect(d.priorities[0].day).toBe(1);
    expect(d.ready).toBe(false);
    expect(personalSummary(perso)).toMatch(/^Travail et projets personnels/);
  });

  it("keeps old answers on the entrepreneur way and names the processes way", () => {
    const base = { activity: "pme", tasks: ["relance"], hours: "10", tools: "logiciel", ease: "3" } as const;
    expect(iaAnswersSchema.safeParse(base).success).toBe(true);
    expect(diagnose({ ...base, tasks: ["relance"] }).kind).toBe("entreprise");
    expect(diagnose({ ...base, tasks: ["relance"], path: "processus" }).kind).toBe("processus");
    expect(diagnose({ ...base, tasks: ["relance"] }).priorities[0].day).toBe(4);
  });

  it("refuses more than three wishes and unknown answers", () => {
    expect(iaPersonalAnswersSchema.safeParse(perso).success).toBe(true);
    expect(iaPersonalAnswersSchema.safeParse({ ...perso, wishes: ["rediger", "documents", "supports", "outil"] }).success).toBe(false);
    expect(iaPersonalAnswersSchema.safeParse({ ...perso, aiUse: "toujours" }).success).toBe(false);
  });

  it("never says « vie », and promises no saving", () => {
    const text = JSON.stringify([IA_COURSES, diagnosePersonal(perso)]);
    expect(text).not.toMatch(/\bvie\b/i);
    expect(text).not.toMatch(/garanti|économis|\d+ ?%/i);
  });

  it("e-mails the gain first, then the course, without a price", () => {
    const mail = resultEmail("Awa", diagnosePersonal(perso), "t".repeat(24), "u".repeat(24));
    expect(mail.subject).toContain("votre travail");
    expect(mail.text.indexOf("Ce que vous cherchez")).toBeLessThan(mail.text.indexOf("Parcours performance professionnelle"));
    expect(mail.text).toContain(hoursPerYear("2 à 5 h"));
    expect(mail.text).not.toMatch(/\$|USD|FCFA|€|prix|tarif/i);
    expect(mail.text).toContain("séance d’accueil");
  });
});

describe("diagnostic de l'accompagnement (Ben, 22/12)", () => {
  it("shows the time at stake, what we would build, and fills the request", () => {
    const answers = { size: "10-50", functions: ["ventes", "pilotage"], hours: "30", systems: "plusieurs", data: "site", timing: "trimestre" } as const;
    const d = diagnoseEnterprise({ ...answers, functions: [...answers.functions] });
    expect(d.hoursYear).toBe("480 à 1 440 h");
    expect(d.builds.map((b) => b.code)).toEqual(["ventes", "pilotage"]);
    expect(d.dataOnSite).toBe(true);
    const summary = enterpriseSummary({ ...answers, functions: [...answers.functions] });
    expect(summary.length).toBeLessThanOrEqual(600);
    expect(summary).toContain("Ventes et relances");
  });

  it("proposes a scoping when the company does not know yet", () => {
    const d = diagnoseEnterprise({ size: "lt10", functions: [], hours: "10", systems: "tableurs", data: "cloud", timing: "info" });
    expect(d.builds.map((b) => b.code)).toEqual(["inconnu"]);
  });
});
