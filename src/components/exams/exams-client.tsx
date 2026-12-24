"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { differenceInCalendarDays } from "date-fns";
import { ArrowRight, GraduationCap, Plus, Trash2 } from "lucide-react";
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
import { PageHeader } from "@/components/shared/common";
import { createExamAction, deleteExamAction } from "@/lib/actions/prep";
import { safePercent } from "@/lib/utils";
import type { Exam, MockTest } from "@/lib/types/database";

export function ExamsClient({
  exams,
  mockTests,
  canEdit = true,
}: {
  exams: Exam[];
  mockTests: MockTest[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [examDate, setExamDate] = useState("");
  const [targetScore, setTargetScore] = useState("");
  const [maxScore, setMaxScore] = useState("");
  const [dailyTarget, setDailyTarget] = useState(120);
  const [stages, setStages] = useState("Prelims, Mains, Revision");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#06B6D4");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createExamAction({
      name,
      short_code: shortCode,
      exam_date: examDate || null,
      target_score: targetScore ? Number(targetScore) : null,
      max_score: maxScore ? Number(maxScore) : null,
      daily_study_target_minutes: dailyTarget,
      stages: stages.split(",").map((s) => s.trim()).filter(Boolean),
      description,
      color,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to create exam.");
      return;
    }
    setOpen(false);
    setName("");
    toast.success("Exam workspace created.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Center"
        description="Dedicated preparation workspaces for GATE CSE, MPSC, and custom exams. Enter your own official exam dates, syllabus weightages, and PYQ targets."
        actions={
          canEdit ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href="/mock-tests">Mock Tests &amp; Mistakes</Link>
              </Button>
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Exam
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              Read-only view
            </span>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {exams.map((exam) => {
          const daysLeft = exam.exam_date
            ? differenceInCalendarDays(new Date(exam.exam_date), new Date())
            : null;
          const pyqPct = safePercent(exam.pyq_completed, exam.pyq_total);
          const examMocks = mockTests.filter((m) => m.exam_id === exam.id);
          const avgAccuracy =
            examMocks.length > 0
              ? Math.round(
                  examMocks.reduce((sum, m) => sum + Number(m.accuracy_percent), 0) /
                    examMocks.length
                )
              : 0;

          return (
            <Card key={exam.id} className="hover:border-primary/40 transition-colors">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${exam.color}1A`, color: exam.color }}
                    >
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold">{exam.name}</h3>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {daysLeft !== null
                          ? daysLeft >= 0
                            ? `${daysLeft} days remaining (${exam.exam_date})`
                            : `Exam passed (${exam.exam_date})`
                          : "No exam date set — add your official date"}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-rose-400"
                    onClick={async () => {
                      await deleteExamAction(exam.id);
                      router.refresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {exam.description && (
                  <p className="text-xs text-muted-foreground">{exam.description}</p>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-3 text-center">
                  <div>
                    <div className="text-sm font-semibold tabular-nums">{examMocks.length}</div>
                    <div className="text-[10px] text-muted-foreground">Mocks Logged</div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold tabular-nums">{avgAccuracy}%</div>
                    <div className="text-[10px] text-muted-foreground">Avg Accuracy</div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold tabular-nums">
                      {exam.pyq_completed}/{exam.pyq_total}
                    </div>
                    <div className="text-[10px] text-muted-foreground">PYQs Done</div>
                  </div>
                </div>

                {exam.pyq_total > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>PYQ Completion</span>
                      <span className="tabular-nums">{pyqPct}%</span>
                    </div>
                    <Progress value={pyqPct} indicatorColor={exam.color} />
                  </div>
                )}

                {Array.isArray(exam.stages) && exam.stages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {exam.stages.map((st, idx) => (
                      <span key={idx} className="rounded border border-border bg-muted/40 px-2 py-0.5 text-[10px]">
                        {st}
                      </span>
                    ))}
                  </div>
                )}

                <Button variant="outline" size="sm" className="w-full h-8 text-xs" asChild>
                  <Link href={`/exams/${exam.id}`}>
                    Open Exam Workspace <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Exam Workspace</DialogTitle>
            <DialogDescription>Enter verified details from the official exam notification.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <Label>Exam Name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. GATE CSE 2027" />
              </div>
              <div className="space-y-1">
                <Label>Short Code</Label>
                <Input value={shortCode} onChange={(e) => setShortCode(e.target.value)} placeholder="GATE" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Exam Date (optional)</Label>
                <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Daily Target (min)</Label>
                <Input type="number" min={0} value={dailyTarget} onChange={(e) => setDailyTarget(Number(e.target.value))} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Target Score</Label>
                <Input type="number" value={targetScore} onChange={(e) => setTargetScore(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Max Score</Label>
                <Input type="number" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Color</Label>
                <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 p-1" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Stages (comma-separated)</Label>
              <Input value={stages} onChange={(e) => setStages(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Notes / Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit">Create Exam</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
