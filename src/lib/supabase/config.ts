function cleanEnv(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").trim();
}

/**
 * Reads Supabase configuration from environment variables.
 * Primary names:
 *  - NEXT_PUBLIC_SUPABASE_URL
 *  - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *
 * Strips accidental surrounding quotes and supports standard fallbacks.
 */
export function getSupabaseConfig(): {
  url: string;
  key: string;
  configured: boolean;
  diagnostics: {
    urlPresent: boolean;
    urlValid: boolean;
    keyPresent: boolean;
  };
} {
  const url = cleanEnv(
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  ).replace(/\/+$/, "");

  const key = cleanEnv(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY
  );

  const urlPresent = url.length > 0;
  const urlValid =
    url.startsWith("https://") ||
    url.startsWith("http://localhost") ||
    url.startsWith("http://127.0.0.1");
  const keyPresent = key.length > 0;
  const placeholder =
    url.includes("your-project-ref") || key.includes("your-supabase-");

  return {
    url,
    key,
    configured: Boolean(urlPresent && urlValid && keyPresent && !placeholder),
    diagnostics: {
      urlPresent,
      urlValid: urlPresent && urlValid && !url.includes("your-project-ref"),
      keyPresent: keyPresent && !key.includes("your-supabase-"),
    },
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function isGeminiConfigured(): boolean {
  const key = cleanEnv(process.env.GEMINI_API_KEY);
  return key.length > 10;
}
