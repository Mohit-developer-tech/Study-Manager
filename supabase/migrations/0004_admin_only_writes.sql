-- StudyOS Admin-Only Write Access & Public Read-Only Resource Catalog
-- Admin: mrpatil100405@gmail.com (UUID: 7ef03184-5607-4c21-88fe-7bb02a6ee568)
-- Non-admin / anonymous visitors: READ-ONLY access to public learning catalog & PDFs.
-- INSERT / UPDATE / DELETE: strictly restricted to admin JWT (app_metadata.role = 'admin' or admin UUID).

-- 1. Promote admin user via app_metadata (NOT user_metadata, which is user-editable)
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where id = '7ef03184-5607-4c21-88fe-7bb02a6ee568'::uuid
   or lower(email) = 'mrpatil100405@gmail.com';

-- 2. Stop non-admin signups from auto-mutating tables via handle_new_user if they somehow register
-- (Keep profile creation safe for admin; no-op for non-admin accounts.)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Viewer'), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  if lower(coalesce(new.email, '')) = 'mrpatil100405@gmail.com' then
    perform public.seed_user_starter_data(new.id);
  end if;
  return new;
end;
$$;

-- Fix function search_path mutable advisory on set_updated_at
alter function public.set_updated_at() set search_path = '';

-- 3. Grant SELECT on public learning catalog tables to anon & authenticated
do $$
declare
  tbl text;
  public_catalog_tables text[] := array[
    'subjects',
    'modules',
    'topics',
    'resource_collections',
    'resources',
    'resource_collection_items',
    'dsa_problems',
    'exams',
    'exam_subjects',
    'achievements'
  ];
begin
  foreach tbl in array public_catalog_tables loop
    execute format('grant select on public.%I to anon, authenticated', tbl);
  end loop;
end $$;

-- 4. Lock down INSERT / UPDATE / DELETE on ALL user-owned tables strictly to admin
--    Allow public SELECT on catalog tables (scoped to admin's published workspace).
do $$
declare
  tbl text;
  admin_uid uuid := '7ef03184-5607-4c21-88fe-7bb02a6ee568'::uuid;
  public_catalog_tables text[] := array[
    'subjects',
    'modules',
    'topics',
    'resource_collections',
    'resources',
    'resource_collection_items',
    'dsa_problems',
    'exams',
    'exam_subjects'
  ];
  private_tables text[] := array[
    'user_settings',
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
    'mock_tests',
    'mock_test_results',
    'mistakes',
    'user_achievements',
    'notifications'
  ];
begin
  -- Catalog tables: anyone can SELECT admin's published content; ONLY admin can write
  foreach tbl in array public_catalog_tables loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_public_read" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_admin_insert" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_admin_update" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_admin_delete" on public.%I', tbl, tbl);

    execute format(
      'create policy "%s_public_read" on public.%I for select to anon, authenticated using (user_id = %L::uuid)',
      tbl, tbl, admin_uid
    );
    execute format(
      'create policy "%s_admin_insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin''))',
      tbl, tbl, admin_uid
    );
    execute format(
      'create policy "%s_admin_update" on public.%I for update to authenticated using ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin'') with check ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin'')',
      tbl, tbl, admin_uid, admin_uid
    );
    execute format(
      'create policy "%s_admin_delete" on public.%I for delete to authenticated using ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin'')',
      tbl, tbl, admin_uid
    );
  end loop;

  -- Private operational tables: ONLY admin can read/write
  foreach tbl in array private_tables loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_admin_all" on public.%I', tbl, tbl);

    execute format(
      'create policy "%s_admin_all" on public.%I for all to authenticated using ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin'') with check ((select auth.uid()) = %L::uuid or coalesce((select auth.jwt() -> ''app_metadata'' ->> ''role''), '''') = ''admin'')',
      tbl, tbl, admin_uid, admin_uid
    );
  end loop;
end $$;

-- 5. Storage RLS: anyone can READ/VIEW admin's study PDFs (via signed URL); ONLY admin can upload/update/delete
drop policy if exists "study_resources_select_own" on storage.objects;
drop policy if exists "study_resources_insert_own" on storage.objects;
drop policy if exists "study_resources_update_own" on storage.objects;
drop policy if exists "study_resources_delete_own" on storage.objects;
drop policy if exists "study_resources_public_read" on storage.objects;
drop policy if exists "study_resources_admin_insert" on storage.objects;
drop policy if exists "study_resources_admin_update" on storage.objects;
drop policy if exists "study_resources_admin_delete" on storage.objects;

create policy "study_resources_public_read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'study-resources' and (storage.foldername(name))[1] = '7ef03184-5607-4c21-88fe-7bb02a6ee568');

create policy "study_resources_admin_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = '7ef03184-5607-4c21-88fe-7bb02a6ee568'
    and ((select auth.uid()) = '7ef03184-5607-4c21-88fe-7bb02a6ee568'::uuid or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin')
  );

create policy "study_resources_admin_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = '7ef03184-5607-4c21-88fe-7bb02a6ee568'
    and ((select auth.uid()) = '7ef03184-5607-4c21-88fe-7bb02a6ee568'::uuid or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin')
  );

create policy "study_resources_admin_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'study-resources'
    and (storage.foldername(name))[1] = '7ef03184-5607-4c21-88fe-7bb02a6ee568'
    and ((select auth.uid()) = '7ef03184-5607-4c21-88fe-7bb02a6ee568'::uuid or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'admin')
  );
