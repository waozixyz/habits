import type { Foreign, ProgramExport } from "ziran:contracts";
import { nativePtrAt, nativePtrCast, nativeZero, typeInfo } from "ziran:contracts";
import { Habit, HABIT_WEEKLY_MAX_DAYS, HabitDay } from "habit_model_types";
import { HabitDayComplete } from "habit_calendar";

export declare const realloc: Foreign<(ptr: NativePtr<void>, size: usize) => NativePtr<void>, "c", "realloc">;
export declare const free: Foreign<(ptr: NativePtr<void>) => void, "c", "free">;
export function HabitCompletedFor(habit: NativeNullableRef<Habit>, day_index: s32): boolean {
    if ((habit === null || habit!.days === null) || habit!.day_count <= 0n) {
        return false;
    }
    let count: s32 = habit.day_count;
    if (count > habit.day_capacity) {
        count = habit.day_capacity;
    }
    if (count > HABIT_WEEKLY_MAX_DAYS) {
        count = HABIT_WEEKLY_MAX_DAYS;
    }
    let index: s32 = 0n;
    while (index < count) {
        let day: HabitDay = nativePtrAt(habit.days!, index);
        if (day.day_index === day_index) {
            return HabitDayComplete(day, habit.counter_enabled !== 0n, habit.counter_target);
        }
        index += 1n;
    }
    return false;
}
export declare const HabitCompletedForExport: ProgramExport<typeof HabitCompletedFor, "HabitCompletedFor">;
export function HabitDayCount(habit: NativeNullableRef<Habit>, day_index: s32): s32 {
    if ((habit === null || habit!.days === null) || habit!.day_count <= 0n) {
        return 0n;
    }
    let count: s32 = habit.day_count;
    if (count > habit.day_capacity) {
        count = habit.day_capacity;
    }
    if (count > HABIT_WEEKLY_MAX_DAYS) {
        count = HABIT_WEEKLY_MAX_DAYS;
    }
    let index: s32 = 0n;
    while (index < count) {
        let day: HabitDay = nativePtrAt(habit.days!, index);
        if (day.day_index === day_index) {
            if (day.count > 0n) {
                return day.count;
            }
            if (day.completed !== 0n && !(habit.counter_enabled !== 0n && habit.counter_target === 0n)) {
                return 1n;
            }
            return 0n;
        }
        index += 1n;
    }
    return 0n;
}
export declare const HabitDayCountExport: ProgramExport<typeof HabitDayCount, "HabitDayCount">;
export function habit_reserve_days(habit: NativeNullableRef<Habit>, capacity: s32): s32 {
    let days: NativePtr<HabitDay> = nativeZero<NativePtr<HabitDay>>();
    let new_capacity: s32 = 0n;
    if (habit === null) {
        return 0n;
    }
    if (capacity <= habit.day_capacity) {
        return 1n;
    }
    new_capacity = habit.day_capacity > 0n ? habit.day_capacity : 16n;
    while (new_capacity < capacity) {
        if (new_capacity > 1073741823n / 2n) {
            return 0n;
        }
        new_capacity *= 2n;
    }
    days = nativePtrCast<HabitDay>(realloc(nativePtrCast<void>(habit.days), usize(new_capacity) * usize(typeInfo<HabitDay>().size)));
    if (days === null) {
        return 0n;
    }
    let zero_index: s32 = habit.day_capacity;
    while (zero_index < new_capacity) {
        nativePtrAt(days, zero_index).day_index = 0n;
        nativePtrAt(days, zero_index).count = 0n;
        nativePtrAt(days, zero_index).completed = 0n;
        nativePtrAt(days, zero_index).session_count = 0n;
        zero_index += 1n;
    }
    habit.days = days;
    habit.day_capacity = new_capacity;
    return 1n;
}
