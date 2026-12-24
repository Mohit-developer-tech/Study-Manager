import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { SubjectWorkspaceClient } from "@/components/subjects/subject-workspace-client";

export default async function SubjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const { data: subject } = await supabase
    .from("subjects")
    .select("*")
    .eq("user_id", user.id)
    .eq("slug", slug)
    .maybeSingle();

  if (!subject) notFound();

  const [
    { data: modules },
    { data: topics },
    { data: resources },
    { data: notes },
    { data: tasks },
    { data: revisions },
    { data: sessions },
  ] = await Promise.all([
    supabase.from("modules").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("sort_order", { ascending: true }),
    supabase.from("topics").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("sort_order", { ascending: true }),
    supabase.from("resources").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("notes").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("updated_at", { ascending: false }),
    supabase.from("tasks").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("revision_items").select("*").eq("subject_id", subject.id).eq("user_id", user.id).order("next_review_date", { ascending: true }),
    supabase.from("study_sessions").select("duration_seconds").eq("subject_id", subject.id).eq("user_id", user.id).eq("completed", true),
  ]);

  const totalStudyMinutes = Math.round(
    (sessions ?? []).reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
  );

  return (
    <SubjectWorkspaceClient
      subject={subject}
      modules={modules ?? []}
      initialTopics={topics ?? []}
      resources={resources ?? []}
      notes={notes ?? []}
      tasks={tasks ?? []}
      revisions={revisions ?? []}
      totalStudyMinutes={totalStudyMinutes}
    />
  );
}
