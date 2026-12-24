export const ADMIN_EMAIL = "mrpatil100405@gmail.com";
export const ADMIN_USER_ID = "7ef03184-5607-4c21-88fe-7bb02a6ee568";
export const READ_ONLY_ERROR =
  "Read-only mode: only the admin (mrpatil100405@gmail.com) can add, edit, or delete content.";

interface MinimalUser {
  id?: string | null;
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
}

/**
 * Checks whether a user is the StudyOS admin.
 * Uses user ID, app_metadata.role (server-controlled, NOT user_metadata), and exact email.
 */
export function isAdminUser(user: MinimalUser | null | undefined): boolean {
  if (!user) return false;
  if (user.id === ADMIN_USER_ID) return true;
  if (user.app_metadata?.role === "admin") return true;
  return (user.email ?? "").trim().toLowerCase() === ADMIN_EMAIL;
}
