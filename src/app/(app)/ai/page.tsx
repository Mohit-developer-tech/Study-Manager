import { getAuthenticatedUser } from "@/lib/supabase/server";
import { isGeminiConfigured } from "@/lib/supabase/config";
import { AIAssistantClient } from "@/components/ai/ai-client";

export default async function AIPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const { data: notes } = await supabase
    .from("notes")
    .select("id, title, content_text")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(40);

  return <AIAssistantClient geminiConfigured={isGeminiConfigured()} notes={notes ?? []} />;
}
