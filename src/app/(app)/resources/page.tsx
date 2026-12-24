import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ResourcesClient } from "@/components/resources/resources-client";

export default async function ResourcesPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: resources }, { data: subjects }, { data: topics }, { data: collections }] =
    await Promise.all([
      supabase.from("resources").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
      supabase.from("topics").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
      supabase.from("resource_collections").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);

  return (
    <ResourcesClient
      initialResources={resources ?? []}
      subjects={subjects ?? []}
      topics={topics ?? []}
      collections={collections ?? []}
    />
  );
}
