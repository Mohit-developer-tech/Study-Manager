https://youtu.be/vYOEGnJ-3zk?si=ktFXkqYT39-Txtob-- StudyOS Initial Database Schema
-- Compatible with Supabase PostgreSQL 15+

create extension if not exists "pgcrypto";

-- Helper function to maintain updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  bio text default '',
  institution text default '',
  target_year integer,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. user_settings
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  timezone text not null default 'Asia/Kolkata',
  daily_study_target_minutes integer not null default 240 check (daily_study_target_minutes between 15 and 960),
  weekly_study_target_minutes integer not null default 1680 check (weekly_study_target_minutes between 60 and 6720),
  daily_dsa_target integer not null default 2 check (daily_dsa_target between 1 and 50),
  default_focus_minutes integer not null default 25 check (default_focus_minutes between 5 and 180),
  default_break_minutes integer not null default 5 check (default_break_minutes between 1 and 60),
  max_continuous_study_minutes integer not null default 90 check (max_continuous_study_minutes between 25 and 240),
  preferred_start_hour integer not null default 7 check (preferred_start_hour between 0 and 23),
  preferred_end_hour integer not null default 22 check (preferred_end_hour between 1 and 24),
  rest_days integer[] not null default '{}',
  revision_intervals integer[] not null default '{1,3,7,14,30}',
  gamification_enabled boolean not null default true,
  email_notifications boolean not null default false,
  browser_notifications boolean not null default true,
  revision_reminders boolean not null default true,
  streak_reminders boolean not null default true,
  ambient_sound text not null default 'none' check (ambient_sound in ('none', 'rain', 'white-noise', 'brown-noise', 'soft-drone')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- 3. subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  description text not null default '',
  color text not null default '#6366F1',
  icon text not null default 'BookOpen',
  priority integer not null default 3 check (priority between 1 and 5),
  target_hours_per_week numeric(5,2) not null default 6.00 check (target_hours_per_week >= 0 and target_hours_per_week <= 100),
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists idx_subjects_user_order on public.subjects(user_id, sort_order);

create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-- 4. modules
create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_modules_subject_order on public.modules(subject_id, sort_order);
create index if not exists idx_modules_user on public.modules(user_id);

create trigger trg_modules_updated_at
  before update on public.modules
  for each row execute function public.set_updated_at();

-- 5. topics
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  module_id uuid references public.modules(id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'needs_revision')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  estimated_minutes integer not null default 60 check (estimated_minutes >= 0 and estimated_minutes <= 10000),
  actual_minutes integer not null default 0 check (actual_minutes >= 0 and actual_minutes <= 100000),
  confidence_level integer not null default 0 check (confidence_level between 0 and 5),
  auto_revision boolean not null default true,
  completed_at timestamptz,
  last_studied_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_topics_subject_status on public.topics(subject_id, status);
create index if not exists idx_topics_user_status on public.topics(user_id, status);
create index if not exists idx_topics_module_order on public.topics(module_id, sort_order);

create trigger trg_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

-- 6. resource_collections
create table if not exists public.resource_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  color text not null default '#6366F1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resource_collections_user on public.resource_collections(user_id);

create trigger trg_resource_collections_updated_at
  before update on public.resource_collections
  for each row execute function public.set_updated_at();

-- 7. resources
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  module_id uuid references public.modules(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  url text,
  storage_path text,
  file_name text,
  file_size_bytes bigint,
  mime_type text,
  description text not null default '',
  resource_type text not null default 'website' check (resource_type in (
    'website', 'youtube_video', 'youtube_playlist', 'pdf', 'personal_notes',
    'online_course', 'github_repo', 'article', 'book', 'pyq_paper', 'mock_test', 'google_drive'
  )),
  tags text[] not null default '{}',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  is_favorite boolean not null default false,
  estimated_minutes integer not null default 0 check (estimated_minutes >= 0 and estimated_minutes <= 100000),
  remarks text not null default '',
  last_accessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resources_user_subject on public.resources(user_id, subject_id);
create index if not exists idx_resources_user_type on public.resources(user_id, resource_type);
create index if not exists idx_resources_user_accessed on public.resources(user_id, last_accessed_at desc);
create index if not exists idx_resources_user_url on public.resources(user_id, url);

create trigger trg_resources_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

-- Join table for resources <-> collections
create table if not exists public.resource_collection_items (
  collection_id uuid not null references public.resource_collections(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, resource_id)
);

-- 8. notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  module_id uuid references public.modules(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  resource_id uuid references public.resources(id) on delete set null,
  title text not null default 'Untitled Note',
  content_json jsonb,
  content_text text not null default '',
  content_markdown text not null default '',
  folder text not null default 'General',
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  is_quick_note boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notes_user_updated on public.notes(user_id, updated_at desc);
create index if not exists idx_notes_user_subject on public.notes(user_id, subject_id);

create trigger trg_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- 9. tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done', 'backlog')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  due_date date,
  estimated_minutes integer not null default 30 check (estimated_minutes >= 0 and estimated_minutes <= 10000),
  actual_minutes integer not null default 0 check (actual_minutes >= 0 and actual_minutes <= 100000),
  is_recurring boolean not null default false,
  recurrence_rule text check (recurrence_rule in ('daily', 'weekdays', 'weekly', 'custom') or recurrence_rule is null),
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_status_due on public.tasks(user_id, status, due_date);
create index if not exists idx_tasks_subject on public.tasks(subject_id);

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- 10. study_sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  mode text not null default 'pomodoro' check (mode in ('pomodoro', 'deep_work', 'custom', 'manual')),
  duration_seconds integer not null check (duration_seconds > 0 and duration_seconds <= 86400),
  planned_seconds integer not null default 1500 check (planned_seconds > 0 and planned_seconds <= 86400),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  session_date date not null default current_date,
  notes text not null default '',
  completed boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_study_sessions_user_date on public.study_sessions(user_id, session_date desc);
create index if not exists idx_study_sessions_user_subject on public.study_sessions(user_id, subject_id);

-- 11. study_schedules
create table if not exists public.study_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  title text not null,
  scheduled_date date not null,
  start_time time not null,
  end_time time not null,
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 720),
  status text not null default 'planned' check (status in ('planned', 'completed', 'missed', 'skipped')),
  is_recurring boolean not null default false,
  recurrence_rule text check (recurrence_rule in ('daily', 'weekdays', 'weekly') or recurrence_rule is null),
  is_auto_generated boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_study_schedules_user_date on public.study_schedules(user_id, scheduled_date, start_time);

create trigger trg_study_schedules_updated_at
  before update on public.study_schedules
  for each row execute function public.set_updated_at();

-- 12. study_goals
create table if not exists public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  goal_type text not null default 'weekly' check (goal_type in ('daily', 'weekly', 'monthly', 'custom')),
  target_value numeric(10,2) not null check (target_value > 0),
  current_value numeric(10,2) not null default 0 check (current_value >= 0),
  unit text not null default 'minutes' check (unit in ('minutes', 'hours', 'topics', 'problems', 'tasks', 'revisions')),
  start_date date not null default current_date,
  end_date date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_goals_user on public.study_goals(user_id, end_date);

create trigger trg_study_goals_updated_at
  before update on public.study_goals
  for each row execute function public.set_updated_at();

-- 13. revision_items
create table if not exists public.revision_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid not null references public.topics(id) on delete cascade,
  interval_index integer not null default 0 check (interval_index >= 0),
  interval_days integer not null default 1 check (interval_days >= 1 and interval_days <= 365),
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor >= 1.30 and ease_factor <= 4.00),
  repetitions integer not null default 0 check (repetitions >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  next_review_date date not null default (current_date + 1),
  last_reviewed_at timestamptz,
  last_rating text check (last_rating in ('again', 'hard', 'good', 'easy') or last_rating is null),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, topic_id)
);

create index if not exists idx_revision_items_user_due on public.revision_items(user_id, is_active, next_review_date);

create trigger trg_revision_items_updated_at
  before update on public.revision_items
  for each row execute function public.set_updated_at();

-- 14. revision_history
create table if not exists public.revision_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  revision_item_id uuid not null references public.revision_items(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  previous_interval_days integer not null,
  new_interval_days integer not null,
  reviewed_at timestamptz not null default now(),
  notes text not null default ''
);

create index if not exists idx_revision_history_user_date on public.revision_history(user_id, reviewed_at desc);

-- 15. flashcard_decks
create table if not exists public.flashcard_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  description text not null default '',
  color text not null default '#6366F1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_flashcard_decks_user on public.flashcard_decks(user_id);

create trigger trg_flashcard_decks_updated_at
  before update on public.flashcard_decks
  for each row execute function public.set_updated_at();

-- 16. flashcards
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  deck_id uuid not null references public.flashcard_decks(id) on delete cascade,
  front text not null,
  back text not null,
  hint text not null default '',
  tags text[] not null default '{}',
  interval_days integer not null default 1 check (interval_days >= 1 and interval_days <= 365),
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor >= 1.30 and ease_factor <= 4.00),
  repetitions integer not null default 0 check (repetitions >= 0),
  next_review_date date not null default current_date,
  last_reviewed_at timestamptz,
  last_rating text check (last_rating in ('again', 'hard', 'good', 'easy') or last_rating is null),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_flashcards_deck_due on public.flashcards(deck_id, next_review_date);
create index if not exists idx_flashcards_user_due on public.flashcards(user_id, next_review_date);

create trigger trg_flashcards_updated_at
  before update on public.flashcards
  for each row execute function public.set_updated_at();

-- 17. flashcard_reviews
create table if not exists public.flashcard_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  flashcard_id uuid not null references public.flashcards(id) on delete cascade,
  deck_id uuid not null references public.flashcard_decks(id) on delete cascade,
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  previous_interval_days integer not null,
  new_interval_days integer not null,
  reviewed_at timestamptz not null default now()
);

create index if not exists idx_flashcard_reviews_user_date on public.flashcard_reviews(user_id, reviewed_at desc);

-- 18. exams
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  short_code text not null default '',
  description text not null default '',
  exam_date date,
  target_score numeric(6,2),
  max_score numeric(6,2),
  daily_study_target_minutes integer not null default 120 check (daily_study_target_minutes >= 0 and daily_study_target_minutes <= 960),
  stages jsonb not null default '[]'::jsonb,
  pyq_total integer not null default 0 check (pyq_total >= 0),
  pyq_completed integer not null default 0 check (pyq_completed >= 0),
  notes text not null default '',
  color text not null default '#06B6D4',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_exams_user_date on public.exams(user_id, exam_date);

create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

-- Exam syllabus mapping with user-entered weightage
create table if not exists public.exam_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_name text not null,
  weightage_percent numeric(5,2) not null default 0 check (weightage_percent >= 0 and weightage_percent <= 100),
  completion_percent numeric(5,2) not null default 0 check (completion_percent >= 0 and completion_percent <= 100),
  pyq_done integer not null default 0 check (pyq_done >= 0),
  pyq_total integer not null default 0 check (pyq_total >= 0),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_exam_subjects_exam on public.exam_subjects(exam_id);

create trigger trg_exam_subjects_updated_at
  before update on public.exam_subjects
  for each row execute function public.set_updated_at();

-- 19. mock_tests
create table if not exists public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  name text not null,
  test_date date not null default current_date,
  max_marks numeric(7,2) not null check (max_marks > 0),
  obtained_marks numeric(7,2) not null default 0,
  correct_count integer not null default 0 check (correct_count >= 0),
  incorrect_count integer not null default 0 check (incorrect_count >= 0),
  unattempted_count integer not null default 0 check (unattempted_count >= 0),
  time_taken_minutes integer not null default 0 check (time_taken_minutes >= 0),
  accuracy_percent numeric(5,2) not null default 0 check (accuracy_percent >= 0 and accuracy_percent <= 100),
  mistakes_summary text not null default '',
  improvement_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mock_tests_user_date on public.mock_tests(user_id, test_date desc);

create trigger trg_mock_tests_updated_at
  before update on public.mock_tests
  for each row execute function public.set_updated_at();

-- 20. mock_test_results (subject-wise breakdown per mock test)
create table if not exists public.mock_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mock_test_id uuid not null references public.mock_tests(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  section_name text not null,
  max_marks numeric(6,2) not null check (max_marks > 0),
  obtained_marks numeric(6,2) not null default 0,
  correct_count integer not null default 0 check (correct_count >= 0),
  incorrect_count integer not null default 0 check (incorrect_count >= 0),
  unattempted_count integer not null default 0 check (unattempted_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_mock_test_results_test on public.mock_test_results(mock_test_id);

-- 21. mistakes (mistake notebook)
create table if not exists public.mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  mock_test_id uuid references public.mock_tests(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  question text not null,
  my_answer text not null default '',
  correct_answer text not null default '',
  mistake_type text not null default 'concept_gap' check (mistake_type in ('concept_gap', 'silly_error', 'time_pressure', 'misread', 'guess')),
  explanation text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'mastered')),
  next_review_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mistakes_user_status on public.mistakes(user_id, status);

create trigger trg_mistakes_updated_at
  before update on public.mistakes
  for each row execute function public.set_updated_at();

-- 22. dsa_problems
create table if not exists public.dsa_problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  url text,
  platform text not null default 'leetcode' check (platform in ('leetcode', 'geeksforgeeks', 'codechef', 'hackerrank', 'codeforces', 'custom')),
  topic text not null default 'Arrays',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  status text not null default 'unsolved' check (status in ('unsolved', 'attempted', 'solved', 'needs_revision')),
  attempts integer not null default 0 check (attempts >= 0),
  solution_notes text not null default '',
  approach text not null default '',
  time_complexity text not null default '',
  space_complexity text not null default '',
  sheet_name text not null default 'General',
  is_important boolean not null default false,
  solved_date date,
  revision_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_dsa_problems_user_status on public.dsa_problems(user_id, status);
create index if not exists idx_dsa_problems_user_topic on public.dsa_problems(user_id, topic);
create index if not exists idx_dsa_problems_user_revision on public.dsa_problems(user_id, revision_date);

create trigger trg_dsa_problems_updated_at
  before update on public.dsa_problems
  for each row execute function public.set_updated_at();

-- 23. achievements (catalog)
create table if not exists public.achievements (
  id text primary key,
  title text not null,
  description text not null,
  icon text not null default 'Award',
  category text not null default 'study' check (category in ('study', 'streak', 'dsa', 'revision', 'subjects', 'exams', 'resources')),
  xp_reward integer not null default 100 check (xp_reward >= 0),
  threshold integer not null default 1 check (threshold >= 1),
  created_at timestamptz not null default now()
);

-- 24. user_achievements
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create index if not exists idx_user_achievements_user on public.user_achievements(user_id);

-- 25. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null default '',
  type text not null default 'info' check (type in ('info', 'revision', 'streak', 'achievement', 'task', 'exam')),
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);
