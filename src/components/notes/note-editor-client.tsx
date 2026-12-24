"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import LinkExtension from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  Code,
  Download,
  Eye,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Quote,
  Table as TableIcon,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateNoteAction } from "@/lib/actions/knowledge";
import { isSafeHttpUrl } from "@/lib/security/guards";
import type { Note, Resource, Subject, Topic } from "@/lib/types/database";

const lowlight = createLowlight(common);

export function NoteEditorClient({
  note,
  subjects,
  topics,
  resources,
}: {
  note: Note;
  subjects: Subject[];
  topics: Topic[];
  resources: Resource[];
}) {
  const [title, setTitle] = useState(note.title);
  const [folder, setFolder] = useState(note.folder);
  const [subjectId, setSubjectId] = useState(note.subject_id ?? "none");
  const [topicId, setTopicId] = useState(note.topic_id ?? "none");
  const [resourceId, setResourceId] = useState(note.resource_id ?? "none");
  const [tagsInput, setTagsInput] = useState((note.tags ?? []).join(", "));
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("saved");
  const [distractionFree, setDistractionFree] = useState(false);
  const [previewMath, setPreviewMath] = useState(false);
  const [plainPreviewText, setPlainPreviewText] = useState(note.content_text);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistNote = async (payload: {
    title?: string;
    content_json?: Record<string, unknown>;
    content_text?: string;
    folder?: string;
    subject_id?: string | null;
    topic_id?: string | null;
    resource_id?: string | null;
    tags?: string[];
  }) => {
    setSaveState("saving");
    const res = await updateNoteAction(note.id, payload);
    if (!res.ok) {
      setSaveState("error");
      toast.error(res.error ?? "Failed to save note.");
      return;
    }
    setSaveState("saved");
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlockLowlight.configure({ lowlight }),
      Placeholder.configure({
        placeholder: "Write your notes, Markdown, code snippets, or LaTeX like $O(n \\log n)$...",
      }),
      LinkExtension.configure({
        openOnClick: false,
        validate: (href) => isSafeHttpUrl(href),
      }),
      ImageExtension,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: note.content_json ?? (note.content_text ? `<p>${note.content_text.replace(/</g, "&lt;")}</p>` : ""),
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON() as Record<string, unknown>;
      const text = ed.getText();
      setPlainPreviewText(text);
      setSaveState("saving");
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        persistNote({
          title,
          content_json: json,
          content_text: text,
          folder,
          subject_id: subjectId === "none" ? null : subjectId,
          topic_id: topicId === "none" ? null : topicId,
          resource_id: resourceId === "none" ? null : resourceId,
          tags: tagsInput.split(",").map((t) => t.trim()).filter(Boolean),
        });
      }, 900);
    },
    editorProps: {
      attributes: {
        class: "prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[420px] px-1 py-2",
      },
    },
  });

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleMetaSave = (next: Partial<{
    title: string;
    folder: string;
    subject_id: string | null;
    topic_id: string | null;
    resource_id: string | null;
    tags: string[];
  }>) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => persistNote(next), 500);
  };

  const handleExportMarkdown = () => {
    const content = `# ${title}\n\n${editor?.getText() ?? plainPreviewText}`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "note").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addSafeLink = () => {
    if (!editor) return;
    const raw = window.prompt("Enter link URL (https://...)");
    if (!raw) return;
    if (!isSafeHttpUrl(raw)) {
      toast.error("Only http:// and https:// URLs are allowed.");
      return;
    }
    editor.chain().focus().setLink({ href: raw }).run();
  };

  return (
    <div
      className={
        distractionFree
          ? "fixed inset-0 z-50 bg-background overflow-y-auto p-6 lg:px-24"
          : "space-y-4"
      }
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-3">
          {!distractionFree && (
            <Button variant="ghost" size="sm" asChild className="h-8 text-xs">
              <Link href="/notes">
                <ArrowLeft className="h-3.5 w-3.5" /> Notes
              </Link>
            </Button>
          )}
          <div className="flex items-center gap-1.5 text-xs">
            {saveState === "saving" && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Saving...
              </span>
            )}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1 text-emerald-500">
                <Check className="h-3 w-3" /> Saved
              </span>
            )}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1 text-rose-500">
                <AlertCircle className="h-3 w-3" /> Failed to save
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant={previewMath ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setPreviewMath((v) => !v)}
          >
            <Eye className="h-3.5 w-3.5" /> {previewMath ? "Editor" : "Math Preview"}
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExportMarkdown}>
            <Download className="h-3.5 w-3.5" /> Export MD
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setDistractionFree((v) => !v)}
          >
            {distractionFree ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {distractionFree ? "Exit Focus" : "Zen Mode"}
          </Button>
        </div>
      </div>

      {/* Title & Metadata Links */}
      <div className="space-y-3">
        <Input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            handleMetaSave({ title: e.target.value });
          }}
          placeholder="Note title..."
          className="text-xl font-semibold border-none bg-transparent px-1 h-auto py-1 shadow-none focus-visible:ring-0"
        />

        {!distractionFree && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 rounded-lg border border-border bg-card/60 p-3">
            <div className="space-y-1">
              <Label className="text-[10px] uppercase text-muted-foreground">Subject</Label>
              <Select
                value={subjectId}
                onValueChange={(v) => {
                  setSubjectId(v);
                  persistNote({ subject_id: v === "none" ? null : v });
                }}
              >
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase text-muted-foreground">Topic Link</Label>
              <Select
                value={topicId}
                onValueChange={(v) => {
                  setTopicId(v);
                  persistNote({ topic_id: v === "none" ? null : v });
                }}
              >
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {topics.map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase text-muted-foreground">Resource Link</Label>
              <Select
                value={resourceId}
                onValueChange={(v) => {
                  setResourceId(v);
                  persistNote({ resource_id: v === "none" ? null : v });
                }}
              >
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {resources.map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase text-muted-foreground">Folder</Label>
              <Input
                value={folder}
                onChange={(e) => {
                  setFolder(e.target.value);
                  handleMetaSave({ folder: e.target.value });
                }}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase text-muted-foreground">Tags</Label>
              <Input
                value={tagsInput}
                onChange={(e) => {
                  setTagsInput(e.target.value);
                  handleMetaSave({
                    tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
                  });
                }}
                placeholder="exam, formula"
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Formatting Toolbar */}
      {!previewMath && editor && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1.5 sticky top-14 z-10">
          <Button variant={editor.isActive("heading", { level: 1 }) ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} aria-label="Heading 1"><Heading1 className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("heading", { level: 2 }) ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} aria-label="Heading 2"><Heading2 className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("bold") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleBold().run()} aria-label="Bold"><Bold className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("italic") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleItalic().run()} aria-label="Italic"><Italic className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("bulletList") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleBulletList().run()} aria-label="Bullet list"><List className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("orderedList") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleOrderedList().run()} aria-label="Ordered list"><ListOrdered className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("taskList") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleTaskList().run()} aria-label="Checklist"><CheckSquare className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("blockquote") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleBlockquote().run()} aria-label="Quote"><Quote className="h-3.5 w-3.5" /></Button>
          <Button variant={editor.isActive("codeBlock") ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().toggleCodeBlock().run()} aria-label="Code block"><Code className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={addSafeLink} aria-label="Insert link"><Link2 className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} aria-label="Insert table"><TableIcon className="h-3.5 w-3.5" /></Button>
        </div>
      )}

      {/* Editor or Math/Markdown Preview */}
      <div className="rounded-xl border border-border bg-card p-5 min-h-[460px]">
        {previewMath ? (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
              {plainPreviewText}
            </ReactMarkdown>
          </div>
        ) : (
          <EditorContent editor={editor} />
        )}
      </div>
    </div>
  );
}
