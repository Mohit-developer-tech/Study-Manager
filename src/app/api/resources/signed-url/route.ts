import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  // Verify ownership strictly before generating a short-lived signed URL
  const { data: resource } = await supabase
    .from("resources")
    .select("storage_path, user_id")
    .eq("id", body.resourceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!resource || !resource.storage_path || !resource.storage_path.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { data, error } = await supabase.storage
    .from("study-resources")
    .createSignedUrl(resource.storage_path, 3600);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: error?.message ?? "Unable to generate signed URL" }, { status: 500 });
  }

  await supabase
    .from("resources")
    .update({ last_accessed_at: new Date().toISOString() })
    .eq("id", body.resourceId)
    .eq("user_id", user.id);

  return NextResponse.json({ signedUrl: data.signedUrl, expiresIn: 3600 });
}
