import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ExamsClient } from "@/components/exams/exams-client";

export default async function ExamsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: exams }, { data: mockTests }] = await Promise.all([
    supabase.from("exams").select("*").eq("user_id", user.id).order("exam_date", { ascending: true, nullsFirst: false }),
    supabase.from("mock_tests").select("*").eq("user_id", user.id).order("test_date", { ascending: false }),
  ]);

  return <ExamsClient exams={exams ?? []} mockTests={mockTests ?? []} />;
}
