"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertCircle, Loader2, Save, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/common";
import { createNoteAction } from "@/lib/actions/knowledge";
import type { Note } from "@/lib/types/database";

const AI_TASKS = [
  { id: "chat", label: "General Study Q&A" },
  { id: "explain_concept", label: "Explain a Difficult Concept" },
  { id: "summarize_note", label: "Summarize Selected Note" },
  { id: "generate_mcqs", label: "Generate Practice MCQs" },
  { id: "generate_flashcards", label: "Generate Flashcards (JSON)" },
  { id: "study_plan", label: "Create Personalized Study Plan" },
  { id: "revision_priorities", label: "Suggest Revision Priorities" },
  { id: "weak_topics", label: "Analyze Weak Topics (From Stats)" },
  { id: "explain_code", label: "Explain Coding Concept" },
  { id: "roadmap", label: "Create Topic Learning Roadmap" },
] as const;

export function AIAssistantClient({
  geminiConfigured,
  notes,
}: {
  geminiConfigured: boolean;
  notes: Pick<Note, "id" | "title" | "content_text">[];
}) {
  const [task, setTask] = useState<string>("chat");
  const [prompt, setPrompt] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState("none");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    const userPrompt = prompt.trim();
    const noteContext =
      selectedNoteId !== "none"
        ? notes.find((n) => n.id === selectedNoteId)?.content_text ?? ""
        : "";

    setMessages((prev) => [...prev, { role: "user", text: userPrompt }]);
    setPrompt("");

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task,
          prompt: userPrompt,
          context: noteContext,
          includeStats: task === "weak_topics" || task === "revision_priorities",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "AI request failed.");
      setMessages((prev) => [...prev, { role: "assistant", text: json.text }]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI error.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAsNote = async (content: string) => {
    const res = await createNoteAction({
      title: `AI Summary — ${task.replace(/_/g, " ")}`,
      content_text: content,
      content_markdown: content,
      folder: "AI Notes",
    });
    if (res.ok) {
      toast.success("Saved to My Notes (confirmed by user).");
    } else {
      toast.error(res.error ?? "Failed to save note.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Study Assistant"
        description="Optional Gemini-powered assistant proxied securely on the server. AI-generated outputs always require your confirmation before saving."
      />

      {!geminiConfigured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Gemini API Key not configured</div>
            <p className="mt-0.5 text-amber-200/80">
              Set <code className="bg-black/20 px-1 rounded">GEMINI_API_KEY</code> on the server (in <code>.env.local</code> or Vercel env vars) to enable AI features. Never prefix it with <code>NEXT_PUBLIC_</code>. All other StudyOS features work normally without it.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <Card className="lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-primary" /> Mode &amp; Context
            </CardTitle>
            <CardDescription>User note content is framed as untrusted data.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Task</Label>
              <Select value={task} onValueChange={setTask}>
                <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AI_TASKS.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Attach Note (optional)</Label>
              <Select value={selectedNoteId} onValueChange={setSelectedNoteId}>
                <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No note attached</SelectItem>
                  {notes.map((n) => (
                    <SelectItem key={n.id} value={n.id}>{n.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 flex flex-col min-h-[480px]">
          <CardContent className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 text-muted-foreground">
                <Sparkles className="h-8 w-8 mb-3 opacity-50" />
                <div className="text-sm font-medium text-foreground">Ask StudyOS AI</div>
                <p className="text-xs max-w-md mt-1">
                  Summarize notes, generate MCQs or flashcards, explain algorithms, or analyze your weak topics.
                </p>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-xl p-4 text-xs space-y-2 ${
                    m.role === "user"
                      ? "bg-primary/10 border border-primary/20 ml-auto max-w-xl"
                      : "bg-muted/40 border border-border max-w-3xl"
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {m.role === "user" ? "You" : "StudyOS AI"}
                  </div>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                  </div>
                  {m.role === "assistant" && (
                    <div className="pt-2 border-t border-border/60 flex justify-end">
                      <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleSaveAsNote(m.text)}>
                        <Save className="h-3 w-3" /> Confirm &amp; Save as Note
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>

          <form onSubmit={handleSend} className="border-t border-border p-4 flex gap-2">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask a question, paste a concept, or request practice MCQs..."
              className="min-h-[48px] max-h-32 text-xs"
            />
            <Button type="submit" disabled={loading || !prompt.trim()} className="self-end">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
