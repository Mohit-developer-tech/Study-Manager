"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-lg font-semibold">Something went wrong</h2>
      <p className="text-xs text-muted-foreground max-w-md">
        {error.message || "An unexpected error occurred while loading this view."}
      </p>
      <Button size="sm" onClick={reset}>
        Try Again
      </Button>
    </div>
  );
}
