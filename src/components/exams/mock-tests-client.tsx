"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { FileCheck, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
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
import { EmptyState, PageHeader, StatCard, StatusPill } from "@/components/shared/common";
import {
  createMistakeAction,
  createMockTestAction,
  deleteMistakeAction,
  deleteMockTestAction,
  updateMistakeStatusAction,
} from "@/lib/actions/prep";
import { toISODate } from "@/lib/utils";
import type { Exam, Mistake, MistakeStatus, MistakeType, MockTest, Subject } from "@/lib/types/database";

export function MockTestsClient({
  mockTests,
  mistakes,
  exams,
  subjects,
}: {
  mockTests: MockTest[];
  mistakes: Mistake[];
  exams: Exam[];
  subjects: Subject[];
}) {
  const router = useRouter();
  const [testOpen, setTestOpen] = useState(false);
  const [mistakeOpen, setMistakeOpen] = useState(false);

  // Mock test form
  const [name, setName] = useState("");
  const [examId, setExamId] = useState("none");
  const [testDate, setTestDate] = useState(toISODate());
  const [maxMarks, setMaxMarks] = useState(100);
  const [obtainedMarks, setObtainedMarks] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [unattemptedCount, setUnattemptedCount] = useState(0);
  const [timeTaken, setTimeTaken] = useState(180);
  const [improvementNotes, setImprovementNotes] = useState("");

  // Mistake form
  const [question, setQuestion] = useState("");
  const [myAnswer, setMyAnswer] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [mistakeType, setMistakeType] = useState<MistakeType>("concept_gap");
  const [explanation, setExplanation] = useState("");
  const [mSubjectId, setMSubjectId] = useState("none");

  const avgScore =
    mockTests.length > 0
      ? (mockTests.reduce((s, m) => s + (m.obtained_marks / m.max_marks) * 100, 0) / mockTests.length).toFixed(1)
      : "0";
  const avgAccuracy =
    mockTests.length > 0
      ? (mockTests.reduce((s, m) => s + Number(m.accuracy_percent), 0) / mockTests.length).toFixed(1)
      : "0";

  const chartData = [...mockTests]
    .reverse()
    .map((m) => ({
      name: m.test_date.slice(5),
      scorePct: Math.round((Number(m.obtained_marks) / Number(m.max_marks)) * 100),
      accuracy: Math.round(Number(m.accuracy_percent)),
    }));

  const examMap = new Map(exams.map((e) => [e.id, e.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mock Tests & Mistake Notebook"
        description="Analyze mock scores, accuracy trends, and save incorrect questions for future revision."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setMistakeOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Mistake
            </Button>
            <Button size="sm" onClick={() => setTestOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Record Mock Test
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Tests Logged" value={mockTests.length} accent="#6366F1" />
        <StatCard label="Avg Score %" value={`${avgScore}%`} accent="#06B6D4" />
        <StatCard label="Avg Accuracy" value={`${avgAccuracy}%`} accent="#10B981" />
        <StatCard label="Open Mistakes" value={mistakes.filter((m) => m.status === "open").length} accent="#F43F5E" />
      </div>

      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Score &amp; Accuracy Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", fontSize: 12 }} />
                <Line type="monotone" dataKey="scorePct" name="Score %" stroke="#6366F1" strokeWidth={2} />
                <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="tests">
        <TabsList>
          <TabsTrigger value="tests">Mock Tests ({mockTests.length})</TabsTrigger>
          <TabsTrigger value="mistakes">Mistake Notebook ({mistakes.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tests" className="space-y-3">
          {mockTests.length === 0 ? (
            <EmptyState
              icon={<FileCheck className="h-5 w-5" />}
              title="No mock tests logged"
              description="Record your full-length or subject mock test results to track accuracy and score progression."
              actionLabel="Record Mock Test"
              onAction={() => setTestOpen(true)}
            />
          ) : (
            <div className="space-y-2.5">
              {mockTests.map((m) => (
                <Card key={m.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold">{m.name}</span>
                        {m.exam_id && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            {examMap.get(m.exam_id) || "Exam"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {m.test_date} • {m.obtained_marks}/{m.max_marks} marks • Accuracy: {m.accuracy_percent}% • C/I/U: {m.correct_count}/{m.incorrect_count}/{m.unattempted_count} • {m.time_taken_minutes}m
                      </div>
                      {m.improvement_notes && (
                        <p className="text-[11px] text-muted-foreground">{m.improvement_notes}</p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-rose-400 shrink-0"
                      onClick={async () => {
                        await deleteMockTestAction(m.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="mistakes" className="space-y-3">
          {mistakes.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="Mistake notebook is empty"
              description="Log incorrect mock or PYQ questions to review weak concepts before exam day."
              actionLabel="Add Mistake"
              onAction={() => setMistakeOpen(true)}
            />
          ) : (
            <div className="space-y-2.5">
              {mistakes.map((ms) => (
                <Card key={ms.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium">{ms.question}</div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <StatusPill status={ms.status} />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-400"
                          onClick={async () => {
                            await deleteMistakeAction(ms.id);
                            router.refresh();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-[11px] text-muted-foreground flex flex-wrap gap-3">
                      <span className="capitalize">Type: {ms.mistake_type.replace("_", " ")}</span>
                      {ms.subject_id && <span>Subject: {subjectMap.get(ms.subject_id)}</span>}
                      {ms.my_answer && <span>Mine: {ms.my_answer}</span>}
                      {ms.correct_answer && <span className="text-emerald-400">Correct: {ms.correct_answer}</span>}
                    </div>
                    {ms.explanation && <p className="text-xs text-muted-foreground">{ms.explanation}</p>}
                    <div className="pt-1">
                      <Select
                        value={ms.status}
                        onValueChange={async (v) => {
                          await updateMistakeStatusAction(ms.id, v as MistakeStatus);
                          router.refresh();
                        }}
                      >
                        <SelectTrigger className="h-7 w-[120px] text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="reviewed">Reviewed</SelectItem>
                          <SelectItem value="mastered">Mastered</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Mock Test Dialog */}
      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Mock Test</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await createMockTestAction({
                exam_id: examId === "none" ? null : examId,
                name,
                test_date: testDate,
                max_marks: maxMarks,
                obtained_marks: obtainedMarks,
                correct_count: correctCount,
                incorrect_count: incorrectCount,
                unattempted_count: unattemptedCount,
                time_taken_minutes: timeTaken,
                improvement_notes: improvementNotes,
              });
              if (res.ok) {
                setTestOpen(false);
                setName("");
                toast.success("Mock test recorded.");
                router.refresh();
              } else {
                toast.error(res.error);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Test Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Full Length Mock #1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Exam</Label>
                <Select value={examId} onValueChange={setExamId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">General</SelectItem>
                    {exams.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Obtained</Label>
                <Input type="number" step="0.25" value={obtainedMarks} onChange={(e) => setObtainedMarks(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Max Marks</Label>
                <Input type="number" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Time (min)</Label>
                <Input type="number" value={timeTaken} onChange={(e) => setTimeTaken(Number(e.target.value))} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Correct</Label>
                <Input type="number" min={0} value={correctCount} onChange={(e) => setCorrectCount(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Incorrect</Label>
                <Input type="number" min={0} value={incorrectCount} onChange={(e) => setIncorrectCount(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Unattempted</Label>
                <Input type="number" min={0} value={unattemptedCount} onChange={(e) => setUnattemptedCount(Number(e.target.value))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Mistakes &amp; Improvement Notes</Label>
              <Textarea value={improvementNotes} onChange={(e) => setImprovementNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setTestOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit">Save Mock Test</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mistake Dialog */}
      <Dialog open={mistakeOpen} onOpenChange={setMistakeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Mistake</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await createMistakeAction({
                question,
                my_answer: myAnswer,
                correct_answer: correctAnswer,
                mistake_type: mistakeType,
                explanation,
                subject_id: mSubjectId === "none" ? null : mSubjectId,
              });
              if (res.ok) {
                setMistakeOpen(false);
                setQuestion("");
                setExplanation("");
                toast.success("Mistake saved to notebook.");
                router.refresh();
              } else {
                toast.error(res.error);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Question / Concept</Label>
              <Textarea value={question} onChange={(e) => setQuestion(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Subject</Label>
                <Select value={mSubjectId} onValueChange={setMSubjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Mistake Type</Label>
                <Select value={mistakeType} onValueChange={(v) => setMistakeType(v as MistakeType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="concept_gap">Concept Gap</SelectItem>
                    <SelectItem value="silly_error">Silly Error</SelectItem>
                    <SelectItem value="time_pressure">Time Pressure</SelectItem>
                    <SelectItem value="misread">Misread Question</SelectItem>
                    <SelectItem value="guess">Guess</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>My Answer</Label>
                <Input value={myAnswer} onChange={(e) => setMyAnswer(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Correct Answer</Label>
                <Input value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Explanation / Takeaway</Label>
              <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setMistakeOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit">Save Mistake</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
