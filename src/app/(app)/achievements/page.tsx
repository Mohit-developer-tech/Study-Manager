import Link from "next/link";
import { Award, CheckCircle2, Lock, Trophy } from "lucide-react";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { syncUserAchievements } from "@/lib/actions/core";
import { computeStreaks, computeXpAndLevel } from "@/lib/algorithms/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/shared/common";

export default async function AchievementsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  await syncUserAchievements();

  const [
    { data: settings },
    { data: catalog },
    { data: unlocked },
    { data: sessions },
    { count: completedTopics },
    { count: solvedDsa },
    { count: revisionsCount },
    { count: tasksDone },
  ] = await Promise.all([
    supabase.from("user_settings").select("gamification_enabled").eq("user_id", user.id).maybeSingle(),
    supabase.from("achievements").select("*").order("xp_reward", { ascending: true }),
    supabase.from("user_achievements").select("*").eq("user_id", user.id),
    supabase.from("study_sessions").select("duration_seconds, session_date").eq("user_id", user.id).eq("completed", true),
    supabase.from("topics").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "completed"),
    supabase.from("dsa_problems").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "solved"),
    supabase.from("revision_history").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("tasks").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "done"),
  ]);

  if (settings && settings.gamification_enabled === false) {
    return (
      <div className="space-y-6">
        <PageHeader title="Achievements" description="Gamification is currently disabled in your Settings." />
        <Button size="sm" asChild>
          <Link href="/settings">Enable in Settings</Link>
        </Button>
      </div>
    );
  }

  const unlockedSet = new Set((unlocked ?? []).map((u) => u.achievement_id));
  const achievementXp = (catalog ?? [])
    .filter((a) => unlockedSet.has(a.id))
    .reduce((sum, a) => sum + a.xp_reward, 0);

  const studyMinutes = Math.floor(
    (sessions ?? []).reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
  );
  const streaks = computeStreaks((sessions ?? []).map((s) => s.session_date));

  const xp = computeXpAndLevel({
    studyMinutes,
    completedTopics: completedTopics ?? 0,
    solvedDsa: solvedDsa ?? 0,
    revisionsCompleted: revisionsCount ?? 0,
    tasksDone: tasksDone ?? 0,
    achievementXp,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Achievements"
        description="XP, levels, streaks, and badges earned strictly from your recorded activity."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Current Level" value={`Level ${xp.level}`} sublabel={`${xp.totalXp} Total XP`} icon={<Trophy className="h-4 w-4" />} accent="#F59E0B" />
        <StatCard label="Unlocked Badges" value={`${unlockedSet.size}/${(catalog ?? []).length}`} icon={<Award className="h-4 w-4" />} accent="#6366F1" />
        <StatCard label="Current Streak" value={`${streaks.currentStreak}d`} sublabel={`Longest: ${streaks.longestStreak}d`} accent="#F97316" />
        <StatCard label="Achievement XP" value={achievementXp} accent="#10B981" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle>Level {xp.level} Progress</CardTitle>
            <span className="text-xs font-medium tabular-nums text-primary">
              {xp.currentLevelXp} / {xp.nextLevelXp} XP
            </span>
          </div>
          <CardDescription>Keep logging focus sessions, solving DSA problems, and revising topics.</CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={xp.progressPercent} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {(catalog ?? []).map((a) => {
          const isUnlocked = unlockedSet.has(a.id);
          return (
            <Card
              key={a.id}
              className={isUnlocked ? "border-primary/40 bg-primary/5" : "opacity-70"}
            >
              <CardContent className="p-4 flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isUnlocked ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isUnlocked ? <CheckCircle2 className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold truncate">{a.title}</span>
                    <span className="text-[10px] font-medium text-amber-400 tabular-nums shrink-0">
                      +{a.xp_reward} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{a.description}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
