"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { extractYouTubeId, extractYouTubePlaylistId, isImageResource } from "@/lib/utils";
import type { Resource } from "@/lib/types/database";

export function ResourceViewerDialog({
  resource,
  initialSignedUrl = null,
  onClose,
}: {
  resource: Resource | null;
  initialSignedUrl?: string | null;
  onClose: () => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(initialSignedUrl);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!resource?.storage_path) {
      setSignedUrl(null);
      setLoading(false);
      return;
    }
    if (initialSignedUrl) {
      setSignedUrl(initialSignedUrl);
      setLoading(false);
      return;
    }

    setSignedUrl(null);
    setLoading(true);
    fetch("/api/resources/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceId: resource.id }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Unable to load private file.");
        return json.signedUrl as string;
      })
      .then((url) => {
        if (active) setSignedUrl(url);
      })
      .catch((err) => {
        if (active) toast.error(err instanceof Error ? err.message : "Failed to load file.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resource, initialSignedUrl]);

  const ytId = resource?.url ? extractYouTubeId(resource.url) : null;
  const ytPlaylistId = resource?.url ? extractYouTubePlaylistId(resource.url) : null;
  const isImage = resource ? isImageResource(resource) : false;
  const imageUrl = isImage ? signedUrl || resource?.url || null : null;
  const openUrl = signedUrl || resource?.url || null;

  return (
    <Dialog open={Boolean(resource)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl bg-panel border-line">
        <DialogHeader>
          <div className="flex flex-wrap items-start justify-between gap-2 pr-6">
            <div className="min-w-0">
              <DialogTitle className="truncate font-display">{resource?.title}</DialogTitle>
              <DialogDescription className="mt-1">
                {resource?.storage_path
                  ? isImage
                    ? "Image served privately via a short-lived signed Supabase Storage URL."
                    : "File served privately via a 1-hour signed Supabase Storage URL."
                  : isImage
                    ? "Image preview. Use Open in New Tab to view at full resolution."
                    : "Embedded YouTube player. Use Open in New Tab if playback is restricted."}
              </DialogDescription>
            </div>
            {openUrl && (
              <Button variant="outline" size="sm" asChild className="h-8 text-xs shrink-0">
                <a href={openUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
                </a>
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="w-full h-[68vh] rounded-xl border border-line bg-canvas overflow-hidden flex items-center justify-center p-2">
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          ) : imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imageUrl}
              alt={resource?.title || "Resource image"}
              className="max-h-full max-w-full object-contain rounded-lg"
            />
          ) : signedUrl ? (
            <iframe
              src={signedUrl}
              title={resource?.title || "File Viewer"}
              className="w-full h-full bg-white rounded-md"
            />
          ) : ytId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}`}
              title={resource?.title || "YouTube Video"}
              className="w-full h-full rounded-md"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : ytPlaylistId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/videoseries?list=${ytPlaylistId}`}
              title={resource?.title || "YouTube Playlist"}
              className="w-full h-full rounded-md"
              allowFullScreen
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              Preview unavailable. Use &ldquo;Open in new tab&rdquo; above if available.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
