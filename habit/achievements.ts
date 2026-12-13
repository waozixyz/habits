import type {
  ChangeRecord,
  HabitRecord,
  DayRecord,
  Records,
  Links
} from "../data/records";
import { scheduled } from "./schedules";
import { sessionCounts } from "../links/counts";
import { dayComplete } from "./completion";

const starterIds = ["meditation", "yoga", "exercise", "mind", "fitness"];

// A later target change must not retroactively turn a completed day into a miss.
function dayTarget(
  habit: HabitRecord,
  row: DayRecord | undefined,
  changes: ChangeRecord[]
) {
  let next: ChangeRecord | undefined;
  if (row !== undefined) {
    for (const change of changes) {
      if (
        change.changed_at > row.updated_at &&
        (!next || change.changed_at < next.changed_at)
      ) {
        next = change;
      }
    }
  }
  if (!next || next.old_value === "") {
    return habit.counter_enabled ? habit.counter_target : -1;
  }
  const value = next.old_value;
  if (value === "check" || value === "span") {
    return -1;
  }
  if (!value.startsWith("count:") || value.length <= 6) {
    return undefined;
  }
  let target = 0;
  for (let i = 6; i < value.length; i++) {
    const digit = value.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9 || target > 1000000) {
      return undefined;
    }
    target = target * 10 + digit;
  }
  return target;
}

export function habitMetrics(records: Records, linked: Links): Record<string, number> {
  const byHabit: Record<string, Record<string, DayRecord>> = {};
  const changes: Record<string, ChangeRecord[]> = {};
  const dates: Record<string, boolean> = {};
  let created = 0,
    completed = 0,
    counters = 0,
    best = 0,
    spans = 0,
    answers = 0;
  for (const row of records.days) {
    const key = "$" + row.habit_id;
    if (!byHabit[key]) {
      byHabit[key] = {};
    }
    byHabit[key][String(row.local_date)] = row;
  }
  for (const row of records.changes) {
    if (row.kind !== 8 || row.deleted_at !== 0) {
      continue;
    }
    const key = "$" + row.habit_id;
    if (!changes[key]) {
      changes[key] = [];
    }
    changes[key].push(row);
  }
  const live: Record<string, boolean> = {};
  for (const habit of records.habits) {
    const key = "$" + habit.id;
    if (habit.deleted_at !== 0 || live[key]) {
      continue;
    }
    live[key] = true;
    if (!starterIds.includes(habit.id)) {
      created++;
    }
    const saved: Record<string, DayRecord> = byHabit[key] ?? {};
    const counts = sessionCounts(linked, habit);
    const days = Object.keys(saved);
    for (const date of Object.keys(counts)) {
      if (!saved[date]) {
        days.push(date);
      }
    }
    let matched = 0;
    for (const date of days) {
      const row = saved[date];
      const target = dayTarget(habit, row, changes[key] ?? []);
      const floor = Math.max(row?.session_count ?? 0, counts[date] ?? 0);
      if (
        target === undefined ||
        !dayComplete(
          Math.max(row?.count ?? 0, floor),
          floor,
          row?.completed || floor > 0 ? 1 : 0,
          target
        )
      ) {
        continue;
      }
      completed++;
      dates[date] = true;
      if (target >= 0) {
        counters++;
      }
      if (scheduled(habit, Number(date))) {
        matched++;
      }
    }
    best = Math.max(best, matched);
  }
  for (const entry of records.entries) {
    if (entry.deleted_at !== 0 || !live["$" + entry.habit_id]) {
      continue;
    }
    if (entry.started_at > 0 && entry.ended_at > entry.started_at) {
      spans++;
    }
    if (entry.answers.some((answer) => answer.value.trim() !== "")) {
      answers++;
    }
  }
  return {
    "habit.created.count": created,
    "habit.completed.count": completed,
    "habit.completed.days": Object.keys(dates).length,
    "habit.scheduled.max_days": best,
    "habit.counter.count": counters,
    "habit.answer.count": answers,
    "habit.span.count": spans
  };
}
