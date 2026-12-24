import { getAuthenticatedUser } from "@/lib/supabase/server";
import { FlashcardDecksClient } from "@/components/flashcards/decks-client";

export default async function FlashcardsPage() {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: decks }, { data: cards }, { data: subjects }] = await Promise.all([
    supabase.from("flashcard_decks").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }),
    supabase.from("flashcards").select("id, deck_id, next_review_date").eq("user_id", user.id),
    supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order", { ascending: true }),
  ]);

  return <FlashcardDecksClient decks={decks ?? []} cards={cards ?? []} subjects={subjects ?? []} />;
}
