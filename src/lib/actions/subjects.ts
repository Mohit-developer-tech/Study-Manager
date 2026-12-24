"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";
import { moduleSchema, subjectSchema, topicSchema } from "@/lib/validations/schemas";
import { slugify } from "@/lib/utils";
import { addDaysToDateString } from "@/lib/algorithms/spaced-repetition";
import { syncUserAchievements, type ActionResult } from "./core";
import type { TopicStatus } from "@/lib/types/database";

export async function createSubjectAction(raw: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  const parsed = subjectSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid subject." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const baseSlug = slugify(parsed.data.name);
  const { data: existing } = await supabase
    .from("subjects")
    .select("slug")
    .eq("user_id", user.id)
    .like("slug", `${baseSlug}%`);
  const used = new Set((existing ?? []).map((r) => r.slug));
  let slug = baseSlug;
  let counter = 2;
  while (used.has(slug)) {
    slug = `${baseSlug}-${counter++}`;
  }

  const { count } = await supabase
    .from("subjects")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);

  const { data, error } = await supabase
    .from("subjects")
    .insert({
      user_id: user.id,
      ...parsed.data,
      slug,
      sort_order: (count ?? 0) + 1,
    })
    .select("id, slug")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/roadmaps");
  return { ok: true, data };
}

export async function updateSubjectAction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = subjectSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { error } = await supabase
    .from("subjects")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteSubjectAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("subjects").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/roadmaps");
  return { ok: true };
}

export async function createModuleAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = moduleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid module." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { count } = await supabase
    .from("modules")
    .select("*", { count: "exact", head: true })
    .eq("subject_id", parsed.data.subject_id)
    .eq("user_id", user.id);

  const { data, error } = await supabase
    .from("modules")
    .insert({ user_id: user.id, ...parsed.data, sort_order: (count ?? 0) + 1 })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/roadmaps");
  return { ok: true, data };
}

export async function updateModuleAction(id: string, title: string, description = ""): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  if (!title.trim()) return { ok: false, error: "Title is required." };

  const { error } = await supabase
    .from("modules")
    .update({ title: title.trim(), description: description.trim() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/roadmaps");
  return { ok: true };
}

export async function deleteModuleAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("modules").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/roadmaps");
  return { ok: true };
}

async function scheduleInitialRevisionIfNeeded(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAdmin>>["supabase"]>,
  userId: string,
  topicId: string,
  subjectId: string,
  autoRevision: boolean
) {
  if (!autoRevision) return;
  const { data: settings } = await supabase
    .from("user_settings")
    .select("revision_intervals")
    .eq("user_id", userId)
    .maybeSingle();

  const firstInterval = settings?.revision_intervals?.[0] ?? 1;
  const today = new Date().toISOString().slice(0, 10);
  const nextDate = addDaysToDateString(today, firstInterval);

  await supabase.from("revision_items").upsert(
    {
      user_id: userId,
      subject_id: subjectId,
      topic_id: topicId,
      interval_index: 0,
      interval_days: firstInterval,
      next_review_date: nextDate,
      is_active: true,
    },
    { onConflict: "user_id,topic_id", ignoreDuplicates: true }
  );
}

export async function createTopicAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = topicSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid topic." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { count } = await supabase
    .from("topics")
    .select("*", { count: "exact", head: true })
    .eq("subject_id", parsed.data.subject_id)
    .eq("user_id", user.id);

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("topics")
    .insert({
      user_id: user.id,
      ...parsed.data,
      module_id: parsed.data.module_id || null,
      completed_at: parsed.data.status === "completed" ? now : null,
      sort_order: (count ?? 0) + 1,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  if (parsed.data.status === "completed") {
    await scheduleInitialRevisionIfNeeded(
      supabase,
      user.id,
      data.id,
      parsed.data.subject_id,
      parsed.data.auto_revision
    );
    await syncUserAchievements();
  }

  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/roadmaps");
  revalidatePath("/revision");
  return { ok: true, data };
}

export async function updateTopicAction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = topicSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid topic." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data: existing } = await supabase
    .from("topics")
    .select("subject_id, status, auto_revision")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (!existing) return { ok: false, error: "Topic not found." };

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "completed" && existing.status !== "completed") {
    updates.completed_at = new Date().toISOString();
    updates.last_studied_at = new Date().toISOString();
  } else if (parsed.data.status && parsed.data.status !== "completed") {
    updates.completed_at = null;
  }

  const { error } = await supabase.from("topics").update(updates).eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  if (parsed.data.status === "completed" && existing.status !== "completed") {
    await scheduleInitialRevisionIfNeeded(
      supabase,
      user.id,
      id,
      existing.subject_id,
      parsed.data.auto_revision ?? existing.auto_revision
    );
    await syncUserAchievements();
  }

  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/roadmaps");
  revalidatePath("/revision");
  return { ok: true };
}

export async function updateTopicStatusAction(id: string, status: TopicStatus): Promise<ActionResult> {
  return updateTopicAction(id, { status });
}

export async function deleteTopicAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("topics").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/subjects");
  revalidatePath("/dashboard");
  revalidatePath("/roadmaps");
  revalidatePath("/revision");
  return { ok: true };
}

export async function reorderTopicsAction(orderedIds: string[]): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const updates = orderedIds.map((id, index) =>
    supabase.from("topics").update({ sort_order: index + 1 }).eq("id", id).eq("user_id", user.id)
  );
  await Promise.all(updates);
  revalidatePath("/subjects");
  revalidatePath("/roadmaps");
  return { ok: true };
}
