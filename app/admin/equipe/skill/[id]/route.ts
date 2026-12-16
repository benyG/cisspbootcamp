import { auth } from "@/auth";
import { downloadAgentSkill } from "@/lib/agents/skill-download";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return downloadAgentSkill(id, async () => Boolean((await auth())?.user?.email));
}
