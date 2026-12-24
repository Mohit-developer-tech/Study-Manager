/**
 * Reads Supabase configuration from environment variables.
 * Supports the prompt-specified NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and falls
 * back to NEXT_PUBLIC_SUPABASE_ANON_KEY for compatibility with older setups.
 */
export function getSupabaseConfig(): {
  url: string;
  key: string;
  configured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  const validUrl = url.startsWith("https://") || url.startsWith("http://localhost");
  const placeholder =
    url.includes("your-project-ref") || key.includes("your-supabase-");

  return {
    url,
    key,
    configured: Boolean(url && key && validUrl && !placeholder),
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  return key.length > 10;
}
