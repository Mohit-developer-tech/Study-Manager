# StudyOS — Personal Learning & Productivity Operating System

**Tagline:** One Workspace. Every Goal.

StudyOS is a full-stack personal learning management and productivity platform built with **Next.js (App Router)**, **TypeScript (strict)**, **Tailwind CSS**, and **Supabase** (PostgreSQL + RLS, Auth, and private Storage). It is designed for daily multi-domain preparation across **AI/ML**, **Cloud Computing**, **Web Development**, **DSA**, **MPSC**, and **GATE CSE**, and is architected to support multiple users safely.

---

## Features Implemented

- **Authentication & Multi-User Security**: Email/password sign-up & sign-in, optional Google OAuth, password reset/update, middleware-protected routes, Row Level Security (`auth.uid() = user_id`) on every user-owned table, private PDF storage with short-lived signed URLs, and account deletion.
- **Dashboard**: Dynamic greeting, daily quote, KPI strip (today's study, weekly hours, streak, overall progress), daily target bar, GitHub-style activity heatmap, Continue Learning panel, upcoming exams, 6 color-coded subject cards, today's plan, due revisions, recent resources, and Quick Note widget. All stats are computed from real PostgreSQL records.
- **Subject Workspaces & Editable Roadmaps**: Dynamic `/subjects/[slug]` workspaces with 7 tabs (Overview, Roadmap, Resources, Notes, Tasks, Revision, Analytics), List & Kanban views, drag-and-drop reordering (`dnd-kit`), and starter roadmap templates for all 6 subjects.
- **Central Resource Library**: All 12 resource types, bulk URL/JSON/CSV import, duplicate URL detection, favorites, collections, search/filter/sort, grid/list views, private PDF upload & in-app viewer (signed URL), YouTube embed (`youtube-nocookie.com`), and SSRF-protected metadata fetching with manual fallback.
- **Tasks & Backlogs**: Status filters (Active, Overdue, Backlog, Completed), overdue task rescheduling, priorities, due dates, CSV export.
- **Study Planner & Calendar**: Daily timeline, drag-and-drop weekly board, rule-based non-overlapping smart schedule generator (weighted by priority, exam proximity, due revisions, and incomplete topics), and monthly calendar grid.
- **Focus Mode & Pomodoro Timer**: Timestamp-based timer that persists accurately across tab switches and page refreshes without counting paused time. Supports 25/5, 50/10, and custom durations, fullscreen mode, browser notifications, Web Audio ambient sound synthesis, and DB session logging.
- **Notes Workspace**: TipTap rich-text editor with headings, code blocks (lowlight), tables, checklists, safe links, KaTeX math preview, autosave status (`Saving...` / `Saved` / `Failed to save`), Zen mode, Markdown export, and linking to subjects/topics/resources.
- **Revision Center**: Spaced repetition defaulting to `Day 1 → 3 → 7 → 14 → 30` (configurable), auto-scheduled when a topic is completed, with `Again / Hard / Good / Easy` adaptive rescheduling, manual move, weak/strong topic tabs, and history.
- **Flashcards**: Subject/topic decks, 3D flip animations, shuffle mode, Markdown/code support, spaced repetition reviews, JSON import/export.
- **DSA Tracker**: Multi-platform tracking (LeetCode, GFG, CodeChef, HackerRank, Codeforces, Custom), topic progress, difficulty split, coding streak, daily target, CSV import/export. No unreliable scraping.
- **Exam Center, Mock Tests & Mistake Notebook**: Dedicated GATE CSE, MPSC, and custom exam workspaces (user-entered dates, stages, PYQs, and topic weightages — no invented dates/cutoffs), mock test accuracy & score trend charts, and mistake notebook.
- **Analytics**: Recharts Area/Bar/Donut/Line charts + consistency heatmap with date range (`Today / 7d / 30d / 90d`) and subject filters.
- **Gamification & Achievements**: XP, levels, streaks, and badges earned strictly from recorded DB activity. Toggleable in Settings.
- **Optional Gemini AI Assistant**: Server-side proxy route (`/api/ai`) with rate limiting, input validation, untrusted-data framing, and mandatory user confirmation before saving generated notes. The entire app functions normally if `GEMINI_API_KEY` is omitted.
- **Settings & Profile**: Theme (`dark` default / `light` / `system`), timezone (`Asia/Kolkata` default), study targets, revision intervals, notification/gamification toggles, JSON/CSV export, and confirmed account deletion.

---

## Tech Stack

- Next.js 15 (App Router) + React 19 + TypeScript (strict)
- Tailwind CSS 3 + Radix UI primitives + Lucide Icons + Sonner + cmdk
- Supabase (`@supabase/supabase-js` + `@supabase/ssr`) — PostgreSQL, Auth, Private Storage
- Recharts, Zustand, Zod, TipTap, lowlight, dnd-kit, date-fns, react-markdown + remark-math + rehype-katex, PapaParse
- Vitest (unit testing)

---

## Environment Variables

Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key

# Optional (server-side only — never expose to the browser)
GEMINI_API_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Note:** The app supports `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (primary) and gracefully falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` if only that name is set.

---

## Supabase Database Setup

1. Create a new Supabase project.
2. Open the **SQL Editor** and execute the three migrations in order:
   1. `supabase/migrations/0001_initial_schema.sql` — creates all normalized tables, constraints, indexes, and `updated_at` triggers.
   2. `supabase/migrations/0002_rls_and_storage.sql` — enables Row Level Security on every table, creates `auth.uid() = user_id` policies, and creates the private `study-resources` storage bucket with folder-scoped policies.
   3. `supabase/migrations/0003_seed_functions.sql` — seeds the achievement catalog and registers the idempotent `handle_new_user` trigger that automatically initializes the 6 core subjects, editable starter roadmaps, default `user_settings` (`Asia/Kolkata`), and GATE CSE / MPSC exam workspaces on signup (with **no** invented URLs or exam dates).
3. **Storage Verification**: Confirm the `study-resources` bucket exists under *Storage* and has **Public** toggled **OFF**. All uploaded files are stored under `<user_id>/<timestamp>-<sanitized-filename>` and accessed via 1-hour signed URLs.
4. **Authentication Settings**:
   - Enable Email/Password auth.
   - Add `http://localhost:3000/auth/callback` (and your Vercel domain `https://your-app.vercel.app/auth/callback`) to *Authentication → URL Configuration → Redirect URLs*.
   - *(Optional)* For Google OAuth: configure Google Client ID/Secret in *Authentication → Providers → Google* and add the Supabase callback URI in Google Cloud Console.

---

## Local Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`. If Supabase env vars are not yet configured, protected routes redirect cleanly to `/setup` displaying live configuration status.

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm test            # Vitest unit tests
npm run build       # Production Next.js build
```

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in **Vercel**.
3. Add environment variables in *Project Settings → Environment Variables*:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `GEMINI_API_KEY` *(optional)*
   - `SUPABASE_SERVICE_ROLE_KEY` *(optional — enables deleting the `auth.users` row on account deletion)*
   - `NEXT_PUBLIC_APP_URL` *(your production Vercel URL)*
4. Deploy. Update Supabase *Site URL* and *Redirect URLs* to include your Vercel URL.
