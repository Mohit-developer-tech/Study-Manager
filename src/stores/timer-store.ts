import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TimerMode = "pomodoro" | "deep_work" | "custom";
export type TimerPhase = "focus" | "break";

interface TimerState {
  mode: TimerMode;
  phase: TimerPhase;
  focusMinutes: number;
  breakMinutes: number;
  selectedSubjectId: string | null;
  selectedTopicId: string | null;
  selectedTaskId: string | null;
  sessionNote: string;

  // Timestamp-based tracking (never counts paused time)
  status: "idle" | "running" | "paused" | "completed";
  plannedSeconds: number;
  remainingSecondsAtPause: number;
  activeStartedAtMs: number | null; // timestamp when current running segment began
  sessionStartedAtIso: string | null; // timestamp when the whole focus session began
  accumulatedFocusSeconds: number; // total actual focus seconds elapsed before current running segment

  setMode: (mode: TimerMode) => void;
  setCustomDurations: (focusMin: number, breakMin: number) => void;
  setSelection: (sel: { subjectId?: string | null; topicId?: string | null; taskId?: string | null }) => void;
  setSessionNote: (note: string) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  markCompleted: () => void;
  switchPhase: (phase: TimerPhase) => void;
  getRemainingSeconds: () => number;
  getElapsedFocusSeconds: () => number;
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: "pomodoro",
      phase: "focus",
      focusMinutes: 25,
      breakMinutes: 5,
      selectedSubjectId: null,
      selectedTopicId: null,
      selectedTaskId: null,
      sessionNote: "",

      status: "idle",
      plannedSeconds: 25 * 60,
      remainingSecondsAtPause: 25 * 60,
      activeStartedAtMs: null,
      sessionStartedAtIso: null,
      accumulatedFocusSeconds: 0,

      setMode: (mode) => {
        const focusMinutes = mode === "pomodoro" ? 25 : mode === "deep_work" ? 50 : get().focusMinutes;
        const breakMinutes = mode === "pomodoro" ? 5 : mode === "deep_work" ? 10 : get().breakMinutes;
        const plannedSeconds = (get().phase === "focus" ? focusMinutes : breakMinutes) * 60;
        set({
          mode,
          focusMinutes,
          breakMinutes,
          status: "idle",
          plannedSeconds,
          remainingSecondsAtPause: plannedSeconds,
          activeStartedAtMs: null,
          sessionStartedAtIso: null,
          accumulatedFocusSeconds: 0,
        });
      },

      setCustomDurations: (focusMin, breakMin) => {
        const safeFocus = Math.max(1, Math.min(180, Math.round(focusMin)));
        const safeBreak = Math.max(1, Math.min(60, Math.round(breakMin)));
        const plannedSeconds = (get().phase === "focus" ? safeFocus : safeBreak) * 60;
        set({
          mode: "custom",
          focusMinutes: safeFocus,
          breakMinutes: safeBreak,
          status: "idle",
          plannedSeconds,
          remainingSecondsAtPause: plannedSeconds,
          activeStartedAtMs: null,
          sessionStartedAtIso: null,
          accumulatedFocusSeconds: 0,
        });
      },

      setSelection: (sel) => {
        set((state) => ({
          selectedSubjectId: sel.subjectId !== undefined ? sel.subjectId : state.selectedSubjectId,
          selectedTopicId: sel.topicId !== undefined ? sel.topicId : state.selectedTopicId,
          selectedTaskId: sel.taskId !== undefined ? sel.taskId : state.selectedTaskId,
        }));
      },

      setSessionNote: (sessionNote) => set({ sessionNote }),

      start: () => {
        const now = Date.now();
        const state = get();
        const duration = (state.phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60;
        set({
          status: "running",
          plannedSeconds: duration,
          remainingSecondsAtPause: duration,
          activeStartedAtMs: now,
          sessionStartedAtIso: new Date(now).toISOString(),
          accumulatedFocusSeconds: 0,
        });
      },

      pause: () => {
        const state = get();
        if (state.status !== "running" || !state.activeStartedAtMs) return;
        const deltaSec = Math.max(0, Math.floor((Date.now() - state.activeStartedAtMs) / 1000));
        const nextRemaining = Math.max(0, state.remainingSecondsAtPause - deltaSec);
        const nextAccum =
          state.phase === "focus"
            ? state.accumulatedFocusSeconds + deltaSec
            : state.accumulatedFocusSeconds;
        set({
          status: "paused",
          remainingSecondsAtPause: nextRemaining,
          activeStartedAtMs: null,
          accumulatedFocusSeconds: nextAccum,
        });
      },

      resume: () => {
        const state = get();
        if (state.status !== "paused") return;
        set({
          status: "running",
          activeStartedAtMs: Date.now(),
        });
      },

      reset: () => {
        const state = get();
        const duration = (state.phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60;
        set({
          status: "idle",
          plannedSeconds: duration,
          remainingSecondsAtPause: duration,
          activeStartedAtMs: null,
          sessionStartedAtIso: null,
          accumulatedFocusSeconds: 0,
        });
      },

      markCompleted: () => {
        const state = get();
        const extraSec =
          state.status === "running" && state.activeStartedAtMs
            ? Math.max(0, Math.floor((Date.now() - state.activeStartedAtMs) / 1000))
            : 0;
        const totalFocus =
          state.phase === "focus"
            ? Math.min(state.plannedSeconds, state.accumulatedFocusSeconds + extraSec)
            : state.accumulatedFocusSeconds;
        set({
          status: "completed",
          remainingSecondsAtPause: 0,
          activeStartedAtMs: null,
          accumulatedFocusSeconds: totalFocus,
        });
      },

      switchPhase: (phase) => {
        const state = get();
        const duration = (phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60;
        set({
          phase,
          status: "idle",
          plannedSeconds: duration,
          remainingSecondsAtPause: duration,
          activeStartedAtMs: null,
          sessionStartedAtIso: null,
          accumulatedFocusSeconds: 0,
        });
      },

      getRemainingSeconds: () => {
        const state = get();
        if (state.status === "running" && state.activeStartedAtMs) {
          const elapsed = Math.max(0, Math.floor((Date.now() - state.activeStartedAtMs) / 1000));
          return Math.max(0, state.remainingSecondsAtPause - elapsed);
        }
        return Math.max(0, state.remainingSecondsAtPause);
      },

      getElapsedFocusSeconds: () => {
        const state = get();
        if (state.phase !== "focus") return 0;
        if (state.status === "running" && state.activeStartedAtMs) {
          const elapsed = Math.max(0, Math.floor((Date.now() - state.activeStartedAtMs) / 1000));
          return Math.min(state.plannedSeconds, state.accumulatedFocusSeconds + elapsed);
        }
        return Math.min(state.plannedSeconds, state.accumulatedFocusSeconds);
      },
    }),
    {
      name: "studyos-active-timer-v1",
    }
  )
);
