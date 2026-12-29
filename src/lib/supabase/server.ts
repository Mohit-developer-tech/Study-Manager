import { cache } from "react";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./config";
import { ADMIN_USER_ID, isAdminUser, READ_ONLY_ERROR } from "@/lib/security/admin";

export async function createServerSupabaseClient() {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — middleware handles session refresh.
        }
      },
    },
  });
}

export const getAuthenticatedUser = cache(async function getAuthenticatedUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { supabase: null, user: null, isAdmin: false, ownerId: ADMIN_USER_ID, configured: false };
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return {
    supabase,
    user,
    isAdmin: isAdminUser(user),
    ownerId: ADMIN_USER_ID,
    configured: true,
  };
});

export async function requireAdmin() {
  const { supabase, user, isAdmin, configured } = await getAuthenticatedUser();
  if (!configured || !supabase) {
    return { supabase: null, user: null, isAdmin: false, error: "Supabase is not configured." };
  }
  if (!user || !isAdmin) {
    return { supabase: null, user: null, isAdmin: false, error: READ_ONLY_ERROR };
  }
  return { supabase, user, isAdmin: true, error: null };
}
