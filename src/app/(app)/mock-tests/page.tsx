import { getAuthenticatedUser } from "@/lib/supabase/server";
import { MockTestsClient } from "@/components/exams/mock-tests-client";

export default async function MockTestsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: mockTests }, { data: mistakes }, { data: exams }, { data: subjects }] =
    await Promise.all([
      supabase.from("mock_tests").select("*").eq("user_id", user.id).order("test_date", { ascending: false }),
      supabase.from("mistakes").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("exams").select("*").eq("user_id", user.id).order("name", { ascending: true }),
      supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
    ]);

  return (
    <MockTestsClient
      mockTests={mockTests ?? []}
      mistakes={mistakes ?? []}
      exams={exams ?? []}
      subjects={subjects ?? []}
    />
  );
}
