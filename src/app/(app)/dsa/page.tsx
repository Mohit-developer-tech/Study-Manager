import { getAuthenticatedUser } from "@/lib/supabase/server";
import { DSAClient } from "@/components/dsa/dsa-client";

export default async function DSAPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: problems }, settingsRes] = await Promise.all([
    supabase.from("dsa_problems").select("*").eq("user_id", ownerId).order("created_at", { ascending: false }),
    isAdmin
      ? supabase.from("user_settings").select("daily_dsa_target").eq("user_id", ownerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <DSAClient
      initialProblems={problems ?? []}
      dailyTarget={settingsRes.data?.daily_dsa_target ?? 2}
      canEdit={isAdmin}
    />
  );
}
