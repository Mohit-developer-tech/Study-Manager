import { getAuthenticatedUser } from "@/lib/supabase/server";
import { DSAClient } from "@/components/dsa/dsa-client";

export default async function DSAPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: problems }, { data: settings }] = await Promise.all([
    supabase.from("dsa_problems").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("user_settings").select("daily_dsa_target").eq("user_id", user.id).maybeSingle(),
  ]);

  return <DSAClient initialProblems={problems ?? []} dailyTarget={settings?.daily_dsa_target ?? 2} />;
}
