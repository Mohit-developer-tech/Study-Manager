import { getAuthenticatedUser } from "@/lib/supabase/server";
import { RevisionClient } from "@/components/revision/revision-client";

export default async function RevisionPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: items }, { data: history }, { data: topics }, { data: subjects }, { data: settings }] =
    await Promise.all([
      supabase.from("revision_items").select("*").eq("user_id", user.id).order("next_review_date", { ascending: true }),
      supabase.from("revision_history").select("*").eq("user_id", user.id).order("reviewed_at", { ascending: false }).limit(50),
      supabase.from("topics").select("*").eq("user_id", user.id),
      supabase.from("subjects").select("*").eq("user_id", user.id),
      supabase.from("user_settings").select("revision_intervals").eq("user_id", user.id).maybeSingle(),
    ]);

  return (
    <RevisionClient
      items={items ?? []}
      history={history ?? []}
      topics={topics ?? []}
      subjects={subjects ?? []}
      intervals={settings?.revision_intervals ?? [1, 3, 7, 14, 30]}
    />
  );
}
