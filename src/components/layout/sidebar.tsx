"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Settings,
  Timer,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "./nav-items";
import { useUIStore } from "@/stores/ui-store";
import { Button } from "@/components/ui/button";

export function BrandLogo({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#a98bff] text-[#211436] shadow-sm">
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        >
          <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="font-display text-xl leading-6 font-bold tracking-tight text-ink">
            Study<span className="text-accent">OS</span>
          </div>
          <div className="text-[11px] text-muted-foreground leading-none truncate">
            Personal workspace
          </div>
        </div>
      )}
    </Link>
  );
}

function SidebarNavContent({
  collapsed,
  onNavigate,
  isAdmin = false,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const PUBLIC_ROUTES = new Set([
    "/dashboard",
    "/subjects",
    "/roadmaps",
    "/resources",
    "/notes",
    "/dsa",
    "/exams",
  ]);

  return (
    <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-1" aria-label="Primary navigation">
      {NAV_GROUPS.filter((g) => g.label !== "System").map((group) => {
        const visibleItems = isAdmin
          ? group.items
          : group.items.filter((i) => PUBLIC_ROUTES.has(i.href));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.label} className="mb-3.5">
            {!collapsed && (
              <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.105em] text-muted-foreground/80 uppercase">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "mb-0.5 flex min-h-[38px] w-full items-center gap-3 rounded-lg border px-2.5 text-left text-[13px] font-medium transition-colors",
                    isActive
                      ? "border-accent/30 bg-accent/12 text-accent"
                      : "border-transparent text-muted-foreground hover:bg-hover hover:text-ink",
                    collapsed && "justify-center px-0"
                  )}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
            </div>
          </div>
        );
      })}

      {/* Insights / AI Assistant link (Admin only) */}
      {isAdmin && (
      <div className="mb-2">
        {!collapsed && (
          <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.105em] text-muted-foreground/80 uppercase">
            Assistant
          </p>
        )}
        {NAV_GROUPS.find((g) => g.label === "System")
          ?.items.filter((i) => i.href === "/ai")
          .map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-[38px] w-full items-center gap-3 rounded-lg border px-2.5 text-[13px] font-medium transition-colors",
                  isActive
                    ? "border-accent/30 bg-accent/12 text-accent"
                    : "border-transparent text-muted-foreground hover:bg-hover hover:text-ink",
                  collapsed && "justify-center px-0"
                )}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
      </div>
      )}
    </nav>
  );
}

export function DesktopSidebar({
  userName,
  userEmail,
  isAdmin = false,
}: {
  userName: string;
  userEmail: string;
  isAdmin?: boolean;
}) {
  const { sidebarCollapsed } = useUIStore();
  const pathname = usePathname();
  const initials = (userName || "S")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside
      className={cn(
        "hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-line bg-sidebar transition-[width] duration-200",
        sidebarCollapsed ? "w-[68px]" : "w-[232px]"
      )}
    >
      <div
        className={cn(
          "flex h-[72px] shrink-0 items-center px-4",
          sidebarCollapsed ? "justify-center px-2" : "justify-between"
        )}
      >
        <BrandLogo collapsed={sidebarCollapsed} />
      </div>

      <SidebarNavContent collapsed={sidebarCollapsed} isAdmin={isAdmin} />

      <div className="shrink-0 border-t border-line p-3 space-y-1">
        {isAdmin ? (
          <Link
            href="/settings"
            title="Settings"
            className={cn(
              "flex min-h-[38px] w-full items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors",
              pathname.startsWith("/settings")
                ? "bg-hover text-accent"
                : "text-muted-foreground hover:bg-hover hover:text-ink",
              sidebarCollapsed && "justify-center px-0"
            )}
          >
            <Settings className="h-[17px] w-[17px] shrink-0" />
            {!sidebarCollapsed && <span>Settings</span>}
          </Link>
        ) : null}

        <Link
          href={isAdmin ? "/profile" : "/login"}
          title={isAdmin ? `${userName} — ${userEmail}` : "Admin Sign In"}
          className={cn(
            "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors hover:bg-hover",
            sidebarCollapsed && "justify-center px-0"
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#3b2b5a] text-[12px] font-bold text-[#e5d5ff]">
            {initials}
          </span>
          {!sidebarCollapsed && (
            <>
              <span className="min-w-0 flex-1 text-[13px] font-semibold text-ink truncate">
                {userName}
                <span className="block text-[11px] font-normal text-muted-foreground truncate">
                  {userEmail}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            </>
          )}
        </Link>
      </div>
    </aside>
  );
}

export function MobileNavDrawer({ isAdmin = false }: { isAdmin?: boolean }) {
  const { mobileNavOpen, setMobileNavOpen } = useUIStore();

  if (!mobileNavOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex w-[272px] max-w-[84vw] flex-col bg-sidebar border-r border-line h-full shadow-2xl">
        <div className="flex h-[65px] items-center justify-between border-b border-line px-4">
          <BrandLogo />
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <SidebarNavContent collapsed={false} isAdmin={isAdmin} onNavigate={() => setMobileNavOpen(false)} />
        <div className="border-t border-line p-3">
          <Link
            href={isAdmin ? "/settings" : "/login"}
            onClick={() => setMobileNavOpen(false)}
            className="flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-muted-foreground hover:bg-hover hover:text-ink"
          >
            <Settings className="h-4 w-4" /> {isAdmin ? "Settings" : "Admin Sign In"}
          </Link>
        </div>
      </aside>
    </div>
  );
}

const MOBILE_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/planner", label: "Planner", icon: Calendar },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const { setMobileNavOpen } = useUIStore();
  const isMoreActive = MOBILE_TABS.every(
    (t) => pathname !== t.href && !pathname.startsWith(`${t.href}/`)
  );

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-0.5 border-t border-line bg-sidebar px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:hidden"
    >
      {MOBILE_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "grid min-h-[48px] justify-items-center content-center gap-0.5 rounded-lg px-0.5 text-[11px] font-semibold transition-colors",
              active ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-hover"
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            {tab.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        className={cn(
          "grid min-h-[48px] justify-items-center content-center gap-0.5 rounded-lg px-0.5 text-[11px] font-semibold transition-colors",
          isMoreActive ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-hover"
        )}
      >
        <Menu className="h-[18px] w-[18px]" />
        More
      </button>
    </nav>
  );
}
