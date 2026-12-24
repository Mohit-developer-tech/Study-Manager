import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";

/**
 * Private/admin-only interactive routes.
 * Public showcase routes (/dashboard, /subjects, /roadmaps, /resources, /notes, /dsa, /exams)
 * remain readable by visitors in read-only mode.
 */
const ADMIN_ONLY_PREFIXES = [
  "/settings",
  "/profile",
  "/ai",
  "/planner",
  "/tasks",
  "/focus",
  "/pomodoro",
  "/revision",
  "/flashcards",
  "/mock-tests",
  "/analytics",
  "/achievements",
  "/calendar",
];

export async function updateSession(request: NextRequest) {
  const { url, key, configured } = getSupabaseConfig();
  const pathname = request.nextUrl.pathname;
  const requiresAuth = ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!configured) {
    if (requiresAuth) {
      return NextResponse.redirect(new URL("/setup", request.url));
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && requiresAuth) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return supabaseResponse;
}
