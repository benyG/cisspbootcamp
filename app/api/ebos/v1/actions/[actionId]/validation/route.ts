import { wakeSoon } from "@/lib/agents/wake";
import { ACTION_ID, holdsForbidden, validationSchema } from "@/lib/ebos/missions";
import { type Answer, ebosCall, readBody, refusal } from "@/lib/ebos/missions-route";
import { recordVerdict } from "@/lib/ebos/missions-server";

export const dynamic = "force-dynamic";

const REFUSED: Record<string, string> = {
  unknown_action: "Mission inconnue pour cette marque.",
  not_delivered: "La mission n’est pas livrée : pas de verdict.",
  changed_meanwhile: "La mission a changé entre-temps : relisez-la.",
};

/** EBOS's verdict on a delivered mission: replayable. It closes nothing; « rejected » (with an optional reason) puts the mission back to work and wakes the Dispatcher. */
export async function POST(request: Request, { params }: { params: Promise<{ actionId: string }> }) {
  const { actionId } = await params;
  return ebosCall(request, "validation", async (): Promise<Answer> => {
    const body = validationSchema.safeParse(await readBody(request));
    const { reason, ...told } = body.success ? body.data : { reason: undefined };
    if (!body.success || holdsForbidden(told)) return refusal(422, "invalid_verdict", "Attendu : brand_id, verdict (validated ou rejected) et decision_ref.");
    if (!ACTION_ID.test(actionId)) return refusal(404, "unknown_action", REFUSED.unknown_action!);
    const { brand_id: brandId, verdict, decision_ref: decisionRef } = body.data;
    // A reason that holds an address or a key is not kept; the verdict stands.
    const out = await recordVerdict({ actionId, brandId, verdict, decisionRef, reason: reason && !holdsForbidden(reason) ? reason : null });
    if (out.ok && out.reopened) wakeSoon();
    if (!out.ok) return { ...refusal(out.status, out.error, REFUSED[out.error] ?? out.error), trace: { action: actionId, brand: brandId } };
    return { status: 200, body: out.account, trace: { action: actionId, brand: brandId, verdict } };
  });
}
