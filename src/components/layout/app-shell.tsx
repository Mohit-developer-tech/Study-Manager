"use client";

import React from "react";
import { DesktopSidebar, MobileBottomNav, MobileNavDrawer } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types/database";

export function AppShell({
  children,
  userName,
  userEmail,
  subjects,
  notifications,
  isAdmin = false,
  isSignedIn = false,
}: {
  children: React.ReactNode;
  userName: string;
  userEmail: string;
  subjects: { id: string; name: string; slug: string; color: string }[];
  notifications: NotificationItem[];
  isAdmin?: boolean;
  isSignedIn?: boolean;
}) {
  const { sidebarCollapsed } = useUIStore();

  return (
    <div className="min-h-screen w-full bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-panel focus:p-3"
      >
        Skip to content
      </a>
      <DesktopSidebar userName={userName} userEmail={userEmail} isAdmin={isAdmin} />
      <MobileNavDrawer isAdmin={isAdmin} />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[margin] duration-200",
          sidebarCollapsed ? "lg:ml-[68px]" : "lg:ml-[232px]"
        )}
      >
        <Topbar
          userName={userName}
          userEmail={userEmail}
          notifications={notifications}
          isAdmin={isAdmin}
          isSignedIn={isSignedIn}
        />
        <main
          id="main"
          className="flex-1 w-full max-w-[1500px] mx-auto px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-7 lg:pb-8"
        >
          {children}
        </main>
      </div>
      <MobileBottomNav />
      <CommandPalette subjects={subjects} />
    </div>
  );
}
