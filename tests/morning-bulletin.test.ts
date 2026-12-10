import { describe, expect, it } from "vitest";

import { type BulletinInput, EMPTY_WAKE, loopBulletin } from "@/lib/loop-health";
import { morningDigest } from "@/lib/morning";

const at = (iso: string) => new Date(iso);
const now = at("2026-12-09T06:15:00Z");
const healthy: BulletinInput = {
  now,
  wake: { ...EMPTY_WAKE, lastAt: "2026-12-09T06:00:00Z", lastGithubAt: "2026-12-09T06:00:00Z", lastVercelAt: "2026-12-08T07:05:00Z" },
  cycle: { mode: "on", writtenThisWeek: true, hourUtc: 6 },
  review: { mode: "auto", lastDay: "2026-12-08", hourUtc: 6 },
  pilot: { mode: "on", last: { startedAt: at("2026-12-08T07:00:00Z"), status: "done" }, hourUtc: 7 },
  video: { configured: true, incident: false, lastRenderedAt: at("2026-12-08T12:00:00Z"), lastFailedAt: null },
  publish: { mode: "on", incident: false, lastPublishedAt: at("2026-12-08T09:00:00Z"), failedPending: 0 },
};
const base = { now, todo: {}, yesterday: { leads: 0, calls: 0, payments: 0, paidUsdCents: 0 }, questions: 0, deadlinesSoon: 0, privacySoon: 0, ai: { spentUsd: 1, budgetUsd: 30 }, stopped: false, appUrl: "https://x.test/" };

describe("e-mail du matin avec le bulletin de la boucle", () => {
  it("lists the cycle, the adjustments, the ready posts and the company requests", () => {
    const d = morningDigest({ ...base, todo: { cycle: 2, cycle_adjust: 1, ready_post: 3, enterprise: 1 } })!;
    expect(d.subject).toBe("Ce matin : 4 points à traiter");
    expect(d.text).toContain("• 2 actions du cycle de la semaine");
    expect(d.text).toContain("• 1 ajustement du cycle à décider");
    expect(d.text).toContain("• 3 publications prêtes à partir");
    expect(d.text).toContain("• 1 demande d’entreprise (IA)");
  });

  it("stays silent on a quiet day when the loop is green", () => {
    expect(morningDigest({ ...base, bulletin: loopBulletin(healthy) })).toBeNull();
  });

  it("opens on the bulletin and is sent when a link is broken", () => {
    const broken = loopBulletin({ ...healthy, pilot: { ...healthy.pilot, last: null } });
    const d = morningDigest({ ...base, bulletin: broken })!;
    expect(d.subject).toBe("Ce matin : boucle en panne (1 maillon)");
    const lines = d.text.split("\n");
    expect(lines[2]).toBe("Santé de la boucle :");
    expect(lines[3]).toMatch(/^🟢 Réveil automatique/);
    expect(d.text).toContain("🔴 Pilote automatique : jamais passé");
    expect(d.text).toContain("Corriger : https://x.test/admin/sante");
  });

  it("asks for a look when a link is only orange", () => {
    const orange = loopBulletin({ ...healthy, video: { ...healthy.video, configured: false } });
    expect(morningDigest({ ...base, bulletin: orange })!.subject).toBe("Ce matin : la boucle demande un coup d’œil");
  });
});
