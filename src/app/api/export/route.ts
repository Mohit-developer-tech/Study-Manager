import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { csvEscape } from "@/lib/utils";

export async function GET(request: Request) {
  const { supabase, user, isAdmin } = await getAuthenticatedUser();
  if (!supabase || !user || !isAdmin) {
    return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";
  const scope = searchParams.get("scope") ?? "all";

  if (format === "csv") {
    if (scope === "resources") {
      const { data } = await supabase.from("resources").select("*").eq("user_id", user.id);
      const headers = ["title", "url", "resource_type", "priority", "status", "estimated_minutes", "description", "tags"];
      const lines = [
        headers.join(","),
        ...(data ?? []).map((r) =>
          [
            csvEscape(r.title),
            csvEscape(r.url ?? ""),
            csvEscape(r.resource_type),
            csvEscape(r.priority),
            csvEscape(r.status),
            csvEscape(r.estimated_minutes),
            csvEscape(r.description),
            csvEscape((r.tags ?? []).join(";")),
          ].join(",")
        ),
      ];
      return new NextResponse(lines.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="studyos-resources.csv"',
        },
      });
    }

    if (scope === "dsa") {
      const { data } = await supabase.from("dsa_problems").select("*").eq("user_id", user.id);
      const headers = ["name", "url", "platform", "topic", "difficulty", "status", "attempts", "time_complexity", "space_complexity", "solved_date"];
      const lines = [
        headers.join(","),
        ...(data ?? []).map((r) =>
          headers.map((h) => csvEscape((r as Record<string, unknown>)[h] ?? "")).join(",")
        ),
      ];
      return new NextResponse(lines.join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="studyos-dsa-problems.csv"',
        },
      });
    }

    const { data } = await supabase.from("tasks").select("*").eq("user_id", user.id);
    const headers = ["title", "status", "priority", "due_date", "estimated_minutes", "description"];
    const lines = [
      headers.join(","),
      ...(data ?? []).map((r) =>
        headers.map((h) => csvEscape((r as Record<string, unknown>)[h] ?? "")).join(",")
      ),
    ];
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="studyos-tasks.csv"',
      },
    });
  }

  // Full personal JSON export
  const [
    subjects,
    modules,
    topics,
    resources,
    notes,
    tasks,
    study_sessions,
    study_schedules,
    revision_items,
    flashcard_decks,
    flashcards,
    exams,
    mock_tests,
    mistakes,
    dsa_problems,
  ] = await Promise.all([
    supabase.from("subjects").select("*").eq("user_id", user.id),
    supabase.from("modules").select("*").eq("user_id", user.id),
    supabase.from("topics").select("*").eq("user_id", user.id),
    supabase.from("resources").select("*").eq("user_id", user.id),
    supabase.from("notes").select("*").eq("user_id", user.id),
    supabase.from("tasks").select("*").eq("user_id", user.id),
    supabase.from("study_sessions").select("*").eq("user_id", user.id),
    supabase.from("study_schedules").select("*").eq("user_id", user.id),
    supabase.from("revision_items").select("*").eq("user_id", user.id),
    supabase.from("flashcard_decks").select("*").eq("user_id", user.id),
    supabase.from("flashcards").select("*").eq("user_id", user.id),
    supabase.from("exams").select("*").eq("user_id", user.id),
    supabase.from("mock_tests").select("*").eq("user_id", user.id),
    supabase.from("mistakes").select("*").eq("user_id", user.id),
    supabase.from("dsa_problems").select("*").eq("user_id", user.id),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "StudyOS",
    version: "1.0.0",
    data: {
      subjects: subjects.data ?? [],
      modules: modules.data ?? [],
      topics: topics.data ?? [],
      resources: resources.data ?? [],
      notes: notes.data ?? [],
      tasks: tasks.data ?? [],
      study_sessions: study_sessions.data ?? [],
      study_schedules: study_schedules.data ?? [],
      revision_items: revision_items.data ?? [],
      flashcard_decks: flashcard_decks.data ?? [],
      flashcards: flashcards.data ?? [],
      exams: exams.data ?? [],
      mock_tests: mock_tests.data ?? [],
      mistakes: mistakes.data ?? [],
      dsa_problems: dsa_problems.data ?? [],
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="studyos-export.json"',
    },
  });
}
