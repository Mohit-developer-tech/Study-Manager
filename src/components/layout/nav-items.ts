import {
  LayoutDashboard,
  BookOpen,
  CalendarClock,
  Library,
  FileText,
  CheckSquare,
  Target,
  Timer,
  RotateCcw,
  Layers,
  Calendar,
  Code2,
  GraduationCap,
  FileCheck,
  Map,
  BarChart3,
  Trophy,
  Sparkles,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "My Subjects", href: "/subjects", icon: BookOpen },
      { label: "Study Planner", href: "/planner", icon: CalendarClock },
      { label: "Resource Library", href: "/resources", icon: Library },
      { label: "My Notes", href: "/notes", icon: FileText },
      { label: "Tasks & Backlogs", href: "/tasks", icon: CheckSquare },
    ],
  },
  {
    label: "Productivity",
    items: [
      { label: "Focus Mode", href: "/focus", icon: Target },
      { label: "Pomodoro Timer", href: "/pomodoro", icon: Timer },
      { label: "Revision Center", href: "/revision", icon: RotateCcw },
      { label: "Flashcards", href: "/flashcards", icon: Layers },
      { label: "Calendar", href: "/calendar", icon: Calendar },
    ],
  },
  {
    label: "Preparation",
    items: [
      { label: "DSA Tracker", href: "/dsa", icon: Code2 },
      { label: "Exam Center", href: "/exams", icon: GraduationCap },
      { label: "Mock Tests", href: "/mock-tests", icon: FileCheck },
      { label: "Roadmaps", href: "/roadmaps", icon: Map },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
      { label: "Achievements", href: "/achievements", icon: Trophy },
    ],
  },
  {
    label: "System",
    items: [
      { label: "AI Assistant", href: "/ai", icon: Sparkles },
      { label: "Settings", href: "/settings", icon: Settings },
      { label: "Profile", href: "/profile", icon: User },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
