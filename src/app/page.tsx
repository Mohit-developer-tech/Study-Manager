import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    redirect("/dashboard");
  }
  redirect("/setup");
}
