import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ProfileClient } from "@/components/settings/profile-client";

export default async function ProfilePage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <ProfileClient
      email={profile?.email || user.email || ""}
      initialFullName={profile?.full_name || (user.user_metadata?.full_name as string) || ""}
      initialBio={profile?.bio || ""}
      initialInstitution={profile?.institution || ""}
      initialTargetYear={profile?.target_year ?? null}
    />
  );
}
