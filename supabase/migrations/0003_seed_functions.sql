-- StudyOS Idempotent Achievement Catalog & User Bootstrap Functions

insert into public.achievements (id, title, description, icon, category, xp_reward, threshold) values
  ('first_focus', 'First Focus Session', 'Complete your first recorded focus session.', 'Timer', 'study', 50, 1),
  ('study_10h', '10 Hours of Study', 'Log a total of 10 hours of focused study time.', 'Clock', 'study', 200, 600),
  ('study_50h', 'Deep Work Specialist', 'Log a total of 50 hours of focused study time.', 'Flame', 'study', 500, 3000),
  ('study_100h', 'Century Scholar', 'Log a total of 100 hours of focused study time.', 'Trophy', 'study', 1000, 6000),
  ('streak_3', 'Momentum Builder', 'Maintain a 3-day consecutive study streak.', 'Zap', 'streak', 100, 3),
  ('streak_7', '7-Day Streak', 'Study consistently for 7 days in a row.', 'Flame', 'streak', 250, 7),
  ('streak_30', 'Consistency Champion', 'Maintain a 30-day consecutive study streak.', 'Crown', 'streak', 1000, 30),
  ('dsa_10', 'DSA Starter', 'Solve 10 DSA problems tracked in StudyOS.', 'Code2', 'dsa', 100, 10),
  ('dsa_50', 'Algorithm Apprentice', 'Solve 50 DSA problems tracked in StudyOS.', 'Terminal', 'dsa', 350, 50),
  ('dsa_100', '100 DSA Problems', 'Solve 100 DSA problems tracked in StudyOS.', 'Cpu', 'dsa', 750, 100),
  ('revision_10', 'Memory Keeper', 'Complete 10 spaced repetition revisions.', 'RotateCcw', 'revision', 120, 10),
  ('revision_50', 'Revision Master', 'Complete 50 spaced repetition revisions.', 'Brain', 'revision', 500, 50),
  ('topic_10', 'Syllabus Climber', 'Mark 10 topics as completed.', 'CheckCircle2', 'subjects', 150, 10),
  ('subject_complete', 'Subject Completed', 'Complete every topic in at least one subject.', 'GraduationCap', 'subjects', 800, 1),
  ('resource_10', 'Curator', 'Organize 10 resources in your Resource Library.', 'Library', 'resources', 100, 10),
  ('mock_1', 'Test Ready', 'Record your first mock test result.', 'FileCheck', 'exams', 120, 1),
  ('mock_5', 'Exam Strategist', 'Record 5 mock test results and track accuracy.', 'Target', 'exams', 350, 5)
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  icon = excluded.icon,
  category = excluded.category,
  xp_reward = excluded.xp_reward,
  threshold = excluded.threshold;

-- Idempotent starter data seeding for a user (no fake URLs or invented exam dates)
create or replace function public.seed_user_starter_data(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aiml uuid;
  v_cloud uuid;
  v_web uuid;
  v_dsa uuid;
  v_mpsc uuid;
  v_gate uuid;
  v_mod uuid;
  v_topic text;
  v_idx integer;
  v_existing_count integer;
begin
  -- Guard SECURITY DEFINER: allow signup trigger context, or authenticated user seeding ONLY themselves
  if current_setting('role', true) = 'authenticated' and (select auth.uid()) is distinct from p_user_id then
    raise exception 'Unauthorized: cannot seed starter data for another user';
  end if;

  insert into public.user_settings (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select count(*) into v_existing_count from public.subjects where user_id = p_user_id;
  if v_existing_count > 0 then
    return;
  end if;

  -- Create 6 primary subjects
  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'AI/ML', 'ai-ml', 'Artificial Intelligence, Machine Learning, Deep Learning, NLP & Generative AI', '#A855F7', 'BrainCircuit', 5, 8, 1)
  returning id into v_aiml;

  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'Cloud Computing', 'cloud-computing', 'Linux, Networking, AWS, Containers, Kubernetes, Terraform & CI/CD', '#3B82F6', 'Cloud', 4, 5, 2)
  returning id into v_cloud;

  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'Web Development', 'web-development', 'Full-stack TypeScript, React, Next.js, Node.js, Databases & System Design', '#10B981', 'Globe', 4, 6, 3)
  returning id into v_web;

  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'DSA', 'dsa', 'Data Structures, Algorithms, Problem Solving & Coding Interviews', '#F97316', 'Code2', 5, 8, 4)
  returning id into v_dsa;

  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'MPSC', 'mpsc', 'Maharashtra Public Service Commission — GS, CSAT, History, Polity & Current Affairs', '#F59E0B', 'Landmark', 4, 6, 5)
  returning id into v_mpsc;

  insert into public.subjects (user_id, name, slug, description, color, icon, priority, target_hours_per_week, sort_order)
  values (p_user_id, 'GATE CSE', 'gate-cse', 'Graduate Aptitude Test in Engineering — Computer Science & Engineering', '#06B6D4', 'GraduationCap', 5, 10, 6)
  returning id into v_gate;

  -- AI/ML editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_aiml, 'Core AI/ML Roadmap (Starter)', 'Editable starter syllabus — customize freely', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'Python', 'NumPy', 'Pandas', 'Statistics', 'Probability', 'Linear Algebra',
    'Data Visualization', 'Data Preprocessing', 'Supervised Learning', 'Unsupervised Learning',
    'Model Evaluation', 'Deep Learning', 'CNN', 'NLP', 'Transformers',
    'Generative AI', 'LLM Fundamentals', 'MLOps', 'Projects'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_aiml, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- Cloud Computing editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_cloud, 'Core Cloud Roadmap (Starter)', 'Editable starter syllabus — customize freely', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'Cloud Fundamentals', 'Linux', 'Networking', 'AWS Fundamentals', 'IAM', 'EC2', 'S3',
    'VPC', 'RDS', 'Lambda', 'CloudWatch', 'Docker', 'Kubernetes', 'Terraform',
    'CI/CD', 'Cloud Security', 'Cloud Projects'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_cloud, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- Web Development editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_web, 'Full-Stack Web Roadmap (Starter)', 'Editable starter syllabus — customize freely', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js',
    'Express.js', 'MongoDB', 'PostgreSQL', 'REST APIs', 'Authentication',
    'WebSockets', 'Redis', 'Testing', 'System Design', 'Deployment', 'Full-stack Projects'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_web, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- DSA editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_dsa, 'DSA Roadmap (Starter)', 'Editable starter syllabus — customize freely', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'Time and Space Complexity', 'Arrays', 'Strings', 'Hashing', 'Two Pointers',
    'Sliding Window', 'Binary Search', 'Sorting', 'Linked Lists', 'Stack', 'Queue',
    'Recursion', 'Backtracking', 'Trees', 'Binary Search Trees', 'Heaps', 'Graphs',
    'Greedy Algorithms', 'Dynamic Programming', 'Tries', 'Bit Manipulation'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_dsa, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- GATE CSE editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_gate, 'GATE CSE Roadmap (Starter)', 'Editable starter template — verify against official syllabus', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'Engineering Mathematics', 'Discrete Mathematics', 'Digital Logic',
    'Computer Organization and Architecture', 'Programming and Data Structures',
    'Algorithms', 'Theory of Computation', 'Compiler Design', 'Operating Systems',
    'Database Management Systems', 'Computer Networks', 'General Aptitude',
    'Previous Year Questions', 'Mock Tests'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_gate, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- MPSC editable starter roadmap
  insert into public.modules (user_id, subject_id, title, description, sort_order)
  values (p_user_id, v_mpsc, 'MPSC Roadmap (Starter)', 'Editable starter template — verify against official syllabus', 1)
  returning id into v_mod;
  v_idx := 1;
  foreach v_topic in array array[
    'Indian History', 'Maharashtra History', 'Indian Geography', 'Maharashtra Geography',
    'Indian Polity', 'Governance', 'Economics', 'Environment', 'General Science',
    'Current Affairs', 'Marathi', 'English', 'Aptitude', 'CSAT',
    'Previous Year Questions', 'Mock Tests', 'Answer Writing'
  ] loop
    insert into public.topics (user_id, subject_id, module_id, title, sort_order)
    values (p_user_id, v_mpsc, v_mod, v_topic, v_idx);
    v_idx := v_idx + 1;
  end loop;

  -- Starter exam templates (no invented dates or cutoffs)
  insert into public.exams (user_id, name, short_code, description, daily_study_target_minutes, color, stages)
  values
    (p_user_id, 'GATE CSE', 'GATE', 'Editable GATE CSE exam workspace. Add your official exam date, target score, and topic weightages.', 180, '#06B6D4', '["Syllabus Completion", "PYQs", "Subject Tests", "Full Mock Tests", "Final Revision"]'::jsonb),
    (p_user_id, 'MPSC', 'MPSC', 'Editable MPSC exam workspace. Add your official exam date, stages, and syllabus weightages.', 150, '#F59E0B', '["Prelims", "Mains", "Interview"]'::jsonb);

  -- Starter welcome notification
  insert into public.notifications (user_id, title, message, type, link)
  values (p_user_id, 'Welcome to StudyOS', 'Your 6 starter subjects and editable roadmaps are ready. Set your exam dates in Exam Center and start your first focus session.', 'info', '/dashboard');
end;
$$;

-- Trigger on auth.users signup to auto-create profile, settings, and starter data
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'Student'), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  perform public.seed_user_starter_data(new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Lock down EXECUTE permissions on SECURITY DEFINER functions
revoke execute on function public.seed_user_starter_data(uuid) from public, anon;
grant execute on function public.seed_user_starter_data(uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
