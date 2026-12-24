"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/server";
import {
  flashcardDeckSchema,
  flashcardSchema,
  noteSchema,
} from "@/lib/validations/schemas";
import { computeNextRevision } from "@/lib/algorithms/spaced-repetition";
import { syncUserAchievements, type ActionResult } from "./core";
import type { RevisionRating } from "@/lib/types/database";

// --- Notes ---

export async function createNoteAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = noteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid note." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("notes")
    .insert({
      user_id: user.id,
      ...parsed.data,
      subject_id: parsed.data.subject_id || null,
      module_id: parsed.data.module_id || null,
      topic_id: parsed.data.topic_id || null,
      resource_id: parsed.data.resource_id || null,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  revalidatePath("/dashboard");
  return { ok: true, data };
}

export async function updateNoteAction(id: string, raw: unknown): Promise<ActionResult<{ updatedAt: string }>> {
  const parsed = noteSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid note." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("notes")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("updated_at")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  revalidatePath(`/notes/${id}`);
  revalidatePath("/dashboard");
  return { ok: true, data: { updatedAt: data.updated_at } };
}

export async function deleteNoteAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("notes").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  revalidatePath("/dashboard");
  return { ok: true };
}

// --- Revision Center ---

export async function reviewRevisionItemAction(
  revisionItemId: string,
  rating: RevisionRating,
  notes = ""
): Promise<ActionResult<{ nextReviewDate: string; intervalDays: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const [{ data: item }, { data: settings }] = await Promise.all([
    supabase
      .from("revision_items")
      .select("*")
      .eq("id", revisionItemId)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("user_settings")
      .select("revision_intervals")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!item) return { ok: false, error: "Revision item not found." };

  const next = computeNextRevision(
    {
      intervalIndex: item.interval_index,
      intervalDays: item.interval_days,
      easeFactor: Number(item.ease_factor),
      repetitions: item.repetitions,
      lapses: item.lapses,
    },
    rating,
    settings?.revision_intervals ?? [1, 3, 7, 14, 30]
  );

  const { error: updateError } = await supabase
    .from("revision_items")
    .update({
      interval_index: next.intervalIndex,
      interval_days: next.intervalDays,
      ease_factor: next.easeFactor,
      repetitions: next.repetitions,
      lapses: next.lapses,
      next_review_date: next.nextReviewDate,
      last_reviewed_at: new Date().toISOString(),
      last_rating: rating,
    })
    .eq("id", revisionItemId)
    .eq("user_id", user.id);

  if (updateError) return { ok: false, error: updateError.message };

  await supabase.from("revision_history").insert({
    user_id: user.id,
    revision_item_id: revisionItemId,
    topic_id: item.topic_id,
    rating,
    previous_interval_days: item.interval_days,
    new_interval_days: next.intervalDays,
    notes,
  });

  // Also reflect weak/strong status back onto the topic
  if (item.topic_id) {
    const newConfidence = rating === "again" ? 1 : rating === "hard" ? 2 : rating === "good" ? 4 : 5;
    await supabase
      .from("topics")
      .update({
        status: rating === "again" ? "needs_revision" : "completed",
        confidence_level: newConfidence,
        last_studied_at: new Date().toISOString(),
      })
      .eq("id", item.topic_id)
      .eq("user_id", user.id);
  }

  await syncUserAchievements();
  revalidatePath("/revision");
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  revalidatePath("/subjects");
  return { ok: true, data: { nextReviewDate: next.nextReviewDate, intervalDays: next.intervalDays } };
}

export async function rescheduleRevisionAction(id: string, newDate: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("revision_items")
    .update({ next_review_date: newDate })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/revision");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function toggleRevisionActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("revision_items")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/revision");
  return { ok: true };
}

// --- Flashcards ---

export async function createDeckAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = flashcardDeckSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid deck." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("flashcard_decks")
    .insert({
      user_id: user.id,
      ...parsed.data,
      subject_id: parsed.data.subject_id || null,
      topic_id: parsed.data.topic_id || null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/flashcards");
  return { ok: true, data };
}

export async function deleteDeckAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("flashcard_decks").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/flashcards");
  return { ok: true };
}

export async function createFlashcardAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = flashcardSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid flashcard." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data, error } = await supabase
    .from("flashcards")
    .insert({ user_id: user.id, ...parsed.data })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/flashcards");
  revalidatePath(`/flashcards/${parsed.data.deck_id}`);
  return { ok: true, data };
}

export async function bulkCreateFlashcardsAction(
  deckId: string,
  cards: { front: string; back: string; hint?: string }[]
): Promise<ActionResult<{ created: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const rows = cards
    .filter((c) => c.front.trim() && c.back.trim())
    .slice(0, 200)
    .map((c) => ({
      user_id: user.id,
      deck_id: deckId,
      front: c.front.trim(),
      back: c.back.trim(),
      hint: (c.hint ?? "").trim(),
    }));

  if (rows.length === 0) return { ok: false, error: "No valid flashcards found." };

  const { error } = await supabase.from("flashcards").insert(rows);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/flashcards");
  revalidatePath(`/flashcards/${deckId}`);
  return { ok: true, data: { created: rows.length } };
}

export async function deleteFlashcardAction(id: string, deckId: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase.from("flashcards").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/flashcards/${deckId}`);
  revalidatePath("/flashcards");
  return { ok: true };
}

export async function reviewFlashcardAction(
  cardId: string,
  deckId: string,
  rating: RevisionRating
): Promise<ActionResult<{ nextReviewDate: string }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data: card } = await supabase
    .from("flashcards")
    .select("*")
    .eq("id", cardId)
    .eq("user_id", user.id)
    .single();
  if (!card) return { ok: false, error: "Flashcard not found." };

  const next = computeNextRevision(
    {
      intervalIndex: card.repetitions,
      intervalDays: card.interval_days,
      easeFactor: Number(card.ease_factor),
      repetitions: card.repetitions,
      lapses: 0,
    },
    rating
  );

  const { error } = await supabase
    .from("flashcards")
    .update({
      interval_days: next.intervalDays,
      ease_factor: next.easeFactor,
      repetitions: next.repetitions,
      next_review_date: next.nextReviewDate,
      last_reviewed_at: new Date().toISOString(),
      last_rating: rating,
    })
    .eq("id", cardId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };

  await supabase.from("flashcard_reviews").insert({
    user_id: user.id,
    flashcard_id: cardId,
    deck_id: deckId,
    rating,
    previous_interval_days: card.interval_days,
    new_interval_days: next.intervalDays,
  });

  revalidatePath(`/flashcards/${deckId}`);
  revalidatePath("/flashcards");
  return { ok: true, data: { nextReviewDate: next.nextReviewDate } };
}
