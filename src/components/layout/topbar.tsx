"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bell,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Sun,
  LogOut,
  Settings,
  User,
  Library,
  CheckSquare,
  FileText,
  Timer,
  Code2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUIStore } from "@/stores/ui-store";
import { ALL_NAV_ITEMS } from "./nav-items";
import type { NotificationItem } from "@/lib/types/database";
import { markAllNotificationsRead, signOutAction } from "@/lib/actions/core";

export function Topbar({
  userName,
  userEmail,
  notifications = [],
  isAdmin = false,
  isSignedIn = false,
}: {
  userName: string;
  userEmail: string;
  notifications?: NotificationItem[];
  isAdmin?: boolean;
  isSignedIn?: boolean;
}) {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar, setCommandOpen } = useUIStore();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [unreadItems, setUnreadItems] = useState(notifications);

  const unreadCount = unreadItems.filter((n) => !n.is_read).length;

  const activeNav = ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`))
  );
  const pageTitle = activeNav?.label ?? "Workspace";

  const handleMarkAllRead = async () => {
    setUnreadItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await markAllNotificationsRead();
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 flex h-[65px] items-center justify-between gap-2 border-b border-line bg-sidebar/95 backdrop-blur-md px-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
        <Link href="/dashboard" className="min-h-10 flex items-center rounded-lg px-2 font-display text-xl font-bold lg:hidden text-ink">
          Study<span className="text-accent">OS</span>
        </Link>

        <Button
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex h-10 w-10 text-muted-foreground hover:bg-hover hover:text-ink"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          onClick={toggleSidebar}
        >
          <PanelLeft className="h-[18px] w-[18px]" />
        </Button>

        <span className="hidden text-sm text-muted-foreground lg:inline">Workspace</span>
        <span className="hidden text-muted-foreground/60 lg:inline">/</span>
        <span className="hidden truncate text-sm font-semibold text-ink lg:inline">{pageTitle}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Search pages"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-sm text-muted-foreground transition-colors hover:bg-hover hover:text-ink sm:min-w-[210px] sm:justify-start"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="hidden flex-1 text-left sm:block text-xs">Search pages…</span>
          <kbd className="hidden rounded border border-line px-1.5 py-0.5 text-[11px] sm:block">
            Ctrl K
          </kbd>
        </button>

        {/* Quick Add (Admin only) / Read-Only Badge (Viewers) */}
        {isAdmin ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-10 gap-1.5 px-3 text-xs hidden sm:inline-flex">
              <Plus className="h-3.5 w-3.5" />
              <span>Quick Add</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 bg-panel border-line">
            <DropdownMenuLabel>Create New</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/resources?add=1">
                <Library className="h-3.5 w-3.5" /> Resource
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/tasks?add=1">
                <CheckSquare className="h-3.5 w-3.5" /> Task
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/notes?new=1">
                <FileText className="h-3.5 w-3.5" /> Note
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dsa?add=1">
                <Code2 className="h-3.5 w-3.5" /> DSA Problem
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/focus">
                <Timer className="h-3.5 w-3.5" /> Start Focus Session
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="hidden md:inline-flex items-center rounded-md border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
              View Only
            </span>
            {!isSignedIn && (
              <Button size="sm" variant="outline" asChild className="h-9 text-xs">
                <Link href="/login">Admin Sign In</Link>
              </Button>
            )}
          </div>
        )}

        {/* Theme Switcher */}
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 text-muted-foreground hover:bg-hover hover:text-ink"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
        >
          <Sun className="h-[18px] w-[18px] hidden dark:block" />
          <Moon className="h-[18px] w-[18px] block dark:hidden" />
        </Button>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-10 w-10 text-muted-foreground hover:bg-hover hover:text-ink"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 bg-panel border-line">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-xs font-semibold">Notifications</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] text-accent hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <DropdownMenuSeparator />
            {unreadItems.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                You&apos;re all caught up.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                {unreadItems.slice(0, 8).map((item) => (
                  <DropdownMenuItem key={item.id} asChild className="flex-col items-start gap-0.5 py-2">
                    <Link href={item.link || "/dashboard"}>
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink truncate">
                          {item.title}
                        </span>
                        {!item.is_read && (
                          <span className="h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                        )}
                      </div>
                      {item.message && (
                        <span className="text-[11px] text-muted-foreground line-clamp-2">
                          {item.message}
                        </span>
                      )}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Mobile Profile Trigger */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-9 w-9 rounded-full"
              aria-label="User menu"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#3b2b5a] text-[11px] font-bold text-[#e5d5ff]">
                {(userName || "S").charAt(0).toUpperCase()}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 bg-panel border-line">
            <DropdownMenuLabel className="font-normal">
              <div className="text-xs font-semibold text-ink truncate">{userName}</div>
              <div className="text-[11px] text-muted-foreground truncate">{userEmail}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile"><User className="h-3.5 w-3.5" /> Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings"><Settings className="h-3.5 w-3.5" /> Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await signOutAction();
              }}
              className="text-rose-400 focus:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
