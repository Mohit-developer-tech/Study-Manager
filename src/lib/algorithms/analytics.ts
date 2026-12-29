import { addDaysToDateString } from "./spaced-repetition";

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  totalActiveDays: number;
}

/**
 * Calculates current and longest study streak from an array of YYYY-MM-DD dates.
 */
export function computeStreaks(
  activeDates: string[],
  todayISO: string = new Date().toISOString().slice(0, 10)
): StreakResult {
  const uniqueSet = new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (uniqueSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0, activeToday: false, totalActiveDays: 0 };
  }

  const sorted = Array.from(uniqueSet).sort();

  // Compute longest streak
  let longest = 1;
  let running = 1;
  for (let i = 1; i < sorted.length; i++) {
    const expectedNext = addDaysToDateString(sorted[i - 1], 1);
    if (sorted[i] === expectedNext) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 1;
    }
  }

  // Compute current streak (allows today OR yesterday to keep streak alive)
  const activeToday = uniqueSet.has(todayISO);
  const yesterday = addDaysToDateString(todayISO, -1);
  let cursor: string | null = activeToday ? todayISO : uniqueSet.has(yesterday) ? yesterday : null;
  let current = 0;

  while (cursor && uniqueSet.has(cursor)) {
    current += 1;
    const prev = cursor;
    cursor = addDaysToDateString(cursor, -1);
    if (cursor === prev) break;
  }

  return {
    currentStreak: current,
    longestStreak: Math.max(longest, current),
    activeToday,
    totalActiveDays: uniqueSet.size,
  };
}

export interface XpBreakdown {
  totalXp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

export function computeXpAndLevel(stats: {
  studyMinutes: number;
  completedTopics: number;
  solvedDsa: number;
  revisionsCompleted: number;
  tasksDone: number;
  achievementXp: number;
}): XpBreakdown {
  const totalXp =
    Math.floor(Math.max(0, stats.studyMinutes) / 2) +
    Math.max(0, stats.completedTopics) * 40 +
    Math.max(0, stats.solvedDsa) * 35 +
    Math.max(0, stats.revisionsCompleted) * 20 +
    Math.max(0, stats.tasksDone) * 15 +
    Math.max(0, stats.achievementXp);

  // Progressive leveling: level N requires 250 * N^1.4 cumulative XP
  let level = 1;
  let threshold = 0;
  let nextThreshold = 250;
  while (totalXp >= nextThreshold && level < 100) {
    level += 1;
    threshold = nextThreshold;
    nextThreshold = threshold + Math.round(250 + (level - 1) * 120);
  }

  const span = Math.max(1, nextThreshold - threshold);
  const currentLevelXp = Math.max(0, totalXp - threshold);
  const progressPercent = Math.min(100, Math.round((currentLevelXp / span) * 100));

  return {
    totalXp,
    level,
    currentLevelXp,
    nextLevelXp: span,
    progressPercent,
  };
}

export function computeAccuracy(correct: number, incorrect: number): number {
  const attempted = Math.max(0, correct) + Math.max(0, incorrect);
  if (attempted === 0) return 0;
  return Number(((Math.max(0, correct) / attempted) * 100).toFixed(2));
}

export interface HeatmapDay {
  date: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function buildHeatmapDays(
  minutesByDate: Record<string, number>,
  daysCount = 140,
  todayISO: string = new Date().toISOString().slice(0, 10)
): HeatmapDay[] {
  const result: HeatmapDay[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const date = addDaysToDateString(todayISO, -i);
    const minutes = Math.max(0, minutesByDate[date] ?? 0);
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (minutes >= 240) level = 4;
    else if (minutes >= 120) level = 3;
    else if (minutes >= 60) level = 2;
    else if (minutes > 0) level = 1;
    result.push({ date, minutes, level });
  }
  return result;
}
