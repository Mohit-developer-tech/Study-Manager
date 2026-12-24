import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { ADMIN_USER_ID } from "@/lib/security/admin";

/**
 * Generates a short-lived signed URL for viewing catalog PDFs.
 * Read-only access is permitted for admin-published study PDFs.
 */
export async function POST(request: Request) {
  const { supabase } = await getAuthenticatedUser();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 });
  }

  let body: { resourceId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.resourceId) {
    return NextResponse.json({ error: "resourceId is required" }, { status: 400 });
  }

  const { data: resource } = await supabase
    .from("resources")
    .select("storage_path, user_id")
    .eq("id", body.resourceId)
    .eq("user_id", ADMIN_USER_ID)
    .maybeSingle();

  if (!resource || !resource.storage_path || !resource.storage_path.startsWith(`${ADMIN_USER_ID}/`)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { data, error } = await supabase.storage
    .from("study-resources")
    .createSignedUrl(resource.storage_path, 3600);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to generate signed URL" },
      { status: 500 }
    );
  }

  return NextResponse.json({ signedUrl: data.signedUrl, expiresIn: 3600 });
}
