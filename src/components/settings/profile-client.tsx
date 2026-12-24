"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/common";
import { signOutAction, updateProfileAction } from "@/lib/actions/core";

export function ProfileClient({
  email,
  initialFullName,
  initialBio,
  initialInstitution,
  initialTargetYear,
}: {
  email: string;
  initialFullName: string;
  initialBio: string;
  initialInstitution: string;
  initialTargetYear: number | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [bio, setBio] = useState(initialBio);
  const [institution, setInstitution] = useState(initialInstitution);
  const [targetYear, setTargetYear] = useState(initialTargetYear?.toString() ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfileAction({
      full_name: fullName,
      bio,
      institution,
      target_year: targetYear ? Number(targetYear) : null,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to update profile.");
      return;
    }
    toast.success("Profile updated.");
    router.refresh();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Profile"
        description="Personalize your StudyOS greeting and academic details."
        actions={
          <Button variant="outline" size="sm" onClick={() => signOutAction()}>
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-lg font-semibold text-primary">
              {(fullName || "S").charAt(0).toUpperCase()}
            </div>
            <div>
              <CardTitle>{fullName || "Student"}</CardTitle>
              <CardDescription>{email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Institution / College</Label>
                <Input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. COEP / Engineering" />
              </div>
              <div className="space-y-1.5">
                <Label>Target Exam / Grad Year</Label>
                <Input type="number" min={2020} max={2040} value={targetYear} onChange={(e) => setTargetYear(e.target.value)} placeholder="2027" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Bio / Goals</Label>
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Preparing for GATE CSE, MPSC, and full-stack AI/ML engineering..." />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Profile
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
