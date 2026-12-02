import { nativePtrCast, nativeZero } from "ziran:contracts";
import { Color } from "kryon/drawing_props";
import { HabitGoal, Habit, HABIT_ANSWER_NUMBER, HABIT_GOAL_AT_LEAST, HABIT_GOAL_AT_MOST, HABIT_GOAL_BETWEEN, HabitQuestion, HABIT_NAME_SIZE, HABIT_DESCRIPTION_SIZE, HabitSchedule, HABIT_GOAL_NONE } from "habit_model_types";
import { HabitQuestionText, HabitAnswerTypeName } from "habit_questions";
import { HabitScheduleCurrent, HabitScheduleDescribe } from "habit_schedule";
import { HabitDifficultyHalfCoins, HabitCoinHalvesClamp } from "habit_coins";
import { TextBufferAppendNumber, TextBufferAppendByte, AppTextFromCString, AppCopyText, AppFormatS32 } from "habit_text";

export const HABIT_CHANGE_CREATED = 1n;
export const HABIT_CHANGE_NAME = 2n;
export const HABIT_CHANGE_COLOR = 3n;
export const HABIT_CHANGE_ICON = 4n;
export const HABIT_CHANGE_DESCRIPTION = 5n;
export const HABIT_CHANGE_SCHEDULE = 6n;
export const HABIT_CHANGE_REMINDER = 7n;
export const HABIT_CHANGE_TRACKING = 8n;
export const HABIT_CHANGE_PRACTICES = 9n;
export const HABIT_CHANGE_PAUSED = 10n;
export const HABIT_CHANGE_RESUMED = 11n;
export const HABIT_CHANGE_QUESTION_ADDED = 12n;
export const HABIT_CHANGE_QUESTION_REMOVED = 13n;
export const HABIT_CHANGE_QUESTION_WORDS = 14n;
export const HABIT_CHANGE_QUESTION_ANSWER = 15n;
export const HABIT_CHANGE_QUESTION_GOAL = 16n;
export const HABIT_CHANGE_DELETED = 17n;
export const HABIT_CHANGE_SPAN_GOAL = 18n;
export const HABIT_CHANGE_DIFFICULTY = 19n;
export const HABIT_CHANGE_COINS = 20n;
export const HABIT_CHANGE_VALUE_SIZE = 256n;
export const HABIT_CHANGE_MAX = 47n;
export interface HabitChange extends NativeZeroInitialized {
    kind: s32;
    question: s64;
    question_text: NativeArray<u8, 96n>;
    before: NativeArray<u8, 256n>;
    after: NativeArray<u8, 256n>;
}
export interface HabitChangeRecord extends NativeZeroInitialized {
    at: s64;
    change: HabitChange;
}
export interface HabitGoalVersion extends NativeZeroInitialized {
    at: s64;
    before: HabitGoal;
    after: HabitGoal;
}
export function HabitCoinSettingText(habit: NativeRef<Habit>, output: NativeSlice<u8>): string {
    let cursor: s32 = 0n;
    nativeSet(output, 0n, 0n);
    TextBufferAppendNumber(output, nativeRef(cursor), habit.custom_coins ? 1n : 0n);
    TextBufferAppendByte(output, nativeRef(cursor), 58n);
    let halves: s32 = HabitDifficultyHalfCoins(habit.difficulty);
    if (habit.custom_coins) {
        halves = HabitCoinHalvesClamp(habit.coin_halves);
    }
    TextBufferAppendNumber(output, nativeRef(cursor), halves);
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitGoalText(goal_input: NativeInput<HabitGoal>, output: NativeSlice<u8>): string {
    let goal = nativeInit<HabitGoal>(goal_input);
    return HabitQuestionGoalText(goal, 0n, output);
}
export function HabitQuestionGoalText(goal_input: NativeInput<HabitGoal>, answer_type: s32, output: NativeSlice<u8>): string {
    let goal = nativeInit<HabitGoal>(goal_input);
    let cursor: s32 = 0n;
    nativeSet(output, 0n, u8(0n));
    TextBufferAppendNumber(output, nativeRef(cursor), goal.kind);
    TextBufferAppendByte(output, nativeRef(cursor), u8(58n));
    TextBufferAppendNumber(output, nativeRef(cursor), goal.low);
    TextBufferAppendByte(output, nativeRef(cursor), u8(58n));
    TextBufferAppendNumber(output, nativeRef(cursor), goal.high);
    if (answer_type > 0n) {
        TextBufferAppendByte(output, nativeRef(cursor), u8(58n));
        TextBufferAppendNumber(output, nativeRef(cursor), answer_type);
    }
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitChangeAnswerType(change: NativeRef<HabitChange>): s32 {
    let text: string = AppTextFromCString(nativeRef(nativeAt(change.after, 0n)), HABIT_CHANGE_VALUE_SIZE);
    let part: s32 = 0n;
    let answer_type: s32 = 0n;
    let index: s64 = 0n;
    while (index < text.count) {
        let byte: u8 = nativeAt(text, index);
        if (byte === u8(58n)) {
            part += 1n;
        } else if (part === 3n && byte >= u8(48n) && byte <= u8(57n)) {
            answer_type = answer_type * 10n + s32(byte) - 48n;
        }
        index += 1n;
    }
    return answer_type > 0n ? answer_type : HABIT_ANSWER_NUMBER;
}
export function HabitGoalFromText(text: string): HabitGoal {
    let goal: HabitGoal = { kind: 0n, low: 0n, high: 0n };
    let parts: NativeArray<s32, 3n> = nativeZero<NativeArray<s32, 3n>>();
    let part: s32 = 0n;
    let negative: boolean = false;
    let index: s64 = 0n;
    while (index < text.count && part < 3n) {
        let byte: u8 = nativeAt(text, index);
        if (byte === u8(58n)) {
            if (negative) {
                nativeSet(parts, part, -nativeAt(parts, part));
            }
            part += 1n;
            negative = false;
        } else if (byte === u8(45n)) {
            negative = true;
        } else if (byte >= u8(48n) && byte <= u8(57n)) {
            nativeSet(parts, part, nativeAt(parts, part) * 10n + s32(byte) - 48n);
        }
        index += 1n;
    }
    if (part < 3n && negative) {
        nativeSet(parts, part, -nativeAt(parts, part));
    }
    goal.kind = nativeAt(parts, 0n);
    goal.low = nativeAt(parts, 1n);
    goal.high = nativeAt(parts, 2n);
    return goal;
}
export function HabitGoalSame(first_input: NativeInput<HabitGoal>, second_input: NativeInput<HabitGoal>): boolean {
    let first = nativeInit<HabitGoal>(first_input);
    let second = nativeInit<HabitGoal>(second_input);
    if (first.kind !== second.kind) {
        return false;
    }
    if (first.kind === HABIT_GOAL_AT_LEAST) {
        return first.low === second.low;
    }
    if (first.kind === HABIT_GOAL_AT_MOST) {
        return first.high === second.high;
    }
    if (first.kind === HABIT_GOAL_BETWEEN) {
        return first.low === second.low && first.high === second.high;
    }
    return true;
}
export function HabitTrackingText(habit: NativeRef<Habit>, output: NativeSlice<u8>): string {
    nativeSet(output, 0n, u8(0n));
    if (habit.span !== 0n) {
        AppCopyText("span", output);
    } else if (habit.counter_enabled !== 0n) {
        let cursor: s32 = 0n;
        AppCopyText("count:", output);
        cursor = 6n;
        TextBufferAppendNumber(output, nativeRef(cursor), habit.counter_target);
    } else {
        AppCopyText("check", output);
    }
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitColorText(color_input: NativeInput<Color>, output: NativeSlice<u8>): string {
    let color = nativeInit<Color>(color_input);
    let digits: string = "0123456789abcdef";
    let values: NativeArray<u8, 3n> = [color.r, color.g, color.b];
    nativeSet(output, 0n, u8(35n));
    let index: s32 = 0n;
    while (index < 3n) {
        nativeSet(output, 1n + index * 2n, nativeAt(digits, s64(nativeAt(values, index) / 16n)));
        nativeSet(output, 2n + index * 2n, nativeAt(digits, s64(nativeAt(values, index) % 16n)));
        index += 1n;
    }
    nativeSet(output, 7n, u8(0n));
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitChangeAdd(output: NativeSlice<HabitChange>, count: NativeRef<s32>, kind: s32, before: string, after: string): NativeNullableRef<HabitChange> {
    if (nativeDeref(count) >= s32(output.count)) {
        return null;
    }
    let change: NativeRef<HabitChange> = nativeRef(nativeAt(output, nativeDeref(count)));
    nativeSet(change, nativeZero<HabitChange>());
    change.kind = kind;
    AppCopyText(before, nativeSlice(change.before));
    AppCopyText(after, nativeSlice(change.after));
    nativeSet(count, nativeDeref(count) + 1n);
    return change;
}
export function HabitChangeNumberText(value: s32, output: NativeSlice<u8>): string {
    AppFormatS32(value, output);
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitChangeAddNumber(output: NativeSlice<HabitChange>, count: NativeRef<s32>, kind: s32, before: s32, after: s32): void {
    let first: NativeArray<u8, 24n> = nativeZero<NativeArray<u8, 24n>>();
    let second: NativeArray<u8, 24n> = nativeZero<NativeArray<u8, 24n>>();
    HabitChangeAdd(output, count, kind, HabitChangeNumberText(before, nativeSlice(first)), HabitChangeNumberText(after, nativeSlice(second)));
}
export function HabitChangeQuestion(change: NativeNullableRef<HabitChange>, question: NativeRef<HabitQuestion>): void {
    if (change === null) {
        return;
    }
    change.question = question.id;
    AppCopyText(HabitQuestionText(question), nativeSlice(change.question_text));
}
export function HabitChangesBetween(before: NativeNullableRef<Habit>, after: NativeRef<Habit>, output: NativeSlice<HabitChange>): s32 {
    let count: s32 = 0n;
    let first: NativeArray<u8, 256n> = nativeZero<NativeArray<u8, 256n>>();
    let second: NativeArray<u8, 256n> = nativeZero<NativeArray<u8, 256n>>();
    if (before === null) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_CREATED, "", AppTextFromCString(nativeRef(nativeAt(after.name, 0n)), HABIT_NAME_SIZE));
        return count;
    }
    if (AppTextFromCString(nativeRef(nativeAt(before.name, 0n)), HABIT_NAME_SIZE) !== AppTextFromCString(nativeRef(nativeAt(after.name, 0n)), HABIT_NAME_SIZE)) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_NAME, AppTextFromCString(nativeRef(nativeAt(before.name, 0n)), HABIT_NAME_SIZE), AppTextFromCString(nativeRef(nativeAt(after.name, 0n)), HABIT_NAME_SIZE));
    }
    if ((before.color.r !== after.color.r || before.color.g !== after.color.g) || before.color.b !== after.color.b) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_COLOR, HabitColorText(before.color, nativeSlice(first)), HabitColorText(after.color, nativeSlice(second)));
    }
    if (before.icon !== after.icon) {
        HabitChangeAddNumber(output, nativeRef(count), HABIT_CHANGE_ICON, before.icon, after.icon);
    }
    if (AppTextFromCString(nativeRef(nativeAt(before.description, 0n)), HABIT_DESCRIPTION_SIZE) !== AppTextFromCString(nativeRef(nativeAt(after.description, 0n)), HABIT_DESCRIPTION_SIZE)) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_DESCRIPTION, AppTextFromCString(nativeRef(nativeAt(before.description, 0n)), HABIT_DESCRIPTION_SIZE), AppTextFromCString(nativeRef(nativeAt(after.description, 0n)), HABIT_DESCRIPTION_SIZE));
    }
    let before_rule: HabitSchedule = HabitScheduleCurrent(before);
    let after_rule: HabitSchedule = HabitScheduleCurrent(after);
    if (HabitScheduleDescribe(nativeRef(before_rule), nativeSlice(first)) !== HabitScheduleDescribe(nativeRef(after_rule), nativeSlice(second))) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_SCHEDULE, HabitScheduleDescribe(nativeRef(before_rule), nativeSlice(first)), HabitScheduleDescribe(nativeRef(after_rule), nativeSlice(second)));
    }
    if (before.reminder_hour !== after.reminder_hour) {
        HabitChangeAddNumber(output, nativeRef(count), HABIT_CHANGE_REMINDER, before.reminder_hour, after.reminder_hour);
    }
    if (before.difficulty !== after.difficulty) {
        HabitChangeAddNumber(output, nativeRef(count), HABIT_CHANGE_DIFFICULTY, before.difficulty, after.difficulty);
    }
    if ((before.custom_coins !== after.custom_coins || after.custom_coins && before.coin_halves !== after.coin_halves) || !after.custom_coins && before.difficulty !== after.difficulty) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_COINS, HabitCoinSettingText(before, nativeSlice(first)), HabitCoinSettingText(after, nativeSlice(second)));
    }
    if (HabitTrackingText(before, nativeSlice(first)) !== HabitTrackingText(after, nativeSlice(second))) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_TRACKING, HabitTrackingText(before, nativeSlice(first)), HabitTrackingText(after, nativeSlice(second)));
    }
    let before_span: HabitGoal = { kind: 0n, low: 0n, high: 0n };
    let after_span: HabitGoal = { kind: 0n, low: 0n, high: 0n };
    if (before.span !== 0n) {
        before_span = before.span_goal;
    }
    if (after.span !== 0n) {
        after_span = after.span_goal;
    }
    if (after.span !== 0n && !HabitGoalSame(before_span, after_span)) {
        HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_SPAN_GOAL, HabitGoalText(before_span, nativeSlice(first)), HabitGoalText(after_span, nativeSlice(second)));
    }
    if (before.sync_activity !== after.sync_activity || before.sync_mode !== after.sync_mode) {
        HabitChangeAddNumber(output, nativeRef(count), HABIT_CHANGE_PRACTICES, before.sync_activity, after.sync_activity);
    }
    if (before.deactivated !== after.deactivated) {
        HabitChangeAdd(output, nativeRef(count), after.deactivated !== 0n ? HABIT_CHANGE_PAUSED : HABIT_CHANGE_RESUMED, "", "");
    }
    let index: s32 = 0n;
    while (index < before.question_count) {
        let old: NativePtr<HabitQuestion> = nativePtrCast<HabitQuestion>(nativeRef(nativeAt(before.questions, index)));
        let kept: boolean = false;
        let other: s32 = 0n;
        while (other < after.question_count) {
            if (nativeAt(after.questions, other).id === nativePtrDeref(old!).id) {
                kept = true;
            }
            other += 1n;
        }
        if (!kept) {
            HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_REMOVED, "", ""), nativeRef(nativePtrDeref(old!)));
        }
        index += 1n;
    }
    index = 0n;
    while (index < after.question_count) {
        let current: NativeRef<HabitQuestion> = nativeRef(nativeAt(after.questions, index));
        let old: NativePtr<HabitQuestion> = nativeZero<NativePtr<HabitQuestion>>();
        let other: s32 = 0n;
        while (other < before.question_count) {
            if (nativeAt(before.questions, other).id === current.id) {
                old = nativePtrCast<HabitQuestion>(nativeRef(nativeAt(before.questions, other)));
            }
            other += 1n;
        }
        if (old === null) {
            HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_ADDED, "", HabitAnswerTypeName(current.answer_type)), current);
            if (current.goal.kind !== HABIT_GOAL_NONE) {
                let none: HabitGoal = { kind: 0n, low: 0n, high: 0n };
                HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_GOAL, HabitQuestionGoalText(none, current.answer_type, nativeSlice(first)), HabitQuestionGoalText(current.goal, current.answer_type, nativeSlice(second))), current);
            }
        } else {
            if (HabitQuestionText(nativeRef(nativePtrDeref(old!))) !== HabitQuestionText(current)) {
                HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_WORDS, HabitQuestionText(nativeRef(nativePtrDeref(old!))), HabitQuestionText(current)), current);
            }
            if (nativePtrDeref(old!).answer_type !== current.answer_type) {
                HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_ANSWER, HabitAnswerTypeName(nativePtrDeref(old!).answer_type), HabitAnswerTypeName(current.answer_type)), current);
            }
            if (!HabitGoalSame(nativePtrDeref(old!).goal, current.goal)) {
                HabitChangeQuestion(HabitChangeAdd(output, nativeRef(count), HABIT_CHANGE_QUESTION_GOAL, HabitQuestionGoalText(nativePtrDeref(old!).goal, nativePtrDeref(old!).answer_type, nativeSlice(first)), HabitQuestionGoalText(current.goal, current.answer_type, nativeSlice(second))), current);
            }
        }
        index += 1n;
    }
    return count;
}
export function HabitGoalAt(versions: NativeSlice<HabitGoalVersion>, count: s32, current_input: NativeInput<HabitGoal>, at: s64): HabitGoal {
    let current = nativeInit<HabitGoal>(current_input);
    if (count <= 0n) {
        return current;
    }
    let goal: HabitGoal = nativeAt(versions, 0n).before;
    let index: s32 = 0n;
    while (index < count && index < s32(versions.count)) {
        if (nativeAt(versions, index).at <= at) {
            goal = nativeAt(versions, index).after;
        }
        index += 1n;
    }
    return goal;
}
