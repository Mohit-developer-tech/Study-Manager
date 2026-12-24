"use client";

import React, { useMemo, useState } from "react";
import type { HeatmapDay } from "@/lib/algorithms/analytics";
import { cn, formatMinutes } from "@/lib/utils";

const SHADES = [
  "bg-cell",
  "bg-[#362451]",
  "bg-[#583887]",
  "bg-[#8455ce]",
  "bg-[#ab83f8]",
];

export function StudyHeatmap({
  days,
  showControls = true,
  title = "Study activity",
  description = "Each square shows a day of study from your recorded sessions.",
}: {
  days: HeatmapDay[];
  showControls?: boolean;
  title?: string;
  description?: string;
}) {
  const [weeks, setWeeks] = useState<number>(20);
  const labels = ["Mon", "", "Wed", "", "Fri", "", ""];

  const sliced = useMemo(() => {
    const needed = weeks * 7;
    return days.slice(Math.max(0, days.length - needed));
  }, [days, weeks]);

  const { columns, monthHeaders } = useMemo(() => {
    const cols: HeatmapDay[][] = [];
    for (let i = 0; i < sliced.length; i += 7) {
      cols.push(sliced.slice(i, i + 7));
    }
    const headers = cols.map((col, idx) => {
      const firstDate = col[0]?.date;
      if (!firstDate) return "";
      const [y, m, d] = firstDate.split("-").map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const label = dt.toLocaleDateString("en-US", { month: "short" });
      if (idx === 0 || (d <= 7 && idx > 2 && idx < cols.length - 1)) {
        return label;
      }
      return "";
    });
    return { columns: cols, monthHeaders: headers };
  }, [sliced]);

  return (
    <div className="space-y-4">
      {showControls && (
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          </div>
          <select
            aria-label="Activity range"
            value={weeks}
            onChange={(e) => setWeeks(Number(e.target.value))}
            className="min-h-10 rounded-lg border border-line bg-panel px-2.5 text-xs text-ink"
          >
            <option value={20}>Last 5 months</option>
            <option value={12}>Last 3 months</option>
            <option value={4}>Last month</option>
          </select>
        </div>
      )}

      <div className="flex gap-2.5">
        <div className="grid shrink-0 grid-rows-8 text-[11px] leading-none text-muted-foreground">
          <span />
          {labels.map((l, i) => (
            <span key={i} className="flex items-center">
              {l}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div
            className="grid gap-[3px] sm:gap-1"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))` }}
          >
            {monthHeaders.map((label, i) => (
              <span
                key={`mh-${i}`}
                className="overflow-visible text-[11px] leading-4 text-muted-foreground whitespace-nowrap"
              >
                {label}
              </span>
            ))}

            {Array.from({ length: 7 }).map((_, rowIdx) =>
              columns.map((col, colIdx) => {
                const day = col[rowIdx];
                if (!day) {
                  return <span key={`empty-${colIdx}-${rowIdx}`} className="aspect-square max-h-5 invisible" />;
                }
                return (
                  <span
                    key={day.date}
                    title={`${day.date}: ${formatMinutes(day.minutes)} studied`}
                    className={cn(
                      "aspect-square max-h-5 rounded-[3px] transition-transform hover:scale-125",
                      SHADES[day.level]
                    )}
                  />
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        <span className="mr-1">Less</span>
        {SHADES.map((s) => (
          <span key={s} className={cn("h-3 w-3 rounded-[2px]", s)} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </div>
  );
}
