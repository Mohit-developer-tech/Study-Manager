import { getAuthenticatedUser } from "@/lib/supabase/server";
import { safePercent } from "@/lib/utils";
import { SubjectsClient } from "@/components/subjects/subjects-client";
import type { SubjectSummary } from "@/lib/types/database";

export default async function SubjectsPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: subjects }, { data: topics }, tasksRes, sessionsRes] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", ownerId)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase.from("topics").select("subject_id, status, last_studied_at").eq("user_id", ownerId),
    isAdmin
      ? supabase.from("tasks").select("subject_id, status").eq("user_id", ownerId).neq("status", "done")
      : Promise.resolve({ data: [] }),
    isAdmin
      ? supabase.from("study_sessions").select("subject_id, duration_seconds").eq("user_id", ownerId).eq("completed", true)
      : Promise.resolve({ data: [] }),
  ]);

  const summaries: SubjectSummary[] = (subjects ?? []).map((sub) => {
    const subTopics = (topics ?? []).filter((t) => t.subject_id === sub.id);
    const completed = subTopics.filter((t) => t.status === "completed").length;
    const inProg = subTopics.filter((t) => t.status === "in_progress").length;
    const needsRev = subTopics.filter((t) => t.status === "needs_revision").length;
    const pendingTasks = (tasksRes.data ?? []).filter((t) => t.subject_id === sub.id).length;
    const studyMinutes = Math.round(
      (sessionsRes.data ?? [])
        .filter((s) => s.subject_id === sub.id)
        .reduce((acc, s) => acc + (s.duration_seconds || 0), 0) / 60
    );
    const lastStudied = subTopics
      .map((t) => t.last_studied_at)
      .filter(Boolean)
      .sort()
      .pop() ?? null;

    return {
      ...sub,
      total_topics: subTopics.length,
      completed_topics: completed,
      in_progress_topics: inProg,
      needs_revision_topics: needsRev,
      progress_percent: safePercent(completed, subTopics.length),
      study_minutes: studyMinutes,
      pending_tasks: pendingTasks,
      last_studied_at: lastStudied,
    };
  });

  return <SubjectsClient subjects={summaries} canEdit={isAdmin} />;
}
