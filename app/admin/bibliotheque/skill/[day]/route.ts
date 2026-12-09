import { auth } from "@/auth";
import { downloadIaSkill } from "@/lib/ia-skill-download";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ day: string }> }) {
  const { day } = await params;
  return downloadIaSkill(day, async () => Boolean((await auth())?.user?.email));
}
