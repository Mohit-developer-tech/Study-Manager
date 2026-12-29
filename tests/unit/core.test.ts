import { describe, it, expect } from "vitest";
import { computeNextRevision, addDaysToDateString } from "@/lib/algorithms/spaced-repetition";
import {
  computeAccuracy,
  computeStreaks,
  computeXpAndLevel,
  buildHeatmapDays,
} from "@/lib/algorithms/analytics";
import {
  generateSmartDailySchedule,
  hasTimeOverlap,
} from "@/lib/algorithms/smart-planner";
import {
  isBlockedHostOrIp,
  isSafeHttpUrl,
  sanitizeFileName,
  sanitizeRedirectPath,
} from "@/lib/security/guards";
import { csvEscape, extractYouTubeId, extractYouTubePlaylistId, safePercent } from "@/lib/utils";

describe("spaced repetition algorithm", () => {
  const base = {
    intervalIndex: 0,
    intervalDays: 1,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
  };

  it("advances through configured 1/3/7/14/30 intervals on Good", () => {
    const r1 = computeNextRevision(base, "good", [1, 3, 7, 14, 30], "2026-01-01");
    expect(r1.intervalDays).toBe(3);
    expect(r1.nextReviewDate).toBe("2026-01-04");
    expect(r1.repetitions).toBe(1);

    const r2 = computeNextRevision(r1, "good", [1, 3, 7, 14, 30], "2026-01-04");
    expect(r2.intervalDays).toBe(7);
    expect(r2.nextReviewDate).toBe("2026-01-11");
  });

  it("resets interval and increments lapses on Again", () => {
    const r = computeNextRevision(
      { ...base, intervalIndex: 3, intervalDays: 14, repetitions: 3 },
      "again",
      [1, 3, 7, 14, 30],
      "2026-01-10"
    );
    expect(r.intervalIndex).toBe(0);
    expect(r.intervalDays).toBe(1);
    expect(r.lapses).toBe(1);
    expect(r.nextReviewDate).toBe("2026-01-11");
  });

  it("increases ease factor and jumps ahead on Easy", () => {
    const r = computeNextRevision(base, "easy", [1, 3, 7, 14, 30], "2026-01-01");
    expect(r.intervalDays).toBe(7);
    expect(r.easeFactor).toBeGreaterThan(2.5);
  });

  it("adds and subtracts days safely in UTC", () => {
    expect(addDaysToDateString("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysToDateString("2026-02-01", -1)).toBe("2026-01-31");
  });
});

describe("analytics math & streaks", () => {
  it("computes current and longest streaks accurately", () => {
    const result = computeStreaks(
      ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-22", "2026-12-23"],
      "2026-12-23"
    );
    expect(result.currentStreak).toBe(2);
    expect(result.longestStreak).toBe(4);
    expect(result.activeToday).toBe(true);
    expect(result.totalActiveDays).toBe(6);
  });

  it("returns zero streak when no recent activity", () => {
    const result = computeStreaks(["2026-12-01", "2026-12-02"], "2026-12-23");
    expect(result.currentStreak).toBe(0);
    expect(result.longestStreak).toBe(2);
  });

  it("computes mock test accuracy correctly", () => {
    expect(computeAccuracy(40, 10)).toBe(80);
    expect(computeAccuracy(0, 0)).toBe(0);
  });

  it("computes XP and level progression", () => {
    const xp = computeXpAndLevel({
      studyMinutes: 600,
      completedTopics: 5,
      solvedDsa: 10,
      revisionsCompleted: 5,
      tasksDone: 4,
      achievementXp: 100,
    });
    expect(xp.totalXp).toBe(300 + 200 + 350 + 100 + 60 + 100);
    expect(xp.level).toBeGreaterThanOrEqual(3);
  });

  it("builds heatmap days with expected intensity levels", () => {
    const days = buildHeatmapDays({ "2026-12-23": 260, "2026-12-22": 90 }, 5, "2026-12-23");
    expect(days).toHaveLength(5);
    expect(days[4].level).toBe(4);
    expect(days[3].level).toBe(2);
  });
});

describe("smart planner", () => {
  it("detects overlapping time slots", () => {
    expect(hasTimeOverlap("09:00", "10:00", "09:30", "10:30")).toBe(true);
    expect(hasTimeOverlap("09:00", "10:00", "10:00", "11:00")).toBe(false);
  });

  it("generates non-overlapping study blocks skipping existing slots", () => {
    const slots = generateSmartDailySchedule({
      date: "2026-12-23",
      availableMinutes: 180,
      preferredStartHour: 9,
      preferredEndHour: 18,
      maxContinuousMinutes: 60,
      restDays: [],
      subjects: [
        {
          id: "s1",
          user_id: "u1",
          name: "GATE CSE",
          slug: "gate-cse",
          description: "",
          color: "#06B6D4",
          icon: "GraduationCap",
          priority: 5,
          target_hours_per_week: 10,
          sort_order: 1,
          is_archived: false,
          created_at: "",
          updated_at: "",
        },
      ],
      topics: [],
      revisions: [],
      exams: [],
      existingSlots: [{ scheduled_date: "2026-12-23", start_time: "09:00", end_time: "10:00" }],
    });

    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) {
      expect(hasTimeOverlap(s.start_time, s.end_time, "09:00", "10:00")).toBe(false);
    }
  });
});

describe("security guards and helpers", () => {
  it("validates only http/https URLs", () => {
    expect(isSafeHttpUrl("https://example.com/path")).toBe(true);
    expect(isSafeHttpUrl("http://example.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>")).toBe(false);
  });

  it("blocks private, loopback, and metadata hosts for SSRF mitigation", () => {
    expect(isBlockedHostOrIp("localhost")).toBe(true);
    expect(isBlockedHostOrIp("127.0.0.1")).toBe(true);
    expect(isBlockedHostOrIp("169.254.169.254")).toBe(true);
    expect(isBlockedHostOrIp("10.0.0.5")).toBe(true);
    expect(isBlockedHostOrIp("192.168.1.10")).toBe(true);
    expect(isBlockedHostOrIp("::1")).toBe(true);
    expect(isBlockedHostOrIp("github.com")).toBe(false);
  });

  it("sanitizes redirect paths and file names", () => {
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/subjects/ai-ml")).toBe("/subjects/ai-ml");
    expect(sanitizeFileName("../../secret.pdf")).toBe("secret.pdf");
  });

  it("neutralizes CSV formula injection", () => {
    expect(csvEscape("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(csvEscape("normal text")).toBe("normal text");
  });

  it("extracts YouTube video and playlist IDs", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubePlaylistId("https://www.youtube.com/playlist?list=PL1234567890abcdef")).toBe(
      "PL1234567890abcdef"
    );
    expect(safePercent(3, 4)).toBe(75);
  });
});
