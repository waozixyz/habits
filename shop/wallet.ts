import { dayBoundary, dayRuns, type Run } from "../data/day-runs";
import type { Records, HabitRecord, DayRecord, ChangeRecord } from "../data/records";
import { difficultyHalfCoins } from "../habit/coins";
import { validScheduleDate } from "../habit/schedules";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { localDate } from "ziran/time/time";

export function signedInteger(text: string): number {
  const negative = text.charAt(0) === "-";
  let value = 0;
  for (let i = negative ? 1 : 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      break;
    }
    value = value * 10 + digit;
  }
  return negative ? -value : value;
}

// Original history records use an 18-digit signed prefix, then an int32 cast.
// Missing digits leave the current historical rate or difficulty unchanged.
function historicalInteger(text: string, current: number): number {
  const negative = text.charAt(0) === "-";
  const start = negative ? 1 : 0;
  let at = start,
    value = 0;
  while (at < text.length) {
    const digit = text.charCodeAt(at) - 48;
    if (digit < 0 || digit > 9) {
      break;
    }
    if (at - start >= 18) {
      return current;
    }
    // Reduce each step so an 18-digit prefix never loses precision in a number.
    value = (value * 10 + digit) | 0;
    at++;
  }
  if (at === start) {
    return current;
  }
  return negative ? -value | 0 : value;
}

export function earned(
  habit: HabitRecord,
  day: DayRecord,
  changes: ChangeRecord[]
): number {
  if (habit.coins_from <= 0) {
    return 0;
  }
  const date = day.local_date;
  if (date < habit.coins_from) {
    const recorded = localDate(day.updated_at);
    if (
      recorded < habit.coins_from ||
      recorded < date ||
      dayOrdinal(recorded) - 6 > dayOrdinal(date)
    ) {
      return 0;
    }
  }
  let level = habit.difficulty,
    custom = habit.custom_coins,
    halves = habit.coin_halves,
    rateAt = 0,
    difficultyAt = 0;
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i];
    if (
      change.habit_id !== habit.id ||
      change.deleted_at !== 0 ||
      localDate(change.changed_at) <= date
    ) {
      continue;
    }
    if (change.kind === 20 && (rateAt === 0 || change.changed_at < rateAt)) {
      rateAt = change.changed_at;
      custom = change.old_value.length > 2 && change.old_value.charAt(0) === "1";
      if (custom) {
        halves = historicalInteger(change.old_value.slice(2), halves);
      }
    } else if (
      change.kind === 19 &&
      (difficultyAt === 0 || change.changed_at < difficultyAt)
    ) {
      difficultyAt = change.changed_at;
      level = historicalInteger(change.old_value, level);
    }
  }
  if (!custom) {
    halves = difficultyHalfCoins(level);
  }
  let count = Math.max(day.count, day.session_count);
  if (
    day.completed &&
    count === 0 &&
    !(habit.counter_enabled && habit.counter_target === 0)
  ) {
    count = 1;
  }
  if (!habit.counter_enabled && !custom) {
    count = count > 0 || day.completed ? 1 : 0;
  }
  return halves * count;
}

// A check-in can be credited at most six dates before coins were enabled.
function firstEarningDate(start: number) {
  return validScheduleDate(start) ? calendarDate(dayOrdinal(start) - 6) : undefined;
}

export function earningRange(days: DayRecord[], run: Run, habit: HabitRecord) {
  const cutoff = firstEarningDate(habit.coins_from);
  let start = run.start, end = run.end;
  if (cutoff !== undefined) {
    if (run.ascending) start = dayBoundary(days, run, cutoff);
    else end = dayBoundary(days, run, cutoff - 1);
  }
  return { start, end };
}

export function balanceOf(records: Records): number {
  const owners: Record<string, HabitRecord> = {},
    histories: Record<string, ChangeRecord[]> = {},
    none: ChangeRecord[] = [];
  for (let i = 0; i < records.habits.length; i++) {
    const habit = records.habits[i];
    if (habit.deleted_at === 0 && owners[habit.id] === undefined) {
      owners[habit.id] = habit;
    }
  }
  for (let i = 0; i < records.changes.length; i++) {
    const change = records.changes[i],
      held = histories[change.habit_id];
    if (held === undefined) {
      histories[change.habit_id] = [change];
    } else {
      held.push(change);
    }
  }
  let halves = 0;
  const ranges = dayRuns(records.days);
  if (ranges) {
    // Only valid dates can use the six-day cutoff. Keep the original file
    // order for qualifying rows, including repeated dates and habit IDs.
    for (const run of ranges.ordered) {
      const habit = owners[records.days[run.start].habit_id];
      if (!habit || habit.coins_from <= 0) continue;
      const changes = histories[habit.id] ?? none;
      const { start, end } = earningRange(records.days, run, habit);
      for (let i = start; i < end; i++) halves += earned(habit, records.days[i], changes);
    }
  } else {
    // Backdated check-ins may earn coins for at most six earlier days. Avoid
    // converting each older timestamp to local time during a cold balance read.
    const earliest: Record<string, number> = {};
    for (const id of Object.keys(owners)) {
      const cutoff = firstEarningDate(owners[id].coins_from);
      if (cutoff !== undefined) earliest[id] = cutoff;
    }
    const calendar: Record<string, boolean> = {};
    for (let i = 0; i < records.days.length; i++) {
      const day = records.days[i],
        habit = owners[day.habit_id];
      if (habit !== undefined) {
        const cutoff = earliest[habit.id];
        if (cutoff !== undefined && day.local_date < cutoff) {
          const date = String(day.local_date);
          if (calendar[date] === undefined) calendar[date] = validScheduleDate(day.local_date);
          if (calendar[date]) continue;
        }
        const changes = histories[habit.id];
        halves += earned(habit, day, changes === undefined ? none : changes);
      }
    }
  }
  for (let i = 0; i < records.wallet.length; i++) {
    const row = records.wallet[i];
    if (row.deleted_at === 0) {
      halves += (row.kind === 1 ? -2 : 2) * row.coins;
    }
  }
  for (let i = 0; i < records.settings.length; i++) {
    if (records.settings[i].key === "habit_prototype_coin_offset") {
      halves += signedInteger(records.settings[i].value);
    }
  }
  return halves;
}
