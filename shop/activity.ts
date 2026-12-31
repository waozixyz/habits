import { historyRuns } from "../data/merge";
import type { HabitRecord, Records, DayRecord } from "../data/records";
import { localDate } from "ziran/time/time";
import { earned, earningRange } from "./wallet";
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

export const activityPageSize = 5;

function add(rows: Activity[], row: Activity, limit: number) {
  let at = rows.length;
  if (at === limit) {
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
  const canInclude = (at: number) => rows.length < limit || rows[limit - 1].at < at;
  for (let i = 0; i < records.wallet.length; i++) {
    const row = records.wallet[i];
    if (row.deleted_at !== 0 || row.kind === 2 || !canInclude(row.at)) {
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
  // As in balanceOf, use the first undeleted record for each ID.
  const owners = new Map<string, HabitRecord>();
  for (const habit of records.habits) {
    if (habit.deleted_at === 0 && !owners.has(habit.id)) owners.set(habit.id, habit);
  }
  function include(day: DayRecord, habit: HabitRecord) {
    if (!canInclude(day.updated_at)) return;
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
  }
  const index = historyRuns(records.days);
  if (index) {
    // Iterate in file order to preserve ties across different habits.
    for (const run of index.ordered) {
      const habit = owners.get(records.days[run.start].habit_id);
      if (!habit || habit.coins_from <= 0) continue;
      const { start, end } = earningRange(records.days, run, habit);
      for (let i = start; i < end; i++) include(records.days[i], habit);
    }
  } else {
    for (const day of records.days) {
      const habit = owners.get(day.habit_id);
      if (habit) include(day, habit);
    }
  }
  return rows;
}
