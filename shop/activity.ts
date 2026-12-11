import type { Records } from "../data/records";
import { localDate } from "ziran/time/time";
import { earned } from "./wallet";
import { rewardIcon } from "./validation";
import { shownIcon } from "../habit/icon";

export interface Activity {
  id: string;
  name: string;
  icon: number;
  halves: number;
  date: number;
  at: number;
}

export const activityPageSize = 10;

function add(rows: Activity[], row: Activity, limit: number) {
  let at = rows.length;
  if (at === limit) {
    if (rows[at - 1].at >= row.at) {
      return;
    }
    at--;
  } else {
    rows.push(row);
  }
  while (at > 0 && rows[at - 1].at < row.at) {
    rows[at] = rows[at - 1];
    at--;
  }
  rows[at] = row;
}

export function recentActivity(records: Records, limit = activityPageSize): Activity[] {
  const rows: Activity[] = [];
  for (let i = 0; i < records.wallet.length; i++) {
    const row = records.wallet[i];
    if (row.deleted_at !== 0 || row.kind === 2) {
      continue;
    }
    let icon = 38;
    for (let j = 0; j < records.rewards.length; j++) {
      if (records.rewards[j].id === row.reward_id) {
        icon = rewardIcon(records.rewards[j].icon);
        break;
      }
    }
    add(
      rows,
      {
        id: row.id,
        name: row.name,
        icon,
        halves: (row.kind === 1 ? -2 : 2) * row.coins,
        date: row.local_date || localDate(row.at),
        at: row.at
      },
      limit
    );
  }
  for (let i = 0; i < records.days.length; i++) {
    const day = records.days[i];
    for (let j = 0; j < records.habits.length; j++) {
      const habit = records.habits[j];
      if (habit.id !== day.habit_id || habit.deleted_at !== 0) {
        continue;
      }
      const halves = earned(habit, day, records.changes);
      if (halves !== 0) {
        add(
          rows,
          {
            id: `habit:${habit.id}:${day.local_date}`,
            name: habit.name,
            icon: shownIcon(habit.icon, habit.sync_activity),
            halves,
            date: day.local_date,
            at: day.updated_at
          },
          limit
        );
      }
      break;
    }
  }
  return rows;
}
