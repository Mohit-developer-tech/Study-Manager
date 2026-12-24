"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Plus, Search, Star, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, PageHeader } from "@/components/shared/common";
import { ResourceViewerDialog } from "@/components/shared/resource-viewer-dialog";
import { createNoteAction, deleteNoteAction, updateNoteAction } from "@/lib/actions/knowledge";
import type { Note, Resource, Subject } from "@/lib/types/database";

export function NotesListClient({
  notes,
  subjects,
  pdfNotes = [],
  canEdit = true,
}: {
  notes: Note[];
  subjects: Subject[];
  pdfNotes?: Resource[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [creating, setCreating] = useState(false);
  const [viewerResource, setViewerResource] = useState<Resource | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter !== "all" && n.subject_id !== subjectFilter) return false;
      if (favoritesOnly && !n.is_favorite) return false;
      if (q) {
        const hay = `${n.title} ${n.content_text} ${n.folder} ${(n.tags ?? []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, search, subjectFilter, favoritesOnly]);

  const filteredPdfs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pdfNotes.filter((p) => {
      if (subjectFilter !== "all" && p.subject_id !== subjectFilter) return false;
      if (favoritesOnly && !p.is_favorite) return false;
      if (q && !`${p.title} ${p.description} ${(p.tags ?? []).join(" ")}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [pdfNotes, search, subjectFilter, favoritesOnly]);

  const handleNewNote = async () => {
    setCreating(true);
    const res = await createNoteAction({
      title: "Untitled Note",
      subject_id: subjectFilter === "all" ? null : subjectFilter,
      folder: "General",
    });
    setCreating(false);
    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Failed to create note.");
      return;
    }
    router.push(`/notes/${res.data.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Notes"
        description="Rich-text Markdown notes and your uploaded course PDF notes in one place."
        actions={
          canEdit ? (
            <Button size="sm" onClick={handleNewNote} disabled={creating}>
              {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              New Note
            </Button>
          ) : (
            <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              Read-only PDF notes
            </span>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search written & PDF notes..."
            className="pl-8 h-9 text-xs"
          />
        </div>
        <Select value={subjectFilter} onValueChange={setSubjectFilter}>
          <SelectTrigger className="h-9 w-[165px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant={favoritesOnly ? "secondary" : "outline"}
          size="sm"
          className="h-9 text-xs"
          onClick={() => setFavoritesOnly((v) => !v)}
        >
          <Star className={`h-3.5 w-3.5 ${favoritesOnly ? "fill-amber-400 text-amber-400" : ""}`} />
          Favorites
        </Button>
      </div>

      {/* Uploaded Course PDF Notes */}
      {filteredPdfs.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">
              Uploaded PDF Notes ({filteredPdfs.length})
            </h2>
            <Link href="/resources" className="text-xs text-accent hover:underline">
              Manage in Resource Library
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredPdfs.map((pdf) => {
              const sub = pdf.subject_id ? subjectMap.get(pdf.subject_id) : null;
              return (
                <Card key={pdf.id} className="hover:border-accent/50 transition-colors">
                  <CardContent className="p-4 flex flex-col justify-between gap-3 h-full">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold truncate">{pdf.title}</h3>
                            <div className="text-[11px] text-muted-foreground">
                              {sub?.name ?? "PDF Note"}
                              {pdf.file_size_bytes
                                ? ` • ${
                                    pdf.file_size_bytes > 1024 * 1024
                                      ? `${(pdf.file_size_bytes / (1024 * 1024)).toFixed(1)} MB`
                                      : `${Math.round(pdf.file_size_bytes / 1024)} KB`
                                  }`
                                : ""}
                            </div>
                          </div>
                        </div>
                      </div>
                      {pdf.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {pdf.description}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full h-8 text-xs border-accent/40 text-accent"
                      onClick={() => setViewerResource(pdf)}
                    >
                      <Eye className="h-3.5 w-3.5" /> View PDF
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Written Rich-Text Notes */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-ink">
          Written Notes ({filtered.length})
        </h2>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No written notes yet"
            description="Create rich study notes with code snippets, checklists, tables, and KaTeX math expressions."
            actionLabel="Create First Note"
            onAction={handleNewNote}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filtered.map((note) => {
              const sub = note.subject_id ? subjectMap.get(note.subject_id) : null;
              return (
                <Card key={note.id} className="group hover:border-accent/50 transition-colors flex flex-col justify-between">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/notes/${note.id}`} className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold truncate hover:text-accent transition-colors">
                          {note.title || "Untitled Note"}
                        </h3>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {note.folder} • {new Date(note.updated_at).toLocaleDateString()}
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateNoteAction(note.id, { is_favorite: !note.is_favorite });
                          router.refresh();
                        }}
                        className="text-muted-foreground hover:text-amber-400"
                        aria-label="Toggle favorite"
                      >
                        <Star className={`h-4 w-4 ${note.is_favorite ? "fill-amber-400 text-amber-400" : ""}`} />
                      </button>
                    </div>

                    <Link href={`/notes/${note.id}`} className="block">
                      <p className="text-xs text-muted-foreground line-clamp-3 min-h-[48px]">
                        {note.content_text || "Empty note — click to start writing..."}
                      </p>
                    </Link>

                    <div className="flex items-center justify-between pt-2 border-t border-line">
                      <div className="flex items-center gap-1.5">
                        {sub && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                            style={{ backgroundColor: `${sub.color}22`, color: sub.color }}
                          >
                            {sub.name}
                          </span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-rose-400"
                        onClick={async () => {
                          await deleteNoteAction(note.id);
                          toast.success("Note deleted.");
                          router.refresh();
                        }}
                        aria-label="Delete note"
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
      </section>

      <ResourceViewerDialog
        resource={viewerResource}
        onClose={() => setViewerResource(null)}
      />
    </div>
  );
}
