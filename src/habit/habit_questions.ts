import { nativeZero } from "ziran:contracts";
import { HABIT_ANSWER_NUMBER, HABIT_ANSWER_TIME, HABIT_ANSWER_YES_NO, HABIT_ANSWER_TEXT, HabitGoal, HABIT_GOAL_ABOVE_AVERAGE, HABIT_GOAL_BELOW_AVERAGE, HabitQuestion, HABIT_QUESTION_TEXT_SIZE, HabitAnswer, HABIT_ANSWER_SIZE, HABIT_QUESTION_MAX, Habit } from "habit_model_types";
import { AppTextFromCString, AppCopyText, TextBufferAppendPaddedNumber, TextBufferAppendByte } from "habit_text";

export function HabitAnswerTypeName(answer_type: s32): string {
    if (answer_type === HABIT_ANSWER_NUMBER) {
        return "number";
    }
    if (answer_type === HABIT_ANSWER_TIME) {
        return "time";
    }
    if (answer_type === HABIT_ANSWER_YES_NO) {
        return "yes_no";
    }
    return "text";
}
export function HabitAnswerTypeFromName(name: string): s32 {
    if (name === "number") {
        return HABIT_ANSWER_NUMBER;
    }
    if (name === "time") {
        return HABIT_ANSWER_TIME;
    }
    if (name === "yes_no") {
        return HABIT_ANSWER_YES_NO;
    }
    return HABIT_ANSWER_TEXT;
}
export function HabitGoalDefault(answer_type: s32): HabitGoal {
    let goal: HabitGoal = { kind: 0n, low: 0n, high: 0n };
    if (answer_type === HABIT_ANSWER_NUMBER) {
        goal.kind = HABIT_GOAL_ABOVE_AVERAGE;
    } else if (answer_type === HABIT_ANSWER_TIME) {
        goal.kind = HABIT_GOAL_BELOW_AVERAGE;
    }
    return goal;
}
export function HabitSpanGoalDefault(): HabitGoal {
    let goal: HabitGoal = { kind: 0n, low: 0n, high: 0n };
    goal.kind = HABIT_GOAL_BELOW_AVERAGE;
    return goal;
}
export function HabitSpanQuestionRole(questions: NativeSlice<HabitQuestion>, count: s32, span: boolean, index: s32): s32 {
    if (!span) {
        return 0n;
    }
    let seen: s32 = 0n;
    let other: s32 = 0n;
    while (other <= index && other < count) {
        if (nativeAt(questions, other).answer_type === HABIT_ANSWER_TIME) {
            seen += 1n;
            if (other === index) {
                return seen <= 2n ? seen : 0n;
            }
        }
        other += 1n;
    }
    return 0n;
}
export function HabitQuestionText(question: NativeRef<HabitQuestion>): string {
    return AppTextFromCString(nativeRef(nativeAt(question.text, 0n)), HABIT_QUESTION_TEXT_SIZE);
}
export function HabitAnswerValue(answer: NativeRef<HabitAnswer>): string {
    return AppTextFromCString(nativeRef(nativeAt(answer.value, 0n)), HABIT_ANSWER_SIZE);
}
export function HabitAnswerQuestion(answer: NativeRef<HabitAnswer>): string {
    return AppTextFromCString(nativeRef(nativeAt(answer.question, 0n)), HABIT_QUESTION_TEXT_SIZE);
}
export function HabitQuestionNewId(questions: NativeSlice<HabitQuestion>, count: s32, now: s64): s64 {
    let id: s64 = now * 100n;
    let index: s32 = 0n;
    while (index < count && index < s32(questions.count)) {
        if (nativeAt(questions, index).id >= id) {
            id = nativeAt(questions, index).id + 1n;
        }
        index += 1n;
    }
    return id;
}
export function HabitQuestionAdd(questions: NativeSlice<HabitQuestion>, count: NativeRef<s32>, now: s64): boolean {
    if ((nativeDeref(count) < 0n || nativeDeref(count) >= HABIT_QUESTION_MAX) || nativeDeref(count) >= s32(questions.count)) {
        return false;
    }
    let question: NativeRef<HabitQuestion> = nativeRef(nativeAt(questions, nativeDeref(count)));
    nativeSet(question, nativeZero<HabitQuestion>());
    question.id = HabitQuestionNewId(questions, nativeDeref(count), now);
    question.answer_type = HABIT_ANSWER_TEXT;
    nativeSet(count, nativeDeref(count) + 1n);
    return true;
}
export function HabitQuestionRemove(questions: NativeSlice<HabitQuestion>, count: NativeRef<s32>, index: s32): void {
    if (index < 0n || index >= nativeDeref(count)) {
        return;
    }
    while (index + 1n < nativeDeref(count)) {
        nativeSet(questions, index, nativeAt(questions, index + 1n));
        index += 1n;
    }
    nativeSet(count, nativeDeref(count) - 1n);
    nativeSet(questions, nativeDeref(count), nativeZero<HabitQuestion>());
}
export function HabitQuestionsKeepWorded(questions: NativeSlice<HabitQuestion>, count: NativeRef<s32>): void {
    let index: s32 = 0n;
    while (index < nativeDeref(count)) {
        let trimmed: NativeArray<u8, 96n> = nativeZero<NativeArray<u8, 96n>>();
        let worded: boolean = false;
        {
            let text: string = HabitQuestionText(nativeRef(nativeAt(questions, index)));
            let start: s64 = 0n;
            let end: s64 = text.count;
            while (start < end && (nativeAt(text, start) === u8(32n) || nativeAt(text, start) === u8(9n))) {
                start += 1n;
            }
            while (end > start && (nativeAt(text, end - 1n) === u8(32n) || nativeAt(text, end - 1n) === u8(9n))) {
                end -= 1n;
            }
            worded = start !== end;
            if (worded) {
                AppCopyText(nativeSlice(text, start, end), nativeSlice(trimmed));
            }
        }
        if (!worded) {
            HabitQuestionRemove(questions, count, index);
        } else {
            AppCopyText(AppTextFromCString(nativeRef(nativeAt(trimmed, 0n)), HABIT_QUESTION_TEXT_SIZE), nativeSlice(nativeAt(questions, index).text));
            index += 1n;
        }
    }
}
export function HabitTimeDigit(byte: u8): boolean {
    return byte >= u8(48n) && byte <= u8(57n);
}
export function HabitTimeParts(value: string, hours: NativeRef<s32>, minutes: NativeRef<s32>): boolean {
    let colon: s64 = -1n;
    let index: s64 = 0n;
    while (index < value.count) {
        if (nativeAt(value, index) === u8(58n)) {
            colon = index;
        } else if (!HabitTimeDigit(nativeAt(value, index))) {
            return false;
        }
        index += 1n;
    }
    if ((colon < 1n || colon > 2n) || value.count - colon !== 3n) {
        return false;
    }
    let hour: s32 = 0n;
    index = 0n;
    while (index < colon) {
        hour = hour * 10n + s32(nativeAt(value, index)) - 48n;
        index += 1n;
    }
    let minute: s32 = (s32(nativeAt(value, colon + 1n)) - 48n) * 10n + s32(nativeAt(value, colon + 2n)) - 48n;
    if (hour > 23n || minute > 59n) {
        return false;
    }
    nativeSet(hours, hour);
    nativeSet(minutes, minute);
    return true;
}
export function HabitTimeTypedNumber(typed: string): s32 {
    if (typed.count === 0n) {
        return -1n;
    }
    let value: s32 = 0n;
    let index: s64 = 0n;
    while (index < typed.count) {
        if (!HabitTimeDigit(nativeAt(typed, index))) {
            return -1n;
        }
        value = value * 10n + s32(nativeAt(typed, index)) - 48n;
        index += 1n;
    }
    return value;
}
export function HabitTimeFromTyped(hours_typed: string, minutes_typed: string, output: NativeSlice<u8>): boolean {
    if (output.count > 0n) {
        nativeSet(output, 0n, u8(0n));
    }
    let hours: s32 = HabitTimeTypedNumber(hours_typed);
    if (hours < 0n) {
        return hours_typed.count === 0n;
    }
    let minutes: s32 = 0n;
    if (minutes_typed.count > 0n) {
        minutes = HabitTimeTypedNumber(minutes_typed);
    }
    if ((hours > 23n || minutes < 0n) || minutes > 59n) {
        return false;
    }
    let cursor: s32 = 0n;
    return TextBufferAppendPaddedNumber(output, nativeRef(cursor), hours, 2n) && TextBufferAppendByte(output, nativeRef(cursor), u8(58n)) && TextBufferAppendPaddedNumber(output, nativeRef(cursor), minutes, 2n);
}
export function HabitAnswersFor(habit: NativeRef<Habit>, stored: NativeSlice<HabitAnswer>, stored_count: s32, output: NativeSlice<HabitAnswer>): s32 {
    let count: s32 = 0n;
    let used: NativeArray<boolean, 16n> = nativeZero<NativeArray<boolean, 16n>>();
    let index: s32 = 0n;
    while (index < habit.question_count && count < s32(output.count)) {
        let question: NativeRef<HabitQuestion> = nativeRef(nativeAt(habit.questions, index));
        let answer: NativeRef<HabitAnswer> = nativeRef(nativeAt(output, count));
        nativeSet(answer, nativeZero<HabitAnswer>());
        answer.id = question.id;
        answer.answer_type = question.answer_type;
        AppCopyText(HabitQuestionText(question), nativeSlice(answer.question));
        let match: s32 = 0n;
        while (match < stored_count && match < s32(stored.count)) {
            if (!nativeAt(used, match) && nativeAt(stored, match).id === question.id) {
                nativeSet(used, match, true);
                let value: NativeArray<u8, 256n> = nativeAt(stored, match).value;
                AppCopyText(AppTextFromCString(nativeRef(nativeAt(value, 0n)), HABIT_ANSWER_SIZE), nativeSlice(answer.value));
                break;
            }
            match += 1n;
        }
        count += 1n;
        index += 1n;
    }
    index = 0n;
    while (index < stored_count && index < s32(stored.count) && count < s32(output.count)) {
        if (!nativeAt(used, index) && HabitAnswerValue(nativeRef(nativeAt(stored, index))).count > 0n) {
            nativeSet(output, count, nativeAt(stored, index));
            count += 1n;
        }
        index += 1n;
    }
    return count;
}
