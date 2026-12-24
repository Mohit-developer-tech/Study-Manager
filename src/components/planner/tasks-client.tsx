"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckSquare, Loader2, Plus, RotateCcw, Trash2, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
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
import { EmptyState, PageHeader, PriorityBadge, StatusPill } from "@/components/shared/common";
import {
  createTaskAction,
  deleteTaskAction,
  rescheduleOverdueTasksAction,
  updateTaskStatusAction,
} from "@/lib/actions/planning";
import { formatMinutes, toISODate } from "@/lib/utils";
import type { Priority, Subject, Task, TaskStatus } from "@/lib/types/database";

export function TasksClient({
  initialTasks,
  subjects,
}: {
  initialTasks: Task[];
  subjects: Subject[];
}) {
  const router = useRouter();
  const today = toISODate();

  const [filterStatus, setFilterStatus] = useState<string>("active");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("none");
  const [priority, setPriority] = useState<Priority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [dueDate, setDueDate] = useState(today);
  const [estimatedMin, setEstimatedMin] = useState(45);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const overdueCount = initialTasks.filter(
    (t) => t.status !== "done" && t.due_date && t.due_date < today
  ).length;

  const filtered = useMemo(() => {
    return initialTasks.filter((t) => {
      if (filterStatus === "active" && t.status === "done") return false;
      if (filterStatus === "backlog" && t.status !== "backlog") return false;
      if (filterStatus === "overdue" && !(t.status !== "done" && t.due_date && t.due_date < today)) return false;
      if (filterStatus === "done" && t.status !== "done") return false;
      if (filterSubject !== "all" && t.subject_id !== filterSubject) return false;
      return true;
    });
  }, [initialTasks, filterStatus, filterSubject, today]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createTaskAction({
      title,
      description,
      subject_id: subjectId === "none" ? null : subjectId,
      priority,
      status,
      due_date: dueDate || null,
      estimated_minutes: estimatedMin,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not create task.");
      return;
    }
    toast.success("Task created.");
    setTitle("");
    setDescription("");
    setModalOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks & Backlogs"
        description="Track priority tasks, overdue items, and study backlogs across all subjects."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/export?format=csv&scope=tasks">
                <Download className="h-3.5 w-3.5" /> CSV
              </a>
            </Button>
            {overdueCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await rescheduleOverdueTasksAction(today);
                  if (res.ok) {
                    toast.success(`Rescheduled ${res.data?.moved ?? 0} overdue tasks to today.`);
                    router.refresh();
                  }
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reschedule Overdue ({overdueCount})
              </Button>
            )}
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Task
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["active", "Active"],
            ["overdue", `Overdue (${overdueCount})`],
            ["backlog", "Backlog"],
            ["done", "Completed"],
            ["all", "All"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={filterStatus === key ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setFilterStatus(key)}
          >
            {label}
          </Button>
        ))}

        <Select value={filterSubject} onValueChange={setFilterSubject}>
          <SelectTrigger className="h-8 w-[160px] text-xs ml-auto">
            <SelectValue placeholder="All subjects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No tasks here"
          description="Create tasks with priorities, due dates, and estimated durations to plan your day."
          actionLabel="Add Task"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const sub = task.subject_id ? subjectMap.get(task.subject_id) : null;
            const isOverdue = task.status !== "done" && task.due_date && task.due_date < today;
            return (
              <Card key={task.id} className="hover:border-border/90">
                <CardContent className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={task.status === "done"}
                      onChange={async (e) => {
                        await updateTaskStatusAction(task.id, e.target.checked ? "done" : "todo");
                        router.refresh();
                      }}
                      className="mt-0.5 h-4 w-4 rounded accent-primary cursor-pointer"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className={`text-sm font-medium ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                        {task.title}
                      </div>
                      {task.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
                      )}
                      <div className="flex items-center gap-2 flex-wrap">
                        {sub && (
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: `${sub.color}1A`, color: sub.color }}
                          >
                            {sub.name}
                          </span>
                        )}
                        <PriorityBadge priority={task.priority} />
                        {task.due_date && (
                          <span className={`inline-flex items-center gap-1 text-[10px] tabular-nums ${isOverdue ? "text-rose-400 font-medium" : "text-muted-foreground"}`}>
                            <CalendarDays className="h-3 w-3" /> {task.due_date}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {formatMinutes(task.estimated_minutes)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Select
                      value={task.status}
                      onValueChange={async (v) => {
                        await updateTaskStatusAction(task.id, v as TaskStatus);
                        router.refresh();
                      }}
                    >
                      <SelectTrigger className="h-7 w-[112px] text-[11px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="backlog">Backlog</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>
                    <StatusPill status={task.status} />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-rose-400"
                      onClick={async () => {
                        await deleteTaskAction(task.id);
                        router.refresh();
                      }}
                      aria-label="Delete task"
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Solve 5 sliding window problems" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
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
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="backlog">Backlog</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Due date</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Est. min</Label>
                <Input type="number" min={0} value={estimatedMin} onChange={(e) => setEstimatedMin(Number(e.target.value))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
