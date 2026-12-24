import React from "react";
import {
  BookOpen,
  BrainCircuit,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  GraduationCap,
  Landmark,
  Layers,
  Shield,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const ICON_MAP: Record<string, LucideIcon> = {
  BookOpen,
  BrainCircuit,
  Cloud,
  Code2,
  Cpu,
  Database,
  Globe,
  GraduationCap,
  Landmark,
  Layers,
  Shield,
  Terminal,
};

export function SubjectIcon({
  name,
  className,
  color,
}: {
  name?: string | null;
  className?: string;
  color?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || BookOpen;
  return <Icon className={cn("h-4 w-4", className)} style={color ? { color } : undefined} />;
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="font-display text-[clamp(24px,3.2vw,32px)] font-semibold leading-tight tracking-[-0.04em] text-ink">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-muted-foreground leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
      {actionLabel && actionHref && !onAction && (
        <Button size="sm" className="mt-4" asChild>
          <a href={actionHref}>{actionLabel}</a>
        </Button>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-accent/40">
      <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
        {icon && (
          <div
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
            style={
              accent
                ? { backgroundColor: accent, color: "#20152e" }
                : { backgroundColor: "var(--study-hover)", color: "var(--study-accent)" }
            }
          >
            {icon}
          </div>
        )}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <strong className="font-display text-[26px] font-semibold tracking-tight tabular-nums text-ink">
          {value}
        </strong>
        {sublabel && <span className="text-xs text-muted-foreground truncate">{sublabel}</span>}
      </div>
    </div>
  );
}

export function StatusPill({
  status,
}: {
  status: string;
}) {
  const map: Record<string, { label: string; className: string }> = {
    not_started: { label: "Not Started", className: "bg-muted text-muted-foreground border-border" },
    in_progress: { label: "In Progress", className: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
    completed: { label: "Completed", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    needs_revision: { label: "Needs Revision", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
    todo: { label: "To Do", className: "bg-muted text-muted-foreground border-border" },
    done: { label: "Done", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    backlog: { label: "Backlog", className: "bg-purple-500/15 text-purple-400 border-purple-500/30" },
    unsolved: { label: "Unsolved", className: "bg-muted text-muted-foreground border-border" },
    attempted: { label: "Attempted", className: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
    solved: { label: "Solved", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    open: { label: "Open", className: "bg-rose-500/15 text-rose-400 border-rose-500/30" },
    reviewed: { label: "Reviewed", className: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
    mastered: { label: "Mastered", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    planned: { label: "Planned", className: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" },
    missed: { label: "Missed", className: "bg-rose-500/15 text-rose-400 border-rose-500/30" },
    skipped: { label: "Skipped", className: "bg-muted text-muted-foreground border-border" },
  };
  const info = map[status] ?? { label: status.replace(/_/g, " "), className: "bg-muted text-muted-foreground border-border" };
  return (
    <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap", info.className)}>
      {info.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, string> = {
    critical: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    low: "bg-muted text-muted-foreground border-border",
  };
  return (
    <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide", map[priority] ?? map.medium)}>
      {priority}
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const map: Record<string, string> = {
    easy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    hard: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  };
  return (
    <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize", map[difficulty] ?? map.medium)}>
      {difficulty}
    </span>
  );
}
