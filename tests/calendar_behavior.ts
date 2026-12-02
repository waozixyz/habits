import type { ProgramExport } from "ziran:contracts";
import { nativePtrCast, nativeZero } from "ziran:contracts";
import { HabitSchedule, HABIT_REPEAT_DAILY, HABIT_REPEAT_WEEKLY, HABIT_REPEAT_MONTHLY, HABIT_REPEAT_YEARLY, HABIT_REPEAT_FORMULA, HABIT_REPEAT_NONE, Habit, HabitDay, HABIT_SCHEDULE_OFF } from "habit_model_types";
import { habit_weekday_bit, habit_scheduled_day, habit_counting_enabled, habit_counter_target, HabitCompletedOnDay } from "habit_calendar";
import { HabitCompletedFor, HabitDayCount } from "habit_days";
import { HabitScheduleMatches, HabitScheduleSetFormula, HabitFormulaValid, HabitScheduleSet, HabitScheduleFromWeekdays, HabitScheduleWrite, HabitScheduleRead, HabitScheduleSame, HabitScheduleDescribe } from "habit_schedule";

export function CalendarAnswer(): s32 {
    if (habit_weekday_bit(20260105n) !== 0n) {
        return 1n;
    }
    if (habit_weekday_bit(20260925n) !== 4n) {
        return 2n;
    }
    if (habit_weekday_bit(20240229n) !== 3n) {
        return 3n;
    }
    if (habit_weekday_bit(20000229n) !== 1n) {
        return 4n;
    }
    if (habit_weekday_bit(21000229n) !== -1n) {
        return 5n;
    }
    if (habit_weekday_bit(20261301n) !== -1n) {
        return 6n;
    }
    return 42n;
}
export declare const CalendarAnswerExport: ProgramExport<typeof CalendarAnswer, "CalendarAnswer">;
export function Planned(rule: NativeRef<HabitSchedule>, day: s32): s32 {
    return HabitScheduleMatches(rule, day) ? 1n : 0n;
}
export function ScheduleAnswer(): s32 {
    let rule: HabitSchedule = nativeZero<HabitSchedule>();
    rule.repeat = HABIT_REPEAT_DAILY;
    rule.every = 2n;
    rule.start = 20261013n;
    if (((Planned(nativeRef(rule), 20261013n) !== 1n || Planned(nativeRef(rule), 20261014n) !== 0n) || Planned(nativeRef(rule), 20261015n) !== 1n) || Planned(nativeRef(rule), 20261011n) !== 0n) {
        return 101n;
    }
    rule = nativeZero<HabitSchedule>();
    rule.repeat = HABIT_REPEAT_WEEKLY;
    rule.every = 1n;
    rule.weekdays = 1n + 4n + 8n;
    if ((((Planned(nativeRef(rule), 20261012n) !== 1n || Planned(nativeRef(rule), 20261013n) !== 0n) || Planned(nativeRef(rule), 20261014n) !== 1n) || Planned(nativeRef(rule), 20261015n) !== 1n) || Planned(nativeRef(rule), 20261018n) !== 0n) {
        return 102n;
    }
    rule.every = 2n;
    rule.weekdays = 1n;
    rule.start = 20261012n;
    if ((Planned(nativeRef(rule), 20261012n) !== 1n || Planned(nativeRef(rule), 20261019n) !== 0n) || Planned(nativeRef(rule), 20261026n) !== 1n) {
        return 103n;
    }
    rule = nativeZero<HabitSchedule>();
    rule.repeat = HABIT_REPEAT_MONTHLY;
    rule.every = 1n;
    rule.month_days = 1n + (1n << 14n) + (1n << 30n);
    if ((((Planned(nativeRef(rule), 20261015n) !== 1n || Planned(nativeRef(rule), 20261016n) !== 0n) || Planned(nativeRef(rule), 20260228n) !== 1n) || Planned(nativeRef(rule), 20260227n) !== 0n) || Planned(nativeRef(rule), 20261101n) !== 1n) {
        return 104n;
    }
    rule.month_days = 0n;
    rule.week_of_month = -1n;
    rule.weekdays = 16n;
    if (Planned(nativeRef(rule), 20261030n) !== 1n || Planned(nativeRef(rule), 20261023n) !== 0n) {
        return 105n;
    }
    rule.week_of_month = 1n;
    rule.weekdays = 1n;
    if (Planned(nativeRef(rule), 20261005n) !== 1n || Planned(nativeRef(rule), 20261012n) !== 0n) {
        return 106n;
    }
    rule = nativeZero<HabitSchedule>();
    rule.repeat = HABIT_REPEAT_YEARLY;
    rule.every = 2n;
    rule.start = 20241206n;
    if ((Planned(nativeRef(rule), 20261206n) !== 1n || Planned(nativeRef(rule), 20261205n) !== 0n) || Planned(nativeRef(rule), 20251206n) !== 0n) {
        return 107n;
    }
    rule = nativeZero<HabitSchedule>();
    rule.repeat = HABIT_REPEAT_FORMULA;
    rule.start = 20261013n;
    if ((!HabitScheduleSetFormula(nativeRef(rule), "days % 3 == 0") || Planned(nativeRef(rule), 20261016n) !== 1n) || Planned(nativeRef(rule), 20261014n) !== 0n) {
        return 108n;
    }
    rule.start = 20260101n;
    if (((!HabitScheduleSetFormula(nativeRef(rule), "weekday <= 5 and nth = 1") || Planned(nativeRef(rule), 20261001n) !== 1n) || Planned(nativeRef(rule), 20261003n) !== 0n) || Planned(nativeRef(rule), 20261008n) !== 0n) {
        return 109n;
    }
    if (((!HabitScheduleSetFormula(nativeRef(rule), "daysleft == 0 || (month - 1) % 3 == 0 && day == 1") || Planned(nativeRef(rule), 20261031n) !== 1n) || Planned(nativeRef(rule), 20261001n) !== 1n) || Planned(nativeRef(rule), 20261101n) !== 0n) {
        return 110n;
    }
    if (((((((!HabitFormulaValid("not (weekday = 6 or weekday = 7)") || !HabitFormulaValid("-days / 2 >= -3")) || HabitFormulaValid("days %% 3")) || HabitFormulaValid("hours == 1")) || HabitFormulaValid("(days")) || HabitFormulaValid("")) || HabitFormulaValid("days 3")) || HabitFormulaValid("dayswhere")) {
        return 111n;
    }
    rule.repeat = HABIT_REPEAT_NONE;
    if (Planned(nativeRef(rule), 20261013n) !== 0n) {
        return 112n;
    }
    return 42n;
}
export declare const ScheduleAnswerExport: ProgramExport<typeof ScheduleAnswer, "ScheduleAnswer">;
export function HistoryAnswer(): s32 {
    let fresh: Habit = nativeZero<Habit>();
    let weekly: HabitSchedule = nativeZero<HabitSchedule>();
    weekly.repeat = HABIT_REPEAT_WEEKLY;
    weekly.weekdays = 1n;
    if ((!HabitScheduleSet(nativePtrCast<Habit>(nativeRef(fresh)), weekly, 20261013n, false) || fresh.schedule_count !== 1n) || habit_scheduled_day(nativeRef(fresh), 20261006n) !== 0n) {
        return 200n;
    }
    let habit: Habit = nativeZero<Habit>();
    let recorded: NativeArray<HabitDay, 1n> = nativeZero<NativeArray<HabitDay, 1n>>();
    nativeAt(recorded, 0n).day_index = 20261001n;
    nativeAt(recorded, 0n).completed = 1n;
    habit.days = nativePtrCast<HabitDay>(nativeRef(nativeAt(recorded, 0n)));
    habit.day_count = 1n;
    habit.day_capacity = 1n;
    if (!HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), weekly, 20261013n, false)) {
        return 201n;
    }
    if (habit.schedule_count !== 2n || habit.weekdays !== 1n) {
        return 202n;
    }
    if ((habit_scheduled_day(nativeRef(habit), 20261006n) !== 1n || habit_scheduled_day(nativeRef(habit), 20261014n) !== 0n) || habit_scheduled_day(nativeRef(habit), 20261019n) !== 1n) {
        return 203n;
    }
    if (HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), weekly, 20261013n, false)) {
        return 204n;
    }
    let daily: HabitSchedule = HabitScheduleFromWeekdays(0n);
    if ((!HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), daily, 20261013n, false) || s32(habit.schedule_count) !== 1n) || s32(habit.weekdays) !== 0n) {
        return 205n;
    }
    if ((!HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), weekly, 20261013n, false) || !HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), daily, 20261020n, false)) || s32(habit.schedule_count) !== 3n) {
        return 206n;
    }
    if ((habit_scheduled_day(nativeRef(habit), 20261006n) !== 1n || habit_scheduled_day(nativeRef(habit), 20261014n) !== 0n) || habit_scheduled_day(nativeRef(habit), 20261021n) !== 1n) {
        return 207n;
    }
    let formula: HabitSchedule = nativeZero<HabitSchedule>();
    formula.repeat = HABIT_REPEAT_FORMULA;
    HabitScheduleSetFormula(nativeRef(formula), "days % 2 == 0");
    if (!HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), formula, 20261101n, false) || nativeAt(habit.schedules, 3n).start !== 20261101n) {
        return 208n;
    }
    let text: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let written: string = HabitScheduleWrite(nativePtrCast<Habit>(nativeRef(habit)), nativeSlice(text));
    let copy: Habit = nativeZero<Habit>();
    copy.days = habit.days;
    copy.day_count = 1n;
    copy.day_capacity = 1n;
    HabitScheduleRead(nativeRef(copy), written);
    if (copy.schedule_count !== habit.schedule_count) {
        return 209n;
    }
    let index: s32 = 0n;
    while (index < copy.schedule_count) {
        if (nativeAt(copy.schedules, index).from !== nativeAt(habit.schedules, index).from || !HabitScheduleSame(nativeRef(nativeAt(copy.schedules, index)), nativeRef(nativeAt(habit.schedules, index)))) {
            return 210n;
        }
        index += 1n;
    }
    if (habit_scheduled_day(nativeRef(copy), 20261103n) !== 1n || habit_scheduled_day(nativeRef(copy), 20261102n) !== 0n) {
        return 211n;
    }
    let bad: HabitSchedule = nativeZero<HabitSchedule>();
    bad.repeat = HABIT_REPEAT_FORMULA;
    HabitScheduleSetFormula(nativeRef(bad), "days %");
    if (HabitScheduleSet(nativePtrCast<Habit>(nativeRef(habit)), bad, 20261102n, false)) {
        return 212n;
    }
    let described: NativeArray<u8, 256n> = nativeZero<NativeArray<u8, 256n>>();
    if (HabitScheduleDescribe(nativeRef(weekly), nativeSlice(described)) !== "every week on mon") {
        return 213n;
    }
    return 42n;
}
export declare const HistoryAnswerExport: ProgramExport<typeof HistoryAnswer, "HistoryAnswer">;
export function Answer(): s32 {
    if (CalendarAnswer() !== 42n) {
        return 1n;
    }
    if (ScheduleAnswer() !== 42n) {
        return 2n;
    }
    if (HistoryAnswer() !== 42n) {
        return 3n;
    }
    let habit: Habit = nativeZero<Habit>();
    if (habit_scheduled_day(nativeRef(habit), 20260925n) !== 1n) {
        return 7n;
    }
    habit.weekdays = 16n;
    if (habit_scheduled_day(nativeRef(habit), 20260925n) !== 1n) {
        return 8n;
    }
    if (habit_scheduled_day(nativeRef(habit), 20260105n) !== 0n) {
        return 9n;
    }
    habit.weekdays = HABIT_SCHEDULE_OFF;
    if (habit_scheduled_day(nativeRef(habit), 20260925n) !== 0n) {
        return 10n;
    }
    habit.counter_enabled = 1n;
    habit.counter_target = 3n;
    if (habit_counting_enabled(nativeRef(habit)) !== 1n || habit_counter_target(nativeRef(habit)) !== 3n) {
        return 11n;
    }
    let days: NativeArray<HabitDay, 2n> = nativeZero<NativeArray<HabitDay, 2n>>();
    nativeAt(days, 0n).day_index = 20260925n;
    nativeAt(days, 0n).count = 2n;
    nativeAt(days, 0n).completed = 1n;
    nativeAt(days, 1n).day_index = 20260926n;
    nativeAt(days, 1n).count = 3n;
    habit.days = nativePtrCast<HabitDay>(nativeRef(nativeAt(days, 0n)));
    habit.day_count = 2n;
    habit.day_capacity = 2n;
    if (((HabitCompletedFor(nativeRef(habit), 20260925n) || !HabitCompletedOnDay(nativeSlice(days), 20260926n, true, 3n)) || !HabitCompletedOnDay(nativeSlice(days), 20260925n, false, 3n)) || HabitCompletedOnDay(nativeSlice(days), 20260924n, false, 1n)) {
        return 12n;
    }
    habit.day_count = 3n;
    if (HabitCompletedFor(nativeRef(habit), 20260926n) === false) {
        return 13n;
    }
    habit.day_count = 2n;
    habit.counter_target = 0n;
    nativeAt(days, 0n).count = 0n;
    if ((((habit_counter_target(nativeRef(habit)) !== 0n || !HabitCompletedFor(nativeRef(habit), 20260925n)) || HabitDayCount(nativeRef(habit), 20260925n) !== 0n) || HabitCompletedFor(nativeRef(habit), 20260926n)) || HabitCompletedFor(nativeRef(habit), 20260924n)) {
        return 14n;
    }
    nativeAt(days, 0n).session_count = 1n;
    if (HabitCompletedFor(nativeRef(habit), 20260925n)) {
        return 15n;
    }
    nativeAt(days, 0n).session_count = 0n;
    nativeAt(days, 0n).completed = 0n;
    if (HabitCompletedFor(nativeRef(habit), 20260925n)) {
        return 16n;
    }
    return 42n;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
