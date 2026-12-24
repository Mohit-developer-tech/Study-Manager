import Link from "next/link";
import { format, differenceInCalendarDays } from "date-fns";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  GraduationCap,
  Library,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { formatMinutes, safePercent, toISODate } from "@/lib/utils";
import { buildHeatmapDays, computeStreaks } from "@/lib/algorithms/analytics";
import { addDaysToDateString } from "@/lib/algorithms/spaced-repetition";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard, SubjectIcon } from "@/components/shared/common";
import { OrbitIllustration } from "@/components/dashboard/orbit-illustration";
import { StudyHeatmap } from "@/components/dashboard/study-heatmap";
import { ChecklistWidget } from "@/components/dashboard/checklist-widget";
import { QuickNoteWidget } from "@/components/dashboard/quick-note-widget";

const ROADMAP_PASTEL: Record<string, string> = {
  dsa: "#af92ff",
  "ai-ml": "#75c8ff",
  "cloud-computing": "#79d8b9",
  "web-development": "#f1a3cc",
  "system-design": "#f8bf80",
  "gate-cse": "#75c8ff",
  mpsc: "#79d8b9",
};

export default async function DashboardPage() {
  const { supabase, user, isAdmin, ownerId } = await getAuthenticatedUser();
  if (!supabase) return null;

  const today = toISODate();
  const weekStart = addDaysToDateString(today, -6);

  const [
    profileRes,
    settingsRes,
    { data: subjects },
    { data: topics },
    allTasksRes,
    sessionsRes,
    schedulesRes,
    { data: exams },
    { data: pinnedResources },
    revisionsRes,
    quickNotesRes,
  ] = await Promise.all([
    isAdmin && user
      ? supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    isAdmin && user
      ? supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("subjects")
      .select("*")
      .eq("user_id", ownerId)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true }),
    supabase.from("topics").select("*").eq("user_id", ownerId).order("sort_order", { ascending: true }),
    isAdmin && user
      ? supabase.from("tasks").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    isAdmin && user
      ? supabase.from("study_sessions").select("*").eq("user_id", user.id).eq("completed", true)
      : Promise.resolve({ data: [] }),
    isAdmin && user
      ? supabase
          .from("study_schedules")
          .select("*")
          .eq("user_id", user.id)
          .eq("scheduled_date", today)
          .order("start_time", { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase
      .from("exams")
      .select("*")
      .eq("user_id", ownerId)
      .eq("is_active", true)
      .order("exam_date", { ascending: true }),
    supabase
      .from("resources")
      .select("id, title, resource_type, url, storage_path, is_favorite, subject_id")
      .eq("user_id", ownerId)
      .order("is_favorite", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    isAdmin && user
      ? supabase
          .from("revision_items")
          .select("id, topic_id, subject_id, next_review_date, interval_days")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .lte("next_review_date", addDaysToDateString(today, 3))
          .order("next_review_date", { ascending: true })
          .limit(5)
      : Promise.resolve({ data: [] }),
    isAdmin && user
      ? supabase
          .from("notes")
          .select("id, title, content_text, updated_at")
          .eq("user_id", user.id)
          .eq("is_quick_note", true)
          .order("updated_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] }),
  ]);

  const profile = profileRes.data;
  const settings = settingsRes.data;
  const allTasks = allTasksRes.data;
  const sessions = sessionsRes.data;
  const schedules = schedulesRes.data;
  const revisions = revisionsRes.data;
  const quickNotes = quickNotesRes.data;

  const userName = isAdmin && user
    ? profile?.full_name ||
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Admin"
    : "Explorer";

  const firstName = userName.split(" ")[0];
  const sessionList = sessions ?? [];
  const topicList = topics ?? [];
  const taskList = allTasks ?? [];
  const subjectList = subjects ?? [];

  const openTasks = taskList.filter((t) => t.status !== "done");
  const doneTasks = taskList.filter((t) => t.status === "done");
  const nextTask = openTasks[0] ?? null;

  const weekSessions = sessionList.filter((s) => s.session_date >= weekStart && s.session_date <= today);
  const weekMinutes = Math.round(
    weekSessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
  );

  const minutesByDate: Record<string, number> = {};
  for (const s of sessionList) {
    minutesByDate[s.session_date] =
      (minutesByDate[s.session_date] ?? 0) + Math.round((s.duration_seconds || 0) / 60);
  }
  const streaks = computeStreaks(Object.keys(minutesByDate), today);
  const heatmapDays = buildHeatmapDays(minutesByDate, 140, today);

  const topicMap = new Map(topicList.map((t) => [t.id, t]));
  const subjectMap = new Map(subjectList.map((s) => [s.id, s]));

  // Hero "Up next" content uses real pending task, else next incomplete topic
  const nextTopic =
    topicList.find((t) => t.status === "in_progress") ||
    topicList.find((t) => t.status === "not_started") ||
    null;

  const heroTitle = nextTask
    ? nextTask.title
    : nextTopic
    ? nextTopic.title
    : "You’re all caught up";

  const heroSubject = nextTask?.subject_id
    ? subjectMap.get(nextTask.subject_id)
    : nextTopic
    ? subjectMap.get(nextTopic.subject_id)
    : null;

  const heroSub = nextTask
    ? `${heroSubject?.name ?? "General"} · ${openTasks.length} ${openTasks.length === 1 ? "task" : "tasks"} left`
    : nextTopic
    ? `${heroSubject?.name ?? "Study"} · Continue your roadmap`
    : "Your checklist is clear. Add a task or plan your next study day.";

  const dailyTarget = settings?.daily_study_target_minutes ?? 240;

  return (
    <div className="space-y-6">
      {/* Page Title Row (Exact Figma Make Header) */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className="mb-1 text-sm font-semibold text-accent">
            {format(new Date(), "EEEE, MMMM d")}
          </p>
          <h1 className="font-display text-[clamp(26px,4vw,34px)] leading-tight font-semibold tracking-[-0.045em] text-ink">
            Welcome back, {firstName}
          </h1>
        </div>
        {isAdmin ? (
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-10 border-accent/40 bg-accent/10 text-accent hover:bg-hover hover:text-ink"
          >
            <Link href="/tasks?add=1">
              <Plus className="h-4 w-4" /> Add task
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" asChild className="h-10 border-line text-muted-foreground">
            <Link href="/resources">Browse Resources</Link>
          </Button>
        )}
      </div>

      {/* Hero "Up next" Banner with Cosmic Orbit Illustration */}
      <section className="relative isolate overflow-hidden rounded-2xl border border-[#61448a] bg-[linear-gradient(105deg,#2d2047_0%,#25183b_58%,#20152f_100%)] px-5 py-6 text-[#f8f3ff] sm:px-7">
        <OrbitIllustration />
        <div className="relative z-10 max-w-xl">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#d9c5ff]">
            <Sparkles className="h-4 w-4" />
            {nextTask || nextTopic ? "Up next" : "Today’s plan"}
          </div>
          <h2 className="font-display text-[clamp(25px,4vw,36px)] leading-tight font-semibold tracking-[-0.04em]">
            {heroTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#e6dcf4]">
            {heroSub} · Daily target {formatMinutes(dailyTarget)}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button size="lg" asChild className="h-11 bg-[#a98bff] text-[#171025] font-bold hover:bg-[#bea9ff]">
              <Link
                href={
                  heroSubject
                    ? `/focus?subject=${heroSubject.id}${nextTopic ? `&topic=${nextTopic.id}` : ""}`
                    : "/focus"
                }
              >
                <Play className="h-4 w-4" /> Start 25-min focus
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-11 border-[#9276bd] bg-[#261a39] text-[#f8f3ff] font-semibold hover:bg-[#382650] hover:text-white"
            >
              <Link href="/planner">
                <Calendar className="h-4 w-4" /> View planner
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 2-Column Core Row: Today's Checklist + Study Activity Heatmap */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ChecklistWidget
          initialTasks={taskList.slice(0, 4)}
          subjects={subjectList}
          totalTaskCount={taskList.length}
          doneTaskCount={doneTasks.length}
        />

        <section className="rounded-2xl border border-line bg-panel min-w-0 p-4 sm:p-5">
          <StudyHeatmap days={heatmapDays} />
        </section>
      </div>

      {/* Progress at a Glance (Exact Pastel Icon KPI Tiles) */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold text-ink">
          Progress at a glance
        </h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
          <StatCard
            icon={<Clock className="h-[17px] w-[17px]" />}
            label="Study time"
            value={formatMinutes(weekMinutes)}
            sublabel="This week"
            accent="#b49aff"
          />
          <StatCard
            icon={<CheckSquare className="h-[17px] w-[17px]" />}
            label="Tasks done"
            value={`${doneTasks.length} / ${taskList.length}`}
            sublabel="Total"
            accent="#87dcc4"
          />
          <StatCard
            icon={<Flame className="h-[17px] w-[17px]" />}
            label="Study streak"
            value={`${streaks.currentStreak} ${streaks.currentStreak === 1 ? "day" : "days"}`}
            sublabel={streaks.longestStreak > 0 ? `Best: ${streaks.longestStreak}d` : "In a row"}
            accent="#ffba8f"
          />
          <StatCard
            icon={<Target className="h-[17px] w-[17px]" />}
            label="Focus sessions"
            value={weekSessions.length}
            sublabel="This week"
            accent="#8dc4ff"
          />
        </div>
      </section>

      {/* Continue Learning (Figma Make Roadmap/Subject Cards) */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Continue learning</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Pick up where you left off across all subjects.</p>
          </div>
          <Link
            href="/roadmaps"
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-accent hover:bg-hover shrink-0"
          >
            All roadmaps <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjectList.map((sub) => {
            const subTopics = topicList.filter((t) => t.subject_id === sub.id);
            const doneCount = subTopics.filter((t) => t.status === "completed").length;
            const pct = safePercent(doneCount, subTopics.length);
            const nextSubTopic =
              subTopics.find((t) => t.status === "in_progress") ||
              subTopics.find((t) => t.status === "not_started") ||
              null;
            const pastel = ROADMAP_PASTEL[sub.slug] ?? sub.color;

            return (
              <Link
                key={sub.id}
                href={`/subjects/${sub.slug}`}
                className="group rounded-2xl border border-line bg-panel p-4 text-left transition-colors hover:border-accent/60 hover:bg-hover"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="grid h-10 w-10 place-items-center rounded-lg"
                    style={{ color: pastel, backgroundColor: `${pastel}26` }}
                  >
                    <SubjectIcon name={sub.icon} color={pastel} />
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <div className="mt-3 font-semibold text-ink">{sub.name}</div>
                <div className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {nextSubTopic ? `Next: ${nextSubTopic.title}` : "All topics complete"}
                  </span>
                  <span className="tabular-nums font-semibold shrink-0">{pct}%</span>
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-cell overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ backgroundColor: pastel, width: `${pct}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pinned Resources & Real Study Hub Row */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Pinned / Core Resources (Shows your real PDFs, aiengineeringfromscratch.com, Striver's A2Z, roadmap.sh!) */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="font-display text-base flex items-center gap-2">
                <Library className="h-4 w-4 text-accent" /> Pinned Resources
              </CardTitle>
              <Link href="/resources" className="text-xs text-accent hover:underline">
                View library
              </Link>
            </div>
            <CardDescription>Your core references, roadmaps &amp; uploaded PDF notes.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {(pinnedResources ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 sm:col-span-2 text-center">
                Add links or upload PDFs in Resource Library.
              </p>
            ) : (
              (pinnedResources ?? []).map((r) => {
                const sub = r.subject_id ? subjectMap.get(r.subject_id) : null;
                return r.url ? (
                  <a
                    key={r.id}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas/50 px-3 py-2.5 text-xs hover:border-accent/50 hover:bg-hover transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-ink truncate">{r.title}</div>
                      <div className="text-[10px] text-muted-foreground">{sub?.name ?? "Resource"}</div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </a>
                ) : (
                  <Link
                    key={r.id}
                    href="/resources"
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas/50 px-3 py-2.5 text-xs hover:border-accent/50 hover:bg-hover transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-ink truncate">{r.title}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {sub?.name ?? "PDF"} · Private Storage
                      </div>
                    </div>
                    <FileText className="h-3.5 w-3.5 text-accent shrink-0" />
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Upcoming Revisions & Exams */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="font-display text-base flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-[#ffba8f]" /> Up Next
              </CardTitle>
              <Link href="/revision" className="text-[11px] text-accent hover:underline">
                Revisions
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(exams ?? []).slice(0, 2).map((exam) => {
              const daysLeft = exam.exam_date
                ? differenceInCalendarDays(new Date(exam.exam_date), new Date())
                : null;
              return (
                <Link
                  key={exam.id}
                  href={`/exams/${exam.id}`}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs hover:bg-hover"
                >
                  <span className="flex items-center gap-2 font-medium truncate">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span className="truncate">{exam.name}</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                    {daysLeft !== null ? (daysLeft >= 0 ? `${daysLeft}d` : "Passed") : "Set date"}
                  </span>
                </Link>
              );
            })}

            {(schedules ?? []).slice(0, 2).map((slot) => (
              <div key={slot.id} className="rounded-lg border border-line bg-canvas/50 px-3 py-2 text-xs">
                <div className="font-medium truncate">{slot.title}</div>
                <div className="text-[10px] text-muted-foreground tabular-nums">
                  {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                </div>
              </div>
            ))}

            {(revisions ?? []).slice(0, 3).map((rev) => (
              <Link
                key={rev.id}
                href="/revision"
                className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs hover:bg-hover"
              >
                <span className="truncate">{topicMap.get(rev.topic_id)?.title ?? "Topic"}</span>
                <span className="text-[10px] text-[#f7cf88] shrink-0">Revise</span>
              </Link>
            ))}

            {(revisions ?? []).length === 0 && (schedules ?? []).length === 0 && (
              <p className="text-[11px] text-muted-foreground pt-1">
                Complete a topic to auto-schedule revisions here.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Quick Note (Admin only) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-base">
              {isAdmin ? "Quick note" : "Read-only access"}
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Saved directly to My Notes."
                : "You can browse all roadmaps, PDF notes, and YouTube lectures. Only the admin can edit or upload."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isAdmin ? (
              <>
                <QuickNoteWidget />
                {(quickNotes ?? []).length > 0 && (
                  <div className="pt-2 border-t border-line space-y-1.5">
                    {(quickNotes ?? []).map((n) => (
                      <Link
                        key={n.id}
                        href={`/notes/${n.id}`}
                        className="block text-[11px] text-muted-foreground hover:text-ink truncate"
                      >
                        • {n.title}
                      </Link>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href="/login">Admin Sign In</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
