"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  ExternalLink,
  FileText,
  Grid,
  Image as ImageIcon,
  List,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Video,
  Play,
  FolderPlus,
  Download,
  Edit2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { EmptyState, PageHeader, PriorityBadge } from "@/components/shared/common";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ResourceViewerDialog } from "@/components/shared/resource-viewer-dialog";
import {
  RESOURCE_TYPE_LABELS,
  type Resource,
  type ResourceCollection,
  type ResourceStatus,
  type ResourceType,
  type Subject,
  type Topic,
} from "@/lib/types/database";
import {
  bulkImportResourcesAction,
  createCollectionAction,
  createResourceAction,
  deleteCollectionAction,
  deleteResourceAction,
  toggleResourceFavoriteAction,
  touchResourceAccessAction,
  updateResourceAction,
  updateResourceStatusAction,
} from "@/lib/actions/resources";
import { createClient } from "@/lib/supabase/client";
import { ADMIN_USER_ID } from "@/lib/security/admin";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  sanitizeFileName,
} from "@/lib/security/guards";
import {
  extractYouTubeId,
  extractYouTubePlaylistId,
  formatMinutes,
  isImageResource,
} from "@/lib/utils";

const ALL_TYPES = Object.entries(RESOURCE_TYPE_LABELS) as [ResourceType, string][];

export function ResourcesClient({
  initialResources,
  initialSignedUrls = {},
  subjects,
  topics,
  collections,
  canEdit = true,
}: {
  initialResources: Resource[];
  initialSignedUrls?: Record<string, string>;
  subjects: Subject[];
  topics: Topic[];
  collections: ResourceCollection[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [resources, setResources] = useState<Resource[]>(initialResources);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>(initialSignedUrls);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"recent" | "title" | "priority">("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    setResources(initialResources);
  }, [initialResources]);

  useEffect(() => {
    setSignedUrls((prev) => ({ ...prev, ...initialSignedUrls }));
  }, [initialSignedUrls]);

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [viewerResource, setViewerResource] = useState<Resource | null>(null);

  // Add/Edit form state
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>("website");
  const [subjectId, setSubjectId] = useState<string>("none");
  const [topicId, setTopicId] = useState<string>("none");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [status, setStatus] = useState<ResourceStatus>("not_started");
  const [tagsInput, setTagsInput] = useState("");
  const [estimatedMin, setEstimatedMin] = useState(0);
  const [remarks, setRemarks] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string | null>(null);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!uploadFile || !uploadFile.type.startsWith("image/")) {
      setUploadPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(uploadFile);
    setUploadPreviewUrl(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [uploadFile]);

  // Bulk import state
  const [bulkText, setBulkText] = useState("");
  const [bulkSubjectId, setBulkSubjectId] = useState<string>("none");
  const [bulkType, setBulkType] = useState<ResourceType>("website");

  // Collection state
  const [colName, setColName] = useState("");
  const [colDesc, setColDesc] = useState("");

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = resources.filter((r) => {
      if (filterType !== "all" && r.resource_type !== filterType) return false;
      if (filterSubject !== "all" && r.subject_id !== filterSubject) return false;
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (favoritesOnly && !r.is_favorite) return false;
      if (q) {
        const hay = `${r.title} ${r.description} ${r.url ?? ""} ${(r.tags ?? []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "priority") {
      const rank: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
      return [...list].sort((a, b) => (rank[b.priority] ?? 0) - (rank[a.priority] ?? 0));
    }
    return [...list].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }, [resources, search, filterType, filterSubject, filterStatus, favoritesOnly, sortBy]);

  const openAdd = () => {
    setEditing(null);
    setTitle("");
    setUrl("");
    setDescription("");
    setResourceType("website");
    setSubjectId("none");
    setTopicId("none");
    setPriority("medium");
    setStatus("not_started");
    setTagsInput("");
    setEstimatedMin(0);
    setRemarks("");
    setUploadFile(null);
    setAddOpen(true);
  };

  const openEdit = (r: Resource) => {
    setEditing(r);
    setTitle(r.title);
    setUrl(r.url ?? "");
    setDescription(r.description);
    setResourceType(r.resource_type);
    setSubjectId(r.subject_id ?? "none");
    setTopicId(r.topic_id ?? "none");
    setPriority(r.priority);
    setStatus(r.status);
    setTagsInput((r.tags ?? []).join(", "));
    setEstimatedMin(r.estimated_minutes);
    setRemarks(r.remarks);
    setUploadFile(null);
    setAddOpen(true);
  };

  const handleFetchMetadata = async () => {
    if (!url.trim()) return;
    setFetchingMeta(true);
    try {
      const res = await fetch("/api/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const json = await res.json();
      if (res.ok && json.title) {
        if (!title.trim()) setTitle(json.title);
        if (!description.trim() && json.description) setDescription(json.description);
        toast.success("Metadata retrieved.");
      } else {
        toast.info("Could not auto-fetch metadata. Please enter the title manually.");
      }
    } catch {
      toast.info("Metadata fetch failed. Please enter details manually.");
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let uploadedMeta: {
        storage_path?: string | null;
        file_name?: string | null;
        file_size_bytes?: number | null;
        mime_type?: string | null;
      } = {};
      let freshSignedUrl: string | null = null;

      if (uploadFile) {
        if (uploadFile.size <= 0 || uploadFile.size > MAX_UPLOAD_SIZE_BYTES) {
          throw new Error("File size must be between 1 byte and 50 MB.");
        }
        if (!ALLOWED_UPLOAD_MIME_TYPES.has(uploadFile.type)) {
          throw new Error("Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, TXT, Markdown.");
        }

        const browserSupabase = createClient();
        const { data: sessionData } = await browserSupabase.auth.getSession();
        const ownerFolder = sessionData.session?.user?.id || ADMIN_USER_ID;
        const safeName = sanitizeFileName(uploadFile.name);
        const path = `${ownerFolder}/${Date.now()}-${safeName}`;

        const { error: uploadErr } = await browserSupabase.storage
          .from("study-resources")
          .upload(path, uploadFile, {
            contentType: uploadFile.type,
            upsert: false,
          });
        if (uploadErr) throw new Error(uploadErr.message || "File upload failed.");

        uploadedMeta = {
          storage_path: path,
          file_name: uploadFile.name,
          file_size_bytes: uploadFile.size,
          mime_type: uploadFile.type,
        };

        if (uploadFile.type.startsWith("image/")) {
          const { data: signedData } = await browserSupabase.storage
            .from("study-resources")
            .createSignedUrl(path, 3600);
          freshSignedUrl = signedData?.signedUrl ?? null;
        }
      } else if (editing) {
        uploadedMeta = {
          storage_path: editing.storage_path,
          file_name: editing.file_name,
          file_size_bytes: editing.file_size_bytes,
          mime_type: editing.mime_type,
        };
      }

      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        title: title.trim() || uploadFile?.name || "Untitled Resource",
        url: url.trim() || null,
        description: description.trim(),
        resource_type: uploadFile?.type === "application/pdf" ? "pdf" : resourceType,
        subject_id: subjectId === "none" ? null : subjectId,
        topic_id: topicId === "none" ? null : topicId,
        priority,
        status,
        tags,
        estimated_minutes: estimatedMin,
        remarks: remarks.trim(),
        ...uploadedMeta,
      };

      const res = editing
        ? await updateResourceAction(editing.id, payload)
        : await createResourceAction(payload);

      if (!res.ok) throw new Error(res.error || "Failed to save resource.");

      const savedResource = res.data?.resource;
      if (savedResource) {
        setResources((prev) =>
          editing
            ? prev.map((item) => (item.id === savedResource.id ? savedResource : item))
            : [savedResource, ...prev]
        );
        if (freshSignedUrl) {
          setSignedUrls((prev) => ({ ...prev, [savedResource.id]: freshSignedUrl as string }));
        }
      } else {
        router.refresh();
      }

      toast.success(editing ? "Resource updated." : "Resource saved to library.");
      setAddOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save resource.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenViewer = (r: Resource) => {
    setViewerResource(r);
    if (!r.storage_path) {
      touchResourceAccessAction(r.id).catch(() => {});
    }
  };

  const handleBulkImport = async () => {
    const raw = bulkText.trim();
    if (!raw) return;
    setSaving(true);
    try {
      let items: { title: string; url?: string | null; resource_type?: string; subject_id?: string | null; description?: string }[] = [];

      if (raw.startsWith("[")) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          items = parsed.map((row) => ({
            title: String(row.title || row.url || "Untitled"),
            url: row.url ? String(row.url) : null,
            resource_type: row.resource_type || bulkType,
            subject_id: bulkSubjectId === "none" ? null : bulkSubjectId,
            description: String(row.description || ""),
          }));
        }
      } else {
        // Parse one URL per line (or "Title | URL")
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        items = lines.map((line) => {
          if (line.includes("|")) {
            const [t, u] = line.split("|").map((s) => s.trim());
            return {
              title: t || u,
              url: u,
              resource_type: bulkType,
              subject_id: bulkSubjectId === "none" ? null : bulkSubjectId,
            };
          }
          return {
            title: line.replace(/^https?:\/\//, "").slice(0, 80),
            url: line,
            resource_type: bulkType,
            subject_id: bulkSubjectId === "none" ? null : bulkSubjectId,
          };
        });
      }

      const res = await bulkImportResourcesAction(items);
      if (!res.ok) throw new Error(res.error);
      toast.success(`Imported ${res.data?.imported ?? 0} resources (${res.data?.skipped ?? 0} skipped/duplicates).`);
      setBulkText("");
      setBulkOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid import format.");
    } finally {
      setSaving(false);
    }
  };

  const handleCsvUpload = (file: File) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const items = results.data.map((row) => ({
          title: row.title || row.Title || row.url || row.URL || "Untitled",
          url: row.url || row.URL || null,
          resource_type: row.resource_type || row.type || bulkType,
          description: row.description || "",
          subject_id: bulkSubjectId === "none" ? null : bulkSubjectId,
        }));
        const res = await bulkImportResourcesAction(items);
        if (res.ok) {
          toast.success(`CSV imported: ${res.data?.imported} added, ${res.data?.skipped} skipped.`);
          setBulkOpen(false);
          router.refresh();
        } else {
          toast.error(res.error ?? "CSV import failed.");
        }
      },
    });
  };

  const availableTopics = topics.filter((t) => subjectId === "none" || t.subject_id === subjectId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resource Library"
        description="Centralize websites, YouTube playlists, GitHub repos, books, PYQs, and private PDFs with duplicate detection."
        actions={
          canEdit ? (
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/api/export?format=csv&scope=resources">
                <Download className="h-3.5 w-3.5" /> Export CSV
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCollectionOpen(true)}>
              <FolderPlus className="h-3.5 w-3.5" /> Collections
            </Button>
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Bulk Import
            </Button>
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" /> Add Resource
            </Button>
          </>
          ) : (
            <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              Read-only library
            </span>
          )
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, tags, URL..."
              className="pl-8 h-8 text-xs"
            />
          </div>

          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="h-8 w-[140px] text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {ALL_TYPES.map(([k, label]) => (
                <SelectItem key={k} value={k}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-8 w-[125px] text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="not_started">Not Started</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant={favoritesOnly ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setFavoritesOnly((v) => !v)}
          >
            <Star className={`h-3.5 w-3.5 ${favoritesOnly ? "fill-amber-400 text-amber-400" : ""}`} />
            Favorites
          </Button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as "recent" | "title" | "priority")}>
            <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Newest</SelectItem>
              <SelectItem value="title">Title A–Z</SelectItem>
              <SelectItem value="priority">Priority</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex rounded-md border border-border p-0.5 bg-muted/40">
            <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => setViewMode("grid")} aria-label="Grid view">
              <Grid className="h-3.5 w-3.5" />
            </Button>
            <Button variant={viewMode === "list" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => setViewMode("list")} aria-label="List view">
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No resources match your filters"
          description="Add your real study links, YouTube playlists, GitHub repositories, or upload PDFs to private Supabase Storage."
          actionLabel="Add First Resource"
          onAction={openAdd}
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((r) => {
            const sub = r.subject_id ? subjectMap.get(r.subject_id) : null;
            const ytThumbId = r.url ? extractYouTubeId(r.url) : null;
            const isEmbeddableYt =
              r.url && (ytThumbId || extractYouTubePlaylistId(r.url));
            const isImg = isImageResource(r);
            const imgSrc = isImg ? signedUrls[r.id] || r.url || null : null;
            return (
              <Card key={r.id} className="group flex flex-col justify-between overflow-hidden hover:border-accent/50 transition-colors">
                {imgSrc ? (
                  <button
                    type="button"
                    onClick={() => handleOpenViewer(r)}
                    className="relative aspect-video w-full overflow-hidden bg-canvas border-b border-line focus:outline-none"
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
                    onClick={() => handleOpenViewer(r)}
                    className="relative aspect-video w-full overflow-hidden bg-canvas border-b border-line focus:outline-none"
                    aria-label={`Play ${r.title}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${ytThumbId}/hqdefault.jpg`}
                      alt={r.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center transition-colors group-hover:bg-black/40">
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#a98bff] text-[#171025] shadow-lg transition-transform group-hover:scale-110">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </button>
                ) : null}
                <CardContent className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="outline" className="mb-1.5 text-[10px]">
                        {RESOURCE_TYPE_LABELS[r.resource_type]}
                      </Badge>
                      <h3 className="text-sm font-semibold leading-snug line-clamp-2">{r.title}</h3>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={async () => {
                          const nextVal = !r.is_favorite;
                          setResources((prev) =>
                            prev.map((item) => (item.id === r.id ? { ...item, is_favorite: nextVal } : item))
                          );
                          const res = await toggleResourceFavoriteAction(r.id, nextVal);
                          if (!res.ok) {
                            setResources((prev) =>
                              prev.map((item) => (item.id === r.id ? { ...item, is_favorite: !nextVal } : item))
                            );
                            toast.error(res.error ?? "Failed to update favorite.");
                          }
                        }}
                        className="text-muted-foreground hover:text-amber-400 shrink-0"
                        aria-label="Toggle favorite"
                      >
                        <Star className={`h-4 w-4 ${r.is_favorite ? "fill-amber-400 text-amber-400" : ""}`} />
                      </button>
                    )}
                  </div>

                  {r.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{r.description}</p>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {sub && (
                      <span
                        className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium"
                        style={{ backgroundColor: `${sub.color}1A`, color: sub.color }}
                      >
                        {sub.name}
                      </span>
                    )}
                    <PriorityBadge priority={r.priority} />
                    {r.estimated_minutes > 0 && (
                      <span className="text-[10px] text-muted-foreground tabular-nums">
                        {formatMinutes(r.estimated_minutes)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                    {canEdit ? (
                      <Select
                        value={r.status}
                        onValueChange={async (v) => {
                          const prevStatus = r.status;
                          const nextStatus = v as ResourceStatus;
                          setResources((prev) =>
                            prev.map((item) => (item.id === r.id ? { ...item, status: nextStatus } : item))
                          );
                          const res = await updateResourceStatusAction(r.id, nextStatus);
                          if (!res.ok) {
                            setResources((prev) =>
                              prev.map((item) => (item.id === r.id ? { ...item, status: prevStatus } : item))
                            );
                            toast.error(res.error ?? "Failed to update status.");
                          }
                        }}
                      >
                        <SelectTrigger className="h-7 w-[112px] text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="not_started">Not Started</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-[11px] text-muted-foreground capitalize">
                        {r.status.replace(/_/g, " ")}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      {(r.storage_path || isEmbeddableYt || isImg) && (
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => handleOpenViewer(r)}>
                          {isImg ? (
                            <ImageIcon className="h-3 w-3" />
                          ) : r.storage_path ? (
                            <FileText className="h-3 w-3" />
                          ) : (
                            <Video className="h-3 w-3" />
                          )}
                          {isImg ? "Image" : "View"}
                        </Button>
                      )}
                      {r.url && (
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          asChild
                          onClick={() => touchResourceAccessAction(r.id).catch(() => {})}
                        >
                          <a href={r.url} target="_blank" rel="noopener noreferrer" aria-label="Open external link">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      )}
                      {canEdit && (
                        <>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} aria-label="Edit">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-400" onClick={() => setDeleteTarget(r)} aria-label="Delete">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const sub = r.subject_id ? subjectMap.get(r.subject_id) : null;
            const ytThumbId = r.url ? extractYouTubeId(r.url) : null;
            const isImg = isImageResource(r);
            const imgSrc = isImg ? signedUrls[r.id] || r.url || null : null;
            return (
              <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-2.5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {imgSrc ? (
                    <button
                      type="button"
                      onClick={() => handleOpenViewer(r)}
                      className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md border border-line bg-canvas"
                      aria-label={`View ${r.title}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgSrc}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : ytThumbId ? (
                    <button
                      type="button"
                      onClick={() => handleOpenViewer(r)}
                      className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md border border-line bg-canvas group"
                      aria-label={`Play ${r.title}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://i.ytimg.com/vi/${ytThumbId}/hqdefault.jpg`}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Play className="h-4 w-4 text-white fill-white" />
                      </span>
                    </button>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold truncate">{r.title}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {RESOURCE_TYPE_LABELS[r.resource_type]}
                      </Badge>
                      {sub && (
                        <span className="text-[10px] font-medium" style={{ color: sub.color }}>
                          {sub.name}
                        </span>
                      )}
                    </div>
                    {r.url && <div className="text-[11px] text-muted-foreground truncate mt-0.5">{r.url}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(r.storage_path || isImg) && (
                    <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleOpenViewer(r)}>
                      {isImg ? "Image" : "PDF"}
                    </Button>
                  )}
                  {r.url && (
                    <Button variant="outline" size="icon" className="h-7 w-7" asChild>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" aria-label="Open link">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                  {canEdit && (
                    <>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-400" onClick={() => setDeleteTarget(r)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Resource" : "Add Resource"}</DialogTitle>
            <DialogDescription>Add a URL, upload a private PDF/file, or enter details manually.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>URL (optional if uploading a file)</Label>
              <div className="flex gap-2">
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="text-xs"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleFetchMetadata} disabled={fetchingMeta || !url.trim()}>
                  {fetchingMeta ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  Fetch
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Resource title" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={resourceType} onValueChange={(v) => setResourceType(v as ResourceType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ALL_TYPES.map(([k, label]) => (
                      <SelectItem key={k} value={k}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as "low" | "medium" | "high" | "critical")}>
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
                <Label>Topic</Label>
                <Select value={topicId} onValueChange={setTopicId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {availableTopics.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tags (comma-separated)</Label>
                <Input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="ml, notes, revision" />
              </div>
              <div className="space-y-1.5">
                <Label>Estimated duration (min)</Label>
                <Input type="number" min={0} value={estimatedMin} onChange={(e) => setEstimatedMin(Number(e.target.value))} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Upload PDF / Image / Note file (Private Supabase Storage, max 50MB)</Label>
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="text-xs cursor-pointer"
              />
              {uploadPreviewUrl && (
                <div className="mt-2 overflow-hidden rounded-lg border border-border bg-muted/20 p-2 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadPreviewUrl}
                    alt="Selected preview"
                    className="h-14 w-20 rounded object-cover border border-border shrink-0"
                  />
                  <div className="min-w-0 text-xs">
                    <div className="font-medium truncate">{uploadFile?.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {uploadFile ? `${Math.round(uploadFile.size / 1024)} KB • Ready to upload` : ""}
                    </div>
                  </div>
                </div>
              )}
              {!uploadFile && editing?.file_name && (
                <p className="text-[11px] text-muted-foreground">
                  Currently attached: <span className="font-medium text-foreground">{editing.file_name}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[64px]" />
            </div>

            <div className="space-y-1.5">
              <Label>Personal remarks</Label>
              <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} className="min-h-[56px]" />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editing ? "Save Changes" : "Add Resource"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Modal */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Bulk Import Resources</DialogTitle>
            <DialogDescription>
              Paste one URL per line, use <code>Title | https://...</code>, paste a JSON array, or upload a CSV file. Duplicates are skipped automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Default Subject</Label>
                <Select value={bulkSubjectId} onValueChange={setBulkSubjectId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Default Type</Label>
                <Select value={bulkType} onValueChange={(v) => setBulkType(v as ResourceType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ALL_TYPES.map(([k, label]) => (
                      <SelectItem key={k} value={k}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={"Title | https://example.com\nhttps://github.com/owner/repo"}
              className="min-h-[140px] font-mono text-xs"
            />
            <div className="space-y-1">
              <Label>Or upload CSV (columns: title, url, resource_type, description)</Label>
              <Input
                type="file"
                accept=".csv"
                className="text-xs"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleCsvUpload(file);
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleBulkImport} disabled={saving || !bulkText.trim()}>
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collections Modal */}
      <Dialog open={collectionOpen} onOpenChange={setCollectionOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Resource Collections</DialogTitle>
            <DialogDescription>Group related resources across subjects.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await createCollectionAction(colName, colDesc);
                if (res.ok) {
                  setColName("");
                  setColDesc("");
                  toast.success("Collection created.");
                  router.refresh();
                } else {
                  toast.error(res.error);
                }
              }}
              className="space-y-2"
            >
              <Input value={colName} onChange={(e) => setColName(e.target.value)} placeholder="Collection name" required />
              <Input value={colDesc} onChange={(e) => setColDesc(e.target.value)} placeholder="Short description (optional)" />
              <Button size="sm" type="submit" className="w-full">Create Collection</Button>
            </form>
            <div className="space-y-1.5 pt-2 border-t border-border">
              {collections.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">No collections yet.</p>
              ) : (
                collections.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                    <div>
                      <div className="font-medium">{c.name}</div>
                      {c.description && <div className="text-[11px] text-muted-foreground">{c.description}</div>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-rose-400"
                      onClick={async () => {
                        await deleteCollectionAction(c.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* In-app Viewer (Private PDF/Image signed URL / YouTube embed) */}
      <ResourceViewerDialog
        resource={viewerResource}
        initialSignedUrl={viewerResource ? signedUrls[viewerResource.id] ?? null : null}
        onClose={() => setViewerResource(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This removes the resource record and any uploaded private file."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          setResources((prev) => prev.filter((item) => item.id !== target.id));
          const res = await deleteResourceAction(target.id);
          if (res.ok) {
            toast.success("Resource deleted.");
          } else {
            setResources((prev) => [target, ...prev]);
            toast.error(res.error);
          }
        }}
      />
    </div>
  );
}
