import { canDownloadIaSkills } from "@/lib/ia-plan-server";
import { downloadIaSkill } from "@/lib/ia-skill-download";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string; day: string }> },
) {
  const { token, day } = await params;
  return downloadIaSkill(day, () => canDownloadIaSkills(token));
}
