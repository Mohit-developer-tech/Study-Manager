"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Columns3,
  ExternalLink,
  FileText,
  GripVertical,
  Image as ImageIcon,
  List,
  Plus,
  Timer,
  Trash2,
  Edit2,
  Loader2,
  Video,
  Play,
} from "lucide-react";
import { ResourceViewerDialog } from "@/components/shared/resource-viewer-dialog";
import { extractYouTubeId, extractYouTubePlaylistId, isImageResource, isPdfResource } from "@/lib/utils";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Progress, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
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
import {
  DifficultyBadge,
  EmptyState,
  PriorityBadge,
  StatCard,
  StatusPill,
  SubjectIcon,
} from "@/components/shared/common";
import { formatHoursDecimal, formatMinutes, safePercent } from "@/lib/utils";
import {
  createModuleAction,
  createTopicAction,
  deleteModuleAction,
  deleteTopicAction,
  reorderTopicsAction,
  updateTopicAction,
  updateTopicStatusAction,
} from "@/lib/actions/subjects";
import { createTaskAction, updateTaskStatusAction } from "@/lib/actions/planning";
import { reviewRevisionItemAction } from "@/lib/actions/knowledge";
import type {
  Module,
  Note,
  Resource,
  RevisionItem,
  Subject,
  Task,
  Topic,
  TopicStatus,
} from "@/lib/types/database";

const STATUS_COLUMNS: { key: TopicStatus; label: string }[] = [
  { key: "not_started", label: "Not Started" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "needs_revision", label: "Needs Revision" },
];

function SortableTopicRow({
  topic,
  onStatusChange,
  onEdit,
  onDelete,
  subjectId,
}: {
  topic: Topic;
  subjectId: string;
  onStatusChange: (id: string, status: TopicStatus) => void;
  onEdit: (topic: Topic) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: topic.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 hover:border-border/90"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab text-muted-foreground/60 hover:text-foreground shrink-0"
          aria-label="Drag to reorder topic"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-foreground truncate">{topic.title}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <DifficultyBadge difficulty={topic.difficulty} />
            <PriorityBadge priority={topic.priority} />
            <span className="text-[10px] text-muted-foreground tabular-nums">
              Est {formatMinutes(topic.estimated_minutes)} • Logged {formatMinutes(topic.actual_minutes)}
            </span>
            {topic.confidence_level > 0 && (
              <span className="text-[10px] text-primary tabular-nums">
                Confidence {topic.confidence_level}/5
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <Select
          value={topic.status}
          onValueChange={(val) => onStatusChange(topic.id, val as TopicStatus)}
        >
          <SelectTrigger className="h-7 w-[132px] text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_COLUMNS.map((c) => (
              <SelectItem key={c.key} value={c.key}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" className="h-7 w-7" asChild title="Focus on this topic">
          <Link href={`/focus?subject=${subjectId}&topic=${topic.id}`}>
            <Timer className="h-3.5 w-3.5 text-muted-foreground" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(topic)} aria-label="Edit topic">
          <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-400" onClick={() => onDelete(topic.id)} aria-label="Delete topic">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function SubjectWorkspaceClient({
  subject,
  modules,
  initialTopics,
  resources,
  initialSignedUrls = {},
  notes,
  tasks,
  revisions,
  totalStudyMinutes,
  canEdit = true,
}: {
  subject: Subject;
  modules: Module[];
  initialTopics: Topic[];
  resources: Resource[];
  initialSignedUrls?: Record<string, string>;
  notes: Note[];
  tasks: Task[];
  revisions: RevisionItem[];
  totalStudyMinutes: number;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [topics, setTopics] = useState<Topic[]>(initialTopics);
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");

  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [viewerResource, setViewerResource] = useState<Resource | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [saving, setSaving] = useState(false);

  // Topic form state
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tModuleId, setTModuleId] = useState<string>("none");
  const [tStatus, setTStatus] = useState<TopicStatus>("not_started");
  const [tDifficulty, setTDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [tPriority, setTPriority] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [tEstMin, setTEstMin] = useState(60);
  const [tConfidence, setTConfidence] = useState(0);

  // Module form state
  const [mTitle, setMTitle] = useState("");
  const [mDesc, setMDesc] = useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const completedCount = topics.filter((t) => t.status === "completed").length;
  const inProgressCount = topics.filter((t) => t.status === "in_progress").length;
  const revisionCount = topics.filter((t) => t.status === "needs_revision").length;
  const progress = safePercent(completedCount, topics.length);

  const openAddTopic = (moduleId?: string) => {
    setEditingTopic(null);
    setTTitle("");
    setTDesc("");
    setTModuleId(moduleId || "none");
    setTStatus("not_started");
    setTDifficulty("medium");
    setTPriority("medium");
    setTEstMin(60);
    setTConfidence(0);
    setTopicModalOpen(true);
  };

  const openEditTopic = (t: Topic) => {
    setEditingTopic(t);
    setTTitle(t.title);
    setTDesc(t.description);
    setTModuleId(t.module_id || "none");
    setTStatus(t.status);
    setTDifficulty(t.difficulty);
    setTPriority(t.priority);
    setTEstMin(t.estimated_minutes);
    setTConfidence(t.confidence_level);
    setTopicModalOpen(true);
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      subject_id: subject.id,
      module_id: tModuleId === "none" ? null : tModuleId,
      title: tTitle,
      description: tDesc,
      status: tStatus,
      difficulty: tDifficulty,
      priority: tPriority,
      estimated_minutes: tEstMin,
      confidence_level: tConfidence,
      auto_revision: true,
    };
    const res = editingTopic
      ? await updateTopicAction(editingTopic.id, payload)
      : await createTopicAction(payload);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to save topic.");
      return;
    }
    toast.success(
      editingTopic
        ? "Topic updated."
        : tStatus === "completed"
        ? "Topic added & initial revision scheduled."
        : "Topic added."
    );
    setTopicModalOpen(false);
    router.refresh();
  };

  const handleStatusChange = async (id: string, status: TopicStatus) => {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    const res = await updateTopicStatusAction(id, status);
    if (!res.ok) {
      toast.error(res.error ?? "Update failed.");
      setTopics(initialTopics);
      return;
    }
    if (status === "completed") {
      toast.success("Topic completed! Added to your Revision Center.");
    }
    router.refresh();
  };

  const handleDeleteTopic = async (id: string) => {
    const res = await deleteTopicAction(id);
    if (!res.ok) {
      toast.error(res.error ?? "Delete failed.");
      return;
    }
    setTopics((prev) => prev.filter((t) => t.id !== id));
    toast.success("Topic removed.");
    router.refresh();
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = topics.findIndex((t) => t.id === active.id);
    const newIndex = topics.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(topics, oldIndex, newIndex);
    setTopics(reordered);
    await reorderTopicsAction(reordered.map((t) => t.id));
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createModuleAction({
      subject_id: subject.id,
      title: mTitle,
      description: mDesc,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to create module.");
      return;
    }
    setMTitle("");
    setMDesc("");
    setModuleModalOpen(false);
    toast.success("Module created.");
    router.refresh();
  };

  const handleAddQuickTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    const res = await createTaskAction({
      title: quickTaskTitle.trim(),
      subject_id: subject.id,
      status: "todo",
      priority: "medium",
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to create task.");
      return;
    }
    setQuickTaskTitle("");
    toast.success("Task added.");
    router.refresh();
  };

  const topicTitleMap = new Map(topics.map((t) => [t.id, t.title]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-5 border-b border-border/70">
        <div className="space-y-2">
          <Link
            href="/subjects"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Subjects
          </Link>
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${subject.color}1A`, color: subject.color }}
            >
              <SubjectIcon name={subject.icon} color={subject.color} />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{subject.name}</h1>
              <p className="text-xs text-muted-foreground">{subject.description}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canEdit ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setModuleModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Module
              </Button>
              <Button variant="outline" size="sm" onClick={() => openAddTopic()}>
                <Plus className="h-3.5 w-3.5" /> Topic
              </Button>
              <Button size="sm" asChild>
                <Link href={`/focus?subject=${subject.id}`}>
                  <Timer className="h-3.5 w-3.5" /> Focus
                </Link>
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              Read-only view
            </span>
          )}
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="roadmap">Roadmap ({topics.length})</TabsTrigger>
          <TabsTrigger value="resources">Resources ({resources.length})</TabsTrigger>
          <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
          <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
          <TabsTrigger value="revision">Revision ({revisions.length})</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard label="Completion" value={`${progress}%`} sublabel={`${completedCount} / ${topics.length} topics`} accent={subject.color} />
            <StatCard label="In Progress" value={inProgressCount} sublabel="Active topics" accent="#3B82F6" />
            <StatCard label="Needs Revision" value={revisionCount} sublabel="Flagged topics" accent="#F59E0B" />
            <StatCard label="Study Time" value={formatHoursDecimal(totalStudyMinutes)} sublabel={`Target: ${subject.target_hours_per_week}h / week`} accent="#10B981" />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Syllabus Progress</CardTitle>
              <CardDescription>Automatically calculated from completed topics.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Progress value={progress} indicatorColor={subject.color} className="h-2.5" />
              <div className="text-xs text-muted-foreground">
                Modules: {modules.length} • Linked Resources: {resources.length} • Notes: {notes.length} • Open Tasks: {tasks.filter((t) => t.status !== "done").length}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Roadmap (List + Kanban + Drag-and-Drop) */}
        <TabsContent value="roadmap" className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-muted-foreground">
              Editable starter template. Drag topics by the grip handle to reorder.
            </p>
            <div className="flex items-center gap-1 rounded-md border border-border p-0.5 bg-muted/40">
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setViewMode("list")}
              >
                <List className="h-3.5 w-3.5" /> List
              </Button>
              <Button
                variant={viewMode === "kanban" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setViewMode("kanban")}
              >
                <Columns3 className="h-3.5 w-3.5" /> Kanban
              </Button>
            </div>
          </div>

          {topics.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="No topics yet"
              description="Add your first module or topic to start tracking preparation progress."
              actionLabel="Add Topic"
              onAction={() => openAddTopic()}
            />
          ) : viewMode === "list" ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={topics.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {modules.length > 0 && (
                    <div className="flex flex-wrap gap-2 pb-1">
                      {modules.map((m) => (
                        <div
                          key={m.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-[11px]"
                        >
                          <span className="font-medium">{m.title}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteModuleAction(m.id);
                              router.refresh();
                            }}
                            className="text-muted-foreground hover:text-rose-400"
                            aria-label={`Delete module ${m.title}`}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {topics.map((topic) => (
                    <SortableTopicRow
                      key={topic.id}
                      topic={topic}
                      subjectId={subject.id}
                      onStatusChange={handleStatusChange}
                      onEdit={openEditTopic}
                      onDelete={handleDeleteTopic}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {STATUS_COLUMNS.map((col) => {
                const colTopics = topics.filter((t) => t.status === col.key);
                return (
                  <div key={col.key} className="rounded-xl border border-border bg-muted/20 p-3 space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold">{col.label}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">{colTopics.length}</span>
                    </div>
                    <div className="space-y-2">
                      {colTopics.map((topic) => (
                        <div
                          key={topic.id}
                          className="rounded-lg border border-border bg-card p-3 space-y-2"
                        >
                          <div className="text-xs font-medium">{topic.title}</div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <DifficultyBadge difficulty={topic.difficulty} />
                            <PriorityBadge priority={topic.priority} />
                          </div>
                          <Select
                            value={topic.status}
                            onValueChange={(v) => handleStatusChange(topic.id, v as TopicStatus)}
                          >
                            <SelectTrigger className="h-7 text-[11px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_COLUMNS.map((c) => (
                                <SelectItem key={c.key} value={c.key}>
                                  {c.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Resources */}
        <TabsContent value="resources" className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" asChild>
              <Link href={`/resources?add=1&subject=${subject.id}`}>
                <Plus className="h-3.5 w-3.5" /> Add Resource
              </Link>
            </Button>
          </div>
          {resources.length === 0 ? (
            <EmptyState
              icon={<ExternalLink className="h-5 w-5" />}
              title="No resources linked yet"
              description="Link websites, YouTube playlists, GitHub repositories, books, or PDFs to this subject."
              actionLabel="Open Resource Library"
              actionHref="/resources"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {resources.map((r) => {
                const ytThumbId = r.url ? extractYouTubeId(r.url) : null;
                const isYt = Boolean(
                  r.url && (ytThumbId || extractYouTubePlaylistId(r.url))
                );
                const isImg = isImageResource(r);
                const isPdf = isPdfResource(r);
                const imgSrc = isImg ? initialSignedUrls[r.id] || r.url || null : null;
                return (
                  <Card key={r.id} className="group overflow-hidden hover:border-accent/50 transition-colors flex flex-col justify-between">
                    {imgSrc ? (
                      <button
                        type="button"
                        onClick={() => setViewerResource(r)}
                        className="relative aspect-video w-full overflow-hidden bg-canvas border-b border-line"
                        aria-label={`View ${r.title}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgSrc}
                          alt={r.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </button>
                    ) : ytThumbId ? (
                      <button
                        type="button"
                        onClick={() => setViewerResource(r)}
                        className="relative aspect-video w-full overflow-hidden bg-canvas border-b border-line"
                        aria-label={`Play ${r.title}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://i.ytimg.com/vi/${ytThumbId}/hqdefault.jpg`}
                          alt={r.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center group-hover:bg-black/40 transition-colors">
                          <span className="grid h-11 w-11 place-items-center rounded-full bg-[#a98bff] text-[#171025] shadow-lg transition-transform group-hover:scale-110">
                            <Play className="h-4 w-4 fill-current ml-0.5" />
                          </span>
                        </div>
                      </button>
                    ) : null}
                    <CardContent className="p-4 flex items-start justify-between gap-3 flex-1">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{r.title}</div>
                        <div className="text-[11px] text-muted-foreground capitalize mt-0.5">
                          {r.resource_type.replace(/_/g, " ")} • {r.status.replace(/_/g, " ")}
                          {r.file_size_bytes
                            ? ` • ${(r.file_size_bytes / 1024).toFixed(0)} KB`
                            : ""}
                        </div>
                        {r.description && (
                          <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                            {r.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(r.storage_path || isYt || isImg) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-[11px] border-accent/40 text-accent"
                            onClick={() => setViewerResource(r)}
                          >
                            {isImg ? (
                              <ImageIcon className="h-3.5 w-3.5" />
                            ) : r.storage_path ? (
                              <FileText className="h-3.5 w-3.5" />
                            ) : (
                              <Video className="h-3.5 w-3.5" />
                            )}
                            {isImg ? "View" : isPdf ? "View PDF" : r.storage_path ? "View" : "Watch"}
                          </Button>
                        )}
                        {r.url && (
                          <Button variant="outline" size="icon" className="h-7 w-7" asChild>
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Open resource"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
          <ResourceViewerDialog
            resource={viewerResource}
            initialSignedUrl={viewerResource ? initialSignedUrls[viewerResource.id] ?? null : null}
            onClose={() => setViewerResource(null)}
          />
        </TabsContent>

        {/* Notes */}
        <TabsContent value="notes" className="space-y-3">
          <div className="flex justify-end">
            <Button size="sm" asChild>
              <Link href={`/notes?new=1&subject=${subject.id}`}>
                <Plus className="h-3.5 w-3.5" /> New Note
              </Link>
            </Button>
          </div>
          {notes.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="No notes for this subject"
              description="Capture rich-text study notes, formulas, code blocks, and checklists."
              actionLabel="Open Notes"
              actionHref="/notes"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {notes.map((n) => (
                <Link key={n.id} href={`/notes/${n.id}`} className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-colors">
                  <div className="text-sm font-semibold truncate">{n.title}</div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {n.content_text || "Empty note"}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tasks */}
        <TabsContent value="tasks" className="space-y-3">
          <form onSubmit={handleAddQuickTask} className="flex gap-2">
            <Input
              value={quickTaskTitle}
              onChange={(e) => setQuickTaskTitle(e.target.value)}
              placeholder={`Add a task for ${subject.name}...`}
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" className="h-9 shrink-0">
              <Plus className="h-3.5 w-3.5" /> Add Task
            </Button>
          </form>
          {tasks.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="No tasks yet"
              description="Add action items for this subject above."
            />
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={t.status === "done"}
                      onChange={async (e) => {
                        await updateTaskStatusAction(t.id, e.target.checked ? "done" : "todo");
                        router.refresh();
                      }}
                      className="rounded border-border accent-primary h-4 w-4"
                    />
                    <span className={`text-xs ${t.status === "done" ? "line-through text-muted-foreground" : "font-medium"}`}>
                      {t.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={t.priority} />
                    <StatusPill status={t.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Revision */}
        <TabsContent value="revision" className="space-y-3">
          {revisions.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="No revision schedule yet"
              description="Mark topics as Completed in the Roadmap tab to automatically create spaced repetition schedules."
            />
          ) : (
            <div className="space-y-2">
              {revisions.map((r) => (
                <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold">{topicTitleMap.get(r.topic_id) || "Topic"}</div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      Next review: {r.next_review_date} • Interval: {r.interval_days}d • Reps: {r.repetitions}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(["again", "hard", "good", "easy"] as const).map((rating) => (
                      <Button
                        key={rating}
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-[11px] capitalize"
                        onClick={async () => {
                          const res = await reviewRevisionItemAction(r.id, rating);
                          if (res.ok) {
                            toast.success(`Rated ${rating}. Next review in ${res.data?.intervalDays}d.`);
                            router.refresh();
                          }
                        }}
                      >
                        {rating}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Analytics */}
        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <StatCard label="Total Study Time" value={formatHoursDecimal(totalStudyMinutes)} accent={subject.color} />
            <StatCard label="Estimated Remaining" value={formatHoursDecimal(topics.filter((t) => t.status !== "completed").reduce((s, t) => s + t.estimated_minutes, 0))} accent="#F59E0B" />
            <StatCard label="Avg Confidence" value={topics.filter((t) => t.confidence_level > 0).length > 0 ? (topics.filter((t) => t.confidence_level > 0).reduce((s, t) => s + t.confidence_level, 0) / topics.filter((t) => t.confidence_level > 0).length).toFixed(1) + "/5" : "—"} accent="#10B981" />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Topic Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {STATUS_COLUMNS.map((c) => {
                const count = topics.filter((t) => t.status === c.key).length;
                const pct = safePercent(count, topics.length);
                return (
                  <div key={c.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{c.label}</span>
                      <span className="text-muted-foreground tabular-nums">{count} ({pct}%)</span>
                    </div>
                    <Progress value={pct} indicatorColor={c.key === "completed" ? "#10B981" : c.key === "needs_revision" ? "#F59E0B" : subject.color} />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Topic Modal */}
      <Dialog open={topicModalOpen} onOpenChange={setTopicModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTopic ? "Edit Topic" : "Add Topic"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveTopic} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={tTitle} onChange={(e) => setTTitle(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Description / Notes</Label>
              <Textarea value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Module</Label>
                <Select value={tModuleId} onValueChange={setTModuleId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No module</SelectItem>
                    {modules.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={tStatus} onValueChange={(v) => setTStatus(v as TopicStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_COLUMNS.map((c) => (
                      <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Difficulty</Label>
                <Select value={tDifficulty} onValueChange={(v) => setTDifficulty(v as "easy" | "medium" | "hard")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">Easy</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={tPriority} onValueChange={(v) => setTPriority(v as "low" | "medium" | "high" | "critical")}>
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Estimated minutes</Label>
                <Input type="number" min={0} value={tEstMin} onChange={(e) => setTEstMin(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Confidence (0–5)</Label>
                <Input type="number" min={0} max={5} value={tConfidence} onChange={(e) => setTConfidence(Number(e.target.value))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setTopicModalOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Topic
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Module Modal */}
      <Dialog open={moduleModalOpen} onOpenChange={setModuleModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Module</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateModule} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Module title</Label>
              <Input value={mTitle} onChange={(e) => setMTitle(e.target.value)} required placeholder="e.g. Core Foundations" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={mDesc} onChange={(e) => setMDesc(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setModuleModalOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit" disabled={saving}>Create Module</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
