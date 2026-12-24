"use client";

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, StatCard } from "@/components/shared/common";
import { StudyHeatmap } from "@/components/dashboard/study-heatmap";
import { buildHeatmapDays, computeStreaks } from "@/lib/algorithms/analytics";
import { addDaysToDateString } from "@/lib/algorithms/spaced-repetition";
import { formatHoursDecimal, safePercent, toISODate } from "@/lib/utils";
import type {
  MockTest,
  RevisionHistory,
  StudySchedule,
  StudySession,
  Subject,
  Task,
  Topic,
} from "@/lib/types/database";

export function AnalyticsClient({
  subjects,
  topics,
  tasks,
  sessions,
  schedules,
  revisions,
  mockTests,
}: {
  subjects: Subject[];
  topics: Topic[];
  tasks: Task[];
  sessions: StudySession[];
  schedules: StudySchedule[];
  revisions: RevisionHistory[];
  mockTests: MockTest[];
}) {
  const [range, setRange] = useState<"1" | "7" | "30" | "90">("30");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const today = toISODate();
  const startDate = addDaysToDateString(today, -(Number(range) - 1));

  const filteredSessions = useMemo(
    () =>
      sessions.filter((s) => {
        if (s.session_date < startDate || s.session_date > today) return false;
        if (subjectFilter !== "all" && s.subject_id !== subjectFilter) return false;
        return true;
      }),
    [sessions, startDate, today, subjectFilter]
  );

  const filteredSchedules = useMemo(
    () =>
      schedules.filter((s) => {
        if (s.scheduled_date < startDate || s.scheduled_date > today) return false;
        if (subjectFilter !== "all" && s.subject_id !== subjectFilter) return false;
        return true;
      }),
    [schedules, startDate, today, subjectFilter]
  );

  const totalMinutes = Math.round(
    filteredSessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
  );
  const plannedMinutes = filteredSchedules.reduce((sum, s) => sum + s.duration_minutes, 0);

  const allMinutesByDate: Record<string, number> = {};
  for (const s of sessions) {
    if (subjectFilter !== "all" && s.subject_id !== subjectFilter) continue;
    allMinutesByDate[s.session_date] =
      (allMinutesByDate[s.session_date] ?? 0) + Math.round((s.duration_seconds || 0) / 60);
  }
  const streaks = computeStreaks(Object.keys(allMinutesByDate), today);
  const heatmapDays = buildHeatmapDays(allMinutesByDate, 140, today);

  // Daily trend (actual vs planned)
  const dailyTrend = useMemo(() => {
    const count = Math.min(Number(range), 30);
    const out = [];
    for (let i = count - 1; i >= 0; i--) {
      const date = addDaysToDateString(today, -i);
      const actual = Number(
        (
          filteredSessions
            .filter((s) => s.session_date === date)
            .reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 3600
        ).toFixed(2)
      );
      const planned = Number(
        (
          filteredSchedules
            .filter((s) => s.scheduled_date === date)
            .reduce((sum, s) => sum + s.duration_minutes, 0) / 60
        ).toFixed(2)
      );
      out.push({ date: date.slice(5), actual, planned });
    }
    return out;
  }, [range, today, filteredSessions, filteredSchedules]);

  // Subject distribution
  const subjectDist = useMemo(() => {
    return subjects
      .map((s) => ({
        name: s.name,
        color: s.color,
        hours: Number(
          (
            sessions
              .filter((x) => x.subject_id === s.id && x.session_date >= startDate)
              .reduce((sum, x) => sum + (x.duration_seconds || 0), 0) / 3600
          ).toFixed(2)
        ),
      }))
      .filter((d) => d.hours > 0)
      .sort((a, b) => b.hours - a.hours);
  }, [subjects, sessions, startDate]);

  const mostStudied = subjectDist[0]?.name ?? "—";
  const leastStudied =
    subjectDist.length > 1 ? subjectDist[subjectDist.length - 1]?.name ?? "—" : "—";

  const scopedTasks =
    subjectFilter === "all" ? tasks : tasks.filter((t) => t.subject_id === subjectFilter);
  const taskCompletionRate = safePercent(
    scopedTasks.filter((t) => t.status === "done").length,
    scopedTasks.length
  );

  const scopedTopics =
    subjectFilter === "all" ? topics : topics.filter((t) => t.subject_id === subjectFilter);
  const completedTopics = scopedTopics.filter((t) => t.status === "completed").length;

  const mockChart = [...mockTests]
    .reverse()
    .map((m) => ({
      date: m.test_date.slice(5),
      scorePct: Math.round((Number(m.obtained_marks) / Number(m.max_marks)) * 100),
      accuracy: Math.round(Number(m.accuracy_percent)),
    }));

  const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    borderColor: "hsl(var(--border))",
    borderRadius: 8,
    fontSize: 12,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Real-time insights computed strictly from your recorded study sessions, tasks, topics, revisions, and mock tests."
        actions={
          <>
            <Select value={range} onValueChange={(v) => setRange(v as "1" | "7" | "30" | "90")}>
              <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Today</SelectItem>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjects.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Actual Study Time" value={formatHoursDecimal(totalMinutes)} sublabel={`${filteredSessions.length} sessions logged`} accent="#6366F1" />
        <StatCard label="Planned Time" value={formatHoursDecimal(plannedMinutes)} sublabel="In selected range" accent="#3B82F6" />
        <StatCard label="Current / Best Streak" value={`${streaks.currentStreak}d / ${streaks.longestStreak}d`} sublabel={`${streaks.totalActiveDays} total active days`} accent="#F97316" />
        <StatCard label="Task Completion" value={`${taskCompletionRate}%`} sublabel={`${completedTopics}/${scopedTopics.length} topics done`} accent="#10B981" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Most Studied" value={mostStudied} accent="#A855F7" />
        <StatCard label="Least Studied" value={leastStudied} accent="#F59E0B" />
        <StatCard label="Revisions Completed" value={revisions.length} accent="#06B6D4" />
        <StatCard label="Mock Tests Logged" value={mockTests.length} accent="#10B981" />
      </div>

      {/* Planned vs Actual Study Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Study Hours: Actual vs Planned</CardTitle>
            <CardDescription>Daily hours logged compared with scheduled blocks.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="planned" name="Planned (h)" stroke="#94A3B8" fill="#94A3B8" fillOpacity={0.12} />
                <Area type="monotone" dataKey="actual" name="Actual (h)" stroke="#6366F1" fill="#6366F1" fillOpacity={0.28} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subject Time Distribution</CardTitle>
            <CardDescription>Hours logged per domain.</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {subjectDist.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground text-center">
                Log a focus session linked to a subject to populate this chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={subjectDist} dataKey="hours" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3}>
                    {subjectDist.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bar chart + Mock trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Hours by Subject</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {subjectDist.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                No subject-linked sessions in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectDist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="hours" name="Hours" radius={[6, 6, 0, 0]}>
                    {subjectDist.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mock Test Performance</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {mockChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Record mock tests in Exam Center to see score trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mockChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="scorePct" name="Score %" stroke="#06B6D4" strokeWidth={2} />
                  <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#10B981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Consistency Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>Study Consistency Heatmap</CardTitle>
          <CardDescription>Daily activity intensity over the last 20 weeks.</CardDescription>
        </CardHeader>
        <CardContent>
          <StudyHeatmap days={heatmapDays} showControls={false} />
        </CardContent>
      </Card>
    </div>
  );
}
