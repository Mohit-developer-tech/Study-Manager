// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

/**
 * StudyOS Edge Function: study-reminders
 * Returns a personalized daily digest for the signed-in user:
 *  - Due and overdue spaced repetition revisions
 *  - Pending tasks due today or overdue
 *  - Upcoming exams within the next 30 days
 *
 * Uses `auth: "user"` (verifies asymmetric JWT against project JWKS)
 * and queries via `ctx.supabase`, so Postgres RLS enforces user isolation.
 */
export default {
  fetch: withSupabase({ auth: "user" }, async (_req, ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    const in30Days = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    const [revisionsRes, tasksRes, examsRes] = await Promise.all([
      ctx.supabase
        .from("revision_items")
        .select("id, topic_id, next_review_date, interval_days")
        .eq("is_active", true)
        .lte("next_review_date", today)
        .order("next_review_date", { ascending: true })
        .limit(20),
      ctx.supabase
        .from("tasks")
        .select("id, title, priority, due_date, status")
        .neq("status", "done")
        .lte("due_date", today)
        .order("due_date", { ascending: true })
        .limit(20),
      ctx.supabase
        .from("exams")
        .select("id, name, exam_date, color")
        .eq("is_active", true)
        .gte("exam_date", today)
        .lte("exam_date", in30Days)
        .order("exam_date", { ascending: true })
        .limit(10),
    ]);

    if (revisionsRes.error || tasksRes.error || examsRes.error) {
      return Response.json(
        {
          error:
            revisionsRes.error?.message ??
            tasksRes.error?.message ??
            examsRes.error?.message ??
            "Failed to load reminders digest.",
        },
        { status: 500 }
      );
    }

    const dueRevisions = revisionsRes.data ?? [];
    const dueTasks = tasksRes.data ?? [];
    const upcomingExams = examsRes.data ?? [];

    return Response.json({
      date: today,
      summary: {
        dueRevisionsCount: dueRevisions.length,
        overdueRevisionsCount: dueRevisions.filter((r) => r.next_review_date < today).length,
        dueTasksCount: dueTasks.length,
        upcomingExamsCount: upcomingExams.length,
      },
      dueRevisions,
      dueTasks,
      upcomingExams,
    });
  }),
};
