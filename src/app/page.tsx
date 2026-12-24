import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  Cloud,
  Code2,
  Globe,
  GraduationCap,
  Landmark,
  Layers,
  Library,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { OrbitIllustration } from "@/components/dashboard/orbit-illustration";

const DOMAINS = [
  { name: "DSA", color: "#af92ff", icon: Code2, desc: "roadmap.sh phases & Striver’s A2Z Sheet" },
  { name: "AI / ML", color: "#75c8ff", icon: BrainCircuit, desc: "ML, Deep Learning, LLMs & AI Engineering" },
  { name: "Cloud Computing", color: "#79d8b9", icon: Cloud, desc: "AWS, Linux, Docker, Kubernetes & Terraform" },
  { name: "Web Development", color: "#f1a3cc", icon: Globe, desc: "TypeScript, React, Next.js, Node & SQL" },
  { name: "System Design", color: "#f8bf80", icon: Layers, desc: "CAP, caching, sharding & distributed systems" },
  { name: "GATE CSE & MPSC", color: "#75c8ff", icon: GraduationCap, desc: "Core CS PDFs, PYQs, mocks & answer writing" },
];

const PILLARS = [
  {
    icon: Library,
    title: "Central Resource Library",
    desc: "Organize websites, YouTube playlists, GitHub repos, private PDFs with signed URLs, and PYQ papers in one searchable place.",
  },
  {
    icon: CalendarClock,
    title: "Smart Study Planner",
    desc: "Rule-based scheduling weighted by subject priority, exam dates, and overdue revisions without overlapping blocks.",
  },
  {
    icon: Timer,
    title: "Timestamp-Accurate Focus Timer",
    desc: "Pomodoro and deep work modes that survive tab switches and refreshes without counting paused time.",
  },
  {
    icon: RotateCcw,
    title: "Spaced Repetition & Flashcards",
    desc: "Automatic 1/3/7/14/30-day revision schedules triggered on topic completion with Again/Hard/Good/Easy tuning.",
  },
  {
    icon: Landmark,
    title: "DSA & Exam Preparation",
    desc: "Track Striver’s A2Z & multi-platform problems alongside GATE/MPSC mock tests, accuracy trends, and mistake notebooks.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Multi-User Ready",
    desc: "Supabase Auth, Postgres Row Level Security on all 27 tables, private PDF storage, and a JWT-verified Edge Function.",
  },
];

export default async function HomePage() {
  const { user, configured } = await getAuthenticatedUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-sidebar/85 backdrop-blur-md">
        <div className="mx-auto flex h-[65px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#a98bff] text-[#211436]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              >
                <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />
              </svg>
            </div>
            <span className="font-display text-lg font-bold tracking-tight">
              Study<span className="text-accent">OS</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!configured && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/setup">Setup Guide</Link>
              </Button>
            )}
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">
                Get Started <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-14">
          <div className="relative isolate overflow-hidden rounded-3xl border border-[#61448a] bg-[linear-gradient(105deg,#2d2047_0%,#25183b_58%,#20152f_100%)] px-6 py-12 text-[#f8f3ff] sm:px-10 sm:py-16">
            <OrbitIllustration />
            <div className="relative z-10 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#9276bd]/60 bg-[#261a39] px-3 py-1 text-xs font-medium text-[#d9c5ff] mb-5">
                <Sparkles className="h-3.5 w-3.5" />
                One Workspace. Every Goal.
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.045em] leading-[1.08]">
                Your personal operating system for technical mastery &amp; competitive exams.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#e6dcf4] max-w-xl leading-relaxed">
                Unify your subjects, interactive roadmap.sh tracks, PDF notes, planner, focus
                timer, spaced repetition, DSA tracker, mock tests, and analytics on top of Supabase
                PostgreSQL.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button size="lg" asChild className="h-11 bg-[#a98bff] text-[#171025] font-bold hover:bg-[#bea9ff]">
                  <Link href={configured ? "/dashboard" : "/setup"}>
                    {configured ? "Explore StudyOS Resources" : "Configure Supabase"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  asChild
                  className="h-11 border-[#9276bd] bg-[#261a39] text-[#f8f3ff] hover:bg-[#382650] hover:text-white"
                >
                  <Link href="/login">Admin Sign In</Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DOMAINS.map((domain) => {
              const Icon = domain.icon;
              return (
                <div
                  key={domain.name}
                  className="rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-accent/50 hover:bg-hover"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="grid h-10 w-10 place-items-center rounded-lg"
                      style={{ backgroundColor: `${domain.color}26`, color: domain.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-ink">{domain.name}</div>
                      <div className="text-xs text-muted-foreground">{domain.desc}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border-t border-line bg-sidebar/40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
            <h2 className="font-display text-2xl font-semibold tracking-tight mb-6">
              Engineered for daily, distraction-free execution
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {PILLARS.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.title} className="rounded-2xl border border-line bg-panel p-5">
                    <span className="inline-grid h-9 w-9 place-items-center rounded-lg bg-accent/15 text-accent mb-3">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-display text-base font-semibold mb-1 text-ink">{p.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-6 bg-sidebar/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>StudyOS — One Workspace. Every Goal.</span>
          <span>Built with Next.js App Router, Supabase PostgreSQL &amp; Row Level Security.</span>
        </div>
      </footer>
    </div>
  );
}
