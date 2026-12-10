import type { HabitRecord, DayRecord } from "../data/records";
import { dayComplete } from "./completion";

export function dayView(
  habit: HabitRecord | undefined,
  row: DayRecord | undefined,
  linked = 0
): { count: number; floor: number; complete: boolean } {
  const floor = Math.max(linked, row ? row.session_count : 0),
    recorded = !!row && row.completed;
  const avoidance = !!habit && habit.counter_enabled && habit.counter_target === 0;
  const savedCount = row ? row.count : 0;
  const count = Math.max(
    recorded && savedCount === 0 && !avoidance ? 1 : savedCount,
    floor
  );
  return {
    count,
    floor,
    complete:
      !!habit &&
      dayComplete(
        count,
        floor,
        recorded || floor > 0 ? 1 : 0,
        habit.counter_enabled ? habit.counter_target : -1
      )
  };
}
