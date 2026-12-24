import { getAuthenticatedUser } from "@/lib/supabase/server";
import { TasksClient } from "@/components/planner/tasks-client";

export default async function TasksPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: tasks }, { data: subjects }] = await Promise.all([
    supabase.from("tasks").select("*").eq("user_id", user.id).order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
  ]);

  return <TasksClient initialTasks={tasks ?? []} subjects={subjects ?? []} />;
}
