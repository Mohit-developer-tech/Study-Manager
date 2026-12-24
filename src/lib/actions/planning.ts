"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";
import { scheduleSchema, studySessionSchema, taskSchema } from "@/lib/validations/schemas";
import {
  generateSmartDailySchedule,
  hasTimeOverlap,
  timeToMinutes,
} from "@/lib/algorithms/smart-planner";
import { addDaysToDateString } from "@/lib/algorithms/spaced-repetition";
import { syncUserAchievements, type ActionResult } from "./core";
import type { ScheduleStatus, TaskStatus } from "@/lib/types/database";

// --- Tasks ---

export async function createTaskAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = taskSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      ...parsed.data,
      subject_id: parsed.data.subject_id || null,
      topic_id: parsed.data.topic_id || null,
      due_date: parsed.data.due_date || null,
      recurrence_rule: parsed.data.recurrence_rule || null,
      completed_at: parsed.data.status === "done" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true, data };
}

export async function updateTaskAction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = taskSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "done") {
    updates.completed_at = new Date().toISOString();
  } else if (parsed.data.status) {
    updates.completed_at = null;
  }

  const { error } = await supabase.from("tasks").update(updates).eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true };
}

export async function updateTaskStatusAction(id: string, status: TaskStatus): Promise<ActionResult> {
  return updateTaskAction(id, { status });
}

export async function deleteTaskAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("tasks").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true };
}

export async function rescheduleOverdueTasksAction(targetDate: string): Promise<ActionResult<{ moved: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const today = new Date().toISOString().slice(0, 10);

  const { data: overdue } = await supabase
    .from("tasks")
    .select("id")
    .eq("user_id", user.id)
    .neq("status", "done")
    .lt("due_date", today);

  if (!overdue || overdue.length === 0) return { ok: true, data: { moved: 0 } };

  const { error } = await supabase
    .from("tasks")
    .update({ due_date: targetDate })
    .eq("user_id", user.id)
    .neq("status", "done")
    .lt("due_date", today);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return { ok: true, data: { moved: overdue.length } };
}

// --- Study Schedules ---

export async function createScheduleAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = scheduleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid schedule." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const start = parsed.data.start_time.slice(0, 5);
  const end = parsed.data.end_time.slice(0, 5);
  const duration = timeToMinutes(end) - timeToMinutes(start);
  if (duration <= 0) return { ok: false, error: "End time must be after start time." };

  // Prevent overlapping study sessions on the same day
  const { data: existing } = await supabase
    .from("study_schedules")
    .select("id, title, start_time, end_time")
    .eq("user_id", user.id)
    .eq("scheduled_date", parsed.data.scheduled_date)
    .neq("status", "skipped");

  const conflict = (existing ?? []).find((s) =>
    hasTimeOverlap(start, end, s.start_time, s.end_time)
  );
  if (conflict) {
    return {
      ok: false,
      error: `Time overlaps with "${conflict.title}" (${conflict.start_time.slice(0, 5)}–${conflict.end_time.slice(0, 5)}).`,
    };
  }

  const { data, error } = await supabase
    .from("study_schedules")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      subject_id: parsed.data.subject_id || null,
      topic_id: parsed.data.topic_id || null,
      task_id: parsed.data.task_id || null,
      scheduled_date: parsed.data.scheduled_date,
      start_time: start,
      end_time: end,
      duration_minutes: duration,
      status: parsed.data.status,
      is_recurring: parsed.data.is_recurring,
      recurrence_rule: parsed.data.recurrence_rule || null,
      notes: parsed.data.notes,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/planner");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

export async function updateScheduleStatusAction(id: string, status: ScheduleStatus): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("study_schedules")
    .update({ status })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/planner");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function moveScheduleDateAction(id: string, newDate: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data: current } = await supabase
    .from("study_schedules")
    .select("start_time, end_time")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (!current) return { ok: false, error: "Session not found." };

  const { data: targetDay } = await supabase
    .from("study_schedules")
    .select("id, title, start_time, end_time")
    .eq("user_id", user.id)
    .eq("scheduled_date", newDate)
    .neq("id", id)
    .neq("status", "skipped");

  const conflict = (targetDay ?? []).find((s) =>
    hasTimeOverlap(current.start_time, current.end_time, s.start_time, s.end_time)
  );
  if (conflict) {
    return { ok: false, error: `Cannot move: overlaps with "${conflict.title}".` };
  }

  const { error } = await supabase
    .from("study_schedules")
    .update({ scheduled_date: newDate })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/planner");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteScheduleAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("study_schedules")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/planner");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function generateSmartScheduleAction(targetDate: string): Promise<ActionResult<{ created: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const [
    { data: settings },
    { data: subjects },
    { data: topics },
    { data: revisions },
    { data: exams },
    { data: existing },
  ] = await Promise.all([
    supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false),
    supabase.from("topics").select("*").eq("user_id", user.id),
    supabase.from("revision_items").select("*").eq("user_id", user.id).eq("is_active", true),
    supabase.from("exams").select("*").eq("user_id", user.id).eq("is_active", true),
    supabase.from("study_schedules").select("scheduled_date, start_time, end_time").eq("user_id", user.id).eq("scheduled_date", targetDate).neq("status", "skipped"),
  ]);

  const slots = generateSmartDailySchedule({
    date: targetDate,
    availableMinutes: settings?.daily_study_target_minutes ?? 240,
    preferredStartHour: settings?.preferred_start_hour ?? 7,
    preferredEndHour: settings?.preferred_end_hour ?? 22,
    maxContinuousMinutes: settings?.max_continuous_study_minutes ?? 60,
    restDays: settings?.rest_days ?? [],
    subjects: subjects ?? [],
    topics: topics ?? [],
    revisions: revisions ?? [],
    exams: exams ?? [],
    existingSlots: existing ?? [],
  });

  if (slots.length === 0) {
    return {
      ok: true,
      data: { created: 0 },
    };
  }

  const { error } = await supabase.from("study_schedules").insert(
    slots.map((s) => ({
      user_id: user.id,
      ...s,
      status: "planned",
      is_auto_generated: true,
    }))
  );
  if (error) return { ok: false, error: error.message };

  revalidatePath("/planner");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  return { ok: true, data: { created: slots.length } };
}

export async function generateWeeklySmartScheduleAction(startDate: string): Promise<ActionResult<{ created: number }>> {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDaysToDateString(startDate, i);
    const res = await generateSmartScheduleAction(day);
    if (res.ok && res.data) total += res.data.created;
  }
  return { ok: true, data: { created: total } };
}

// --- Study Sessions (Focus / Pomodoro) ---

export async function recordStudySessionAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = studySessionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid session." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("study_sessions")
    .insert({
      user_id: user.id,
      ...parsed.data,
      subject_id: parsed.data.subject_id || null,
      topic_id: parsed.data.topic_id || null,
      task_id: parsed.data.task_id || null,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  const addedMinutes = Math.max(1, Math.round(parsed.data.duration_seconds / 60));

  // Update topic actual study time if linked
  if (parsed.data.topic_id) {
    const { data: topic } = await supabase
      .from("topics")
      .select("actual_minutes")
      .eq("id", parsed.data.topic_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (topic) {
      await supabase
        .from("topics")
        .update({
          actual_minutes: (topic.actual_minutes || 0) + addedMinutes,
          last_studied_at: new Date().toISOString(),
        })
        .eq("id", parsed.data.topic_id)
        .eq("user_id", user.id);
    }
  }

  // Update task actual study time if linked
  if (parsed.data.task_id) {
    const { data: task } = await supabase
      .from("tasks")
      .select("actual_minutes")
      .eq("id", parsed.data.task_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (task) {
      await supabase
        .from("tasks")
        .update({ actual_minutes: (task.actual_minutes || 0) + addedMinutes })
        .eq("id", parsed.data.task_id)
        .eq("user_id", user.id);
    }
  }

  await syncUserAchievements();
  revalidatePath("/focus");
  revalidatePath("/pomodoro");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/achievements");
  return { ok: true, data };
}

export async function createGoalAction(input: {
  title: string;
  goal_type: "daily" | "weekly" | "monthly" | "custom";
  target_value: number;
  unit: "minutes" | "hours" | "topics" | "problems" | "tasks" | "revisions";
  subject_id?: string | null;
  end_date?: string | null;
}): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  if (!input.title.trim() || input.target_value <= 0) {
    return { ok: false, error: "Provide a title and positive target." };
  }
  const { error } = await supabase.from("study_goals").insert({
    user_id: user.id,
    title: input.title.trim(),
    goal_type: input.goal_type,
    target_value: input.target_value,
    unit: input.unit,
    subject_id: input.subject_id || null,
    end_date: input.end_date || null,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return { ok: true };
}
