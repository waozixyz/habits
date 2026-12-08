import { model } from "../data/client";
import { findHabit, count, complete } from "../habit/selectors";
import { scheduled } from "../habit/schedules";

export function historyDay(
  id: string,
  date: number
): {
  planned: boolean;
  complete: boolean;
  count: number;
  running: boolean;
  enabled: boolean;
} {
  const habit = findHabit(id),
    amount = count(id, date),
    done = complete(id, date);
  let running = false;
  if (habit && habit.span) {
    for (let i = 0; i < model.value.entries.length; i++) {
      const entry = model.value.entries[i];
      if (
        entry.habit_id === id &&
        entry.local_date === date &&
        entry.deleted_at === 0 &&
        entry.ended_at === 0
      ) {
        running = true;
      }
    }
  }
  const planned = !!habit && scheduled(habit, date);
  return {
    planned,
    complete: done,
    count: amount,
    running,
    enabled: planned || done || amount > 0 || running
  };
}
