import Link from "next/link";
import { AlertCircle, CheckCircle2, Command, Database, KeyRound, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSupabaseConfig, isGeminiConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  const { configured: supabaseOk, diagnostics } = getSupabaseConfig();
  const geminiOk = isGeminiConfigured();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Command className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">StudyOS Environment Setup</h1>
            <p className="text-xs text-muted-foreground">
              Connect your Supabase project to enable real authentication, PostgreSQL persistence, and private PDF storage.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Configuration Status</CardTitle>
            <CardDescription>StudyOS never fakes authentication or database storage.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-3">
                <Database className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-xs font-medium">Supabase URL &amp; Publishable Key</div>
                  <div className="text-[11px] text-muted-foreground">
                    URL: {diagnostics.urlPresent ? (diagnostics.urlValid ? "OK" : "Invalid (must start with https://)") : "Missing"} • Key: {diagnostics.keyPresent ? "OK" : "Missing"}
                  </div>
                </div>
              </div>
              {supabaseOk ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                  <CheckCircle2 className="h-4 w-4" /> Configured
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-500">
                  <AlertCircle className="h-4 w-4" /> Missing
                </span>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-3">
                <Sparkles className="h-4 w-4 text-purple-400" />
                <div>
                  <div className="text-xs font-medium">Gemini API Key (Optional)</div>
                  <div className="text-[11px] text-muted-foreground">
                    `GEMINI_API_KEY` (server-side only for AI Study Assistant)
                  </div>
                </div>
              </div>
              {geminiOk ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500">
                  <CheckCircle2 className="h-4 w-4" /> Configured
                </span>
              ) : (
                <span className="text-[11px] text-muted-foreground">Optional — Disabled</span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" /> Quick Setup Steps
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
            <ol className="list-decimal list-inside space-y-2">
              <li>Create a free project in Supabase and copy your Project URL and Publishable/Anon key.</li>
              <li>Copy <code className="text-foreground bg-muted px-1 py-0.5 rounded">.env.example</code> to <code className="text-foreground bg-muted px-1 py-0.5 rounded">.env.local</code> and fill in the values.</li>
              <li>Run the SQL migrations in order inside the Supabase SQL Editor:
                <ul className="list-disc list-inside ml-4 mt-1 space-y-0.5 text-foreground/85">
                  <li><code>supabase/migrations/0001_initial_schema.sql</code></li>
                  <li><code>supabase/migrations/0002_rls_and_storage.sql</code></li>
                  <li><code>supabase/migrations/0003_seed_functions.sql</code></li>
                </ul>
              </li>
              <li>Restart the dev server (<code className="text-foreground bg-muted px-1 py-0.5 rounded">npm run dev</code>). On signup, your 6 core subjects and editable starter roadmaps are created automatically.</li>
            </ol>

            <div className="pt-3 flex items-center gap-2">
              {supabaseOk ? (
                <Button size="sm" asChild>
                  <Link href="/signup">Continue to Sign Up</Link>
                </Button>
              ) : (
                <Button size="sm" variant="outline" asChild>
                  <Link href="/">Back to Home</Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
