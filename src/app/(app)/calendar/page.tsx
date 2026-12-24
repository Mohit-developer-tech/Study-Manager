import Link from "next/link";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { toISODate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/common";

export default async function CalendarPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const [{ data: schedules }, { data: tasks }, { data: exams }, { data: subjects }] =
    await Promise.all([
      supabase.from("study_schedules").select("*").eq("user_id", user.id),
      supabase.from("tasks").select("id, title, due_date, status").eq("user_id", user.id).not("due_date", "is", null),
      supabase.from("exams").select("id, name, exam_date, color").eq("user_id", user.id).not("exam_date", "is", null),
      supabase.from("subjects").select("id, color").eq("user_id", user.id),
    ]);

  const subjectColors = new Map((subjects ?? []).map((s) => [s.id, s.color]));
  const todayStr = toISODate(now);

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Calendar — ${format(now, "MMMM yyyy")}`}
        description="Unified monthly view of scheduled study blocks, task deadlines, and examination dates."
        actions={
          <Button size="sm" asChild>
            <Link href="/planner">Open Study Planner</Link>
          </Button>
        }
      />

      <div className="overflow-x-auto">
        <div className="min-w-[700px] grid grid-cols-7 gap-px rounded-xl border border-border bg-border overflow-hidden">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div key={day} className="bg-muted/60 px-2 py-2 text-center text-[11px] font-semibold text-muted-foreground">
              {day}
            </div>
          ))}
          {days.map((day) => {
            const key = toISODate(day);
            const inMonth = isSameMonth(day, now);
            const isToday = key === todayStr;
            const daySchedules = (schedules ?? []).filter((s) => s.scheduled_date === key);
            const dayTasks = (tasks ?? []).filter((t) => t.due_date === key && t.status !== "done");
            const dayExams = (exams ?? []).filter((e) => e.exam_date === key);

            return (
              <div
                key={key}
                className={`min-h-[104px] p-2 space-y-1 ${
                  inMonth ? "bg-card" : "bg-muted/20 opacity-60"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold tabular-nums inline-flex h-5 w-5 items-center justify-center rounded-full ${
                    isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                  }`}
                >
                  {format(day, "d")}
                </div>

                {dayExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded px-1.5 py-0.5 text-[10px] font-semibold truncate text-white"
                    style={{ backgroundColor: ex.color }}
                  >
                    EXAM: {ex.name}
                  </div>
                ))}

                {daySchedules.slice(0, 2).map((s) => (
                  <div
                    key={s.id}
                    className="rounded bg-muted px-1.5 py-0.5 text-[10px] truncate border-l-2"
                    style={{ borderLeftColor: (s.subject_id && subjectColors.get(s.subject_id)) || "#6366F1" }}
                  >
                    {s.start_time.slice(0, 5)} {s.title}
                  </div>
                ))}

                {dayTasks.slice(0, 2).map((t) => (
                  <div key={t.id} className="rounded bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] truncate">
                    • {t.title}
                  </div>
                ))}

                {daySchedules.length + dayTasks.length > 4 && (
                  <div className="text-[9px] text-muted-foreground">
                    +{daySchedules.length + dayTasks.length - 4} more
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
