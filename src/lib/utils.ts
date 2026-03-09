import { CalendarEvent, Habit } from "./types";

export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function minutesSinceMidnight(isoOrDate: string | Date): number {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.getHours() * 60 + d.getMinutes();
}

export function calcStreak(habit: Habit): number {
  if (!habit.completedDates.length) return 0;

  const sorted = [...habit.completedDates].sort().reverse();
  const today = todayStr();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  // Streak starts from today or yesterday
  const startDate = sorted[0] === today || sorted[0] === yesterdayStr ? sorted[0] : null;
  if (!startDate) return 0;

  let streak = 0;
  let current = new Date(startDate);

  for (let i = 0; i < sorted.length; i++) {
    const d = new Date(sorted[i]);
    const expected = new Date(current);
    expected.setDate(expected.getDate() - (i > 0 ? 1 : 0));

    if (i === 0) {
      streak = 1;
    } else {
      const prev = new Date(sorted[i - 1]);
      prev.setDate(prev.getDate() - 1);
      if (d.toISOString().split("T")[0] === prev.toISOString().split("T")[0]) {
        streak++;
      } else {
        break;
      }
    }
    current = d;
  }

  return streak;
}

export function generateId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ── Calendar overlap helpers ───────────────────────────────────────────────────

export function eventsOverlap(
  a: { start: string; end: string },
  b: { start: string; end: string }
): boolean {
  return (
    new Date(a.start).getTime() < new Date(b.end).getTime() &&
    new Date(b.start).getTime() < new Date(a.end).getTime()
  );
}

/** Trim an event's end so it doesn't overlap the first subsequent conflicting event. */
export function trimEventToFit(
  event: { start: string; end: string },
  others: Array<{ start: string; end: string }>
): { start: string; end: string } {
  const eventStartMs = new Date(event.start).getTime();
  const first = others
    .filter(
      (o) =>
        new Date(o.start).getTime() > eventStartMs && eventsOverlap(event, o)
    )
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())[0];
  if (!first) return event;
  return { start: event.start, end: first.start };
}

const MIN_SLOT_MS = 5 * 60 * 1000; // 5 minutes minimum useful slot

/**
 * Find the next free time slot in a day.
 * Returns a { start, end } with duration = min(durationMs, available gap).
 * Returns null if no gap >= 5 min exists before end of day.
 */
export function findFreeSlot(
  events: CalendarEvent[],
  dayStr: string,
  durationMs = 30 * 60 * 1000
): { start: string; end: string } | null {
  const dayStart = new Date(`${dayStr}T08:00:00`);
  const dayEnd = new Date(`${dayStr}T22:00:00`);
  const now = new Date();
  const cursor0 = now > dayStart ? now : dayStart;
  if (cursor0 >= dayEnd) return null;

  const sorted = [...events]
    .filter((e) => new Date(e.end).getTime() > cursor0.getTime())
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  let cursor = cursor0;

  for (const ev of sorted) {
    const evStart = new Date(ev.start);
    const gapMs = evStart.getTime() - cursor.getTime();
    if (gapMs >= MIN_SLOT_MS) {
      const slotEnd = new Date(cursor.getTime() + Math.min(durationMs, gapMs));
      if (slotEnd <= dayEnd) return { start: cursor.toISOString(), end: slotEnd.toISOString() };
    }
    const evEnd = new Date(ev.end);
    if (evEnd > cursor) cursor = evEnd;
  }

  // Gap after last event
  const remaining = dayEnd.getTime() - cursor.getTime();
  if (remaining >= MIN_SLOT_MS) {
    return {
      start: cursor.toISOString(),
      end: new Date(cursor.getTime() + Math.min(durationMs, remaining)).toISOString(),
    };
  }

  return null;
}

// Timeline helpers
export const TIMELINE_START_HOUR = 6; // 6am
export const TIMELINE_END_HOUR = 23; // 11pm
export const TIMELINE_MINUTES = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60;

export function timeToPercent(iso: string): number {
  const m = minutesSinceMidnight(iso);
  const start = TIMELINE_START_HOUR * 60;
  const pct = ((m - start) / TIMELINE_MINUTES) * 100;
  return Math.max(0, Math.min(100, pct));
}
