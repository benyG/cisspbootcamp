import { PLAN_ID, isMissionBrand } from "@/lib/ebos/missions";
import { ebosCall, refusal } from "@/lib/ebos/missions-route";
import { readAccount } from "@/lib/ebos/missions-server";

export const dynamic = "force-dynamic";

/** EBOS reads back where the missions of one plan and one brand stand (product-action-account.v1). */
export function GET(request: Request) {
  return ebosCall(request, "actions", async () => {
    const params = new URL(request.url).searchParams;
    const planId = params.get("plan_id") ?? "";
    const brandId = params.get("brand_id");
    if (!PLAN_ID.test(planId)) return refusal(422, "invalid_plan", "plan_id manque ou est invalide.");
    if (!isMissionBrand(brandId)) return refusal(422, "invalid_brand", "brand_id manque ou n’est pas une marque de ce produit.");
    const account = await readAccount({ brandId, planId });
    return { status: 200, body: account, trace: { plan: planId, brand: brandId, actions: account.actions.length } };
  });
}
