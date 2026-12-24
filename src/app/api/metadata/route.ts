import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { checkRateLimit, isBlockedHostOrIp, isSafeHttpUrl, stripHtml } from "@/lib/security/guards";

/**
 * SSRF-protected metadata fetcher.
 * Rejects private/loopback/metadata IPs, enforces HTTP/HTTPS, short timeout, and small body size.
 */
export async function POST(request: Request) {
  const { user, isAdmin } = await getAuthenticatedUser();
  if (!user || !isAdmin) {
    return NextResponse.json({ error: "Forbidden: admin only" }, { status: 403 });
  }

  const rate = checkRateLimit(`meta:${user.id}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many metadata requests. Please wait." }, { status: 429 });
  }

  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawUrl = body.url?.trim() ?? "";
  if (!isSafeHttpUrl(rawUrl)) {
    return NextResponse.json({ error: "URL must be a valid http(s) URL" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Malformed URL" }, { status: 400 });
  }

  if (isBlockedHostOrIp(parsed.hostname)) {
    return NextResponse.json({ error: "Target host is not allowed" }, { status: 400 });
  }

  // Only allow standard HTTP/HTTPS ports
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return NextResponse.json({ error: "Non-standard port blocked" }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "error", // Prevent redirect-based SSRF bypass
      signal: controller.signal,
      headers: {
        "User-Agent": "StudyOS-MetadataBot/1.0",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);

    if (!response.ok) {
      return NextResponse.json({ title: null, description: null, fallback: true });
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html")) {
      return NextResponse.json({ title: null, description: null, fallback: true });
    }

    // Limit read size to 100KB
    const reader = response.body?.getReader();
    if (!reader) return NextResponse.json({ title: null, description: null, fallback: true });

    let html = "";
    const decoder = new TextDecoder("utf-8", { fatal: false });
    while (html.length < 100_000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
    await reader.cancel().catch(() => {});

    const titleMatch =
      html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']{1,300})["']/i) ??
      html.match(/<title[^>]*>([^<]{1,300})<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']{1,500})["']/i) ??
      html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']{1,500})["']/i);

    const title = titleMatch ? stripHtml(titleMatch[1]).slice(0, 200) : null;
    const description = descMatch ? stripHtml(descMatch[1]).slice(0, 400) : null;

    return NextResponse.json({ title, description, fallback: !title });
  } catch {
    return NextResponse.json({ title: null, description: null, fallback: true });
  }
}
