import { getAuthenticatedUser } from "@/lib/supabase/server";
import { FocusTimerClient } from "@/components/focus/focus-timer-client";

export default async function FocusPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; topic?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: subjects }, { data: topics }, { data: tasks }, { data: sessions }] =
    await Promise.all([
      supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
      supabase.from("topics").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
      supabase.from("tasks").select("*").eq("user_id", user.id).neq("status", "done").limit(50),
      supabase.from("study_sessions").select("*").eq("user_id", user.id).order("ended_at", { ascending: false }).limit(10),
    ]);

  return (
    <FocusTimerClient
      subjects={subjects ?? []}
      topics={topics ?? []}
      tasks={tasks ?? []}
      recentSessions={sessions ?? []}
      defaultSubjectId={sp.subject}
      defaultTopicId={sp.topic}
    />
  );
}
