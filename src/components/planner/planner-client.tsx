"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format, startOfWeek, addDays } from "date-fns";
import {
  CalendarClock,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { PageHeader, StatusPill } from "@/components/shared/common";
import {
  createScheduleAction,
  deleteScheduleAction,
  generateSmartScheduleAction,
  generateWeeklySmartScheduleAction,
  moveScheduleDateAction,
  updateScheduleStatusAction,
} from "@/lib/actions/planning";
import { formatMinutes, toISODate } from "@/lib/utils";
import type { StudySchedule, Subject } from "@/lib/types/database";

export function PlannerClient({
  schedules,
  subjects,
  dailyTargetMinutes,
}: {
  schedules: StudySchedule[];
  subjects: Subject[];
  dailyTargetMinutes: number;
}) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(toISODate());
  const [addOpen, setAddOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("none");
  const [dateInput, setDateInput] = useState(selectedDate);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const weekStart = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    return startOfWeek(new Date(y, m - 1, d), { weekStartsOn: 1 });
  }, [selectedDate]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => toISODate(addDays(weekStart, i))),
    [weekStart]
  );

  const daySlots = schedules
    .filter((s) => s.scheduled_date === selectedDate)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const dayTotalMinutes = daySlots.reduce((sum, s) => sum + s.duration_minutes, 0);

  const handleSmartGenerate = async (scope: "day" | "week") => {
    setGenerating(true);
    const res =
      scope === "day"
        ? await generateSmartScheduleAction(selectedDate)
        : await generateWeeklySmartScheduleAction(weekDays[0]);
    setGenerating(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to generate schedule.");
      return;
    }
    const created = res.data?.created ?? 0;
    if (created === 0) {
      toast.info("No open time slots needed for this selection (or it is configured as a rest day).");
    } else {
      toast.success(`Generated ${created} non-overlapping study block${created === 1 ? "" : "s"}.`);
    }
    router.refresh();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createScheduleAction({
      title,
      subject_id: subjectId === "none" ? null : subjectId,
      scheduled_date: dateInput,
      start_time: startTime,
      end_time: endTime,
      status: "planned",
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not add session.");
      return;
    }
    toast.success("Study block scheduled.");
    setTitle("");
    setAddOpen(false);
    router.refresh();
  };

  const handleDropOnDay = async (targetDate: string) => {
    if (!draggedId) return;
    const res = await moveScheduleDateAction(draggedId, targetDate);
    setDraggedId(null);
    if (!res.ok) {
      toast.error(res.error ?? "Cannot move block.");
      return;
    }
    toast.success(`Moved to ${targetDate}`);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study Planner"
        description="Plan non-overlapping study blocks manually, drag-and-drop across days, or auto-generate using priority, exam dates, and overdue revisions."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={generating}
              onClick={() => handleSmartGenerate("day")}
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-primary" />}
              Smart Plan Day
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={generating}
              onClick={() => handleSmartGenerate("week")}
            >
              <Sparkles className="h-3.5 w-3.5" /> Smart Plan Week
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setDateInput(selectedDate);
                setAddOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Block
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              const [y, m, d] = selectedDate.split("-").map(Number);
              setSelectedDate(toISODate(addDays(new Date(y, m - 1, d), -1)));
            }}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-8 w-40 text-xs"
          />
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              const [y, m, d] = selectedDate.split("-").map(Number);
              setSelectedDate(toISODate(addDays(new Date(y, m - 1, d), 1)));
            }}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setSelectedDate(toISODate())}>
            Today
          </Button>
        </div>

        <div className="text-xs text-muted-foreground tabular-nums">
          Scheduled: <span className="font-semibold text-foreground">{formatMinutes(dayTotalMinutes)}</span> /{" "}
          {formatMinutes(dailyTargetMinutes)} target
        </div>
      </div>

      <Tabs defaultValue="weekly">
        <TabsList>
          <TabsTrigger value="daily">Daily Timeline</TabsTrigger>
          <TabsTrigger value="weekly">Weekly Board (Drag &amp; Drop)</TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="space-y-3">
          {daySlots.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <CalendarClock className="h-8 w-8 mx-auto text-muted-foreground" />
                <div className="text-sm font-medium">No study blocks planned for {selectedDate}</div>
                <p className="text-xs text-muted-foreground">
                  Click &ldquo;Smart Plan Day&rdquo; to auto-allocate time or add a block manually.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {daySlots.map((slot) => {
                const sub = slot.subject_id ? subjectMap.get(slot.subject_id) : null;
                return (
                  <Card key={slot.id}>
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="h-10 w-1 rounded-full shrink-0"
                          style={{ backgroundColor: sub?.color ?? "#6366F1" }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{slot.title}</span>
                            {slot.is_auto_generated && (
                              <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                Smart
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                            {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)} • {formatMinutes(slot.duration_minutes)}
                            {sub ? ` • ${sub.name}` : ""}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusPill status={slot.status} />
                        {slot.status !== "completed" && (
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-emerald-400"
                            onClick={async () => {
                              await updateScheduleStatusAction(slot.id, "completed");
                              router.refresh();
                            }}
                            aria-label="Mark completed"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-400"
                          onClick={async () => {
                            await deleteScheduleAction(slot.id);
                            router.refresh();
                          }}
                          aria-label="Delete block"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="weekly">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {weekDays.map((dayStr) => {
              const slots = schedules
                .filter((s) => s.scheduled_date === dayStr)
                .sort((a, b) => a.start_time.localeCompare(b.start_time));
              const [y, m, d] = dayStr.split("-").map(Number);
              const dt = new Date(y, m - 1, d);
              const isToday = dayStr === toISODate();
              return (
                <div
                  key={dayStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDay(dayStr)}
                  className={`rounded-xl border p-2.5 min-h-[220px] flex flex-col gap-2 transition-colors ${
                    isToday ? "border-primary/60 bg-primary/5" : "border-border bg-card/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDate(dayStr)}
                    className="flex items-center justify-between text-left px-1 pb-1 border-b border-border/60"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {format(dt, "EEE")}
                    </span>
                    <span className={`text-xs font-semibold tabular-nums ${isToday ? "text-primary" : ""}`}>
                      {format(dt, "d")}
                    </span>
                  </button>
                  <div className="space-y-1.5 flex-1">
                    {slots.map((slot) => {
                      const sub = slot.subject_id ? subjectMap.get(slot.subject_id) : null;
                      return (
                        <div
                          key={slot.id}
                          draggable
                          onDragStart={() => setDraggedId(slot.id)}
                          className="cursor-grab rounded-md border border-border bg-card p-2 text-[11px] space-y-0.5 hover:border-primary/50"
                          style={{ borderLeftWidth: 3, borderLeftColor: sub?.color ?? "#6366F1" }}
                        >
                          <div className="font-medium leading-tight line-clamp-2">{slot.title}</div>
                          <div className="text-[10px] text-muted-foreground tabular-nums">
                            {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Tip: Drag any study block to another day column to reschedule it. Overlap conflicts are blocked automatically.
          </p>
        </TabsContent>
      </Tabs>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Study Block</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. GATE OS — Deadlocks" />
            </div>
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Start</Label>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>End</Label>
                <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Schedule
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
