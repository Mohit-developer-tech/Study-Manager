import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { SubjectWorkspaceClient } from "@/components/subjects/subject-workspace-client";
import { isImageResource } from "@/lib/utils";

export default async function SubjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const { data: subject } = await supabase
    .from("subjects")
    .select("*")
    .eq("user_id", ownerId)
    .eq("slug", slug)
    .maybeSingle();

  if (!subject) notFound();

  const [
    { data: modules },
    { data: topics },
    { data: resources },
    notesRes,
    tasksRes,
    revisionsRes,
    sessionsRes,
  ] = await Promise.all([
    supabase.from("modules").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("sort_order", { ascending: true }),
    supabase.from("topics").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("sort_order", { ascending: true }),
    supabase.from("resources").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("created_at", { ascending: false }),
    isAdmin
      ? supabase.from("notes").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("updated_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    isAdmin
      ? supabase.from("tasks").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    isAdmin
      ? supabase.from("revision_items").select("*").eq("subject_id", subject.id).eq("user_id", ownerId).order("next_review_date", { ascending: true })
      : Promise.resolve({ data: [] }),
    isAdmin
      ? supabase.from("study_sessions").select("duration_seconds").eq("subject_id", subject.id).eq("user_id", ownerId).eq("completed", true)
      : Promise.resolve({ data: [] }),
  ]);

  const totalStudyMinutes = Math.round(
    (sessionsRes.data ?? []).reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
  );

  const resourceList = resources ?? [];
  const imageResources = resourceList.filter((r) => r.storage_path && isImageResource(r));
  const initialSignedUrls: Record<string, string> = {};

  if (imageResources.length > 0) {
    const paths = imageResources.map((r) => r.storage_path as string);
    const { data: signed } = await supabase.storage
      .from("study-resources")
      .createSignedUrls(paths, 3600);
    if (signed) {
      const byPath = new Map<string, string>();
      for (const item of signed) {
        if (item.path && item.signedUrl) byPath.set(item.path, item.signedUrl);
      }
      for (const r of imageResources) {
        const url = byPath.get(r.storage_path as string);
        if (url) initialSignedUrls[r.id] = url;
      }
    }
  }

  return (
    <SubjectWorkspaceClient
      subject={subject}
      modules={modules ?? []}
      initialTopics={topics ?? []}
      resources={resourceList}
      initialSignedUrls={initialSignedUrls}
      notes={notesRes.data ?? []}
      tasks={tasksRes.data ?? []}
      revisions={revisionsRes.data ?? []}
      totalStudyMinutes={totalStudyMinutes}
      canEdit={isAdmin}
    />
  );
}
