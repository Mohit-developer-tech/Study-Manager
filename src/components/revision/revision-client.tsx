"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { EmptyState, PageHeader, StatCard } from "@/components/shared/common";
import {
  rescheduleRevisionAction,
  reviewRevisionItemAction,
  toggleRevisionActiveAction,
} from "@/lib/actions/knowledge";
import { toISODate } from "@/lib/utils";
import type { RevisionHistory, RevisionItem, RevisionRating, Subject, Topic } from "@/lib/types/database";

export function RevisionClient({
  items,
  history,
  topics,
  subjects,
  intervals,
}: {
  items: RevisionItem[];
  history: RevisionHistory[];
  topics: Topic[];
  subjects: Subject[];
  intervals: number[];
}) {
  const router = useRouter();
  const today = toISODate();
  const [rescheduleMap, setRescheduleMap] = useState<Record<string, string>>({});

  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const overdue = items.filter((r) => r.is_active && r.next_review_date < today);
  const dueToday = items.filter((r) => r.is_active && r.next_review_date === today);
  const upcoming = items.filter((r) => r.is_active && r.next_review_date > today);
  const weak = items.filter((r) => r.lapses >= 1 || r.last_rating === "again" || r.last_rating === "hard");
  const strong = items.filter((r) => r.repetitions >= 2 && (r.last_rating === "good" || r.last_rating === "easy"));

  const handleRate = async (id: string, rating: RevisionRating) => {
    const res = await reviewRevisionItemAction(id, rating);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to record revision.");
      return;
    }
    toast.success(`Rated "${rating}". Next review scheduled in ${res.data?.intervalDays} day(s).`);
    router.refresh();
  };

  const renderCard = (item: RevisionItem) => {
    const topic = topicMap.get(item.topic_id);
    const sub = item.subject_id ? subjectMap.get(item.subject_id) : null;
    const isOverdue = item.next_review_date < today;
    return (
      <Card key={item.id}>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold">{topic?.title ?? "Topic"}</span>
                {sub && (
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                    style={{ backgroundColor: `${sub.color}1A`, color: sub.color }}
                  >
                    {sub.name}
                  </span>
                )}
                {isOverdue && (
                  <span className="rounded bg-rose-500/15 text-rose-400 px-1.5 py-0.5 text-[10px] font-medium">
                    Overdue
                  </span>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                Due: {item.next_review_date} • Interval: {item.interval_days}d • Ease: {Number(item.ease_factor).toFixed(2)} • Reps: {item.repetitions} • Lapses: {item.lapses}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">Auto</span>
              <Switch
                checked={item.is_active}
                onCheckedChange={async (checked) => {
                  await toggleRevisionActiveAction(item.id, checked);
                  router.refresh();
                }}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border/60">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  ["again", "Again", "border-rose-500/40 text-rose-400 hover:bg-rose-500/10"],
                  ["hard", "Hard", "border-amber-500/40 text-amber-400 hover:bg-amber-500/10"],
                  ["good", "Good", "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"],
                  ["easy", "Easy", "border-blue-500/40 text-blue-400 hover:bg-blue-500/10"],
                ] as const
              ).map(([rating, label, cls]) => (
                <Button
                  key={rating}
                  variant="outline"
                  size="sm"
                  className={`h-7 px-3 text-xs ${cls}`}
                  onClick={() => handleRate(item.id, rating)}
                >
                  {label}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="date"
                className="h-7 w-36 text-[11px]"
                value={rescheduleMap[item.id] ?? item.next_review_date}
                onChange={(e) =>
                  setRescheduleMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
              />
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-[11px]"
                onClick={async () => {
                  const target = rescheduleMap[item.id];
                  if (!target) return;
                  await rescheduleRevisionAction(item.id, target);
                  toast.success(`Rescheduled to ${target}`);
                  router.refresh();
                }}
              >
                Move
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revision Center"
        description={`Spaced repetition powered by your configured intervals: Day ${intervals.join(" → ")}. Complete any topic to auto-schedule it here.`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <StatCard label="Today" value={dueToday.length} accent="#6366F1" />
        <StatCard label="Overdue" value={overdue.length} accent="#F43F5E" />
        <StatCard label="Upcoming" value={upcoming.length} accent="#3B82F6" />
        <StatCard label="Weak Topics" value={weak.length} accent="#F59E0B" />
        <StatCard label="Strong Topics" value={strong.length} accent="#10B981" />
      </div>

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Due &amp; Overdue ({overdue.length + dueToday.length})</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="weak">Weak ({weak.length})</TabsTrigger>
          <TabsTrigger value="strong">Strong ({strong.length})</TabsTrigger>
          <TabsTrigger value="history">History ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="space-y-3">
          {overdue.length + dueToday.length === 0 ? (
            <EmptyState
              icon={<RotateCcw className="h-5 w-5" />}
              title="No revisions due today"
              description="Complete topics inside any Subject Workspace to automatically populate your spaced repetition queue."
              actionLabel="Go to Subjects"
              actionHref="/subjects"
            />
          ) : (
            [...overdue, ...dueToday].map(renderCard)
          )}
        </TabsContent>

        <TabsContent value="upcoming" className="space-y-3">
          {upcoming.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">No upcoming scheduled revisions.</p>
          ) : (
            upcoming.map(renderCard)
          )}
        </TabsContent>

        <TabsContent value="weak" className="space-y-3">
          {weak.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">No weak topics flagged yet.</p>
          ) : (
            weak.map(renderCard)
          )}
        </TabsContent>

        <TabsContent value="strong" className="space-y-3">
          {strong.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">Keep reviewing topics consistently to promote them here.</p>
          ) : (
            strong.map(renderCard)
          )}
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Revision History</CardTitle>
              <CardDescription>Recent spaced repetition review log.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No reviews recorded yet.</p>
              ) : (
                history.map((h) => (
                  <div key={h.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                    <div>
                      <div className="font-medium">{(h.topic_id && topicMap.get(h.topic_id)?.title) || "Topic"}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {new Date(h.reviewed_at).toLocaleString()} • {h.previous_interval_days}d → {h.new_interval_days}d
                      </div>
                    </div>
                    <span className="capitalize font-semibold text-primary">{h.rating}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
