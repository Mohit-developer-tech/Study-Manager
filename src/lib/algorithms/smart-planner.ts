import type { Exam, RevisionItem, Subject, Topic } from "@/lib/types/database";

export interface ExistingSlot {
  scheduled_date: string;
  start_time: string; // HH:MM or HH:MM:SS
  end_time: string;
}

export interface GeneratedSlot {
  title: string;
  subject_id: string | null;
  topic_id: string | null;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  notes: string;
}

export interface SmartPlannerInput {
  date: string; // YYYY-MM-DD
  availableMinutes: number;
  preferredStartHour: number;
  preferredEndHour: number;
  maxContinuousMinutes: number;
  restDays: number[]; // 0=Sun..6=Sat
  subjects: Subject[];
  topics: Topic[];
  revisions: RevisionItem[];
  exams: Exam[];
  existingSlots: ExistingSlot[];
}

export function timeToMinutes(t: string): number {
  const parts = t.split(":").map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function hasTimeOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const s1 = timeToMinutes(aStart);
  const e1 = timeToMinutes(aEnd);
  const s2 = timeToMinutes(bStart);
  const e2 = timeToMinutes(bEnd);
  return s1 < e2 && s2 < e1;
}

/**
 * Rule-based smart scheduler that creates non-overlapping study blocks
 * weighted by subject priority, upcoming exam urgency, pending revisions, and incomplete topics.
 */
export function generateSmartDailySchedule(input: SmartPlannerInput): GeneratedSlot[] {
  const [y, m, d] = input.date.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
  if (input.restDays.includes(dayOfWeek)) {
    return [];
  }

  const activeSubjects = input.subjects.filter((s) => !s.is_archived);
  if (activeSubjects.length === 0) return [];

  const todayMs = Date.UTC(y, (m || 1) - 1, d || 1);

  // Score subjects based on priority, exam proximity, due revisions, and incomplete topics
  const dueRevisionsBySubject = new Map<string, RevisionItem[]>();
  for (const rev of input.revisions) {
    if (!rev.is_active || rev.next_review_date > input.date || !rev.subject_id) continue;
    const list = dueRevisionsBySubject.get(rev.subject_id) ?? [];
    list.push(rev);
    dueRevisionsBySubject.set(rev.subject_id, list);
  }

  const incompleteTopicsBySubject = new Map<string, Topic[]>();
  for (const t of input.topics) {
    if (t.status === "completed") continue;
    const list = incompleteTopicsBySubject.get(t.subject_id) ?? [];
    list.push(t);
    incompleteTopicsBySubject.set(t.subject_id, list);
  }

  const examBoostByKeyword = input.exams
    .filter((e) => e.is_active && e.exam_date)
    .map((e) => {
      const [ey, em, ed] = (e.exam_date as string).split("-").map(Number);
      const diffDays = Math.max(0, Math.round((Date.UTC(ey, (em || 1) - 1, ed || 1) - todayMs) / 86_400_000));
      const boost = diffDays <= 14 ? 5 : diffDays <= 30 ? 3 : diffDays <= 60 ? 2 : 1;
      return { name: e.name.toLowerCase(), code: e.short_code.toLowerCase(), boost };
    });

  const scored = activeSubjects
    .map((subject) => {
      const revCount = dueRevisionsBySubject.get(subject.id)?.length ?? 0;
      const incompleteCount = incompleteTopicsBySubject.get(subject.id)?.length ?? 0;
      const slugLower = subject.name.toLowerCase();
      const examBoost = examBoostByKeyword.reduce((acc, ex) => {
        if (ex.name && (slugLower.includes(ex.name) || ex.name.includes(slugLower))) return acc + ex.boost;
        if (ex.code && slugLower.includes(ex.code)) return acc + ex.boost;
        return acc;
      }, 0);

      const score =
        subject.priority * 2 +
        examBoost +
        Math.min(4, revCount * 1.5) +
        (incompleteCount > 0 ? 1.5 : 0);

      return { subject, score, revCount, incompleteCount };
    })
    .sort((a, b) => b.score - a.score);

  const windowStart = Math.max(0, Math.min(22, input.preferredStartHour)) * 60;
  const windowEnd = Math.max(windowStart + 60, Math.min(24 * 60 - 1, input.preferredEndHour * 60));
  const blockSize = Math.max(25, Math.min(120, input.maxContinuousMinutes || 60));
  const breakMinutes = 15;

  const occupied = input.existingSlots
    .filter((s) => s.scheduled_date === input.date)
    .map((s) => ({ start: timeToMinutes(s.start_time), end: timeToMinutes(s.end_time) }))
    .sort((a, b) => a.start - b.start);

  const alreadyScheduledMinutes = occupied.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0);
  let remainingMinutes = Math.max(0, input.availableMinutes - alreadyScheduledMinutes);

  const generated: GeneratedSlot[] = [];
  let cursor = windowStart;
  let subjectIdx = 0;

  while (remainingMinutes >= 25 && cursor + 25 <= windowEnd && generated.length < 12) {
    const duration = Math.min(blockSize, remainingMinutes, windowEnd - cursor);
    const candidateStart = cursor;
    const candidateEnd = cursor + duration;

    const collision = occupied.find(
      (occ) => candidateStart < occ.end && occ.start < candidateEnd
    );
    if (collision) {
      cursor = collision.end + breakMinutes;
      continue;
    }

    const pick = scored[subjectIdx % scored.length];
    subjectIdx += 1;

    const dueRev = dueRevisionsBySubject.get(pick.subject.id)?.shift();
    const pendingTopic = !dueRev ? incompleteTopicsBySubject.get(pick.subject.id)?.shift() : undefined;

    let title = `Study ${pick.subject.name}`;
    let topicId: string | null = null;
    let notes = "Auto-generated by StudyOS Smart Planner";

    if (dueRev) {
      const revTopic = input.topics.find((t) => t.id === dueRev.topic_id);
      topicId = dueRev.topic_id;
      title = revTopic ? `Revise: ${revTopic.title}` : `Revision (${pick.subject.name})`;
      notes = "Prioritized due to spaced repetition schedule.";
    } else if (pendingTopic) {
      topicId = pendingTopic.id;
      title = `${pick.subject.name}: ${pendingTopic.title}`;
      notes = "Prioritized incomplete topic based on subject priority.";
    }

    generated.push({
      title,
      subject_id: pick.subject.id,
      topic_id: topicId,
      scheduled_date: input.date,
      start_time: minutesToTime(candidateStart),
      end_time: minutesToTime(candidateEnd),
      duration_minutes: duration,
      notes,
    });

    occupied.push({ start: candidateStart, end: candidateEnd });
    occupied.sort((a, b) => a.start - b.start);

    remainingMinutes -= duration;
    cursor = candidateEnd + breakMinutes;
  }

  return generated;
}
