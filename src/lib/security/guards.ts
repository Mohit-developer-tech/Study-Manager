/**
 * Security utilities: URL validation, SSRF protection, rate limiting, and file checks.
 */

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeSafeUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!isSafeHttpUrl(trimmed)) return null;
  const parsed = new URL(trimmed);
  parsed.hash = parsed.hash || "";
  return parsed.toString();
}

export function sanitizeRedirectPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Checks whether a hostname or IP literal resolves to private, loopback, link-local,
 * or metadata endpoints to mitigate SSRF attacks.
 */
export function isBlockedHostOrIp(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim().replace(/^\[|\]$/g, "");
  if (!lower) return true;

  if (
    lower === "localhost" ||
    lower === "localhost.localdomain" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "metadata.google.internal"
  ) {
    return true;
  }

  // IPv6 loopback / unspecified / unique local / link-local
  if (lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) {
    return true;
  }

  // IPv4-mapped IPv6
  if (lower.startsWith("::ffff:")) {
    const v4 = lower.slice(7);
    if (isBlockedIPv4(v4)) return true;
  }

  // IPv4 literal check
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    return isBlockedIPv4(lower);
  }

  // Reject integer/hex IP encodings
  if (/^(0x[0-9a-f]+|\d+)$/i.test(lower)) {
    return true;
  }

  return false;
}

function isBlockedIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/markdown",
]);

export const MAX_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

/**
 * Simple sliding-window in-memory rate limiter for API routes.
 * Note: For multi-instance production deployments, back this with Upstash Redis.
 */
const rateStore = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetMs: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateStore.get(key) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    return {
      allowed: false,
      remaining: 0,
      resetMs: Math.max(0, oldest + windowMs - now),
    };
  }

  timestamps.push(now);
  rateStore.set(key, timestamps);

  // Periodic cleanup to avoid unbounded memory growth
  if (rateStore.size > 5000) {
    for (const [k, vals] of rateStore.entries()) {
      const fresh = vals.filter((t) => t > windowStart);
      if (fresh.length === 0) rateStore.delete(k);
      else rateStore.set(k, fresh);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    resetMs: windowMs,
  };
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
