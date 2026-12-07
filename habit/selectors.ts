import { model } from "../data/client";
import { emptyDay } from "../data/defaults";
import { state } from "../state";
import type { HabitRecord, DayRecord } from "../data/records";
import { dayComplete } from "./completion";
import { calendarDate, dayOrdinal } from "../../../modules/time/calendar";
import { today } from "../../../modules/time/time";

export function habits(): HabitRecord[] {
  const rows: HabitRecord[] = [];
  for (let i = 0; i < model.value.habits.length; i++) {
    const row = model.value.habits[i];
    if (row.deleted_at !== 0) continue;
    let at = rows.length;rows.push(row);
    while (at > 0 && rows[at-1].sort_order > row.sort_order) { rows[at] = rows[at-1];at--; }
    rows[at] = row;
  }
  return rows;
}
export function findHabit(id:string): HabitRecord | undefined {
  for (let i = 0; i < model.value.habits.length; i++) if (model.value.habits[i].id === id && model.value.habits[i].deleted_at === 0) return model.value.habits[i];
  return undefined;
}
export function selected(): HabitRecord { return findHabit(state.openId.value)!; }
export function day(id:string,date:number): DayRecord {
  for (let i = 0; i < model.value.days.length; i++) {
    const row = model.value.days[i];if (row.habit_id === id && row.local_date === date) return row;
  }
  return emptyDay(id,date);
}
export function count(id:string,date:number): number {
  const row = day(id,date), habit = findHabit(id);
  return Math.max(row.count,row.session_count,row.completed && !(habit && habit.counter_enabled && habit.counter_target === 0) ? 1 : 0);
}
export function complete(id:string,date:number): boolean {
  const row = day(id,date), habit = findHabit(id);
  return !!habit && dayComplete(count(id,date),row.session_count,row.completed ? 1 : 0,habit.counter_enabled ? habit.counter_target : -1);
}
export function ago(offset:number): number { return calendarDate(dayOrdinal(today())-offset); }
export function total30(id:string): number {
  let total = 0;for (let i = 0; i < 30; i++) total += count(id,ago(i));return total;
}
