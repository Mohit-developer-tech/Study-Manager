"use server";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, requireAdmin } from "@/lib/supabase/server";
import { profileSchema, settingsSchema } from "@/lib/validations/schemas";
import { computeStreaks } from "@/lib/algorithms/analytics";

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function signOutAction(): Promise<void> {
  const { supabase } = await getAuthenticatedUser();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function ensureUserBootstrapped(): Promise<void> {
  const { supabase, user, isAdmin } = await getAuthenticatedUser();
  if (!supabase || !user || !isAdmin) return;
  const { count } = await supabase
    .from("subjects")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (!count || count === 0) {
    await supabase.rpc("seed_user_starter_data", { p_user_id: user.id });
  }
}

export async function updateProfileAction(raw: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile data." };
  }
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { error } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      email: user.email,
      full_name: parsed.data.full_name,
      bio: parsed.data.bio,
      institution: parsed.data.institution,
      target_year: parsed.data.target_year ?? null,
    });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updateSettingsAction(raw: unknown): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const sortedIntervals = [...new Set(parsed.data.revision_intervals)].sort((a, b) => a - b);

  const { error } = await supabase.from("user_settings").upsert({
    user_id: user.id,
    ...parsed.data,
    revision_intervals: sortedIntervals,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/planner");
  revalidatePath("/revision");
  return { ok: true };
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}

/**
 * Evaluates and unlocks achievements based strictly on actual database records.
 */
export async function syncUserAchievements(ctx?: {
  supabase: SupabaseClient;
  user: User;
}): Promise<void> {
  const { supabase, user } = ctx ?? (await getAuthenticatedUser());
  if (!supabase || !user) return;

  const [
    { data: settings },
    { data: sessions },
    { data: topics },
    { data: subjects },
    { count: dsaSolved },
    { count: revisionsCount },
    { count: resourcesCount },
    { count: mockTestsCount },
    { data: unlocked },
  ] = await Promise.all([
    supabase.from("user_settings").select("gamification_enabled").eq("user_id", user.id).maybeSingle(),
    supabase.from("study_sessions").select("duration_seconds, session_date").eq("user_id", user.id).eq("completed", true),
    supabase.from("topics").select("subject_id, status").eq("user_id", user.id),
    supabase.from("subjects").select("id").eq("user_id", user.id).eq("is_archived", false),
    supabase.from("dsa_problems").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "solved"),
    supabase.from("revision_history").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("resources").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("mock_tests").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("user_achievements").select("achievement_id").eq("user_id", user.id),
  ]);

  if (settings && settings.gamification_enabled === false) return;

  const existingIds = new Set((unlocked ?? []).map((u) => u.achievement_id));
  const sessionList = sessions ?? [];
  const totalSessions = sessionList.length;
  const totalMinutes = Math.floor(sessionList.reduce((acc, s) => acc + (s.duration_seconds || 0), 0) / 60);
  const streaks = computeStreaks(sessionList.map((s) => s.session_date));
  const completedTopics = (topics ?? []).filter((t) => t.status === "completed").length;

  // Check if at least one subject has all its topics completed (with >= 1 topic)
  let hasCompletedSubject = false;
  for (const sub of subjects ?? []) {
    const subTopics = (topics ?? []).filter((t) => t.subject_id === sub.id);
    if (subTopics.length > 0 && subTopics.every((t) => t.status === "completed")) {
      hasCompletedSubject = true;
      break;
    }
  }

  const checks: [string, boolean][] = [
    ["first_focus", totalSessions >= 1],
    ["study_10h", totalMinutes >= 600],
    ["study_50h", totalMinutes >= 3000],
    ["study_100h", totalMinutes >= 6000],
    ["streak_3", streaks.longestStreak >= 3],
    ["streak_7", streaks.longestStreak >= 7],
    ["streak_30", streaks.longestStreak >= 30],
    ["dsa_10", (dsaSolved ?? 0) >= 10],
    ["dsa_50", (dsaSolved ?? 0) >= 50],
    ["dsa_100", (dsaSolved ?? 0) >= 100],
    ["revision_10", (revisionsCount ?? 0) >= 10],
    ["revision_50", (revisionsCount ?? 0) >= 50],
    ["topic_10", completedTopics >= 10],
    ["subject_complete", hasCompletedSubject],
    ["resource_10", (resourcesCount ?? 0) >= 10],
    ["mock_1", (mockTestsCount ?? 0) >= 1],
    ["mock_5", (mockTestsCount ?? 0) >= 5],
  ];

  const toUnlock = checks.filter(([id, earned]) => earned && !existingIds.has(id)).map(([id]) => id);
  if (toUnlock.length === 0) return;

  await supabase.from("user_achievements").insert(
    toUnlock.map((achievement_id) => ({ user_id: user.id, achievement_id }))
  );

  await supabase.from("notifications").insert({
    user_id: user.id,
    title: toUnlock.length === 1 ? "Achievement Unlocked!" : `${toUnlock.length} Achievements Unlocked!`,
    message: "Check your Achievements page to view your new badge and XP.",
    type: "achievement",
    link: "/achievements",
  });
}
