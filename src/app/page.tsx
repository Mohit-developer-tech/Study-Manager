import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Code2,
  FileText,
  GraduationCap,
  Layers,
  Library,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Timer,
  Youtube,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubjectIcon } from "@/components/shared/common";
import { LandingOrbit } from "@/components/landing/landing-orbit";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { extractYouTubeId } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PILLARS = [
  {
    icon: Library,
    color: "#af92ff",
    title: "Central Resource Library",
    desc: "Websites, GitHub repos, roadmap.sh tracks, YouTube lectures with 16:9 thumbnails, and private PDFs via signed URLs.",
  },
  {
    icon: Layers,
    color: "#75c8ff",
    title: "Interactive Roadmaps",
    desc: "Visual phased roadmaps modeled on roadmap.sh for DSA, AI/ML, Cloud, Web Dev, and System Design — plus GATE CSE & MPSC.",
  },
  {
    icon: FileText,
    color: "#79d8b9",
    title: "Core CS & DSA PDF Vault",
    desc: "Read Handwritten DSA Notes, CheatSheets, DBMS, OS, Computer Networks, and OOPs PDFs right inside the browser.",
  },
  {
    icon: CalendarClock,
    color: "#f8bf80",
    title: "Smart Study Planner",
    desc: "Non-overlapping daily and weekly scheduling weighted by subject priority, upcoming exams, and pending revisions.",
  },
  {
    icon: Timer,
    color: "#f1a3cc",
    title: "Timestamp Focus Timer",
    desc: "Pomodoro and deep work modes with ambient sound synthesis that persist accurately across refreshes and tab switches.",
  },
  {
    icon: ShieldCheck,
    color: "#87dcc4",
    title: "Read-Only Showcase & RLS",
    desc: "Anyone can explore curated roadmaps, notes, and videos freely — adding, editing, and deleting stay strictly admin-only.",
  },
];

const FALLBACK_DOMAINS = [
  { name: "DSA", slug: "dsa", color: "#af92ff", icon: "Code2", desc: "roadmap.sh phases, Striver’s A2Z Sheet & DSA Visualizer" },
  { name: "AI / ML", slug: "ai-ml", color: "#75c8ff", icon: "BrainCircuit", desc: "ML, Deep Learning, LLMs & AI Engineering From Scratch" },
  { name: "Cloud Computing", slug: "cloud-computing", color: "#79d8b9", icon: "Cloud", desc: "AWS, Linux, Docker, Kubernetes & Terraform" },
  { name: "Web Development", slug: "web-development", color: "#f1a3cc", icon: "Globe", desc: "TypeScript, React, Next.js, Node & SQL" },
  { name: "System Design", slug: "system-design", color: "#f8bf80", icon: "Layers", desc: "CAP, caching, sharding & distributed systems" },
  { name: "GATE CSE", slug: "gate-cse", color: "#75c8ff", icon: "GraduationCap", desc: "Core CS PDFs (OS, DBMS, CN, OOPs) & PYQs" },
  { name: "MPSC", slug: "mpsc", color: "#79d8b9", icon: "Landmark", desc: "GS, CSAT, History, Polity & Current Affairs" },
];

export default async function HomePage() {
  const { supabase, user, isAdmin, ownerId } = await getAuthenticatedUser();

  let subjectCards = FALLBACK_DOMAINS.map((d) => ({ ...d, topicCount: 0, resourceCount: 0 }));
  let totalTopics = 0;
  let totalResources = 0;
  let totalPdfs = 0;
  let totalVideos = 0;
  let featuredVideos: { id: string; title: string; url: string; subject: string }[] = [];

  if (supabase) {
    const [{ data: subjects }, { data: topics }, { data: resources }] = await Promise.all([
      supabase
        .from("subjects")
        .select("id, name, slug, description, color, icon")
        .eq("user_id", ownerId)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true }),
      supabase.from("topics").select("subject_id").eq("user_id", ownerId),
      supabase
        .from("resources")
        .select("id, subject_id, title, url, resource_type, is_favorite")
        .eq("user_id", ownerId)
        .order("is_favorite", { ascending: false }),
    ]);

    if (subjects && subjects.length > 0) {
      const subMap = new Map(subjects.map((s) => [s.id, s.name]));
      subjectCards = subjects.map((s) => ({
        name: s.name,
        slug: s.slug,
        color: s.color,
        icon: s.icon,
        desc: s.description,
        topicCount: (topics ?? []).filter((t) => t.subject_id === s.id).length,
        resourceCount: (resources ?? []).filter((r) => r.subject_id === s.id).length,
      }));
      totalTopics = (topics ?? []).length;
      totalResources = (resources ?? []).length;
      totalPdfs = (resources ?? []).filter((r) => r.resource_type === "pdf").length;
      const ytRows = (resources ?? []).filter(
        (r) => r.resource_type === "youtube_video" && r.url && extractYouTubeId(r.url)
      );
      totalVideos = ytRows.length;
      featuredVideos = ytRows.slice(0, 3).map((r) => ({
        id: r.id,
        title: r.title,
        url: r.url as string,
        subject: (r.subject_id && subMap.get(r.subject_id)) || "StudyOS",
      }));
    }
  }

  const statItems = [
    { label: "Learning Tracks", value: `${subjectCards.length}`, icon: BookOpen, color: "#af92ff" },
    { label: "Roadmap Topics", value: supabase ? `${totalTopics}` : "—", icon: Layers, color: "#75c8ff" },
    { label: "Curated Resources", value: supabase ? `${totalResources}` : "—", icon: Library, color: "#79d8b9" },
    { label: "PDF Study Notes", value: supabase ? `${totalPdfs}` : "—", icon: FileText, color: "#f8bf80" },
    { label: "Video Lectures", value: supabase ? `${totalVideos}` : "—", icon: Youtube, color: "#f1a3cc" },
  ];

  const showCompanionCards = subjectCards.length % 3 === 1;

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Subtle Top Radial Backdrop Glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(146,85,255,0.16),transparent)] -z-10"
        aria-hidden="true"
      />

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#a98bff] text-[#211436] shadow-[0_0_20px_rgba(169,139,255,0.35)]">
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />
              </svg>
            </div>
            <div className="leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-ink">
                Study<span className="text-accent">OS</span>
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#tracks" className="hover:text-ink transition-colors">
              Tracks
            </a>
            {featuredVideos.length > 0 && (
              <a href="#videos" className="hover:text-ink transition-colors">
                Lectures
              </a>
            )}
            <a href="#features" className="hover:text-ink transition-colors">
              Features
            </a>
            <Link href="/roadmaps" className="hover:text-ink transition-colors">
              Roadmaps
            </Link>
            <Link href="/resources" className="hover:text-ink transition-colors">
              Library
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user && isAdmin ? (
              <Button size="sm" asChild className="h-9 px-4 text-xs">
                <Link href="/dashboard">
                  Open Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild className="h-9 text-xs hidden sm:inline-flex">
                  <Link href="/login">Admin Sign In</Link>
                </Button>
                <Button size="sm" asChild className="h-9 px-4 text-xs">
                  <Link href="/dashboard">
                    Explore App <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section — Clean 2-Column Zero-Overlap Layout */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-10 sm:pt-12">
          <div className="relative isolate overflow-hidden rounded-[28px] border border-[#61448a]/80 bg-[linear-gradient(115deg,#2b1d45_0%,#1f1533_55%,#171026_100%)] shadow-[0_24px_80px_-24px_rgba(116,66,255,0.35)]">
            {/* Subtle top specular hairline */}
            <div
              className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#d4beff]/50 to-transparent"
              aria-hidden="true"
            />
            {/* Soft dot grid overlay */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage: "radial-gradient(#d8c5ff 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)] items-center gap-8 px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
              {/* Left Copy Column — Guaranteed Clear of Orbit Globe */}
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#a98bff]/35 bg-[#291b42]/90 px-3.5 py-1.5 text-xs font-medium text-[#dfd0ff] backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5 text-[#c0a6ff]" />
                  <span>One Workspace. Every Goal.</span>
                </div>

                <h1 className="font-display text-[clamp(32px,4.6vw,54px)] font-semibold leading-[1.06] tracking-[-0.04em] text-[#fbf8ff]">
                  Master tech &amp; exams from{" "}
                  <span className="bg-gradient-to-r from-[#d8c5ff] via-[#b796ff] to-[#75c8ff] bg-clip-text text-transparent">
                    one calm workspace.
                  </span>
                </h1>

                <p className="text-sm sm:text-[15px] leading-relaxed text-[#dfd5ee] max-w-lg">
                  Explore structured <span className="text-[#fbf8ff] font-medium">roadmap.sh</span>{" "}
                  learning paths, handwritten DSA &amp; Core CS PDF notes, Striver&apos;s A2Z sheet,
                  and curated concept lectures — all organized inside one fast dark-mode OS.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    size="lg"
                    asChild
                    className="h-11 px-6 bg-[#a98bff] text-[#171025] font-bold hover:bg-[#bea9ff] shadow-[0_8px_28px_-6px_rgba(169,139,255,0.65)]"
                  >
                    <Link href="/dashboard">
                      Explore Resources <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    asChild
                    className="h-11 px-5 border-[#9276bd]/70 bg-[#261a39]/80 text-[#f8f3ff] hover:bg-[#382650] hover:text-white"
                  >
                    <Link href="/roadmaps">View Roadmaps</Link>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[11px] text-[#c7badb]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#79d8b9]" /> Free read-only access
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#af92ff]" /> In-app PDF viewer
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#75c8ff]" /> Admin-curated content
                  </span>
                </div>
              </div>

              {/* Right Illustration Column */}
              <div className="flex items-center justify-center lg:justify-end">
                <LandingOrbit />
              </div>
            </div>
          </div>

          {/* Live Database Stats Strip */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {statItems.map((st) => {
              const Icon = st.icon;
              return (
                <div
                  key={st.label}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card/90 px-4 py-3.5 transition-colors hover:border-primary/40"
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
                    style={{ backgroundColor: `${st.color}20`, color: st.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-semibold leading-none tabular-nums text-ink">
                      {st.value}
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground truncate">{st.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Learning Tracks Grid — Clickable directly into each Subject Workspace */}
        <section id="tracks" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent mb-1.5">
                Learning Tracks
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-ink">
                Every core domain, neatly mapped
              </h2>
            </div>
            <Link
              href="/subjects"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline shrink-0"
            >
              Browse all tracks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjectCards.map((domain) => (
              <Link
                key={domain.slug}
                href={`/subjects/${domain.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-secondary/60 hover:shadow-[0_12px_32px_-18px_rgba(169,139,255,0.35)]"
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                  style={{ backgroundColor: domain.color }}
                  aria-hidden="true"
                />
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                    style={{ backgroundColor: `${domain.color}22`, color: domain.color }}
                  >
                    <SubjectIcon name={domain.icon} color={domain.color} />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent" />
                </div>

                <h3 className="mt-4 font-display text-base font-semibold text-ink">{domain.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2 min-h-[34px] leading-relaxed">
                  {domain.desc}
                </p>

                <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>{domain.topicCount} topics</span>
                  <span>{domain.resourceCount} resources</span>
                </div>
              </Link>
            ))}

            {showCompanionCards && (
              <>
                <Link
                  href="/dsa"
                  className="group relative overflow-hidden rounded-2xl border border-dashed border-primary/35 bg-primary/5 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/10 hover:shadow-[0_12px_32px_-18px_rgba(169,139,255,0.35)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#af92ff]/20 text-[#af92ff]">
                      <Code2 className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-ink">
                    DSA Sheet &amp; Visualizer
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2 min-h-[34px] leading-relaxed">
                    Quick launch into Striver&apos;s A2Z Sheet, interactive algorithm visualizer, and coding log.
                  </p>
                  <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between text-[11px] font-medium text-accent">
                    <span>Open DSA Tracker</span>
                    <span>Practice →</span>
                  </div>
                </Link>

                <Link
                  href="/notes"
                  className="group relative overflow-hidden rounded-2xl border border-dashed border-[#79d8b9]/40 bg-[#79d8b9]/5 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#79d8b9]/70 hover:bg-[#79d8b9]/10 hover:shadow-[0_12px_32px_-18px_rgba(121,216,185,0.3)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#79d8b9]/20 text-[#79d8b9]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#79d8b9]" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-ink">
                    PDF Notes Vault
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2 min-h-[34px] leading-relaxed">
                    Read Handwritten DSA Notes, CheatSheets, DBMS, OS, CN, and OOPs PDFs right in the browser.
                  </p>
                  <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between text-[11px] font-medium text-[#79d8b9]">
                    <span>{supabase ? `${totalPdfs} PDFs ready` : "In-app reader"}</span>
                    <span>Open →</span>
                  </div>
                </Link>
              </>
            )}
          </div>
        </section>

        {/* Featured Video Lectures Strip (Live YouTube Thumbnails from Supabase!) */}
        {featuredVideos.length > 0 && (
          <section id="videos" className="border-y border-border bg-secondary/25 scroll-mt-20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent mb-1.5">
                    Curated Lectures
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-ink">
                    Concept explanations, ready to watch
                  </h2>
                </div>
                <Link
                  href="/resources"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline shrink-0"
                >
                  Open full video library ({totalVideos}) <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {featuredVideos.map((v) => {
                  const ytId = extractYouTubeId(v.url);
                  if (!ytId) return null;
                  return (
                    <Link
                      key={v.id}
                      href="/resources"
                      className="group overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_12px_32px_-18px_rgba(169,139,255,0.35)]"
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-canvas border-b border-line">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
                          alt={v.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center group-hover:bg-black/40 transition-colors">
                          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#a98bff] text-[#171025] shadow-lg transition-transform group-hover:scale-110">
                            <Play className="h-5 w-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                          {v.subject}
                        </span>
                        <h3 className="mt-1 text-sm font-semibold leading-snug text-ink line-clamp-2">
                          {v.title}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Feature Pillars Bento Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-16 scroll-mt-20">
          <div className="max-w-xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent mb-1.5">
              Built for Deep Work
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-ink">
              Engineered for daily, distraction-free execution
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-border bg-[linear-gradient(180deg,rgba(255,255,255,0.025)_0%,transparent_100%)] bg-card p-6 transition-all duration-200 hover:border-primary/40 hover:shadow-[0_12px_32px_-18px_rgba(169,139,255,0.28)]"
                >
                  <span
                    className="inline-grid h-10 w-10 place-items-center rounded-xl mb-4"
                    style={{ backgroundColor: `${p.color}20`, color: p.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="font-display text-base font-semibold mb-1.5 text-ink">
                    {p.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-16">
          <div className="relative overflow-hidden rounded-3xl border border-[#61448a]/70 bg-[linear-gradient(120deg,#261a3d_0%,#181326_100%)] px-6 py-10 sm:px-10 sm:py-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#fbf8ff]">
                Ready to dive into the library?
              </h2>
              <p className="mt-2 text-sm text-[#d9cde9]">
                Jump straight into the curated roadmaps, core CS PDFs, DSA tracker, and video
                library — no signup required to browse.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button
                size="lg"
                asChild
                className="h-11 px-6 bg-[#a98bff] text-[#171025] font-bold hover:bg-[#bea9ff]"
              >
                <Link href="/dashboard">
                  Open StudyOS <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="h-11 px-5 border-[#9276bd]/70 bg-[#261a39] text-[#f8f3ff] hover:bg-[#382650] hover:text-white"
              >
                <Link href="/notes">Browse PDF Notes</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-border bg-background/60 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-accent" />
            <span className="font-display font-semibold text-ink">
              Study<span className="text-accent">OS</span>
            </span>
            <span>· One Workspace. Every Goal.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/roadmaps" className="hover:text-ink transition-colors">
              Roadmaps
            </Link>
            <Link href="/resources" className="hover:text-ink transition-colors">
              Resources
            </Link>
            <Link href="/notes" className="hover:text-ink transition-colors">
              PDF Notes
            </Link>
            <Link href="/dsa" className="hover:text-ink transition-colors inline-flex items-center gap-1">
              <Code2 className="h-3.5 w-3.5" /> DSA
            </Link>
            <Link href="/login" className="hover:text-ink transition-colors inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
