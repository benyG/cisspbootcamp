import { auth } from "@/auth";
import { agentIdSchema } from "@/lib/agents/profiles";
import { readAgentPortrait } from "@/lib/agents/profiles-server";

export const dynamic = "force-dynamic";

/** An agent's portrait, for the admin screens only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = agentIdSchema.safeParse((await params).id);
  if (!id.success || !(await auth())?.user?.email) return new Response("Introuvable", { status: 404 });
  const portrait = await readAgentPortrait(id.data);
  if (!portrait) return new Response("Introuvable", { status: 404 });
  return new Response(Buffer.from(portrait.bytes), {
    headers: { "Content-Type": portrait.type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
