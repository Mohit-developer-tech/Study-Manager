import { z } from "zod";
import { isSafeHttpUrl } from "@/lib/security/guards";

const safeOptionalUrl = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .nullable()
  .refine((val) => !val || isSafeHttpUrl(val), {
    message: "URL must start with http:// or https://",
  });

export const subjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required").max(80),
  description: z.string().trim().max(500).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a valid hex color").default("#6366F1"),
  icon: z.string().trim().min(1).max(40).default("BookOpen"),
  priority: z.coerce.number().int().min(1).max(5).default(3),
  target_hours_per_week: z.coerce.number().min(0).max(100).default(6),
});

export const moduleSchema = z.object({
  subject_id: z.string().uuid(),
  title: z.string().trim().min(1, "Module title is required").max(120),
  description: z.string().trim().max(500).default(""),
});

export const topicSchema = z.object({
  subject_id: z.string().uuid(),
  module_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1, "Topic title is required").max(160),
  description: z.string().trim().max(1000).default(""),
  status: z.enum(["not_started", "in_progress", "completed", "needs_revision"]).default("not_started"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  estimated_minutes: z.coerce.number().int().min(0).max(10000).default(60),
  confidence_level: z.coerce.number().int().min(0).max(5).default(0),
  auto_revision: z.boolean().default(true),
});

export const resourceSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  url: safeOptionalUrl,
  description: z.string().trim().max(1500).default(""),
  subject_id: z.string().uuid().optional().nullable(),
  module_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  resource_type: z
    .enum([
      "website",
      "youtube_video",
      "youtube_playlist",
      "pdf",
      "personal_notes",
      "online_course",
      "github_repo",
      "article",
      "book",
      "pyq_paper",
      "mock_test",
      "google_drive",
    ])
    .default("website"),
  tags: z.array(z.string().trim().max(40)).max(20).default([]),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  status: z.enum(["not_started", "in_progress", "completed"]).default("not_started"),
  is_favorite: z.boolean().default(false),
  estimated_minutes: z.coerce.number().int().min(0).max(100000).default(0),
  remarks: z.string().trim().max(2000).default(""),
  storage_path: z.string().trim().max(512).optional().nullable(),
  file_name: z.string().trim().max(255).optional().nullable(),
  file_size_bytes: z.coerce.number().int().min(0).max(50 * 1024 * 1024).optional().nullable(),
  mime_type: z.string().trim().max(120).optional().nullable(),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(200),
  description: z.string().trim().max(2000).default(""),
  subject_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  status: z.enum(["todo", "in_progress", "done", "backlog"]).default("todo"),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  estimated_minutes: z.coerce.number().int().min(0).max(10000).default(30),
  is_recurring: z.boolean().default(false),
  recurrence_rule: z.enum(["daily", "weekdays", "weekly", "custom"]).optional().nullable(),
});

export const scheduleSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    subject_id: z.string().uuid().optional().nullable(),
    topic_id: z.string().uuid().optional().nullable(),
    task_id: z.string().uuid().optional().nullable(),
    scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    status: z.enum(["planned", "completed", "missed", "skipped"]).default("planned"),
    is_recurring: z.boolean().default(false),
    recurrence_rule: z.enum(["daily", "weekdays", "weekly"]).optional().nullable(),
    notes: z.string().trim().max(1000).default(""),
  })
  .refine((data) => data.end_time.slice(0, 5) > data.start_time.slice(0, 5), {
    message: "End time must be after start time",
    path: ["end_time"],
  });

export const noteSchema = z.object({
  title: z.string().trim().min(1).max(200).default("Untitled Note"),
  content_json: z.record(z.unknown()).optional().nullable(),
  content_text: z.string().max(100000).default(""),
  content_markdown: z.string().max(100000).default(""),
  subject_id: z.string().uuid().optional().nullable(),
  module_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  resource_id: z.string().uuid().optional().nullable(),
  folder: z.string().trim().min(1).max(80).default("General"),
  tags: z.array(z.string().trim().max(40)).max(20).default([]),
  is_favorite: z.boolean().default(false),
  is_quick_note: z.boolean().default(false),
});

export const dsaProblemSchema = z.object({
  name: z.string().trim().min(1, "Problem name is required").max(200),
  url: safeOptionalUrl,
  platform: z
    .enum(["leetcode", "geeksforgeeks", "codechef", "hackerrank", "codeforces", "custom"])
    .default("leetcode"),
  topic: z.string().trim().min(1).max(80).default("Arrays"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  status: z.enum(["unsolved", "attempted", "solved", "needs_revision"]).default("unsolved"),
  attempts: z.coerce.number().int().min(0).max(500).default(0),
  solution_notes: z.string().trim().max(10000).default(""),
  approach: z.string().trim().max(2000).default(""),
  time_complexity: z.string().trim().max(100).default(""),
  space_complexity: z.string().trim().max(100).default(""),
  sheet_name: z.string().trim().max(100).default("General"),
  is_important: z.boolean().default(false),
  solved_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  revision_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

export const examSchema = z.object({
  name: z.string().trim().min(1, "Exam name is required").max(120),
  short_code: z.string().trim().max(20).default(""),
  description: z.string().trim().max(1000).default(""),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  target_score: z.coerce.number().min(0).max(10000).optional().nullable(),
  max_score: z.coerce.number().positive().max(10000).optional().nullable(),
  daily_study_target_minutes: z.coerce.number().int().min(0).max(960).default(120),
  stages: z.array(z.string().trim().max(60)).max(12).default([]),
  pyq_total: z.coerce.number().int().min(0).max(100000).default(0),
  pyq_completed: z.coerce.number().int().min(0).max(100000).default(0),
  notes: z.string().trim().max(5000).default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#06B6D4"),
});

export const mockTestSchema = z.object({
  exam_id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, "Test name is required").max(200),
  test_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  max_marks: z.coerce.number().positive().max(10000),
  obtained_marks: z.coerce.number().min(-5000).max(10000),
  correct_count: z.coerce.number().int().min(0).max(10000).default(0),
  incorrect_count: z.coerce.number().int().min(0).max(10000).default(0),
  unattempted_count: z.coerce.number().int().min(0).max(10000).default(0),
  time_taken_minutes: z.coerce.number().int().min(0).max(1440).default(0),
  mistakes_summary: z.string().trim().max(4000).default(""),
  improvement_notes: z.string().trim().max(4000).default(""),
});

export const mistakeSchema = z.object({
  exam_id: z.string().uuid().optional().nullable(),
  mock_test_id: z.string().uuid().optional().nullable(),
  subject_id: z.string().uuid().optional().nullable(),
  question: z.string().trim().min(1, "Question is required").max(3000),
  my_answer: z.string().trim().max(1000).default(""),
  correct_answer: z.string().trim().max(1000).default(""),
  mistake_type: z.enum(["concept_gap", "silly_error", "time_pressure", "misread", "guess"]).default("concept_gap"),
  explanation: z.string().trim().max(4000).default(""),
  status: z.enum(["open", "reviewed", "mastered"]).default("open"),
  next_review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

export const flashcardDeckSchema = z.object({
  title: z.string().trim().min(1, "Deck title is required").max(160),
  description: z.string().trim().max(1000).default(""),
  subject_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#6366F1"),
});

export const flashcardSchema = z.object({
  deck_id: z.string().uuid(),
  front: z.string().trim().min(1, "Front content is required").max(5000),
  back: z.string().trim().min(1, "Back content is required").max(10000),
  hint: z.string().trim().max(1000).default(""),
  tags: z.array(z.string().trim().max(40)).max(15).default([]),
});

export const settingsSchema = z.object({
  theme: z.enum(["dark", "light", "system"]).default("dark"),
  timezone: z.string().trim().min(1).max(80).default("Asia/Kolkata"),
  daily_study_target_minutes: z.coerce.number().int().min(15).max(960).default(240),
  weekly_study_target_minutes: z.coerce.number().int().min(60).max(6720).default(1680),
  daily_dsa_target: z.coerce.number().int().min(1).max(50).default(2),
  default_focus_minutes: z.coerce.number().int().min(5).max(180).default(25),
  default_break_minutes: z.coerce.number().int().min(1).max(60).default(5),
  max_continuous_study_minutes: z.coerce.number().int().min(25).max(240).default(90),
  preferred_start_hour: z.coerce.number().int().min(0).max(23).default(7),
  preferred_end_hour: z.coerce.number().int().min(1).max(24).default(22),
  rest_days: z.array(z.number().int().min(0).max(6)).max(6).default([]),
  revision_intervals: z
    .array(z.coerce.number().int().min(1).max(365))
    .min(1)
    .max(10)
    .default([1, 3, 7, 14, 30]),
  gamification_enabled: z.boolean().default(true),
  email_notifications: z.boolean().default(false),
  browser_notifications: z.boolean().default(true),
  revision_reminders: z.boolean().default(true),
  streak_reminders: z.boolean().default(true),
  ambient_sound: z
    .enum(["none", "rain", "white-noise", "brown-noise", "soft-drone"])
    .default("none"),
});

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(120),
  bio: z.string().trim().max(500).default(""),
  institution: z.string().trim().max(160).default(""),
  target_year: z.coerce.number().int().min(2020).max(2040).optional().nullable(),
});

export const studySessionSchema = z.object({
  subject_id: z.string().uuid().optional().nullable(),
  topic_id: z.string().uuid().optional().nullable(),
  task_id: z.string().uuid().optional().nullable(),
  mode: z.enum(["pomodoro", "deep_work", "custom", "manual"]).default("pomodoro"),
  duration_seconds: z.coerce.number().int().min(1).max(86400),
  planned_seconds: z.coerce.number().int().min(1).max(86400),
  started_at: z.string().datetime(),
  ended_at: z.string().datetime(),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(2000).default(""),
  completed: z.boolean().default(true),
});
