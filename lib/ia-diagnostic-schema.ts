import { z } from "zod";

import { ACTIVITIES, AI_USE, CONTEXTS, EASE, HOURS, type IaAnswers, type IaPersonalAnswers, PRIORITY_COUNT, TASKS, TOOLS, WISHES } from "@/lib/ia-diagnostic";

type Keys<T> = [keyof T & string, ...Array<keyof T & string>];
const keys = <T extends object>(o: T) => Object.keys(o) as Keys<T>;

export const iaAnswersSchema = z.object({
  path: z.enum(["entreprise", "processus"]).optional(),
  activity: z.enum(keys(ACTIVITIES), { errorMap: () => ({ message: "Choisissez votre activité." }) }),
  tasks: z.array(z.enum(keys(TASKS))).min(1, "Cochez au moins une tâche.").max(Object.keys(TASKS).length).refine((t) => new Set(t).size === t.length, "Tâche en double."),
  hours: z.enum(keys(HOURS), { errorMap: () => ({ message: "Choisissez un nombre d’heures." }) }),
  tools: z.enum(keys(TOOLS), { errorMap: () => ({ message: "Choisissez vos outils actuels." }) }),
  ease: z.enum(keys(EASE), { errorMap: () => ({ message: "Choisissez votre aisance." }) }),
});

// The schema and the hand-written type must stay the same shape.
export const _sameShape: z.ZodType<IaAnswers> = iaAnswersSchema;

/** The second way (Ben, 22/12): work and personal projects. */
export const iaPersonalAnswersSchema = z.object({
  path: z.literal("perso"),
  context: z.enum(keys(CONTEXTS), { errorMap: () => ({ message: "Choisissez votre cadre." }) }),
  wishes: z.array(z.enum(keys(WISHES))).min(1, "Cochez au moins une réponse.").max(PRIORITY_COUNT).refine((t) => new Set(t).size === t.length, "Réponse en double."),
  hours: z.enum(keys(HOURS), { errorMap: () => ({ message: "Choisissez un nombre d’heures." }) }),
  aiUse: z.enum(keys(AI_USE), { errorMap: () => ({ message: "Dites-nous où vous en êtes avec l’IA." }) }),
  ease: z.enum(keys(EASE), { errorMap: () => ({ message: "Choisissez votre aisance." }) }),
});
export const _samePersonalShape: z.ZodType<IaPersonalAnswers> = iaPersonalAnswersSchema;

/** Either way. Answers saved before 22/12 have no path: they are the entrepreneur way. */
export const iaAnyAnswersSchema = z.union([iaPersonalAnswersSchema, iaAnswersSchema]);
