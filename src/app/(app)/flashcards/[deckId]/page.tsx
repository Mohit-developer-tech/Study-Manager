import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { FlashcardStudyClient } from "@/components/flashcards/study-client";

export default async function FlashcardDeckPage({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  const { deckId } = await params;
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) return null;

  const [{ data: deck }, { data: cards }] = await Promise.all([
    supabase.from("flashcard_decks").select("*").eq("id", deckId).eq("user_id", user.id).maybeSingle(),
    supabase.from("flashcards").select("*").eq("deck_id", deckId).eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);

  if (!deck) notFound();

  return <FlashcardStudyClient deck={deck} cards={cards ?? []} />;
}
