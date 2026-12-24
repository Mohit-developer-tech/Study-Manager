import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ExamDetailClient } from "@/components/exams/exam-detail-client";

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: exam }, { data: syllabusRows }] = await Promise.all([
    supabase.from("exams").select("*").eq("id", id).eq("user_id", ownerId).maybeSingle(),
    supabase.from("exam_subjects").select("*").eq("exam_id", id).eq("user_id", ownerId).order("weightage_percent", { ascending: false }),
  ]);

  if (!exam) notFound();

  return <ExamDetailClient exam={exam} syllabusRows={syllabusRows ?? []} canEdit={isAdmin} />;
}
