import { getAuthenticatedUser } from "@/lib/supabase/server";
import { AnalyticsClient } from "@/components/analytics/analytics-client";

export default async function AnalyticsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [
    { data: subjects },
    { data: topics },
    { data: tasks },
    { data: sessions },
    { data: schedules },
    { data: revisions },
    { data: mockTests },
  ] = await Promise.all([
    supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
    supabase.from("topics").select("*").eq("user_id", user.id),
    supabase.from("tasks").select("*").eq("user_id", user.id),
    supabase.from("study_sessions").select("*").eq("user_id", user.id).eq("completed", true),
    supabase.from("study_schedules").select("*").eq("user_id", user.id),
    supabase.from("revision_history").select("*").eq("user_id", user.id),
    supabase.from("mock_tests").select("*").eq("user_id", user.id).order("test_date", { ascending: false }),
  ]);

  return (
    <AnalyticsClient
      subjects={subjects ?? []}
      topics={topics ?? []}
      tasks={tasks ?? []}
      sessions={sessions ?? []}
      schedules={schedules ?? []}
      revisions={revisions ?? []}
      mockTests={mockTests ?? []}
    />
  );
}
