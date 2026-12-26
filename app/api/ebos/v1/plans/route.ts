import { wakeSoon } from "@/lib/agents/wake";
import { isProductionEnv, readPlanPart } from "@/lib/ebos/missions";
import { ebosCall, readBody, refusal } from "@/lib/ebos/missions-route";
import { receiveMissions } from "@/lib/ebos/missions-server";

export const dynamic = "force-dynamic";

/**
 * EBOS deposits one brand's missions of an approved weekly plan. Idempotent
 * (key: action_id). It stores them and wakes the Dispatcher, which splits
 * them within its mode and ceilings: no spend, no publication, no message
 * starts here.
 */
export function POST(request: Request) {
  return ebosCall(request, "plans", async () => {
    const read = readPlanPart(await readBody(request), { production: isProductionEnv(process.env) });
    if (!read.ok) return refusal(422, read.error, read.message);
    const receipt = await receiveMissions(read.part);
    if (receipt.accepted.length) wakeSoon();
    return {
      status: 200,
      body: receipt,
      trace: { plan: read.part.planId, brand: read.part.brandId, accepted: receipt.accepted.length, already_known: receipt.already_known.length, rejected: receipt.rejected.length },
    };
  });
}
