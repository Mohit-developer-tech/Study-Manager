"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Layers, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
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
import { EmptyState, PageHeader } from "@/components/shared/common";
import { createDeckAction, deleteDeckAction } from "@/lib/actions/knowledge";
import { toISODate } from "@/lib/utils";
import type { Flashcard, FlashcardDeck, Subject } from "@/lib/types/database";

export function FlashcardDecksClient({
  decks,
  cards,
  subjects,
}: {
  decks: FlashcardDeck[];
  cards: Pick<Flashcard, "id" | "deck_id" | "next_review_date">[];
  subjects: Subject[];
}) {
  const router = useRouter();
  const today = toISODate();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("none");

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = subjects.find((s) => s.id === subjectId);
    const res = await createDeckAction({
      title,
      description,
      subject_id: subjectId === "none" ? null : subjectId,
      color: sub?.color ?? "#6366F1",
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to create deck.");
      return;
    }
    setTitle("");
    setDescription("");
    setOpen(false);
    toast.success("Deck created.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flashcards"
        description="Active recall decks with Markdown, code blocks, 3D flip animations, shuffle mode, and spaced repetition."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Deck
          </Button>
        }
      />

      {decks.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No flashcard decks yet"
          description="Create subject or topic decks and review with spaced repetition."
          actionLabel="Create Deck"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => {
            const deckCards = cards.filter((c) => c.deck_id === deck.id);
            const due = deckCards.filter((c) => c.next_review_date <= today).length;
            const sub = deck.subject_id ? subjectMap.get(deck.subject_id) : null;
            return (
              <Card key={deck.id} className="hover:border-primary/40 transition-colors">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate">{deck.title}</h3>
                      {sub && (
                        <span className="text-[11px] font-medium" style={{ color: sub.color }}>
                          {sub.name}
                        </span>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-rose-400"
                      onClick={async () => {
                        await deleteDeckAction(deck.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {deck.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{deck.description}</p>
                  )}
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-border/60">
                    <span className="text-muted-foreground tabular-nums">{deckCards.length} cards</span>
                    <span className={`font-semibold tabular-nums ${due > 0 ? "text-primary" : "text-emerald-500"}`}>
                      {due} due
                    </span>
                  </div>
                  <Button variant="outline" size="sm" className="w-full h-8 text-xs" asChild>
                    <Link href={`/flashcards/${deck.id}`}>
                      Open &amp; Study <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Flashcard Deck</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Deck Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. GATE OS Concepts" />
            </div>
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select value={subjectId} onValueChange={setSubjectId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General</SelectItem>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit">Create Deck</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
