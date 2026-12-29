import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ResourcesClient } from "@/components/resources/resources-client";
import { isImageResource } from "@/lib/utils";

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

  const resourceList = resources ?? [];
  const imageResources = resourceList.filter((r) => r.storage_path && isImageResource(r));
  const initialSignedUrls: Record<string, string> = {};

  if (imageResources.length > 0) {
    const paths = imageResources.map((r) => r.storage_path as string);
    const { data: signed } = await supabase.storage
      .from("study-resources")
      .createSignedUrls(paths, 3600);
    if (signed) {
      const byPath = new Map<string, string>();
      for (const item of signed) {
        if (item.path && item.signedUrl) byPath.set(item.path, item.signedUrl);
      }
      for (const r of imageResources) {
        const url = byPath.get(r.storage_path as string);
        if (url) initialSignedUrls[r.id] = url;
      }
    }
  }

  return (
    <ResourcesClient
      initialResources={resourceList}
      initialSignedUrls={initialSignedUrls}
      subjects={subjects ?? []}
      topics={topics ?? []}
      collections={collections ?? []}
      canEdit={isAdmin}
    />
  );
}
