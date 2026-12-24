import { getAuthenticatedUser } from "@/lib/supabase/server";
import { RoadmapsClient } from "@/components/roadmaps/roadmaps-client";

export default async function RoadmapsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: subjects }, { data: modules }, { data: topics }] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("modules")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("topics")
      .select("*")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <RoadmapsClient
      subjects={subjects ?? []}
      modules={modules ?? []}
      initialTopics={topics ?? []}
    />
  );
}
