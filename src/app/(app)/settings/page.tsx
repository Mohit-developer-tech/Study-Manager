import { getAuthenticatedUser } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings/settings-client";
import type { UserSettings } from "@/lib/types/database";

export default async function SettingsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const { data } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const fallback: UserSettings = {
    user_id: user.id,
    theme: "dark",
    timezone: "Asia/Kolkata",
    daily_study_target_minutes: 240,
    weekly_study_target_minutes: 1680,
    daily_dsa_target: 2,
    default_focus_minutes: 25,
    default_break_minutes: 5,
    max_continuous_study_minutes: 90,
    preferred_start_hour: 7,
    preferred_end_hour: 22,
    rest_days: [],
    revision_intervals: [1, 3, 7, 14, 30],
    gamification_enabled: true,
    email_notifications: false,
    browser_notifications: true,
    revision_reminders: true,
    streak_reminders: true,
    ambient_sound: "none",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return <SettingsClient settings={data ?? fallback} />;
}
