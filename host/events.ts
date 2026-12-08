import { earned } from "../shop/wallet";
import type { Records, EntityEvent } from "../data/records";

// Stable fact IDs let Entity replace a day's award, including an undo.
export function recordEvents(before: Records, patch: Records): EntityEvent[] {
  const result: EntityEvent[] = [];
  for (let i = 0; i < patch.days.length; i++) {
    const row = patch.days[i];
    for (let j = 0; j < before.habits.length; j++) {
      const habit = before.habits[j];
      if (habit.id !== row.habit_id) {
        continue;
      }
      let previous = 0;
      for (let k = 0; k < before.days.length; k++) {
        const day = before.days[k];
        if (day.habit_id === row.habit_id && day.local_date === row.local_date) {
          previous = earned(habit, day, before.changes);
          break;
        }
      }
      const next = earned(habit, row, before.changes);
      if (next !== previous && (next > 0 || previous > 0)) {
        result.push({
          id: `habit-day:${row.habit_id}:${row.local_date}`,
          kind: 1,
          habit_id: row.habit_id,
          reward_id: "",
          halves: Math.max(0, next),
          local_date: row.local_date,
          at: row.updated_at
        });
      }
      break;
    }
  }
  for (let i = 0; i < patch.wallet.length; i++) {
    const row = patch.wallet[i];
    if (row.deleted_at === 0 && (row.kind === 1 || row.kind === 3)) {
      result.push({
        id: row.id,
        kind: row.kind === 1 ? 2 : 1,
        habit_id: "",
        reward_id: row.reward_id,
        halves: row.coins * 2,
        local_date: row.local_date,
        at: row.at
      });
    }
  }
  return result;
}
