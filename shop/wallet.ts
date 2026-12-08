import type { Records, HabitRecord, DayRecord, ChangeRecord } from "../data/records";
import { difficultyHalfCoins } from "../habit/coins";
import { dayOrdinal } from "../../../../modules/time/calendar";
import { localDate } from "../../../../modules/time/time";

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
        halves = signedInteger(change.old_value.slice(2));
      }
    } else if (
      change.kind === 19 &&
      (difficultyAt === 0 || change.changed_at < difficultyAt)
    ) {
      difficultyAt = change.changed_at;
      level = signedInteger(change.old_value);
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

export function balanceOf(records: Records): number {
  let halves = 0;
  for (let i = 0; i < records.days.length; i++) {
    const day = records.days[i];
    for (let j = 0; j < records.habits.length; j++) {
      const habit = records.habits[j];
      if (habit.id === day.habit_id && habit.deleted_at === 0) {
        halves += earned(habit, day, records.changes);
        break;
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
