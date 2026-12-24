import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";
import { ensureUserBootstrapped } from "@/lib/actions/core";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user, configured } = await getAuthenticatedUser();

  if (!configured) {
    redirect("/setup");
  }

  if (!user || !supabase) {
    redirect("/login");
  }

  await ensureUserBootstrapped();

  const [{ data: profile }, { data: subjects }, { data: notifications }] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle(),
    supabase
      .from("subjects")
      .select("id, name, slug, color")
      .eq("user_id", user.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const userName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Student";

  return (
    <AppShell
      userName={userName}
      userEmail={profile?.email || user.email || ""}
      subjects={subjects ?? []}
      notifications={notifications ?? []}
    >
      {children}
    </AppShell>
  );
}
