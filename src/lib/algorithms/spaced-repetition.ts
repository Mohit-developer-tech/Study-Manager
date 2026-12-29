import type { RevisionRating } from "@/lib/types/database";

export const DEFAULT_REVISION_INTERVALS = [1, 3, 7, 14, 30];

export interface RevisionScheduleState {
  intervalIndex: number;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
}

export interface RevisionScheduleResult extends RevisionScheduleState {
  nextReviewDate: string; // YYYY-MM-DD
}

/**
 * Adds days to a YYYY-MM-DD date string in UTC to avoid DST shifts.
 */
export function addDaysToDateString(baseDate: string, days: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const delta = Number.isFinite(days) ? Math.round(days) : 0;
  dt.setUTCDate(dt.getUTCDate() + delta);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Calculates the next spaced-repetition interval using user-configured default intervals
 * combined with an adaptive SM-2-inspired ease factor.
 */
export function computeNextRevision(
  current: RevisionScheduleState,
  rating: RevisionRating,
  configuredIntervals: number[] = DEFAULT_REVISION_INTERVALS,
  todayISO: string = new Date().toISOString().slice(0, 10)
): RevisionScheduleResult {
  const intervals =
    configuredIntervals.length > 0
      ? [...configuredIntervals].filter((n) => Number.isFinite(n) && n >= 1).sort((a, b) => a - b)
      : DEFAULT_REVISION_INTERVALS;

  let { intervalIndex, intervalDays, easeFactor, repetitions, lapses } = current;
  easeFactor = Number.isFinite(easeFactor) ? Math.min(4.0, Math.max(1.3, easeFactor)) : 2.5;

  if (rating === "again") {
    intervalIndex = 0;
    intervalDays = intervals[0] ?? 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    repetitions = 0;
    lapses += 1;
  } else if (rating === "hard") {
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
    if (intervalIndex < intervals.length) {
      intervalDays = Math.max(1, Math.round((intervals[intervalIndex] ?? intervalDays) * 0.8));
    } else {
      intervalDays = Math.min(365, Math.max(1, Math.round(intervalDays * 1.2)));
    }
    repetitions += 1;
  } else if (rating === "good") {
    const nextIdx = intervalIndex + 1;
    if (nextIdx < intervals.length) {
      intervalIndex = nextIdx;
      intervalDays = intervals[nextIdx];
    } else {
      intervalIndex = intervals.length;
      intervalDays = Math.min(365, Math.max(intervalDays + 1, Math.round(intervalDays * easeFactor)));
    }
    repetitions += 1;
  } else {
    // easy
    easeFactor = Math.min(4.0, Number((easeFactor + 0.15).toFixed(2)));
    const nextIdx = intervalIndex + 2;
    if (nextIdx < intervals.length) {
      intervalIndex = nextIdx;
      intervalDays = intervals[nextIdx];
    } else {
      intervalIndex = intervals.length;
      intervalDays = Math.min(365, Math.max(intervalDays + 3, Math.round(intervalDays * easeFactor * 1.3)));
    }
    repetitions += 1;
  }

  return {
    intervalIndex,
    intervalDays: Math.min(365, Math.max(1, Math.round(intervalDays))),
    easeFactor,
    repetitions,
    lapses,
    nextReviewDate: addDaysToDateString(todayISO, intervalDays),
  };
}
