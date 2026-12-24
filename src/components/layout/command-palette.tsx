"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search, Plus, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useUIStore } from "@/stores/ui-store";
import { NAV_GROUPS } from "./nav-items";

export function CommandPalette({
  subjects = [],
}: {
  subjects?: { id: string; name: string; slug: string; color: string }[];
}) {
  const { commandOpen, setCommandOpen } = useUIStore();
  const router = useRouter();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [commandOpen, setCommandOpen]);

  const navigate = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="p-0 overflow-hidden max-w-lg gap-0 border-border">
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <Command className="bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              placeholder="Jump to a page, subject, or quick action..."
              className="flex h-11 w-full bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
              No matching commands found.
            </Command.Empty>

            <Command.Group heading="Quick Actions" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted-foreground">
              <Command.Item
                onSelect={() => navigate("/focus")}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Start Focus Session
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/resources?add=1")}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Add Resource
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/tasks?add=1")}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Create Task
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/notes?new=1")}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                New Note
              </Command.Item>
            </Command.Group>

            {subjects.length > 0 && (
              <Command.Group heading="Subjects" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted-foreground">
                {subjects.map((sub) => (
                  <Command.Item
                    key={sub.id}
                    value={`subject ${sub.name}`}
                    onSelect={() => navigate(`/subjects/${sub.slug}`)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: sub.color }}
                      />
                      {sub.name}
                    </span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {NAV_GROUPS.map((group) => (
              <Command.Group
                key={group.label}
                heading={group.label}
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.href}
                      value={`${group.label} ${item.label}`}
                      onSelect={() => navigate(item.href)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs aria-selected:bg-muted"
                    >
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      {item.label}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
