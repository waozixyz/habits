import { nativePtrCast } from "ziran:contracts";
import { Habit, HabitDay, HABIT_SCHEDULE_OFF } from "habit_model_types";
import { HabitScheduleMatches, HabitScheduleFor } from "habit_schedule";

export function habit_counting_enabled(habit: NativeNullableRef<Habit>): s32 {
    if (habit !== null && habit!.counter_enabled !== 0n) {
        return 1n;
    }
    return 0n;
}
export function habit_counter_target(habit: NativeNullableRef<Habit>): s32 {
    if (habit === null || habit!.counter_target < 0n) {
        return 1n;
    }
    return habit.counter_target;
}
export function HabitDayComplete(day_input: NativeInput<HabitDay>, counter_enabled: boolean, counter_target: s32): boolean {
    let day = nativeInit<HabitDay>(day_input);
    if (counter_enabled) {
        if (counter_target === 0n) {
            return day.completed !== 0n && day.count === 0n && day.session_count === 0n;
        }
        let count: s32 = day.count;
        if (count <= 0n && day.completed !== 0n) {
            count = 1n;
        }
        let target: s32 = counter_target > 0n ? counter_target : 1n;
        return count >= target;
    }
    return day.completed !== 0n || day.count > 0n;
}
export function HabitCompletedOnDay(days: NativeSlice<HabitDay>, day_index: s32, counter_enabled: boolean, counter_target: s32): boolean {
    let index: s32 = 0n;
    while (index < s32(days.count)) {
        let day: HabitDay = nativeAt(days, index);
        if (day.day_index === day_index) {
            return HabitDayComplete(day, counter_enabled, counter_target);
        }
        index += 1n;
    }
    return false;
}
export function habit_leap_year(year: s32): boolean {
    return year % 4n === 0n && (year % 100n !== 0n || year % 400n === 0n);
}
export function habit_days_in_month(year: s32, month: s32): s32 {
    if (month === 2n) {
        return habit_leap_year(year) ? 29n : 28n;
    }
    if (((month === 4n || month === 6n) || month === 9n) || month === 11n) {
        return 30n;
    }
    if (month >= 1n && month <= 12n) {
        return 31n;
    }
    return 0n;
}
export function habit_weekday_bit(day_index: s32): s32 {
    let year: s32 = day_index / 10000n;
    let month: s32 = day_index / 100n % 100n;
    let day: s32 = day_index % 100n;
    if (((year < 1n || year > 9999n) || day < 1n) || day > habit_days_in_month(year, month)) {
        return -1n;
    }
    let offsets: NativeArray<s32, 12n> = [0n, 3n, 2n, 5n, 0n, 3n, 5n, 1n, 4n, 6n, 2n, 4n];
    if (month < 3n) {
        year -= 1n;
    }
    let sunday: s32 = (year + year / 4n - year / 100n + year / 400n + nativeAt(offsets, month - 1n) + day) % 7n;
    return (sunday + 6n) % 7n;
}
export function habit_scheduled_day(habit: NativeNullableRef<Habit>, day_index: s32): s32 {
    if (habit !== null && habit!.deactivated !== 0n) {
        return 0n;
    }
    if (habit !== null && habit!.schedule_count > 0n) {
        let planned: boolean = HabitScheduleMatches(HabitScheduleFor(nativePtrCast<Habit>(habit), day_index), day_index);
        return planned ? 1n : 0n;
    }
    if (habit !== null && (habit!.weekdays & HABIT_SCHEDULE_OFF) !== 0n) {
        return 0n;
    }
    if (habit === null || habit!.weekdays === 0n) {
        return 1n;
    }
    let weekday: s32 = habit_weekday_bit(day_index);
    if (weekday < 0n) {
        return 0n;
    }
    if ((habit.weekdays & 1n << weekday) !== 0n) {
        return 1n;
    }
    return 0n;
}
