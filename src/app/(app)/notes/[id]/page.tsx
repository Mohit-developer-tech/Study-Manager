import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { NoteEditorClient } from "@/components/notes/note-editor-client";

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: note }, { data: subjects }, { data: topics }, { data: resources }] =
    await Promise.all([
      supabase.from("notes").select("*").eq("id", id).eq("user_id", user.id).maybeSingle(),
      supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
      supabase.from("topics").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
      supabase.from("resources").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);

  if (!note) notFound();

  return (
    <NoteEditorClient
      note={note}
      subjects={subjects ?? []}
      topics={topics ?? []}
      resources={resources ?? []}
    />
  );
}
