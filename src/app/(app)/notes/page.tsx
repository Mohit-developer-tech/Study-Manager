import { getAuthenticatedUser } from "@/lib/supabase/server";
import { NotesListClient } from "@/components/notes/notes-list-client";

export default async function NotesPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [notesRes, { data: subjects }, { data: pdfResources }] = await Promise.all([
    isAdmin
      ? supabase.from("notes").select("*").eq("user_id", ownerId).order("updated_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase.from("subjects").select("*").eq("user_id", ownerId).eq("is_archived", false).order("sort_order", { ascending: true }),
    supabase
      .from("resources")
      .select("*")
      .eq("user_id", ownerId)
      .eq("resource_type", "pdf")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <NotesListClient
      notes={notesRes.data ?? []}
      subjects={subjects ?? []}
      pdfNotes={pdfResources ?? []}
      canEdit={isAdmin}
    />
  );
}
