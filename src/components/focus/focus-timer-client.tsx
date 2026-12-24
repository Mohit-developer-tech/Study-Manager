"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Volume2,
  VolumeX,
  Bell,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/common";
import { useTimerStore, type TimerMode } from "@/stores/timer-store";
import { recordStudySessionAction } from "@/lib/actions/planning";
import { formatDurationSeconds, formatMinutes, toISODate } from "@/lib/utils";
import type { StudySession, Subject, Task, Topic } from "@/lib/types/database";

type AmbientType = "none" | "brown-noise" | "white-noise" | "soft-drone";

export function FocusTimerClient({
  subjects,
  topics,
  tasks,
  recentSessions,
  defaultSubjectId,
  defaultTopicId,
}: {
  subjects: Subject[];
  topics: Topic[];
  tasks: Task[];
  recentSessions: StudySession[];
  defaultSubjectId?: string | null;
  defaultTopicId?: string | null;
}) {
  const router = useRouter();
  const store = useTimerStore();
  const [tick, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [ambient, setAmbient] = useState<AmbientType>("none");
  const [saving, setSaving] = useState(false);
  const [customFocusInput, setCustomFocusInput] = useState(store.focusMinutes);
  const [customBreakInput, setCustomBreakInput] = useState(store.breakMinutes);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const completedFiredRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    if (defaultSubjectId && !store.selectedSubjectId) {
      store.setSelection({ subjectId: defaultSubjectId });
    }
    if (defaultTopicId && !store.selectedTopicId) {
      store.setSelection({ topicId: defaultTopicId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tick every 500ms purely to re-render timestamp delta accurately
  useEffect(() => {
    if (store.status !== "running") return;
    completedFiredRef.current = false;
    const id = setInterval(() => {
      const rem = store.getRemainingSeconds();
      setTick((t) => t + 1);
      if (rem <= 0 && !completedFiredRef.current) {
        completedFiredRef.current = true;
        store.markCompleted();
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification(
            store.phase === "focus" ? "StudyOS: Focus session complete!" : "StudyOS: Break is over!"
          );
        }
        toast.success(
          store.phase === "focus"
            ? "Focus session complete! Save it to log your study time."
            : "Break complete! Ready for the next focus block."
        );
      }
    }, 500);
    return () => clearInterval(id);
  }, [store.status, store]);

  // Web Audio API ambient sound generator (no external copyrighted MP3 dependencies)
  useEffect(() => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (ambient === "none" || store.status !== "running") return;

    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = 0.04;
      gain.connect(ctx.destination);

      if (ambient === "soft-drone") {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = 174;
        osc.connect(gain);
        osc.start();
      } else {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          if (ambient === "brown-noise") {
            data[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = data[i];
            data[i] *= 3.0;
          } else {
            data[i] = white;
          }
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain);
        source.start();
      }
      audioCtxRef.current = ctx;
    } catch {
      // Browser blocked autoplay
    }

    return () => {
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, [ambient, store.status]);

  const remaining = mounted ? store.getRemainingSeconds() : store.focusMinutes * 60;
  const elapsedFocus = mounted ? store.getElapsedFocusSeconds() : 0;
  void tick;

  const progress =
    store.plannedSeconds > 0
      ? Math.min(1, Math.max(0, 1 - remaining / store.plannedSeconds))
      : 0;

  const radius = 122;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress);

  const selectedSubject = subjects.find((s) => s.id === store.selectedSubjectId);
  const subjectTopics = useMemo(
    () => topics.filter((t) => !store.selectedSubjectId || t.subject_id === store.selectedSubjectId),
    [topics, store.selectedSubjectId]
  );

  const handleSaveSession = async () => {
    const durationSec = Math.max(0, elapsedFocus);
    if (durationSec < 10) {
      toast.error("Study for at least 10 seconds before logging a session.");
      return;
    }
    setSaving(true);
    const res = await recordStudySessionAction({
      subject_id: store.selectedSubjectId || null,
      topic_id: store.selectedTopicId || null,
      task_id: store.selectedTaskId || null,
      mode: store.mode,
      duration_seconds: durationSec,
      planned_seconds: store.plannedSeconds,
      started_at: store.sessionStartedAtIso || new Date(Date.now() - durationSec * 1000).toISOString(),
      ended_at: new Date().toISOString(),
      session_date: toISODate(),
      notes: store.sessionNote,
      completed: true,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to record session.");
      return;
    }
    toast.success(`Logged ${formatDurationSeconds(durationSec)} of focused study!`);
    store.setSessionNote("");
    store.reset();
    router.refresh();
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const requestNotifications = async () => {
    if ("Notification" in window) {
      const perm = await Notification.requestPermission();
      toast.info(perm === "granted" ? "Browser notifications enabled." : "Notifications blocked by browser.");
    }
  };

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  return (
    <div ref={containerRef} className="space-y-6 bg-background">
      <PageHeader
        title="Focus Mode & Pomodoro"
        description="Timestamp-accurate timer that survives refreshes and tab switches. Paused time is never counted as study time."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={requestNotifications}>
              <Bell className="h-3.5 w-3.5" /> Alerts
            </Button>
            <Button variant="outline" size="sm" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? "Exit" : "Fullscreen"}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Timer Card */}
        <Card className="lg:col-span-2">
          <CardContent className="p-6 sm:p-8 flex flex-col items-center space-y-6">
            {/* Phase + Mode selectors */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => store.switchPhase("focus")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    store.phase === "focus" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Focus
                </button>
                <button
                  type="button"
                  onClick={() => store.switchPhase("break")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    store.phase === "break" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  Break
                </button>
              </div>

              {(
                [
                  ["pomodoro", "25/5"],
                  ["deep_work", "50/10"],
                  ["custom", "Custom"],
                ] as [TimerMode, string][]
              ).map(([m, label]) => (
                <Button
                  key={m}
                  variant={store.mode === m ? "secondary" : "outline"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => store.setMode(m)}
                  disabled={store.status === "running"}
                >
                  {label}
                </Button>
              ))}
            </div>

            {store.mode === "custom" && store.status === "idle" && (
              <div className="flex items-end gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Focus (min)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={180}
                    className="h-8 w-20 text-xs"
                    value={customFocusInput}
                    onChange={(e) => setCustomFocusInput(Number(e.target.value))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Break (min)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    className="h-8 w-20 text-xs"
                    value={customBreakInput}
                    onChange={(e) => setCustomBreakInput(Number(e.target.value))}
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => store.setCustomDurations(customFocusInput, customBreakInput)}
                >
                  Apply
                </Button>
              </div>
            )}

            {/* Circular SVG Timer */}
            <div className="relative flex items-center justify-center w-[280px] h-[280px]">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 280 280">
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  stroke="hsl(var(--muted))"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  stroke={store.phase === "focus" ? (selectedSubject?.color || "#6366F1") : "#10B981"}
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute flex flex-col items-center text-center">
                <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
                  {store.status === "paused"
                    ? "Paused"
                    : store.status === "completed"
                    ? "Complete"
                    : store.phase === "focus"
                    ? selectedSubject?.name || "Focus Session"
                    : "Recovery Break"}
                </span>
                <span className="text-5xl font-semibold tracking-tight tabular-nums mt-1">
                  {formatDurationSeconds(remaining)}
                </span>
                {store.phase === "focus" && elapsedFocus > 0 && (
                  <span className="text-[11px] text-muted-foreground mt-2 tabular-nums">
                    Logged focus: {formatDurationSeconds(elapsedFocus)}
                  </span>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {store.status === "idle" && (
                <Button size="lg" onClick={() => store.start()} className="min-w-[140px]">
                  <Play className="h-4 w-4" /> Start
                </Button>
              )}
              {store.status === "running" && (
                <Button size="lg" variant="secondary" onClick={() => store.pause()} className="min-w-[140px]">
                  <Pause className="h-4 w-4" /> Pause
                </Button>
              )}
              {store.status === "paused" && (
                <Button size="lg" onClick={() => store.resume()} className="min-w-[140px]">
                  <Play className="h-4 w-4" /> Resume
                </Button>
              )}
              <Button variant="outline" size="lg" onClick={() => store.reset()}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              {store.phase === "focus" && elapsedFocus >= 10 && (
                <Button
                  size="lg"
                  variant="default"
                  onClick={handleSaveSession}
                  disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Save className="h-4 w-4" /> {saving ? "Saving..." : "Log Session"}
                </Button>
              )}
            </div>

            {/* Ambient Sound Selector */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/60 w-full justify-center flex-wrap">
              {ambient === "none" ? (
                <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-primary" />
              )}
              <span className="text-[11px] text-muted-foreground">Ambient:</span>
              {(
                [
                  ["none", "Off"],
                  ["brown-noise", "Brown Noise"],
                  ["white-noise", "White Noise"],
                  ["soft-drone", "Soft Tone"],
                ] as [AmbientType, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAmbient(key)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                    ambient === key
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Session Context & History */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Current Focus Target</CardTitle>
              <CardDescription>Link your session to update analytics automatically.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label>Subject</Label>
                <Select
                  value={store.selectedSubjectId ?? "none"}
                  onValueChange={(v) =>
                    store.setSelection({ subjectId: v === "none" ? null : v, topicId: null })
                  }
                >
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">General / Unassigned</SelectItem>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Topic</Label>
                <Select
                  value={store.selectedTopicId ?? "none"}
                  onValueChange={(v) => store.setSelection({ topicId: v === "none" ? null : v })}
                >
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {subjectTopics.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Task</Label>
                <Select
                  value={store.selectedTaskId ?? "none"}
                  onValueChange={(v) => store.setSelection({ taskId: v === "none" ? null : v })}
                >
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {tasks.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Session note</Label>
                <Input
                  className="h-8 text-xs"
                  value={store.sessionNote}
                  onChange={(e) => store.setSessionNote(e.target.value)}
                  placeholder="What are you working on?"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Recent Sessions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-64 overflow-y-auto">
              {recentSessions.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">
                  Complete your first session to start building streaks.
                </p>
              ) : (
                recentSessions.map((s) => {
                  const sub = s.subject_id ? subjectMap.get(s.subject_id) : null;
                  return (
                    <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{sub?.name || "General Study"}</div>
                        <div className="text-[10px] text-muted-foreground capitalize">
                          {s.session_date} • {s.mode.replace("_", " ")}
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums shrink-0 text-primary">
                        {formatMinutes(s.duration_seconds / 60)}
                      </span>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
