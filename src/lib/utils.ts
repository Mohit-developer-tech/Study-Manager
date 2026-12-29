import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "0m";
  const rounded = Math.round(totalMinutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatHoursDecimal(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "0.0h";
  return `${(totalMinutes / 60).toFixed(1)}h`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "subject";
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function toISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function safePercent(done: number, total: number): number {
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((done / total) * 100)));
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split("/").filter(Boolean);
      if ((parts[0] === "embed" || parts[0] === "shorts") && parts[1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[1])) {
        return parts[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractYouTubePlaylistId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtube.com" || host === "m.youtube.com") {
      const list = parsed.searchParams.get("list");
      return list && /^[a-zA-Z0-9_-]{10,64}$/.test(list) ? list : null;
    }
    return null;
  } catch {
    return null;
  }
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|avif|svg)$/i;

export function isImageResource(resource: {
  mime_type?: string | null;
  storage_path?: string | null;
  url?: string | null;
}): boolean {
  if (resource.mime_type && resource.mime_type.toLowerCase().startsWith("image/")) {
    return true;
  }
  if (resource.storage_path && IMAGE_EXT_REGEX.test(resource.storage_path.split("?")[0])) {
    return true;
  }
  if (resource.url) {
    try {
      const parsed = new URL(resource.url);
      return IMAGE_EXT_REGEX.test(parsed.pathname);
    } catch {
      return IMAGE_EXT_REGEX.test(resource.url.split("?")[0]);
    }
  }
  return false;
}

export function isPdfResource(resource: {
  mime_type?: string | null;
  storage_path?: string | null;
  resource_type?: string | null;
}): boolean {
  if (resource.mime_type && resource.mime_type.toLowerCase() === "application/pdf") {
    return true;
  }
  if (resource.storage_path && /\.pdf$/i.test(resource.storage_path.split("?")[0])) {
    return true;
  }
  return resource.resource_type === "pdf" && Boolean(resource.storage_path);
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  // Protect against CSV formula injection (Excel/Sheets)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export const DAILY_QUOTES: string[] = [
  "Consistency beats intensity when goals span months.",
  "Small daily blocks compound into mastery.",
  "Clarity of focus is your highest leverage tool.",
  "Review before forgetting; build memory that lasts.",
  "One deep hour outweighs three distracted ones.",
  "Progress is built from completed fundamentals, not endless tabs.",
  "Measure your preparation by understanding, not hours watched.",
  "Show up for today's block; tomorrow gets easier.",
];

export function getDailyQuote(date: Date = new Date()): string {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86_400_000
  );
  return DAILY_QUOTES[Math.abs(dayOfYear) % DAILY_QUOTES.length];
}
