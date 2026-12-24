import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function DELETE(request: Request) {
  const { supabase, user, isAdmin } = await getAuthenticatedUser();
  if (!supabase || !user || !isAdmin) {
    return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });
  }

  let body: { confirm?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (body.confirm !== "DELETE") {
    return NextResponse.json({ error: "Confirmation text DELETE is required" }, { status: 400 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const { url } = getSupabaseConfig();

  // Remove user storage files first (best effort)
  const { data: files } = await supabase.storage.from("study-resources").list(user.id);
  if (files && files.length > 0) {
    await supabase.storage
      .from("study-resources")
      .remove(files.map((f) => `${user.id}/${f.name}`));
  }

  if (serviceRoleKey && url) {
    const admin = createSupabaseAdmin(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ deleted: true, authDeleted: true });
  }

  // Fallback when SUPABASE_SERVICE_ROLE_KEY is not configured: purge user-owned rows & sign out.
  await supabase.from("subjects").delete().eq("user_id", user.id);
  await supabase.from("resources").delete().eq("user_id", user.id);
  await supabase.from("notes").delete().eq("user_id", user.id);
  await supabase.from("tasks").delete().eq("user_id", user.id);
  await supabase.from("study_sessions").delete().eq("user_id", user.id);
  await supabase.from("study_schedules").delete().eq("user_id", user.id);
  await supabase.from("flashcard_decks").delete().eq("user_id", user.id);
  await supabase.from("exams").delete().eq("user_id", user.id);
  await supabase.from("mock_tests").delete().eq("user_id", user.id);
  await supabase.from("mistakes").delete().eq("user_id", user.id);
  await supabase.from("dsa_problems").delete().eq("user_id", user.id);
  await supabase.from("notifications").delete().eq("user_id", user.id);
  await supabase.from("user_settings").delete().eq("user_id", user.id);
  await supabase.from("profiles").delete().eq("id", user.id);
  await supabase.auth.signOut();

  return NextResponse.json({
    deleted: true,
    authDeleted: false,
    note: "All StudyOS data removed. Configure SUPABASE_SERVICE_ROLE_KEY to also delete the auth.users record automatically.",
  });
}
