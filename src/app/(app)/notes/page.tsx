import { getAuthenticatedUser } from "@/lib/supabase/server";
import { NotesListClient } from "@/components/notes/notes-list-client";

export default async function NotesPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: notes }, { data: subjects }, { data: pdfResources }] = await Promise.all([
    supabase.from("notes").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }),
    supabase.from("subjects").select("*").eq("user_id", user.id).eq("is_archived", false).order("sort_order", { ascending: true }),
    supabase
      .from("resources")
      .select("*")
      .eq("user_id", user.id)
      .eq("resource_type", "pdf")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <NotesListClient
      notes={notes ?? []}
      subjects={subjects ?? []}
      pdfNotes={pdfResources ?? []}
    />
  );
}
