"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { createNoteAction } from "@/lib/actions/knowledge";

export function QuickNoteWidget() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !title.trim()) return;
    setSaving(true);
    const res = await createNoteAction({
      title: title.trim() || "Quick Note",
      content_text: content.trim(),
      content_markdown: content.trim(),
      folder: "Quick Notes",
      is_quick_note: true,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to save note.");
      return;
    }
    setTitle("");
    setContent("");
    toast.success("Quick note saved.");
    router.refresh();
  };

  return (
    <form onSubmit={handleSave} className="space-y-2.5">
      <Input
        placeholder="Note title (optional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="h-8 text-xs"
      />
      <Textarea
        placeholder="Capture a formula, idea, or revision reminder..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="min-h-[84px] text-xs resize-none"
      />
      <Button type="submit" size="sm" className="w-full h-8 text-xs" disabled={saving || (!title.trim() && !content.trim())}>
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
        Save Quick Note
      </Button>
    </form>
  );
}
