import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  sanitizeFileName,
} from "@/lib/security/guards";

export async function POST(request: Request) {
  const { supabase, user, isAdmin } = await getAuthenticatedUser();
  if (!supabase || !user || !isAdmin) {
    return NextResponse.json(
      { error: "Forbidden: only the admin can upload files." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    return NextResponse.json(
      { error: "File size must be between 1 byte and 50 MB" },
      { status: 400 }
    );
  }

  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, TXT, Markdown." },
      { status: 400 }
    );
  }

  const safeName = sanitizeFileName(file.name);
  const path = `${user.id}/${Date.now()}-${safeName}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error } = await supabase.storage
    .from("study-resources")
    .upload(path, arrayBuffer, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    storage_path: path,
    file_name: file.name,
    file_size_bytes: file.size,
    mime_type: file.type,
  });
}
