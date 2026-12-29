"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  Code2,
  Download,
  ExternalLink,
  Flame,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  Edit2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DifficultyBadge,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/shared/common";
import {
  bulkImportDSAProblemsAction,
  createDSAProblemAction,
  deleteDSAProblemAction,
  updateDSAProblemAction,
  updateDSAStatusAction,
} from "@/lib/actions/prep";
import { computeStreaks } from "@/lib/algorithms/analytics";
import { DSA_TOPICS, type Difficulty, type DSAPlatform, type DSAProblem, type DSAStatus } from "@/lib/types/database";
import { safePercent, toISODate } from "@/lib/utils";

export function DSAClient({
  initialProblems,
  dailyTarget,
  canEdit = true,
}: {
  initialProblems: DSAProblem[];
  dailyTarget: number;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [problems, setProblems] = useState<DSAProblem[]>(initialProblems);
  const today = toISODate();
  const [search, setSearch] = useState("");
  const [filterTopic, setFilterTopic] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [importantOnly, setImportantOnly] = useState(false);

  useEffect(() => {
    setProblems(initialProblems);
  }, [initialProblems]);

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<DSAProblem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState<DSAPlatform>("leetcode");
  const [topic, setTopic] = useState<string>("Arrays");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [status, setStatus] = useState<DSAStatus>("unsolved");
  const [attempts, setAttempts] = useState(1);
  const [sheetName, setSheetName] = useState("General");
  const [approach, setApproach] = useState("");
  const [timeComp, setTimeComp] = useState("");
  const [spaceComp, setSpaceComp] = useState("");
  const [solutionNotes, setSolutionNotes] = useState("");
  const [revisionDate, setRevisionDate] = useState("");
  const [isImportant, setIsImportant] = useState(false);

  const solvedProblems = problems.filter((p) => p.status === "solved");
  const easySolved = solvedProblems.filter((p) => p.difficulty === "easy").length;
  const medSolved = solvedProblems.filter((p) => p.difficulty === "medium").length;
  const hardSolved = solvedProblems.filter((p) => p.difficulty === "hard").length;
  const solvedToday = solvedProblems.filter((p) => p.solved_date === today).length;
  const revisionQueueCount = problems.filter(
    (p) => p.status === "needs_revision" || (p.revision_date && p.revision_date <= today)
  ).length;

  const codingStreak = computeStreaks(
    solvedProblems.map((p) => p.solved_date).filter(Boolean) as string[],
    today
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (filterTopic !== "all" && p.topic !== filterTopic) return false;
      if (filterDifficulty !== "all" && p.difficulty !== filterDifficulty) return false;
      if (filterStatus !== "all" && p.status !== filterStatus) return false;
      if (importantOnly && !p.is_important) return false;
      if (q && !`${p.name} ${p.topic} ${p.sheet_name} ${p.platform}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [problems, search, filterTopic, filterDifficulty, filterStatus, importantOnly]);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setUrl("");
    setPlatform("leetcode");
    setTopic("Arrays");
    setDifficulty("medium");
    setStatus("unsolved");
    setAttempts(1);
    setSheetName("General");
    setApproach("");
    setTimeComp("");
    setSpaceComp("");
    setSolutionNotes("");
    setRevisionDate("");
    setIsImportant(false);
    setModalOpen(true);
  };

  const openEdit = (p: DSAProblem) => {
    setEditing(p);
    setName(p.name);
    setUrl(p.url ?? "");
    setPlatform(p.platform);
    setTopic(p.topic);
    setDifficulty(p.difficulty);
    setStatus(p.status);
    setAttempts(p.attempts);
    setSheetName(p.sheet_name);
    setApproach(p.approach);
    setTimeComp(p.time_complexity);
    setSpaceComp(p.space_complexity);
    setSolutionNotes(p.solution_notes);
    setRevisionDate(p.revision_date ?? "");
    setIsImportant(p.is_important);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name,
      url: url.trim() || null,
      platform,
      topic,
      difficulty,
      status,
      attempts,
      sheet_name: sheetName.trim() || "General",
      approach,
      time_complexity: timeComp,
      space_complexity: spaceComp,
      solution_notes: solutionNotes,
      revision_date: revisionDate || null,
      is_important: isImportant,
    };
    const res = editing
      ? await updateDSAProblemAction(editing.id, payload)
      : await createDSAProblemAction(payload);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to save problem.");
      return;
    }
    const savedProblem = res.data?.problem;
    if (savedProblem) {
      setProblems((prev) =>
        editing
          ? prev.map((item) => (item.id === savedProblem.id ? savedProblem : item))
          : [savedProblem, ...prev]
      );
    } else {
      router.refresh();
    }
    toast.success(editing ? "Problem updated." : "Problem added.");
    setModalOpen(false);
  };

  const handleCsvImport = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data.map((r) => ({
          name: r.name || r.title || r.Problem || "",
          url: r.url || r.URL || null,
          platform: (r.platform || "leetcode").toLowerCase(),
          topic: r.topic || "Arrays",
          difficulty: (r.difficulty || "medium").toLowerCase(),
          status: (r.status || "unsolved").toLowerCase(),
          sheet_name: r.sheet_name || r.sheet || "Imported",
        }));
        const res = await bulkImportDSAProblemsAction(rows);
        if (res.ok) {
          toast.success(`Imported ${res.data?.imported} problems (${res.data?.skipped} skipped).`);
          setImportOpen(false);
          router.refresh();
        } else {
          toast.error(res.error ?? "Import failed.");
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="DSA Tracker"
        description="Track coding problems manually or via CSV import across LeetCode, GFG, CodeChef, HackerRank, and Codeforces. No unreliable scraping."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a
                href="https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Striver&apos;s A2Z Sheet
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a
                href="https://www.dsavisualizer.in/#features"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" /> DSA Visualizer
              </a>
            </Button>
            {canEdit && (
              <>
                <Button variant="outline" size="sm" asChild>
                  <a href="/api/export?format=csv&scope=dsa">
                    <Download className="h-3.5 w-3.5" /> Export CSV
                  </a>
                </Button>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Import CSV
                </Button>
                <Button size="sm" onClick={openAdd}>
                  <Plus className="h-3.5 w-3.5" /> Add Problem
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <StatCard label="Total Solved" value={solvedProblems.length} sublabel={`of ${problems.length} tracked`} icon={<Code2 className="h-4 w-4" />} accent="#F97316" />
        <StatCard label="Today's Target" value={`${solvedToday}/${dailyTarget}`} sublabel={`${safePercent(solvedToday, dailyTarget)}% complete`} accent="#6366F1" />
        <StatCard label="Coding Streak" value={`${codingStreak.currentStreak}d`} sublabel={`Best: ${codingStreak.longestStreak}d`} icon={<Flame className="h-4 w-4" />} accent="#F59E0B" />
        <StatCard label="Difficulty Split" value={`${easySolved}/${medSolved}/${hardSolved}`} sublabel="Easy / Medium / Hard" accent="#10B981" />
        <StatCard label="Revision Queue" value={revisionQueueCount} sublabel="Due for re-solving" accent="#F43F5E" />
      </div>

      {/* Topic-wise mini progress */}
      {problems.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Topic Progress</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from(new Set(problems.map((p) => p.topic))).map((t) => {
              const all = problems.filter((p) => p.topic === t);
              const done = all.filter((p) => p.status === "solved").length;
              const pct = safePercent(done, all.length);
              return (
                <div key={t} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="truncate font-medium">{t}</span>
                    <span className="text-muted-foreground tabular-nums">{done}/{all.length}</span>
                  </div>
                  <Progress value={pct} indicatorColor="#F97316" />
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search problem, sheet..." className="pl-8 h-8 text-xs" />
        </div>
        <Select value={filterTopic} onValueChange={setFilterTopic}>
          <SelectTrigger className="h-8 w-[145px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Topics</SelectItem>
            {DSA_TOPICS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
          <SelectTrigger className="h-8 w-[115px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Difficulty</SelectItem>
            <SelectItem value="easy">Easy</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="hard">Hard</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="unsolved">Unsolved</SelectItem>
            <SelectItem value="attempted">Attempted</SelectItem>
            <SelectItem value="solved">Solved</SelectItem>
            <SelectItem value="needs_revision">Needs Revision</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={importantOnly ? "secondary" : "outline"}
          size="sm"
          className="h-8 text-xs"
          onClick={() => setImportantOnly((v) => !v)}
        >
          <Star className={`h-3.5 w-3.5 ${importantOnly ? "fill-amber-400 text-amber-400" : ""}`} /> Important
        </Button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Code2 className="h-5 w-5" />}
          title="No DSA problems tracked yet"
          description="Add your interview problems manually or bulk-import a CSV sheet."
          actionLabel="Add First Problem"
          onAction={openAdd}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Problem</th>
                <th className="px-3 py-2.5">Topic</th>
                <th className="px-3 py-2.5">Platform</th>
                <th className="px-3 py-2.5">Difficulty</th>
                <th className="px-3 py-2.5">Complexity</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-muted/20">
                  <td className="px-4 py-2.5 font-medium">
                    <div className="flex items-center gap-2">
                      {p.is_important && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />}
                      <span>{p.name}</span>
                      {p.url && (
                        <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary">
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{p.sheet_name} • Attempts: {p.attempts}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{p.topic}</td>
                  <td className="px-3 py-2.5 capitalize whitespace-nowrap">{p.platform}</td>
                  <td className="px-3 py-2.5"><DifficultyBadge difficulty={p.difficulty} /></td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {p.time_complexity || "—"} / {p.space_complexity || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    {canEdit ? (
                      <Select
                        value={p.status}
                        onValueChange={async (v) => {
                          const prevStatus = p.status;
                          const prevSolvedDate = p.solved_date;
                          const nextStatus = v as DSAStatus;
                          setProblems((prev) =>
                            prev.map((item) =>
                              item.id === p.id
                                ? {
                                    ...item,
                                    status: nextStatus,
                                    solved_date:
                                      nextStatus === "solved" ? item.solved_date || today : item.solved_date,
                                  }
                                : item
                            )
                          );
                          const res = await updateDSAStatusAction(p.id, nextStatus);
                          if (!res.ok) {
                            setProblems((prev) =>
                              prev.map((item) =>
                                item.id === p.id
                                  ? { ...item, status: prevStatus, solved_date: prevSolvedDate }
                                  : item
                              )
                            );
                            toast.error(res.error ?? "Failed to update status.");
                          }
                        }}
                      >
                        <SelectTrigger className="h-7 w-[124px] text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unsolved">Unsolved</SelectItem>
                          <SelectItem value="attempted">Attempted</SelectItem>
                          <SelectItem value="solved">Solved</SelectItem>
                          <SelectItem value="needs_revision">Needs Revision</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-[11px] text-muted-foreground capitalize">
                        {p.status.replace(/_/g, " ")}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {canEdit && (
                      <>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(p)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-400"
                          onClick={async () => {
                            const backup = p;
                            setProblems((prev) => prev.filter((item) => item.id !== p.id));
                            const res = await deleteDSAProblemAction(p.id);
                            if (!res.ok) {
                              setProblems((prev) => [backup, ...prev]);
                              toast.error(res.error ?? "Failed to delete problem.");
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit DSA Problem" : "Add DSA Problem"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <Label>Problem Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Longest Substring Without Repeating Characters" />
            </div>
            <div className="space-y-1">
              <Label>Problem URL (optional)</Label>
              <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://leetcode.com/problems/..." />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Platform</Label>
                <Select value={platform} onValueChange={(v) => setPlatform(v as DSAPlatform)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="leetcode">LeetCode</SelectItem>
                    <SelectItem value="geeksforgeeks">GeeksforGeeks</SelectItem>
                    <SelectItem value="codechef">CodeChef</SelectItem>
                    <SelectItem value="hackerrank">HackerRank</SelectItem>
                    <SelectItem value="codeforces">Codeforces</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Topic</Label>
                <Select value={topic} onValueChange={setTopic}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DSA_TOPICS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Difficulty</Label>
                <Select value={difficulty} onValueChange={(v) => setDifficulty(v as Difficulty)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">Easy</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as DSAStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unsolved">Unsolved</SelectItem>
                    <SelectItem value="attempted">Attempted</SelectItem>
                    <SelectItem value="solved">Solved</SelectItem>
                    <SelectItem value="needs_revision">Needs Revision</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Attempts</Label>
                <Input type="number" min={0} value={attempts} onChange={(e) => setAttempts(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Time</Label>
                <Input value={timeComp} onChange={(e) => setTimeComp(e.target.value)} placeholder="O(n)" />
              </div>
              <div className="space-y-1">
                <Label>Space</Label>
                <Input value={spaceComp} onChange={(e) => setSpaceComp(e.target.value)} placeholder="O(1)" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Sheet Name</Label>
                <Input value={sheetName} onChange={(e) => setSheetName(e.target.value)} placeholder="Blind 75 / Custom" />
              </div>
              <div className="space-y-1">
                <Label>Revision Date</Label>
                <Input type="date" value={revisionDate} onChange={(e) => setRevisionDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Approach</Label>
              <Input value={approach} onChange={(e) => setApproach(e.target.value)} placeholder="Sliding window + hash set" />
            </div>
            <div className="space-y-1">
              <Label>Solution Notes</Label>
              <Textarea value={solutionNotes} onChange={(e) => setSolutionNotes(e.target.value)} className="min-h-[70px]" />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={isImportant} onChange={(e) => setIsImportant(e.target.checked)} className="accent-primary" />
              Mark as important interview problem
            </label>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Problem
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CSV Import Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import DSA Problems from CSV</DialogTitle>
            <DialogDescription>
              Expected headers: <code>name, url, platform, topic, difficulty, status, sheet_name</code>
            </DialogDescription>
          </DialogHeader>
          <Input
            type="file"
            accept=".csv"
            className="text-xs"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCsvImport(f);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
