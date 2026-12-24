"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Download, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/common";
import { updateSettingsAction } from "@/lib/actions/core";
import type { UserSettings } from "@/lib/types/database";

export function SettingsClient({ settings }: { settings: UserSettings }) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [saving, setSaving] = useState(false);

  const [themeVal, setThemeVal] = useState<"dark" | "light" | "system">(settings.theme);
  const [timezone, setTimezone] = useState(settings.timezone || "Asia/Kolkata");
  const [dailyTarget, setDailyTarget] = useState(settings.daily_study_target_minutes);
  const [weeklyTarget, setWeeklyTarget] = useState(settings.weekly_study_target_minutes);
  const [dsaTarget, setDsaTarget] = useState(settings.daily_dsa_target);
  const [focusMin, setFocusMin] = useState(settings.default_focus_minutes);
  const [breakMin, setBreakMin] = useState(settings.default_break_minutes);
  const [maxContinuous, setMaxContinuous] = useState(settings.max_continuous_study_minutes);
  const [startHour, setStartHour] = useState(settings.preferred_start_hour);
  const [endHour, setEndHour] = useState(settings.preferred_end_hour);
  const [intervalsText, setIntervalsText] = useState(
    (settings.revision_intervals ?? [1, 3, 7, 14, 30]).join(", ")
  );
  const [gamification, setGamification] = useState(settings.gamification_enabled);
  const [browserNotifs, setBrowserNotifs] = useState(settings.browser_notifications);
  const [revisionReminders, setRevisionReminders] = useState(settings.revision_reminders);
  const [streakReminders, setStreakReminders] = useState(settings.streak_reminders);

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const intervals = intervalsText
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 365);

    const res = await updateSettingsAction({
      theme: themeVal,
      timezone,
      daily_study_target_minutes: dailyTarget,
      weekly_study_target_minutes: weeklyTarget,
      daily_dsa_target: dsaTarget,
      default_focus_minutes: focusMin,
      default_break_minutes: breakMin,
      max_continuous_study_minutes: maxContinuous,
      preferred_start_hour: startHour,
      preferred_end_hour: endHour,
      revision_intervals: intervals.length > 0 ? intervals : [1, 3, 7, 14, 30],
      gamification_enabled: gamification,
      browser_notifications: browserNotifs,
      revision_reminders: revisionReminders,
      streak_reminders: streakReminders,
      ambient_sound: settings.ambient_sound,
      rest_days: settings.rest_days ?? [],
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to save settings.");
      return;
    }
    setTheme(themeVal);
    toast.success("Settings saved.");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") {
      toast.error('Type DELETE to confirm account deletion.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete account.");
      toast.success("Account data removed.");
      router.push("/");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Deletion failed.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        description="Configure theme, study targets, spaced repetition intervals, notifications, data export, and account management."
      />

      <form onSubmit={handleSave} className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Appearance &amp; Localization</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Theme</Label>
              <Select value={themeVal} onValueChange={(v) => setThemeVal(v as "dark" | "light" | "system")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dark">Dark (Default)</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Time Zone</Label>
              <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Asia/Kolkata" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Study Targets &amp; Planner Preferences</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Daily Target (min)</Label>
              <Input type="number" min={15} max={960} value={dailyTarget} onChange={(e) => setDailyTarget(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Weekly Target (min)</Label>
              <Input type="number" min={60} max={6720} value={weeklyTarget} onChange={(e) => setWeeklyTarget(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Daily DSA Target</Label>
              <Input type="number" min={1} max={50} value={dsaTarget} onChange={(e) => setDsaTarget(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Default Focus (min)</Label>
              <Input type="number" min={5} max={180} value={focusMin} onChange={(e) => setFocusMin(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Default Break (min)</Label>
              <Input type="number" min={1} max={60} value={breakMin} onChange={(e) => setBreakMin(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Max Continuous Block (min)</Label>
              <Input type="number" min={25} max={240} value={maxContinuous} onChange={(e) => setMaxContinuous(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred Start Hour (0–23)</Label>
              <Input type="number" min={0} max={23} value={startHour} onChange={(e) => setStartHour(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred End Hour (1–24)</Label>
              <Input type="number" min={1} max={24} value={endHour} onChange={(e) => setEndHour(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>Revision Intervals (days)</Label>
              <Input value={intervalsText} onChange={(e) => setIntervalsText(e.target.value)} placeholder="1, 3, 7, 14, 30" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notifications &amp; Gamification</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Gamification (XP, Levels &amp; Badges)</div>
                <div className="text-[11px] text-muted-foreground">Disable to hide achievements and level indicators.</div>
              </div>
              <Switch checked={gamification} onCheckedChange={setGamification} />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium">Browser Focus Timer Notifications</div>
              <Switch checked={browserNotifs} onCheckedChange={setBrowserNotifs} />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium">Revision Reminders</div>
              <Switch checked={revisionReminders} onCheckedChange={setRevisionReminders} />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium">Study Streak Reminders</div>
              <Switch checked={streakReminders} onCheckedChange={setStreakReminders} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Settings
          </Button>
        </div>
      </form>

      {/* Data Export */}
      <Card>
        <CardHeader>
          <CardTitle>Export Your Study Data</CardTitle>
          <CardDescription>Download your personal records anytime in JSON or CSV format.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="/api/export?format=json">
              <Download className="h-3.5 w-3.5" /> Full Backup (JSON)
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/export?format=csv&scope=resources">
              <Download className="h-3.5 w-3.5" /> Resources (CSV)
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/export?format=csv&scope=dsa">
              <Download className="h-3.5 w-3.5" /> DSA Problems (CSV)
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/export?format=csv&scope=tasks">
              <Download className="h-3.5 w-3.5" /> Tasks (CSV)
            </a>
          </Button>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-rose-500/30">
        <CardHeader>
          <CardTitle className="text-rose-400">Danger Zone</CardTitle>
          <CardDescription>Permanently delete your StudyOS workspace data and uploaded files.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-2">
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="Type DELETE to confirm"
            className="sm:max-w-xs text-xs"
          />
          <Button
            variant="destructive"
            size="sm"
            disabled={deleting || deleteConfirm !== "DELETE"}
            onClick={handleDeleteAccount}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete Account &amp; Data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
