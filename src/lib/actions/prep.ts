"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import {
  dsaProblemSchema,
  examSchema,
  mistakeSchema,
  mockTestSchema,
} from "@/lib/validations/schemas";
import { normalizeSafeUrl } from "@/lib/security/guards";
import { computeAccuracy } from "@/lib/algorithms/analytics";
import { syncUserAchievements, type ActionResult } from "./core";
import type { DSAProblem, DSAStatus, MistakeStatus } from "@/lib/types/database";

// --- DSA Tracker ---

export async function createDSAProblemAction(
  raw: unknown
): Promise<ActionResult<{ id: string; problem?: DSAProblem }>> {
  const parsed = dsaProblemSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid problem." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("dsa_problems")
    .insert({
      user_id: user.id,
      ...parsed.data,
      url: normalizeSafeUrl(parsed.data.url),
      solved_date: parsed.data.status === "solved" ? parsed.data.solved_date || today : parsed.data.solved_date || null,
      revision_date: parsed.data.revision_date || null,
    })
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  if (parsed.data.status === "solved") {
    after(async () => {
      await syncUserAchievements({ supabase, user }).catch(() => {});
    });
  }
  revalidatePath("/dsa");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { ok: true, data: { id: data.id, problem: data as DSAProblem } };
}

export async function updateDSAProblemAction(
  id: string,
  raw: unknown
): Promise<ActionResult<{ problem?: DSAProblem }>> {
  const parsed = dsaProblemSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid problem." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.url !== undefined) updates.url = normalizeSafeUrl(parsed.data.url);
  if (parsed.data.status === "solved" && !parsed.data.solved_date) {
    updates.solved_date = new Date().toISOString().slice(0, 10);
  }

  const { data, error } = await supabase
    .from("dsa_problems")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();
  if (error) return { ok: false, error: error.message };
  if (parsed.data.status === "solved") {
    after(async () => {
      await syncUserAchievements({ supabase, user }).catch(() => {});
    });
  }
  revalidatePath("/dsa");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { ok: true, data: { problem: data as DSAProblem } };
}

export async function updateDSAStatusAction(
  id: string,
  status: DSAStatus
): Promise<ActionResult<{ problem?: DSAProblem }>> {
  return updateDSAProblemAction(id, { status });
}

export async function deleteDSAProblemAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("dsa_problems").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dsa");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function bulkImportDSAProblemsAction(
  rows: Record<string, unknown>[]
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const valid: Record<string, unknown>[] = [];
  let skipped = 0;

  for (const row of rows.slice(0, 500)) {
    const parsed = dsaProblemSchema.safeParse(row);
    if (!parsed.success) {
      skipped++;
      continue;
    }
    valid.push({
      user_id: user.id,
      ...parsed.data,
      url: normalizeSafeUrl(parsed.data.url),
      solved_date:
        parsed.data.status === "solved"
          ? parsed.data.solved_date || new Date().toISOString().slice(0, 10)
          : null,
    });
  }

  if (valid.length > 0) {
    const { error } = await supabase.from("dsa_problems").insert(valid);
    if (error) return { ok: false, error: error.message };
  }
  after(async () => {
    await syncUserAchievements({ supabase, user }).catch(() => {});
  });
  revalidatePath("/dsa");
  revalidatePath("/analytics");
  return { ok: true, data: { imported: valid.length, skipped } };
}

// --- Exams ---

export async function createExamAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = examSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid exam." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("exams")
    .insert({
      user_id: user.id,
      ...parsed.data,
      exam_date: parsed.data.exam_date || null,
      target_score: parsed.data.target_score ?? null,
      max_score: parsed.data.max_score ?? null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

export async function updateExamAction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = examSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid exam." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("exams").update(parsed.data).eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/exams");
  revalidatePath(`/exams/${id}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteExamAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("exams").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/exams");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function addExamSubjectAction(input: {
  exam_id: string;
  subject_id?: string | null;
  topic_name: string;
  weightage_percent: number;
  completion_percent: number;
  pyq_done?: number;
  pyq_total?: number;
  priority?: "low" | "medium" | "high" | "critical";
}): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  if (!input.topic_name.trim()) return { ok: false, error: "Topic name is required." };

  const { error } = await supabase.from("exam_subjects").insert({
    user_id: user.id,
    exam_id: input.exam_id,
    subject_id: input.subject_id || null,
    topic_name: input.topic_name.trim(),
    weightage_percent: Math.min(100, Math.max(0, Number(input.weightage_percent) || 0)),
    completion_percent: Math.min(100, Math.max(0, Number(input.completion_percent) || 0)),
    pyq_done: Math.max(0, Math.round(Number(input.pyq_done) || 0)),
    pyq_total: Math.max(0, Math.round(Number(input.pyq_total) || 0)),
    priority: input.priority || "medium",
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/exams/${input.exam_id}`);
  revalidatePath("/exams");
  return { ok: true };
}

export async function updateExamSubjectAction(
  id: string,
  examId: string,
  updates: { completion_percent?: number; weightage_percent?: number; pyq_done?: number; pyq_total?: number }
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("exam_subjects")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/exams/${examId}`);
  return { ok: true };
}

export async function deleteExamSubjectAction(id: string, examId: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("exam_subjects").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/exams/${examId}`);
  return { ok: true };
}

// --- Mock Tests & Mistakes ---

export async function createMockTestAction(
  raw: unknown,
  sections?: {
    section_name: string;
    subject_id?: string | null;
    max_marks: number;
    obtained_marks: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
  }[]
): Promise<ActionResult<{ id: string }>> {
  const parsed = mockTestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid mock test." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const accuracy = computeAccuracy(parsed.data.correct_count, parsed.data.incorrect_count);

  const { data, error } = await supabase
    .from("mock_tests")
    .insert({
      user_id: user.id,
      ...parsed.data,
      exam_id: parsed.data.exam_id || null,
      accuracy_percent: accuracy,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };

  if (sections && sections.length > 0) {
    await supabase.from("mock_test_results").insert(
      sections
        .filter((s) => s.section_name.trim() && s.max_marks > 0)
        .map((s) => ({
          user_id: user.id,
          mock_test_id: data.id,
          subject_id: s.subject_id || null,
          section_name: s.section_name.trim(),
          max_marks: s.max_marks,
          obtained_marks: s.obtained_marks,
          correct_count: s.correct_count,
          incorrect_count: s.incorrect_count,
          unattempted_count: s.unattempted_count,
        }))
    );
  }

  await syncUserAchievements();
  revalidatePath("/mock-tests");
  revalidatePath("/exams");
  revalidatePath("/analytics");
  return { ok: true, data };
}

export async function deleteMockTestAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("mock_tests").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mock-tests");
  revalidatePath("/exams");
  revalidatePath("/analytics");
  return { ok: true };
}

export async function createMistakeAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = mistakeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid mistake entry." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("mistakes")
    .insert({
      user_id: user.id,
      ...parsed.data,
      exam_id: parsed.data.exam_id || null,
      mock_test_id: parsed.data.mock_test_id || null,
      subject_id: parsed.data.subject_id || null,
      next_review_date: parsed.data.next_review_date || null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mock-tests");
  revalidatePath("/exams");
  return { ok: true, data };
}

export async function updateMistakeStatusAction(id: string, status: MistakeStatus): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("mistakes").update({ status }).eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mock-tests");
  revalidatePath("/exams");
  return { ok: true };
}

export async function deleteMistakeAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("mistakes").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/mock-tests");
  revalidatePath("/exams");
  return { ok: true };
}
