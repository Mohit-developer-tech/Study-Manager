export type TopicStatus = "not_started" | "in_progress" | "completed" | "needs_revision";
export type Difficulty = "easy" | "medium" | "hard";
export type Priority = "low" | "medium" | "high" | "critical";
export type TaskStatus = "todo" | "in_progress" | "done" | "backlog";
export type RevisionRating = "again" | "hard" | "good" | "easy";
export type ScheduleStatus = "planned" | "completed" | "missed" | "skipped";
export type ResourceType =
  | "website"
  | "youtube_video"
  | "youtube_playlist"
  | "pdf"
  | "personal_notes"
  | "online_course"
  | "github_repo"
  | "article"
  | "book"
  | "pyq_paper"
  | "mock_test"
  | "google_drive";
export type ResourceStatus = "not_started" | "in_progress" | "completed";
export type DSAPlatform =
  | "leetcode"
  | "geeksforgeeks"
  | "codechef"
  | "hackerrank"
  | "codeforces"
  | "custom";
export type DSAStatus = "unsolved" | "attempted" | "solved" | "needs_revision";
export type MistakeType = "concept_gap" | "silly_error" | "time_pressure" | "misread" | "guess";
export type MistakeStatus = "open" | "reviewed" | "mastered";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  bio: string;
  institution: string;
  target_year: number | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  theme: "dark" | "light" | "system";
  timezone: string;
  daily_study_target_minutes: number;
  weekly_study_target_minutes: number;
  daily_dsa_target: number;
  default_focus_minutes: number;
  default_break_minutes: number;
  max_continuous_study_minutes: number;
  preferred_start_hour: number;
  preferred_end_hour: number;
  rest_days: number[];
  revision_intervals: number[];
  gamification_enabled: boolean;
  email_notifications: boolean;
  browser_notifications: boolean;
  revision_reminders: boolean;
  streak_reminders: boolean;
  ambient_sound: "none" | "rain" | "white-noise" | "brown-noise" | "soft-drone";
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  icon: string;
  priority: number;
  target_hours_per_week: number;
  sort_order: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  user_id: string;
  subject_id: string;
  title: string;
  description: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Topic {
  id: string;
  user_id: string;
  subject_id: string;
  module_id: string | null;
  title: string;
  description: string;
  status: TopicStatus;
  difficulty: Difficulty;
  priority: Priority;
  estimated_minutes: number;
  actual_minutes: number;
  confidence_level: number;
  auto_revision: boolean;
  completed_at: string | null;
  last_studied_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  user_id: string;
  subject_id: string | null;
  module_id: string | null;
  topic_id: string | null;
  title: string;
  url: string | null;
  storage_path: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  description: string;
  resource_type: ResourceType;
  tags: string[];
  priority: Priority;
  status: ResourceStatus;
  is_favorite: boolean;
  estimated_minutes: number;
  remarks: string;
  last_accessed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResourceCollection {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  subject_id: string | null;
  module_id: string | null;
  topic_id: string | null;
  resource_id: string | null;
  title: string;
  content_json: Record<string, unknown> | null;
  content_text: string;
  content_markdown: string;
  folder: string;
  tags: string[];
  is_favorite: boolean;
  is_quick_note: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  subject_id: string | null;
  topic_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  due_date: string | null;
  estimated_minutes: number;
  actual_minutes: number;
  is_recurring: boolean;
  recurrence_rule: "daily" | "weekdays" | "weekly" | "custom" | null;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  subject_id: string | null;
  topic_id: string | null;
  task_id: string | null;
  mode: "pomodoro" | "deep_work" | "custom" | "manual";
  duration_seconds: number;
  planned_seconds: number;
  started_at: string;
  ended_at: string;
  session_date: string;
  notes: string;
  completed: boolean;
  created_at: string;
}

export interface StudySchedule {
  id: string;
  user_id: string;
  subject_id: string | null;
  topic_id: string | null;
  task_id: string | null;
  title: string;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: ScheduleStatus;
  is_recurring: boolean;
  recurrence_rule: "daily" | "weekdays" | "weekly" | null;
  is_auto_generated: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface StudyGoal {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  goal_type: "daily" | "weekly" | "monthly" | "custom";
  target_value: number;
  current_value: number;
  unit: "minutes" | "hours" | "topics" | "problems" | "tasks" | "revisions";
  start_date: string;
  end_date: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface RevisionItem {
  id: string;
  user_id: string;
  subject_id: string | null;
  topic_id: string;
  interval_index: number;
  interval_days: number;
  ease_factor: number;
  repetitions: number;
  lapses: number;
  next_review_date: string;
  last_reviewed_at: string | null;
  last_rating: RevisionRating | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RevisionHistory {
  id: string;
  user_id: string;
  revision_item_id: string;
  topic_id: string | null;
  rating: RevisionRating;
  previous_interval_days: number;
  new_interval_days: number;
  reviewed_at: string;
  notes: string;
}

export interface FlashcardDeck {
  id: string;
  user_id: string;
  subject_id: string | null;
  topic_id: string | null;
  title: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface Flashcard {
  id: string;
  user_id: string;
  deck_id: string;
  front: string;
  back: string;
  hint: string;
  tags: string[];
  interval_days: number;
  ease_factor: number;
  repetitions: number;
  next_review_date: string;
  last_reviewed_at: string | null;
  last_rating: RevisionRating | null;
  created_at: string;
  updated_at: string;
}

export interface Exam {
  id: string;
  user_id: string;
  name: string;
  short_code: string;
  description: string;
  exam_date: string | null;
  target_score: number | null;
  max_score: number | null;
  daily_study_target_minutes: number;
  stages: string[];
  pyq_total: number;
  pyq_completed: number;
  notes: string;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExamSubject {
  id: string;
  user_id: string;
  exam_id: string;
  subject_id: string | null;
  topic_name: string;
  weightage_percent: number;
  completion_percent: number;
  pyq_done: number;
  pyq_total: number;
  priority: Priority;
  created_at: string;
  updated_at: string;
}

export interface MockTest {
  id: string;
  user_id: string;
  exam_id: string | null;
  name: string;
  test_date: string;
  max_marks: number;
  obtained_marks: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  time_taken_minutes: number;
  accuracy_percent: number;
  mistakes_summary: string;
  improvement_notes: string;
  created_at: string;
  updated_at: string;
}

export interface MockTestResult {
  id: string;
  user_id: string;
  mock_test_id: string;
  subject_id: string | null;
  section_name: string;
  max_marks: number;
  obtained_marks: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  created_at: string;
}

export interface Mistake {
  id: string;
  user_id: string;
  exam_id: string | null;
  mock_test_id: string | null;
  subject_id: string | null;
  question: string;
  my_answer: string;
  correct_answer: string;
  mistake_type: MistakeType;
  explanation: string;
  status: MistakeStatus;
  next_review_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface DSAProblem {
  id: string;
  user_id: string;
  name: string;
  url: string | null;
  platform: DSAPlatform;
  topic: string;
  difficulty: Difficulty;
  status: DSAStatus;
  attempts: number;
  solution_notes: string;
  approach: string;
  time_complexity: string;
  space_complexity: string;
  sheet_name: string;
  is_important: boolean;
  solved_date: string | null;
  revision_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: "study" | "streak" | "dsa" | "revision" | "subjects" | "exams" | "resources";
  xp_reward: number;
  threshold: number;
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "revision" | "streak" | "achievement" | "task" | "exam";
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SubjectSummary extends Subject {
  total_topics: number;
  completed_topics: number;
  in_progress_topics: number;
  needs_revision_topics: number;
  progress_percent: number;
  study_minutes: number;
  pending_tasks: number;
  last_studied_at: string | null;
}

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  website: "Website",
  youtube_video: "YouTube Video",
  youtube_playlist: "YouTube Playlist",
  pdf: "PDF Document",
  personal_notes: "Personal Notes",
  online_course: "Online Course",
  github_repo: "GitHub Repository",
  article: "Article",
  book: "Book",
  pyq_paper: "PYQ Paper",
  mock_test: "Mock Test",
  google_drive: "Google Drive",
};

export const DSA_TOPICS = [
  "Time and Space Complexity",
  "Arrays",
  "Strings",
  "Hashing",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Sorting",
  "Linked Lists",
  "Stack",
  "Queue",
  "Recursion",
  "Backtracking",
  "Trees",
  "Binary Search Trees",
  "Heaps",
  "Graphs",
  "Greedy Algorithms",
  "Dynamic Programming",
  "Tries",
  "Bit Manipulation",
] as const;
