import * as Records from "habits_records";

export const HABIT_HOURS = 24n;
export interface HabitHourlyActivity extends NativeZeroInitialized {
    counts: NativeArray<s32, 24n>;
    total: s32;
    highest: s32;
}
export function AddHour(activity: NativeRef<HabitHourlyActivity>, minute: s32): void {
    if (minute < 1n || minute > 1440n) {
        return;
    }
    let hour: s32 = (minute - 1n) / 60n;
    nativeSet(activity.counts, hour, nativeAt(activity.counts, hour) + 1n);
    if (nativeAt(activity.counts, hour) > activity.highest) {
        activity.highest = nativeAt(activity.counts, hour);
    }
    activity.total += 1n;
}
export function CollectHabitHours(activity: NativeRef<HabitHourlyActivity>, records_input: NativeInput<Records.HabitsRecords>, habit_id: string, first_date: s32, last_date: s32): void {
    let records = nativeInit<Records.HabitsRecords>(records_input);
    for (const day of records.days) {
        if (day.habit_id === habit_id && day.completed && day.local_date >= first_date && day.local_date <= last_date) {
            AddHour(activity, day.completion_minute);
        }
    }
    for (const entry of records.entries) {
        if (entry.habit_id === habit_id && entry.deleted_at === 0n && entry.ended_at > 0n && entry.local_date >= first_date && entry.local_date <= last_date) {
            AddHour(activity, entry.start_minute);
        }
    }
}
