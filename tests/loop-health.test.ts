import { describe, expect, it } from "vitest";

import {
  type BulletinInput,
  EMPTY_WAKE,
  budgetVerdict,
  bulletinText,
  bulletinWorst,
  expectedDay,
  loopBulletin,
  recordWake,
  resolveVoiceProbe,
  resolveWake,
  voiceProbeDue,
  wakeSourceOf,
  wakeVerdict,
} from "@/lib/loop-health";

const at = (iso: string) => new Date(iso);
const hoursBefore = (now: Date, h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

describe("réveil automatique", () => {
  it("tells Vercel's daily cron from the GitHub tick", () => {
    expect(wakeSourceOf("vercel-cron/1.0", null)).toBe("vercel");
    expect(wakeSourceOf("curl/8.5.0", "github")).toBe("github");
    expect(wakeSourceOf("curl/8.5.0", null)).toBe("other");
    // The user agent wins: a Vercel pass cannot pretend to be the frequent tick.
    expect(wakeSourceOf("vercel-cron/1.0", "github")).toBe("vercel");
  });

  it("records each pass by source and reads any stored value", () => {
    const now = at("2026-12-09T10:00:00Z");
    const s = recordWake(recordWake(EMPTY_WAKE, "vercel", at("2026-12-09T07:05:00Z")), "github", now);
    expect(s).toEqual({ lastAt: now.toISOString(), lastGithubAt: now.toISOString(), lastVercelAt: "2026-12-09T07:05:00.000Z", lastOtherAt: null });
    expect(resolveWake(null)).toEqual(EMPTY_WAKE);
    expect(resolveWake({ lastAt: "pas une date", lastGithubAt: 3 })).toEqual(EMPTY_WAKE);
  });

  it("is ok with a recent tick, warn on the daily pass only, fail with nothing", () => {
    const now = at("2026-12-09T15:00:00Z");
    expect(wakeVerdict({ ...EMPTY_WAKE, lastGithubAt: hoursBefore(now, 0.25), lastVercelAt: hoursBefore(now, 8) }, now).verdict).toBe("ok");
    expect(wakeVerdict({ ...EMPTY_WAKE, lastOtherAt: hoursBefore(now, 1) }, now).verdict).toBe("ok");
    // The incident of December: GitHub silent, Vercel's 07:05 pass only.
    expect(wakeVerdict({ ...EMPTY_WAKE, lastGithubAt: hoursBefore(now, 72), lastVercelAt: hoursBefore(now, 8) }, now).verdict).toBe("warn");
    expect(wakeVerdict({ ...EMPTY_WAKE, lastGithubAt: hoursBefore(now, 2.5) }, now).verdict).toBe("fail");
    expect(wakeVerdict(EMPTY_WAKE, now).verdict).toBe("fail");
  });
});

describe("contrôle à blanc", () => {
  it("tests a working voice once a day, a failing one again each hour", () => {
    const now = at("2026-12-09T10:00:00Z");
    expect(voiceProbeDue(null, now)).toBe(true);
    expect(voiceProbeDue({ day: "2026-12-08", at: "2026-12-08T10:00:00Z", ok: true, error: null }, now)).toBe(true);
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T07:00:00Z", ok: true, error: null }, now)).toBe(false);
    // A failure is tried again after an hour, so a fixed setting turns green the same day.
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T07:00:00Z", ok: false, error: "x" }, now)).toBe(true);
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T09:30:00Z", ok: false, error: "x" }, now)).toBe(false);
    // A changed voice or model is tested at once (11/12).
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T09:50:00Z", ok: false, error: "x", setting: "Old|speech-02-hd" }, now, "French_MaleNarrator|speech-02-hd")).toBe(true);
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T09:50:00Z", ok: true, error: null, setting: "French_MaleNarrator|speech-02-hd" }, now, "French_MaleNarrator|speech-02-hd")).toBe(false);
    // A test that died while running is redone after an hour, not before.
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T09:30:00Z", ok: null, error: null }, now)).toBe(false);
    expect(voiceProbeDue({ day: "2026-12-09", at: "2026-12-09T08:30:00Z", ok: null, error: null }, now)).toBe(true);
    expect(resolveVoiceProbe({ day: 1 })).toBeNull();
  });

  it("warns on the AI budget from 80 % and fails at 100 %, like the gate", () => {
    expect(budgetVerdict(10, 30)).toEqual({ verdict: "ok", pct: 33 });
    expect(budgetVerdict(24, 30)).toEqual({ verdict: "warn", pct: 80 });
    expect(budgetVerdict(30, 30)).toEqual({ verdict: "fail", pct: 100 });
    expect(budgetVerdict(0, 0).verdict).toBe("fail");
  });
});

/** Wednesday 9 December 2026, 10:00 UTC: everything as it should be. */
const now = at("2026-12-09T10:00:00Z");
const healthy: BulletinInput = {
  now,
  wake: { ...EMPTY_WAKE, lastAt: hoursBefore(now, 0.1), lastGithubAt: hoursBefore(now, 0.1), lastVercelAt: hoursBefore(now, 3) },
  cycle: { mode: "on", writtenThisWeek: true, hourUtc: 6 },
  review: { mode: "auto", lastDay: "2026-12-09", hourUtc: 6 },
  pilot: { mode: "on", last: { startedAt: at("2026-12-09T07:00:00Z"), status: "done" }, hourUtc: 7 },
  video: { configured: true, incident: false, lastRenderedAt: at("2026-12-08T12:00:00Z"), lastFailedAt: null },
  publish: { mode: "on", incident: false, lastPublishedAt: at("2026-12-08T09:00:00Z"), failedPending: 0 },
};
const state = (i: BulletinInput) => Object.fromEntries(loopBulletin(i).map((l) => [l.key, l.state]));

describe("bulletin de santé de la boucle", () => {
  it("is all green when every link ran", () => {
    expect(state(healthy)).toEqual({ wake: "ok", cycle: "ok", review: "ok", pilot: "ok", video: "ok", publish: "ok" });
    expect(bulletinWorst(loopBulletin(healthy))).toBe("ok");
  });

  it("judges daily steps on yesterday until their hour has passed", () => {
    expect(expectedDay(at("2026-12-09T06:30:00Z"), 6)).toBe("2026-12-08");
    expect(expectedDay(at("2026-12-09T07:00:00Z"), 6)).toBe("2026-12-09");
    // At 06:15 (morning e-mail), yesterday's review and pilot are what count.
    const early = { ...healthy, now: at("2026-12-09T06:15:00Z"), review: { ...healthy.review, lastDay: "2026-12-08" }, pilot: { ...healthy.pilot, last: { startedAt: at("2026-12-08T07:01:00Z"), status: "done" } } };
    expect(state(early)).toMatchObject({ review: "ok", pilot: "ok" });
    // At 10:00 the same dates are late.
    expect(state({ ...early, now })).toMatchObject({ review: "fail", pilot: "fail" });
  });

  it("shows the December stall: daily pass only, no review, no pilot", () => {
    const stalled: BulletinInput = {
      ...healthy,
      wake: { ...EMPTY_WAKE, lastAt: hoursBefore(now, 3), lastVercelAt: hoursBefore(now, 3), lastGithubAt: hoursBefore(now, 24 * 5) },
      review: { ...healthy.review, lastDay: "2026-12-04" },
      pilot: { ...healthy.pilot, last: { startedAt: at("2026-12-04T07:00:00Z"), status: "done" } },
    };
    const lines = loopBulletin(stalled);
    expect(state(stalled)).toMatchObject({ wake: "warn", review: "fail", pilot: "fail" });
    expect(bulletinText(lines)[0]).toMatch(/^🟠 Réveil automatique : seul le passage quotidien de Vercel arrive/);
    expect(bulletinWorst(lines)).toBe("fail");
  });

  it("greys out what Ben switched off, never an alarm", () => {
    const off = { ...healthy, cycle: { ...healthy.cycle, mode: "off" }, pilot: { ...healthy.pilot, mode: "off", last: null }, publish: { ...healthy.publish, mode: "off", lastPublishedAt: null } };
    expect(state(off)).toMatchObject({ cycle: "idle", review: "idle", pilot: "idle", publish: "idle" });
  });

  it("waits for Monday morning's cycle, then flags it", () => {
    const monday = { ...healthy, cycle: { ...healthy.cycle, writtenThisWeek: false } };
    expect(state({ ...monday, now: at("2026-12-07T06:30:00Z") }).cycle).toBe("idle");
    expect(state({ ...monday, now: at("2026-12-07T12:00:00Z") }).cycle).toBe("warn");
    expect(state(monday).cycle).toBe("fail");
  });

  it("flags video and publication failures", () => {
    expect(state({ ...healthy, video: { ...healthy.video, configured: false } }).video).toBe("warn");
    expect(state({ ...healthy, video: { ...healthy.video, lastFailedAt: at("2026-12-09T08:00:00Z") } }).video).toBe("fail");
    expect(state({ ...healthy, video: { ...healthy.video, incident: true } }).video).toBe("fail");
    expect(state({ ...healthy, video: { ...healthy.video, lastRenderedAt: at("2026-11-20T08:00:00Z") } }).video).toBe("warn");
    expect(state({ ...healthy, publish: { ...healthy.publish, failedPending: 2 } }).publish).toBe("fail");
    expect(state({ ...healthy, publish: { ...healthy.publish, lastPublishedAt: at("2026-12-04T09:00:00Z") } }).publish).toBe("warn");
    expect(state({ ...healthy, publish: { ...healthy.publish, lastPublishedAt: at("2026-11-25T09:00:00Z") } }).publish).toBe("fail");
  });
});
