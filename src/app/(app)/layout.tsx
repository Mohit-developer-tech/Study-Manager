import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";
import { ensureUserBootstrapped } from "@/lib/actions/core";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user, isAdmin, ownerId, configured } = await getAuthenticatedUser();

  if (!configured || !supabase) {
    redirect("/setup");
  }

  if (user && isAdmin) {
    await ensureUserBootstrapped();
  }

  const [{ data: subjects }, profileRes, notifRes] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, slug, color")
      .eq("user_id", ownerId)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    user && isAdmin
      ? supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    user && isAdmin
      ? supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [] }),
  ]);

  const userName = user
    ? profileRes.data?.full_name ||
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Admin"
    : "Guest Viewer";

  const userEmail = user ? profileRes.data?.email || user.email || "" : "Read-only access";

  return (
    <AppShell
      userName={userName}
      userEmail={userEmail}
      subjects={subjects ?? []}
      notifications={notifRes.data ?? []}
      isAdmin={isAdmin}
      isSignedIn={Boolean(user)}
    >
      {children}
    </AppShell>
  );
}
