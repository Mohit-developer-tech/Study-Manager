"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import { resourceSchema } from "@/lib/validations/schemas";
import { normalizeSafeUrl } from "@/lib/security/guards";
import { syncUserAchievements, type ActionResult } from "./core";
import type { Resource, ResourceStatus } from "@/lib/types/database";

function sanitizeStoragePath(path: string | null | undefined, userId: string): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed || !trimmed.startsWith(`${userId}/`) || trimmed.includes("..")) return null;
  return trimmed;
}

export async function createResourceAction(
  raw: unknown,
  options?: { allowDuplicate?: boolean }
): Promise<ActionResult<{ id: string; resource?: Resource; duplicate?: boolean }>> {
  const parsed = resourceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid resource." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const normalizedUrl = normalizeSafeUrl(parsed.data.url);
  const safeStoragePath = sanitizeStoragePath(parsed.data.storage_path, user.id);

  if (normalizedUrl && !options?.allowDuplicate) {
    const { data: dup } = await supabase
      .from("resources")
      .select("id, title")
      .eq("user_id", user.id)
      .eq("url", normalizedUrl)
      .maybeSingle();
    if (dup) {
      return {
        ok: false,
        error: `Duplicate URL already exists as "${dup.title}".`,
        data: { id: dup.id, duplicate: true },
      };
    }
  }

  const { data, error } = await supabase
    .from("resources")
    .insert({
      user_id: user.id,
      ...parsed.data,
      url: normalizedUrl,
      storage_path: safeStoragePath,
      file_name: safeStoragePath ? parsed.data.file_name || null : null,
      file_size_bytes: safeStoragePath ? parsed.data.file_size_bytes ?? null : null,
      mime_type: safeStoragePath ? parsed.data.mime_type || null : null,
      subject_id: parsed.data.subject_id || null,
      module_id: parsed.data.module_id || null,
      topic_id: parsed.data.topic_id || null,
    })
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  after(async () => {
    await syncUserAchievements({ supabase, user }).catch(() => {});
  });
  revalidatePath("/resources");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true, data: { id: data.id, resource: data as Resource } };
}

export async function updateResourceAction(
  id: string,
  raw: unknown
): Promise<ActionResult<{ resource?: Resource }>> {
  const parsed = resourceSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update." };
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const updates: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.url !== undefined) {
    updates.url = normalizeSafeUrl(parsed.data.url);
  }
  if (parsed.data.storage_path !== undefined) {
    const safeStoragePath = sanitizeStoragePath(parsed.data.storage_path, user.id);
    updates.storage_path = safeStoragePath;
    if (!safeStoragePath) {
      updates.file_name = null;
      updates.file_size_bytes = null;
      updates.mime_type = null;
    }
  }

  const { data, error } = await supabase
    .from("resources")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true, data: { resource: data as Resource } };
}

export async function deleteResourceAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };

  const { data: existing } = await supabase
    .from("resources")
    .select("storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existing?.storage_path) {
    await supabase.storage.from("study-resources").remove([existing.storage_path]);
  }

  const { error } = await supabase.from("resources").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  revalidatePath("/dashboard");
  revalidatePath("/subjects");
  return { ok: true };
}

export async function toggleResourceFavoriteAction(id: string, nextValue: boolean): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("resources")
    .update({ is_favorite: nextValue })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  return { ok: true };
}

export async function updateResourceStatusAction(id: string, status: ResourceStatus): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("resources")
    .update({ status, last_accessed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function touchResourceAccessAction(id: string): Promise<void> {
  const { supabase, user } = await requireAdmin();
  if (!supabase || !user) return;
  await supabase
    .from("resources")
    .update({ last_accessed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
}

export async function bulkImportResourcesAction(
  items: {
    title: string;
    url?: string | null;
    resource_type?: string;
    subject_id?: string | null;
    description?: string;
    tags?: string[];
  }[]
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  if (!Array.isArray(items) || items.length === 0) return { ok: false, error: "No items provided." };

  const { data: existingRows } = await supabase
    .from("resources")
    .select("url")
    .eq("user_id", user.id)
    .not("url", "is", null);

  const existingUrls = new Set((existingRows ?? []).map((r) => r.url));
  const validRows: Record<string, unknown>[] = [];
  let skipped = 0;

  for (const item of items.slice(0, 200)) {
    const cleanUrl = item.url ? normalizeSafeUrl(item.url) : null;
    if (item.url && !cleanUrl) {
      skipped++;
      continue;
    }
    if (cleanUrl && existingUrls.has(cleanUrl)) {
      skipped++;
      continue;
    }
    if (cleanUrl) existingUrls.add(cleanUrl);

    const parsed = resourceSchema.safeParse({
      title: item.title || cleanUrl || "Untitled Resource",
      url: cleanUrl,
      resource_type: item.resource_type || "website",
      subject_id: item.subject_id || null,
      description: item.description || "",
      tags: item.tags || [],
    });

    if (!parsed.success) {
      skipped++;
      continue;
    }

    validRows.push({
      user_id: user.id,
      ...parsed.data,
      url: cleanUrl,
    });
  }

  if (validRows.length > 0) {
    const { error } = await supabase.from("resources").insert(validRows);
    if (error) return { ok: false, error: error.message };
  }

  after(async () => {
    await syncUserAchievements({ supabase, user }).catch(() => {});
  });
  revalidatePath("/resources");
  revalidatePath("/dashboard");
  return { ok: true, data: { imported: validRows.length, skipped } };
}

export async function createCollectionAction(
  name: string,
  description = "",
  color = "#6366F1"
): Promise<ActionResult<{ id: string }>> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  if (!name.trim()) return { ok: false, error: "Collection name is required." };

  const { data, error } = await supabase
    .from("resource_collections")
    .insert({ user_id: user.id, name: name.trim(), description: description.trim(), color })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  return { ok: true, data };
}

export async function deleteCollectionAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await requireAdmin();
  if (!supabase || !user) return { ok: false, error: authErr ?? "Forbidden." };
  const { error } = await supabase
    .from("resource_collections")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/resources");
  return { ok: true };
}
