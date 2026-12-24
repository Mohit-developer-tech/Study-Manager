"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/primitives";
import {
  addExamSubjectAction,
  deleteExamSubjectAction,
  updateExamAction,
  updateExamSubjectAction,
} from "@/lib/actions/prep";
import type { Exam, ExamSubject } from "@/lib/types/database";

export function ExamDetailClient({
  exam,
  syllabusRows,
  canEdit = true,
}: {
  exam: Exam;
  syllabusRows: ExamSubject[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [examDate, setExamDate] = useState(exam.exam_date ?? "");
  const [targetScore, setTargetScore] = useState(exam.target_score?.toString() ?? "");
  const [maxScore, setMaxScore] = useState(exam.max_score?.toString() ?? "");
  const [pyqDone, setPyqDone] = useState(exam.pyq_completed);
  const [pyqTotal, setPyqTotal] = useState(exam.pyq_total);
  const [notes, setNotes] = useState(exam.notes);

  const [newTopic, setNewTopic] = useState("");
  const [newWeight, setNewWeight] = useState(10);
  const newComp = 0;

  const saveMeta = async () => {
    const res = await updateExamAction(exam.id, {
      exam_date: examDate || null,
      target_score: targetScore ? Number(targetScore) : null,
      max_score: maxScore ? Number(maxScore) : null,
      pyq_completed: pyqDone,
      pyq_total: pyqTotal,
      notes,
    });
    if (res.ok) {
      toast.success("Exam details saved.");
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  const weakSubjects = syllabusRows.filter((r) => r.weightage_percent >= 5 && r.completion_percent < 50);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 pb-4 border-b border-border/70">
        <Link href="/exams" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Exam Center
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{exam.name}</h1>
        <p className="text-xs text-muted-foreground">{exam.description}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Exam Parameters</CardTitle>
          <CardDescription>Configure your official date, target score, and PYQ tracking.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label>Exam Date</Label>
              <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Target Score</Label>
              <Input type="number" value={targetScore} onChange={(e) => setTargetScore(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Max Score</Label>
              <Input type="number" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>PYQs Completed</Label>
              <Input type="number" min={0} value={pyqDone} onChange={(e) => setPyqDone(Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label>Total PYQs</Label>
              <Input type="number" min={0} value={pyqTotal} onChange={(e) => setPyqTotal(Number(e.target.value))} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Exam Strategy Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key reminders, formula sheet priorities..." />
          </div>
          {canEdit && (
            <Button size="sm" onClick={saveMeta}>
              <Save className="h-3.5 w-3.5" /> Save Changes
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>User-Entered Topic Weightage &amp; Syllabus Tracker</CardTitle>
          <CardDescription>
            Enter weightages from your preferred analysis. Weak areas (weightage ≥ 5%, completion &lt; 50%): {weakSubjects.length}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await addExamSubjectAction({
                exam_id: exam.id,
                topic_name: newTopic,
                weightage_percent: newWeight,
                completion_percent: newComp,
              });
              if (res.ok) {
                setNewTopic("");
                toast.success("Topic added.");
                router.refresh();
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <Input
              className="sm:col-span-2 h-8 text-xs"
              placeholder="Topic / Subject name (e.g. Operating Systems)"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              required
            />
            <Input
              type="number"
              min={0}
              max={100}
              className="h-8 text-xs"
              placeholder="Weight %"
              value={newWeight}
              onChange={(e) => setNewWeight(Number(e.target.value))}
            />
            <Button size="sm" className="h-8 text-xs" type="submit">
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </form>

          <div className="space-y-2.5">
            {syllabusRows.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                No syllabus weightages entered yet.
              </p>
            ) : (
              syllabusRows.map((row) => {
                const isWeak = row.weightage_percent >= 5 && row.completion_percent < 50;
                return (
                  <div key={row.id} className="rounded-lg border border-border p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">{row.topic_name}</span>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          Weight: {row.weightage_percent}%
                        </span>
                        {isWeak && (
                          <span className="rounded bg-amber-500/15 text-amber-400 px-1.5 py-0.5 text-[10px] font-medium">
                            Weak Area
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          defaultValue={row.completion_percent}
                          className="h-7 w-16 text-[11px]"
                          onBlur={async (e) => {
                            await updateExamSubjectAction(row.id, exam.id, {
                              completion_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            });
                            router.refresh();
                          }}
                        />
                        <span className="text-[11px] text-muted-foreground">%</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-400"
                          onClick={async () => {
                            await deleteExamSubjectAction(row.id, exam.id);
                            router.refresh();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <Progress value={Number(row.completion_percent)} indicatorColor={isWeak ? "#F59E0B" : exam.color} />
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
