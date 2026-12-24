"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, Trash2, Edit2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, SubjectIcon } from "@/components/shared/common";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { formatHoursDecimal } from "@/lib/utils";
import {
  createSubjectAction,
  deleteSubjectAction,
  updateSubjectAction,
} from "@/lib/actions/subjects";
import type { SubjectSummary } from "@/lib/types/database";

const COLORS = [
  "#A855F7",
  "#3B82F6",
  "#10B981",
  "#F97316",
  "#F59E0B",
  "#06B6D4",
  "#6366F1",
  "#EC4899",
];

const ICONS = [
  "BrainCircuit",
  "Cloud",
  "Globe",
  "Code2",
  "Landmark",
  "GraduationCap",
  "Database",
  "Cpu",
  "Shield",
  "Terminal",
  "BookOpen",
  "Layers",
];

export function SubjectsClient({
  subjects,
  canEdit = true,
}: {
  subjects: SubjectSummary[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjectSummary | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#6366F1");
  const [icon, setIcon] = useState("BookOpen");
  const [priority, setPriority] = useState(3);
  const [targetHours, setTargetHours] = useState(6);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setColor("#6366F1");
    setIcon("BookOpen");
    setPriority(3);
    setTargetHours(6);
    setModalOpen(true);
  };

  const openEdit = (sub: SubjectSummary) => {
    setEditing(sub);
    setName(sub.name);
    setDescription(sub.description);
    setColor(sub.color);
    setIcon(sub.icon);
    setPriority(sub.priority);
    setTargetHours(Number(sub.target_hours_per_week));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name,
      description,
      color,
      icon,
      priority,
      target_hours_per_week: targetHours,
    };
    const res = editing
      ? await updateSubjectAction(editing.id, payload)
      : await createSubjectAction(payload);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not save subject.");
      return;
    }
    toast.success(editing ? "Subject updated." : "Subject created.");
    setModalOpen(false);
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    const res = await deleteSubjectAction(deleteTarget.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not delete subject.");
      return;
    }
    toast.success("Subject deleted.");
    setDeleteTarget(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Subjects"
        description="Manage your learning domains, priorities, weekly targets, and dedicated workspaces."
        actions={
          canEdit ? (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" /> New Subject
            </Button>
          ) : (
            <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              Read-only view
            </span>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {subjects.map((sub) => (
          <Card key={sub.id} className="group hover:border-primary/40 transition-colors">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${sub.color}1A`, color: sub.color }}
                  >
                    <SubjectIcon name={sub.icon} color={sub.color} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{sub.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Priority P{sub.priority} • {sub.target_hours_per_week}h/wk target
                    </div>
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(sub)} aria-label={`Edit ${sub.name}`}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-rose-400 hover:text-rose-500"
                      onClick={() => setDeleteTarget(sub)}
                      aria-label={`Delete ${sub.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {sub.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">{sub.description}</p>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {sub.completed_topics} of {sub.total_topics} topics completed
                  </span>
                  <span className="font-semibold tabular-nums" style={{ color: sub.color }}>
                    {sub.progress_percent}%
                  </span>
                </div>
                <Progress value={sub.progress_percent} indicatorColor={sub.color} />
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                <span className="tabular-nums">{formatHoursDecimal(sub.study_minutes)} studied</span>
                <span className="tabular-nums">{sub.pending_tasks} pending tasks</span>
                <span className="tabular-nums">{sub.needs_revision_topics} to revise</span>
              </div>

              <Button variant="outline" size="sm" className="w-full h-8 text-xs" asChild>
                <Link href={`/subjects/${sub.slug}`}>
                  Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Subject" : "Create New Subject"}</DialogTitle>
            <DialogDescription>
              Configure accent color, priority (1–5), and weekly target hours.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. System Design" required />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Scope and goals..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Priority (1–5)</Label>
                <Input type="number" min={1} max={5} value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Weekly target (hours)</Label>
                <Input type="number" min={0} max={100} step={0.5} value={targetHours} onChange={(e) => setTargetHours(Number(e.target.value))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Accent Color</Label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      color === c ? "border-foreground scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Icon</Label>
              <div className="grid grid-cols-6 gap-2">
                {ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`flex h-9 items-center justify-center rounded-md border transition-colors ${
                      icon === ic ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                    }`}
                    aria-label={`Select icon ${ic}`}
                  >
                    <SubjectIcon name={ic} color={icon === ic ? color : undefined} />
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" type="submit" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? "Save Changes" : "Create Subject"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This will remove the subject and all of its modules and topics. Linked notes/resources will remain safely unlinked."
        confirmLabel="Delete Subject"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
