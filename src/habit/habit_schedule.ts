import { nativePtrAt, nativePtrCast, nativeZero } from "ziran:contracts";
import { DateValid, DaysFromCivil } from "std/date_parse";
import { TextFromBytes, BytesFromPointer } from "std/byte_text_linux";
import { HabitSchedule, HABIT_FORMULA_SIZE, HABIT_REPEAT_NONE, HABIT_REPEAT_WEEKLY, HABIT_REPEAT_MONTHLY, HABIT_REPEAT_YEARLY, HABIT_REPEAT_FORMULA, Habit, HABIT_SCHEDULE_MAX, HABIT_SCHEDULE_OFF, HABIT_REPEAT_DAILY, HABIT_SCHEDULE_EVERY_MAX, HabitDay } from "habit_model_types";

export const HABIT_FORMULA_VARIABLES = 11n;
export const HABIT_FORMULA_LIMIT = 1000000000n;
export const HABIT_SCHEDULE_EPOCH = 19700105n;
export interface HabitScheduleDate extends NativeZeroInitialized {
    year: s32;
    month: s32;
    day: s32;
    ordinal: s64;
    weekday: s32;
    month_length: s32;
    valid: boolean;
}
export interface HabitFormula extends NativeZeroInitialized {
    text: string;
    at: s64;
    ok: boolean;
    values: NativeArray<s64, 11n>;
}
export let HabitFormulaNames: NativeArray<string, 11n> = ["days", "weeks", "months", "years", "weekday", "day", "month", "year", "yearday", "daysleft", "nth"];
export let HabitScheduleRepeatNames: NativeArray<string, 6n> = ["daily", "weekly", "monthly", "yearly", "formula", "none"];
export let HabitScheduleDayNames: NativeArray<string, 7n> = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export function HabitScheduleFloorDiv(value: s64, divisor: s64): s64 {
    let quotient: s64 = value / divisor;
    if (value % divisor !== 0n && value < 0n !== divisor < 0n) {
        quotient -= 1n;
    }
    return quotient;
}
export function HabitScheduleFloorMod(value: s64, divisor: s64): s64 {
    return value - HabitScheduleFloorDiv(value, divisor) * divisor;
}
export function HabitScheduleMonthLength(year: s32, month: s32): s32 {
    let length: s32 = 31n;
    while (length > 28n && !DateValid(year, month, length)) {
        length -= 1n;
    }
    return length;
}
export function HabitScheduleDateOf(day_index: s32): HabitScheduleDate {
    let date: HabitScheduleDate = { year: 0n, month: 0n, day: 0n, ordinal: 0n, weekday: 0n, month_length: 0n, valid: false };
    date.year = day_index / 10000n;
    date.month = day_index / 100n % 100n;
    date.day = day_index % 100n;
    if (day_index <= 0n || !DateValid(date.year, date.month, date.day)) {
        return date;
    }
    date.ordinal = DaysFromCivil(date.year, date.month, date.day);
    date.weekday = s32(HabitScheduleFloorMod(date.ordinal + 3n, 7n));
    date.month_length = HabitScheduleMonthLength(date.year, date.month);
    date.valid = true;
    return date;
}
export function HabitScheduleDateFromText(text: string): s32 {
    if ((text.count !== 10n || nativeAt(text, 4n) !== 45n) || nativeAt(text, 7n) !== 45n) {
        return 0n;
    }
    let value: s32 = 0n;
    let index: s32 = 0n;
    while (index < 10n) {
        if (index !== 4n && index !== 7n) {
            if (!(nativeAt(text, index) >= 48n && nativeAt(text, index) <= 57n)) {
                return 0n;
            }
            value = value * 10n + s32(nativeAt(text, index) - u8(48n));
        }
        index += 1n;
    }
    if (!HabitScheduleDateOf(value).valid) {
        return 0n;
    }
    return value;
}
export function HabitScheduleFormulaText(rule: NativePtr<HabitSchedule>): string {
    if (rule === null) {
        return "";
    }
    let length: s64 = 0n;
    while (length < HABIT_FORMULA_SIZE && nativeAt(nativePtrDeref(rule).formula, length) !== u8(0n)) {
        length += 1n;
    }
    return TextFromBytes(BytesFromPointer(nativeRef(nativeAt(nativePtrDeref(rule).formula, 0n)), u64(length)));
}
export function HabitScheduleSetFormula(rule: NativeNullableRef<HabitSchedule>, text: string): boolean {
    if (rule === null || text.count >= HABIT_FORMULA_SIZE) {
        return false;
    }
    let index: s64 = 0n;
    while (index < text.count) {
        if (nativeAt(text, index) < u8(32n)) {
            return false;
        }
        index += 1n;
    }
    index = 0n;
    while (index < HABIT_FORMULA_SIZE) {
        nativeSet(rule.formula, index, index < text.count ? nativeAt(text, index) : u8(0n));
        index += 1n;
    }
    return true;
}
export function HabitFormulaLetter(byte: u8): boolean {
    return (byte >= 97n && byte <= 122n || byte >= 65n && byte <= 90n) || byte === 95n;
}
export function HabitFormulaDigit(byte: u8): boolean {
    return byte >= 48n && byte <= 57n;
}
export function HabitFormulaClamp(value: s64): s64 {
    if (value > HABIT_FORMULA_LIMIT) {
        return HABIT_FORMULA_LIMIT;
    }
    if (value < -HABIT_FORMULA_LIMIT) {
        return -HABIT_FORMULA_LIMIT;
    }
    return value;
}
export function HabitFormulaSkip(formula: NativeRef<HabitFormula>): void {
    while (formula.at < formula.text.count && (nativeAt(formula.text, formula.at) === 32n || nativeAt(formula.text, formula.at) === 9n)) {
        formula.at += 1n;
    }
}
export function HabitFormulaTake(formula: NativeRef<HabitFormula>, symbol: string): boolean {
    HabitFormulaSkip(formula);
    let end: s64 = formula.at + symbol.count;
    if (end > formula.text.count || nativeSlice(formula.text, formula.at, end) !== symbol) {
        return false;
    }
    if (HabitFormulaLetter(nativeAt(symbol, 0n)) && end < formula.text.count && (HabitFormulaLetter(nativeAt(formula.text, end)) || HabitFormulaDigit(nativeAt(formula.text, end)))) {
        return false;
    }
    formula.at = end;
    return true;
}
export function HabitFormulaPrimary(formula: NativeRef<HabitFormula>): s64 {
    HabitFormulaSkip(formula);
    if (formula.at >= formula.text.count) {
        formula.ok = false;
        return 0n;
    }
    let byte: u8 = nativeAt(formula.text, formula.at);
    if (byte === 40n) {
        formula.at += 1n;
        let value: s64 = HabitFormulaOr(formula);
        if (!HabitFormulaTake(formula, ")")) {
            formula.ok = false;
        }
        return value;
    }
    if (HabitFormulaDigit(byte)) {
        let value: s64 = 0n;
        let digits: s32 = 0n;
        while (formula.at < formula.text.count && HabitFormulaDigit(nativeAt(formula.text, formula.at))) {
            if (digits < 10n) {
                value = value * 10n + s64(nativeAt(formula.text, formula.at) - u8(48n));
            }
            digits += 1n;
            formula.at += 1n;
        }
        if (digits > 9n) {
            formula.ok = false;
        }
        return value;
    }
    if (HabitFormulaLetter(byte)) {
        let start: s64 = formula.at;
        while (formula.at < formula.text.count && (HabitFormulaLetter(nativeAt(formula.text, formula.at)) || HabitFormulaDigit(nativeAt(formula.text, formula.at)))) {
            formula.at += 1n;
        }
        let name: string = nativeSlice(formula.text, start, formula.at);
        let index: s32 = 0n;
        while (index < HABIT_FORMULA_VARIABLES) {
            if (name === nativeAt(HabitFormulaNames, index)) {
                return nativeAt(formula.values, index);
            }
            index += 1n;
        }
    }
    formula.ok = false;
    return 0n;
}
export function HabitFormulaUnary(formula: NativeRef<HabitFormula>): s64 {
    if (HabitFormulaTake(formula, "-")) {
        return -HabitFormulaUnary(formula);
    }
    return HabitFormulaPrimary(formula);
}
export function HabitFormulaProduct(formula: NativeRef<HabitFormula>): s64 {
    let value: s64 = HabitFormulaUnary(formula);
    while (formula.ok) {
        if (HabitFormulaTake(formula, "*")) {
            value = HabitFormulaClamp(value * HabitFormulaUnary(formula));
        } else if (HabitFormulaTake(formula, "/")) {
            let divisor: s64 = HabitFormulaUnary(formula);
            if (divisor === 0n) {
                value = 0n;
            } else {
                value = HabitScheduleFloorDiv(value, divisor);
            }
        } else if (HabitFormulaTake(formula, "%")) {
            let divisor: s64 = HabitFormulaUnary(formula);
            if (divisor === 0n) {
                value = 0n;
            } else {
                value = HabitScheduleFloorMod(value, divisor);
            }
        } else {
            break;
        }
    }
    return value;
}
export function HabitFormulaSum(formula: NativeRef<HabitFormula>): s64 {
    let value: s64 = HabitFormulaProduct(formula);
    while (formula.ok) {
        if (HabitFormulaTake(formula, "+")) {
            value = HabitFormulaClamp(value + HabitFormulaProduct(formula));
        } else if (HabitFormulaTake(formula, "-")) {
            value = HabitFormulaClamp(value - HabitFormulaProduct(formula));
        } else {
            break;
        }
    }
    return value;
}
export function HabitFormulaCompare(formula: NativeRef<HabitFormula>): s64 {
    let left: s64 = HabitFormulaSum(formula);
    let result: boolean = false;
    if (HabitFormulaTake(formula, "==")) {
        result = left === HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, "!=")) {
        result = left !== HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, "<=")) {
        result = left <= HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, ">=")) {
        result = left >= HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, "<")) {
        result = left < HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, ">")) {
        result = left > HabitFormulaSum(formula);
    } else if (HabitFormulaTake(formula, "=")) {
        result = left === HabitFormulaSum(formula);
    } else {
        return left;
    }
    return result ? 1n : 0n;
}
export function HabitFormulaNot(formula: NativeRef<HabitFormula>): s64 {
    if (HabitFormulaTake(formula, "!") || HabitFormulaTake(formula, "not")) {
        return HabitFormulaNot(formula) === 0n ? 1n : 0n;
    }
    return HabitFormulaCompare(formula);
}
export function HabitFormulaAnd(formula: NativeRef<HabitFormula>): s64 {
    let value: s64 = HabitFormulaNot(formula);
    while (formula.ok && (HabitFormulaTake(formula, "&&") || HabitFormulaTake(formula, "and"))) {
        let right: s64 = HabitFormulaNot(formula);
        value = value !== 0n && right !== 0n ? 1n : 0n;
    }
    return value;
}
export function HabitFormulaOr(formula: NativeRef<HabitFormula>): s64 {
    let value: s64 = HabitFormulaAnd(formula);
    while (formula.ok && (HabitFormulaTake(formula, "||") || HabitFormulaTake(formula, "or"))) {
        let right: s64 = HabitFormulaAnd(formula);
        value = value !== 0n || right !== 0n ? 1n : 0n;
    }
    return value;
}
export function HabitFormulaRun(formula: NativeRef<HabitFormula>): s64 {
    formula.at = 0n;
    formula.ok = formula.text.count > 0n && formula.text.count < HABIT_FORMULA_SIZE;
    if (!formula.ok) {
        return 0n;
    }
    let value: s64 = HabitFormulaOr(formula);
    HabitFormulaSkip(formula);
    if (formula.at !== formula.text.count) {
        formula.ok = false;
    }
    return value;
}
export function HabitFormulaValid(text: string): boolean {
    let formula: HabitFormula = nativeZero<HabitFormula>();
    formula.text = text;
    HabitFormulaRun(nativeRef(formula));
    return formula.ok;
}
export function HabitFormulaSetDay(formula: NativeRef<HabitFormula>, date_input: NativeInput<HabitScheduleDate>, start_input: NativeInput<HabitScheduleDate>): void {
    let date = nativeInit<HabitScheduleDate>(date_input);
    let start = nativeInit<HabitScheduleDate>(start_input);
    nativeSet(formula.values, 0n, date.ordinal - start.ordinal);
    nativeSet(formula.values, 1n, HabitScheduleFloorDiv(date.ordinal - s64(date.weekday) - (start.ordinal - s64(start.weekday)), 7n));
    nativeSet(formula.values, 2n, s64(date.year * 12n + date.month - (start.year * 12n + start.month)));
    nativeSet(formula.values, 3n, s64(date.year - start.year));
    nativeSet(formula.values, 4n, s64(date.weekday + 1n));
    nativeSet(formula.values, 5n, s64(date.day));
    nativeSet(formula.values, 6n, s64(date.month));
    nativeSet(formula.values, 7n, s64(date.year));
    nativeSet(formula.values, 8n, date.ordinal - DaysFromCivil(date.year, 1n, 1n) + 1n);
    nativeSet(formula.values, 9n, s64(date.month_length - date.day));
    nativeSet(formula.values, 10n, s64((date.day - 1n) / 7n + 1n));
}
export function HabitScheduleMatches(rule: NativeNullableRef<HabitSchedule>, day_index: s32): boolean {
    if (rule === null) {
        return true;
    }
    if (rule.repeat === HABIT_REPEAT_NONE) {
        return false;
    }
    let date: HabitScheduleDate = HabitScheduleDateOf(day_index);
    if (!date.valid) {
        return false;
    }
    let start: HabitScheduleDate = HabitScheduleDateOf(rule.start);
    if (start.valid && date.ordinal < start.ordinal) {
        return false;
    }
    if (!start.valid) {
        start = HabitScheduleDateOf(HABIT_SCHEDULE_EPOCH);
    }
    let every: s64 = rule.every > 1n ? s64(rule.every) : 1n;
    if (rule.repeat === HABIT_REPEAT_WEEKLY) {
        let weeks: s64 = HabitScheduleFloorDiv(date.ordinal - s64(date.weekday) - (start.ordinal - s64(start.weekday)), 7n);
        return HabitScheduleFloorMod(weeks, every) === 0n && (rule.weekdays & 1n << date.weekday) !== 0n;
    }
    if (rule.repeat === HABIT_REPEAT_MONTHLY) {
        let months: s64 = s64(date.year * 12n + date.month - (start.year * 12n + start.month));
        if (HabitScheduleFloorMod(months, every) !== 0n) {
            return false;
        }
        if (rule.week_of_month !== 0n) {
            if ((rule.weekdays & 1n << date.weekday) === 0n) {
                return false;
            }
            if (rule.week_of_month < 0n) {
                return date.day + 7n > date.month_length;
            }
            return (date.day - 1n) / 7n + 1n === rule.week_of_month;
        }
        if ((rule.month_days & 1n << date.day - 1n) !== 0n) {
            return true;
        }
        if (date.day !== date.month_length) {
            return false;
        }
        if (rule.last_day !== 0n) {
            return true;
        }
        let later: s32 = date.day + 1n;
        while (later <= 31n) {
            if ((rule.month_days & 1n << later - 1n) !== 0n) {
                return true;
            }
            later += 1n;
        }
        return false;
    }
    if (rule.repeat === HABIT_REPEAT_YEARLY) {
        let years: s64 = s64(date.year - start.year);
        if (HabitScheduleFloorMod(years, every) !== 0n || date.month !== start.month) {
            return false;
        }
        return date.day === start.day || start.day > date.month_length && date.day === date.month_length;
    }
    if (rule.repeat === HABIT_REPEAT_FORMULA) {
        let formula: HabitFormula = nativeZero<HabitFormula>();
        formula.text = HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(rule));
        HabitFormulaSetDay(nativeRef(formula), date, start);
        let value: s64 = HabitFormulaRun(nativeRef(formula));
        return formula.ok && value !== 0n;
    }
    return HabitScheduleFloorMod(date.ordinal - start.ordinal, every) === 0n;
}
export function HabitScheduleFor(habit: NativePtr<Habit>, day_index: s32): NativeNullableRef<HabitSchedule> {
    if (habit === null || nativePtrDeref(habit!).schedule_count <= 0n) {
        return null;
    }
    let count: s32 = nativePtrDeref(habit).schedule_count;
    if (count > HABIT_SCHEDULE_MAX) {
        count = HABIT_SCHEDULE_MAX;
    }
    let chosen: NativeRef<HabitSchedule> = nativeRef(nativeAt(nativePtrDeref(habit).schedules, 0n));
    let index: s32 = 1n;
    while (index < count) {
        if (nativeAt(nativePtrDeref(habit).schedules, index).from <= day_index) {
            chosen = nativeRef(nativeAt(nativePtrDeref(habit).schedules, index));
        }
        index += 1n;
    }
    return chosen;
}
export function HabitScheduleFromWeekdays(weekdays: s32): HabitSchedule {
    let rule: HabitSchedule = nativeZero<HabitSchedule>();
    rule.every = 1n;
    let mask: s32 = weekdays & 127n;
    if ((weekdays & HABIT_SCHEDULE_OFF) !== 0n) {
        rule.repeat = HABIT_REPEAT_NONE;
    } else {
        rule.repeat = HABIT_REPEAT_WEEKLY;
        rule.weekdays = mask === 0n ? 127n : mask;
    }
    return rule;
}
export function HabitScheduleWeekdays(rule_input: NativeInput<HabitSchedule>): s32 {
    let rule = nativeInit<HabitSchedule>(rule_input);
    if (rule.repeat === HABIT_REPEAT_NONE) {
        return HABIT_SCHEDULE_OFF;
    }
    let mask: s32 = rule.weekdays & 127n;
    if (rule.repeat === HABIT_REPEAT_WEEKLY && rule.every <= 1n && mask !== 127n) {
        return mask;
    }
    return 0n;
}
export function HabitScheduleCurrent(habit: NativeNullableRef<Habit>): HabitSchedule {
    if (habit === null) {
        return HabitScheduleFromWeekdays(0n);
    }
    if (habit.schedule_count <= 0n) {
        return HabitScheduleFromWeekdays(habit.weekdays);
    }
    let count: s32 = habit.schedule_count;
    if (count > HABIT_SCHEDULE_MAX) {
        count = HABIT_SCHEDULE_MAX;
    }
    return nativeAt(habit.schedules, count - 1n);
}
export function HabitScheduleNormalize(rule: NativeRef<HabitSchedule>, today: s32): void {
    if (rule.repeat < HABIT_REPEAT_DAILY || rule.repeat > HABIT_REPEAT_NONE) {
        rule.repeat = HABIT_REPEAT_DAILY;
    }
    if (rule.every < 1n) {
        rule.every = 1n;
    }
    if (rule.every > HABIT_SCHEDULE_EVERY_MAX) {
        rule.every = HABIT_SCHEDULE_EVERY_MAX;
    }
    if (rule.start !== 0n && !HabitScheduleDateOf(rule.start).valid) {
        rule.start = 0n;
    }
    if (rule.start === 0n && HabitScheduleDateOf(today).valid && ((rule.every > 1n || rule.repeat === HABIT_REPEAT_YEARLY) || rule.repeat === HABIT_REPEAT_FORMULA)) {
        rule.start = today;
    }
    rule.weekdays = rule.weekdays & 127n;
    rule.month_days = rule.month_days & 2147483647n;
    rule.last_day = rule.last_day !== 0n ? 1n : 0n;
    if (rule.week_of_month < -1n || rule.week_of_month > 5n) {
        rule.week_of_month = 0n;
    }
    let anchor: HabitScheduleDate = HabitScheduleDateOf(rule.start !== 0n ? rule.start : today);
    if (!anchor.valid) {
        anchor = HabitScheduleDateOf(HABIT_SCHEDULE_EPOCH);
    }
    if (rule.repeat === HABIT_REPEAT_WEEKLY && rule.weekdays === 0n) {
        rule.weekdays = 1n << anchor.weekday;
    }
    if (rule.repeat === HABIT_REPEAT_MONTHLY) {
        if (rule.week_of_month !== 0n && rule.weekdays === 0n) {
            rule.weekdays = 1n << anchor.weekday;
        }
        if (rule.week_of_month === 0n && rule.month_days === 0n && rule.last_day === 0n) {
            rule.month_days = 1n << anchor.day - 1n;
        }
    }
}
export function HabitScheduleSame(first: NativeRef<HabitSchedule>, second: NativeRef<HabitSchedule>): boolean {
    return first.repeat === second.repeat && first.every === second.every && first.start === second.start && first.weekdays === second.weekdays && first.month_days === second.month_days && first.last_day === second.last_day && first.week_of_month === second.week_of_month && HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(first)) === HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(second));
}
export function HabitScheduleHasHistory(habit: NativeRef<Habit>, today: s32): boolean {
    if (habit.sync_activity !== 0n) {
        return true;
    }
    let index: s32 = 0n;
    while (index < habit.day_count && habit.days !== null) {
        let day: HabitDay = nativePtrAt(habit.days!, index);
        if (day.day_index < today && ((day.completed !== 0n || day.count > 0n) || day.session_count > 0n)) {
            return true;
        }
        index += 1n;
    }
    return false;
}
export function HabitScheduleSet(habit: NativePtr<Habit>, chosen_input: NativeInput<HabitSchedule>, today: s32, new_habit: boolean): boolean {
    let chosen = nativeInit<HabitSchedule>(chosen_input);
    if (habit === null) {
        return false;
    }
    let rule: HabitSchedule = chosen;
    HabitScheduleNormalize(nativeRef(rule), today);
    if (rule.repeat === HABIT_REPEAT_FORMULA && !HabitFormulaValid(HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(nativeRef(rule))))) {
        return false;
    }
    rule.from = 0n;
    if (new_habit || !HabitScheduleHasHistory(nativeRef(nativePtrDeref(habit)), today)) {
        let current: HabitSchedule = HabitScheduleCurrent(habit === null ? null : nativeRef(nativePtrDeref(habit)));
        current.from = 0n;
        if (!new_habit && nativePtrDeref(habit).schedule_count <= 1n && HabitScheduleSame(nativeRef(current), nativeRef(rule))) {
            return false;
        }
        nativeSet(nativePtrDeref(habit).schedules, 0n, rule);
        nativePtrDeref(habit).schedule_count = 1n;
        nativePtrDeref(habit).weekdays = HabitScheduleWeekdays(rule);
        return true;
    }
    let current: HabitSchedule = HabitScheduleCurrent(habit === null ? null : nativeRef(nativePtrDeref(habit)));
    current.from = 0n;
    if (HabitScheduleSame(nativeRef(current), nativeRef(rule))) {
        return false;
    }
    nativePtrDeref(habit).weekdays = HabitScheduleWeekdays(rule);
    if (nativePtrDeref(habit).schedule_count <= 0n) {
        nativeSet(nativePtrDeref(habit).schedules, 0n, current);
        nativeAt(nativePtrDeref(habit).schedules, 0n).from = 0n;
        nativePtrDeref(habit).schedule_count = 1n;
    }
    if (nativePtrDeref(habit).schedule_count > HABIT_SCHEDULE_MAX) {
        nativePtrDeref(habit).schedule_count = HABIT_SCHEDULE_MAX;
    }
    let last: s32 = nativePtrDeref(habit).schedule_count - 1n;
    rule.from = today;
    if (nativeAt(nativePtrDeref(habit).schedules, last).from >= today && last > 0n) {
        nativeSet(nativePtrDeref(habit).schedules, last, rule);
        if (HabitScheduleSame(nativeRef(nativeAt(nativePtrDeref(habit).schedules, last - 1n)), nativeRef(rule))) {
            nativePtrDeref(habit).schedule_count -= 1n;
        }
        return true;
    }
    if (nativePtrDeref(habit).schedule_count === HABIT_SCHEDULE_MAX) {
        let index: s32 = 0n;
        while (index < HABIT_SCHEDULE_MAX - 1n) {
            nativeSet(nativePtrDeref(habit).schedules, index, nativeAt(nativePtrDeref(habit).schedules, index + 1n));
            index += 1n;
        }
        nativePtrDeref(habit).schedule_count -= 1n;
    }
    nativeSet(nativePtrDeref(habit).schedules, nativePtrDeref(habit).schedule_count, rule);
    nativePtrDeref(habit).schedule_count += 1n;
    return true;
}
export function HabitScheduleRepeatName(repeat: s32): string {
    if (repeat < HABIT_REPEAT_DAILY || repeat > HABIT_REPEAT_NONE) {
        return nativeAt(HabitScheduleRepeatNames, 0n);
    }
    return nativeAt(HabitScheduleRepeatNames, repeat - 1n);
}
export function HabitScheduleRepeatNamed(name: string): s32 {
    let index: s32 = 0n;
    while (index < 6n) {
        if (name === nativeAt(HabitScheduleRepeatNames, index)) {
            return index + 1n;
        }
        index += 1n;
    }
    return 0n;
}
export function HabitScheduleAppend(output: NativeSlice<u8>, at: NativeRef<s64>, text: string): void {
    if (nativeDeref(at) + text.count > output.count) {
        nativeSet(at, output.count + 1n);
        return;
    }
    let index: s64 = 0n;
    while (index < text.count) {
        nativeSet(output, nativeDeref(at) + index, nativeAt(text, index));
        index += 1n;
    }
    nativeSet(at, nativeDeref(at) + text.count);
}
export function HabitScheduleAppendNumber(output: NativeSlice<u8>, at: NativeRef<s64>, value: s32): void {
    let digits: NativeArray<u8, 12n> = nativeZero<NativeArray<u8, 12n>>();
    let count: s32 = 0n;
    let number: s64 = s64(value);
    if (number < 0n) {
        HabitScheduleAppend(output, at, "-");
        number = -number;
    }
    while (count === 0n || number > 0n) {
        nativeSet(digits, 11n - count, u8(48n + number % 10n));
        number /= 10n;
        count += 1n;
    }
    HabitScheduleAppend(output, at, TextView(nativeSlice(digits, 12n - count, 12n)));
}
export function HabitScheduleAppendDate(output: NativeSlice<u8>, at: NativeRef<s64>, day_index: s32): void {
    HabitScheduleAppendNumber(output, at, day_index / 10000n);
    let month: s32 = day_index / 100n % 100n;
    let day: s32 = day_index % 100n;
    HabitScheduleAppend(output, at, month < 10n ? "-0" : "-");
    HabitScheduleAppendNumber(output, at, month);
    HabitScheduleAppend(output, at, day < 10n ? "-0" : "-");
    HabitScheduleAppendNumber(output, at, day);
}
export function HabitScheduleWrite(habit: NativePtr<Habit>, output: NativeSlice<u8>): string {
    let at: s64 = 0n;
    if (habit === null) {
        return "";
    }
    let count: s32 = nativePtrDeref(habit).schedule_count;
    if (count > HABIT_SCHEDULE_MAX) {
        count = HABIT_SCHEDULE_MAX;
    }
    let index: s32 = 0n;
    while (index < count) {
        let rule: NativeRef<HabitSchedule> = nativeRef(nativeAt(nativePtrDeref(habit).schedules, index));
        if (index > 0n) {
            HabitScheduleAppend(output, nativeRef(at), "\n");
        }
        HabitScheduleAppend(output, nativeRef(at), "from=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.from);
        HabitScheduleAppend(output, nativeRef(at), ";repeat=");
        HabitScheduleAppend(output, nativeRef(at), HabitScheduleRepeatName(rule.repeat));
        HabitScheduleAppend(output, nativeRef(at), ";every=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.every);
        HabitScheduleAppend(output, nativeRef(at), ";start=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.start);
        HabitScheduleAppend(output, nativeRef(at), ";weekdays=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.weekdays);
        HabitScheduleAppend(output, nativeRef(at), ";month_days=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.month_days);
        HabitScheduleAppend(output, nativeRef(at), ";last_day=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.last_day);
        HabitScheduleAppend(output, nativeRef(at), ";week_of_month=");
        HabitScheduleAppendNumber(output, nativeRef(at), rule.week_of_month);
        HabitScheduleAppend(output, nativeRef(at), ";formula=");
        HabitScheduleAppend(output, nativeRef(at), HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(rule)));
        index += 1n;
    }
    if (at > output.count) {
        return "";
    }
    return TextView(nativeSlice(output, 0n, at));
}
export function HabitScheduleNumber(text: string): s32 {
    let value: s64 = 0n;
    let index: s64 = 0n;
    let negative: boolean = text.count > 0n && nativeAt(text, 0n) === 45n;
    if (negative) {
        index = 1n;
    }
    while (index < text.count && index < 11n && HabitFormulaDigit(nativeAt(text, index))) {
        value = value * 10n + s64(nativeAt(text, index) - u8(48n));
        index += 1n;
    }
    if (value > 2147483647n) {
        value = 2147483647n;
    }
    return s32(negative ? -value : value);
}
export function HabitScheduleReadLine(line: string): HabitSchedule {
    let rule: HabitSchedule = nativeZero<HabitSchedule>();
    let at: s64 = 0n;
    while (at < line.count) {
        let equals: s64 = at;
        while (equals < line.count && nativeAt(line, equals) !== 61n) {
            equals += 1n;
        }
        if (equals >= line.count) {
            break;
        }
        let key: string = nativeSlice(line, at, equals);
        let end: s64 = equals + 1n;
        if (key !== "formula") {
            while (end < line.count && nativeAt(line, end) !== 59n) {
                end += 1n;
            }
        } else {
            end = line.count;
        }
        let value: string = nativeSlice(line, equals + 1n, end);
        if (key === "from") {
            rule.from = HabitScheduleNumber(value);
        } else if (key === "repeat") {
            rule.repeat = HabitScheduleRepeatNamed(value);
        } else if (key === "every") {
            rule.every = HabitScheduleNumber(value);
        } else if (key === "start") {
            rule.start = HabitScheduleNumber(value);
        } else if (key === "weekdays") {
            rule.weekdays = HabitScheduleNumber(value);
        } else if (key === "month_days") {
            rule.month_days = HabitScheduleNumber(value);
        } else if (key === "last_day") {
            rule.last_day = HabitScheduleNumber(value);
        } else if (key === "week_of_month") {
            rule.week_of_month = HabitScheduleNumber(value);
        } else if (key === "formula") {
            HabitScheduleSetFormula(nativeRef(rule), value);
        }
        at = end + 1n;
    }
    return rule;
}
export function HabitScheduleRead(habit: NativeNullableRef<Habit>, text: string): void {
    if (habit === null) {
        return;
    }
    habit.schedule_count = 0n;
    let at: s64 = 0n;
    while (at < text.count && habit.schedule_count < HABIT_SCHEDULE_MAX) {
        let end: s64 = at;
        while (end < text.count && nativeAt(text, end) !== 10n) {
            end += 1n;
        }
        let rule: HabitSchedule = HabitScheduleReadLine(nativeSlice(text, at, end));
        at = end + 1n;
        if (rule.repeat === 0n) {
            continue;
        }
        HabitScheduleNormalize(nativeRef(rule), 0n);
        if (s32(rule.repeat) === HABIT_REPEAT_FORMULA && !HabitFormulaValid(HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(nativeRef(rule))))) {
            continue;
        }
        if (habit.schedule_count > 0n && rule.from <= nativeAt(habit.schedules, habit.schedule_count - 1n).from) {
            continue;
        }
        nativeSet(habit.schedules, habit.schedule_count, rule);
        habit.schedule_count += 1n;
    }
}
export function HabitScheduleAppendWeekdays(output: NativeSlice<u8>, at: NativeRef<s64>, weekdays: s32): void {
    let first: boolean = true;
    let day: s32 = 0n;
    while (day < 7n) {
        if ((weekdays & 1n << day) !== 0n) {
            if (!first) {
                HabitScheduleAppend(output, at, ",");
            }
            HabitScheduleAppend(output, at, nativeAt(HabitScheduleDayNames, day));
            first = false;
        }
        day += 1n;
    }
}
export function HabitScheduleAppendEvery(output: NativeSlice<u8>, at: NativeRef<s64>, every: s32, unit: string): void {
    HabitScheduleAppend(output, at, "every ");
    if (every > 1n) {
        HabitScheduleAppendNumber(output, at, every);
        HabitScheduleAppend(output, at, " ");
        HabitScheduleAppend(output, at, unit);
        HabitScheduleAppend(output, at, "s");
    } else {
        HabitScheduleAppend(output, at, unit);
    }
}
export function HabitScheduleDescribe(rule: NativeRef<HabitSchedule>, output: NativeSlice<u8>): string {
    let at: s64 = 0n;
    if (rule.repeat === HABIT_REPEAT_NONE) {
        HabitScheduleAppend(output, nativeRef(at), "no set days");
    } else if (rule.repeat === HABIT_REPEAT_WEEKLY && rule.every <= 1n && (rule.weekdays & 127n) === 127n) {
        HabitScheduleAppend(output, nativeRef(at), "every day");
    } else if (rule.repeat === HABIT_REPEAT_WEEKLY) {
        HabitScheduleAppendEvery(output, nativeRef(at), rule.every, "week");
        HabitScheduleAppend(output, nativeRef(at), " on ");
        HabitScheduleAppendWeekdays(output, nativeRef(at), rule.weekdays);
    } else if (rule.repeat === HABIT_REPEAT_MONTHLY) {
        HabitScheduleAppendEvery(output, nativeRef(at), rule.every, "month");
        if (rule.week_of_month !== 0n) {
            let names: NativeArray<string, 5n> = ["first", "second", "third", "fourth", "fifth"];
            HabitScheduleAppend(output, nativeRef(at), " on the ");
            if (rule.week_of_month < 0n) {
                HabitScheduleAppend(output, nativeRef(at), "last");
            } else {
                HabitScheduleAppend(output, nativeRef(at), nativeAt(names, rule.week_of_month - 1n));
            }
            HabitScheduleAppend(output, nativeRef(at), " ");
            HabitScheduleAppendWeekdays(output, nativeRef(at), rule.weekdays);
        } else {
            HabitScheduleAppend(output, nativeRef(at), " on day ");
            let first: boolean = true;
            let day: s32 = 1n;
            while (day <= 31n) {
                if ((rule.month_days & 1n << day - 1n) !== 0n) {
                    if (!first) {
                        HabitScheduleAppend(output, nativeRef(at), ",");
                    }
                    HabitScheduleAppendNumber(output, nativeRef(at), day);
                    first = false;
                }
                day += 1n;
            }
            if (rule.last_day !== 0n) {
                HabitScheduleAppend(output, nativeRef(at), first ? "last" : ",last");
            }
        }
    } else if (rule.repeat === HABIT_REPEAT_YEARLY) {
        HabitScheduleAppendEvery(output, nativeRef(at), rule.every, "year");
    } else if (rule.repeat === HABIT_REPEAT_FORMULA) {
        HabitScheduleAppend(output, nativeRef(at), "days where ");
        HabitScheduleAppend(output, nativeRef(at), HabitScheduleFormulaText(nativePtrCast<HabitSchedule>(rule)));
    } else {
        HabitScheduleAppendEvery(output, nativeRef(at), rule.every, "day");
    }
    if (rule.repeat !== HABIT_REPEAT_NONE && rule.start !== 0n) {
        HabitScheduleAppend(output, nativeRef(at), " from ");
        HabitScheduleAppendDate(output, nativeRef(at), rule.start);
    }
    if (at > output.count) {
        return "";
    }
    return TextView(nativeSlice(output, 0n, at));
}
