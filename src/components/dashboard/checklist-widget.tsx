"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createTaskAction, updateTaskStatusAction } from "@/lib/actions/planning";
import { safePercent, toISODate } from "@/lib/utils";
import type { Priority, Subject, Task } from "@/lib/types/database";

const PRIORITY_PILLS: Record<string, string> = {
  critical: "bg-[#482833] text-[#ffb2bd]",
  high: "bg-[#482833] text-[#ffb2bd]",
  medium: "bg-[#413322] text-[#f7cf88]",
  low: "bg-[#203a35] text-[#9ce4ca]",
};

export function ChecklistWidget({
  initialTasks,
  subjects,
  totalTaskCount,
  doneTaskCount,
}: {
  initialTasks: Task[];
  subjects: Subject[];
  totalTaskCount: number;
  doneTaskCount: number;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "none");
  const [priority, setPriority] = useState<Priority>("medium");
  const [saving, setSaving] = useState(false);

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const localDoneDelta = tasks.reduce((acc, t) => {
    const orig = initialTasks.find((o) => o.id === t.id);
    if (!orig) return acc;
    if (orig.status !== "done" && t.status === "done") return acc + 1;
    if (orig.status === "done" && t.status !== "done") return acc - 1;
    return acc;
  }, 0);

  const doneCount = Math.max(0, doneTaskCount + localDoneDelta);
  const pct = safePercent(doneCount, Math.max(totalTaskCount, tasks.length));

  const toggle = async (task: Task) => {
    const next = task.status === "done" ? "todo" : "done";
    setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
    const res = await updateTaskStatusAction(task.id, next);
    if (!res.ok) {
      setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
      toast.error(res.error ?? "Failed to update task.");
      return;
    }
    router.refresh();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await createTaskAction({
      title: title.trim(),
      subject_id: subjectId === "none" ? null : subjectId,
      priority,
      status: "todo",
      due_date: toISODate(),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not add task.");
      return;
    }
    setTitle("");
    setAddOpen(false);
    toast.success("Task added.");
    router.refresh();
  };

  return (
    <section className="rounded-2xl border border-line bg-panel min-w-0 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Today&apos;s checklist</h2>
          <p className="mt-0.5 text-sm text-muted-foreground" aria-live="polite">
            {doneCount} of {totalTaskCount} completed
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-accent/40 bg-accent/10 px-2.5 text-xs font-medium text-accent hover:bg-hover"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
          <Link
            href="/tasks"
            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-accent hover:bg-hover"
          >
            All tasks <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Tasks completed"
        aria-valuenow={doneCount}
        aria-valuemax={Math.max(1, totalTaskCount)}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-cell"
      >
        <div
          className="h-full rounded-full bg-[#a98bff] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-2">
        {tasks.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm text-muted-foreground">No tasks scheduled yet.</p>
            <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add your first task
            </Button>
          </div>
        ) : (
          tasks.slice(0, 4).map((t) => {
            const sub = t.subject_id ? subjectMap.get(t.subject_id) : null;
            const isDone = t.status === "done";
            return (
              <div
                key={t.id}
                className="flex min-h-[60px] items-center gap-3 border-b border-line last:border-0"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-label={t.title}
                  aria-checked={isDone}
                  onClick={() => toggle(t)}
                  className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-hover"
                >
                  <span
                    className={`grid h-[18px] w-[18px] place-items-center rounded-[5px] border transition-colors ${
                      isDone
                        ? "border-[#a98bff] bg-[#a98bff] text-[#221238]"
                        : "border-muted-foreground"
                    }`}
                  >
                    {isDone && <Check className="h-3 w-3 stroke-[2.5]" />}
                  </span>
                </button>
                <div className="-ml-2 min-w-0 flex-1">
                  <div
                    className={`text-sm font-semibold truncate ${
                      isDone ? "text-muted-foreground line-through" : "text-ink"
                    }`}
                  >
                    {t.title}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {sub?.name ?? "General"}
                  </div>
                </div>
                {!isDone && (
                  <span
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold capitalize shrink-0 ${
                      PRIORITY_PILLS[t.priority] ?? PRIORITY_PILLS.medium
                    }`}
                  >
                    {t.priority}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-panel border-line">
          <DialogHeader>
            <DialogTitle className="font-display">Add a task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid gap-3.5">
            <div className="space-y-1">
              <Label>Task title</Label>
              <Input
                autoFocus
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Solve 5 sliding window problems"
                className="bg-canvas border-line"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Subject</Label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-xs text-ink"
                >
                  <option value="none">General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-xs text-ink"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Add task
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
