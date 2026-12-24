import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ExamsClient } from "@/components/exams/exams-client";

export default async function ExamsPage() {
  const { supabase, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const [{ data: exams }, mocksRes] = await Promise.all([
    supabase.from("exams").select("*").eq("user_id", ownerId).order("exam_date", { ascending: true, nullsFirst: false }),
    isAdmin
      ? supabase.from("mock_tests").select("*").eq("user_id", ownerId).order("test_date", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  return <ExamsClient exams={exams ?? []} mockTests={mocksRes.data ?? []} canEdit={isAdmin} />;
}
