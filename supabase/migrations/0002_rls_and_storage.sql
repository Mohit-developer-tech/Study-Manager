-- StudyOS Row Level Security (RLS) Policies & Storage Setup

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.subjects enable row level security;
alter table public.modules enable row level security;
alter table public.topics enable row level security;
alter table public.resource_collections enable row level security;
alter table public.resources enable row level security;
alter table public.resource_collection_items enable row level security;
alter table public.notes enable row level security;
alter table public.tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_schedules enable row level security;
alter table public.study_goals enable row level security;
alter table public.revision_items enable row level security;
alter table public.revision_history enable row level security;
alter table public.flashcard_decks enable row level security;
alter table public.flashcards enable row level security;
alter table public.flashcard_reviews enable row level security;
alter table public.exams enable row level security;
alter table public.exam_subjects enable row level security;
alter table public.mock_tests enable row level security;
alter table public.mock_test_results enable row level security;
alter table public.mistakes enable row level security;
alter table public.dsa_problems enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.notifications enable row level security;

-- Explicit Data API grants (paired with strict RLS below)
grant usage on schema public to anon, authenticated;
grant select on public.achievements to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

-- Helper: profiles uses id = auth.uid()
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

-- achievements catalog is readable by authenticated users
drop policy if exists "achievements_select_all" on public.achievements;
create policy "achievements_select_all" on public.achievements for select to authenticated using (true);

-- Standard user_id = (select auth.uid()) policies for all user-owned tables
do $$
declare
  tbl text;
  user_tables text[] := array[
    'user_settings',
    'subjects',
    'modules',
    'topics',
    'resource_collections',
    'resources',
    'resource_collection_items',
    'notes',
    'tasks',
    'study_sessions',
    'study_schedules',
    'study_goals',
    'revision_items',
    'revision_history',
    'flashcard_decks',
    'flashcards',
    'flashcard_reviews',
    'exams',
    'exam_subjects',
    'mock_tests',
    'mock_test_results',
    'mistakes',
    'dsa_problems',
    'user_achievements',
    'notifications'
  ];
begin
  foreach tbl in array user_tables loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);

    execute format('create policy "%s_select_own" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', tbl, tbl);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', tbl, tbl);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', tbl, tbl);
    execute format('create policy "%s_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', tbl, tbl);
  end loop;
end $$;

-- Private Storage bucket for user-uploaded PDFs and study files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-resources',
  'study-resources',
  false,
  52428800, -- 50 MB
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/markdown']
)
on conflict (id) do nothing;

-- Storage RLS: users may only access files under their own <user_id>/ prefix
create policy "study_resources_select_own"
  on storage.objects for select to authenticated
  using (bucket_id = 'study-resources' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "study_resources_insert_own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'study-resources' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "study_resources_update_own"
  on storage.objects for update to authenticated
  using (bucket_id = 'study-resources' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "study_resources_delete_own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'study-resources' and (storage.foldername(name))[1] = auth.uid()::text);
