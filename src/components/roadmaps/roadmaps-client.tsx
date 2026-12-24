"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  RotateCcw,
  Search,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/primitives";
import { PageHeader, SubjectIcon } from "@/components/shared/common";
import { updateTopicStatusAction } from "@/lib/actions/subjects";
import { safePercent } from "@/lib/utils";
import type { Module, Subject, Topic, TopicStatus } from "@/lib/types/database";

const EXTERNAL_ROADMAP_LINKS: Record<string, { label: string; url: string }[]> = {
  dsa: [
    { label: "roadmap.sh / DSA", url: "https://roadmap.sh/datastructures-and-algorithms" },
    { label: "Striver's A2Z Sheet", url: "https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet" },
    { label: "DSA Visualizer", url: "https://www.dsavisualizer.in/#features" },
  ],
  "ai-ml": [
    { label: "roadmap.sh / Machine Learning", url: "https://roadmap.sh/machine-learning" },
    { label: "AI Engineering From Scratch", url: "https://aiengineeringfromscratch.com/" },
    { label: "ML & AI GitHub Repo", url: "https://github.com/Hemanta1611/Machine-Learning-AI-Complete-01/" },
  ],
  "cloud-computing": [
    { label: "roadmap.sh / Cloud Computing", url: "https://roadmap.sh/cloud-computing" },
  ],
  "web-development": [
    { label: "roadmap.sh / Full Stack", url: "https://roadmap.sh/full-stack" },
  ],
  "system-design": [
    { label: "roadmap.sh / System Design", url: "https://roadmap.sh/system-design" },
  ],
};

const NEXT_STATUS: Record<TopicStatus, TopicStatus> = {
  not_started: "in_progress",
  in_progress: "completed",
  completed: "needs_revision",
  needs_revision: "not_started",
};

const STATUS_META: Record<
  TopicStatus,
  { label: string; cls: string; dotCls: string }
> = {
  not_started: {
    label: "Not Started",
    cls: "border-border bg-card hover:border-primary/40 text-foreground",
    dotCls: "text-muted-foreground",
  },
  in_progress: {
    label: "In Progress",
    cls: "border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/15 text-blue-300",
    dotCls: "text-blue-400",
  },
  completed: {
    label: "Completed",
    cls: "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-300",
    dotCls: "text-emerald-400",
  },
  needs_revision: {
    label: "Needs Revision",
    cls: "border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15 text-amber-300",
    dotCls: "text-amber-400",
  },
};

function StatusNodeIcon({ status }: { status: TopicStatus }) {
  if (status === "completed") return <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />;
  if (status === "in_progress") return <Clock className="h-4 w-4 text-blue-400 shrink-0" />;
  if (status === "needs_revision") return <RotateCcw className="h-4 w-4 text-amber-400 shrink-0" />;
  return <Circle className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />;
}

export function RoadmapsClient({
  subjects,
  modules,
  initialTopics,
  canEdit = true,
}: {
  subjects: Subject[];
  modules: Module[];
  initialTopics: Topic[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>(initialTopics);
  const [activeSlug, setActiveSlug] = useState<string>(
    subjects.find((s) => s.slug === "dsa")?.slug ?? subjects[0]?.slug ?? ""
  );
  const [search, setSearch] = useState("");
  const [collapsedPhases, setCollapsedPhases] = useState<Record<string, boolean>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const activeSubject = subjects.find((s) => s.slug === activeSlug) ?? subjects[0];

  const subjectTopics = useMemo(
    () => (activeSubject ? topics.filter((t) => t.subject_id === activeSubject.id) : []),
    [topics, activeSubject]
  );

  const subjectModules = useMemo(() => {
    if (!activeSubject) return [];
    return modules
      .filter((m) => m.subject_id === activeSubject.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [modules, activeSubject]);

  const ungroupedTopics = useMemo(() => {
    const modIds = new Set(subjectModules.map((m) => m.id));
    return subjectTopics.filter((t) => !t.module_id || !modIds.has(t.module_id));
  }, [subjectTopics, subjectModules]);

  const q = search.trim().toLowerCase();

  const stats = useMemo(() => {
    const completed = subjectTopics.filter((t) => t.status === "completed").length;
    const inProgress = subjectTopics.filter((t) => t.status === "in_progress").length;
    const needsRevision = subjectTopics.filter((t) => t.status === "needs_revision").length;
    const notStarted = subjectTopics.filter((t) => t.status === "not_started").length;
    return {
      total: subjectTopics.length,
      completed,
      inProgress,
      needsRevision,
      notStarted,
      pct: safePercent(completed, subjectTopics.length),
    };
  }, [subjectTopics]);

  const handleCycleStatus = async (topic: Topic) => {
    if (!canEdit) {
      toast.info("Read-only mode: only the admin can update roadmap progress.");
      return;
    }
    const next = NEXT_STATUS[topic.status];
    setUpdatingId(topic.id);
    setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, status: next } : t)));
    const res = await updateTopicStatusAction(topic.id, next);
    setUpdatingId(null);
    if (!res.ok) {
      setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, status: topic.status } : t)));
      toast.error(res.error ?? "Failed to update topic status.");
      return;
    }
    if (next === "completed") {
      toast.success(`"${topic.title}" completed — added to Revision Center!`);
    }
    router.refresh();
  };

  const togglePhase = (id: string) => {
    setCollapsedPhases((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!activeSubject) {
    return (
      <PageHeader
        title="Learning Roadmaps"
        description="Create a subject first to build an interactive roadmap."
      />
    );
  }

  const extLinks = EXTERNAL_ROADMAP_LINKS[activeSubject.slug] ?? [];

  const phases = [
    ...subjectModules.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      items: subjectTopics
        .filter((t) => t.module_id === m.id)
        .filter((t) => !q || t.title.toLowerCase().includes(q))
        .sort((a, b) => a.sort_order - b.sort_order),
      allCount: subjectTopics.filter((t) => t.module_id === m.id).length,
      doneCount: subjectTopics.filter((t) => t.module_id === m.id && t.status === "completed").length,
    })),
    ...(ungroupedTopics.length > 0
      ? [
          {
            id: "ungrouped",
            title: "Additional Topics",
            description: "Custom topics not assigned to a phase",
            items: ungroupedTopics.filter((t) => !q || t.title.toLowerCase().includes(q)),
            allCount: ungroupedTopics.length,
            doneCount: ungroupedTopics.filter((t) => t.status === "completed").length,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Roadmaps"
        description="Visual phased roadmaps modeled on roadmap.sh. Click any topic node to cycle its status — marking a topic Completed automatically schedules spaced repetition revision."
      />

      {/* Subject Track Selector */}
      <div className="flex flex-wrap gap-2">
        {subjects.map((sub) => {
          const st = topics.filter((t) => t.subject_id === sub.id);
          const done = st.filter((t) => t.status === "completed").length;
          const pct = safePercent(done, st.length);
          const active = sub.slug === activeSubject.slug;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setActiveSlug(sub.slug);
                setSearch("");
              }}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-foreground shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: sub.color }}
              />
              <span>{sub.name}</span>
              <span className="text-[10px] tabular-nums opacity-75">{pct}%</span>
            </button>
          );
        })}
      </div>

      {/* Active Roadmap Hero Header */}
      <Card className="border-border overflow-hidden">
        <div className="h-1 w-full" style={{ backgroundColor: activeSubject.color }} />
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${activeSubject.color}1A`,
                  color: activeSubject.color,
                }}
              >
                <SubjectIcon name={activeSubject.icon} color={activeSubject.color} />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-semibold tracking-tight">
                  {activeSubject.name} Roadmap
                </h2>
                <p className="text-xs text-muted-foreground max-w-2xl">
                  {activeSubject.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {extLinks.map((lnk) => (
                <Button key={lnk.url} variant="outline" size="sm" className="h-8 text-xs" asChild>
                  <a href={lnk.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" /> {lnk.label}
                  </a>
                </Button>
              ))}
              <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                <Link href={`/focus?subject=${activeSubject.id}`}>
                  <Timer className="h-3.5 w-3.5" /> Focus
                </Link>
              </Button>
              <Button size="sm" className="h-8 text-xs" asChild>
                <Link href={`/subjects/${activeSubject.slug}`}>
                  Edit in Workspace <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {stats.completed} Completed
                </span>
                <span className="inline-flex items-center gap-1.5 text-blue-400">
                  <Clock className="h-3.5 w-3.5" /> {stats.inProgress} In Progress
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <RotateCcw className="h-3.5 w-3.5" /> {stats.needsRevision} Needs Revision
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Circle className="h-3 w-3" /> {stats.notStarted} Not Started
                </span>
              </div>
              <span
                className="text-sm font-semibold tabular-nums"
                style={{ color: activeSubject.color }}
              >
                {stats.pct}% Complete ({stats.completed}/{stats.total})
              </span>
            </div>
            <Progress value={stats.pct} indicatorColor={activeSubject.color} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Search + Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Filter topics in ${activeSubject.name}...`}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <span className="text-[11px] text-muted-foreground">
          Click any topic node to cycle: Not Started → In Progress → Completed → Needs Revision
        </span>
      </div>

      {/* Visual Phased Vertical Roadmap (roadmap.sh style) */}
      <div className="relative pl-4 sm:pl-6 space-y-6">
        {/* Vertical Spine Connector */}
        <div
          className="absolute left-[19px] sm:left-[27px] top-4 bottom-4 w-0.5 rounded-full opacity-35"
          style={{ backgroundColor: activeSubject.color }}
          aria-hidden="true"
        />

        {phases.map((phase, pIdx) => {
          if (q && phase.items.length === 0) return null;
          const phasePct = safePercent(phase.doneCount, phase.allCount);
          const isCollapsed = Boolean(collapsedPhases[phase.id]) && !q;

          return (
            <div key={phase.id} className="relative pl-7 sm:pl-10">
              {/* Phase Spine Node Badge */}
              <div
                className="absolute left-0 top-2.5 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 bg-background text-xs font-semibold tabular-nums shadow-sm"
                style={{
                  borderColor: phasePct === 100 ? "#10B981" : activeSubject.color,
                  color: phasePct === 100 ? "#10B981" : activeSubject.color,
                }}
              >
                {phasePct === 100 ? <CheckCircle2 className="h-4 w-4" /> : pIdx + 1}
              </div>

              <div className="rounded-xl border border-border bg-card/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => togglePhase(phase.id)}
                  className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/40 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground">{phase.title}</div>
                      {phase.description && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {phase.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 sm:pl-4">
                    <div className="w-24">
                      <Progress
                        value={phasePct}
                        indicatorColor={phasePct === 100 ? "#10B981" : activeSubject.color}
                      />
                    </div>
                    <span className="text-[11px] font-medium tabular-nums text-muted-foreground w-14 text-right">
                      {phase.doneCount}/{phase.allCount} done
                    </span>
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="px-4 pb-4 pt-2 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {phase.items.map((topic) => {
                      const meta = STATUS_META[topic.status];
                      const busy = updatingId === topic.id;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleCycleStatus(topic)}
                          className={`group flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all ${meta.cls} ${
                            busy ? "opacity-70" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <StatusNodeIcon status={topic.status} />
                            <span className="text-xs font-medium leading-snug line-clamp-2">
                              {topic.title}
                            </span>
                          </div>
                          <span className="text-[10px] opacity-0 group-hover:opacity-80 transition-opacity shrink-0">
                            {meta.label === "Completed" ? "Revise" : "Next"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Finish Node */}
        <div className="relative pl-7 sm:pl-10">
          <div
            className="absolute left-0 top-0.5 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 bg-background"
            style={{
              borderColor: stats.pct === 100 ? "#10B981" : "hsl(var(--border))",
              color: stats.pct === 100 ? "#10B981" : "hsl(var(--muted-foreground))",
            }}
          >
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="text-xs text-muted-foreground pt-1.5">
            {stats.pct === 100
              ? `All ${stats.total} topics in ${activeSubject.name} completed!`
              : `${stats.total - stats.completed} topics remaining to complete ${activeSubject.name}.`}
          </div>
        </div>
      </div>
    </div>
  );
}
