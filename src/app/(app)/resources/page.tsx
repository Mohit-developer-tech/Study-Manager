import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ResourcesClient } from "@/components/resources/resources-client";

export default async function ResourcesPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: resources }, { data: subjects }, { data: topics }, { data: collections }] =
    await Promise.all([
      supabase.from("resources").select("*").eq("user_id", ownerId).order("created_at", { ascending: false }),
      supabase.from("subjects").select("*").eq("user_id", ownerId).eq("is_archived", false).order("sort_order", { ascending: true }),
      supabase.from("topics").select("*").eq("user_id", ownerId).order("sort_order", { ascending: true }),
      supabase.from("resource_collections").select("*").eq("user_id", ownerId).order("created_at", { ascending: false }),
    ]);

  return (
    <ResourcesClient
      initialResources={resources ?? []}
      subjects={subjects ?? []}
      topics={topics ?? []}
      collections={collections ?? []}
      canEdit={isAdmin}
    />
  );
}
