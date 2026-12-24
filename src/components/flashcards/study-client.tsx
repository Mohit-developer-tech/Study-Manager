"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Download, Plus, Shuffle, Trash2 } from "lucide-react";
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
import { EmptyState } from "@/components/shared/common";
import {
  bulkCreateFlashcardsAction,
  createFlashcardAction,
  deleteFlashcardAction,
  reviewFlashcardAction,
} from "@/lib/actions/knowledge";
import { toISODate } from "@/lib/utils";
import type { Flashcard, FlashcardDeck, RevisionRating } from "@/lib/types/database";

export function FlashcardStudyClient({
  deck,
  cards,
}: {
  deck: FlashcardDeck;
  cards: Flashcard[];
}) {
  const router = useRouter();
  const today = toISODate();
  const [orderIds, setOrderIds] = useState<string[]>(() =>
    cards.filter((c) => c.next_review_date <= today).map((c) => c.id)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [importText, setImportText] = useState("");

  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const studyQueue = orderIds.map((id) => cardMap.get(id)).filter(Boolean) as Flashcard[];
  const activeCard = studyQueue[currentIdx];

  const handleShuffle = () => {
    const base = studyQueue.length > 0 ? orderIds : cards.map((c) => c.id);
    const shuffled = [...base].sort(() => Math.random() - 0.5);
    setOrderIds(shuffled);
    setCurrentIdx(0);
    setFlipped(false);
    toast.info("Cards shuffled.");
  };

  const handleRate = async (rating: RevisionRating) => {
    if (!activeCard) return;
    const res = await reviewFlashcardAction(activeCard.id, deck.id, rating);
    if (!res.ok) {
      toast.error(res.error ?? "Review failed.");
      return;
    }
    setFlipped(false);
    if (currentIdx + 1 < studyQueue.length) {
      setCurrentIdx((i) => i + 1);
    } else {
      setOrderIds([]);
      setCurrentIdx(0);
      toast.success("Deck review session complete!");
    }
    router.refresh();
  };

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify(cards.map((c) => ({ front: c.front, back: c.back, hint: c.hint })), null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${deck.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-flashcards.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border/70">
        <div className="space-y-1.5">
          <Link href="/flashcards" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> All Decks
          </Link>
          <h1 className="text-xl font-semibold tracking-tight">{deck.title}</h1>
          {deck.description && <p className="text-xs text-muted-foreground">{deck.description}</p>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleShuffle}>
            <Shuffle className="h-3.5 w-3.5" /> Shuffle
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            Import
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add Card
          </Button>
        </div>
      </div>

      {/* Active Recall Flip Card */}
      {activeCard ? (
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="text-center text-xs text-muted-foreground tabular-nums">
            Card {currentIdx + 1} of {studyQueue.length}
          </div>

          <div
            onClick={() => setFlipped((f) => !f)}
            className="perspective-1000 cursor-pointer select-none"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
          >
            <div
              className={`relative min-h-[280px] w-full transition-transform duration-500 preserve-3d ${
                flipped ? "rotate-y-180" : ""
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden rounded-2xl border border-border bg-card p-8 flex flex-col items-center justify-center text-center shadow-sm">
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground mb-4">
                  Question (Click or Space to flip)
                </span>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeCard.front}</ReactMarkdown>
                </div>
                {activeCard.hint && (
                  <p className="mt-4 text-[11px] text-muted-foreground italic">Hint: {activeCard.hint}</p>
                )}
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-primary/40 bg-card p-8 flex flex-col items-center justify-center text-center shadow-sm overflow-y-auto">
                <span className="text-[10px] uppercase tracking-widest text-primary mb-4">Answer</span>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeCard.back}</ReactMarkdown>
                </div>
              </div>
            </div>
          </div>

          {flipped && (
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              {(
                [
                  ["again", "Again", "border-rose-500/40 text-rose-400"],
                  ["hard", "Hard", "border-amber-500/40 text-amber-400"],
                  ["good", "Good", "border-emerald-500/40 text-emerald-400"],
                  ["easy", "Easy", "border-blue-500/40 text-blue-400"],
                ] as const
              ).map(([rating, label, cls]) => (
                <Button key={rating} variant="outline" size="sm" className={`min-w-[84px] ${cls}`} onClick={() => handleRate(rating)}>
                  {label}
                </Button>
              ))}
            </div>
          )}
        </div>
      ) : cards.length > 0 ? (
        <EmptyState
          icon={<Shuffle className="h-5 w-5" />}
          title="All due cards reviewed!"
          description="Practice all cards in this deck again or add new flashcards."
          actionLabel="Practice All Cards"
          onAction={() => {
            setOrderIds(cards.map((c) => c.id));
            setCurrentIdx(0);
            setFlipped(false);
          }}
        />
      ) : (
        <EmptyState
          icon={<Plus className="h-5 w-5" />}
          title="Deck is empty"
          description="Add your first flashcard or import a JSON array of cards."
          actionLabel="Add Flashcard"
          onAction={() => setAddOpen(true)}
        />
      )}

      {/* Card List */}
      {cards.length > 0 && (
        <div className="space-y-2.5 pt-4">
          <h2 className="text-sm font-semibold">All Cards ({cards.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cards.map((c) => (
              <Card key={c.id}>
                <CardContent className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-semibold line-clamp-2">{c.front}</div>
                    <div className="text-[11px] text-muted-foreground line-clamp-2">{c.back}</div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">Next review: {c.next_review_date}</div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-rose-400 shrink-0"
                    onClick={async () => {
                      await deleteFlashcardAction(c.id, deck.id);
                      router.refresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Add Card Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Flashcard</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await createFlashcardAction({ deck_id: deck.id, front, back, hint });
              if (res.ok) {
                setFront("");
                setBack("");
                setHint("");
                setAddOpen(false);
                toast.success("Card added.");
                router.refresh();
              } else {
                toast.error(res.error);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Front (Markdown / code supported)</Label>
              <Textarea value={front} onChange={(e) => setFront(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Back (Answer)</Label>
              <Textarea value={back} onChange={(e) => setBack(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Hint (optional)</Label>
              <Input value={hint} onChange={(e) => setHint(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" type="button" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button size="sm" type="submit">Save Card</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Flashcards (JSON)</DialogTitle>
          </DialogHeader>
          <Textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"front":"What is BFS complexity?","back":"O(V + E)","hint":"Graph traversal"}]'
            className="min-h-[160px] font-mono text-xs"
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  const arr = JSON.parse(importText);
                  if (!Array.isArray(arr)) throw new Error("Expected JSON array");
                  const res = await bulkCreateFlashcardsAction(deck.id, arr);
                  if (res.ok) {
                    toast.success(`Imported ${res.data?.created} cards.`);
                    setImportText("");
                    setImportOpen(false);
                    router.refresh();
                  } else {
                    toast.error(res.error);
                  }
                } catch {
                  toast.error("Invalid JSON array.");
                }
              }}
            >
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
