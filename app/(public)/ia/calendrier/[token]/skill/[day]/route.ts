import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { canDownloadIaSkills } from "@/lib/ia-plan-server";
import manifest from "@/training/ia-v2/releases/manifest.json";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string; day: string }> },
) {
  const { token, day } = await params;
  const skill = manifest.find((entry) => String(entry.day) === day);
  if (!skill || !(await canDownloadIaSkills(token))) {
    return new Response("Ressource introuvable.", { status: 404, headers: privateHeaders });
  }

  const archive = await readFile(join(process.cwd(), "training/ia-v2/releases", skill.file));
  if (archive.length !== skill.bytes || createHash("sha256").update(archive).digest("hex") !== skill.sha256) {
    return new Response("Archive temporairement indisponible.", { status: 503, headers: privateHeaders });
  }

  return new Response(new Uint8Array(archive), {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${skill.file}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
