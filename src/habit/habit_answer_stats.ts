import { nativePtrCast, nativeZero } from "ziran:contracts";
import { HabitGoal, HABIT_GOAL_ABOVE_AVERAGE, HABIT_GOAL_BELOW_AVERAGE, HABIT_ANSWER_TIME, HABIT_ANSWER_NUMBER, HABIT_GOAL_AT_LEAST, HABIT_GOAL_AT_MOST, HABIT_GOAL_BETWEEN, HABIT_ANSWER_YES_NO, HABIT_GOAL_YES, HABIT_GOAL_NO, HABIT_ANSWER_TEXT } from "habit_model_types";
import { HabitTimeParts, HabitTimeDigit } from "habit_questions";
import { HabitGoalVersion, HabitGoalAt } from "habit_changes";
import { AppCopyText, TextBufferAppendPaddedNumber, TextBufferAppendByte, AppTextFromCString, TextBufferAppendNumber, AppFormatS64 } from "habit_text";

export const HABIT_ANSWER_STATS_DAYS = 30n;
export const HABIT_ANSWER_RECENT = 3n;
export const HABIT_ANSWER_POINT_MAX = 128n;
export const HABIT_MINUTES_PER_DAY = 1440n;
export const HABIT_BENCHMARK_COUNT = 30n;
export const HABIT_GOAL_VERSION_MAX = 16n;
export interface HabitAnswerPoint extends NativeZeroInitialized {
    slot: s32;
    value: s32;
    good: s32;
    at: s64;
    goal: HabitGoal;
    benchmark: s64;
}
export interface HabitAnswerStats extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    goal: HabitGoal;
    versions: NativeArray<HabitGoalVersion, 16n>;
    version_count: s32;
    earlier: NativeArray<s32, 30n>;
    earlier_count: s32;
    benchmark: s64;
    answered: s32;
    days: s32;
    sum: s64;
    lowest: s32;
    highest: s32;
    yes: s32;
    no: s32;
    judged: s32;
    good: s32;
    points: NativeArray<HabitAnswerPoint, 128n>;
    point_count: s32;
    recent: NativeArray<NativeArray<u8, 256n>, 3n>;
    recent_days: NativeArray<s32, 3n>;
    recent_count: s32;
    last_slot: s32;
}
export function HabitAnswerStatsBegin(stats: NativeRef<HabitAnswerStats>, answer_type: s32, goal_input: NativeInput<HabitGoal>): void {
    let goal = nativeInit<HabitGoal>(goal_input);
    nativeSet(stats, nativeZero<HabitAnswerStats>());
    stats.answer_type = answer_type;
    stats.goal = goal;
    stats.lowest = -1n;
    stats.highest = -1n;
    stats.last_slot = -1n;
    stats.benchmark = -1n;
}
export function HabitAnswerStatsAddVersion(stats: NativePtr<HabitAnswerStats>, at: s64, before_input: NativeInput<HabitGoal>, after_input: NativeInput<HabitGoal>): void {
    let before = nativeInit<HabitGoal>(before_input);
    let after = nativeInit<HabitGoal>(after_input);
    if (nativePtrDeref(stats!).version_count >= HABIT_GOAL_VERSION_MAX) {
        let index: s32 = 1n;
        while (index < HABIT_GOAL_VERSION_MAX) {
            nativeSet(nativePtrDeref(stats!).versions, index - 1n, nativeAt(nativePtrDeref(stats!).versions, index));
            index += 1n;
        }
        nativePtrDeref(stats!).version_count = HABIT_GOAL_VERSION_MAX - 1n;
    }
    let version: NativeRef<HabitGoalVersion> = nativeRef(nativeAt(nativePtrDeref(stats!).versions, nativePtrDeref(stats!).version_count));
    version.at = at;
    version.before = before;
    version.after = after;
    nativePtrDeref(stats!).version_count += 1n;
}
export function HabitAnswerStatsGoalAt(stats: NativeRef<HabitAnswerStats>, at: s64): HabitGoal {
    return HabitGoalAt(nativeSlice(stats.versions), stats.version_count, stats.goal, at);
}
export function HabitGoalIsAverage(kind: s32): boolean {
    return kind === HABIT_GOAL_ABOVE_AVERAGE || kind === HABIT_GOAL_BELOW_AVERAGE;
}
export function HabitAnswerStatsAddEarlierValue(stats: NativeRef<HabitAnswerStats>, value: s32): void {
    if (value < 0n) {
        return;
    }
    if (stats.earlier_count >= HABIT_BENCHMARK_COUNT) {
        let index: s32 = 1n;
        while (index < HABIT_BENCHMARK_COUNT) {
            nativeSet(stats.earlier, index - 1n, nativeAt(stats.earlier, index));
            index += 1n;
        }
        stats.earlier_count = HABIT_BENCHMARK_COUNT - 1n;
    }
    nativeSet(stats.earlier, stats.earlier_count, value);
    stats.earlier_count += 1n;
}
export function HabitAnswerStatsAddEarlier(stats: NativeRef<HabitAnswerStats>, value: string): void {
    if (stats.answer_type === HABIT_ANSWER_TIME) {
        let hours: s32 = 0n;
        let minutes: s32 = 0n;
        if (HabitTimeParts(value, nativeRef(hours), nativeRef(minutes))) {
            HabitAnswerStatsAddEarlierValue(stats, hours * 60n + minutes);
        }
    } else if (stats.answer_type === HABIT_ANSWER_NUMBER) {
        HabitAnswerStatsAddEarlierValue(stats, HabitAnswerNumber(value));
    }
}
export function HabitAnswerNumber(value: string): s32 {
    if (value.count === 0n || value.count > 9n) {
        return -1n;
    }
    let number: s32 = 0n;
    let index: s64 = 0n;
    while (index < value.count) {
        if (!HabitTimeDigit(nativeAt(value, index))) {
            return -1n;
        }
        number = number * 10n + s32(nativeAt(value, index)) - 48n;
        index += 1n;
    }
    return number;
}
export function HabitGoalMet(goal_input: NativeInput<HabitGoal>, value: s32): s32 {
    let goal = nativeInit<HabitGoal>(goal_input);
    if (goal.kind === HABIT_GOAL_AT_LEAST) {
        return value >= goal.low ? 1n : 0n;
    }
    if (goal.kind === HABIT_GOAL_AT_MOST) {
        return value <= goal.high ? 1n : 0n;
    }
    if (goal.kind === HABIT_GOAL_BETWEEN) {
        if (goal.low <= goal.high) {
            return value >= goal.low && value <= goal.high ? 1n : 0n;
        }
        return value >= goal.low || value <= goal.high ? 1n : 0n;
    }
    return -1n;
}
export function HabitAnswerStatsDay(stats: NativeRef<HabitAnswerStats>, slot: s32): void {
    if (slot !== stats.last_slot) {
        stats.days += 1n;
        stats.last_slot = slot;
    }
}
export function HabitBenchmarkMet(kind: s32, value: s32, average_x100: s64): s32 {
    if (average_x100 < 0n) {
        return -1n;
    }
    let scaled: s64 = s64(value) * 100n;
    if (kind === HABIT_GOAL_ABOVE_AVERAGE) {
        return scaled >= average_x100 ? 1n : 0n;
    }
    if (kind === HABIT_GOAL_BELOW_AVERAGE) {
        return scaled <= average_x100 ? 1n : 0n;
    }
    return -1n;
}
export function HabitAnswerStatsAddValue(stats: NativePtr<HabitAnswerStats>, slot: s32, value: s32, at: s64): void {
    if (((slot < 0n || slot >= HABIT_ANSWER_STATS_DAYS) || value < 0n) || nativePtrDeref(stats!).point_count >= HABIT_ANSWER_POINT_MAX) {
        return;
    }
    let point: NativeRef<HabitAnswerPoint> = nativeRef(nativeAt(nativePtrDeref(stats!).points, nativePtrDeref(stats!).point_count));
    nativeSet(point, { slot: 0n, value: 0n, good: 0n, at: 0n, goal: { kind: 0n, low: 0n, high: 0n }, benchmark: 0n });
    point.slot = slot;
    point.value = value;
    point.good = -1n;
    point.at = at;
    point.benchmark = -1n;
    nativePtrDeref(stats!).point_count += 1n;
    nativePtrDeref(stats!).answered += 1n;
    HabitAnswerStatsDay(nativeRef(nativePtrDeref(stats!)), slot);
}
export function HabitAnswerStatsAdd(stats: NativeRef<HabitAnswerStats>, slot: s32, local_date: s32, at: s64, value: string): void {
    if ((slot < 0n || slot >= HABIT_ANSWER_STATS_DAYS) || value.count === 0n) {
        return;
    }
    if (stats.answer_type === HABIT_ANSWER_YES_NO) {
        let yes: boolean = value === "yes";
        if (!yes && value !== "no") {
            return;
        }
        if (yes) {
            stats.yes += 1n;
        } else {
            stats.no += 1n;
        }
        let goal: HabitGoal = HabitAnswerStatsGoalAt(stats, at);
        if (goal.kind === HABIT_GOAL_YES || goal.kind === HABIT_GOAL_NO) {
            stats.judged += 1n;
            if (yes === (goal.kind === HABIT_GOAL_YES)) {
                stats.good += 1n;
            }
        }
        stats.answered += 1n;
        HabitAnswerStatsDay(stats, slot);
        return;
    }
    if (stats.answer_type === HABIT_ANSWER_TEXT) {
        stats.answered += 1n;
        HabitAnswerStatsDay(stats, slot);
        let last: s32 = stats.recent_count;
        if (last >= HABIT_ANSWER_RECENT) {
            last = HABIT_ANSWER_RECENT - 1n;
        }
        while (last > 0n) {
            nativeSet(stats.recent, last, nativeAt(stats.recent, last - 1n));
            nativeSet(stats.recent_days, last, nativeAt(stats.recent_days, last - 1n));
            last -= 1n;
        }
        AppCopyText(value, nativeSlice(nativeAt(stats.recent, 0n)));
        nativeSet(stats.recent_days, 0n, local_date);
        if (stats.recent_count < HABIT_ANSWER_RECENT) {
            stats.recent_count += 1n;
        }
        return;
    }
    if (stats.answer_type === HABIT_ANSWER_TIME) {
        let hours: s32 = 0n;
        let minutes: s32 = 0n;
        if (HabitTimeParts(value, nativeRef(hours), nativeRef(minutes))) {
            HabitAnswerStatsAddValue(nativePtrCast<HabitAnswerStats>(stats), slot, hours * 60n + minutes, at);
        }
        return;
    }
    HabitAnswerStatsAddValue(nativePtrCast<HabitAnswerStats>(stats), slot, HabitAnswerNumber(value), at);
}
export function HabitAnswerTimeCut(stats: NativeRef<HabitAnswerStats>): s32 {
    let sorted: NativeArray<s32, 158n> = nativeZero<NativeArray<s32, 158n>>();
    let count: s32 = 0n;
    let index: s32 = 0n;
    while (index < stats.point_count + stats.earlier_count) {
        let value: s32 = 0n;
        if (index < stats.point_count) {
            value = nativeAt(stats.points, index).value;
        } else {
            value = nativeAt(stats.earlier, index - stats.point_count);
        }
        let place: s32 = count;
        while (place > 0n && nativeAt(sorted, place - 1n) > value) {
            nativeSet(sorted, place, nativeAt(sorted, place - 1n));
            place -= 1n;
        }
        nativeSet(sorted, place, value);
        count += 1n;
        index += 1n;
    }
    if (count < 2n) {
        return -1n;
    }
    let longest: s32 = nativeAt(sorted, 0n) + HABIT_MINUTES_PER_DAY - nativeAt(sorted, count - 1n);
    let cut: s32 = -1n;
    index = 1n;
    while (index < count) {
        let gap: s32 = nativeAt(sorted, index) - nativeAt(sorted, index - 1n);
        if (gap > longest) {
            longest = gap;
            cut = nativeAt(sorted, index);
        }
        index += 1n;
    }
    return cut;
}
export function HabitBenchmarkAverage(values: NativeSlice<s32>, count: s32): s64 {
    if (count <= 0n) {
        return -1n;
    }
    let sum: s64 = 0n;
    let index: s32 = 0n;
    while (index < count) {
        sum += s64(nativeAt(values, index));
        index += 1n;
    }
    return (sum * 100n + s64(count) / 2n) / s64(count);
}
export function HabitAnswerStatsJudge(stats: NativePtr<HabitAnswerStats>): void {
    let latest: NativeArray<s32, 30n> = nativeZero<NativeArray<s32, 30n>>();
    let count: s32 = 0n;
    while (count < nativePtrDeref(stats!).earlier_count) {
        nativeSet(latest, count, nativeAt(nativePtrDeref(stats!).earlier, count));
        count += 1n;
    }
    let index: s32 = 0n;
    while (index < nativePtrDeref(stats!).point_count) {
        let point: NativeRef<HabitAnswerPoint> = nativeRef(nativeAt(nativePtrDeref(stats!).points, index));
        point.goal = HabitAnswerStatsGoalAt(nativeRef(nativePtrDeref(stats!)), point.at);
        point.benchmark = -1n;
        if (HabitGoalIsAverage(point.goal.kind)) {
            point.benchmark = HabitBenchmarkAverage(nativeSlice(latest), count);
            point.good = HabitBenchmarkMet(point.goal.kind, point.value, point.benchmark);
        } else {
            let value: s32 = point.value;
            if (nativePtrDeref(stats!).answer_type === HABIT_ANSWER_TIME) {
                value = value % HABIT_MINUTES_PER_DAY;
            }
            point.good = HabitGoalMet(point.goal, value);
        }
        if (point.good >= 0n) {
            nativePtrDeref(stats!).judged += 1n;
            if (point.good === 1n) {
                nativePtrDeref(stats!).good += 1n;
            }
        }
        if (count >= HABIT_BENCHMARK_COUNT) {
            let shift: s32 = 1n;
            while (shift < HABIT_BENCHMARK_COUNT) {
                nativeSet(latest, shift - 1n, nativeAt(latest, shift));
                shift += 1n;
            }
            count = HABIT_BENCHMARK_COUNT - 1n;
        }
        nativeSet(latest, count, point.value);
        count += 1n;
        index += 1n;
    }
    nativePtrDeref(stats!).benchmark = HabitBenchmarkAverage(nativeSlice(latest), count);
}
export function HabitAnswerStatsFinish(stats: NativeRef<HabitAnswerStats>): void {
    if (stats.answer_type === HABIT_ANSWER_TIME) {
        let cut: s32 = HabitAnswerTimeCut(stats);
        if (cut >= 0n) {
            let index: s32 = 0n;
            while (index < stats.point_count) {
                if (nativeAt(stats.points, index).value < cut) {
                    nativeAt(stats.points, index).value += HABIT_MINUTES_PER_DAY;
                }
                index += 1n;
            }
            index = 0n;
            while (index < stats.earlier_count) {
                if (nativeAt(stats.earlier, index) < cut) {
                    nativeSet(stats.earlier, index, nativeAt(stats.earlier, index) + HABIT_MINUTES_PER_DAY);
                }
                index += 1n;
            }
        }
    }
    HabitAnswerStatsJudge(nativePtrCast<HabitAnswerStats>(stats));
    stats.sum = 0n;
    stats.lowest = -1n;
    stats.highest = -1n;
    let index: s32 = 0n;
    while (index < stats.point_count) {
        let value: s32 = nativeAt(stats.points, index).value;
        stats.sum += s64(value);
        if (stats.lowest < 0n || value < stats.lowest) {
            stats.lowest = value;
        }
        if (value > stats.highest) {
            stats.highest = value;
        }
        index += 1n;
    }
}
export function HabitAnswerStatsAverage100(stats: NativeRef<HabitAnswerStats>): s64 {
    if (stats.point_count <= 0n) {
        return -1n;
    }
    return (stats.sum * 100n + s64(stats.point_count) / 2n) / s64(stats.point_count);
}
export function HabitAnswerTimeText(minutes: s32, output: NativeSlice<u8>): string {
    if (output.count > 0n) {
        nativeSet(output, 0n, u8(0n));
    }
    if (minutes < 0n) {
        return "";
    }
    minutes = minutes % HABIT_MINUTES_PER_DAY;
    let cursor: s32 = 0n;
    TextBufferAppendPaddedNumber(output, nativeRef(cursor), minutes / 60n, 2n);
    TextBufferAppendByte(output, nativeRef(cursor), u8(58n));
    TextBufferAppendPaddedNumber(output, nativeRef(cursor), minutes % 60n, 2n);
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitSpanText(minutes: s32, output: NativeSlice<u8>): string {
    if (output.count > 0n) {
        nativeSet(output, 0n, u8(0n));
    }
    if (minutes < 0n) {
        return "";
    }
    let cursor: s32 = 0n;
    if (minutes >= 60n) {
        TextBufferAppendNumber(output, nativeRef(cursor), minutes / 60n);
        TextBufferAppendByte(output, nativeRef(cursor), u8(104n));
        TextBufferAppendByte(output, nativeRef(cursor), u8(32n));
        TextBufferAppendPaddedNumber(output, nativeRef(cursor), minutes % 60n, 2n);
    } else {
        TextBufferAppendNumber(output, nativeRef(cursor), minutes);
    }
    TextBufferAppendByte(output, nativeRef(cursor), u8(109n));
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitAnswerDecimalText(value_x100: s64, output: NativeSlice<u8>): string {
    if (output.count > 0n) {
        nativeSet(output, 0n, u8(0n));
    }
    let tenths: s64 = (value_x100 + 5n) / 10n;
    AppFormatS64(tenths / 10n, output);
    if (tenths % 10n !== 0n) {
        let cursor: s32 = s32(AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count)).count);
        TextBufferAppendByte(output, nativeRef(cursor), u8(46n));
        TextBufferAppendByte(output, nativeRef(cursor), u8(48n + tenths % 10n));
    }
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
