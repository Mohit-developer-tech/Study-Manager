import { getAuthenticatedUser } from "@/lib/supabase/server";
import { RoadmapsClient } from "@/components/roadmaps/roadmaps-client";

export default async function RoadmapsPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: subjects }, { data: modules }, { data: topics }] = await Promise.all([
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", ownerId)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("modules")
      .select("*")
      .eq("user_id", ownerId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("topics")
      .select("*")
      .eq("user_id", ownerId)
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <RoadmapsClient
      subjects={subjects ?? []}
      modules={modules ?? []}
      initialTopics={topics ?? []}
      canEdit={isAdmin}
    />
  );
}
