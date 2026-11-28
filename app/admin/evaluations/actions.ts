"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { type EvaluationInput, createEvaluationFromInput } from "@/lib/admin-ops/training";
import { type Result, sendInvite } from "@/lib/evaluations-server";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Non autorisé");
}

const id = z.coerce.number().int().positive();

/** Builds the evaluation on ExamBoot and sends each person their link (Ben, 14/10). */
export async function createEvaluationAction(input: EvaluationInput): Promise<Result> {
  await requireAdmin();
  const result = await createEvaluationFromInput(input);
  revalidatePath("/admin/evaluations");
  return result;
}

export async function resendAction(input: { recipientId: number }): Promise<Result> {
  await requireAdmin();
  const result = await sendInvite(id.parse(input.recipientId), "invite");
  revalidatePath("/admin/evaluations");
  return result;
}
