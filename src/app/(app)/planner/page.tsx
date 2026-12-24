import { getAuthenticatedUser } from "@/lib/supabase/server";
import { PlannerClient } from "@/components/planner/planner-client";

export default async function PlannerPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: schedules }, { data: subjects }, { data: settings }] = await Promise.all([
    supabase.from("study_schedules").select("*").eq("user_id", user.id).order("scheduled_date", { ascending: true }),
    supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
    supabase.from("user_settings").select("daily_study_target_minutes").eq("user_id", user.id).maybeSingle(),
  ]);

  return (
    <PlannerClient
      schedules={schedules ?? []}
      subjects={subjects ?? []}
      dailyTargetMinutes={settings?.daily_study_target_minutes ?? 240}
    />
  );
}
