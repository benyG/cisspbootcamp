import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod/v4";

import { advanceChain, startChain } from "@/lib/agents/delegation-server";
import { env } from "@/lib/env";
import { safeEquals } from "@/lib/tokens";

/** One step runs the model: a few minutes. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), brand: z.enum(["cissp", "ia"]), objective: z.string(), mode: z.enum(["read", "prepare", "execute"]), ebosActionId: z.number().int().positive().nullable().default(null) }),
  z.object({ action: z.literal("advance"), chain: z.number().int().positive() }),
]);

/**
 * The fallback command for delegation chains (when the admin page is out of
 * reach), authenticated by CRON_SECRET: start a chain, or run its next step.
 */
export async function POST(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEquals(header, `Bearer ${env.CRON_SECRET}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const b = parsed.data;
  if (b.action === "start") {
    const r = await startChain({ brand: b.brand, objective: b.objective, mode: b.mode, ebosActionId: b.ebosActionId }, "secours");
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
  }
  return NextResponse.json(await advanceChain(b.chain));
}
