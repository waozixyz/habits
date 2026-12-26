import type {
  ChangeRecord,
  HabitRecord,
  DayRecord,
  Records,
  Links
} from "../data/records";
import { dayRuns, type DayRuns } from "../data/day-runs";
import type { DayDelta } from "../data/merge";
import { awardDays, dayEdit, daySequence } from "../data/merge";
import { dayOrdinal, weekday } from "ziran/time/calendar";
import { scheduled, validScheduleDate, fromWeekdays } from "./schedules";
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

// An award poll runs on the UI thread. Keep only the totals needed to undo
// one day's contribution, never another index of all the history rows.
export function createHabitMetrics() {
  let previous: Records | undefined, previousLinks: Links | undefined;
  let sequence: DayDelta[] | undefined;
  let consumed = 0;
  let dates: Record<string, number> = {}, matched: Record<string, number> = {};
  let changes: Record<string, ChangeRecord[]> = {}, live: Record<string, HabitRecord> = {};
  let created = 0, completed = 0, counters = 0, spans = 0, answers = 0, distinct = 0;

  function account(habit: HabitRecord, date: string, row: DayRecord | undefined,
                   sessions: number, delta: number) {
    const key = "$" + habit.id;
    const target = dayTarget(habit, row, changes[key] ?? []);
    const floor = Math.max(row?.session_count ?? 0, sessions);
    if (target === undefined || !dayComplete(
      Math.max(row?.count ?? 0, floor), floor, row?.completed || floor > 0 ? 1 : 0, target
    )) return;
    completed += delta;
    const before = dates[date] ?? 0;
    dates[date] = before + delta;
    if (!before) distinct++;
    if (!dates[date]) distinct--;
    if (target >= 0) counters += delta;
    if (scheduled(habit, Number(date))) matched[key] += delta;
  }

  function applyDay(linked: Links, before: DayRecord | undefined, row: DayRecord) {
    const habit = live["$" + row.habit_id];
    if (!habit) return;
    const date = String(row.local_date);
    const sessions = sessionCounts(linked, habit)[date] ?? 0;
    // A linked session may have earned this date before the first manual tick.
    if (before || sessions) account(habit, date, before, sessions, -1);
    account(habit, date, row, sessions, 1);
  }

  function weeklyTotals(index: DayRuns, linked: Links) {
    const { weeks, totals } = index;
    if (!weeks || !totals || linked.days.length) return false;
    // The global date counts are exact only if every saved range contributes
    // once, with no deleted owners, duplicate dates or historical targets.
    const owners = index.owners ?? index.ordered.map(run => index.days[run.start].habit_id);
    const seen: Record<string, boolean> = {};
    for (const id of owners) {
      const key = "$" + id;
      const habit = live[key];
      if (!habit || seen[key] || habit.counter_enabled || habit.schedules.length || changes[key]) return false;
      seen[key] = true;
    }
    for (let i = 0; i < owners.length; i++) {
      const key = "$" + owners[i];
      const mask = fromWeekdays(live[key].weekdays).weekdays;
      let hits = 0;
      for (let j = 0; j < 7; j++) {
        if (mask & (1 << j)) hits += weeks[i * 7 + j];
      }
      matched[key] = hits;
    }
    for (let i = 0; i < totals.length; i += 2) {
      dates[String(totals[i])] = totals[i + 1];
      completed += totals[i + 1];
      distinct++;
    }
    for (const edit of index.edits ?? []) applyDay(linked, edit.previous, edit.row);
    return true;
  }

  function rebuild(records: Records, linked: Links) {
    dates = {};
    matched = {};
    changes = {};
    live = {};
    created = completed = counters = spans = answers = distinct = 0;
    // Repeated weekly schedules share the same small set of calendar days.
    // Resolve the weekday once per distinct date during this recount.
    const weekdays: Record<string, number> = {};
    const index = dayRuns(records.days);
    const byHabit = index ? undefined : awardDays(records.days);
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
    for (const habit of records.habits) {
      const key = "$" + habit.id;
      if (habit.deleted_at !== 0 || live[key]) {
        continue;
      }
      live[key] = habit;
      if (!starterIds.includes(habit.id)) {
        created++;
      }
      matched[key] = 0;
    }
    const summarized = index && weeklyTotals(index, linked);
    for (const key of summarized ? [] : Object.keys(live)) {
      const habit = live[key];
      const runs = index?.byHabit[key];
      const counts = sessionCounts(linked, habit);
      const linkedDates = Object.keys(counts);
      const weekly = !habit.counter_enabled && !changes[key] && !habit.schedules.length && !linkedDates.length;
      // One strictly monotone range has no duplicate dates. Read it in place
      // and leave the overview's sparse edit index intact. Across ranges the
      // last row wins for awards, unlike the overview's first-row lookup.
      const direct = weekly && runs?.length === 1 ? runs[0] : undefined;
      const saved: Record<string, DayRecord> = byHabit?.[key] ?? {};
      if (runs && !direct) {
        for (const run of runs) {
          for (let i = run.start; i < run.end; i++) {
            const row = records.days[i];
            saved[String(row.local_date)] = row;
          }
        }
      }
      const days = Object.keys(saved);
      if (weekly) {
        const mask = fromWeekdays(habit.weekdays).weekdays;
        let hits = 0;
        const end = direct ? direct.end : days.length;
        for (let i = direct ? direct.start : 0; i < end; i++) {
          const row = direct ? records.days[i] : saved[days[i]];
          if (!row.completed && row.count <= 0 && row.session_count <= 0) continue;
          const date = direct ? String(row.local_date) : days[i];
          completed++;
          const before = dates[date] ?? 0;
          if (!before) distinct++;
          dates[date] = before + 1;
          let bit = weekdays[date];
          if (bit === undefined) {
            bit = validScheduleDate(row.local_date) ? 1 << weekday(dayOrdinal(row.local_date)) : 0;
            weekdays[date] = bit;
          }
          if (bit & mask) hits++;
        }
        matched[key] = hits;
        continue;
      }
      for (const date of linkedDates) {
        if (!saved[date]) {
          days.push(date);
        }
      }
      for (const date of days) account(habit, date, saved[date], counts[date] ?? 0, 1);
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
  }

  return (records: Records, linked: Links): Record<string, number> => {
    const edit = dayEdit(records.days);
    const current = daySequence(records.days);
    // A new target catalog or award revision with no linked sessions cannot
    // change a single day's contribution. A real session change still can.
    const sameSessions = previousLinks === linked ||
      (previousLinks?.days.length === 0 && linked.days.length === 0);
    const contiguous = current === sequence && consumed < current.length;
    if (previous && sameSessions && previous.habits === records.habits &&
        previous.entries === records.entries && previous.changes === records.changes &&
        (previous.days === records.days || edit?.before === previous.days || contiguous)) {
      if (edit && previous.days !== records.days) {
        if (contiguous) {
          for (let i = consumed; i < current.length; i++) {
            applyDay(linked, current[i].previous, current[i].row);
          }
        } else {
          applyDay(linked, edit.previous, edit.row);
        }
      }
    } else {
      rebuild(records, linked);
    }
    sequence = current;
    consumed = current.length;
    previous = records;
    previousLinks = linked;
    let best = 0;
    for (const key of Object.keys(matched)) best = Math.max(best, matched[key]);
    return {
      "habit.created.count": created,
      "habit.completed.count": completed,
      "habit.completed.days": distinct,
      "habit.scheduled.max_days": best,
      "habit.counter.count": counters,
      "habit.answer.count": answers,
      "habit.span.count": spans
    };
  };
}
