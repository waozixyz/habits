import type { HabitRecord, DayRecord } from "./records";
import { now, today } from "../../../../modules/time/time";

export function newHabit(id: string, name: string, order: number): HabitRecord {
  return {
    id,
    name,
    description: "",
    color_r: 99,
    color_g: 196,
    color_b: 165,
    sort_order: order,
    sync_mode: 0,
    sync_activity: 0,
    counter_enabled: false,
    counter_target: 1,
    weekdays: 127,
    reminder_hour: -1,
    deactivated: false,
    icon: 1,
    difficulty: 0,
    custom_coins: false,
    coin_halves: 2,
    coins_from: today(),
    schedules: [],
    questions: [],
    span: false,
    span_goal: { kind: 7, low: 0, high: 0 },
    updated_at: now(),
    deleted_at: 0
  };
}

export function emptyDay(id: string, date: number): DayRecord {
  return {
    habit_id: id,
    local_date: date,
    completed: false,
    count: 0,
    session_count: 0,
    updated_at: 0,
    completion_minute: 0
  };
}
