import { historyRuns } from "../data/merge";
import { habitDays } from "../data/day-runs";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import type { DayRecord, HabitRecord, Links, Records } from "../data/records";
import { dayView } from "../habit/day-view";
import { containsTarget, targetFor } from "../links/targets";

// Bounds come from saved activity, never the schedule or a generated empty day.
// Ordinals keep gaps continuous across months, years and leap days.
export function chronologicalCompletions(
  records: Records,
  links: Links,
  habit: HabitRecord,
  today: number
): { first: number; done: boolean[] } {
  let first = -1;
  let last = -1;
  const days: Record<string, DayRecord> = {};
  const sessions: Record<string, number> = {};
  function include(date: number) {
    if (date < 19700101 || date > today) return;
    const ordinal = dayOrdinal(date);
    if (calendarDate(ordinal) !== date) return;
    if (first < 0 || ordinal < first) first = ordinal;
    if (last < ordinal) last = ordinal;
  }
  const index = historyRuns(records.days);
  const source = index ? habitDays(index, habit.id) : records.days;
  for (const day of source) {
    if (day.habit_id === habit.id && !day.deleted_at) {
      days[String(day.local_date)] = day;
      if (day.completed || day.count > 0 || day.session_count > 0) {
        include(day.local_date);
      }
    }
  }
  for (let i = 0; i < records.entries.length; i++) {
    const entry = records.entries[i];
    if (
      entry.habit_id === habit.id &&
      entry.deleted_at === 0 &&
      (entry.started_at > 0 || entry.ended_at > 0 || entry.answers.length > 0)
    ) {
      include(entry.local_date);
    }
  }
  for (let i = 0; i < links.days.length; i++) {
    const day = links.days[i];
    const target = targetFor(links, day);
    if (
      !day.deleted_at &&
      target !== undefined &&
      containsTarget(habit, target)
    ) {
      include(day.local_date);
      const key = String(day.local_date);
      sessions[key] = (sessions[key] ?? 0) + 1;
    }
  }
  const done: boolean[] = [];
  if (first < 0) return { first: 0, done };
  for (let ordinal = first; ordinal <= last; ordinal++) {
    const key = String(calendarDate(ordinal));
    done.push(dayView(habit, days[key], sessions[key] ?? 0).complete);
  }
  return { first, done };
}
